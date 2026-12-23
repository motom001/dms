/**
 * Auskunft für Benutzer (#471): Daten eines Benutzerkontos nach Art. 15 DSGVO – auch für deaktivierte Benutzer.
 *
 * Klar getrennt von der Auskunft über Mappen (#396), aber dieselbe Ausgabe: Die ZIP enthält die Benutzer-Mappe wie jede
 * Auskunft und dazu das Konto (Konto.html, Taetigkeiten.csv, konto.json):
 *   - Profil, Abwesenheit, Einstellungen; Zwei-Faktor nur „an/aus“, Passkeys nur Name und Zeitpunkte
 *   - Sitzungen, Anmeldesperren des Kontos, API-Schlüssel (Name, angelegt, zuletzt benutzt), Vertretungen
 *   - Aufgaben an die Person und von ihr, Favoriten
 *   - Tätigkeiten: Einträge in Historien mit Art der Mappe, Nummer, Zeitpunkt und Art – ohne Inhalte der Mappen
 * Nie: Passwort-Hash, Geheimnisse, Schlüssel, Codes, verschlüsselte Werte, Titel oder Werte fremder Mappen.
 */
import { csv } from '../export/vollexport';
import type { Repo } from '../repo';
import { t } from '../sprache/sprache';
import { istVerschluesselt } from '../geheimnisse/tresor';
import { nummerVon } from '../../../shared/src/loeschprotokoll';
import { HISTORIENARTEN, type Benutzer, type Historienart, type Mappentyp, type Sitzung, type Vertretung } from '../../../shared/src/model';
import { anbieterName } from '../../../shared/src/anbieter';
import { sprache } from '../../../shared/src/sprache';
import { zeitText } from '../../../shared/src/region';
import type { BenutzerAuskunftVorschau } from '../../../shared/src/auskunft';

/** Höchstens so viele Tätigkeiten (neueste zuerst); mehr steht als Hinweis in der Auskunft. */
const TAETIGKEITEN_MAX = 100_000;

/** Was die Konten beitragen – in der Route gesammelt (Konten, API-Schlüssel, Anmeldeschutz). */
export interface KontoAngaben {
  benutzer: Benutzer;
  /** Eintrag aus dem Export der Konten (#254): mit Einstellungen und Passkeys, ohne Passwort. */
  export: { einstellungen?: unknown; passkeys?: unknown } | undefined;
  vertretungen: Vertretung[];
  sitzungen: Sitzung[];
  zweiFaktor: boolean;
  apiSchluessel: Array<{ name: string; erstellt: string; zuletztBenutzt: string | null; ablauf: string | null }>;
  sperren: Array<{ art: string; seit: string | null; bis: string | null; versuche: number | null }>;
  /** Profilbild (#431), falls gespeichert. */
  profilbild?: { bild: Buffer; art: string; quelle: string } | null;
}

export interface KontoAuskunft {
  profil: {
    name: string;
    email: string;
    aktiv: boolean;
    erstellt: string;
    letzteAnmeldung: string | null;
    /** Anbieter, über den sich die Person anmeldet; null = lokaler Benutzer. */
    anbieter: { aussteller: string; seit: string } | null;
    deaktiviert: string | null;
    verwaltung: string[];
    abwesenheit: { an: boolean; von: string | null; bis: string | null } | null;
  };
  zweiFaktor: boolean;
  /** Profilbild (#431): Datei in der Auskunft und woher es kommt; null = keines. */
  profilbild: { datei: string; quelle: string; inhalt?: Buffer } | null;
  passkeys: Array<{ name: string; erstellt: string | null; zuletzt: string | null }>;
  sitzungen: Array<{ erstellt: string; zuletztAktiv: string; ablauf: string; geraet: string; ip: string }>;
  sperren: KontoAngaben['sperren'];
  apiSchluessel: KontoAngaben['apiSchluessel'];
  vertretungen: Array<{ von: string; beginn: string; ende: string | null }>;
  einstellungen: Record<string, unknown>;
  aufgaben: Array<{
    erstellt: string;
    rolle: 'an' | 'von';
    art: string;
    text: string;
    datum: string | null;
    erledigt: string | null;
    mappe: string;
  }>;
  favoriten: string[];
  taetigkeiten: Array<{ zeit: string; art: string; typ: string; mappe: string }>;
  /** Mehr als TAETIGKEITEN_MAX Tätigkeiten: nur die neuesten sind enthalten. */
  gekuerzt: boolean;
}

type KontoRepo = Pick<Repo, 'aufgabenDurch' | 'alleFavoriten' | 'historieDurch' | 'holeMappen'>;

