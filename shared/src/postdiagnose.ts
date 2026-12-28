/**
 * „Warum liegt das in Neue Post?“ (#1879): reine Teile für Server, Oberfläche und Tests.
 *
 * Ablago geht jede Post in „Neue Post“ durch, als würde sie gerade zugeordnet, und hält fest, woran es hängt: kein Text,
 * kein oder kein sicherer Mappentyp, ein passender Mappentyp nur in einem nicht installierten Paket aus dem Katalog, eine
 * Bezugsnummer ohne Mappe, ein unbekannter Absender, Pflichtfelder, die sich nicht aus dem Dokument füllen lassen. Es wird
 * nichts geändert. Das Ergebnis enthält nur Kennungen, Zahlen und Gründe aus festen Listen – keine Titel, keine Werte,
 * keine Inhalte. Der Bericht zum Weitergeben (`berichtText`) nennt je Post nur ihre zufällige Kennung, damit man über einen
 * Brief reden kann (#1879), und eigene Mappentypen nur nummeriert, weil ihre Namen Persönliches verraten können.
 */
import type { MeldePaket } from './anliegen';
import type { Weg } from './klassifizierung';
import type { Katalog, KatalogDarf } from './pakete';

/** Schlüssel der Einstellung mit dem letzten Ergebnis. */
export const DIAGNOSE_EINSTELLUNG = 'postdiagnose_ergebnis';
/** So viele Post behält das Ergebnis einzeln (für die Liste mit Links); gezählt wird alles. */
const DIAGNOSE_FAELLE_MAX = 1000;
/** Höchstens so viele Alternativen und passende Katalog-Typen je Post. */
const ALTERNATIVEN_MAX = 2;
/** Zwei Typen gelten als „fast gleich“, wenn sie höchstens so weit auseinanderliegen. */
const KNAPP_ABSTAND = 0.1;
/** „Woran man ihn erkennt“ aus dem Katalog: höchstens so lang (wie ERKENNBAR_AN_MAX). */
const KATALOG_ERKENNBAR_MAX = 300;

/**
 * Gründe, in der Reihenfolge, in der sie als **Hauptgrund** zählen: Was weiter oben steht, muss zuerst gelöst sein, bevor
 * die Gründe darunter überhaupt helfen (ohne Text kein Typ, ohne Typ keine Felder).
 */
const GRUENDE = [
  'ohne-dokument',
  'ohne-text',
  'text-schlecht',
  'paket-passt',
  'kein-typ',
  'bezug-fehlt',
  'typ-neu',
  'typ-knapp',
  'typ-unsicher',
  'pflicht-fehlt',
  'absender-neu',
  'absender-fehlt',
  'felder-unsicher',
  'fehler',
  'bereit',
] as const;
export type Grund = (typeof GRUENDE)[number];

/** Was über den Absender bekannt ist: eine Mappe (eindeutig oder mehrere), nur der Briefkopf, nichts, nicht gerechnet. */
export type AbsenderStand = 'bekannt' | 'mehrdeutig' | 'neu' | 'keiner' | 'offen';

/**
 * Nummernarten, die auf eine **andere** Mappe verweisen (Vertrag, Versicherung, Konto, Behörde …) – im Gegensatz zu
 * Nummern des Briefs selbst (Rechnungs-, Bestell-, Belegnummer). Die Beschriftung kommt aus einer festen Liste
 * (`findeAngaben`), nie aus dem Dokument.
 */
const BEZUG =
  /kunden|kd\.?|vertrag|versicher|mitglied|police|konto|z[äa]hler|steuer|akten|az\.|patient|beitrag|mandat|objekt|mieter|darlehen|schaden|kassenzeichen/i;
const istBezugsnummer = (label: string) => BEZUG.test(label);
/** Nur die Art der Nummer, klein und ohne Punkte („Versicherungs-Nr.“ → „versicherungsnr“) – nie die Nummer selbst. */
const nummernArt = (label: string) =>
  label
    .toLocaleLowerCase('de-DE')
    .replace(/[^a-zäöüß]/g, '')
    .slice(0, 40);

