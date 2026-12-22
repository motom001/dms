/**
 * Zeitpunkt der Lieferung oder Leistung einer Rechnung (#1905, § 14 Abs. 4 Nr. 6 UStG): Tag, Zeitraum oder Monat hinter
 * einer Beschriftung wie „Leistungsdatum“, „Lieferdatum“ oder „Leistungszeitraum“.
 *
 * Erkennungsart `leistungszeit` füllt ein Textfeld, weil auf Rechnungen alles drei steht: „14.11.2026“,
 * „01.11.2026 – 30.11.2026“ oder „November 2026“. „Leistungsdatum entspricht Rechnungsdatum“ zählt als Angabe
 * („wie Rechnungsdatum“). Ohne Beschriftung kein Wert: Daten gibt es auf jeder Rechnung mehrere.
 */
import { t } from '../texte';
import { ausschnitt, datumIso, type Fund } from './angaben';

/** „2026-11-14“ → „14.11.2026“ (so steht es auf der Rechnung). */
const lesbar = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;

/** Wert des Felds aus Beginn und Ende (E-Rechnung) – ein Tag, wenn beide gleich sind oder eins fehlt. */
export function leistungszeitText(von: string | undefined, bis: string | undefined): string | undefined {
  if (von && bis && von !== bis) return `${lesbar(von)} – ${lesbar(bis)}`;
  const tag = von ?? bis;
  return tag ? lesbar(tag) : undefined;
}

const ZEIT = String.raw`(?:datum|zeitraum|zeitpunkt|monat|tag|termin)`;
const BESCHRIFTUNG = [
  String.raw`(?:Liefer|Leistungs|Ausf(?:ü|ue)hrungs|Abrechnungs)${ZEIT}(?:\s?(?:\/|und|bzw\.|oder)\s?(?:Liefer|Leistungs)${ZEIT})?`,
  String.raw`(?:Datum|Zeitpunkt|Zeitraum|Tag|Monat) der (?:Lieferung|Leistung)(?:\s?(?:\/|und|bzw\.|oder)\s?(?:Lieferung|Leistung))?`,
  String.raw`(?:geliefert|Lieferung|Leistung|erbracht|ausgef(?:ü|ue)hrt) (?:am|vom|im)`,
  String.raw`(?:service|delivery|supply|billing) (?:date|period)`,
  String.raw`date of (?:supply|delivery|service)`,
].join('|');
/** Was erst noch kommt, ist kein Leistungsdatum („voraussichtliches Lieferdatum“). */
const NICHT_DAVOR = String.raw`(?<!(?:voraussichtliche[rns]?|geplante[rns]?|gew(?:ü|ue)nschte[rns]?|estimated|expected)\s)`;
const BESCHRIFTET = new RegExp(String.raw`(?<![\p{L}])${NICHT_DAVOR}(?:${BESCHRIFTUNG})(?![\p{L}])`, 'giu');

/** Zwischen Beschriftung und Wert: Doppelpunkt, kleine Wörter; ein Zeilenumbruch nur, wenn die Beschriftung allein steht. */
const DAZWISCHEN = /^(?:[ \t]*(?:[:=]|\((?:von|bis)?\)|ist|war|der|am|vom|von|im|f[üu]r))*[ \t]*/iu;
const TAG = String.raw`(\d{1,2})\.[ \t]?(\d{1,2})\.[ \t]?(\d{4}|\d{2})(?!\d)`;
const ISO = String.raw`(\d{4})-(\d{2})-(\d{2})(?!\d)`;
const BIS = String.raw`[ \t]*(?:[-–—]|bis(?:[ \t]+zum)?|to|until)[ \t]*`;
const MONAT = String.raw`(?:Januar|Jänner|Februar|März|Maerz|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember|January|February|March|May|June|July|October|December)`;

const ZEITRAUM = new RegExp(`^${TAG}${BIS}${TAG}`, 'iu');
/** „01.11. – 30.11.2026“: Das Jahr steht nur am Ende. */
const ZEITRAUM_KURZ = new RegExp(String.raw`^(\d{1,2})\.[ \t]?(\d{1,2})\.?${BIS}${TAG}`, 'iu');
const ZEITRAUM_ISO = new RegExp(`^${ISO}${BIS}${ISO}`, 'iu');
const EIN_TAG = new RegExp(`^${TAG}`, 'u');
const EIN_TAG_ISO = new RegExp(`^${ISO}`, 'u');
const MONATE = new RegExp(String.raw`^(?:${MONAT}(?:[ \t]+\d{4})?${BIS})?${MONAT}[ \t]+\d{4}(?!\d)`, 'iu');
const MONAT_ZAHL = /^(?:0?[1-9]|1[0-2])[ \t]?\/[ \t]?\d{4}(?!\d)/u;
/** „entspricht (dem) Rechnungsdatum“, „= Rechnungsdatum“, „siehe Rechnungsdatum“. */
const WIE_RECHNUNG =
  /^(?:[ \t]*(?:[:=]|entspricht|ist gleich|gleich|identisch mit|siehe|wie|same as|equals))*[ \t]*(?:dem |das |the )?(?:Rechnungsdatum|Belegdatum|invoice date)/iu;
