/**
 * Geordnet beenden (#1011, Frist seit #1340): Die Schritte laufen nacheinander; jeder läuft, auch wenn ein früherer
 * scheitert, Fehler kommen ins Protokoll. Danach endet der Prozess mit 0, oder mit 1, wenn ein Schritt gescheitert ist.
 *
 * Gesamtfrist ({@link BEENDEN_FRIST_MS}): `docker stop` schickt nach 10 Sekunden SIGKILL, mit mehreren Prozessen beendet
 * der Hauptprozess Säumige nach 8 Sekunden hart (#1328). Hängt ein Schritt (z. B. `app.close` mit offenen Anfragen), endet
 * der Prozess nach der Frist selbst – mit Eintrag im Protokoll, welcher Schritt hing und welche ausgelassen wurden, und
 * Code 1. So endet er geordnet, bevor ihn jemand von außen abbricht.
 */

/** Gesamtfrist für das Beenden (#1340): unter den 8 s des Hauptprozesses (#1328) und den 10 s von `docker stop`. */
export const BEENDEN_FRIST_MS = 7_000;

export interface Stoppschritt {
  name: string;
  f: () => unknown;
}

interface BeendenOptionen {
  log: { error(text: string, kontext?: Record<string, unknown>): void; warn(text: string, kontext?: Record<string, unknown>): void };
  /** Beendet den Prozess (`process.exit`); wird genau einmal gerufen. */
  ende: (code: number) => void;
  frist?: number;
}

export async function beendeGeordnet(schritte: Stoppschritt[], o: BeendenOptionen): Promise<void> {
  const frist = o.frist ?? BEENDEN_FRIST_MS;
  let gescheitert = 0;
  let aktuell = 0;
  let vorbei = false;
  const ende = (code: number) => {
    if (vorbei) return;
    vorbei = true;
    clearTimeout(uhr);
    o.ende(code);
  };
  // Nicht unref: Die Uhr hält den Prozess wach, falls ein hängender Schritt sonst nichts mehr zu tun hätte.
  const uhr = setTimeout(() => {
    o.log.warn(`Beenden: nach ${frist / 1000} s noch nicht fertig – hängt bei „${schritte[aktuell]?.name ?? '?'}“, Prozess wird beendet`, {
      ausgelassen: schritte.slice(aktuell + 1).map((s) => s.name),
    });
    ende(1);
  }, frist);
  for (; aktuell < schritte.length && !vorbei; aktuell++) {
    const s = schritte[aktuell];
    try {
      await s.f();
    } catch (e) {
      gescheitert++;
      o.log.error(`Beenden: ${s.name} fehlgeschlagen`, { fehler: (e as Error).message });
    }
  }
  ende(gescheitert ? 1 : 0);
}

/* ---------- Beenden ohne Linux-Signale (#1959) ---------- */

/**
 * Nachricht über den IPC-Kanal, die unter Windows SIGTERM ersetzt: Dort beendet `kill('SIGTERM')` einen Prozess sofort
 * (TerminateProcess), ohne dass er aufräumen kann. Der Hauptprozess schickt sie seinen Prozessen, der Starter (#1960)
 * und der Windows-Dienst (#1962) dem Hauptprozess.
 */
export const BEENDEN_NACHRICHT = { ablago: 'beenden' } as const;

const istBeendenNachricht = (m: unknown) => !!m && typeof m === 'object' && (m as { ablago?: unknown }).ablago === 'beenden';

/**
 * Geordnetes Beenden anmelden: SIGTERM und SIGINT, unter Windows zusätzlich SIGBREAK (Strg+Pause, Schließen der
 * Konsole) und {@link BEENDEN_NACHRICHT} über den IPC-Kanal.
 */
export function beimBeenden(f: () => void, p: Pick<NodeJS.Process, 'on' | 'platform'> = process): void {
  p.on('SIGTERM', f);
  p.on('SIGINT', f);
  if (p.platform === 'win32') p.on('SIGBREAK', f);
  p.on('message', (m: unknown) => {
    if (istBeendenNachricht(m)) f();
  });
}

/** Einen Kindprozess bitten, sich geordnet zu beenden: unter Windows per IPC (falls verbunden), sonst SIGTERM. */
export function bitteBeenden(
  k: { connected?: boolean; send?: (m: typeof BEENDEN_NACHRICHT) => unknown; kill(signal?: NodeJS.Signals): unknown },
  plattform: NodeJS.Platform = process.platform,
): void {
  if (plattform === 'win32' && k.connected && k.send) k.send(BEENDEN_NACHRICHT);
  else k.kill('SIGTERM');
}

/** Sich selbst geordnet beenden (wie SIGTERM von außen); unter Windows ohne `process.kill`, das sofort beenden würde. */
export function selbstBeenden(p: Pick<NodeJS.Process, 'emit' | 'kill' | 'pid' | 'platform'> = process): void {
  if (p.platform === 'win32') p.emit('SIGTERM' as never);
  else p.kill(p.pid, 'SIGTERM');
}
