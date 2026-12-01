import { zieleVon, type Mappentyp } from '../../../shared/src/model';
import { istTeiltyp } from '../../../shared/src/teile';

/**
 * Ab so vielen anderen Typen, die auf einen Typ zeigen, zählt er beim Zuordnen als Stammdaten (#1690): Organisation,
 * Person, Konto, Vertrag, Fahrzeug … Auf Belege wie Kontoauszug oder Befund zeigt kaum etwas.
 */
const STAMMDATEN_AB = 2;

/** Je Typ: wie viele andere Typen (ohne Teile) mit einem Verweisfeld auf ihn zeigen. */
function verwiesenVon(alle: Mappentyp[]): Map<string, number> {
  const von = new Map<string, Set<string>>();
  const verweise = alle
    .filter((typ) => !istTeiltyp(typ))
    .flatMap((typ) => typ.felder.filter((f) => f.typ === 'referenz').flatMap((f) => zieleVon(f).map((ziel) => [typ.id, ziel] as const)));
  for (const [quelle, ziel] of verweise) if (ziel !== quelle) von.set(ziel, (von.get(ziel) ?? new Set()).add(quelle));
  return new Map([...von].map(([id, s]) => [id, s.size]));
}

/**
 * Stammdaten zuerst (#1690): Typen, auf die viele andere zeigen, stehen vorn (die meistverwiesenen zuerst), danach die
 * übrigen in ihrer bisherigen Reihenfolge. So geht die Bank nicht unter Hunderten Kontoauszügen unter.
 */
export function stammdatenZuerst<T extends Pick<Mappentyp, 'id'>>(ziele: T[], alle: Mappentyp[]): T[] {
  const n = verwiesenVon(alle);
  const rang = (x: T) => n.get(x.id) ?? 0;
  const stamm = ziele.filter((x) => rang(x) >= STAMMDATEN_AB).sort((a, b) => rang(b) - rang(a));
  return [...stamm, ...ziele.filter((x) => rang(x) < STAMMDATEN_AB)];
}
