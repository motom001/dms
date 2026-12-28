/**
 * Installation im Hintergrund (#2646): Der Start antwortet, sobald sie wirklich läuft; danach hängt sie an keiner Anfrage und
 * keiner offenen Seite mehr. Wie weit sie ist und womit sie endete, sagt `liesFortschritt` – auch nach dem Neuladen und in
 * jedem anderen Prozess. Die Werkbank und das Kennenlernen rufen nur `starteLauf` und lesen den Stand.
 */
import type { LaufFehler, PaketFortschritt } from '../../../../shared/src/pakete';
import { Fachfehler } from '../../grundlagen/fehler';
import { t } from '../../sprache/sprache';
import type { Kurzzustand } from '../../zwischenspeicher/kurzzustand';
import { Fortschritt } from './fortschritt';
import { log } from './optionen';

/** So lange bleibt das Ergebnis liegen, bis es jemand gesehen hat: Wer abends installiert, sieht es am nächsten Tag. */
const ERGEBNIS_LAUF_MS = 24 * 60 * 60_000;

/** Wie die Antwort auf eine Anfrage: Fachliches mit Status und Gründen, alles andere nur mit einem Satz (Rest im Protokoll). */
function alsLaufFehler(e: unknown): LaufFehler {
  if (e instanceof Fachfehler) return { status: e.status, meldung: e.message, details: e.details };
  log.error('Installation im Hintergrund abgebrochen', { fehler: e instanceof Error ? (e.stack ?? e.message) : String(e) });
  return { status: 500, meldung: t('pakete.lauf.abgebrochen') };
}

/**
 * Startet `arbeit` unter der Sperre der Paketverwaltung. Läuft schon eine Installation, scheitert der Start (409 aus der
 * Sperre) und ihr Stand bleibt unberührt.
 */
export function starteLauf(
  o: { kurz: Kurzzustand; mitSperre<T>(f: () => Promise<T>): Promise<T>; art: PaketFortschritt['art']; lauf: string },
  arbeit: (fortschritt: Fortschritt) => Promise<unknown>,
): Promise<{ lauf: string }> {
  return new Promise((begonnen, nicht) => {
    o.mitSperre(async () => {
      const fortschritt = new Fortschritt(o.kurz, o.art, o.lauf, ERGEBNIS_LAUF_MS);
      await fortschritt.geschrieben();
      begonnen({ lauf: o.lauf });
      try {
        await fortschritt.ende(await arbeit(fortschritt));
      } catch (e) {
        await fortschritt.gescheitert(alsLaufFehler(e));
      }
    }).catch(nicht);
  });
}