/** Ein Mappentyp aus dem Katalog, dessen Paket nicht installiert ist. */
export interface KatalogTyp {
  paket: string;
  schluessel: string;
  name: string;
  erkennbarAn?: string;
  /** Name des Pakets im Katalog (#1920: „aus dem Paket Fahrzeuge“). */
  paketName?: string;
}

/**
 * Mappentypen aus dem Katalog, deren Paket nicht installiert ist (neueste Version). `erkennbarAn` steht in neueren
 * Katalogen (dms-registry); ältere haben nur den Namen – dann zählt nur der Name als Überschrift.
 */
export function katalogTypen(k: Pick<Katalog, 'pakete'>, installiert: ReadonlySet<string>): KatalogTyp[] {
  const aus: KatalogTyp[] = [];
  for (const p of k.pakete) {
    if (installiert.has(p.id) || p.ersetzt?.some((x) => installiert.has(x))) continue;
    const v = p.versionen[0];
    for (const x of v?.inhalt?.mappentypen ?? []) {
      const roh = x as { schluessel?: unknown; name?: unknown; erkennbarAn?: unknown };
      if (typeof roh.schluessel !== 'string' || typeof roh.name !== 'string' || !roh.name.trim()) continue;
      const er = typeof roh.erkennbarAn === 'string' ? roh.erkennbarAn.trim().slice(0, KATALOG_ERKENNBAR_MAX) : '';
      aus.push({
        paket: p.id,
        schluessel: roh.schluessel,
        name: roh.name.trim(),
        ...(er ? { erkennbarAn: er } : {}),
        ...(p.name?.trim() ? { paketName: p.name.trim() } : {}),
      });
    }
  }
  return aus;
}

/** Was von einem Paket des offiziellen Katalogs gemerkt bleibt; `code` und `braucht` fehlen bis zum ersten Abruf nach #2656. */
export interface GemerktesPaket extends MeldePaket {
  ersetzt?: string[];
  code?: boolean;
  symbol?: string;
  kuerzel?: string;
  darf?: KatalogDarf;
  braucht?: string[];
  laenderteil?: import('./kennenlernen-pakete').LaenderteilAngabe;
}

/** Eine geprüfte Post – nur Kennungen, Zahlen und Gründe. */
export interface DiagnoseFall {
  post: string;
  /** Jahr aus dem Datum im Brief, sonst null. */
  jahr: number | null;
  /** Eingangsweg (fester Wert der Post: Scan, Ordner, E-Mail …). */
  kanal: string | null;
  /** Dokumente der Post (ohne Anlagen) und davon mit Text. */
  dokumente: number;
  mitText: number;
  /** Typ auf Platz 1 bei „Wohin gehört das?“ (null: keiner über der Schwelle) und seine Sicherheit. */
  typ: string | null;
  sicherheit: number;
  weg?: Weg | null;
  alternativen: Array<{ typ: string; sicherheit: number }>;
  /** Passende Mappentypen aus nicht installierten Paketen („haus:zaehlerstand“, Name wie im öffentlichen Katalog). */
  katalog: Array<{ paket: string; typ: string; name: string; sicherheit: number }>;
  /** Arten erkannter Bezugsnummern (nie die Nummer) und ob eine davon zu einer Mappe führt. */
  nummern: string[];
  absender: AbsenderStand;
  /** Pflichtfelder des Typs auf Platz 1 ohne Vorschlag; Vorschläge, die nicht „sicher“ sind. */
  pflichtFehlt: number;
  felderUnsicher: number;
  gruende: Grund[];
  haupt: Grund;
}

/** Zähler je Grund: als Hauptgrund und überhaupt (eine Post kann mehrere Gründe haben). */
interface GrundZahl {
  grund: Grund;
  haupt: number;
  alle: number;
}

