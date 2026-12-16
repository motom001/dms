/**
 * Standard (#1903), etwa das Standardkonto für Überweisungen: An einer Mappe (Konto) steht ein Ja/Nein-Feld
 * („Standard für Überweisungen“), auf das ein Verweisfeld eines anderen Typs (Konto an der Rechnung) mit
 * `erkennung.standard` zeigt. Für wen der Standard gilt, sagen die Verweise der Mappe auf Personen (etwa „Inhaber“):
 * keine oder mehrere Personen – der Haushalt; eine Person – deren eigener. Reine Funktionen für Erkennung und Speichern.
 */
import { type Feld, type Mappe, type Mappentyp, zieleVon } from '../model';
import { artVon } from './arten';

/** Ein Typ für Personen: mit Nachname oder E-Mail (wie die Personen des Haushalts in der Erkennung). */
export const istPersonentyp = (t: Pick<Mappentyp, 'felder'>): boolean =>
  t.felder.some((f) => artVon(f) === 'nachname' || (artVon(f) === 'email' && f.typ === 'text'));

/** Verweisfelder des Typs, die auf eine Person zeigen können (Inhaber, nicht Bank). */
export function personenFelder(typ: Pick<Mappentyp, 'felder'>, typVon: (id: string) => Pick<Mappentyp, 'felder'> | undefined): Feld[] {
  return typ.felder.filter((f) => f.typ === 'referenz' && zieleVon(f).some((id) => !!typVon(id) && istPersonentyp(typVon(id)!)));
}

/** Für wen eine Mappe gilt: die Ids in ihren Personen-Verweisen, sortiert und ohne Doppelte. */
export function standardPersonen(m: Pick<Mappe, 'werte'>, felder: ReadonlyArray<Pick<Feld, 'key'>>): string[] {
  const ids = felder.flatMap((f) => [m.werte[f.key]].flat()).filter((x): x is string => typeof x === 'string' && !!x);
  return [...new Set(ids)].sort();
}

export const gleichePersonen = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Die eine Mappe mit den wenigsten (`-1`) bzw. meisten (`1`) Personen; bei Gleichstand keine. */
function einzigeMit<T extends { personen: string[] }>(liste: T[], richtung: 1 | -1): T | null {
  if (!liste.length) return null;
  const best = Math.max(...liste.map((k) => k.personen.length * richtung));
  const beste = liste.filter((k) => k.personen.length * richtung === best);
  return beste.length === 1 ? beste[0] : null;
}

/**
 * Die Standard-Mappe für einen Brief. Mit Empfänger (Person des Haushalts im Anschriftfeld): die, die für ihn gilt –
 * bei mehreren die nur für ihn (sein Konto vor dem gemeinsamen). Sonst die des Haushalts: die einzige, sonst die eine
 * ohne Personen, sonst die eine für die meisten Personen (das gemeinsame Konto). Bei Gleichstand keine.
 */
export function standardWahl<T extends { personen: string[] }>(
  kandidaten: T[],
  empfaenger: string | null,
): { wahl: T; person: boolean } | null {
  if (empfaenger) {
    const seine = einzigeMit(
      kandidaten.filter((k) => k.personen.includes(empfaenger)),
      -1,
    );
    if (seine) return { wahl: seine, person: true };
  }
  if (kandidaten.length === 1) return { wahl: kandidaten[0], person: false };
  const ohne = kandidaten.filter((k) => !k.personen.length);
  const haushalt = ohne.length ? (ohne.length === 1 ? ohne[0] : null) : einzigeMit(kandidaten, 1);
  return haushalt ? { wahl: haushalt, person: false } : null;
}

/**
 * Ja/Nein-Felder des Typs, die ein Standard sind: Ein Verweisfeld eines Typs zeigt mit `erkennung.standard.feld` auf sie.
 */
export function standardFelder(typ: Mappentyp, alle: readonly Mappentyp[]): Feld[] {
  const keys = new Set(
    alle.flatMap((t) =>
      t.felder.flatMap((f) => {
        const st = f.typ === 'referenz' && zieleVon(f).length === 1 && zieleVon(f)[0] === typ.id ? f.erkennung?.standard : undefined;
        return st ? [st.feld] : [];
      }),
    ),
  );
  return typ.felder.filter((f) => f.typ === 'janein' && keys.has(f.key));
}
