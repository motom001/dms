/**
 * Barcode Code 128, Zeichensatz B (#345): für Archivnummer-Aufkleber und die Druckvorlagen der Pakete.
 * Ohne fremde Bibliothek: Code 128 ist eine feste Tabelle aus Strich- und Lückenbreiten.
 */

/** Strich-/Lückenbreiten (in Modulen) der Werte 0–105; 106 = Stopp (mit Abschlussstrich). */
const MUSTER = [
  '212222',
  '222122',
  '222221',
  '121223',
  '121322',
  '131222',
  '122213',
  '122312',
  '132212',
  '221213',
  '221312',
  '231212',
  '112232',
  '122132',
  '122231',
  '113222',
  '123122',
  '123221',
  '223211',
  '221132',
  '221231',
  '213212',
  '223112',
  '312131',
  '311222',
  '321122',
  '321221',
  '312212',
  '322112',
  '322211',
  '212123',
  '212321',
  '232121',
  '111323',
  '131123',
  '131321',
  '112313',
  '132113',
  '132311',
  '211313',
  '231113',
  '231311',
  '112133',
  '112331',
  '132131',
  '113123',
  '113321',
  '133121',
  '313121',
  '211331',
  '231131',
  '213113',
  '213311',
  '213131',
  '311123',
  '311321',
  '331121',
  '312113',
  '312311',
  '332111',
  '314111',
  '221411',
  '431111',
  '111224',
  '111422',
  '121124',
  '121421',
  '141122',
  '141221',
  '112214',
  '112412',
  '122114',
  '122411',
  '142112',
  '142211',
  '241211',
  '221114',
  '413111',
  '241112',
  '134111',
  '111242',
  '121142',
  '121241',
  '114212',
  '124112',
  '124211',
  '411212',
  '421112',
  '421211',
  '212141',
  '214121',
  '412121',
  '111143',
  '111341',
  '131141',
  '114113',
  '114311',
  '411113',
  '411311',
  '113141',
  '114131',
  '311141',
  '411131',
  '211412',
  '211214',
  '211232',
  '2331112',
];
export const CODE128_MUSTER = MUSTER;
const START_B = 104;
const STOPP = 106;

/** Werte (Start, Zeichen, Prüfzeichen, Stopp) für einen Text in Zeichensatz B (ASCII 32–126). */
export function code128Werte(text: string): number[] {
  if (!text || [...text].some((c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) > 126))
    throw new Error('Code 128 B: nur druckbare ASCII-Zeichen');
  const werte = [...text].map((c) => c.charCodeAt(0) - 32);
  const summe = werte.reduce((s, w, i) => s + w * (i + 1), START_B);
  return [START_B, ...werte, summe % 103, STOPP];
}

/** Breiten der Striche und Lücken nacheinander (beginnt mit Strich), ohne Ruhezonen. */
export function code128Breiten(text: string): number[] {
  return code128Werte(text).flatMap((w) => [...MUSTER[w]].map(Number));
}

/** Lässt sich der Text als Barcode drucken? Nur druckbare ASCII-Zeichen, höchstens 40 (sonst werden die Striche zu fein). */
export const istCode128 = (text: string) => /^[ -~]{1,40}$/.test(text);