/** Das Ergebnis eines Laufs. */
export interface DiagnoseErgebnis {
  am: string;
  von: string | null;
  dauerMs: number;
  abgebrochen?: boolean;
  /** Post in „Neue Post“, die die Person lesen darf; davon geprüft. */
  bestand: number;
  geprueft: number;
  /** Ob der Katalog abgerufen werden konnte (sonst fehlt der Grund „paket-passt“). */
  katalog: 'ok' | 'fehlt';
  schwelle: number;
  gruende: GrundZahl[];
  jeJahr: Array<{ jahr: number | null; anzahl: number; haupt: Grund }>;
  jeTyp: Array<{ typ: string; anzahl: number }>;
  jePaket: Array<{ paket: string; typ: string; name: string; anzahl: number }>;
  jeAbsender: Array<{ absender: AbsenderStand; anzahl: number }>;
  nummernArten: Array<{ art: string; anzahl: number; ohneMappe: number }>;
  /** Einzelne Fälle, höchstens DIAGNOSE_FAELLE_MAX (wichtigster Hauptgrund zuerst). */
  faelle: DiagnoseFall[];
}

/** Was die Rechnung je Post an Rohdaten liefert. */
export interface DiagnoseRoh {
  dokumente: number;
  mitText: number;
  /** Der Scanner hat schlechten Text ins PDF geschrieben, und kein Paket hat ihn neu gelesen (#2335). */
  textSchlecht?: boolean;
  schwelle: number;
  sicherAb: number;
  typen: Array<{ typ: string; sicherheit: number; ohneBeispiele?: boolean; merkmalFehlt?: boolean }>;
  katalog: DiagnoseFall['katalog'];
  /** Erkannte Nummern (nur die Beschriftung) und ob die Erkennung eine Mappe direkt im Text fand. */
  nummern: string[];
  direktesZiel: boolean;
  absender: AbsenderStand;
  pflichtFehlt: number;
  felderUnsicher: number;
}

/** Gründe am Typ auf Platz 1 (über der Schwelle): unsicher, knapp, neu, Merkmal fehlt, Felder. */
function typGruende(r: DiagnoseRoh, vorn: DiagnoseRoh['typen'][number]): Array<Grund | false> {
  const b = r.typen[1];
  return [
    vorn.sicherheit < r.sicherAb && 'typ-unsicher',
    !!b && b.sicherheit >= r.schwelle && vorn.sicherheit - b.sicherheit <= KNAPP_ABSTAND && 'typ-knapp',
    !!vorn.ohneBeispiele && 'typ-neu',
    !!vorn.merkmalFehlt && 'bezug-fehlt',
    r.pflichtFehlt > 0 && 'pflicht-fehlt',
    r.felderUnsicher > 0 && 'felder-unsicher',
  ];
}

/** Gründe einer Post aus den Rohdaten, sortiert nach GRUENDE; leer → „bereit“. */
export function gruendeVon(r: DiagnoseRoh): Grund[] {
  if (!r.dokumente) return ['ohne-dokument'];
  if (!r.mitText) return ['ohne-text'];
  const a = r.typen[0];
  const vorn = a && a.sicherheit >= r.schwelle ? a : null;
  // Ein Typ aus dem Katalog hilft nur, wenn Ablago selbst keinen sicheren hat – oder der Katalog-Typ besser passt.
  const k = r.katalog[0];
  const g = new Set<Grund | false>([
    !!r.textSchlecht && (!vorn || vorn.sicherheit < r.sicherAb) && 'text-schlecht',
    ...(vorn ? typGruende(r, vorn) : ['kein-typ' as const]),
    !!k && (!vorn || vorn.sicherheit < r.sicherAb || k.sicherheit > vorn.sicherheit) && 'paket-passt',
    r.nummern.some(istBezugsnummer) && !r.direktesZiel && 'bezug-fehlt',
    r.absender === 'neu' && 'absender-neu',
    r.absender === 'keiner' && 'absender-fehlt',
  ]);
  const liste = GRUENDE.filter((x) => g.has(x));
  return liste.length ? liste : ['bereit'];
}

