/**
 * Hochlade-Links (#2004, „Dokumente anfordern“): anlegen, ansehen und widerrufen (angemeldet, nur die eigenen) und die
 * öffentliche Hochladeseite (`/hochladen#<Schlüssel>`, ohne Anmeldung). Regeln: `hochladelinks.ts`.
 *
 * Die öffentlichen Routen:
 * - `POST /api/hochladen` – Schlüssel (und Passwort) im Körper, nie in der Adresse; Antwort: Name der Ablage, Titel und
 *   Text des Links, Grenzen und ein Ticket.
 * - `POST /api/hochladen/datei` – die Datei als Körper, das Ticket im Kopf `X-Hochladen-Ticket` (nicht in der Adresse,
 *   also in keinem Zugriffsprotokoll). Ticket und Grenzen prüft `vorab`, bevor der Körper gelesen wird.
 * Beide verlangen wie jede ändernde Anfrage den Kopf `X-DMS: 1` (kein Formular einer fremden Seite kommt ohne
 * Vorabanfrage durch, und CORS erlaubt Ablago keiner fremden Seite). Keine Cookies nötig.
 */
import { MAX_DATEIGROESSE } from '../../../shared/src/model';
import { Fachfehler } from '../grundlagen/fehler';
import { ok, ich } from '../http/routen-hilfen';
import type { RoutenKontext } from '../http/routen-kontext';
import type { Anfrage, Route } from '../http/routen-typen';
import { t } from '../sprache/sprache';

/** Nicht in einer Vertretung: Ein Link spricht im Namen der eigenen Person. */
function anfordernde(a: Anfrage) {
  if (a.sitzungsDaten?.vertretungId) throw new Fachfehler(403, t('meldungen.hochladelinks.vertretung'));
  const i = ich(a);
  return { id: i.id, name: i.name };
}

const HOCHLADEN_TICKET_KOPF = 'x-hochladen-ticket';

export function hochladeLinksRouten(k: RoutenKontext): Route[] {
  const { dienst, zg, adresse } = k;
  return [
    {
      methode: 'GET',
      pfad: '/api/hochladelinks',
      zugang: 'angemeldet',
      handler: async (a) => ok({ links: await dienst.hochladeLinks.liste(anfordernde(a)), adresse: adresse() || null }),
    },
    {
      methode: 'POST',
      pfad: '/api/hochladelinks',
      zugang: 'angemeldet',
      handler: async (a) => {
        const r = await dienst.hochladeLinks.anlegen(a.body, anfordernde(a), await zg(a));
        // Die Adresse von Ablago, wenn sie eingestellt ist; sonst setzt die Oberfläche die eigene davor.
        const basis = adresse();
        return ok({ link: r.link, schluessel: r.schluessel, url: basis ? `${basis}/hochladen#${r.schluessel}` : null }, 201);
      },
    },
    {
      methode: 'POST',
      pfad: '/api/hochladelinks/:id/widerrufen',
      zugang: 'angemeldet',
      handler: async (a) => ok(await dienst.hochladeLinks.widerrufen(a.params.id, anfordernde(a))),
    },
    /* ---------- Öffentlich: die Hochladeseite ---------- */
    {
      methode: 'POST',
      pfad: '/api/hochladen',
      zugang: 'offen',
      handler: async (a) => ok(await dienst.hochladeLinks.oeffne(a.body, a.ip)),
    },
    {
      methode: 'POST',
      pfad: '/api/hochladen/datei',
      zugang: 'offen',
      roh: MAX_DATEIGROESSE,
      strom: true,
      vorab: (a) => dienst.hochladeLinks.vorab(a.kopf?.(HOCHLADEN_TICKET_KOPF), a.ip),
      handler: async (a) =>
        ok(
          await dienst.hochladeLinks.hochladen(a.kopf?.(HOCHLADEN_TICKET_KOPF), a.body, { name: a.query.name, von: a.query.von }, a.ip),
          201,
        ),
    },
  ];
}
