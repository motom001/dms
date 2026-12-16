/**
 * Gemeinsame Pakete und Hilfen der Tests zur Paket-Vorschau `plane` (pakete-planen-*.test.ts, #1774). Sie ersetzen den
 * früheren Schnappschuss test/charakter/plane.json aus #1278: Jeder Fall prüft gezielt die Teile der Vorschau, um die es ihm geht,
 * mit der Erwartung im Test selbst. Ändert sich das Verhalten eines Falls, ändert sich nur sein Test.
 *
 * `plane()` gibt die Vorschau ohne Ids und Zeiten zurück (Typen als „T(kennung)“, Ansichten als „S(name)“, sonst „ID“,
 * Zeiten als „ZEIT“). `pruefe(ist, soll)` vergleicht nur die Felder in `soll`; in Listen und Objekten darin fallen leere
 * Werte (null, [], {}, false) weg, damit ein neues leeres Feld keinen Test ändert.
 */
import assert from 'node:assert/strict';
import { DEUTSCH } from '../../shared/src/deutsch';
import type { HerkunftPruefung, InstalliertesPaket, Katalog, KatalogVersion } from '../../shared/src/pakete';
import { abdeckung } from '../../shared/src/sprachpaket';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { zipPuffer } from '../src/formate/zip';
import { liesPaket, Paketverwaltung } from '../src/pakete/verwaltung/index';
import { protokoll } from '../src/protokoll/protokoll';
import { speicherRepo } from '../src/repo/speicher';

export const ICH = { id: '00000000-0000-4000-8000-0000000000aa', email: 'admin@example.org' };
export const KATALOG_URL = 'https://katalog.test/katalog.json';
const WASM = Buffer.from([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00, 0x01]);

export type Dateien = Record<string, string | Buffer>;
type Vorschau = Awaited<ReturnType<Paketverwaltung['vorschau']>>;
type PlanMehr = {
  geplant?: { typen: Set<string>; sichten: Set<string> };
  quelle?: { herkunft: InstalliertesPaket['herkunft']; pruefung: HerkunftPruefung };
  sammel?: Set<string>;
  mit?: Array<ReturnType<typeof liesPaket>>;
  ablauf?: boolean;
};
type Planer = {
  plane(
    paket: ReturnType<typeof liesPaket>,
    v?: KatalogVersion,
    katalog?: Katalog,
    namen?: Record<string, string>,
    sichtNamen?: Record<string, string>,
    mehr?: PlanMehr,
  ): Promise<Vorschau>;
};

export const manifest = (id: string, name: string, version: string, extra = '') =>
  `schema: 1\nid: ${id}\nname: ${name}\nversion: ${version}\nbeschreibung: Test.\nautor: { name: Test, github: test }\nlizenz: MIT\ndms: ">=0.231.0"\n${extra}`;

/* ---------- Pakete ---------- */

export const basis = (version = '1.0.0', extra = '') => ({
  'manifest.yaml': manifest(
    'basis',
    'Basis',
    version,
    `${extra}inhalt:\n  mappentypen: inhalt/mappentypen.yaml\n  sichten: inhalt/sichten.yaml\n`,
  ),
  'inhalt/mappentypen.yaml': `- schluessel: organisation
  name: Organisation
  titelVorlage: "{name}"
  felder:
    - { key: name, label: Name, typ: text }
  register:
    - { key: allgemein, name: Allgemein, art: felder, felder: [name] }
- schluessel: ablageort
  name: Ablageort
  titelVorlage: "{name}"
  felder:
    - { key: name, label: Name, typ: text }
  register:
    - { key: allgemein, name: Allgemein, art: felder, felder: [name] }
`,
  'inhalt/sichten.yaml':
    '- { schluessel: organisationen, name: Organisationen, typen: [organisation] }\n- { schluessel: orte, name: Ablageorte, typen: [ablageort] }\n- { schluessel: orte_neu, name: Neue Orte, typen: [ablageort], bedingungen: [{ feld: name, operator: leer }] }\n',
});

/** Basis nur mit Organisation (ohne Ablageort): dann zeigt dms:ablageort ins Leere. */
export const basisOhneOrt = () => {
  const b = basis();
  return {
    ...b,
    'inhalt/mappentypen.yaml': b['inhalt/mappentypen.yaml'].slice(0, b['inhalt/mappentypen.yaml'].indexOf('- schluessel: ablageort')),
    'inhalt/sichten.yaml': '- { schluessel: organisationen, name: Organisationen, typen: [organisation] }\n',
  };
};

