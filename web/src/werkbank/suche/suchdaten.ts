import { useEffect, useRef, useState } from 'react';
import { SUCHE_PAUSE_MS, type WerkbankSucheDaten } from '../../../../shared/src/werkbank-suche';
import { werkbankApi } from '../../api/werkbank';

/** So lange gelten geladene Daten; eine neue Suche danach lädt frisch (Werte können sich geändert haben). */
const FRISCH_MS = 60_000;
/** Nach einem Fehler beim Laden erst nach dieser Pause wieder versuchen. */
const NEUER_VERSUCH_MS = 5_000;

/** Die Suche nach der Tipp-Pause; leeren wirkt sofort. */
export function useTipppause(suche: string): string {
  const [gesucht, setGesucht] = useState(suche);
  const leer = !suche.trim();
  useEffect(() => {
    if (leer) {
      setGesucht('');
      return;
    }
    const z = setTimeout(() => setGesucht(suche), SUCHE_PAUSE_MS);
    return () => clearTimeout(z);
  }, [suche, leer]);
  return leer ? '' : gesucht;
}

/** Benutzer, Pakete und Einstellungen mit Werten (#2204): beim ersten Suchen und wieder, wenn sie älter als eine Minute sind. */
export function useSuchdaten(an: boolean) {
  const [daten, setDaten] = useState<WerkbankSucheDaten | null>(null);
  const [laedt, setLaedt] = useState(false);
  const geladen = useRef(0);
  useEffect(() => {
    if (!an || laedt || Date.now() - geladen.current < FRISCH_MS) return;
    setLaedt(true);
    geladen.current = Date.now();
    werkbankApi
      .suche()
      .then(setDaten, (e: unknown) => {
        // Ohne Daten bleibt die Suche über Bereiche und Mappentypen – sie ist dann nur nicht vollständig.
        geladen.current = Date.now() - FRISCH_MS + NEUER_VERSUCH_MS;
        console.warn('Werkbank-Suche: Daten nicht geladen', e);
      })
      .finally(() => setLaedt(false));
  }, [an, laedt]);
  return { daten, laedt };
}
