import type { PaketFortschritt } from '../../../shared/src/pakete';
import { t } from '../sprache';
import { anfrage, ApiFehler, stilleAnfrage } from './anfrage';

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

/** Bis der Lauf endet: sein letzter Stand mit dem Ergebnis; null, wenn der Server keinen Stand (mehr) dazu hat. */
async function bisZumEnde(passt: (f: PaketFortschritt) => boolean, melde: Melder, takt: number): Promise<PaketFortschritt | null> {
  let ohneStand = 0;
  let ohneAntwort = 0;
  while (ohneStand < OHNE_STAND_MAX && ohneAntwort < OHNE_ANTWORT_MAX) {
    try {
      const f = await lies();
      ohneAntwort = 0;
      if (f && passt(f)) {
        if (!f.laeuft) return f;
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
 * Im Hintergrund (#2646): Der Server antwortet gleich und installiert weiter, auch wenn die Seite zugeht. Hier warten, bis
 * er fertig ist; scheitert er, ist der Fehler derselbe wie auf eine Anfrage.
 */
export async function imHintergrund<T>(
  starte: (lauf: string) => Promise<unknown>,
  melde: Melder | undefined,
  lauf = neuerLauf(),
  takt = TAKT_MS,
): Promise<T> {
  let verloren: unknown;
  try {
    await starte(lauf);
  } catch (e) {
    // Kam nur die Antwort nicht an, läuft er vielleicht trotzdem.
    if (!antwortVerloren(e)) throw e;
    verloren = e;
  }
  const ende = await bisZumEnde((f) => f.lauf === lauf, melde ?? (() => {}), takt);
  if (ende?.fehler) throw new ApiFehler(ende.fehler.status, ende.fehler.meldung, ende.fehler.details);
  if (!ende) throw verloren ?? new ApiFehler(0, t('pakete.lauf.verloren'));
  return ende.ergebnis as T;
}

/**
 * Das Ergebnis steht auf der Seite: Der Server muss es nicht weiter bereithalten. Ging die Seite vorher zu, bleibt es liegen
 * und die Paketseite zeigt es beim nächsten Mal.
 */
export const gesehen = (lauf: string) => anfrage('POST', '/api/werkbank/pakete/ablauf/gesehen', { lauf }).catch(() => {});

/** Läuft oder lief gerade eine Installation dieser Art: melden, bis sie endet, dann ihr letzter Stand; sonst null. */
export async function begleite(art: PaketFortschritt['art'], melde: Melder, takt = TAKT_MS): Promise<PaketFortschritt | null> {
  const f = await lies().catch(() => null);
  if (f?.art !== art) return null;
  if (!f.laeuft) return f;
  melde(f);
  return bisZumEnde((x) => x.lauf === f.lauf, melde, takt);
}

/**
 * Nach dem Neuladen: Läuft auf dem Server schon eine Installation dieser Art, auf sie warten. Mit `lauf` zählt auch eine, die
 * inzwischen fertig ist. undefined, wenn es keine gibt.
 */
export async function laufendes<T>(art: PaketFortschritt['art'], melde: Melder, lauf?: string, takt = TAKT_MS): Promise<T | undefined> {
  let lief = false;
  const f = await begleite(
    art,
    (x) => {
      lief = true;
      melde(x);
    },
    takt,
  );
  return f && (lief || f.lauf === lauf) ? (f.ergebnis as T | undefined) : undefined;
}
