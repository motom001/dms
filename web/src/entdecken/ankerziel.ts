import { kennung, LEISTEN_BEREICHE } from '../../../shared/src/werkbankansicht';

/**
 * Targets of tours and tips in the page. Ablago's own parts carry them as `data-anker`. The navigation of the Workbench
 * comes from `@basis-app/workbench` and carries `data-anchor="workbench.area:<path>"`; its public name stays
 * `werkbank.bereich:<pfad>`, as written in tours, tips and published packages.
 */
const OWN = 'werkbank.bereich:';
const SHARED = 'workbench.area:';
const FROM_SHARED = new Map(['uebersicht', ...LEISTEN_BEREICHE.map((b) => b.pfad)].map((p) => [SHARED + kennung(p), OWN + p]));

/** Selector for the element with this target. */
export function ankerSelektor(anker: string): string {
  const own = `[data-anker="${CSS.escape(anker)}"]`;
  if (!anker.startsWith(OWN)) return own;
  return `${own}, [data-anchor="${CSS.escape(SHARED + kennung(anker.slice(OWN.length)))}"]`;
}

/** The innermost element with a target around this one, and the target's name. */
export function ankerUm(x: Element): { el: HTMLElement; anker: string } | null {
  const el = x.closest<HTMLElement>(`[data-anker], [data-anchor^="${SHARED}"]`);
  const anker = el && (el.dataset.anker ?? FROM_SHARED.get(el.dataset.anchor ?? ''));
  return el && anker ? { el, anker } : null;
}
