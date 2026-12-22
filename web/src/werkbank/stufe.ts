import { createContext, useContext } from 'react';
import { stufeNr, type Vorlage } from '../../../shared/src/werkbankansicht';

/**
 * Stufe der Werkbank (#2245) für einzelne Einstellungen, die erst ab einer Stufe zu sehen sind. Ohne geladene Ansicht gilt
 * die niedrigste Stufe, damit nichts kurz aufblitzt.
 */
export const StufenKontext = createContext<Vorlage>('einsteiger');

export function useAbStufe(ab: Vorlage): boolean {
  return stufeNr(useContext(StufenKontext)) >= stufeNr(ab);
}