const rang = (g: Grund) => GRUENDE.indexOf(g);
const rund = (x: number) => Math.round(x * 100) / 100;

/** Einen Fall bauen (Rohdaten → nur Kennungen, Zahlen und Gründe). */
export function fallAus(
  post: string,
  r: DiagnoseRoh,
  rahmen: { jahr: number | null; kanal: string | null; weg?: Weg | null },
): DiagnoseFall {
  const gruende = gruendeVon(r);
  const [a, ...rest] = r.typen;
  const vorn = a && a.sicherheit >= r.schwelle ? a : null;
  return {
    post,
    jahr: rahmen.jahr,
    kanal: rahmen.kanal,
    dokumente: r.dokumente,
    mitText: r.mitText,
    typ: vorn?.typ ?? null,
    sicherheit: rund(a?.sicherheit ?? 0),
    ...(rahmen.weg !== undefined ? { weg: rahmen.weg } : {}),
    alternativen: (vorn ? rest : r.typen).slice(0, ALTERNATIVEN_MAX).map((x) => ({ typ: x.typ, sicherheit: rund(x.sicherheit) })),
    katalog: r.katalog.slice(0, ALTERNATIVEN_MAX).map((x) => ({ ...x, sicherheit: rund(x.sicherheit) })),
    nummern: [...new Set(r.nummern.filter(istBezugsnummer).map(nummernArt))].filter(Boolean),
    absender: r.absender,
    pflichtFehlt: r.pflichtFehlt,
    felderUnsicher: r.felderUnsicher,
    gruende,
    haupt: gruende[0],
  };
}

/** Ein Fall, wenn die Prüfung einer Post fehlschlug. */
export const fehlerFall = (post: string, rahmen: { jahr: number | null; kanal: string | null }): DiagnoseFall => ({
  post,
  ...rahmen,
  dokumente: 0,
  mitText: 0,
  typ: null,
  sicherheit: 0,
  alternativen: [],
  katalog: [],
  nummern: [],
  absender: 'offen',
  pflichtFehlt: 0,
  felderUnsicher: 0,
  gruende: ['fehler'],
  haupt: 'fehler',
});

const zaehle = <K>(m: Map<K, number>, k: K, n = 1) => m.set(k, (m.get(k) ?? 0) + n);
const absteigend = <T extends { anzahl: number }>(a: T, b: T) => b.anzahl - a.anzahl;

