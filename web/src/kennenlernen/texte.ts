import { kennenlernText, type Stelle } from '../../../shared/src/kennenlernen';
import type { Schritt } from '../../../shared/src/kennenlernen-ablauf';
import { sprache } from '../../../shared/src/sprache';

/** Setzt Vornamen und Zahl in einen Text des Pakets ein. */
export const mitNamen = (text: string, name: string, { person, nr }: Stelle = {}) =>
  text
    .replaceAll('{name}', name)
    .replaceAll('{person}', person ?? name)
    .replaceAll('{nr}', String(nr ?? 1));

/** Titel und Grund einer Seite: für jemand anderen, beim zweiten Mal oder für mehrere im Haushalt eigene. */
export function seitenText(x: Schritt, name: string, mehrere: boolean) {
  const { seite, person, nr } = x;
  const spr = sprache();
  const text = (feld: 'titel' | 'wozu') => {
    const fuerAndere = person && seite.andere ? kennenlernText(seite.andere, feld, spr) : '';
    const nochmal = nr && seite.mehr && feld === 'titel' ? kennenlernText(seite.mehr, 'titel', spr) : '';
    const viele = mehrere ? kennenlernText(seite, `${feld}_mehrere`, spr) : '';
    return mitNamen(nochmal || fuerAndere || viele || kennenlernText(seite, feld, spr), name, x);
  };
  return { titel: text('titel'), wozu: text('wozu') };
}
