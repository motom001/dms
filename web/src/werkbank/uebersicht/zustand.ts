import { useEffect, useMemo, useRef } from 'react';
import { useOverview, type NoticeView, type OverviewAnswer, type OverviewApi, type OverviewNotice } from '@basis-app/workbench';
import { betriebApi, type WerkbankUebersicht } from '../../api/betrieb';
import { useVerwaltetVerschluesselung } from '../Sicherung';
import { LEVEL, SCHWERE, toAccepted } from '../../../../shared/src/meldungen';
import { hinweiseAus, type Hinweis } from './hinweise';

/** A notice as `@basis-app/workbench` reads it, with Ablago's own one beside it. */
interface Notice extends OverviewNotice {
  readonly hinweis: Hinweis;
}

/** Words are translated already: a key without a text shows as itself (`rahmen/texte.ts`). */
export const toNotice = (h: Hinweis): Notice => ({
  key: h.schluessel,
  level: LEVEL[h.art],
  area: 'overview',
  text: { key: h.schluessel },
  action: { label: { key: h.knopf }, href: h.ziel },
  ...(h.datum ? { date: h.datum } : {}),
  ...(h.erledigen ? { done: { key: h.erledigen } } : {}),
  hinweis: h,
});

/** How Ablago's notices look: their text with words in bold or lists, and actions that run right there (#2333). */
export function showNotice(notice: OverviewNotice): NoticeView {
  const { hinweis: h } = notice as Notice;
  return { text: h.text, ...(h.handlung ? { act: { label: h.knopf, run: h.handlung } } : {}) };
}

interface Answer extends OverviewAnswer {
  readonly stand: WerkbankUebersicht;
}

const ANLASS = { shown: 'eingeblendet', fixed: 'erledigt', worse: 'schwerer' } as const;

const overviewApi = (mitNotfallblatt: () => boolean): OverviewApi<Answer> => ({
  load: async () => {
    const stand = await betriebApi.uebersicht();
    return {
      stand,
      checkedAt: new Date().toISOString(),
      cards: [],
      notices: hinweiseAus(stand, mitNotfallblatt()).map(toNotice),
      accepted: toAccepted(stand.akzeptiert ?? {}),
    };
  },
  accept: async (key, level, reason) =>
    toAccepted(await betriebApi.meldungAkzeptieren(key, SCHWERE[level as keyof typeof SCHWERE], reason)),
  lift: async (keys, cause) => toAccepted(await betriebApi.akzeptanzAufheben([...keys], ANLASS[cause])),
  // „Nein, danke“ bzw. „Gelesen“ (#821, #815): Der Hinweis kommt danach nicht wieder.
  done: async (key) => void (await betriebApi.meldungErledigt(key)),
});

/**
 * Werkbank → Übersicht (#68): was zu tun ist, auf einen Blick. Laden, neu laden beim Zurückkommen (#1513), ordnen nach
 * Schwere und bewusst akzeptieren (#816, #1587) macht `useOverview` aus `@basis-app/workbench`; welche Hinweise es gibt,
 * steht in hinweise.tsx.
 */
export function useUebersicht(offen = true) {
  const mitNotfallblatt = useVerwaltetVerschluesselung();
  const recht = useRef(mitNotfallblatt);
  recht.current = mitNotfallblatt;
  const api = useMemo(() => overviewApi(() => recht.current), []);
  const overview = useOverview(api, offen);
  const { answer, error, notices, reload } = overview;
  // Das Recht kommt oder geht (Verwaltung für 15 Minuten): Die Hinweise dazu ebenso.
  const vorher = useRef(mitNotfallblatt);
  useEffect(() => {
    if (vorher.current === mitNotfallblatt) return;
    vorher.current = mitNotfallblatt;
    void reload();
  }, [mitNotfallblatt, reload]);
  return {
    stand: answer?.stand ?? null,
    fehler: error ? (error as Error).message : undefined,
    laden: reload,
    /** Zahl in der Leiste: offene Warnungen und rote Meldungen, ohne Hinweise und ohne bewusst akzeptierte. */
    hinweise: notices.overview?.count ?? 0,
    overview,
  };
}
export type UebersichtZustand = ReturnType<typeof useUebersicht>;
