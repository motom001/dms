/**
 * Automatisierungen (#960: aus routen.ts).
 */
import { darfBereich } from '../../../shared/src/verwaltungsrecht';
import { ok, leer, b, ich } from '../http/routen-hilfen';
import { Fachfehler } from '../grundlagen/fehler';
import { AUFRUF_KOERPER_MAX } from '../grundlagen/grenzen';
import { t } from '../sprache/sprache';
import type { RoutenKontext } from '../http/routen-kontext';
import { AUFRUF_SIGNATUR_KOPF, AUFRUF_ZEIT_KOPF, laufFuer } from '../../../shared/src/automatisierung';
import type { Anfrage, Route } from '../http/routen-typen';

// Werkbank-Karten (#677): nur mit dem Recht am jeweiligen Bereich einrichten (Sicherung, Gemeldete Fehler, Protokoll, Systemzustand);
// im Verlauf ohne Text bzw. Konto aus „Protokoll“ und „Gemeldete Fehler“, solange man den Bereich nicht verwaltet (laufFuer).
const darf = (a: Anfrage) => (bereich: string) => darfBereich(ich(a), bereich);

export function automatisierungRouten(k: RoutenKontext): Route[] {
  return [...automatisierungenRouten(k), ...jeAutomatisierungRouten(k), ...aufrufRouten(k)];
}

/** Übersicht, Anlegen, Ziele nach außen (#671) und Läufe (#674). */
function automatisierungenRouten(k: RoutenKontext): Route[] {
  const { autos } = k;
  return [
    // Eingangsordner (#195): nur sichtbar, wenn /eingang eingebunden ist.
    // WebDAV-Laufwerk (#346): an/aus (Standard aus), Adresse, Stand und letzte Zugriffe.
    // Automatisierungen (#674): nur Administratoren legen an und ändern; ausgeführt wird unter dem Systemkonto.
    {
      methode: 'GET',
      pfad: '/api/werkbank/automatisierungen',
      zugang: 'admin',
      handler: async () => ok({ ...(await autos().uebersicht()), kontext: await autos().kontext(), umgezogen: await autos().umzug() }),
    },
    // #712: Hinweis „Erinnerungen sind umgezogen“ gelesen.
    {
      methode: 'POST',
      pfad: '/api/werkbank/automatisierungen/umzug-gesehen',
      zugang: 'admin',
      handler: async () => {
        await autos().umzugGesehen();
        return ok(null);
      },
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/automatisierungen',
      zugang: 'admin',
      handler: async (a) => ok(await autos().lege(a.body, ich(a).id, 'eigen', darf(a)), 201),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/automatisierungen/wiederholen',
      zugang: 'admin',
      handler: async () => ok(await autos().wiederholeAlle()),
    },
    // Ziele nach außen (#671): nur diese Adressen ruft „URL aufrufen“ auf. Ändern ist eine heikle Handlung (frische Anmeldung).
    {
      methode: 'GET',
      pfad: '/api/werkbank/automatisierungen/ziele',
      zugang: 'admin',
      handler: async () => ok({ ziele: await autos().ziele() }),
    },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/automatisierungen/ziele',
      zugang: 'admin',
      handler: async (a) => ok(await autos().setzeZiele((b(a) as { ziele?: unknown }).ziele, ich(a).id)),
    },
    {
      methode: 'GET',
      pfad: '/api/werkbank/automatisierungen/laeufe/:id',
      zugang: 'admin',
      handler: async (a) => ok(await autos().lauf(a.params.id, darf(a))),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/automatisierungen/laeufe/:id/wiederholen',
      zugang: 'admin',
      handler: async (a) => ok(laufFuer(await autos().wiederhole(a.params.id), darf(a))),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/automatisierungen/laeufe/:id/nicht-wiederholen',
      zugang: 'admin',
      handler: async (a) => ok(await autos().nichtWiederholen({ laufId: a.params.id }, ich(a).id)),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/automatisierungen/nicht-wiederholen',
      zugang: 'admin',
      handler: async (a) => ok(await autos().nichtWiederholen({}, ich(a).id)),
    },
  ];
}

/** Eine Automatisierung: lesen, ändern, löschen, schalten, kopieren, Läufe und Testmappen. */
function jeAutomatisierungRouten(k: RoutenKontext): Route[] {
  const { autos } = k;
  return [
    {
      methode: 'GET',
      pfad: '/api/werkbank/automatisierungen/:id',
      zugang: 'admin',
      handler: async (a) => ok(await autos().hole(a.params.id)),
    },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/automatisierungen/:id',
      zugang: 'admin',
      handler: async (a) => ok(await autos().aendere(a.params.id, a.body, ich(a).id, darf(a))),
    },
    {
      methode: 'DELETE',
      pfad: '/api/werkbank/automatisierungen/:id',
      zugang: 'admin',
      handler: async (a) => {
        await autos().loesche(a.params.id);
        return leer;
      },
    },
    {
      methode: 'PUT',
      pfad: '/api/werkbank/automatisierungen/:id/aktiv',
      zugang: 'admin',
      handler: async (a) => ok(await autos().schalte(a.params.id, (b(a) as { aktiv?: unknown }).aktiv === true, ich(a).id)),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/automatisierungen/:id/kopieren',
      zugang: 'admin',
      handler: async (a) => ok(await autos().kopiere(a.params.id, ich(a).id, darf(a)), 201),
    },
    {
      methode: 'GET',
      pfad: '/api/werkbank/automatisierungen/:id/laeufe',
      zugang: 'admin',
      handler: async (a) => ok(await autos().laeufe(a.params.id, Number((a.query as { anzahl?: unknown }).anzahl) || 50, darf(a))),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/automatisierungen/:id/wiederholen',
      zugang: 'admin',
      handler: async (a) => ok(await autos().wiederholeAlle(a.params.id)),
    },
    {
      methode: 'GET',
      pfad: '/api/werkbank/automatisierungen/:id/testmappen',
      zugang: 'admin',
      handler: async (a) => ok(await autos().testmappen(a.params.id, (a.query as { suche?: unknown }).suche)),
    },
  ];
}

