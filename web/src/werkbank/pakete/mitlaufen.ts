/**
 * Eine Liste läuft mit (#2383): Was gerade dran ist, bleibt im Blick. Rollt die Person selbst (Rad, Finger, Rollbalken,
 * Tasten), hört das Mitlaufen auf, bis sie fertig ist und das Laufende wieder zu sehen ist – sie wird nie zurückgezogen.
 */
import { useEffect, useRef } from 'react';
import { wenigBewegung } from '../../entdecken/stand';

const ROLLTASTEN = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']);

/** So lange nach der letzten Bewegung rollt die Person vermutlich noch (Millisekunden). */
const ROLLT_NOCH = 1000;

/** Liegt der Eintrag ganz im sichtbaren Teil der Liste? */
const imBlick = (eintrag: { top: number; bottom: number }, liste: { top: number; bottom: number }) =>
  eintrag.top >= liste.top && eintrag.bottom <= liste.bottom;

/** Der Bereich, in dem ein Eintrag rollt; null, wenn nichts zu rollen ist. */
function rollbereich(el: HTMLElement): HTMLElement | null {
  for (let e = el.parentElement; e; e = e.parentElement)
    if (e.scrollHeight > e.clientHeight && /auto|scroll/.test(getComputedStyle(e).overflowY)) return e;
  return null;
}

/** `laufend`: Kennung dessen, was gerade dran ist. Der zurückgegebene Ref gehört an diesen Eintrag. */
export function useMitlaufen(laufend: string | undefined) {
  const ref = useRef<HTMLSpanElement>(null);
  /** Wann die Person zuletzt selbst gerollt hat; null: die Liste läuft mit. */
  const selbstGerollt = useRef<number | null>(null);
  useEffect(() => {
    const el = ref.current;
    const bereich = el && rollbereich(el);
    if (!laufend || !el || !bereich) return;
    const [zeile, liste] = [el.getBoundingClientRect(), bereich.getBoundingClientRect()];
    if (selbstGerollt.current !== null && Date.now() - selbstGerollt.current > ROLLT_NOCH && imBlick(zeile, liste))
      selbstGerollt.current = null;
    // Nur die Liste rollen: `scrollIntoView` schöbe auch das Fenster selbst nach oben.
    if (selbstGerollt.current === null)
      bereich.scrollBy({
        top: (zeile.top + zeile.bottom - liste.top - liste.bottom) / 2,
        behavior: wenigBewegung() ? 'auto' : 'smooth',
      });
    const merke = (e: Event) => {
      if (!(e instanceof KeyboardEvent) || ROLLTASTEN.has(e.key)) selbstGerollt.current = Date.now();
    };
    const arten = ['wheel', 'touchmove', 'pointerdown', 'keydown'] as const;
    for (const a of arten) bereich.addEventListener(a, merke, { passive: true });
    return () => {
      for (const a of arten) bereich.removeEventListener(a, merke);
    };
  }, [laufend]);
  return ref;
}
