/** Wer eine Karte einer Automatisierungsvorlage bekommt (#1044, Rollen #2244). */
import type { VorlagenEmpfaenger, VorlagenKarte } from '../../../shared/src/ablaufvorlagen';
import type { Mappe } from '../../../shared/src/model';
import type { Kern, Zugriff } from '../kern';
import type { ZugriffDienst } from '../zugriff';
import { leise } from '../protokoll/protokoll';
import { istUuid } from '../repo';
import type { AufgabenRollen } from './rollen';

const alsListe = (x: unknown): string[] => (Array.isArray(x) ? x.map(String) : typeof x === 'string' && x ? [x] : []);

/** Der Lauf, soweit er bestimmt, wer etwas bekommt. */
interface Lauf {
  mappe: Mappe;
  person: string;
  z: Zugriff;
  empfaengerId: string | null;
  rolle?: string | null;
}

/**
 * Empfänger einer Karte: aktive Benutzer ohne Doppelte, Felder mit den Rechten der Person gelesen. Hat sie in der Frage eine
 * Rolle gewählt, bekommt eine Aufgabe die Rolle selbst (am Ende der Liste); eine Benachrichtigung bekommt jedes Mitglied.
 */
export async function kartenEmpfaenger(
  { kern, rechte, rollen }: { kern: Kern; rechte: Pick<ZugriffDienst, 'pruefeRecht'>; rollen: AufgabenRollen },
  k: VorlagenKarte,
  l: Lauf,
): Promise<string[]> {
  const { benutzer } = await kern.system();
  const sichtbar = k.empfaenger.some((e) => e.art === 'feld')
    ? await rechte.pruefeRecht(l.z, l.mappe.id, 'R').catch((e: unknown) => {
        leise('Karte ohne Leserecht: Felder bleiben leer', 'ablage')(e);
        return null;
      })
    : null;
  const anRolle = !!l.rolle && k.als === 'aufgabe';
  const von = async (e: VorlagenEmpfaenger): Promise<string[]> => {
    if (e.art === 'frage' && l.rolle) return anRolle ? [] : rollen.mitglieder(l.rolle);
    if (e.art === 'frage') return l.empfaengerId ? [l.empfaengerId] : [];
    if (e.art === 'selbst') return [l.person];
    if (e.art === 'ersteller') return l.mappe.erstelltVon ? [l.mappe.erstelltVon] : [];
    const imFeld = alsListe(sichtbar?.werte[e.feld]).filter(istUuid);
    return imFeld.length ? imFeld : [l.person];
  };
  const ids = new Set<string>();
  for (const e of k.empfaenger) for (const id of await von(e)) ids.add(id);
  const da: string[] = [];
  for (const id of ids) if ((await kern.repo.holeMappe(id))?.typId === benutzer.id) da.push(id);
  if (anRolle && k.empfaenger.some((e) => e.art === 'frage')) da.push(l.rolle!);
  return da;
}
