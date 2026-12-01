/**
 * Testdatei für #1697: PDF mit nicht eingebetteter TrueType-Schrift (Fantasiename, eigene Kodierung), deren „1“ halb
 * so breit ist wie die übrigen Ziffern – wie der Testfund vom 24.11.2026, aber selbst erzeugt und ohne echte Daten.
 * Mit gewöhnlichen Ersatzschriften überdeckt die breite „1“ den folgenden Punkt: „0107.2012“ statt „01.07.2012“.
 */

/** Codes der eigenen Kodierung (absichtlich nicht ASCII) und ihre Glyphennamen. */
const ZEICHEN: Array<[string, string, number]> = [
  // Zeichen, Glyphenname, Breite in /Widths (1000 Einheiten)
  ['0', 'zero', 600],
  ['1', 'one', 300],
  ['2', 'two', 600],
  ['3', 'three', 600],
  ['7', 'seven', 600],
  ['.', 'period', 240],
  [',', 'comma', 240],
  [' ', 'space', 280],
];
const ERSTER = 1;

/** Text in die eigene Kodierung: Code = Stelle in ZEICHEN + 1, als PDF-Zeichenkette in Hex. */
function kodiere(text: string): string {
  return `<${[...text]
    .map((z) => {
      const i = ZEICHEN.findIndex(([c]) => c === z);
      if (i < 0) throw new Error(`Zeichen fehlt in der Testschrift: ${z}`);
      return (ERSTER + i).toString(16).padStart(2, '0');
    })
    .join('')}>`;
}

/** Die Zeilen der Testdatei. */
export const ZEILEN = ['01.07.2012', '31.07.2012', '1.000,00'];

/** `toUnicode`: zusätzlich eine ToUnicode-Tabelle (wie viele Erzeuger); ohne liest poppler die Glyphennamen. */
export function schmaleEinsPdf(o: { toUnicode?: boolean; schrift?: string; fantasie?: boolean } = {}): Buffer {
  const schrift = o.schrift ?? 'RFont0';
  // `fantasie`: noch ein Code mit Breite, aber unbekanntem Glyphennamen und ohne ToUnicode – findet keine Glyphe.
  const breiten = [...ZEICHEN.map(([, , w]) => w), ...(o.fantasie ? [500] : [])];
  const namen = [...ZEICHEN.map(([, n]) => `/${n}`), ...(o.fantasie ? ['/rfontglyphe17'] : [])];
  const inhalt = `BT /F1 40 Tf 40 220 Td ${ZEILEN.map((z) => `${kodiere(z)} Tj 0 -60 Td`).join(' ')} ET`;
  const cmap = [
    '/CIDInit /ProcSet findresource begin 12 dict begin begincmap',
    '/CMapName /Test def 1 begincodespacerange <00> <FF> endcodespacerange',
    `${ZEICHEN.length} beginbfchar`,
    ...ZEICHEN.map(([c], i) => `<${(ERSTER + i).toString(16).padStart(2, '0')}> <${c.charCodeAt(0).toString(16).padStart(4, '0')}>`),
    'endbfchar endcmap CMapName currentdict /CMap defineresource pop end end',
  ].join('\n');
  const objekte: string[] = [];
  objekte[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objekte[2] = '<< /Type /Pages /Kids [3 0 R] /Count 1 >>';
  objekte[3] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 360 280] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>';
  objekte[4] =
    `<< /Type /Font /Subtype /TrueType /BaseFont /${schrift} /FirstChar ${ERSTER} /LastChar ${ERSTER + breiten.length - 1}` +
    ` /Widths [${breiten.join(' ')}] /FontDescriptor 6 0 R` +
    ` /Encoding << /Type /Encoding /Differences [${ERSTER} ${namen.join(' ')}] >>` +
    `${o.toUnicode ? ' /ToUnicode 7 0 R' : ''} >>`;
  objekte[5] = `<< /Length ${inhalt.length} >>\nstream\n${inhalt}\nendstream`;
  objekte[6] =
    `<< /Type /FontDescriptor /FontName /${schrift} /Flags 32 /FontBBox [0 -200 1000 900] /ItalicAngle 0` +
    ' /Ascent 900 /Descent -200 /CapHeight 700 /StemV 80 >>';
  if (o.toUnicode) objekte[7] = `<< /Length ${cmap.length} >>\nstream\n${cmap}\nendstream`;
  let pdf = '%PDF-1.4\n';
  const lage: number[] = [];
  for (let n = 1; n < objekte.length; n++) {
    lage[n] = pdf.length;
    pdf += `${n} 0 obj\n${objekte[n]}\nendobj\n`;
  }
  const xref = pdf.length;
  pdf += `xref\n0 ${objekte.length}\n0000000000 65535 f \n${lage
    .slice(1)
    .map((l) => `${String(l).padStart(10, '0')} 00000 n \n`)
    .join('')}`;
  pdf += `trailer\n<< /Size ${objekte.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}
