/**
 * Stammdatenabgleich (#1555) bei „Aus Dokument ausfüllen“: die verknüpften Mappen der Mappe (vorgeschlagen oder schon
 * eingetragen) gegen die Angaben des Dokuments. Nur lesbare Mappen, nie eigene (Haushalt, eigene Organisation), nie „an“.
 */
import { type Abweichung, type Angaben, kennungKompakt, stammdatenAbweichungen, type Vorschlaege } from '../../../shared/src/erkennung';
import type { Mappe, Mappentyp } from '../../../shared/src/model';
import type { Zugriff } from '../kern';
import type { ZugriffDienst } from '../zugriff';
import type { Repo } from '../repo';
import type { EigeneLage } from './erkennung-hilfen';

/** Je verknüpfte Mappe mit abweichenden Angaben: wo sie verknüpft ist und was abweicht. */
export interface Stammdatenhinweis {
  mappeId: string;
  typId: string;
  titel: string;
  /** Verweisfeld der Mappe, über das sie verknüpft ist. */
  feld: string;
  abweichungen: Abweichung[];
}

/** Höchstens so viele verknüpfte Mappen prüft der Abgleich (Verweisfelder mit mehreren Mappen eingeschlossen). */
const MAX_VERKNUEPFT = 10;

export async function stammdatenHinweise(
  d: { repo: Pick<Repo, 'holeMappe' | 'holeTyp'>; rechte: Pick<ZugriffDienst, 'lesbare'> },
  typ: Mappentyp,
  x: { vorschlaege: Vorschlaege; mappe?: Mappe; angaben: Angaben; eigen: EigeneLage; giroIban?: string; z?: Zugriff },
): Promise<Stammdatenhinweis[]> {
  const kandidaten = verknuepfte(typ, x);
  if (!kandidaten.length) return [];
  const lesbar = await d.rechte.lesbare(
    x.z,
    kandidaten.map((k) => k.id),
  );
  const angaben: Angaben = x.giroIban
    ? { ...x.angaben, ibans: [{ wert: x.giroIban, sicherheit: 'hoch', fundstelle: 'GiroCode' }, ...x.angaben.ibans] }
    : x.angaben;
  const rahmen = {
    eigeneIbans: new Set(x.eigen.angaben.flatMap((e) => e.ibans.map(kennungKompakt))),
    eigeneUstids: new Set(x.eigen.angaben.flatMap((e) => e.ustids.map(kennungKompakt))),
  };
  const aus: Stammdatenhinweis[] = [];
  for (const k of kandidaten.filter((y) => lesbar.has(y.id)).slice(0, MAX_VERKNUEPFT)) {
    const m = await d.repo.holeMappe(k.id);
    const t = m ? await d.repo.holeTyp(m.typId) : undefined;
    if (!m || !t || t.system) continue;
    const abweichungen = stammdatenAbweichungen(t, m.werte, angaben, { ...rahmen, name: m.titel ?? '' });
    if (abweichungen.length) aus.push({ mappeId: m.id, typId: m.typId, titel: m.titel ?? '', feld: k.feld, abweichungen });
  }
  return aus;
}

/** Verknüpfte Mappen: vorgeschlagen oder schon eingetragen, je Mappe einmal – ohne „an“ und ohne eigene. */
function verknuepfte(
  typ: Mappentyp,
  x: { vorschlaege: Vorschlaege; mappe?: Mappe; eigen: EigeneLage },
): Array<{ id: string; feld: string }> {
  const aus: Array<{ id: string; feld: string }> = [];
  for (const f of typ.felder.filter((y) => y.typ === 'referenz' && y.key !== 'an'))
    for (const id of [x.vorschlaege[f.key]?.wert ?? x.mappe?.werte[f.key]].flat())
      if (typeof id === 'string' && !x.eigen.ids.has(id) && !aus.some((k) => k.id === id)) aus.push({ id, feld: f.key });
  return aus;
}