/** Mappe als „Art Nummer“ – ohne Titel und Werte (sie können Daten anderer enthalten). */
async function mappenTexte(
  repo: KontoRepo,
  typen: Map<string, Mappentyp>,
  ids: string[],
): Promise<Map<string, { typ: string; text: string }>> {
  const r = new Map<string, { typ: string; text: string }>();
  const alle = [...new Set(ids)];
  for (let i = 0; i < alle.length; i += 500)
    for (const m of await repo.holeMappen(alle.slice(i, i + 500))) {
      const typ = typen.get(m.typId);
      const nr = nummerVon(typ, m.werte);
      r.set(m.id, { typ: typ?.name ?? '', text: [typ?.name ?? '', nr ?? `#${m.id.slice(0, 8)}`].filter(Boolean).join(' ') });
    }
  return r;
}

/** Einstellungen der Person ohne verschlüsselte Werte. */
function ohneGeheim(e: unknown): Record<string, unknown> {
  if (!e || typeof e !== 'object') return {};
  return Object.fromEntries(Object.entries(e as Record<string, unknown>).filter(([, v]) => !istVerschluesselt(v)));
}

function passkeysVon(p: unknown): KontoAuskunft['passkeys'] {
  if (!Array.isArray(p)) return [];
  return p.map((x: { name?: unknown; erstellt?: unknown; zuletzt?: unknown }) => ({
    name: String(x.name ?? ''),
    erstellt: typeof x.erstellt === 'string' ? x.erstellt : null,
    zuletzt: typeof x.zuletzt === 'string' ? x.zuletzt : null,
  }));
}

/** Konto und das, was in der Ablage an der Person hängt, zusammenstellen. */
export async function kontoAuskunft(repo: KontoRepo, typen: Map<string, Mappentyp>, k: KontoAngaben): Promise<KontoAuskunft> {
  const id = k.benutzer.id;
  const [aufgaben, favoriten, historie] = await Promise.all([
    repo.aufgabenDurch(id),
    repo.alleFavoriten().then((f) => f.filter((x) => x.benutzerId === id)),
    repo.historieDurch(id, TAETIGKEITEN_MAX + 1),
  ]);
  const gekuerzt = historie.length > TAETIGKEITEN_MAX;
  const taetig = historie.slice(0, TAETIGKEITEN_MAX);
  const mappe = await mappenTexte(repo, typen, [
    ...aufgaben.map((a) => a.mappeId),
    ...favoriten.map((f) => f.mappeId),
    ...taetig.map((h) => h.mappeId),
  ]);
  const weg = { typ: '', text: t('meldungen.auskunft.konto.geloeschte-mappe') };
  const text = (mappeId: string) => (mappe.get(mappeId) ?? weg).text;
  const b = k.benutzer;
  const a = b.abwesenheit;
  return {
    profil: {
      name: b.name,
      email: b.email,
      aktiv: b.aktiv,
      erstellt: b.erstellt,
      letzteAnmeldung: b.letzteAnmeldung,
      anbieter: b.anbieter ?? null,
      deaktiviert: b.deaktiviert ?? null,
      verwaltung: b.verwaltung ?? [],
      abwesenheit: a ? { an: !!a.an, von: a.von ?? null, bis: a.bis ?? null } : null,
    },
    zweiFaktor: k.zweiFaktor,
    profilbild: k.profilbild ? { datei: profilbildName(k.profilbild.art), quelle: k.profilbild.quelle, inhalt: k.profilbild.bild } : null,
    passkeys: passkeysVon(k.export?.passkeys),
    sitzungen: k.sitzungen.map((s) => ({
      erstellt: s.erstellt,
      zuletztAktiv: s.zuletztAktiv,
      ablauf: s.ablauf,
      geraet: s.geraet,
      ip: s.ip,
    })),
    sperren: k.sperren,
    apiSchluessel: k.apiSchluessel,
    vertretungen: k.vertretungen.map((v) => ({ von: v.adminName, beginn: v.beginn, ende: v.ende })),
    einstellungen: ohneGeheim(k.export?.einstellungen),
    aufgaben: aufgaben.map((x) => ({
      erstellt: x.erstellt,
      rolle: x.empfaengerId === id ? 'an' : 'von',
      art: x.art,
      text: x.text,
      datum: x.datum ?? null,
      erledigt: x.erledigt,
      mappe: text(x.mappeId),
    })),
    favoriten: favoriten.map((f) => text(f.mappeId)),
    taetigkeiten: taetig.map((h) => ({
      zeit: h.zeit,
      art: HISTORIENARTEN[h.art as Historienart] ?? h.art,
      typ: (mappe.get(h.mappeId) ?? weg).typ,
      mappe: text(h.mappeId),
    })),
    gekuerzt,
  };
}

