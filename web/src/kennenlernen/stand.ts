import { useEffect, useSyncExternalStore } from 'react';
import type { KennenlernenAntwort, KennenlernenStand } from '../../../shared/src/kennenlernen-stand';
import { kontoApi } from '../api/konto';

/**
 * Stand des Kennenlernens in der Oberfläche (#2520): ein gemeinsamer Stand für das Fenster, das Angebot auf der
 * Startseite und die Frage nach dem Rundgang. Jede Antwort geht gleich zum Server; geht das einmal schief, nimmt die
 * nächste alles mit.
 */
type Gespraech = NonNullable<KennenlernenAntwort['gespraech']>;
interface Ansicht {
  /** Schon gefragt, ob es ein Gespräch gibt? Bis dahin startet kein Rundgang. */
  geladen: boolean;
  gespraech: Gespraech | null;
  offen: boolean;
  /** Das Fenster ging gerade zu: Jetzt fragt Ablago nach dem Rundgang. */
  danach: boolean;
  fehler: boolean;
}

let ansicht: Ansicht = { geladen: false, gespraech: null, offen: false, danach: false, fehler: false };
let laden: Promise<void> | null = null;
const hoerer = new Set<() => void>();
const setze = (x: Partial<Ansicht>) => {
  ansicht = { ...ansicht, ...x };
  for (const h of hoerer) h();
};

/** `aus`: in Vertretung oder bevor die Daten da sind – dann fragt Ablago nicht. */
export function useKennenlernen(aus = false): Ansicht {
  const x = useSyncExternalStore(
    (h) => {
      hoerer.add(h);
      return () => {
        hoerer.delete(h);
      };
    },
    () => ansicht,
  );
  useEffect(() => {
    if (aus || ansicht.geladen) return;
    laden ??= kontoApi.kennenlernen().then(
      (a) => setze({ geladen: true, gespraech: a.gespraech }),
      () => setze({ geladen: true }),
    );
  }, [aus]);
  return x;
}

/** Schreibt nacheinander, damit eine langsame ältere Antwort keine neuere überholt. */
let schreibt: Promise<void> = Promise.resolve();
export function merke(x: Partial<KennenlernenStand>) {
  const g = ansicht.gespraech;
  if (!g) return;
  setze({ gespraech: { ...g, stand: { ...g.stand, ...x } } });
  schreibt = schreibt.then(async () => {
    const jetzt = ansicht.gespraech;
    if (!jetzt) return;
    await kontoApi.kennenlernenMerken(jetzt.paket, jetzt.stand).then(
      () => ansicht.fehler && setze({ fehler: false }),
      () => setze({ fehler: true }),
    );
  });
}

/** Öffnet das Gespräch. Gemerkt wird sofort „pause“: Von selbst öffnet es sich nur dieses eine Mal. */
export function oeffneKennenlernen() {
  const g = ansicht.gespraech;
  if (!g || ansicht.offen) return;
  setze({ offen: true, danach: false });
  if (g.stand.zustand !== 'pause') merke({ zustand: 'pause' });
}

export function schliesseKennenlernen(zustand: 'pause' | 'allein' | 'fertig') {
  setze({ offen: false, danach: true });
  merke({ zustand });
}

export const danachVorbei = () => setze({ danach: false });
