/**
 * Ablago am PC (#1960): Anmelden mit dem Einmal-Link des Starters und die Zugriffsstufe (Einstellungen › Zugriff).
 * Ohne PC-Betrieb gibt es diese Schnittstellen nicht (404; GET /api/pc meldet dann `stufe: null`).
 */
import { Fachfehler } from '../grundlagen/fehler';
import { t } from '../sprache/sprache';
import { hatGesamt } from '../../../shared/src/verwaltungsrecht';
import { L, ok, b, info, ich } from '../http/routen-hilfen';
import type { RoutenKontext } from '../http/routen-kontext';
import type { Route } from '../http/routen-typen';
import { loeseEinmalLinkEin, type PcZugang, type Stufe } from '.';

export function pcRouten(k: RoutenKontext): Route[] {
  const { konten, x } = k;
  const pc = (): PcZugang => {
    if (!x.pc) throw new Fachfehler(404, t('meldungen.http.diese-schnittstelle-gibt-es'));
    return x.pc;
  };
  return [
    // Für die Oberfläche: Läuft Ablago als Programm auf dem PC, mit welcher Stufe? (Anmeldeseite, Einstellungen) Ohne
    // PC-Betrieb `stufe: null` statt 404 – die Seite Betrieb fragt immer und soll keinen Fehler im Browser auslösen.
    // Wer angemeldet ist, erfährt in Stufe 3 auch den Namen des Rechners im Netz: für die Adresse im QR-Code (#2488).
    {
      methode: 'GET',
      pfad: '/api/pc',
      zugang: 'offen',
      handler: async (a) => {
        const name = a.benutzer && x.pc?.stufe === 3 ? x.pc.namen.find((n) => n.endsWith('.local')) : undefined;
        return ok({ stufe: x.pc?.stufe ?? null, ...(name && { name }) });
      },
    },
    {
      methode: 'POST',
      pfad: '/api/pc/anmelden',
      zugang: 'offen',
      handler: async (a) => {
        const p = pc();
        if (!(await loeseEinmalLinkEin(p.geheim, b(a).wert))) {
          L.konto.warn('Anmeldung am PC: Einmal-Link ungültig oder abgelaufen', { ip: a.ip });
          throw new Fachfehler(410, t('meldungen.pc.link-abgelaufen'));
        }
        const id = await p.konto();
        if (!id) throw new Fachfehler(409, t('meldungen.pc.kein-konto'));
        const r = await konten.anmeldenAmPc(id, info(a), !!(await x.einrichtung?.stand())?.offen);
        L.konto.info('Angemeldet am PC (Einmal-Link)', { email: r.benutzer.email, ip: a.ip, geraet: a.geraet });
        return { body: { benutzer: r.benutzer }, sitzungSetzen: r.schluessel };
      },
    },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/pc/zugriff',
      zugang: 'admin',
      handler: async (a) => {
        const p = pc();
        const benutzer = ich(a);
        if (!hatGesamt(benutzer)) throw new Fachfehler(403, t('konten.verwaltung.fehler.vergeben'));
        const stufe = b(a).stufe;
        if (stufe !== 1 && stufe !== 2 && stufe !== 3) throw new Fachfehler(422, t('meldungen.pc.stufe-ungueltig'));
        // Ab Stufe 2 meldet man sich mit Passwort an – ohne eigenes sperrte man sich aus (#1960, „Nur ein Passwort“).
        if (stufe > 1 && !benutzer.hatPasswort) throw new Fachfehler(409, t('meldungen.pc.stufe-passwort'));
        if (stufe !== p.stufe) await p.aendereStufe(stufe as Stufe, benutzer.email);
        return ok({ stufe, neustart: stufe !== p.stufe });
      },
    },
  ];
}
