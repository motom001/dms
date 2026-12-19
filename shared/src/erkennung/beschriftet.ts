/**
 * Wert neben der Bezeichnung eines Felds (#1693): „Fällig am: 15.12.2026“, „zahlbar bis 15.12.2026“, „Netto 100,00 €“.
 *
 * Bisher bekam jedes Datumsfeld eines Typs das Briefdatum und jedes Betragsfeld den Gesamtbetrag. Für „Fällig am“,
 * „Netto gesamt“ oder „Zahlungseingang am“ war das falsch – deshalb hatten die Pakete diese Felder gar nicht zum
 * Ausfüllen markiert. Jetzt sucht die Erkennung zuerst den Wert in der Zeile, in der ein Wort des Felds steht (oder in
 * der Zeile darunter). Das Briefdatum bzw. den Gesamtbetrag bekommt nur noch das erste Feld dieser Art.
 *
 * Wörter des Felds: Bezeichnung und Kennung ohne Füllwörter („am“, „bis“, „gesamt“), dazu eingebaute gleichbedeutende
 * Wörter und die Gruppen aus Werkbank und Paketen. Ein Wort zählt auch als Teil eines längeren („Netto“ in
 * „Nettobetrag“).
 */
import type { Betrag, Feld } from '../model';
import { alleBetraege, alleDaten, ausschnitt, type Fund, verleseneDaten } from './angaben';
import { esc } from './abgleich';
import { monatsletzter } from '../monatsdatum';
import { t } from '../texte';

/** Klein und ohne Umlaute – Zeichen für Zeichen, damit die Stellen im Text gleich bleiben. */
const klein = (s: string) => s.toLowerCase().replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 's');

/** Wörter, die nichts über das Feld sagen. */
const FUELLWOERTER = new Set(
  [
    'am',
    'bis',
    'zum',
    'vom',
    'per',
    'der',
    'die',
    'das',
    'und',
    'von',
    'gesamt',
    'betrag',
    'datum',
    'summe',
    'nummer',
    'neue',
    'neuer',
  ].map(klein),
);
/** Kürzere Wörter zählen nicht. */
const WORT_MIN = 4;

/** Eingebaute gleichbedeutende Wörter für häufige Felder auf Rechnungen und Verträgen. */
const GLEICH: readonly (readonly string[])[] = [
  // „Bitte überweisen Sie … bis zum 15.12.2026“, „… innerhalb von 14 Tagen begleichen“, „Abbuchung am 16.10.2026“, „Einzug per Lastschrift am …“ (#1894).
  [
    'fällig',
    'zahlbar',
    'zahlungsziel',
    'zahlungsfrist',
    'spätestens',
    'überweisen',
    'begleichen',
    'abbuchung',
    'abgebucht',
    'eingezogen',
    'einzug',
  ],
  ['netto', 'nettobetrag', 'zwischensumme'],
  ['umsatzsteuer', 'mehrwertsteuer', 'mwst', 'ust'],
  ['zahlungseingang', 'eingegangen', 'gutgeschrieben'],
  ['bezahlt', 'beglichen'],
  ['hauptfälligkeit', 'fälligkeit'],
  ['kündigung', 'gekündigt', 'kündigen'],
].map((g) => g.map(klein));

/**
 * Wörter von Feldern, deren Datum nur neben ihrer Bezeichnung steht (#1894): Wann bezahlt wurde oder das Geld einging
 * und bis wann Skonto gilt, ist nie das Datum des Schreibens.
 */
const NUR_MIT_BEZEICHNUNG = new Set(['zahlungseingang', 'eingegangen', 'gutgeschrieben', 'bezahlt', 'beglichen', 'skonto'].map(klein));
/** Bekommt das Feld nie das Datum des Schreibens als Ersatz? `woerter` aus feldWoerter. */
export const nurMitBezeichnung = (woerter: readonly string[]): boolean => woerter.some((w) => NUR_MIT_BEZEICHNUNG.has(w));

