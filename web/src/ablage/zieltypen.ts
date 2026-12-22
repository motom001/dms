import { zieleVon, type Feld, type Mappentyp } from '../../../shared/src/model';
import type { useDaten } from '../daten';

/**
 * Die Zieltypen eines Verweisfelds, die hier zur Wahl stehen: alle, die die Person kennt. Zeigt ein Feld auf Benutzer und
 * Rollen (wie „An“ der Post, #2244), stehen Rollen erst zur Wahl, wenn es eigene mit Mitgliedern gibt – sonst bleibt alles
 * wie ohne Rollen.
 */
export function zieltypen(d: Pick<ReturnType<typeof useDaten>, 'typ' | 'rollen'>, f: Feld): Mappentyp[] {
  const alle = zieleVon(f)
    .map((z) => d.typ(z))
    .filter((x): x is Mappentyp => !!x);
  return alle.length > 1 && !d.rollen.length ? alle.filter((x) => x.system !== 'rolle') : alle;
}
