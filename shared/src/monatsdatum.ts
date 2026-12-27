/**
 * Datumsfeld mit Genauigkeit „Monat“ oder „Jahr“ (#1722, #1715): nächste HU „04/2028“, Ablauf einer Karte, Garantie
 * „bis März 2027“, Eichfrist „geeicht bis 2031“.
 *
 * - **Gespeichert** wird ein echtes Datum (JJJJ-MM-TT) – so stimmen Fristen, Erinnerungen, Kalender, Filter und
 *   Sortierung ohne Sonderfall. Welcher Tag, sagt `monatstag` am Feld: `letzter` (Vorgabe – „HU fällig“ endet am
 *   Monatsende, „geeicht bis 2031“ am 31.12.) oder `erster` (Abrechnungsmonat, Beginn).
 * - **Angezeigt** wird nur Monat oder Jahr, „04/2028“ bzw. „2031“ – so steht es auf Plakette, Karte und HU-Bericht, in
 *   jeder Sprache gleich.
 * - **Eingegeben** genügen Monat und Jahr („04/2028“, „4/2028“, „04.2028“, „042028“, „2028-04“, „04/28“ wie auf der
 *   Plakette, „April 2028“, #2620) bzw. das Jahr; ein ganzes Datum gilt für seinen Monat bzw. sein Jahr.
 *
 * Ohne Importe, damit Modell, Erkennung und Oberfläche die Datei nutzen können, ohne einen Kreis zu schließen.
 */

/** Genauigkeiten eines Datumsfelds; `tag` ist die Vorgabe (wie vor #1722). */
export const DATUM_GENAUIGKEITEN = ['tag', 'monat', 'jahr'] as const;
export type DatumGenauigkeit = (typeof DATUM_GENAUIGKEITEN)[number];
/** Welcher Tag gespeichert wird (#1715); `letzter` ist die Vorgabe (wie bei #1722). */
export const MONATSTAGE = ['letzter', 'erster'] as const;
export type Monatstag = (typeof MONATSTAGE)[number];

/** Ab dieser Version kennt Ablago die Genauigkeit Monat (#1722). */
export const DMS_DATUM_MONAT_AB = '0.336.0';
/** Ab dieser Version kennt Ablago die Genauigkeit Jahr und `monatstag` (#1715). Beim Einreihen auf die Version setzen, mit der sie erscheint. */
export const DMS_DATUM_JAHR_AB = '0.355.0';

/** Was die Funktionen am Feld lesen. */
export type GenauFeld = { typ?: string; genauigkeit?: string | null; monatstag?: string | null } | undefined;

/** Ein Datumsfeld, das nur den Monat kennt. */
export const nurMonat = (f: GenauFeld): boolean => f?.typ === 'datum' && f.genauigkeit === 'monat';
/** Ein Datumsfeld, das nur das Jahr kennt (#1715). */
export const nurJahr = (f: GenauFeld): boolean => f?.typ === 'datum' && f.genauigkeit === 'jahr';
/** Ein Datumsfeld ohne Tag: Genauigkeit Monat oder Jahr (#1715). */
export const ohneTag = (f: GenauFeld): boolean => nurMonat(f) || nurJahr(f);
/** Speichert das Feld den Ersten statt des Letzten (#1715)? */
const ersterTag = (f: GenauFeld): boolean => f?.monatstag === 'erster';

const zwei = (n: number) => String(n).padStart(2, '0');

/** Letzter Tag eines Monats als JJJJ-MM-TT; null = kein Monat (1–12) oder Jahr außerhalb 1000–9999. */
function letzter(jahr: number, monat: number): string | null {
  if (!Number.isInteger(jahr) || !Number.isInteger(monat) || monat < 1 || monat > 12 || jahr < 1000 || jahr > 9999) return null;
  return `${jahr}-${zwei(monat)}-${zwei(new Date(Date.UTC(jahr, monat, 0)).getUTCDate())}`;
}

/**
 * Gespeicherte Form (#1722): „2028-04“ oder ein Tag im April 2028 („2028-04-15“) → „2028-04-30“. null = weder Monat
 * noch gültiges Datum – die Prüfung meldet es dann.
 */
export function monatsletzter(v: string): string | null {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(v.trim());
  if (!m) return null;
  const ende = letzter(+m[1], +m[2]);
  if (!ende || (m[3] && (+m[3] < 1 || +m[3] > +ende.slice(8)))) return null;
  return ende;
}

/** Anzeige (#1722): „2028-04-30“ → „04/2028“; was kein Datum ist, bleibt, wie es ist. */
export function monatText(iso: string): string {
  const m = /^(\d{4})-(\d{2})(?:-\d{2})?$/.exec(iso);
  return m ? `${m[2]}/${m[1]}` : iso;
}

/** Monatsnamen, deutsch und englisch; ab drei Buchstaben genügt der Anfang („Sept.“). */
const MONATSNAMEN = [
  ['januar', 'january', 'jänner'],
  ['februar', 'february'],
  ['märz', 'march', 'maerz', 'mrz'],
  ['april'],
  ['mai', 'may'],
  ['juni', 'june'],
  ['juli', 'july'],
  ['august'],
  ['september'],
  ['oktober', 'october'],
  ['november'],
  ['dezember', 'december'],
];