/** Vorschau in der Werkbank: Zahlen statt Inhalte. */
export function kontoVorschau(
  k: KontoAuskunft,
  b: Benutzer,
  mappe: { vorhanden: boolean; dokumente: number; notizen: number; historie: number },
): BenutzerAuskunftVorschau {
  return {
    benutzer: { id: b.id, name: b.name, email: b.email, aktiv: b.aktiv, deaktiviert: b.deaktiviert ?? null },
    mappe: mappe.vorhanden,
    zweiFaktor: k.zweiFaktor,
    gekuerzt: k.gekuerzt,
    anzahl: {
      aufgaben: k.aufgaben.length,
      favoriten: k.favoriten.length,
      taetigkeiten: k.taetigkeiten.length,
      sitzungen: k.sitzungen.length,
      apiSchluessel: k.apiSchluessel.length,
      passkeys: k.passkeys.length,
      vertretungen: k.vertretungen.length,
      dokumente: mappe.dokumente,
      notizen: mappe.notizen,
      historie: mappe.historie,
    },
  };
}

/* ---------- Dateien in der ZIP ---------- */

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const zeit = (s: string | null) => (s ? zeitText(new Date(s), { dateStyle: 'medium', timeStyle: 'short' }) : '–');
const ja = (b: boolean) => t(b ? 'meldungen.auskunft.konto.ja' : 'meldungen.auskunft.konto.nein');

function tabelle(kopf: string, zeilen: string[][], leer = t('meldungen.auskunft.konto.keine')): string {
  if (!zeilen.length) return `<p><small>${esc(leer)}</small></p>`;
  const k = kopf.split('|');
  return `<table><thead><tr>${k.map((x) => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${zeilen
    .map((z) => `<tr>${z.map((x) => `<td>${esc(x)}</td>`).join('')}</tr>`)
    .join('')}</tbody></table>`;
}

/** Tätigkeiten zusammengefasst: je Art der Mappe und Art der Änderung die Anzahl und der Zeitraum. */
function zusammenfassung(k: KontoAuskunft): string[][] {
  const g = new Map<string, { typ: string; art: string; n: number; von: string; bis: string }>();
  for (const x of k.taetigkeiten) {
    const typ = x.typ;
    const key = `${typ}|${x.art}`;
    const e = g.get(key);
    if (!e) g.set(key, { typ, art: x.art, n: 1, von: x.zeit, bis: x.zeit });
    else {
      e.n++;
      if (x.zeit < e.von) e.von = x.zeit;
      if (x.zeit > e.bis) e.bis = x.zeit;
    }
  }
  return [...g.values()].sort((a, b) => b.n - a.n).map((e) => [e.typ, e.art, String(e.n), zeit(e.von), zeit(e.bis)]);
}