/** Wörter eines Felds (klein, ohne Umlaute), längere zuerst. */
export function feldWoerter(f: Pick<Feld, 'key' | 'label'>, gruppen: readonly (readonly string[])[] = []): string[] {
  const roh = klein(`${f.label} ${f.key.replace(/_/g, ' ')}`)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= WORT_MIN || w === 'ust')
    .filter((w) => !FUELLWOERTER.has(w));
  const w = new Set(roh);
  for (const g of [...GLEICH, ...gruppen.map((x) => x.map(klein))]) if (g.some((x) => w.has(x))) for (const x of g) w.add(x);
  return [...w].filter((x) => x.length >= 3).sort((a, b) => b.length - a.length);
}

/**
 * Erster Wert in der Zeile hinter einem der Wörter, sonst in der Zeile darunter; null = keins. Sicherheit mittel – die
 * Bezeichnung steht da, aber die Erkennung weiß nicht sicher, dass sie zum Feld gehört.
 */
function neben<T>(
  text: string,
  woerter: readonly string[],
  werte: Array<{ wert: T; i: number; laenge: number; sicherheit?: Fund['sicherheit'] }>,
  /** Fundort (#1716): Punkte je Stelle – von mehreren beschrifteten Zeilen gewinnt die mit den meisten, sonst die erste. */
  rang?: (i: number) => number,
): Fund<T> | null {
  if (!woerter.length || !werte.length) return null;
  let best: { fund: Fund<T>; p: number } | undefined;
  const k = klein(text);
  let anfang = 0;
  const zeilen = text.split('\n').map((z) => {
    const a = anfang;
    anfang += z.length + 1;
    return { a, e: anfang };
  });
  for (let n = 0; n < zeilen.length; n++) {
    const z = k.slice(zeilen[n].a, zeilen[n].e);
    let ab = -1;
    for (const w of woerter) {
      const i = z.indexOf(w);
      // Verneint („ist bei mir noch nicht eingegangen“): Das Datum dahinter ist etwas anderes.
      if (i >= 0 && (ab < 0 || i < ab) && !/(?:^|[^a-z])(?:nicht|kein[a-z]*)[ \t]+$/.test(z.slice(Math.max(0, i - 12), i))) ab = i;
    }
    if (ab < 0) continue;
    const start = zeilen[n].a + ab;
    const x =
      werte.find((y) => y.i >= start && y.i < zeilen[n].e) ??
      (zeilen[n + 1] ? werte.find((y) => y.i >= zeilen[n + 1].a && y.i < zeilen[n + 1].e) : undefined);
    if (!x) continue;
    const fund = { wert: x.wert, sicherheit: x.sicherheit ?? 'mittel', fundstelle: ausschnitt(text, start, x.i + x.laenge - start) };
    if (!rang) return fund;
    const p = rang(x.i);
    if (!best || p > best.p) best = { fund, p };
  }
  return best?.fund ?? null;
}

/** Frist in Tagen oder Wochen im Text: „innerhalb von 28 Tagen“, „binnen 14 Tagen“, „Zahlungsziel: 30 Tage“ (#1894). */
const FRIST = /(?<![\d,.])(\d{1,3})[ \t]?(Tag(?:e|en)?|Kalendertag(?:e|en)?|Wochen?)(?![\p{L}])/giu;

/** ISO-Datum `tage` nach `iso`. */
function plusTage(iso: string, tage: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + tage);
  return d.toISOString().slice(0, 10);
}

/**
 * Datum neben der Bezeichnung des Felds (ISO). Mit `basis` (Datum des Schreibens, #1894) zählt auch eine Frist neben
 * der Bezeichnung: „Bitte überweisen Sie den Betrag innerhalb von 28 Tagen“ → `basis` + 28 Tage – nur in einer Zeile ohne
 * Datum; „zahlbar bis 15.12.2026 (14 Tage)“ bleibt der 15.12.
 */