/** Jahr aus vier oder zwei Ziffern: „28“ → 2028. */
const jahrAus = (s: string) => (s.length === 2 ? 2000 + +s : +s);

/** „April 2028“, „Apr. 28“, „15. April 2028“ → Monatsletzter. */
function mitMonatsnamen(s: string): string | null {
  const m = /^(?:(\d{1,2})\.?\s*)?(\p{L}{3,})\.?\s*(\d{4}|\d{2})$/u.exec(s);
  if (!m || (m[1] && (+m[1] < 1 || +m[1] > 31))) return null;
  const monat = MONATSNAMEN.findIndex((namen) => namen.some((n) => n.startsWith(m[2].toLowerCase()))) + 1;
  return letzter(jahrAus(m[3]), monat);
}

/**
 * Getippter Monat (#1722): „04/2028“, „4/2028“, „04.2028“, „4 2028“, „042028“, „2028-04“, „04/28“, „April 2028“ (#2620)
 * oder ein Datum („15.04.2028“, „2028-04-15“) → Monatsletzter. null = nichts Lesbares.
 */
export function leseMonat(text: string): string | null {
  const s = text.trim();
  const iso = monatsletzter(s);
  if (iso) return iso;
  const kurz = /^(\d{1,2})\s*\/\s*(\d{2})$/.exec(s);
  if (kurz) return letzter(jahrAus(kurz[2]), +kurz[1]);
  const m = /^(?:(\d{1,2})\.)?(\d{1,2})\s*[./\s]\s*(\d{4})$|^(\d{2})(\d{4})$/.exec(s);
  if (!m) return mitMonatsnamen(s);
  return m[4] ? letzter(+m[5], +m[4]) : m[1] && (+m[1] < 1 || +m[1] > 31) ? null : letzter(+m[3], +m[2]);
}

/**
 * Setzt beim Tippen den Schrägstrich hinter den Monat (#2620): „03“ → „03/“, „032“ → „03/2“. Nur wenn am Ende ein Zeichen
 * dazukam; Löschen, Einfügen und Ändern mittendrin bleiben, wie sie sind. Wer selbst einen Schrägstrich oder Punkt
 * tippt, bekommt genau den – so geht auch „03.12.2018“.
 */
export function mitSchraegstrich(vorher: string, neu: string): string {
  if (neu.length !== vorher.length + 1 || !neu.startsWith(vorher)) return neu;
  const m = /^(0[1-9]|1[0-2])(\/?)([^\d]|\d?)$/.exec(neu);
  if (!m) return neu;
  const [, monat, strich, zeichen] = m;
  if (strich) return /[./\s-]/.test(zeichen) ? monat + zeichen : neu;
  return zeichen === '' || /\d/.test(zeichen) ? `${monat}/${zeichen}` : neu;
}

/** Jahr eines Werts: „2031“, „2031-04“, „2031-04-15“; null = keins (oder ein ungültiges Datum). */
function jahrVon(v: string): number | null {
  const s = v.trim();
  if (/^\d{4}$/.test(s)) return +s >= 1000 ? +s : null;
  const m = /^(\d{4})-(\d{2})(?:-\d{2})?$/.exec(s);
  return m && monatsletzter(s) ? +m[1] : null;
}

/**
 * Gespeicherte Form für ein Feld (#1715): Genauigkeit Monat → Monatsletzter bzw. -erster („2028-04“, „2028-04-15“ →
 * „2028-04-30“), Jahr → 31.12. bzw. 1.1. („2031“ → „2031-12-31“), Tag → unverändert. null = nichts Gültiges – die
 * Prüfung meldet es dann.
 */
export function gespeichert(f: GenauFeld, v: string): string | null {
  if (nurJahr(f)) {
    const j = jahrVon(v);
    return j == null ? null : ersterTag(f) ? `${j}-01-01` : `${j}-12-31`;
  }
  if (nurMonat(f)) {
    const ende = monatsletzter(v);
    return ende && ersterTag(f) ? `${ende.slice(0, 7)}-01` : ende;
  }
  return v;
}

/** Anzeige für ein Feld ohne Tag (#1715): „04/2028“ bzw. „2031“; was kein Datum ist, bleibt, wie es ist. */
export function genauText(f: GenauFeld, iso: string): string {
  if (nurJahr(f)) return /^(\d{4})(?:-\d{2}){0,2}$/.exec(iso)?.[1] ?? iso;
  return monatText(iso);
}

/** Getippter Wert für ein Feld ohne Tag (#1715): Monat wie `leseMonat`, Jahr „2031“ oder ein Datum. null = nichts Lesbares. */
export function leseGenau(f: GenauFeld, text: string): string | null {
  const s = text.trim();
  if (nurJahr(f)) {
    const d = /^\d{1,2}\.\s?(\d{1,2}\.\s?)?(\d{4})$/.exec(s);
    return gespeichert(f, d ? d[2] : (leseMonat(s) ?? s));
  }
  const m = leseMonat(s);
  return m ? gespeichert(f, m) : null;
}
