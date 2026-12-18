/**
 * Zählerstände gegen frühere Stände (#2187): Schlägt die Erkennung einen Kilometerstand vor, der kleiner ist als einer,
 * der vorher zum selben Fahrzeug abgelegt wurde (gleicher Mappentyp, gleicher Bezug, früheres Datum), ist er höchstens
 * „unsicher“ – die Texterkennung hat sich wohl verlesen („93 63“). Nur lesbare Mappen; exakt gelesene Werte bleiben.
 */
import type { Vorschlaege } from '../../../shared/src/erkennung';
import { type FruehererStand, istZaehlerstand, pruefeZaehlerstand } from '../../../shared/src/erkennung/plausibel';
import { type Mappe, type Mappentyp } from '../../../shared/src/model';
import { regionZahl } from '../../../shared/src/region';
import type { Zugriff } from '../kern';
import type { ZugriffDienst } from '../zugriff';
import type { Repo } from '../repo';

/** Höchstens so viele frühere Mappen je Bezug liest die Prüfung. */
const MAX_FRUEHER = 200;

/** Ids in einem Verweiswert (einzeln oder mehrfach). */
const idsAus = (w: unknown): string[] => (Array.isArray(w) ? w : [w]).filter((x): x is string => typeof x === 'string' && !!x);

export async function pruefeZaehlerstaende(
  d: { repo: Pick<Repo, 'rueckverweise' | 'holeMappen'>; rechte: Pick<ZugriffDienst, 'lesbare'> },
  typ: Mappentyp,
  x: { vorschlaege: Vorschlaege; mappe?: Mappe; z?: Zugriff },
): Promise<void> {
  const zaehler = typ.felder.filter(
    (f) => istZaehlerstand(f) && typeof x.vorschlaege[f.key]?.wert === 'number' && !x.vorschlaege[f.key].exakt,
  );
  if (!zaehler.length) return;
  const wert = (key: string): unknown => x.vorschlaege[key]?.wert ?? x.mappe?.werte[key];
  // Datum dieses Belegs: das erste Datumsfeld mit Wert (Geprüft am, Datum …).
  const datumsfeld = typ.felder.find((f) => f.typ === 'datum' && typeof wert(f.key) === 'string' && wert(f.key));
  if (!datumsfeld) return;
  const datum = wert(datumsfeld.key) as string;
  // Frühere Mappen desselben Typs zum selben Bezug (Fahrzeug, Zähler …), über jedes Verweisfeld.
  const ids = new Set<string>();
  for (const f of typ.felder.filter((y) => y.typ === 'referenz'))
    for (const ziel of idsAus(wert(f.key)))
      for (const r of await d.repo.rueckverweise(ziel))
        if (r.quelleTypId === typ.id && r.feldKey === f.key && r.quelleId !== x.mappe?.id) ids.add(r.quelleId);
  if (!ids.size) return;
  const lesbar = await d.rechte.lesbare(x.z, [...ids]);
  const andere = await d.repo.holeMappen([...ids].filter((i) => lesbar.has(i)).slice(0, MAX_FRUEHER));
  for (const f of zaehler) {
    const frueher: FruehererStand[] = andere.flatMap((m) => {
      const w = m.werte[f.key];
      const dt = m.werte[datumsfeld.key];
      return typeof w === 'number' && typeof dt === 'string' && dt ? [{ wert: w, datum: dt }] : [];
    });
    pruefeZaehlerstand(x.vorschlaege[f.key], datum, frueher, (n) => regionZahl(n));
  }
}