/** Aufruf von außen (#679), Geheimnisse für „URL aufrufen“ (#671), Zustellungen und Wiedergeben. */
function aufrufRouten(k: RoutenKontext): Route[] {
  const { autos } = k;
  return [
    /*
     * Wenn-Karte eines Pakets auslösen (#1318): nur das Paket selbst über sein Dienstkonto (sonst 403). Mit Mappe nur eine,
     * die das Paket lesen darf (sonst 404 wie jede verborgene Mappe); Karte, Werte, Typ und Bremse prüft der Motor. Die
     * Antwort sagt nur „angenommen“ – nicht, ob und welche Automatisierungen daran hängen.
     */
    {
      methode: 'POST',
      pfad: '/api/pakete/wenn/:karte',
      zugang: 'angemeldet',
      handler: async (a) => {
        const paket = a.benutzer?.art === 'dienst' ? a.benutzer.paketId : undefined;
        if (!paket) throw new Fachfehler(403, t('meldungen.aufruf.nur-pakete'));
        const e = b(a) as { werte?: unknown; mappe?: unknown };
        const mappe = typeof e.mappe === 'string' && e.mappe ? e.mappe : null;
        const typ = mappe ? (await k.darf(a, mappe, 'R')).typId : null;
        await autos().paketWenn(paket, a.params.karte ?? '', { werte: e.werte, mappe, typ });
        return { status: 202, body: { angenommen: true } };
      },
    },
    // Fassungen (#1006): fassungen/fassungen.routen.ts, für alle Gegenstände gleich.
    // Aufruf von außen (#679): Adresse anlegen bzw. erneuern oder neues Geheimnis (frische Anmeldung, verwaltungsbereiche.ts) –
    // das Geheimnis steht nur in dieser Antwort; Adresse entfernen.
    {
      methode: 'POST',
      pfad: '/api/werkbank/automatisierungen/:id/aufruf',
      zugang: 'admin',
      handler: async (a) => ok(await autos().aufrufAnlegen(a.params.id, (b(a) as { was?: unknown }).was, ich(a).id)),
    },
    {
      methode: 'DELETE',
      pfad: '/api/werkbank/automatisierungen/:id/aufruf',
      zugang: 'admin',
      handler: async (a) => {
        await autos().aufrufEntfernen(a.params.id);
        return leer;
      },
    },
    // URL aufrufen (#671): Geheimnis je Karte anlegen bzw. erneuern (frische Anmeldung) – nur in dieser Antwort; entfernen.
    // Zustellungen: Ziel, Zustand, Status, Fehler und Zeiten – nie Inhalte.
    {
      methode: 'POST',
      pfad: '/api/werkbank/automatisierungen/:id/geheimnis/:karte',
      zugang: 'admin',
      handler: async (a) => ok(await autos().aussenGeheimnis(a.params.id, a.params.karte ?? '', ich(a).id)),
    },
    {
      methode: 'DELETE',
      pfad: '/api/werkbank/automatisierungen/:id/geheimnis/:karte',
      zugang: 'admin',
      handler: async (a) => {
        await autos().aussenGeheimnisEntfernen(a.params.id, a.params.karte ?? '');
        return leer;
      },
    },
    {
      methode: 'GET',
      pfad: '/api/werkbank/automatisierungen/:id/zustellungen',
      zugang: 'admin',
      handler: async (a) => ok(await autos().zustellungen(a.params.id)),
    },
    {
      methode: 'POST',
      pfad: '/api/werkbank/automatisierungen/:id/wiedergeben',
      zugang: 'admin',
      handler: async (a) => {
        const e = b(a) as { mappeId?: unknown; trocken?: unknown; ab?: unknown; entwurf?: unknown };
        return ok(laufFuer(await autos().wiedergeben(a.params.id, e.mappeId, e.trocken !== false, e), darf(a)));
      },
    },
    /*
     * Aufruf von außen (#679): ohne Anmeldung, nur mit Signatur über Zeitstempel und Rumpf (Bytes, wie sie ankamen).
     * Antwort nur „angenommen“ (202) – sonst immer dieselbe Ablehnung (401), gleich ob es die Adresse gibt; Bremse 429.
     */
    {
      methode: 'POST',
      pfad: '/api/aufruf/:kennung',
      zugang: 'offen',
      rohKoerper: AUFRUF_KOERPER_MAX,
      handler: async (a) => {
        const r = await autos().aufrufAnnehmen({
          kennung: a.params.kennung ?? '',
          zeit: a.kopf?.(AUFRUF_ZEIT_KOPF),
          signatur: a.kopf?.(AUFRUF_SIGNATUR_KOPF),
          rumpf: Buffer.isBuffer(a.body) ? a.body : Buffer.alloc(0),
          ip: a.ip,
        });
        if (r.art === 'bremse') throw new Fachfehler(429, t('meldungen.aufruf.bremse'));
        if (r.art === 'inhalt') throw new Fachfehler(422, t('meldungen.aufruf.inhalt'));
        if (r.art !== 'angenommen') throw new Fachfehler(401, t('meldungen.aufruf.abgelehnt'));
        return ok({ ergebnis: t('meldungen.aufruf.angenommen') }, 202);
      },
    },
  ];
}
