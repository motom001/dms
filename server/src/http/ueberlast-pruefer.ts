/**
 * Prüfer für den Überlastschutz (#1870): unbekannte Anmeldungsangaben schon beim Eingang prüfen – Sitzung (eine Abfrage
 * über den Hash, wie in der Route) oder API-Schlüssel (als Bearer oder im WebDAV-Passwort). Gültige merkt sich der
 * Prozess in `bekannteAnmeldungen`. Entscheidet nur, wie die Anfrage gezählt wird; den Zugang prüft die Route.
 */
import { PRAEFIX, type ApiSchluesselDienst } from '../anmeldung/apischluessel';
import { bekannteAnmeldungen, type Konten } from '../konten';
import { leise } from '../protokoll/protokoll';
import { basic } from '../webdav/webdav-baum';
import type { AnmeldungsPruefer } from './ueberlast';

export function anmeldungsPruefer(
  konten: Pick<Konten, 'anmeldungZu'>,
  schluessel: Pick<ApiSchluesselDienst, 'pruefe'> | null | undefined,
): AnmeldungsPruefer {
  return async (a) => {
    // „still“: zählt nicht als Aktivität; merkt die Sitzung selbst.
    if (a.sitzung && (await konten.anmeldungZu(a.sitzung, { still: true }))) return true;
    if (!a.authorization || !schluessel) return false;
    const b = basic(a.authorization);
    const kopf = b ? `Bearer ${b.passwort}` : a.authorization;
    const m = /^Bearer\s+(\S+)$/i.exec(kopf);
    if (!m?.[1].startsWith(PRAEFIX)) return false;
    // Unbekannter oder abgelaufener Schlüssel wirft (401): zählt dann wie ohne Anmeldung.
    if (!(await schluessel.pruefe(kopf).catch(leise('Überlastschutz: Schlüssel ungültig', 'konto')))) return false;
    bekannteAnmeldungen.merke(a.authorization);
    return true;
  };
}
