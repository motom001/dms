import { useCallback, useEffect, useRef } from 'react';
import { flushSync } from 'react-dom';

/** Offene Auswahlliste in der rechten Spalte; eine Liste, die immer offen steht (`inline`), zählt nicht. */
const OFFENE_LISTE = '.spalte.mappe [role="combobox"][aria-expanded="true"]:not(.ba-picker--inline *)';

/** Danach kann die Hand frei sein: Taste los, Liste zu (Auswahl, Esc, Tab, Klick daneben). */
const DANACH = ['pointerup', 'pointercancel', 'click', 'focusout', 'keyup'] as const;

/**
 * Ergebnisse der Erkennung erst eintragen, wenn die Hand frei ist (#2326): Wird der Text fertig, während rechts eine
 * Auswahlliste offen oder eine Maustaste gedrückt ist, verschöben die neuen Hinweise und Werte das Formular unter dem
 * Zeiger, und der Klick ginge verloren. `wennRuhig(tu)` läuft sofort oder gleich, nachdem die Liste zu ist.
 *
 * Gezeichnet wird in demselben Zug wie geprüft (`flushSync`, #2425): Sonst zeichnet React erst einige Millisekunden
 * später, und wer genau dazwischen drückt, dem verrutscht das Formular doch. Was daraus erst in einem Effekt folgt,
 * gehört deshalb in `useLayoutEffect`.
 */
export function useWennRuhig(): (tu: () => void) => void {
  const wartend = useRef<Array<() => void>>([]);
  const gedrueckt = useRef(false);
  useEffect(() => {
    let zeit: ReturnType<typeof setTimeout> | undefined;
    const druck = () => {
      gedrueckt.current = true;
    };
    const danach = (e: Event) => {
      if (e.type === 'pointerup' || e.type === 'pointercancel') gedrueckt.current = false;
      if (!wartend.current.length) return;
      // Erst nach dem Klick, der auf das Loslassen folgt, und nachdem React die Liste geschlossen hat.
      clearTimeout(zeit);
      zeit = setTimeout(() => {
        if (!beschaeftigt(gedrueckt.current)) {
          const alle = wartend.current.splice(0);
          flushSync(() => alle.forEach((tu) => tu()));
        }
      }, 0);
    };
    document.addEventListener('pointerdown', druck, true);
    for (const art of DANACH) document.addEventListener(art, danach, true);
    return () => {
      clearTimeout(zeit);
      wartend.current = [];
      document.removeEventListener('pointerdown', druck, true);
      for (const art of DANACH) document.removeEventListener(art, danach, true);
    };
  }, []);
  return useCallback((tu) => {
    if (beschaeftigt(gedrueckt.current)) wartend.current.push(tu);
    else flushSync(tu);
  }, []);
}

const beschaeftigt = (gedrueckt: boolean) => gedrueckt || document.querySelector(OFFENE_LISTE) !== null;
