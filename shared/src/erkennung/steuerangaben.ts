/**
 * Steuerangaben einer Rechnung (#1905): Steuernummer und Hinweise auf Steuerbefreiung, Umkehr der Steuerschuld und
 * Kleinunternehmer – für die Prüfung der Pflichtangaben nach § 14 Abs. 4 UStG im Paket „Rechnungen und Bestellungen“.
 * Die USt-IdNr. findet `findeAngaben` schon (`ustids`).
 *
 * Erkennungsart `steuerangabe` füllt ein (verstecktes) Textfeld mit allem, was gefunden wurde, in fester Reihenfolge und
 * mit „; “ getrennt – maschinenlesbar, unabhängig von der Sprache:
 *
 *     ustid: DE123456789; steuernummer: 123/456/78901; satz: 19
 *
 * Arten: `ustid: …`, `steuernummer: …`, `satz: 19` (je Umsatzsteuersatz einer, höchster zuerst), `befreiung`, `reverse-charge`, `kleinunternehmer`. Ob die Angabe zum Aussteller
 * gehört, prüft die Erkennung nicht – sie sagt nur, dass sie auf der Rechnung steht.
 */
import { ausschnitt, type Fund } from './angaben';

/** Hinweise im Text, die Nr. 8 (Steuersatz oder Befreiung) erfüllen, in der Reihenfolge des Feldwerts. */
const STEUERHINWEISE = ['befreiung', 'reverse-charge', 'kleinunternehmer'] as const;
type Steuerhinweis = (typeof STEUERHINWEISE)[number];

/**
 * Steuernummer mit Beschriftung: „Steuernummer 123/456/78901“, „St.-Nr.: 12/345/67890“, „StNr. 2181508150“ und auch
 * „USt-Nr. 123/456/78901“ (manche schreiben so die Steuernummer). Ohne Beschriftung nicht: Schrägstrich-Zahlen gibt es
 * auf Rechnungen viele (Aktenzeichen, Daten). Format: Schrägstriche wie auf dem Bescheid oder 10 bis 13 Ziffern (ELSTER).
 */
const STEUERNUMMER =
  /(?<![\p{L}\d])(?:Steuer[- ]?(?:nummer|nr\.?)|U?St\.?\s?-?\s?Nr\.?|Tax (?:No\.?|number))(?![\p{L}])\s*[:.]?\s*(\d{2,3}\s?\/\s?\d{3,4}\s?\/\s?\d{4,5}|\d{10,13})(?!\d)/giu;

const HINWEISE: Record<Steuerhinweis, RegExp> = {
  'reverse-charge':
    /steuerschuldnerschaft des leistungsempf(?:ä|ae)ngers|reverse[- ]charge|§\s*13b\s*(?:abs\.?\s*\d+\s*)?ustg|tax liability of the (?:service )?recipient/iu,
  kleinunternehmer: /kleinunternehmer|§\s*19\s*(?:abs\.?\s*1\s*)?ustg|small business owner/iu,
  befreiung:
    /(?<![\p{L}])(?:umsatz)?steuerfrei(?:e|en|er)?\b|steuerbefreit|von der umsatzsteuer befreit|§\s*4\s*nr\.?\s*\d+\w?(?:\s*(?:lit\.?|buchst\.?)\s*\w)?\s*ustg|§\s*6a\s*ustg|innergemeinschaftliche lieferung|vat[- ]exempt|exempt from vat/iu,
};

/**
 * Umsatzsteuersatz mit Beschriftung: „19 % MwSt.“, „7% USt“, „MwSt. 19 %“, „Umsatzsteuer (19,0 %)“. „19 %
 * Versicherungsteuer“ ist keine Umsatzsteuer; 0 % ist kein Steuerausweis.
 */
const UST = String.raw`(?:MwSt|MWST|USt|Umsatzsteuer|Mehrwertsteuer|VAT)(?![\p{L}-])\.?`;
const SATZ = String.raw`(\d{1,2}(?:[.,]\d{1,2})?)\s?%`;
const UST_SATZ = new RegExp(
  String.raw`(?<![\d.,])${SATZ}\s*(?:ige\s+|gesetzl(?:iche[rn]?|\.)\s+)?${UST}|(?<![\p{L}])${UST}[ \t]*(?:[:(]|von|in H(?:ö|oe)he von)?[ \t]*${SATZ}`,
  'giu',
);
function findeSteuersaetze(text: string): Fund[] {
  const funde = new Map<number, Fund>();
  for (const m of text.matchAll(UST_SATZ)) {
    const satz = Number((m[1] ?? m[2]).replace(',', '.'));
    if (satz > 0 && satz <= 30 && !funde.has(satz))
      funde.set(satz, { wert: `satz: ${satz}`, sicherheit: 'hoch', fundstelle: ausschnitt(text, m.index!, m[0].length) });
  }
  return [...funde.values()].sort((a, b) => Number(b.wert.slice(6)) - Number(a.wert.slice(6))).slice(0, 4);
}

/** Steuernummern, Steuersätze und Steuerhinweise im Text; Werte wie im Feld (`steuernummer: …`, `befreiung` …). */
export function findeSteuerangaben(text: string): Fund[] {
  const funde: Fund[] = [];
  const gesehen = new Set<string>();
  for (const m of text.matchAll(STEUERNUMMER)) {
    const nr = m[1].replace(/\s/g, '');
    if (gesehen.has(nr)) continue;
    gesehen.add(nr);
    funde.push({ wert: `steuernummer: ${nr}`, sicherheit: 'hoch', fundstelle: ausschnitt(text, m.index!, m[0].length) });
  }
  funde.push(...findeSteuersaetze(text));
  for (const art of STEUERHINWEISE) {
    const m = HINWEISE[art].exec(text);
    if (m) funde.push({ wert: art, sicherheit: 'hoch', fundstelle: ausschnitt(text, m.index, m[0].length) });
  }
  return funde;
}

/**
 * Wert für ein Feld mit der Erkennungsart `steuerangabe`: erste USt-IdNr., erste Steuernummer, Steuersätze, dann die Hinweise; null,
 * wenn nichts gefunden wurde. Die Fundstelle ist die der ersten Angabe.
 */
export function steuerangabeWert(ustids: readonly Fund[], steuerangaben: readonly Fund[]): Fund | null {
  const teile: Fund[] = [];
  if (ustids[0]) teile.push({ ...ustids[0], wert: `ustid: ${ustids[0].wert}` });
  const nr = steuerangaben.find((f) => f.wert.startsWith('steuernummer: '));
  if (nr) teile.push(nr);
  teile.push(...steuerangaben.filter((f) => f.wert.startsWith('satz: ')));
  teile.push(...steuerangaben.filter((f) => (STEUERHINWEISE as readonly string[]).includes(f.wert)));
  if (!teile.length) return null;
  return { wert: teile.map((f) => f.wert).join('; '), sicherheit: teile[0].sicherheit, fundstelle: teile[0].fundstelle };
}
