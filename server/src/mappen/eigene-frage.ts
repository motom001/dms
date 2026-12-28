/**
 * „Gehört diese Organisation zu euch?“ (#2654): Wer sich selbst als Aussteller einträgt, meint meist die eigene Firma –
 * ohne das Merkmal „eigene Organisation“ hielte Ablago sie für fremd, und die Gegenseite wäre falsch. Gefragt wird nur,
 * wer das Merkmal setzen darf und die Organisation ändern kann; einmal je Person (die Oberfläche merkt sich die Antwort).
 */
import { eigeneAngaben } from '../../../shared/src/erkennung';
import { gegenseiteFelder } from '../../../shared/src/gegenseite';
import type { Mappe, Mappentyp } from '../../../shared/src/model';
import { istEigeneOrganisation, merkmalFeld } from '../../../shared/src/organisation';
import type { Kern, Zugriff } from '../kern';
import type { ZugriffDienst } from '../zugriff';
import { darfSchreibschutz } from './schreibschutz';

export interface EigeneFrage {
  id: string;
  titel: string;
  /** Kennung des Merkmals „eigene Organisation“ am Typ der Organisation. */
  feld: string;
}

const woerter = (s: string) =>
  ` ${s
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .join(' ')} `;

/** Trägt die Organisation den ganzen Namen der Person, z. B. „Lena Muster Fotografie“? */
export const traegtNamen = (organisation: readonly string[], person: string): boolean => {
  const n = woerter(person);
  return n.trim().includes(' ') && organisation.some((o) => woerter(o).includes(n));
};

export async function eigeneFrage(
  kern: Kern,
  rechte: Pick<ZugriffDienst, 'rechteAn'>,
  typ: Mappentyp | undefined,
  mappe: Mappe,
  z: Zugriff | undefined,
): Promise<EigeneFrage | undefined> {
  const wert = mappe.werte[gegenseiteFelder(typ)?.aussteller.key ?? ''];
  const id = Array.isArray(wert) ? wert[0] : wert;
  if (typeof id !== 'string' || !z || z.paket || z.systemkonto) return undefined;
  if (!(await kern.merkmale()).beruflich || !(await darfSchreibschutz(kern, z))) return undefined;
  const o = await kern.repo.holeMappe(id);
  const otyp = o ? (z.typen.get(o.typId) ?? (await kern.repo.holeTyp(o.typId))) : undefined;
  const feld = merkmalFeld(otyp);
  if (!o || !otyp || !feld || istEigeneOrganisation(otyp, o.werte)) return undefined;
  if (!traegtNamen(eigeneAngaben(otyp, o).namen, await kern.name(z.ich.id))) return undefined;
  const r = await rechte.rechteAn(z, o, false);
  return r.R && r.U ? { id, titel: o.titel ?? '', feld: feld.key } : undefined;
}
