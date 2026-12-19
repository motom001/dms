/**
 * Stammdatenabgleich (#1555) bei „Aus Dokument ausfüllen“: die verknüpften Mappen der Mappe (vorgeschlagen oder schon
 * eingetragen) gegen die Angaben des Dokuments. Nur lesbare Mappen, nie eigene (Haushalt, eigene Organisation), nie „an“.
 * Beim schnellen Zuordnen (#2176) zählt die gewählte Mappe selbst dazu.
 */
import {
  type Angaben,
  kennungKompakt,
  stammdatenAbweichungen,
  type Stammdatenhinweis,
  type Vorschlaege,
} from '../../../shared/src/erkennung';
import type { Mappe, Mappentyp } from '../../../shared/src/model';
import type { Zugriff } from '../kern';
import type { ZugriffDienst } from '../zugriff';
import type { Repo } from '../repo';

/** Eigene Mappen und Angaben des Haushalts (`EigeneLage` der Erkennung): zählen nie. */
interface Eigen {
  ids: ReadonlySet<string>;
  angaben: ReadonlyArray<{ ibans: string[]; ustids: string[] }>;
}

/** Höchstens so viele verknüpfte Mappen prüft der Abgleich (Verweisfelder mit mehreren Mappen eingeschlossen). */
const MAX_VERKNUEPFT = 10;

export async function stammdatenHinweise(
  d: { repo: Pick<Repo, 'holeMappe' | 'holeTyp'>; rechte: Pick<ZugriffDienst, 'lesbare'> },
  typ: Mappentyp,
  x: { vorschlaege: Vorschlaege; mappe?: Mappe; angaben: Angaben; eigen: Eigen; giroIban?: string; z?: Zugriff },
): Promise<Stammdatenhinweis[]> {
  const kandidaten = verknuepfte(typ, x);
  if (!kandidaten.length) return [];
  const angaben: Angaben = x.giroIban
    ? { ...x.angaben, ibans: [{ wert: x.giroIban, sicherheit: 'hoch', fundstelle: 'GiroCode' }, ...x.angaben.ibans] }
    : x.angaben;
  return vergleiche(d, kandidaten, angaben, x.eigen, x.z);
}

/**
 * Schnelles Zuordnen über „Wohin gehört das?“ (#2176): die gewählte vorhandene Mappe selbst (etwa der Absender) und ihre
 * verknüpften Mappen gegen die Angaben der Post. Dieselben Regeln wie bei „Aus Dokument ausfüllen“; nichts wird geändert.
 */
export async function stammdatenFuerZiel(
  d: { repo: Pick<Repo, 'holeMappe' | 'holeTyp'>; rechte: Pick<ZugriffDienst, 'lesbare'> },
  ziel: Mappe,
  x: { angaben: Angaben; eigen: Eigen; z?: Zugriff },
): Promise<Stammdatenhinweis[]> {
  const typ = await d.repo.holeTyp(ziel.typId);
  if (!typ || typ.system) return [];
  const kandidaten = [
    ...(x.eigen.ids.has(ziel.id) ? [] : [{ id: ziel.id, feld: '' }]),
    ...verknuepfte(typ, { vorschlaege: {}, mappe: ziel, eigen: x.eigen }).filter((k) => k.id !== ziel.id),
  ];
  return vergleiche(d, kandidaten, x.angaben, x.eigen, x.z);
}

async function vergleiche(
  d: { repo: Pick<Repo, 'holeMappe' | 'holeTyp'>; rechte: Pick<ZugriffDienst, 'lesbare'> },
  kandidaten: Array<{ id: string; feld: string }>,
  angaben: Angaben,
  eigen: Eigen,
  z?: Zugriff,
): Promise<Stammdatenhinweis[]> {
  if (!kandidaten.length) return [];
  const lesbar = await d.rechte.lesbare(
    z,
    kandidaten.map((k) => k.id),
  );
  const rahmen = {
    eigeneIbans: new Set(eigen.angaben.flatMap((e) => e.ibans.map(kennungKompakt))),
    eigeneUstids: new Set(eigen.angaben.flatMap((e) => e.ustids.map(kennungKompakt))),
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
function verknuepfte(typ: Mappentyp, x: { vorschlaege: Vorschlaege; mappe?: Mappe; eigen: Eigen }): Array<{ id: string; feld: string }> {
  const aus: Array<{ id: string; feld: string }> = [];
  for (const f of typ.felder.filter((y) => y.typ === 'referenz' && y.key !== 'an'))
    for (const id of [x.vorschlaege[f.key]?.wert ?? x.mappe?.werte[f.key]].flat())
      if (typeof id === 'string' && !x.eigen.ids.has(id) && !aus.some((k) => k.id === id)) aus.push({ id, feld: f.key });
  return aus;
}
