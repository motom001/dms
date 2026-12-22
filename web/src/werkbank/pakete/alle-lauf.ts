/**
 * Alle aktualisieren (#1168, #2311): Vorschau laden und Zählen, getrennt vom Fenster (PaketeAlle.tsx).
 *
 * Die Vorschau lädt einmal beim Öffnen. Nach dem Lauf lädt das Fenster den Paketstand neu – die Vorschau darf daran nicht
 * hängen, sonst gälte kein Paket mehr als aktualisierbar. Gezählt wird deshalb aus dem Lauf selbst.
 */
import { useEffect, useRef, useState } from 'react';
import { aktualisierungsRunde, type RundenEintrag } from '../../../../shared/src/pakete';
import { paketeApi, type PaketVorschau } from '../../api/pakete';
import type { PaketeZustand } from '../paketeZustand';

export type Eintrag = RundenEintrag<PaketVorschau>;
export type Lauf = { zustand: 'wartet' | 'laeuft' | 'fertig' | 'fehler' | 'ausgelassen'; text?: string; gruende?: string[] };
type Update = PaketeZustand['updates'][number];

/** Stand der Vorschau je Paket, solange sie lädt. */
export interface LadeStand {
  id: string;
  name: string;
  von: string;
  auf: string;
  zustand: 'laedt' | 'geladen' | 'fehler';
}

export type Zaehler = (x: Lauf['zustand']) => number;
/** Wie viele Pakete des Laufs in einem Zustand sind – aus dem Lauf, nicht aus der Vorschau. */
export const zaehler =
  (lauf: Record<string, Lauf> | null): Zaehler =>
  (x) =>
    Object.values(lauf ?? {}).filter((l) => l.zustand === x).length;

type Vorschau = (e: { id: string; version: string; quelle?: string }) => Promise<PaketVorschau>;

/** Die Vorschau aller Updates holen; `fertig` meldet jedes Paket, sobald seine Antwort da ist. */
export async function ladeRunde(
  updates: Update[],
  katalogUrl: string,
  fertig: (id: string, zustand: 'geladen' | 'fehler') => void,
  vorschau: Vorschau = (e) => paketeApi.paketVorschau(e),
): Promise<Eintrag[]> {
  const liste = await Promise.all(
    updates.map(async (u) => {
      try {
        const v = await vorschau({ id: u.id, version: u.neu, quelle: u.quelle === katalogUrl ? undefined : u.quelle });
        fertig(u.id, 'geladen');
        return { u, v, fehler: null };
      } catch (e) {
        fertig(u.id, 'fehler');
        return { u, v: null, fehler: (e as Error).message };
      }
    }),
  );
  return aktualisierungsRunde(liste, (q) => q === katalogUrl);
}

/** Lädt die Vorschau genau einmal, sobald der Paketstand da ist (`katalogUrl` bekannt). */
export function useVorschauen(updates: Update[], katalogUrl: string | undefined) {
  const [geladen, setGeladen] = useState<Eintrag[] | null>(null);
  const [laden, setLaden] = useState<LadeStand[]>(() =>
    updates.map((u) => ({ id: u.id, name: u.name, von: u.installiert, auf: u.neu, zustand: 'laedt' })),
  );
  const begonnen = useRef(false);
  useEffect(() => {
    if (katalogUrl === undefined || begonnen.current) return;
    begonnen.current = true;
    void ladeRunde(updates, katalogUrl, (id, zustand) => setLaden((l) => l.map((x) => (x.id === id ? { ...x, zustand } : x)))).then(
      setGeladen,
    );
  }, [updates, katalogUrl]);
  return { geladen, laden };
}
