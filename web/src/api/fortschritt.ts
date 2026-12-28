import type { PaketFortschritt } from '../../../shared/src/pakete';
import { ApiFehler, stilleAnfrage } from './anfrage';

/**
 * Fortschritt einer Installation (#2622): Während die Anfrage läuft, fragt die Oberfläche den echten Stand ab. Geht die
 * Antwort verloren (Zeitgrenze eines Proxys, kurz kein Netz), läuft die Installation auf dem Server weiter – dann wartet sie
 * auf deren Ergebnis, statt einen Fehler zu zeigen.
 */

export type Melder = (f: PaketFortschritt) => void;

const TAKT_MS = 700;
/** So oft hintereinander darf es keinen Stand geben, bis die Installation als abgebrochen gilt. */
const OHNE_STAND_MAX = 5;
/** So lange ohne jede Antwort des Servers (Neustart, kein Netz), bis die Anzeige aufgibt. */
const OHNE_ANTWORT_MAX = 170;

const warte = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
export const lies = () => stilleAnfrage<PaketFortschritt | null>('/api/werkbank/pakete/ablauf/fortschritt');

/** Kennung für einen Lauf; ohne `crypto.randomUUID`, das es über HTTP nicht gibt. */
export const neuerLauf = () => [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('');

/** Bis der Lauf endet: sein Ergebnis; null, wenn der Server keinen Stand (mehr) dazu hat. */
async function bisZumEnde(passt: (f: PaketFortschritt) => boolean, melde: Melder, takt: number): Promise<{ ergebnis: unknown } | null> {
  let ohneStand = 0;
  let ohneAntwort = 0;
  while (ohneStand < OHNE_STAND_MAX && ohneAntwort < OHNE_ANTWORT_MAX) {
    try {
      const f = await lies();
      ohneAntwort = 0;
      if (f && passt(f)) {
        if (!f.laeuft) return { ergebnis: f.ergebnis };
        ohneStand = 0;
        melde(f);
      } else ohneStand++;
    } catch (e) {
      // Abgemeldet oder nicht (mehr) im Verwaltungsmodus: Weiter zu fragen hilft nicht.
      if (e instanceof ApiFehler && (e.status === 401 || e.status === 403)) return null;
      ohneAntwort++;
    }
    await warte(takt);
  }
  return null;
}

const antwortVerloren = (e: unknown) => e instanceof ApiFehler && [0, 502, 503, 504].includes(e.status);

/** Die Anfrage mit einer Kennung senden und bis zur Antwort melden, wie weit der Server ist. */
export async function mitFortschritt<T>(
  anfrage: (lauf: string) => Promise<T>,
  melde: Melder | undefined,
  lauf = neuerLauf(),
  takt = TAKT_MS,
): Promise<T> {
  let fertig = false;
  if (melde)
    void (async () => {
      while (!fertig) {
        await warte(takt);
        const f = fertig ? null : await lies().catch(() => null);
        if (!fertig && f?.lauf === lauf && f.laeuft) melde(f);
      }
    })();
  try {
    return await anfrage(lauf);
  } catch (e) {
    fertig = true;
    if (!antwortVerloren(e)) throw e;
    const ende = await bisZumEnde((f) => f.lauf === lauf, melde ?? (() => {}), takt);
    if (ende?.ergebnis === undefined) throw e;
    return ende.ergebnis as T;
  } finally {
    fertig = true;
  }
}

/**
 * Nach dem Neuladen: Läuft auf dem Server schon eine Installation dieser Art, auf sie warten. Mit `lauf` zählt auch eine, die
 * inzwischen fertig ist. undefined, wenn es keine gibt.
 */
export async function laufendes<T>(art: PaketFortschritt['art'], melde: Melder, lauf?: string, takt = TAKT_MS): Promise<T | undefined> {
  const f = await lies().catch(() => null);
  if (!f || f.art !== art) return undefined;
  if (!f.laeuft) return f.lauf === lauf ? (f.ergebnis as T | undefined) : undefined;
  melde(f);
  return (await bisZumEnde((x) => x.lauf === f.lauf, melde, takt))?.ergebnis as T | undefined;
}
