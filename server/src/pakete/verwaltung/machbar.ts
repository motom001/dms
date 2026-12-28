/**
 * Was sich von einer Liste von Paketen jetzt installieren lässt (#1918, #2656): Was „Was Ablago darf“ nicht erlaubt, was es
 * nicht gibt oder was sich nicht laden lässt, fällt mit Grund weg, samt allem, was es braucht; der Rest kommt trotzdem.
 */
import type { AblaufPlan } from '../../../../shared/src/pakete';
import { t } from '../../sprache/sprache';
import type { Paketverwaltung } from './paketverwaltung';
import type { Vorschau } from './plan';

type Geplant = AblaufPlan<Vorschau>['pakete'][number];

export interface Machbar {
  pakete: Array<{ id: string; name: string; fuer: string[] }>;
  nicht: Array<{ id: string; grund: string }>;
  rechteStand: string | null;
  /** Der Katalog war nicht zu erreichen; geprüft ist dann nichts. */
  ohneKatalog?: true;
}

/** So oft plant Ablago ohne das, was wegfiel, neu. */
const RUNDEN = 3;

/** Was der Katalog nicht oder nicht passend hat; liegt es an etwas Gebrauchtem, lässt sich nicht sagen, wessen, und es fällt alles weg. */
function ohneFassung(plan: AblaufPlan<Vorschau>, ids: string[]): Machbar['nicht'] {
  if (!plan.probleme.length) return [];
  const da = new Set([...plan.pakete, ...(plan.ausgelassen ?? [])].map((p) => p.id));
  const fehlt = ids.filter((id) => !da.has(id));
  return (fehlt.length ? fehlt : ids).map((id) => ({ id, grund: plan.probleme.find((x) => x.includes(`„${id}“`)) ?? plan.probleme[0] }));
}

/** `sperre` nennt einen weiteren Grund, warum ein Paket nicht kommt. */
export async function machbar(
  pakete: Pick<Paketverwaltung, 'ablaufPlan'>,
  { ids, da, sperre }: { ids: readonly string[]; da: ReadonlySet<string>; sperre?: (p: Geplant) => string | undefined },
): Promise<Machbar> {
  let fehlen = ids.filter((id) => !da.has(id));
  const nicht: Machbar['nicht'] = [];
  for (let runde = 0; fehlen.length && runde < RUNDEN; runde++) {
    let plan;
    try {
      plan = await pakete.ablaufPlan({ pakete: fehlen });
    } catch (e) {
      const grund = (e as Error).message;
      return { pakete: [], nicht: [...nicht, ...fehlen.map((id) => ({ id, grund }))], rechteStand: null, ohneKatalog: true };
    }
    const weg = plan.pakete.flatMap((p) => {
      const grund = p.vorschau.fehlercodes?.length ? (p.vorschau.probleme[0] ?? p.id) : sperre?.(p);
      return grund ? [{ id: p.id, fuer: p.fuer, grund }] : [];
    });
    const ausgelassen = [...(plan.ausgelassen ?? []), ...ohneFassung(plan, fehlen)];
    if (!weg.length && !ausgelassen.length)
      return {
        pakete: plan.pakete.filter((p) => !da.has(p.id)).map((p) => ({ id: p.id, name: p.name, fuer: p.fuer })),
        nicht,
        rechteStand: plan.rechte.stand,
      };
    const raus = new Set([...weg.flatMap((p) => [p.id, ...p.fuer]), ...ausgelassen.map((a) => a.id)]);
    for (const { id, grund } of [...weg, ...ausgelassen]) nicht.push({ id, grund });
    for (const id of fehlen.filter((x) => raus.has(x) && !nicht.some((n) => n.id === x)))
      nicht.push({ id, grund: t('meldungen.demodaten.braucht-anderes') });
    fehlen = fehlen.filter((x) => !raus.has(x));
  }
  return { pakete: [], nicht, rechteStand: null };
}