const PROBE_TYPEN = (neu: boolean) => `- schluessel: akte
  name: Akte
  beschreibung: ${neu ? 'Eine Akte (neu)' : 'Eine Akte'}
  titelVorlage: "{name}"
  beschriftungen: { en: { name: ${neu ? 'Record' : 'File'} } }
  archiv: { jahre: 6, jahreBeruflich: 10, stichtag: ende }
  felder:
    - { key: name, label: Name, typ: text, pflicht: true }
    - { key: altname, label: Alte Stelle, typ: text }
    - { key: stelle, label: Stelle, typ: referenz, ziel: "basis:organisation" }
    - { key: wer, label: Wer, typ: referenz, ziel: "dms:benutzer" }
    - { key: rolle, label: Rolle, typ: referenz, ziel: "dms:rolle" }
    - { key: ort, label: Ort, typ: referenz, ziel: "dms:ablageort" }
    - { key: ende, label: Ende, typ: datum }${
      neu
        ? `
    - { key: stellen, label: Stellen, typ: referenz, ziel: "basis:organisation", aus_text: altname }
    - { key: notiz, label: Notiz, typ: langtext }
    - { key: iban, label: IBAN, typ: text, erkennung: { art: iban } }`
        : ''
    }
  register:
    - key: daten
      name: Daten
      art: felder
      felder: [name, altname, stelle, wer, rolle, ort, ende${neu ? ', stellen, notiz, iban' : ''}]${neu ? '\n      abschnitte: [{ vor: notiz, titel: Mehr }]' : ''}
    - { key: dok, name: Dokumente, art: dokumente }${neu ? '\n    - { key: verlauf, name: Verlauf, art: protokoll }' : ''}
- schluessel: vorgang
  name: Vorgang
  titelVorlage: "{titel}"
  felder:
    - { key: titel, label: Titel, typ: text, pflicht: true }
    - { key: akte, label: Akte, typ: referenz, ziel: akte }
  register:
    - { key: daten, name: Daten, art: felder, felder: [titel, akte] }
`;

const PROBE_SICHTEN = (neu: boolean) => `- schluessel: akten
  name: Akten
  typen: [akte]
  symbol: folder
  bedingungen: [{ feld: stelle, operator: zeigtAufTyp, wert: ["basis:organisation", "dms:benutzer", "gibt:esnicht"] }, { feld: name, operator: nichtLeer }]
- { schluessel: offene, name: Offene Vorgänge, eltern: akten, typen: [vorgang] }
- { schluessel: fremd, name: Fremde, fremde_typen: [{ kennung: "anderes:typ", name: Anderer Typ }] }
- { schluessel: fremd_kind, name: Fremde Kinder, eltern: fremd, typen: [akte] }
- { schluessel: teils, name: Teils, typen: [akte], fremde_typen: [{ kennung: "anderes:zwei", name: Zweiter }, { kennung: "basis:organisation", name: Org }] }${
  neu ? '\n- { schluessel: neu, name: Neue Akten, eltern: akten, typen: [akte] }' : ''
}
`;

