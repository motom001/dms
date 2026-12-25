import { useCallback, useEffect, useRef, useState } from 'react';
import { automatisierungApi } from '../../api/automatisierung';
import type { AutomatisierungAnsicht } from '../../../../shared/src/automatisierung';
import type { Stand } from './hilfen';

/** Stand der Automatisierungen (#675; #1279 aus Automatisierungen.tsx gezogen): laden und alle 15 s nachfragen. */

export function useAutomatisierungen(offen: boolean) {
  const [stand, setStand] = useState<Stand | null>(null);
  const [fehler, setFehler] = useState<string>();
  // Nur die jüngste Antwort zählt; eine Anfrage von vor dem Speichern brächte den alten Stand zurück (#2470).
  const nr = useRef(0);
  const laden = useCallback(async () => {
    const meine = ++nr.current;
    try {
      const neu = await automatisierungApi.automatisierungen();
      if (meine !== nr.current) return;
      setStand(neu);
      setFehler(undefined);
    } catch (e) {
      setFehler((e as Error).message);
    }
  }, []);
  /** Antwort des Servers nach dem Speichern: gilt sofort, auch wenn das Nachladen scheitert (#2470). */
  const uebernimm = useCallback((a: AutomatisierungAnsicht) => {
    nr.current++;
    setStand((s) => s && { ...s, automatisierungen: s.automatisierungen.map((x) => (x.id === a.id ? a : x)) });
  }, []);
  useEffect(() => {
    if (offen) void laden();
  }, [offen, laden]);
  // Liste aktuell halten (letzter Lauf, angehalten) – mehrere Server: einfach regelmäßig nachfragen.
  useEffect(() => {
    if (!offen) return;
    const z = setInterval(() => void laden(), 15_000);
    return () => clearInterval(z);
  }, [offen, laden]);
  return { stand, fehler, laden, uebernimm };
}
export type AutomatisierungenZustand = ReturnType<typeof useAutomatisierungen>;

/** Für die Leiste: angehaltene oder fehlerhafte Automatisierungen. */
export const automatisierungWarnungen = (s: Stand | null) =>
  s?.automatisierungen.filter((a) => a.aktiv && (a.angehalten || a.probleme.length)).length ?? 0;
