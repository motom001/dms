/** Paket mit @ auswählen (#2494): welches Wort gerade getippt wird und welche Pakete dazu passen. */
import type { MeldePaket } from '../../../../shared/src/anliegen';
import { falte } from '../../../../shared/src/suche';

const TREFFER_MAX = 8;

/** Wort nach dem letzten @ vor der Schreibmarke; `null`, wenn gerade keines getippt wird. */
export function nachAt(text: string, pos: number): { start: number; wort: string } | null {
  const m = /(^|\s)@([^\n@]{0,40})$/.exec(text.slice(0, pos));
  return m ? { start: pos - m[2].length - 1, wort: m[2] } : null;
}

/** Pakete zum Wort nach @: erst, was mit dem Namen beginnt, dann Name und Beschreibung. */
export function passendePakete(pakete: readonly MeldePaket[], wort: string): MeldePaket[] {
  const w = falte(wort.trim());
  const rang = (p: MeldePaket) => {
    const name = falte(p.name);
    if (!w || name.startsWith(w)) return 0;
    if (name.includes(w)) return 1;
    return falte(p.beschreibung ?? '').includes(w) ? 2 : 3;
  };
  return pakete
    .map((p) => ({ p, r: rang(p) }))
    .filter((x) => x.r < 3)
    .sort((a, b) => a.r - b.r)
    .slice(0, TREFFER_MAX)
    .map((x) => x.p);
}
