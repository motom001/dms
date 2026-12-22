import { code128Breiten } from '../grundlagen/code128';
import { aufkleberbogenPdf } from '../pdf';
import { t } from '../sprache/sprache';

/**
 * Archivnummern (#345): Aufkleberbogen als PDF mit Barcode (Code 128, Zeichensatz B) und Klartext.
 */

/** Etikettenformate (A4): Breite × Höhe in mm, Spalten × Zeilen; Ränder ergeben sich zentriert. */
export const ETIKETTEN = {
  '48x25': { name: t('meldungen.aufkleber.48-5-25-4'), breite: 48.5, hoehe: 25.4, spalten: 4, zeilen: 10 },
  '38x21': { name: t('meldungen.aufkleber.38-1-21-2'), breite: 38.1, hoehe: 21.2, spalten: 5, zeilen: 13 },
  '70x37': { name: t('meldungen.aufkleber.70-37-mm-24'), breite: 70, hoehe: 37, spalten: 3, zeilen: 8 },
} as const;
export type Etikett = keyof typeof ETIKETTEN;

/**
 * Aufkleberbogen: `nummern` ab Feld `start` (1 = oben links, zeilenweise) – so lässt sich ein
 * angebrochener Bogen weiterverwenden. Je Aufkleber Barcode mit `praefix + nummer` und die Nummer lesbar.
 * Gezeichnet wird in der PDF-Stelle (#541).
 */
export async function aufkleberPdf(nummern: string[], etikett: Etikett, start: number, praefix: string): Promise<Buffer> {
  const { breite, hoehe, spalten, zeilen } = ETIKETTEN[etikett];
  return aufkleberbogenPdf({
    etikett: { breite, hoehe, spalten, zeilen },
    start,
    aufkleber: nummern.map((nummer) => ({ nummer, striche: code128Breiten(`${praefix}${nummer}`) })),
  });
}