export const probe = (version: '1.0.0' | '1.1.0', o: { extra?: string; code?: boolean } = {}) => {
  const neu = version === '1.1.0';
  const code = o.code !== false;
  return {
    'manifest.yaml': manifest(
      'probe',
      'Probe',
      version,
      `abhaengigkeiten: { basis: ">=1.0.0" }\nkurzanleitung: { de: [Erst eine Akte anlegen.] }\n${o.extra ?? ''}inhalt:
  mappentypen: inhalt/mappentypen.yaml
  sichten: inhalt/sichten.yaml
  beispiele: inhalt/beispiele.yaml
  wortlisten: inhalt/wortlisten.yaml
  automatisierungen: inhalt/automatisierungen.yaml
  ablaufvorlagen: inhalt/ablaufvorlagen.yaml
${
  code
    ? `code:
  sprache: c
  quelle: code/
  ereignisse: [mappe.geaendert]
  mappentypen: [akte]
  einstellungen:
    - { schluessel: limit, typ: zahl, name: ${neu ? 'Grenze' : 'Limit'} }
  rechte:
    lesen: [akte, "basis:organisation"]
    schreiben: [akte]
`
    : ''
}mappenaktionen:
  - { schluessel: vorlage, name: Vorlage, mappentypen: [akte], rechte: [dokument_hinzufuegen], dialog: dms:vorlage }
${
  code
    ? `  - { schluessel: notiz, name: Notiz, mappentypen: [akte, "basis:organisation"], rechte: [${neu ? 'lesen, herausgeben' : 'lesen'}] }
  - { schluessel: neu, name: Neu, mappentypen: [akte], rechte: [mappen_anlegen], anlegen: [${neu ? 'vorgang, akte' : 'vorgang'}] }
${neu ? '  - { schluessel: dazu, name: Dazu, mappentypen: [akte], rechte: [lesen] }\n' : ''}`
    : ''
}`,
    ),
    'inhalt/mappentypen.yaml': PROBE_TYPEN(neu),
    'inhalt/sichten.yaml': PROBE_SICHTEN(neu),
    'inhalt/beispiele.yaml':
      '- { typ: akte, schluessel: a1, werte: { name: Musterakte, stelle: { beispiel: "basis:stadtwerke" } } }\n- { typ: vorgang, werte: { titel: Erster, akte: { beispiel: a1 } } }\n',
    'inhalt/wortlisten.yaml': '- woerter: [Akte, Ordner]\n- woerter: [Vorgang, Fall]\n',
    'inhalt/automatisierungen.yaml': `- schluessel: erinnern
  name: Erinnern
  beschreibung: Erinnert an das Ende.
  eingeschaltet: false
  wenn: { art: datum, typ: akte, feld: ende, vorlauf: 30, einheit: tage, uhrzeit: "07:00" }
  dann:
    - { art: aufgabe, als: aufgabe, empfaenger: [{ art: ersteller }], text: "Ende {datum}" }
- schluessel: angelegt
  name: Angelegt
  wenn: { art: mappe_angelegt, typ: "basis:organisation" }
  dann:
    - { art: aufgabe, als: aufgabe, empfaenger: [{ art: ersteller }], text: "Neu" }
`,
    'inhalt/ablaufvorlagen.yaml': `- schluessel: wiedervorlage
  name: Wiedervorlage
  typen: [akte]
  wann: { art: in, anzahl: 6, einheit: monate }
  fragen: []
  karten:
    - { art: aufgabe, als: aufgabe, empfaenger: [{ art: selbst }], text: "Wiedervorlage: {titel}" }
`,
    ...(code ? { 'code/modul.wasm': WASM } : {}),
  };
};

/** Namen, die es schon gibt: Typ „Organisation“, oberste Ansicht „Organisationen“ – und darunter eine gleichnamige. */
export const konflikt = (extra = '') => ({
  'manifest.yaml': manifest(
    'konflikt',
    'Konflikt',
    '1.0.0',
    `${extra}inhalt:\n  mappentypen: inhalt/mappentypen.yaml\n  sichten: inhalt/sichten.yaml\n`,
  ),
  'inhalt/mappentypen.yaml': `- schluessel: organisation
  name: Organisation
  felder:
    - { key: name, label: Name, typ: text }
  register:
    - { key: daten, name: Daten, art: felder, felder: [name] }
- schluessel: zweite
  name: "Organisation (Konflikt)"
  felder:
    - { key: name, label: Name, typ: text }
  register:
    - { key: daten, name: Daten, art: felder, felder: [name] }
- schluessel: geplant
  name: Geplant
  felder:
    - { key: name, label: Name, typ: text }
  register:
    - { key: daten, name: Daten, art: felder, felder: [name] }
`,
  'inhalt/sichten.yaml': `- { schluessel: organisationen, name: Organisationen, typen: [organisation] }
- { schluessel: unter, name: Organisationen, eltern: organisationen, typen: [organisation] }
- { schluessel: geplant, name: Geplante Sicht, typen: [geplant] }
- { schluessel: fremd, name: Fremd, fremde_typen: [{ kennung: "sammel:typ", name: Aus der Sammlung }, { kennung: "fehlt:typ", name: Fehlt }] }
`,
});

/** Hängt von „extern“ ab, das es nur im Katalog gibt (dessen Typ „Organisation“ heißt). */
export const mitExtern = (extra = '') => ({
  'manifest.yaml': manifest(
    'nutzer',
    'Nutzer',
    '1.0.0',
    `abhaengigkeiten: { extern: ">=1.0.0", basis: ">=2.0.0" }\n${extra}inhalt:\n  mappentypen: inhalt/mappentypen.yaml\n`,
  ),
  'inhalt/mappentypen.yaml':
    '- schluessel: ding\n  name: Ding\n  felder:\n    - { key: name, label: Name, typ: text }\n  register:\n    - { key: daten, name: Daten, art: felder, felder: [name] }\n',
});

export const extra = (id: string, version = '1.0.0', zusatz = '') => ({
  'manifest.yaml': manifest(id, 'Extra', version, `abhaengigkeiten: { basis: ">=1.0.0" }\n${zusatz}`),
});

