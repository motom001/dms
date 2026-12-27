/** Welcher Name in der Mappe gilt (#2598): Vorschlag, bisheriger oder eingetragener – ohne React. */
import { stammUndEndung } from '../../../../shared/src/anlagen';
import { istGeraetename } from '../../../../shared/src/dokumentname';
import type { Dokument } from '../../../../shared/src/model';

export type Namen = Record<string, string>;

/** So heißt das Dokument in der Mappe (ohne Endung): selbst eingetragen, sonst der Vorschlag statt eines Scannernamens. */
export function nameFuer(x: Pick<Dokument, 'id' | 'name'>, vorschlaege: Namen, eigene: Namen): string {
  return eigene[x.id] ?? ((istGeraetename(x.name) && vorschlaege[x.id]) || stammUndEndung(x.name)[0]);
}

/**
 * Namen, die mit dem Zuordnen gehen: nur, was vom bisherigen abweicht. Hat das Register eine Namensregel (#1595),
 * entscheidet sie – außer jemand hat den Namen selbst eingetragen, dann gilt er auch, wenn er der bisherige ist.
 */
export function gewaehlteNamen(
  doks: ReadonlyArray<Pick<Dokument, 'id' | 'name'>>,
  vorschlaege: Namen,
  eigene: Namen,
  mitRegel: boolean,
): Namen {
  const namen: Namen = {};
  for (const x of doks) {
    if (mitRegel && eigene[x.id] === undefined) continue;
    const name = nameFuer(x, vorschlaege, eigene).trim();
    if (name && (mitRegel || name !== stammUndEndung(x.name)[0])) namen[x.id] = name;
  }
  return namen;
}