/** Alles zusammenzählen: je Grund, Jahr, Typ, Katalog-Paket, Absender und Nummernart. */
export function fasseDiagnoseZusammen(
  faelle: readonly DiagnoseFall[],
  rahmen: Pick<DiagnoseErgebnis, 'am' | 'von' | 'dauerMs' | 'bestand' | 'katalog' | 'schwelle'> & { abgebrochen?: boolean },
): DiagnoseErgebnis {
  const haupt = new Map<Grund, number>();
  const alle = new Map<Grund, number>();
  const jahr = new Map<number | null, Map<Grund, number>>();
  const typ = new Map<string, number>();
  const paket = new Map<string, number>();
  const katalogName = new Map<string, string>();
  const absender = new Map<AbsenderStand, number>();
  const nummern = new Map<string, { anzahl: number; ohneMappe: number }>();
  for (const f of faelle) {
    zaehle(haupt, f.haupt);
    for (const g of f.gruende) zaehle(alle, g);
    const j = jahr.get(f.jahr) ?? new Map<Grund, number>();
    zaehle(j, f.haupt);
    jahr.set(f.jahr, j);
    if (f.typ) zaehle(typ, f.typ);
    if (f.katalog[0]) {
      const k = `${f.katalog[0].paket}\u0000${f.katalog[0].typ}`;
      zaehle(paket, k);
      katalogName.set(k, f.katalog[0].name);
    }
    zaehle(absender, f.absender);
    for (const n of f.nummern) {
      const x = nummern.get(n) ?? { anzahl: 0, ohneMappe: 0 };
      x.anzahl++;
      if (f.gruende.includes('bezug-fehlt')) x.ohneMappe++;
      nummern.set(n, x);
    }
  }
  const summe = (m: Map<Grund, number>) => [...m.values()].reduce((a, b) => a + b, 0);
  return {
    ...rahmen,
    ...(rahmen.abgebrochen ? { abgebrochen: true } : {}),
    geprueft: faelle.length,
    gruende: GRUENDE.filter((g) => alle.has(g))
      .map((g) => ({ grund: g, haupt: haupt.get(g) ?? 0, alle: alle.get(g) ?? 0 }))
      .sort((a, b) => b.haupt - a.haupt || b.alle - a.alle || rang(a.grund) - rang(b.grund)),
    jeJahr: [...jahr.entries()]
      .map(([j, m]) => ({
        jahr: j,
        anzahl: summe(m),
        haupt: [...m.entries()].sort((a, b) => b[1] - a[1] || rang(a[0]) - rang(b[0]))[0][0],
      }))
      .sort((a, b) => (b.jahr ?? -1) - (a.jahr ?? -1)),
    jeTyp: [...typ.entries()].map(([t, anzahl]) => ({ typ: t, anzahl })).sort(absteigend),
    jePaket: [...paket.entries()]
      .map(([k, anzahl]) => {
        const [p, t] = k.split('\u0000');
        return { paket: p, typ: t, name: katalogName.get(k) ?? t, anzahl };
      })
      .sort(absteigend),
    jeAbsender: [...absender.entries()].map(([a, anzahl]) => ({ absender: a, anzahl })).sort(absteigend),
    nummernArten: [...nummern.entries()].map(([art, x]) => ({ art, ...x })).sort(absteigend),
    faelle: [...faelle].sort((a, b) => rang(a.haupt) - rang(b.haupt)).slice(0, DIAGNOSE_FAELLE_MAX),
  };
}

/** Gespeichertes Ergebnis lesen; Ungültiges → null. */
export function liesDiagnose(v: unknown): DiagnoseErgebnis | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const e = v as Partial<DiagnoseErgebnis>;
  return typeof e.am === 'string' && Array.isArray(e.gruende) && Array.isArray(e.faelle) ? (e as DiagnoseErgebnis) : null;
}

/** Feste Kurztexte der Gründe für den Bericht zum Weitergeben (Deutsch, wie „Zahlen kopieren“ beim Selbsttest). */
const GRUND_TEXT: Record<Grund, string> = {
  'ohne-dokument': 'Post ohne Dokument',
  'ohne-text': 'Dokument ohne Text (Texterkennung fehlt)',
  'text-schlecht': 'Text vom Scanner schlecht',
  'paket-passt': 'passender Mappentyp nur in einem nicht installierten Paket',
  'kein-typ': 'kein Mappentyp erkannt',
  'bezug-fehlt': 'Bezugsnummer erkannt, aber keine Mappe dazu',
  'typ-neu': 'Mappentyp erkannt, aber noch keine Mappe dieses Typs',
  'typ-knapp': 'zwei Mappentypen fast gleich',
  'typ-unsicher': 'Mappentyp nur „wahrscheinlich“',
  'pflicht-fehlt': 'Pflichtfelder nicht aus dem Dokument',
  'absender-neu': 'Absender erkannt, aber noch nicht in Ablago',
  'absender-fehlt': 'kein Absender erkannt',
  'felder-unsicher': 'Felder nur unsicher erkannt',
  fehler: 'Prüfung fehlgeschlagen',
  bereit: 'nichts gefunden, was hindert (zuordnungsbereit)',
};
const grundText = (g: Grund) => GRUND_TEXT[g];