function kontoHtml(k: KontoAuskunft, titel: string): string {
  const p = k.profil;
  const abschnitt = (s: string) => `<h2>${esc(t.frei(`meldungen.auskunft.konto.${s}`))}</h2>`;
  const profil: Array<[string, string]> = [
    [t('meldungen.auskunft.konto.name'), p.name],
    [t('meldungen.auskunft.konto.email'), p.email],
    [t('meldungen.auskunft.konto.aktiv'), ja(p.aktiv)],
    [t('meldungen.auskunft.konto.angelegt'), zeit(p.erstellt)],
    [t('meldungen.auskunft.konto.letzte-anmeldung'), zeit(p.letzteAnmeldung)],
    ...(p.anbieter
      ? [[t('meldungen.auskunft.konto.anbieter'), `${anbieterName(p.anbieter.aussteller)} (${zeit(p.anbieter.seit)})`] as [string, string]]
      : []),
    ...(p.deaktiviert ? [[t('meldungen.auskunft.konto.deaktiviert'), zeit(p.deaktiviert)] as [string, string]] : []),
    [t('meldungen.auskunft.konto.verwaltung'), p.verwaltung.join(', ') || '–'],
    [t('meldungen.auskunft.konto.zwei-faktor'), ja(k.zweiFaktor)],
    ...(p.abwesenheit?.an
      ? [[t('meldungen.auskunft.konto.abwesend'), `${p.abwesenheit.von ?? ''} – ${p.abwesenheit.bis ?? ''}`] as [string, string]]
      : []),
  ];
  return `<!doctype html>
<html lang="${esc(sprache())}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(t('meldungen.auskunft.konto.titel', { titel }))}</title>
<style>
body{font:15px/1.5 system-ui,sans-serif;max-width:60rem;margin:2rem auto;padding:0 1rem;color:#1d2330;background:#fff}
h1{font-size:1.5rem;margin:0}h2{font-size:1.2rem;margin-top:2rem;border-bottom:1px solid #d6dbe3}small{color:#5d6675}
dl{display:grid;grid-template-columns:minmax(8rem,14rem) 1fr;gap:.2rem 1rem}dt{color:#5d6675}dd{margin:0;overflow-wrap:anywhere}
table{border-collapse:collapse;width:100%;font-size:.9rem}th,td{text-align:left;padding:.2rem .5rem;border-bottom:1px solid #e3e7ee;vertical-align:top;overflow-wrap:anywhere}
@media (max-width:40rem){dl{grid-template-columns:1fr}}
</style></head><body>
<h1>${esc(t('meldungen.auskunft.konto.titel', { titel }))}</h1>
<p><small>${esc(t('meldungen.auskunft.konto.einleitung'))}</small></p>
${abschnitt('profil')}
<dl>${profil.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>
${abschnitt('passkeys')}
${tabelle(
  t('meldungen.auskunft.konto.kopf.passkeys'),
  k.passkeys.map((x) => [x.name, zeit(x.erstellt), zeit(x.zuletzt)]),
)}
${abschnitt('sitzungen')}
${tabelle(
  t('meldungen.auskunft.konto.kopf.sitzungen'),
  k.sitzungen.map((x) => [zeit(x.erstellt), zeit(x.zuletztAktiv), zeit(x.ablauf), x.geraet, x.ip]),
)}
${abschnitt('sperren')}
${tabelle(
  t('meldungen.auskunft.konto.kopf.sperren'),
  k.sperren.map((x) => [x.art, zeit(x.seit), zeit(x.bis), x.versuche === null ? '' : String(x.versuche)]),
)}
${abschnitt('api-schluessel')}
${tabelle(
  t('meldungen.auskunft.konto.kopf.api'),
  k.apiSchluessel.map((x) => [x.name, zeit(x.erstellt), zeit(x.zuletztBenutzt), zeit(x.ablauf)]),
)}
${abschnitt('vertretungen')}
${tabelle(
  t('meldungen.auskunft.konto.kopf.vertretungen'),
  k.vertretungen.map((x) => [x.von, zeit(x.beginn), zeit(x.ende)]),
)}
${abschnitt('aufgaben')}
${tabelle(
  t('meldungen.auskunft.konto.kopf.aufgaben'),
  k.aufgaben.map((x) => [
    zeit(x.erstellt),
    t.frei(`meldungen.auskunft.konto.rolle.${x.rolle}`),
    x.text,
    x.mappe,
    x.datum ?? '',
    x.erledigt ? zeit(x.erledigt) : t('meldungen.auskunft.konto.offen'),
  ]),
)}
${abschnitt('favoriten')}
${k.favoriten.length ? `<ul>${k.favoriten.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : `<p><small>${esc(t('meldungen.auskunft.konto.keine'))}</small></p>`}
${abschnitt('taetigkeiten')}
<p><small>${esc(t('meldungen.auskunft.konto.taetigkeiten-hinweis', { anzahl: k.taetigkeiten.length }))}${k.gekuerzt ? ` ${esc(t('meldungen.auskunft.konto.gekuerzt', { anzahl: TAETIGKEITEN_MAX }))}` : ''}</small></p>
${tabelle(t('meldungen.auskunft.konto.kopf.zusammenfassung'), zusammenfassung(k))}
</body></html>
`;
}

/** Konto.html, Taetigkeiten.csv und konto.json für die ZIP (in der Sprache der Installation, wie die übrige Auskunft). */
/** Dateiname des Profilbilds in der Auskunft. */
const profilbildName = (art: string) => `Profilbild.${art === 'image/jpeg' ? 'jpg' : art === 'image/webp' ? 'webp' : 'png'}`;

export function kontoDateien(k: KontoAuskunft, titel: string): Array<{ name: string; daten: Buffer }> {
  // Das Bild als eigene Datei (#431); in konto.json nur ihr Name und die Quelle.
  const json = { ...k, profilbild: k.profilbild && { datei: k.profilbild.datei, quelle: k.profilbild.quelle } };
  return [
    ...(k.profilbild?.inhalt ? [{ name: k.profilbild.datei, daten: k.profilbild.inhalt }] : []),
    { name: 'Konto.html', daten: Buffer.from(kontoHtml(k, titel), 'utf8') },
    {
      name: 'Taetigkeiten.csv',
      daten: csv(
        t('meldungen.auskunft.konto.kopf.taetigkeiten').split('|'),
        k.taetigkeiten.map((x) => [x.zeit, x.art, x.typ, x.mappe]),
      ),
    },
    { name: 'konto.json', daten: Buffer.from(JSON.stringify(json, null, 2), 'utf8') },
  ];
}
