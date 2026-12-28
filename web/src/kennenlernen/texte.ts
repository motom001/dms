import {
  kennenlernText,
  type Antwort,
  type FrageAngabe,
  type SeiteAngabe,
  type Stelle,
  type WeiterAngabe,
} from '../../../shared/src/kennenlernen';
import type { Bekannt } from '../../../shared/src/kennenlernen-namen';
import type { Durchgang, Schritt } from '../../../shared/src/kennenlernen-ablauf';
import { sprache } from '../../../shared/src/sprache';

/** Setzt Vornamen und Zahl in einen Text des Pakets ein. */
export const mitNamen = (text: string, name: string, { person, nr }: Stelle = {}) =>
  text
    .replaceAll('{name}', name)
    .replaceAll('{person}', person ?? name)
    .replaceAll('{nr}', String(nr ?? 1));

/** Wovon jemand anderes mehr weiß (#2523): `kurz` „Fahrrad“, `ueber` „das Fahrrad“. */
export const weiterText = ({ weiter }: Pick<SeiteAngabe, 'weiter'>, feld: 'kurz' | 'ueber') =>
  weiter ? kennenlernText(weiter, feld, sprache()) : '';
export const aufzaehlung = (l: string[]) => new Intl.ListFormat(sprache()).format([...new Set(l)]);
export const weiterListe = (l: WeiterAngabe[], feld: 'kurz' | 'ueber') => aufzaehlung(l.map((weiter) => weiterText({ weiter }, feld)));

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

/** Was eine Frage braucht: die bisherige Antwort und wohin die neue geht; `sagt`: Erwiderung der Figur. */
export interface FrageProps {
  f: FrageAngabe;
  d: Durchgang;
  /** Für wen und zum wievielten Mal gefragt wird. */
  stelle: Stelle;
  ich: string;
  wert: Antwort | undefined;
  setze(a: Antwort | undefined, sagt?: string): void;
  /** Wen Ablago hier vorschlagen kann (#2658); leer heißt einfaches Textfeld. */
  namen: Bekannt[];
  /** Name der Gruppe, wenn die Frage keinen eigenen Text hat: der Titel der Seite. */
  titel: string;
}
