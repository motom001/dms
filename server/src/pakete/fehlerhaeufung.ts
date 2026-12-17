/**
 * Gehäufte Fehler eines Pakets (#1314): mindestens 5 Fehlschläge und mehr als die Hälfte der Aufrufe in den letzten
 * 24 Stunden. Übersicht der Werkbank und Paketseite zeigen dann je Paket einen Hinweis mit Weg in den Verlauf – mit der
 * Art der meisten Fehlschläge in Worten, nie mit Inhalten aus Dokumenten.
 */
import { FEHLER_HAEUFUNG, fehlerGehaeuft, type GehaeufteFehler } from '../../../shared/src/paketreiter';
import type { Repo } from '../repo';

export async function gehaeufteFehler(repo: Pick<Repo, 'paketFehlerSeit'>, jetzt = Date.now()): Promise<Map<string, GehaeufteFehler>> {
  const seit = new Date(jetzt - FEHLER_HAEUFUNG.stunden * 3_600_000).toISOString();
  const r = new Map<string, GehaeufteFehler>();
  for (const z of await repo.paketFehlerSeit(seit)) {
    const g = fehlerGehaeuft(z);
    if (g) r.set(z.paket, g);
  }
  return r;
}