export const sprache = (id: string, ablago: string, texte: Record<string, string>) => ({
  'manifest.yaml': `schema: 1\nid: ${id}\nname: Français\nversion: 1.0.0\nbeschreibung: Texte.\nautor: { name: Test, github: test }\nlizenz: CC0-1.0\ndms: ">=0.203.0"\nsprache: { kennung: fr, gebietsschema: fr-FR, ablago: ${ablago}, maschinell: true }\n`,
  'texte/meldungen.json': JSON.stringify({ 'sprachen.unbekannt': 'Cette langue n’existe pas dans Ablago.', ...texte }),
  'beschriftungen/basis.yaml': 'mappentypen:\n  organisation:\n    name: Organisme\n',
});

/* Umbau (#1041): wie in paketumbau.test.ts, gekürzt. */
export const UMBAU_HAUSHALT = {
  'manifest.yaml': manifest(
    'haushalt',
    'Haushalt',
    '1.0.0',
    'herausgeber: org.example\nabhaengigkeiten:\n  basis: ">=1.0.0"\ninhalt:\n  mappentypen: inhalt/mappentypen.yaml\n',
  ),
  'inhalt/mappentypen.yaml': `- schluessel: vertrag
  name: Vertrag
  felder:
    - { key: vertragspartner, label: Vertragspartner, typ: referenz, ziel: "basis:organisation" }
    - { key: betrag, label: Betrag, typ: betrag }
  register:
    - { key: allgemein, name: Allgemein, art: felder, felder: [vertragspartner, betrag] }
- schluessel: versicherung
  name: Versicherung
  felder:
    - { key: versicherer, label: Versicherer, typ: referenz, ziel: "basis:organisation" }
    - { key: beitrag, label: Beitrag, typ: betrag }
  register:
    - { key: allgemein, name: Allgemein, art: felder, felder: [versicherer, beitrag] }
`,
};
export const UMBAU_VERTRAEGE = {
  'manifest.yaml': manifest(
    'vertraege',
    'Verträge',
    '1.0.0',
    `herausgeber: org.example\nabhaengigkeiten:\n  basis: ">=1.0.0"\ninhalt:\n  mappentypen: inhalt/mappentypen.yaml\numbau:
  - { von: "haushalt:vertrag", nach: vertrag, felder: { vertragspartner: von, betrag: betrag } }
  - { von: "haushalt:versicherung", nach: vertrag, felder: { versicherer: von, beitrag: betrag } }
`,
  ),
  'inhalt/mappentypen.yaml': `- schluessel: vertrag
  name: Versicherung
  titelVorlage: "{bezeichnung}"
  felder:
    - { key: bezeichnung, label: Bezeichnung, typ: text }
    - { key: von, label: Anbieter, typ: referenz, ziel: ["basis:organisation"] }
    - { key: betrag, label: Betrag, typ: betrag }
  register:
    - { key: vertrag, name: Vertrag, art: felder, felder: [bezeichnung, von, betrag] }
`,
};

/* ---------- Aufbau ---------- */

const zip = (d: Dateien) =>
  zipPuffer(
    Object.entries(d).map(([name, inhalt]) => ({ name, daten: Buffer.isBuffer(inhalt) ? inhalt : Buffer.from(inhalt) })),
    new Date('2026-01-01T12:00:00Z'),
  );
export const lies = (d: Dateien) =>
  liesPaket(new Map(Object.entries(d).map(([n, x]) => [n, Buffer.isBuffer(x) ? x : Buffer.from(x)] as const)));

export function dms() {
  protokoll.setzeGrundstufe('fatal');
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
  const p = new Paketverwaltung(d, {
    version: () => '0.290.13',
    katalogUrl: KATALOG_URL,
    abruf: async () => {
      throw new Error('ohne Netz');
    },
  });
  return { d, p, planer: p as unknown as Planer };
}
export type Ablage = ReturnType<typeof dms>;

export async function installiere(x: Ablage, d: Dateien, beispiele = false) {
  const h = await x.p.hochladen(zip(d), ICH);
  return x.p.installiere(
    { upload: h.upload, bestaetigt: true, rechteBestaetigt: true, herausgeberBestaetigt: true, umbauBestaetigt: true, beispiele },
    ICH,
  );
}

/** Ändert den Eintrag eines installierten Pakets (Herausgeber, Herkunft, Schlüssel …). */
export async function aendere(x: Ablage, id: string, f: (p: InstalliertesPaket) => InstalliertesPaket) {
  const p = (await x.d.kern.repo.listePakete()).find((y) => y.id === id)!;
  await x.d.kern.repo.speicherePaket(f(structuredClone(p)));
}