/** Umgekehrt: „Das Rechnungsdatum entspricht dem Leistungsdatum“ (auch „ist gleich Lieferdatum“). */
const RECHNUNG_WIE = new RegExp(
  String.raw`(?:Rechnungsdatum|Belegdatum|invoice date)\s*(?:=|entspricht|ist gleich|ist zugleich|gleich|ist auch|same as|equals)\s*(?:dem |das |the )?(?:${BESCHRIFTUNG})`,
  'iu',
);

const jahr = (s: string) => (s.length === 2 ? 2000 + Number(s) : Number(s));
const tag = (t: string, m: string, j: string) => datumIso(Number(t), Number(m), jahr(j));

/** Beginn und Ende am Anfang des Rests; null = kein (gültiger) Zeitraum. */
function zeitraumAmAnfang(rest: string): [string, string] | null {
  const voll = ZEITRAUM.exec(rest);
  const kurz = voll ? null : ZEITRAUM_KURZ.exec(rest);
  const iso = voll || kurz ? null : ZEITRAUM_ISO.exec(rest);
  let von: string | null = null;
  let bis: string | null = null;
  if (voll) [von, bis] = [tag(voll[1], voll[2], voll[3]), tag(voll[4], voll[5], voll[6])];
  else if (kurz) [von, bis] = [tag(kurz[1], kurz[2], kurz[5]), tag(kurz[3], kurz[4], kurz[5])];
  else if (iso) [von, bis] = [tag(iso[3], iso[2], iso[1]), tag(iso[6], iso[5], iso[4])];
  return von && bis && von <= bis ? [von, bis] : null;
}

/** Wert direkt am Anfang des Texts hinter der Beschriftung. */
function wertAmAnfang(rest: string): string | null {
  const z = zeitraumAmAnfang(rest);
  if (z) return leistungszeitText(z[0], z[1])!;
  const d = EIN_TAG.exec(rest);
  if (d) {
    const iso = tag(d[1], d[2], d[3]);
    return iso ? lesbar(iso) : null;
  }
  const i = EIN_TAG_ISO.exec(rest);
  if (i) {
    const iso = tag(i[3], i[2], i[1]);
    return iso ? lesbar(iso) : null;
  }
  return (MONATE.exec(rest) ?? MONAT_ZAHL.exec(rest))?.[0].replace(/[ \t]+/g, ' ') ?? null;
}

/** Leistungszeit im Text: die erste beschriftete Angabe; null = keine. */
export function findeLeistungszeit(text: string): Fund | null {
  for (const m of text.matchAll(BESCHRIFTET)) {
    const ende = m.index! + m[0].length;
    const zeile = text.slice(ende, ende + 200).split('\n', 2);
    const wie = WIE_RECHNUNG.test(zeile[0]);
    // Steht die Beschriftung allein in ihrer Zeile, gilt die Zeile darunter – in Tabellenköpfen stünde dort eine andere Spalte.
    const allein = /^[ \t]*:?[ \t]*$/.test(zeile[0]) && !text.slice(text.lastIndexOf('\n', m.index! - 1) + 1, m.index!).trim();
    const rest = allein ? (zeile[1] ?? '').trimStart() : zeile[0].replace(DAZWISCHEN, '');
    const wert = wie ? t('gemeinsam.erkennung.leistungszeit-rechnungsdatum') : wertAmAnfang(rest);
    if (wert) return { wert, sicherheit: 'hoch', fundstelle: ausschnitt(text, m.index!, m[0].length + Math.min(zeile[0].length, 60)) };
  }
  const u = RECHNUNG_WIE.exec(text);
  return u
    ? {
        wert: t('gemeinsam.erkennung.leistungszeit-rechnungsdatum'),
        sicherheit: 'hoch',
        fundstelle: ausschnitt(text, u.index, u[0].length),
      }
    : null;
}