export function datumNeben(text: string, woerter: readonly string[], basis?: string, rang?: (i: number) => number): Fund | null {
  // Verlesen auf einem Knick (#1898): „Fällig am 3l.0e.2026“ – neben der Bezeichnung, aber nur „unsicher“.
  const verlesen = verleseneDaten(text, true).map((d) => ({ ...d, sicherheit: 'niedrig' as const }));
  const daten = [...alleDaten(text), ...verlesen].sort((a, b) => a.i - b.i);
  if (!basis) return neben(text, woerter, daten, rang);
  // Eine Frist zählt nur in einer Zeile ohne Datum: „Zahlbar bis 25.02.2025 mit 2 % Skonto oder innerhalb von 30 Tagen
  // netto“ nennt das Datum schon – die 30 Tage gehören dort zu etwas anderem.
  const mitDatum = (i: number) => {
    const a = text.lastIndexOf('\n', i - 1) + 1;
    const e = text.indexOf('\n', i);
    return daten.some((d) => d.i >= a && (e < 0 || d.i < e));
  };
  const fristen = [...text.matchAll(FRIST)]
    .filter((m) => !mitDatum(m.index))
    .map((m) => ({ wert: plusTage(basis, Number(m[1]) * (/^w/i.test(m[2]) ? 7 : 1)), i: m.index, laenge: m[0].length }));
  return neben(
    text,
    woerter,
    [...daten, ...fristen].sort((a, b) => a.i - b.i),
    rang,
  );
}

/**
 * Monat neben der Bezeichnung eines Felds mit Genauigkeit „Monat“ (#1722): „Nächste HU fällig April 2028“, „gültig
 * bis 04/2028“; ein ganzes Datum zählt für seinen Monat. Ohne Erkennungswort nie „042028“ – sonst wäre jede
 * sechsstellige Zahl ein Monat. Wert ist der Monatsletzte.
 */
export function monatNeben(text: string, woerter: readonly string[]): Fund | null {
  const werte = [
    ...alleDaten(text).map((d) => ({ ...d, wert: monatsletzter(d.wert) ?? d.wert })),
    ...[...text.matchAll(new RegExp(`(?<![\\p{L}\\p{N}./])(?:${MONAT.source})`, 'giu'))].flatMap((m) => {
      const wert = monatAus(m);
      return wert ? [{ wert, i: m.index, laenge: m[0].length }] : [];
    }),
  ].sort((a, b) => a.i - b.i);
  return neben(text, woerter, werte);
}

/** Betrag neben der Bezeichnung des Felds. */
export const betragNeben = (text: string, woerter: readonly string[], rang?: (i: number) => number): Fund<Betrag> | null =>
  neben(text, woerter, alleBetraege(text), rang);

/* ---------- Erkennungswörter vor dem Wert (#1714) ---------- */

/**
 * Was hinter einem Erkennungswort steht: ein Wert mit seiner Länge, `'passtNicht'` (dort steht etwas, aber kein Wert
 * dieser Feldart – „8867 Betriebsstunden“ im Feld Kilometerstand, „April 2028“ im Datumsfeld) oder null (nichts
 * Erkennbares, z. B. weiterer Text).
 */
export type Gelesen<T> = { wert: T; laenge: number; sicherheit?: Fund['sicherheit']; hinweis?: string } | 'passtNicht' | null;

/** Platzhalter statt eines Werts: „–“, „-“, „—“ allein (nicht „-5“, nicht „-Erinnerung“). */
const PLATZHALTER = /^[-–—]+(?=\s|$)/;
/** Kurzer Vorspann bis zum Doppelpunkt, der kein Wert ist: „(8) Nächste HU / Plakette: Oktober 2028“. */
const VORSPANN = /^[^:\n]{1,25}:[ \t]*/;

/** Regulärer Ausdruck für die Wörter: ganze Wörter, Groß- und Kleinschreibung egal, Leerraum beliebig. */
function woerterMuster(woerter: readonly string[]): string {
  return [...woerter]
    .sort((a, b) => b.length - a.length)
    .map((w) => esc(w).replace(/ /g, '[ \\t]+') + (/[\p{L}\p{N}]$/u.test(w) ? '(?![\\p{L}\\p{N}])' : ''))
    .join('|');
}

/**
 * Wert direkt hinter einem der Erkennungswörter eines Pakets (#1714), in derselben Zeile: „(4) km-St. 9363“, „Kd.-Nr.:
 * 4711“. Mehrere Wörter hintereinander zählen wie eines („(4) km-Stand:“). Die erste Stelle mit passendem Wert gewinnt
 * (Sicherheit hoch – das Paket sagt, dass der Wert dort steht). Stehen die Wörter nur vor Platzhaltern („–“) oder vor
 * Werten, die nicht passen, heißt das `'leer'`: Das Feld bleibt leer, statt einen gleichartigen Wert von anderswo zu
 * nehmen. null = die Wörter stehen nicht im Text (oder nur vor Text ohne Wert) – dann sucht die Erkennung wie bisher.
 */
