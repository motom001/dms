import { useEffect, useSyncExternalStore } from 'react';
import type { FrageBereichArt } from '../../../shared/src/fragen';
import { t } from '../sprache';

/**
 * „Frag deine Ablage“ im Zusammenhang (#1553): Was gerade offen ist – eine Ansicht, eine Mappe, ein Dokument –, meldet
 * sich hier an, wie die Liste beim Suchfeld oben (kopfsuche.ts). Der Assistent fragt dann standardmäßig nur dort; das
 * Genaueste gilt: Dokument vor Mappe vor Ansicht. Nichts davon wird gespeichert.
 */
export interface Fragbereich {
  art: FrageBereichArt;
  id: string;
  /** Name für den Schalter, z. B. „Verträge“ oder „police.pdf“. */
  name: string;
  /** Eine Post (#2404): Der Schalter heißt dann „Nur in dieser Post“. */
  post?: boolean;
}

/**
 * Alles, was gerade angemeldet ist, das Neueste zuletzt. Eine Liste, weil zwei Dokumente zugleich offen sein können
 * (#2404: links das gewählte, rechts ein aufgeklapptes) – schließt man eins, gilt wieder das andere.
 */
let stand: readonly Fragbereich[] = [];
const hoerer = new Set<() => void>();
const abo = (h: () => void) => {
  hoerer.add(h);
  return () => {
    hoerer.delete(h);
  };
};
const setze = (neu: readonly Fragbereich[]) => {
  stand = neu;
  for (const h of hoerer) h();
};

/** Anmelden; die Rückgabe meldet genau diesen Eintrag wieder ab. */
export function meldeFragbereich(b: Fragbereich): () => void {
  setze([...stand, b]);
  return () => setze(stand.filter((x) => x !== b));
}

const VORRANG: readonly FrageBereichArt[] = ['dokument', 'mappe', 'sicht'];

/** Der genaueste offene Bereich, bei gleicher Art der neueste; null = nichts offen, ganze Ablage. */
export function genauesterBereich(): Fragbereich | null {
  for (const art of VORRANG) {
    const b = stand.filter((x) => x.art === art).at(-1);
    if (b) return b;
  }
  return null;
}

/** Text für „nur hier“: „Nur in dieser Post“, „Nur in dieser Mappe“ oder „Nur in „Verträge““. */
export const nurHierText = (b: Fragbereich) =>
  b.art === 'mappe' && b.post ? t('fragen.bereich.nur.post') : t(`fragen.bereich.nur.${b.art}`, { name: b.name });

/** Für den Assistenten: der genaueste offene Bereich. */
export function useFragbereich(): Fragbereich | null {
  return useSyncExternalStore(abo, genauesterBereich);
}

/** Anmelden, solange die Ansicht, Mappe oder das Dokument zu sehen ist; `null` meldet nichts an. */
export function useAlsFragbereich(b: Fragbereich | null) {
  const art = b?.art;
  const id = b?.id;
  const name = b?.name ?? '';
  const post = !!b?.post;
  useEffect(() => {
    if (!art || !id) return;
    return meldeFragbereich({ art, id, name, ...(post ? { post } : {}) });
  }, [art, id, name, post]);
}