/** Alle deutschen Texte (#1665): wächst mit jedem Sprachschlüssel und steht deshalb als „GESAMT“ in der Erwartung. */
const GESAMT = abdeckung(DEUTSCH, {}).gesamt;

/** Vorschau ohne Ids und Zeiten: Typen über ihre Kennung, Ansichten über den Namen, der Rest „ID“. */
async function neutral(x: Ablage, v: Vorschau | string): Promise<unknown> {
  if (typeof v === 'string') return { fehler: v };
  const namen = new Map<string, string>();
  for (const t of await x.d.mappentypen.listeTypen()) namen.set(t.id, `T(${t.schluessel ?? t.name})`);
  for (const s of await x.d.sichtenVerwaltung.listeSichten()) namen.set(s.id, `S(${s.name})`);
  namen.set(ICH.id, 'ICH');
  const erg = JSON.parse(
    JSON.stringify(v)
      .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, (u) => namen.get(u) ?? 'ID')
      .replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z/g, 'ZEIT'),
  ) as { sprache?: { abdeckung?: { gesamt: unknown } } | null };
  const a = erg.sprache?.abdeckung;
  if (a) {
    assert.ok(GESAMT > 1000, `nur ${GESAMT} deutsche Texte`);
    assert.equal(a.gesamt, GESAMT, 'abdeckung.gesamt: alle deutschen Texte');
    a.gesamt = 'GESAMT';
  }
  return erg;
}

export async function plane(
  x: Ablage,
  d: Dateien,
  ...rest: [KatalogVersion?, Katalog?, Record<string, string>?, Record<string, string>?, PlanMehr?]
) {
  const v = await x.planer.plane(lies(d), ...rest).catch((e: Error) => e.message);
  return neutral(x, v);
}

export const pruefung = (p: Partial<HerkunftPruefung>): HerkunftPruefung => ({ art: 'datei', offiziell: false, bestaetigen: false, ...p });
export const hochgeladen: InstalliertesPaket['herkunft'] = { art: 'hochgeladen', von: ICH.email, am: '2026-01-01T00:00:00.000Z' };
export const ausKatalog: InstalliertesPaket['herkunft'] = { art: 'katalog', url: KATALOG_URL };

export const katalogVersion = (version: string, mehr: Partial<KatalogVersion> = {}): KatalogVersion =>
  ({
    version,
    dms: '>=0.1.0',
    abhaengigkeiten: {},
    inhalt: { mappentypen: [], sichten: [], beispiele: 0 },
    code: false,
    archiv: `archive/x-${version}.zip`,
    sha256: 'a'.repeat(64),
    groesse: 1,
    veroeffentlicht: '2026-01-01T00:00:00Z',
    quelle: 'https://example.org/quelle',
    readme: '# Liesmich',
    changelog: '## Änderungen',
    ...mehr,
  }) as KatalogVersion;
export const katalog = (pakete: Array<{ id: string; name: string; herausgeber?: string; versionen: KatalogVersion[] }>): Katalog =>
  ({
    format: 1,
    erstellt: '2026-01-01T00:00:00Z',
    quelle: 'test',
    pakete: pakete.map((p) => ({
      beschreibung: '',
      autor: { name: 'Test', github: 'test' },
      lizenz: 'MIT',
      aktuell: p.versionen[0].version,
      ...p,
    })),
  }) as unknown as Katalog;

/** Leere Werte (null, [], {}, false) in Objekten weglassen – auf allen Ebenen unterhalb der Vorschau. */
export function kompakt(x: unknown): unknown {
  if (Array.isArray(x)) return x.map(kompakt);
  if (x && typeof x === 'object') {
    const o: Record<string, unknown> = {};
    for (const [k, w] of Object.entries(x)) {
      const leer =
        w === null || w === false || (Array.isArray(w) && w.length === 0) || (!!w && typeof w === 'object' && Object.keys(w).length === 0);
      if (!leer) o[k] = kompakt(w);
    }
    return o;
  }
  return x;
}

/** Prüft nur die Felder in `soll`. `herausgeber` und `herausgeberGeprueft` stehen in der Vorschau unter `paket`. */
export function pruefe(ist: unknown, soll: Record<string, unknown>) {
  assert.ok(ist && typeof ist === 'object', `keine Vorschau: ${JSON.stringify(ist)}`);
  const v = ist as Record<string, unknown> & { paket?: Record<string, unknown> };
  const felder: Record<string, unknown> = {
    ...v,
    herausgeber: v.paket?.herausgeber ?? null,
    herausgeberGeprueft: v.paket?.herausgeberGeprueft ?? false,
  };
  for (const [k, w] of Object.entries(soll)) assert.deepEqual(kompakt(felder[k]), w, k);
}
