/**
 * Betreffzeile eines Briefs (#2397): entweder ausdrücklich („Betreff: …“) oder nach ihrem festen Platz im Geschäftsbrief,
 * über der Anrede. Gedacht für den Betreff der Post, wenn kein Mappentyp sicher ist. Lieber keine Zeile als eine
 * falsche: Anschriften, Orts- und Datumszeilen, Kennzahlen und schlecht gelesener Text zählen nicht.
 */
const ANREDE = /^[ \t]*(?:sehr geehrte|guten (?:tag|morgen)\b|liebe[rs]?[ \t]+\p{Lu}|hallo\b|dear\b)/iu;
const AUSDRUECKLICH = /^[ \t]*(?:betreff|betr\.|subject)[ \t]*:[ \t]*(\S.*)$/i;
/** So weit reicht der Kopf des Briefs (Zeilen); eine spätere Anrede gehört zu einem anderen Schreiben. */
const KOPF_ZEILEN = 90;
/** Ein Betreff hat höchstens drei Zeilen; ein längerer Block ist etwas anderes, etwa ein Informationsblock. */
const BLOCK_ZEILEN = 3;
/** So viele Absätze über der Anrede kommen in Frage. */
const BLOECKE = 2;
const LAENGE = { von: 6, bis: 120 };
/** Mindestanteil Buchstaben ohne Leerzeichen; darunter ist es eine Kennzahl oder schlecht gelesener Text. */
const BUCHSTABEN_ANTEIL = 0.5;

const PLZ_ORT = /^\s*(?:[A-Z]{1,2}[- ])?\d{4,5}\s+\p{L}/u;
const STRASSE = /(?:stra(?:ß|ss)e|str\.|weg|platz|allee|gasse|ring|damm|ufer)\s*\d+\s*\p{L}?$/iu;
const ORT_DATUM = /(?:,|\bden\b)\s*(?:den\s+)?\d{1,2}\.\s*(?:\d{1,2}\.|\p{L}+)\s*\d{2,4}\s*$/iu;
/** Bezugszeile „Bezeichnung: Wert“, etwa „Kundennummer: 4711“ oder „Versicherte Person: …“. */
const BEZUG = /^\s*[\p{L}-]+\.?(?:[ -]\p{L}+\.?)?\s?:\s*\S/u;
const KEINE_BETREFFZEILE =
  /^(?:datum|date|telefon|tel\b|telefax|fax|e-?mail|internet|seite|page|ansprechpartner|sachbearbeiter|bearbeiter|zimmer|(?:ihr|unser)e? (?:zeichen|nachricht)|(?:herrn?|frau|familie|firma)\b|\p{L}*(?:nummer|nr\.|zeichen)\s*:?\s*\S*\d)|@|\bwww\./iu;

function alsBetreff(zeile: string): string | null {
  const roh = zeile.trim();
  // Mehrere Spalten nebeneinander: Das ist ein Informationsblock, keine Betreffzeile.
  if (/\t| {3,}/.test(roh)) return null;
  const z = roh.replace(/\s+/g, ' ');
  if (z.length < LAENGE.von || z.length > LAENGE.bis || !/^["„»]?[\p{Lu}\d]/u.test(z) || !/\p{L}{4,}/u.test(z)) return null;
  const zeichen = z.replace(/\s/g, '');
  if ((zeichen.match(/\p{L}/gu)?.length ?? 0) / zeichen.length < BUCHSTABEN_ANTEIL) return null;
  if (z.endsWith(':') || PLZ_ORT.test(z) || STRASSE.test(z) || ORT_DATUM.test(z) || KEINE_BETREFFZEILE.test(z)) return null;
  return z;
}

/** Die Betreffzeile aus dem Volltext eines Schreibens oder `null`, wenn keine sicher zu erkennen ist. */
export function betreffzeile(text: string): string | null {
  const zeilen = text.split(/\r?\n|\f/).slice(0, KOPF_ZEILEN);
  const anrede = zeilen.findIndex((z) => ANREDE.test(z));
  const kopf = anrede < 0 ? zeilen : zeilen.slice(0, anrede);
  for (const z of kopf) {
    const m = AUSDRUECKLICH.exec(z);
    const b = m && alsBetreff(m[1]);
    if (b) return b;
  }
  if (anrede < 0) return null;
  let ende = anrede;
  // Zwischen Betreff und Anrede steht oft noch ein Absatz mit Kennzahlen („Kundennummer: …“); der Betreff steht darüber.
  for (let n = 0; n < BLOECKE; n++) {
    while (ende > 0 && !zeilen[ende - 1].trim()) ende--;
    let anfang = ende;
    while (anfang > 0 && zeilen[anfang - 1].trim()) anfang--;
    const block = zeilen.slice(anfang, ende);
    // Steht hier die Anschrift, hat der Brief keinen Betreff – der Name des Empfängers ist keiner.
    if (!block.length || block.length > BLOCK_ZEILEN || block.some((z) => PLZ_ORT.test(z) || STRASSE.test(z.trim()))) return null;
    if (!BEZUG.test(block[0])) return alsBetreff(block[0]);
    ende = anfang;
  }
  return null;
}