export function wertHinter<T>(text: string, woerter: readonly string[], lies: (rest: string) => Gelesen<T>): Fund<T> | 'leer' | null {
  if (!woerter.length) return null;
  const w = woerterMuster(woerter);
  const re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${w})(?:[ \\t]*[:.]?[ \\t]*(?:${w}))*[ \\t]*[:=]?[ \\t]*`, 'giu');
  let abgelehnt = false;
  for (const m of text.matchAll(re)) {
    const ab = m.index! + m[0].length;
    const ende = text.indexOf('\n', ab);
    const rest = text.slice(ab, ende < 0 ? text.length : ende);
    if (PLATZHALTER.test(rest)) {
      abgelehnt = true;
      continue;
    }
    const vorspann = VORSPANN.exec(rest)?.[0] ?? '';
    let g = lies(rest);
    let versatz = 0;
    if (g === null && vorspann) {
      g = lies(rest.slice(vorspann.length));
      versatz = vorspann.length;
    }
    if (g === 'passtNicht') abgelehnt = true;
    if (!g || g === 'passtNicht') continue;
    const bis = ab + versatz + g.laenge;
    const fund: Fund<T> = { wert: g.wert, sicherheit: g.sicherheit ?? 'hoch', fundstelle: ausschnitt(text, m.index!, bis - m.index!) };
    if (g.hinweis) fund.hinweis = g.hinweis;
    return fund;
  }
  return abgelehnt ? 'leer' : null;
}

/** Monatsnamen auf Deutsch und Englisch (#1722, #1715), lange vor kurzen. */
const MONATSNAMEN =
  'Januar|Februar|März|Maerz|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember|January|February|March|May|June|July|October|December|Jan|Feb|Mär|Mrz|Mar|Apr|Jun|Jul|Aug|Sept|Sep|Okt|Oct|Nov|Dez|Dec';

/** Monat ohne Tag („April 2028“, „OKT. 2028“, „04/2028“): Das Datumsfeld kennt keinen Monat allein (#1714). */
const NUR_MONAT = new RegExp(`^(?:(?:${MONATSNAMEN})\\.?|\\d{1,2}[./])[ \\t]?\\d{4}(?!\\d)`, 'i');

/** Monatsnamen (#1722) nach ihren ersten drei Buchstaben, klein und ohne Umlaute („mär“ → „mar“, „Mrz“). */
const MONATSANFANG = ['jan', 'feb', 'mar', 'apr', 'mai', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dez'];
/** Englische und kurze Anfänge, die anders lauten (#1715). */
const ANFANG_GLEICH: Readonly<Record<string, string>> = { mae: 'mar', mrz: 'mar', may: 'mai', oct: 'okt', dec: 'dez' };
/**
 * Monat ohne Tag (#1722, #1715): „April 2028“, „Apr. 2028“, „OCT 2028“, „04/2028“, „04.2028“ – Monat in Gruppe 1 (Name)
 * oder 2 (Zahl), Jahr in 3; „04/28“, „04.28“ mit Monat in 4 und Jahr in 5 (zweistellig = 20JJ, wie auf Plakette und im
 * Fahrzeugschein). Nie ein Betrag („04.28 €“).
 */
const MONAT = new RegExp(
  `(?:(${MONATSNAMEN})\\.?[ \\t]?|(\\d{1,2})[./][ \\t]?)(\\d{4})(?!\\d)|(\\d{1,2})[./](\\d{2})(?![\\d.,/]|[ \\t]?(?:€|EUR|%))`,
  'i',
);
/** Jahr und Monat aus einem Treffer von MONAT; null = kein Monat. */
function jahrMonat(m: RegExpExecArray | RegExpMatchArray): { jahr: number; monat: number } | null {
  if (m[4]) return { jahr: 2000 + Number(m[5]), monat: Number(m[4]) };
  const anfang = m[1] ? klein(m[1]).slice(0, 3) : '';
  const monat = m[1] ? MONATSANFANG.indexOf(ANFANG_GLEICH[anfang] ?? anfang) + 1 : Number(m[2]);
  return monat >= 1 && monat <= 12 ? { jahr: Number(m[3]), monat } : null;
}
/** Monatsletzter aus einem Treffer von MONAT. */
function monatAus(m: RegExpExecArray | RegExpMatchArray): string | null {
  const x = jahrMonat(m);
  return x ? monatsletzter(`${x.jahr}-${String(x.monat).padStart(2, '0')}`) : null;
}

/**
 * Monat direkt am Anfang, für ein Feld mit Genauigkeit „Monat“ (#1722): „April 2028“, „Apr. 2028“, „04/2028“,
 * „04.2028“ und – nur hier, hinter einem Erkennungswort – „042028“. Ein ganzes Datum zählt für seinen Monat. Wert ist
 * der Monatsletzte.
 */
export function liesMonatAmAnfang(rest: string): Gelesen<string> {
  const d = alleDaten(rest)[0];
  if (d && d.i === 0) return { wert: monatsletzter(d.wert) ?? d.wert, laenge: d.laenge };
  const m = new RegExp(`^(?:${MONAT.source})`, 'i').exec(rest);
  const wert = m ? monatAus(m) : null;
  if (m && wert) return { wert, laenge: m[0].length };
  const z = /^(\d{2})(\d{4})(?!\d)/.exec(rest);
  const sechs = z ? monatsletzter(`${z[2]}-${z[1]}`) : null;
  return z && sechs ? { wert: sechs, laenge: 6 } : null;
}

/** Jahreszahl allein (#1715): 1900 bis 2099, nicht Teil einer längeren Zahl, eines Datums oder einer Nummer („R-2031“). */
const JAHR = /(?<![\p{L}\p{N}./,-])((?:19|20)\d{2})(?![\p{L}\p{N}]|[.,/-]\d)/u;

/**
 * Jahr neben der Bezeichnung eines Felds mit Genauigkeit „Jahr“ (#1715): „geeicht bis 2031“, „Auffrischung fällig
 * 2031“; ein Monat oder ganzes Datum zählt für sein Jahr. Wert ist das Jahr („2031“) – `setze` macht daraus den Tag.
 */
export function jahrNeben(text: string, woerter: readonly string[]): Fund | null {
  const werte = [
    ...alleDaten(text).map((d) => ({ ...d, wert: d.wert.slice(0, 4) })),
    ...[...text.matchAll(new RegExp(`(?<![\\p{L}\\p{N}./])(?:${MONAT.source})`, 'giu'))].flatMap((m) => {
      const x = jahrMonat(m);
      return x ? [{ wert: String(x.jahr), i: m.index, laenge: m[0].length }] : [];
    }),
    ...[...text.matchAll(new RegExp(JAHR.source, 'gu'))].map((m) => ({ wert: m[1], i: m.index, laenge: m[0].length })),
  ].sort((a, b) => a.i - b.i || b.laenge - a.laenge);
  return neben(text, woerter, werte);
}

/** Jahr direkt am Anfang, für ein Feld mit Genauigkeit „Jahr“ (#1715): „2031“, ein Monat oder ein Datum darin. */
export function liesJahrAmAnfang(rest: string): Gelesen<string> {
  const d = alleDaten(rest)[0];
  if (d && d.i === 0) return { wert: d.wert.slice(0, 4), laenge: d.laenge };
  const m = new RegExp(`^(?:${MONAT.source})`, 'i').exec(rest);
  const x = m ? jahrMonat(m) : null;
  if (m && x) return { wert: String(x.jahr), laenge: m[0].length };
  const j = new RegExp(`^${JAHR.source}`, 'u').exec(rest);
  return j ? { wert: j[1], laenge: j[0].length } : null;
}

/** Datum direkt am Anfang (ISO); ein Monat ohne Tag passt nicht – lieber leer als ein erfundener Tag. */
export function liesDatumAmAnfang(rest: string): Gelesen<string> {
  const d = alleDaten(rest)[0];
  if (d && d.i === 0) return { wert: d.wert, laenge: d.laenge };
  return NUR_MONAT.test(rest) ? 'passtNicht' : null;
}

/** Betrag direkt am Anfang. */
export function liesBetragAmAnfang(rest: string): Gelesen<Betrag> {
  const b = alleBetraege(rest)[0];
  return b && b.i === 0 ? { wert: b.wert, laenge: b.laenge } : null;
}

/** Abkürzungen von Einheiten und das Wort, das im Feld stehen muss („km“ passt zu „Kilometerstand“). */
const EINHEITEN: Readonly<Record<string, string>> = {
  km: 'kilometer',
  kg: 'kilogramm',
  t: 'tonne',
  kwh: 'kilowattstunde',
  h: 'stunde',
  std: 'stunde',
  l: 'liter',
  m3: 'kubikmeter',
  'm³': 'kubikmeter',
};

/** Leerzeichen zwischen Ziffern (#2187): normales, geschütztes, schmales und schmales geschütztes. */
const ZIFFERNLUECKE = '[ \\u00a0\\u2009\\u202f]';
/** Zahl mit Tausendertrennung („12.345“, „12 345“, „12\u202f345“) oder ohne, dahinter Nachkommastellen. */
const ZAHL_AM_ANFANG = new RegExp(`^(\\d{1,3}(?:(?:\\.|${ZIFFERNLUECKE})\\d{3})+|\\d+)(?:,(\\d+))?(?!\\d|[.,]\\d)`);
/** Ein Rest der Zahl hinter einem Leerzeichen, der keine Dreiergruppe ist („93 63“ – die Texterkennung trennte). */
const ZAHLREST = new RegExp(`^${ZIFFERNLUECKE}(\\d{1,2}|\\d{4,})(?!\\d|[.,]\\d)`);

/**
 * Zahl direkt am Anfang („9363“, „65.884“, „12 345“, „1.234,5“). Steht direkt dahinter ein Wort, muss es die Einheit des
 * Felds sein: Es kommt in den Wörtern des Felds vor (Bezeichnung, Kennung, Erkennungswörter – „km“ in „km-Stand“) oder ist
 * die Abkürzung eines dieser Wörter („km“ – „Kilometerstand“). „8867 Betriebsstunden“ ist darum kein Kilometerstand.
 *
 * Leerzeichen als Tausendertrennung (#2187) zählen in allen Breiten. Steht hinter einer kurzen Zahl ein Rest, der keine
 * Dreiergruppe ist („93 63“), hat die Texterkennung wohl eine Zahl getrennt: Dann gilt die ganze Zahl, aber nur
 * „unsicher“ – nie „93“ als sicher.
 */
export function liesZahlAmAnfang(rest: string, feldWorte: string): Gelesen<number> {
  const m = ZAHL_AM_ANFANG.exec(rest);
  if (!m) return null;
  let ziffern = m[1].replace(/[^\d]/g, '');
  let laenge = m[0].length;
  const getrennt = !m[2] && /^\d{1,3}$/.test(m[1]) ? ZAHLREST.exec(rest.slice(laenge)) : null;
  if (getrennt) {
    ziffern += getrennt[1];
    laenge += getrennt[0].length;
  }
  const zahl = Number(`${ziffern}${m[2] ? `.${m[2]}` : ''}`);
  if (!Number.isFinite(zahl)) return null;
  // Einheit nur, wenn sie direkt folgt (ein Leerzeichen) – zwei und mehr trennen in Tabellen die Spalten.
  const einheit = /^[ \t\u00a0]?([\p{L}][\p{L}\p{N}³²/-]*)/u.exec(rest.slice(laenge))?.[1];
  if (einheit) {
    const e = klein(einheit);
    // Kurze Einheiten nur als eigenes Wort („km“ in „km-stand“), sonst passte „t“ zu fast allem.
    const worte = feldWorte.split(/[^\p{L}\p{N}]+/u);
    const lang = EINHEITEN[e];
    const passt = worte.includes(e) || (e.length >= 4 && feldWorte.includes(e)) || (lang !== undefined && feldWorte.includes(lang));
    if (!passt) return 'passtNicht';
  }
  if (getrennt) return { wert: zahl, laenge, sicherheit: 'niedrig', hinweis: t('gemeinsam.erkennung.zahl-getrennt') };
  return { wert: zahl, laenge };
}

/** Nummer direkt am Anfang („R-2026-1120“, „4711“): mit mindestens einer Ziffer, 3 bis 40 Zeichen, kein Datum. */
function liesNummerAmAnfang(rest: string): Gelesen<string> {
  const m = /^[A-Za-z0-9](?:[A-Za-z0-9/.-]*[A-Za-z0-9])?(?![\p{L}\p{N}])/u.exec(rest);
  if (!m || !/\d/.test(m[0]) || m[0].length < 3 || m[0].length > 40) return null;
  if (alleDaten(m[0])[0]?.i === 0) return null;
  return { wert: m[0], laenge: m[0].length };
}

/** Teil einer Kennung mit Leerzeichen (#2010): nur Großbuchstaben, Ziffern, „/“, „.“ und „-“ – „AF-MW“, „714“, „W“. */
const KENNUNG_TEIL = /^[A-ZÄÖÜ0-9](?:[A-ZÄÖÜ0-9/.-]*[A-ZÄÖÜ0-9])?(?=[ \t]|$)/u;
/** Höchstens so viele Teile hat eine Kennung mit Leerzeichen („99 220481 W 999“). */
const KENNUNG_TEILE_MAX = 5;

/**
 * Kennung direkt am Anfang, auch mit einzelnen Leerzeichen (#2010): „AF-MW 714“ (Kennzeichen), „G 214/2010“
 * (Registernummer), „99 220481 W 999“ (Versicherungsnummer). Weitere Teile nur aus Großbuchstaben und Ziffern, mit Ziffer
 * oder höchstens zwei Buchstaben – ein Wort wie „vom“, „Blatt“ oder „EUR“ und ein Datum beenden sie. `passt` prüft eine Lesart (Muster und Länge des Felds); die längste passende
 * gewinnt, sonst die Nummer ohne Leerzeichen wie bisher.
 */
export function liesKennungAmAnfang(rest: string, passt: (wert: string) => boolean = () => true): Gelesen<string> {
  const roh = liesNummerAmAnfang(rest);
  const einfach = roh && roh !== 'passtNicht' ? roh : null;
  const teile = kennungTeile(rest);
  for (let n = teile.length; n >= 2; n--) {
    const wert = teile.slice(0, n).join(' ');
    if (kennungMitLeerzeichen(wert, teile[n - 1]) && (!einfach || wert.length > einfach.wert.length) && passt(wert))
      return { wert, laenge: wert.length };
  }
  return einfach && !passt(einfach.wert) ? 'passtNicht' : einfach;
}

/** Teile einer Kennung, durch je ein Leerzeichen getrennt (#2010); weitere Teile mit Ziffer oder ein, zwei Buchstaben. */
function kennungTeile(rest: string): string[] {
  const teile: string[] = [];
  let pos = 0;
  while (teile.length < KENNUNG_TEILE_MAX) {
    const m = KENNUNG_TEIL.exec(rest.slice(pos));
    // Kein Wort wie „VOM“ oder „EUR“, kein Datum.
    if (!m || (teile.length && !weitererTeil(m[0]))) break;
    teile.push(m[0]);
    pos += m[0].length;
    if (!/^[ \t](?![ \t])/.test(rest.slice(pos))) break;
    pos += 1;
  }
  return teile;
}

const weitererTeil = (teil: string) => (/\d/.test(teil) || teil.length <= 2) && alleDaten(teil)[0]?.i !== 0;
/** Mit Ziffer am Ende (kein angehängtes Wort), höchstens 40 Zeichen, kein Datum am Anfang. */
const kennungMitLeerzeichen = (wert: string, letzter: string) => /\d/.test(letzter) && wert.length <= 40 && alleDaten(wert)[0]?.i !== 0;

/** Wörter eines Felds für den Vergleich mit einer Einheit: Bezeichnungen, Kennung und Erkennungswörter, klein. */
export function feldWorteFuerEinheit(f: Pick<Feld, 'key' | 'label' | 'beschriftungen'> & { erkennung?: Feld['erkennung'] }): string {
  const labels = Object.values(f.beschriftungen ?? {}).map((b) => (b as { label?: string } | undefined)?.label ?? '');
  return klein([f.label, f.key, ...labels, ...(f.erkennung?.woerter?.vor ?? [])].join(' '));
}
