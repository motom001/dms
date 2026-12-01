import { zieleVon, type Mappentyp } from '../../../shared/src/model';
import { istTeiltyp } from '../../../shared/src/teile';
import type { MappeDetails } from '../api/mappen';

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

/** Ein Nachbar im Baum: eine Mappe, die verweist oder auf die verwiesen wird. */
export interface Nachbar {
  id: string;
  typId: string;
  titel: string;
}

/**
 * Nachbarn einer Mappe (#1691): Verweise aus ihren Feldern und Rückverweise auf sie – ohne die Mappe selbst, ohne
 * `ohne` (z. B. die Ebene darüber), ohne nicht lesbare und nur in Typen aus `ziele`; je Mappe einmal, Stammdaten zuerst,
 * innerhalb eines Typs die neuesten zuerst (Rückverweise kommen ältere zuerst).
 */
export function nachbarnVon(
  d: MappeDetails,
  typ: Mappentyp | undefined,
  ziele: Mappentyp[],
  alle: Mappentyp[],
  ohne: string[] = [],
): Nachbar[] {
  const erlaubt = new Set(ziele.map((x) => x.id));
  const weg = new Set([d.mappe.id, ...ohne]);
  const aus: Nachbar[] = [];
  const nimm = (n: Nachbar) => {
    if (weg.has(n.id) || !erlaubt.has(n.typId)) return;
    weg.add(n.id);
    aus.push(n);
  };
  for (const f of typ?.felder ?? []) {
    if (f.typ !== 'referenz' || !zieleVon(f).length) continue;
    const wert = d.mappe.werte[f.key];
    for (const id of (Array.isArray(wert) ? wert : [wert]).filter((x): x is string => typeof x === 'string' && !!x)) {
      const b = d.bezuege[id];
      if (b && !b.verborgen) nimm({ id, typId: b.typId, titel: b.titel });
    }
  }
  for (const r of [...d.rueckverweise].reverse()) if (!r.verborgen) nimm({ id: r.quelleId, typId: r.quelleTypId, titel: r.titel });
  const reihe = stammdatenZuerst(ziele, alle).map((x) => x.id);
  return aus
    .map((n, i) => ({ n, i }))
    .sort((a, b) => reihe.indexOf(a.n.typId) - reihe.indexOf(b.n.typId) || a.i - b.i)
    .map((x) => x.n);
}