const prozent = (n: number, von: number) => (von ? Math.round((n / von) * 100) : 0);

/**
 * Bericht zum Weitergeben: Zahlen, Gründe und je Post eine Zeile mit ihrer Kennung (eine zufällige Id, mit der man die Post
 * unter /ablage/mappe/<Kennung> wiederfindet) – ohne Titel, Namen, Nummern oder Beträge. Mappentypen aus Paketen mit ihrer Kennung (`kennung`), eigene nur nummeriert.
 */
export function berichtText(e: DiagnoseErgebnis, kennung: (typId: string) => string | null, version?: string): string {
  const eigene = new Map<string, string>();
  const typ = (id: string) => kennung(id) ?? eigene.get(id) ?? (eigene.set(id, `eigener Typ ${eigene.size + 1}`), eigene.get(id)!);
  const s = (x: number) => `${Math.round(x * 100)} %`;
  const z: string[] = [
    `Warum liegt das in Neue Post?${version ? ` (Ablago ${version})` : ''}: ${e.geprueft} von ${e.bestand} Post geprüft${e.abgebrochen ? ', abgebrochen' : ''}, Schwelle ${s(e.schwelle)}, Katalog ${e.katalog === 'ok' ? 'abgeglichen' : 'nicht erreichbar'}`,
    '',
    'Hauptgrund (Anteil · Anzahl · insgesamt genannt):',
    ...e.gruende.map((g) => `- ${grundText(g.grund)}: ${prozent(g.haupt, e.geprueft)} % · ${g.haupt} · ${g.alle}`),
  ];
  if (e.jeJahr.length)
    z.push(
      '',
      'Je Jahr im Brief (Anzahl · häufigster Hauptgrund):',
      ...e.jeJahr.map((j) => `- ${j.jahr ?? 'ohne Datum'}: ${j.anzahl} · ${grundText(j.haupt)}`),
    );
  if (e.jePaket.length) z.push('', 'Passt zu nicht installiertem Paket:', ...e.jePaket.map((p) => `- ${p.paket}:${p.typ}: ${p.anzahl}`));
  if (e.nummernArten.length)
    z.push('', 'Bezugsnummern (Art · Anzahl · ohne Mappe):', ...e.nummernArten.map((n) => `- ${n.art}: ${n.anzahl} · ${n.ohneMappe}`));
  if (e.jeAbsender.length) z.push('', `Absender: ${e.jeAbsender.map((a) => `${a.absender} ${a.anzahl}`).join(' · ')}`);
  if (e.jeTyp.length) z.push('', 'Vorgeschlagene Mappentypen:', ...e.jeTyp.map((x) => `- ${typ(x.typ)}: ${x.anzahl}`));
  z.push(
    '',
    'Je Post (Nr · Kennung · Jahr · Eingang · Dokumente mit Text · Typ · Alternativen · Katalog · Nummern · Absender · Felder · Gründe):',
  );
  e.faelle.forEach((f, i) => {
    const teile = [
      `${i + 1}`,
      f.post,
      `${f.jahr ?? '–'}`,
      f.kanal ?? '–',
      `${f.mitText}/${f.dokumente}`,
      f.typ ? `${typ(f.typ)} ${s(f.sicherheit)}${f.weg ? ` (${f.weg})` : ''}` : `kein Typ (${s(f.sicherheit)})`,
      f.alternativen.map((a) => `${typ(a.typ)} ${s(a.sicherheit)}`).join(', ') || '–',
      f.katalog.map((k) => `${k.paket}:${k.typ} ${s(k.sicherheit)}`).join(', ') || '–',
      f.nummern.join(', ') || '–',
      f.absender,
      `Pflicht fehlt ${f.pflichtFehlt}, unsicher ${f.felderUnsicher}`,
      f.gruende.join(', '),
    ];
    z.push(teile.join(' · '));
  });
  return z.join('\n');
}
