import { useEffect, useSyncExternalStore } from 'react';
import type { FrageBereichArt } from '../../../shared/src/fragen';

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
}

type Stand = Partial<Record<FrageBereichArt, Fragbereich>>;
let stand: Stand = {};
const hoerer = new Set<() => void>();
const abo = (h: () => void) => {
  hoerer.add(h);
  return () => {
    hoerer.delete(h);
  };
};
const setze = (neu: Stand) => {
  stand = neu;
  for (const h of hoerer) h();
};

export const fragbereich = {
  anmelden(b: Fragbereich) {
    const alt = stand[b.art];
    if (alt && alt.id === b.id && alt.name === b.name) return;
    setze({ ...stand, [b.art]: b });
  },
  abmelden(art: FrageBereichArt, id: string) {
    if (stand[art]?.id !== id) return;
    const { [art]: _weg, ...rest } = stand;
    setze(rest);
  },
};

/** Der genaueste offene Bereich; null = nichts offen, ganze Ablage. */
export const genauester = (s: Stand): Fragbereich | null => s.dokument ?? s.mappe ?? s.sicht ?? null;

/** Für den Assistenten: der genaueste offene Bereich. */
export function useFragbereich(): Fragbereich | null {
  return genauester(useSyncExternalStore(abo, () => stand));
}

/** Anmelden, solange die Ansicht, Mappe oder das Dokument zu sehen ist; `null` meldet nichts an. */
export function useAlsFragbereich(b: Fragbereich | null) {
  const art = b?.art;
  const id = b?.id;
  const name = b?.name ?? '';
  useEffect(() => {
    if (art && id) fragbereich.anmelden({ art, id, name });
  }, [art, id, name]);
  useEffect(() => {
    if (!art || !id) return;
    return () => fragbereich.abmelden(art, id);
  }, [art, id]);
}
