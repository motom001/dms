import type { Readable } from 'node:stream';
import type { Speicherplatz } from '../dateien/speicherplatz';
import { ursprungAus, type ProxyVertrauen } from './proxy';
import type { Einrichtung } from '../einrichtung/einrichtung';
import type { AnbindungVerwaltung } from '../datenbank/anbindung';
import type { OrdnerPruefung } from '../dateien/ordner';
import { existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import Fastify, { LogController, type FastifyBaseLogger, type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import { Hochgeladen, nimmAuf } from '../dateien/hochladen';
import type { Dienst } from '../dienst/dienst';
import { Fachfehler } from '../grundlagen/fehler';
import type { Konten } from '../konten';
import { serverTiming, zeitaufteilung, type Messung } from '../datenbank/messung';
import type { SystemQuelle } from '../system/system';
import type { Designs } from '../oberflaeche/designs';
import type { ApiSchluesselDienst } from '../anmeldung/apischluessel';
import { wer } from './api-v1';
import { oberflaecheSenden } from '../oberflaeche/oberflaeche';
import { richteOberflaecheEin } from '../oberflaeche/auslieferer';
import { einbettenAus, hilfeNachgeladenCsp, sicherheitsKoepfe, type Einbetten } from './koepfe';
import { adressHerkunft } from './adress-herkunft';
import { GatewayBeobachtung, gatewayBeobachtung, gegenstellenBeobachtung, gegenstellenMit, type Gateways } from './gateway';
import { kontext, protokoll, type Kontext } from '../protokoll/protokoll';
import type { Betrieb } from '../einstellungen/betrieb';
import type { Tresor } from '../geheimnisse/tresor';
import type { Texterkennung } from '../volltext/texterkennung';
import type { Vorschaubilder } from '../dateien/vorschau';
import type { Aufgabenmail } from '../aufgaben/aufgabenmail';
import type { Fehlermeldungen } from '../system/fehlermeldungen';
import type { Verwaltung } from '../werkbank/verwaltung';
import { WartungFehler, type Wartung } from '../wartung/wartung';
import { pcSchranke, type PcZugang } from '../pc';
import { vomUeberlastschutzAbgewiesen } from './ueberlast';
import type { Notfallzugang } from '../notfall/notfall';
import type { Sicherung } from '../sicherung/sicherung';
import type { Wiederherstellung } from '../sicherung/wiederherstellung';
import { MAX_DATEIGROESSE } from '../../../shared/src/model';
import { WEBDAV_METHODEN, WEBDAV_ZUSATZMETHODEN, type Webdav } from '../webdav/webdav';
import { anfrageStufe, leseCookie, modulAus, pruefeZugang, routen, SITZUNG_COOKIE, sitzungsCookie } from './routen';
import type { Anfrage, Route } from './routen-typen';
import { dateiKoepfe } from './datei-koepfe';
import { isWaitTimeout } from '@basis-app/postgres';
import { mitSprache, setzeAnfrageSprache, t, tDe } from '../sprache/sprache';
import { erlaubteSprachen } from '../../../shared/src/beschriftung';
import { spracheAusKopf } from '../../../shared/src/sprachwahl';
import { JSON_KOERPER_MAX, MB } from '../grundlagen/grenzen';
import type { Abfragestatistik } from './routen-extras';

/** zeit (#477): Zeitpunkte der Anfrage (performance.now()) für Server-Timing. */
type MitKontext = FastifyRequest & {
  dms?: Kontext;
  lesend?: boolean;
  zeit?: { eingang: number; start?: number; ende?: number; senden?: number };
  nachher?: () => void;
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Antwort im WebDAV-Bereich mit eigenen HTTP-Methoden, die Typen von Fastify passen dort nicht
type WebdavAntwort = any;

/**
 * Arbeit nach der Antwort (#741, `Antwort.danach`): beginnt, wenn die Antwort gesendet ist (onResponse, spätestens nach
 * `NACHLAUF_SPAETESTENS_MS`). Niemand wartet darauf – eine Anfrage derselben Person im selben Augenblick sieht
 * „zuletzt geöffnet“ und „gesehen“ unter Umständen erst beim nächsten Mal. (Ein Warten je Person reihte im Lasttest –
 * drei Sitzungen, 100 Anfragen gleichzeitig – die Anfragen derselben Sitzung hintereinander.)
 */
const NACHLAUF_SPAETESTENS_MS = 5_000;
export class Nachlauf {
  private laufend = new Set<Promise<void>>();
  /** Arbeit anmelden; das Ergebnis startet sie (genau einmal). */
  melde(k: Kontext, arbeit: Array<() => Promise<unknown>>): () => void {
    let los!: () => void;
    const gesendet = new Promise<void>((r) => {
      los = r;
    });
    const zeitgeber = setTimeout(() => los(), NACHLAUF_SPAETESTENS_MS);
    zeitgeber.unref?.();
    const p: Promise<void> = gesendet.then(() =>
      kontext.run(k, async () => {
        clearTimeout(zeitgeber);
        for (const f of arbeit) {
          try {
            await f();
          } catch (e) {
            protokoll.schreibe('warn', 'http', tDe('meldungen.http.arbeit-nach-der-antwort'), { fehler: (e as Error).message });
          }
        }
      }),
    );
    this.laufend.add(p);
    void p.finally(() => this.laufend.delete(p));
    return los;
  }
  /** Für Tests: auf alles warten, was gerade läuft. */
  async alle(): Promise<void> {
    await Promise.all([...this.laufend]);
  }
}

interface Optionen {
  /** Ablago als Programm auf dem PC (#1960): Zugriffsstufe, Namen des Rechners, Einmal-Link und Konto „Ich“. */
  pc?: PcZugang;
  /** Paketverwaltung mit Paket-Läufer (#338); ohne: Paketverwaltung ohne Läufer. */
  pakete?: import('../pakete/verwaltung/index').Paketverwaltung;
  /** Wiederkehrendes aus den Routen (#2639), siehe RoutenExtras. */
  imTakt?: (name: string, ms: number, f: () => Promise<unknown>) => void;
  paketlaeufer?: import('../laeufer/fern').LaeuferSicht;
  /** Verzeichnis der gebauten Weboberfläche; fehlt es, gibt es nur die API. */
  webDir?: string;
  /** @deprecated Protokoll läuft immer über protokoll.ts; bleibt für ältere Aufrufer. */
  logger?: unknown;
  /** Secure-Flag am Cookie (nur bei HTTPS); als Funktion je Anfrage ausgewertet (#37). */
  sicher?: boolean | (() => boolean);
  /** Wem X-Forwarded-* geglaubt wird (#234), siehe proxy.ts. */
  proxy?: ProxyVertrauen;
  /** Gateways der eigenen Netze (#1355); ohne Angabe aus der Routing-Tabelle. Für Tests fest. */
  gateways?: Gateways;
  /** Messung der Datenbankzugriffe (lange Zugriffe, Server-Timing). */
  messung?: Messung;
  system?: SystemQuelle;
  designs?: Designs;
  apiSchluessel?: ApiSchluesselDienst;
  /** Befehl `dms` im Container (#244). */
  konsole?: import('../system/konsole').Konsolenzugang;
  oidc?: import('../anmeldung/oidc').Oidc;
  mandantName?: () => Promise<string | null>;
  betrieb?: Betrieb;
  /** Handbuch mit Bildern im Datenordner (#2115): /hilfe/ zeigt es vor der eingebauten Fassung, wenn die Version passt. */
  hilfeMitBildern?: import('../oberflaeche/hilfe-bilder').HilfeMitBildern;
  tresor?: Tresor;
  texterkennung?: Texterkennung;
  /** Vorschaubilder der ersten Seite (#332). */
  vorschau?: Vorschaubilder;
  aufgabenmail?: Aufgabenmail;
  /** Region (#726): Land, Bundesland, Zeitzone. */
  region?: import('../einstellungen/region').RegionDienst;
  /** Sprachen der Ablage (#729). */
  sprachen?: import('../sprache/sprachwahl').SprachDienst;
  fehlermeldungen?: Fehlermeldungen;
  /** Technische Aufgaben des Admin-Kontos (#719): Hinweis ohne Einzelheiten beim Alltags-Benutzer. */
  verwaltung?: Verwaltung;
  /** Wartungsmodus (#102). */
  wartung?: Wartung;
  /** Notfallzugang (#108). */
  notfall?: Notfallzugang;
  /** Notfallzugang mit dem Notfallcode vom Notfallblatt (#815). */
  notfallcode?: import('../notfall/notfallcode').Notfallcode;
  /** Sicherungen (#103–#105). */
  sicherung?: Sicherung;
  /** Export-Ordner (#797). */
  exporte?: import('../export/exportordner').ExportOrt;
  /** Wiederherstellen und Probe (#107, #109). */
  wiederherstellung?: Wiederherstellung;
  /** Speicherplatz-Überwachung (#116) und feste Ordner (#115). */
  speicherplatz?: Speicherplatz;
  /** Systemzustand → Auslastung (#409). */
  systemlast?: import('../system/systemlast').Systemlast;
  /** Mehrere Prozesse (#745). */
  verbund?: import('../prozesse/prozesse').Verbund;
  prozessEinstellung?: import('../prozesse/prozesse').ProzessEinstellung;
  eingangsordner?: import('../post/eingangsordner').Eingangsordner;
  postfaecher?: import('../post/postfach').Postfaecher;
  postfachOAuth?: import('../post/postfach-oauth').PostfachOAuth;
  ordner?: OrdnerPruefung;
  /** Einrichtungsassistent und Datenbank-Anbindung (#119). */
  einrichtung?: Einrichtung;
  anbindung?: AnbindungVerwaltung;
  /** ABLAGO_LASTTEST gesetzt, aber der Lasttest läuft nicht (echte Ablage, #612): Grund für die Übersicht. */
  lasttestAbbruch?: () => string | null;
  /**
   * Erzeuger für Testdaten (#1919): Lasttest-Daten (`/api/werkbank/demo`) und Kern-Beispiele (`/api/beispiele`) nur im
   * Lasttest-Modus oder mit ABLAGO_LASTTEST_DATEN – für Lasttest, Messungen, Rauchtests und Handbuch-Bilder.
   */
  testdaten?: () => boolean;
  abruf?: (url: string) => Promise<unknown>;
  /** Erlaubte Ursprünge zum Einbetten (#239, ABLAGO_EINBETTEN). */
  einbetten?: Einbetten;
  /** WebDAV-Laufwerk (#346) unter /webdav. */
  webdav?: Webdav;
  /** Automatisierungen (#674). */
  automatisierungen?: import('../automatisierung').Automatisierungen;
  /** Überlastschutz (#544): höchstens so viele Anfragen gleichzeitig, sonst 503. */
  ueberlast?: import('./ueberlast').Ueberlastschutz;
  /** Warten auf eine freie Verbindung zur Datenbank (#544). */
  verbindungen?: import('../datenbank/db').Verbindungswarten;
  /** Gesundheitsprüfung mit Datenbank (#1198): kurze Abfrage mit Zeitgrenze, kurz zwischengespeichert. */
  datenbank?: { befund(): Promise<import('../datenbank/db').DatenbankBefund> };
  /** Wartezeit auf Verbindungen für den Lasttest (#874). */
  poolmessung?: import('@basis-app/postgres').PoolMeter;
  /** Sitzungen der Datenbank mit Sperren (#874). */
  sitzungen?: () => Promise<import('../datenbank/poolmessung').Sitzungsstand | null>;
  /** Teuerste Abfragen für den Lasttest (#894). */
  abfragen?: Abfragestatistik;
  /** CPU und Speicher je Prozessgruppe für den Lasttest (#895), gemessen im Leiter. */
  prozessgruppen?: () => Promise<import('../lasttest/prozessgruppen').GruppenStand | null>;
  /** Erweiterungen der Suche (#562). */
  erweiterungen?: () => Promise<import('../datenbank/erweiterungen').ErweiterungStand[]>;
  /** Arbeit nach der Antwort (#741); Tests geben einen eigenen, um darauf zu warten (`alle`). */
  nachlauf?: Nachlauf;
}

const schluesselImKopf = (req: FastifyRequest) => /^Bearer\s+dms_/i.test(req.headers.authorization ?? '');

/**
 * Person einer Anfrage im Protokoll (#819): im Verwaltungsmodus mit „im Verwaltungsmodus“, an der Konsole mit
 * „(Konsole)“; in einer Vertretung (#1357) auch, wer vertritt – ebenso in fachlichen Zeilen mit `von`.
 */
async function personImProtokoll(k: Kontext, a: Anfrage, konten: Konten) {
  const vertreter = a.benutzer && !a.konsole && a.sitzungsDaten?.vertretungId ? await konten.vertretenVon(a.sitzungsDaten) : null;
  if (vertreter && a.benutzer) k.vertretung = { person: a.benutzer.email, von: vertreter };
  if (a.benutzer) k.zugang = a.apiSchluessel ? 'schluessel' : 'person';
  k.benutzer = a.konsole
    ? `${a.benutzer?.email ?? tDe('meldungen.http.ohne-verwaltungsrecht')} (Konsole)`
    : `${wer(a.benutzer, a.apiSchluessel) ?? ''}${a.verwaltungsmodus ? tDe('meldungen.http.im-verwaltungsmodus') : ''}${vertreter ? tDe('meldungen.http.vertreten-von', { wer: vertreter }) : ''}`;
}

export async function baueApp(dienst: Dienst, konten: Konten, opt: Optionen = {}) {
  const app = Fastify({
    loggerInstance: protokoll.fuerFastify() as unknown as FastifyBaseLogger,
    // Eine Zeile je Anfrage schreiben wir selbst (onResponse), mit Benutzer und Modul. Über `logController` statt der
    // veralteten Option `disableRequestLogging` (FSTDEP023, fällt mit fastify@6 weg; QS-Runde 11/2026).
    logController: new LogController({ disableRequestLogging: true }),
    genReqId: () => randomBytes(4).toString('hex'),
    bodyLimit: JSON_KOERPER_MAX,
    trustProxy: opt.proxy ?? false,
  });

  // Überlastschutz (#544): vor allem anderen – eine abgewiesene Anfrage kostet so fast nichts.
  opt.ueberlast?.haengeEin(app);
  // Am PC (#1960): fremder `Host` (DNS-Rebinding), fremde Gegenstelle und in Stufe 1 jede Anmeldung ohne Einmal-Link.
  if (opt.pc) haengePcSchrankeEin(app, opt.pc);

  setzeFehlerbehandlung(app);
  haengeZeitmessungEin(app, opt);
  // Ein nicht genanntes Gateway gibt Anfragen weiter (#1355, #2599): für den Hinweis in der Werkbank (Kurzzustand, je Minute).
  // Dazu das Gateway als direkte Gegenstelle (#1465), auch wenn ABLAGO_TRUST_PROXY es glaubt: für den Hinweis „ganzes Netz“.
  const beobachtung = opt.gateways ? new GatewayBeobachtung(opt.gateways) : gatewayBeobachtung;
  const gegenstelle = opt.gateways ? gegenstellenMit(opt.gateways) : gegenstellenBeobachtung;
  app.addHook('onRequest', async (req) => {
    beobachtung.notiere(herkunft(req, opt).unbestaetigt ?? undefined, dienst.kurzzustand);
    gegenstelle.notiere(req.socket?.remoteAddress, dienst.kurzzustand);
  });
  // Arbeit nach der Antwort (#741).
  const nachlauf = opt.nachlauf ?? new Nachlauf();
  haengeAntwortHooksEin(app, opt);

  // Datei-Uploads kommen als rohe Bytes (application/octet-stream) – nur an Routen mit `roh` (#901).
  app.addContentTypeParser('application/octet-stream', { parseAs: 'buffer' }, (_req, body, fertig) => fertig(null, body));

  const definiere = (ziel: FastifyInstance, r: Route) => definiereRoute(ziel, r, { konten, opt, nachlauf });
  const alle = routen(dienst, konten, opt);
  for (const r of alle) if (!r.strom && !r.rohKoerper) definiere(app, r);
  await registriereKoerperBereiche(app, alle, definiere);

  // WebDAV-Laufwerk (#346): eigene Methoden (PROPFIND, LOCK …) und rohe Körper beliebigen Typs.
  // Eigener Plugin-Bereich, damit der Parser für „alles“ nur hier gilt.
  if (opt.webdav) await registriereWebdav(app, opt.webdav, opt);

  if (opt.webDir && existsSync(opt.webDir)) {
    richteOberflaecheEin(app, opt.webDir);
    const hilfeCsp = hilfeNachgeladenCsp(opt.einbetten ?? einbettenAus(undefined));
    // Alle Nicht-API-Pfade liefern die Oberfläche aus (Routing im Browser) – fehlende Dateien nicht (#932).
    app.setNotFoundHandler((req, reply) => {
      if (req.url.startsWith('/api/')) return reply.code(404).send({ fehler: t('meldungen.http.diese-schnittstelle-gibt-es') });
      // Hilfe online öffnen (#1560): nur im Normalbetrieb – Einrichtungsmodus und Startmodus bleiben eingebaut.
      const bilder = opt.hilfeMitBildern;
      return oberflaecheSenden(req.url, reply, opt.webDir, {
        online: opt.betrieb?.hilfeOnlineAn(),
        referer: req.headers.referer,
        ...(bilder ? { mitBildern: (u: string, r: typeof reply) => bilder.sende(u, r, hilfeCsp) } : {}),
      });
    });
  }

  return app;
}

/** Schranke am PC (#1960, pc/zugang.ts): vor allem anderen, auch vor der Oberfläche. */
function haengePcSchrankeEin(app: FastifyInstance, pc: PcZugang) {
  app.addHook('onRequest', async (req, reply) => {
    const s = pcSchranke({ host: req.headers.host, gegenstelle: req.socket?.remoteAddress, pfad: req.url }, pc.stufe, pc.namen);
    if (!s) return;
    if (s !== 'anmeldeweg') protokoll.modul('system').warn('Anfrage am PC abgewiesen', { grund: s, host: req.headers.host ?? '' });
    return reply.code(s === 'anmeldeweg' ? 403 : 421).send({ fehler: t(`meldungen.pc.${s}`) });
  });
}

/* ---------- Schritte von baueApp (#1278, Schritt 6b-1: verschoben, Reihenfolge der Hooks unverändert) ---------- */

/** Fehler als Antwort: Fachfehler mit Status, Wartung und volle Warteschlange mit Wartezeit, sonst 500 ins Protokoll. */
function setzeFehlerbehandlung(app: FastifyInstance) {
  app.setErrorHandler((fehler: unknown, req, reply) => {
    if (fehler instanceof WartungFehler) reply.header('retry-after', String(fehler.retryAfter));
    // 503 mit Wartezeit (#542, #544): z. B. volle Warteschlange der Arbeiter.
    const nochmal =
      fehler instanceof Fachfehler && fehler.status === 503
        ? (fehler.details as { retryAfter?: unknown } | undefined)?.retryAfter
        : undefined;
    if (typeof nochmal === 'number') reply.header('retry-after', String(nochmal));
    if (fehler instanceof Fachfehler) return reply.code(fehler.status).send({ fehler: fehler.message, details: fehler.details });
    // Keine freie Verbindung zur Datenbank nach WAIT_FOR_CONNECTION_S (#1198): 503 statt endlos zu warten. `datenbank`
    // sagt der Oberfläche, dass Ablago läuft, die Datenbank aber nicht antwortet (Leiste „beschäftigt“).
    if (isWaitTimeout(fehler))
      return reply
        .code(503)
        .header('retry-after', '10')
        .send({ fehler: t('meldungen.http.datenbank-beschaeftigt'), datenbank: true });
    const err = fehler as Error & { statusCode?: number };
    if (err.statusCode && err.statusCode < 500) return reply.code(err.statusCode).send({ fehler: err.message });
    const k = (req as MitKontext).dms;
    const schreibe = () =>
      protokoll.schreibe(
        'error',
        modulAus(req.url),
        tDe('meldungen.http.interner-fehler-bei', { method: req.method, split: req.url.split('?')[0] }),
        { fehler: err.stack ?? String(err) },
      );
    if (k) kontext.run(k, schreibe);
    else schreibe();
    return reply.code(500).send({ fehler: t('meldungen.http.interner-fehler-anfrage-details', { id: req.id }) });
  });
}

/** Zeitmessung (#477): Eingang der Anfrage und Server-Timing beim Senden. */
function haengeZeitmessungEin(app: FastifyInstance, opt: Optionen) {
  // Zeitmessung (#477): Eingang der Anfrage – das Warten bis zum Handler steht in Server-Timing als „vor“.
  app.addHook('onRequest', async (req) => {
    (req as MitKontext).zeit = { eingang: performance.now() };
  });
  // Server-Timing erst hier: Die Antwort ist jetzt in Text umgewandelt (JSON), das gehört mit zur Messung.
  app.addHook('onSend', async (req, reply, nutzlast) => {
    const r = req as MitKontext;
    if (r.dms && r.zeit?.start !== undefined && r.zeit.ende !== undefined) {
      const t = zeitaufteilung({
        eingang: r.zeit.eingang,
        start: r.zeit.start,
        ende: r.zeit.ende,
        senden: r.zeit.senden,
        jetzt: performance.now(),
        db: r.dms.db,
        rechte: r.dms.rechte,
      });
      reply.header('server-timing', serverTiming(t, r.dms.zwischenspeicher, r.dms.extern));
      const k = r.dms;
      kontext.run(k, () => opt.messung?.erfasseAnfrage(k, t));
    }
    return nutzlast;
  });
}

/** Nach der Antwort: Nachlauf starten, eine Zeile je Anfrage ins Protokoll; beim Senden die Sicherheits-Header. */
function haengeAntwortHooksEin(app: FastifyInstance, opt: Optionen) {
  app.addHook('onResponse', async (req) => {
    (req as MitKontext).nachher?.();
  });

  // Eine Zeile je Anfrage: Methode, Pfad, Status, Dauer, Benutzer.
  app.addHook('onResponse', async (req, reply) => {
    const url = req.url.split('?')[0];
    const status = reply.statusCode;
    const api = url.startsWith('/api/');
    // Vom Überlastschutz abgewiesen (#920): gewollt – die Zusammenfassung je Minute schreibt der Überlastschutz.
    const stufe = vomUeberlastschutzAbgewiesen(req)
      ? 'debug'
      : anfrageStufe({ methode: req.method, url, status, lesend: (req as MitKontext).lesend });
    const k = (req as MitKontext).dms ?? { anfrage: req.id, db: { anzahl: 0, ms: 0 } };
    kontext.run(k, () =>
      protokoll.schreibe(stufe, api ? modulAus(url) : 'http', `${req.method} ${url} ${status}`, {
        ms: Math.round(reply.elapsedTime),
        ...(k.db.anzahl ? { db: k.db.anzahl, dbMs: Math.round(k.db.ms) } : {}),
      }),
    );
  });

  // Sicherheits-Header für jede Antwort (#239); eigene CSP einer Antwort (z. B. Dokumente) bleibt.
  app.addHook('onSend', async (req, reply, nutzlast) => {
    const typ = String(reply.getHeader('content-type') ?? '');
    for (const [k, v] of Object.entries(
      sicherheitsKoepfe(
        {
          pfad: req.url.split('?')[0],
          https: ursprungAus(req, opt.proxy, opt.gateways).https,
          html: typ.startsWith('text/html'),
          csp: reply.hasHeader('content-security-policy'),
        },
        opt.einbetten ?? einbettenAus(undefined),
      ),
    ))
      if (!reply.hasHeader(k)) reply.header(k, v);
    return nutzlast;
  });
}

// Dateien als Körper nur, wo die Route eine eigene Grenze nennt (#901): Sonst gälte still die Grenze für JSON (2 MB).
const ohneDatei = {
  preParsing: async (req: FastifyRequest) => {
    if (
      String(req.headers['content-type'] ?? '')
        .split(';')[0]
        .trim()
        .toLowerCase() === 'application/octet-stream'
    )
      throw new Fachfehler(415, t('meldungen.http.keine-datei-erwartet'));
  },
};

/** Ein Kopf der Anfrage als Text; mehrere gleiche zusammengefasst. */
function kopfAus(req: FastifyRequest, name: string): string | undefined {
  const v = req.headers[name];
  return Array.isArray(v) ? v.join(', ') : v;
}

/** Woher Ablago die Adresse kennt (#2599), siehe `adressHerkunft`. */
const herkunft = (req: FastifyRequest, opt: Pick<Optionen, 'proxy' | 'gateways'>) =>
  adressHerkunft({ peer: req.socket.remoteAddress, kopf: (n) => kopfAus(req, n) }, opt.proxy, opt.gateways);

/** Die Anfrage, wie die Routen sie sehen. */
function anfrageAus(req: FastifyRequest): Anfrage {
  return {
    body: req.body,
    params: req.params as Record<string, string>,
    query: req.query as Record<string, string | undefined>,
    sitzung: leseCookie(req.headers.cookie, SITZUNG_COOKIE),
    cookieKopf: req.headers.cookie,
    ip: req.ip,
    peer: req.socket.remoteAddress,
    geraet: String(req.headers['user-agent'] ?? ''),
    ...(req.method === 'HEAD' ? { nurKoepfe: true } : {}),
    ...(typeof req.headers['x-einrichtungscode'] === 'string' ? { einrichtungscode: req.headers['x-einrichtungscode'] } : {}),
    kopf: (n) => kopfAus(req, n),
  };
}

interface RoutenUmgebung {
  konten: Konten;
  opt: Optionen;
  nachlauf: Nachlauf;
}

/** Eine Route bei Fastify anmelden: Grenze für den Körper, Zugang vor dem Lesen großer Körper, Handler. */
function definiereRoute(ziel: FastifyInstance, r: Route, u: RoutenUmgebung) {
  const { konten, opt } = u;
  ziel.route({
    method: r.methode,
    url: r.pfad,
    ...(r.roh ? { bodyLimit: r.roh } : r.rohKoerper ? { bodyLimit: r.rohKoerper } : ohneDatei),
    ...(r.ohneHead ? { exposeHeadRoute: false } : {}),
    // Große Uploads (#683): Anmeldung und Rolle prüfen, **bevor** der Körper (bis zu 256 MB) gelesen wird –
    // sonst hält jede Anfrage ohne Anmeldung den ganzen Körper im Speicher, bis die 401 kommt.
    // Öffentliche Uploads mit `vorab` (#2004): ebenso vorher Kennung, Ticket und Grenzen.
    ...(r.roh && (r.zugang !== 'offen' || r.vorab)
      ? {
          onRequest: async (req: FastifyRequest) => {
            const a = anfrageAus(req);
            await pruefeZugang(r, a, (n) => req.headers[n] as string | undefined, konten, opt.apiSchluessel, opt.konsole);
            if (r.vorab) await r.vorab(a);
          },
        }
      : {}),
    handler: async (req, reply) => {
      const a: Anfrage = anfrageAus(req);
      const start = performance.now();
      const zeit = ((req as MitKontext).zeit ??= { eingang: start });
      zeit.start = start;
      if (r.lesend) (req as MitKontext).lesend = true;
      const k: Kontext = {
        anfrage: req.id,
        pfad: `${req.method} ${req.url.split('?')[0]}`,
        muster: `${req.method} ${r.pfad}`,
        db: { anzahl: 0, ms: 0 },
        ursprung: ursprungAus(req, opt.proxy, opt.gateways).ursprung,
        gesehen: herkunft(req, opt).gesehen,
        nachAntwort: [],
        // Schon beim Prüfen des Schlüssels (#2316): Dauert das lange, steht im Langläufer, dass ein Programm anfragte.
        ...(schluesselImKopf(req) ? { zugang: 'schluessel' as const } : {}),
      };
      (req as MitKontext).dms = k;
      const antwort = await fuehreRouteAus(req, r, a, k, u);
      // Für den Entwicklermodus: Server-Timing setzt der onSend-Hook (#477), dann mit JSON und gesamt.
      zeit.ende = performance.now();
      const danach = [...(antwort.danach ?? []), ...nachAntwortListe(k)];
      if (danach.length) (req as MitKontext).nachher = u.nachlauf.melde(k, danach);
      return sendeAntwort(reply, antwort, k, zeit, opt);
    },
  });
}

/**
 * Was der Dienst nach der Antwort erledigt (#928), läuft auch nach einem Fehler – die Änderung kann schon stehen.
 * Danach ist die Liste zu: Was nach dem Handler noch in dieser Anfrage anfällt (Strom, Nachlauf, angestoßene Arbeit),
 * läuft gleich.
 */
function nachAntwortListe(k: Kontext) {
  const l = k.nachAntwort ?? [];
  k.nachAntwort = undefined;
  return l;
}

/** Zugang prüfen, Sprache und Person setzen, Wartungsmodus prüfen und den Handler der Route rufen. */
async function fuehreRouteAus(req: FastifyRequest, r: Route, a: Anfrage, k: Kontext, u: RoutenUmgebung) {
  const { konten, opt } = u;
  // Sprache (#729): erst die, die die Oberfläche mitschickt, dann die der angemeldeten Person.
  const kopfSprache = spracheAusKopf(a.kopf?.('x-sprache'), erlaubteSprachen());
  return mitSprache(kopfSprache, () =>
    kontext.run(k, async () => {
      await pruefeZugang(r, a, (n) => req.headers[n] as string | undefined, konten, opt.apiSchluessel, opt.konsole);
      if (a.benutzer?.sprache && erlaubteSprachen().includes(a.benutzer.sprache)) setzeAnfrageSprache(a.benutzer.sprache);
      // Eigene Änderungen zeigen die Zahlen sofort (#742).
      k.benutzerId = a.benutzer?.id;
      await personImProtokoll(k, a, konten);
      // Wartungsmodus (#102): API 503, in der aktiven Stufe nur Administratoren.
      // Die Konsole (#244) arbeitet auch im Wartungsmodus – etwa um ihn zu beenden.
      if (!a.konsole) opt.wartung?.pruefeAnfrage(r, a.benutzer);
      return r.handler(a);
    }),
  ).catch((e: unknown) => {
    const danach = nachAntwortListe(k);
    if (danach.length) (req as MitKontext).nachher = u.nachlauf.melde(k, danach);
    throw e;
  });
}

type Zeit = NonNullable<MitKontext['zeit']>;
type RoutenAntwort = Awaited<ReturnType<Route['handler']>>;

/** Sitzungs-Cookie und weitere Cookies der Antwort; Secure nur bei HTTPS (#37). */
function setzeCookies(reply: FastifyReply, antwort: RoutenAntwort, k: Kontext, opt: Optionen) {
  if (antwort.sitzungSetzen !== undefined || antwort.cookies?.length) {
    const sicher = typeof opt.sicher === 'function' ? kontext.run(k, opt.sicher) : (opt.sicher ?? false);
    reply.header('set-cookie', [
      ...(antwort.sitzungSetzen !== undefined ? [sitzungsCookie(antwort.sitzungSetzen, sicher)] : []),
      ...(antwort.cookies ?? []).map((c) => (sicher ? `${c}; Secure` : c)),
    ]);
  }
}

/** Die Antwort der Route senden: Cookies, Weiterleitung, Datei, Strom oder JSON. */
function sendeAntwort(reply: FastifyReply, antwort: RoutenAntwort, k: Kontext, zeit: Zeit, opt: Optionen) {
  setzeCookies(reply, antwort, k, opt);
  if (antwort.weiterleiten) {
    reply.header('cache-control', 'no-store');
    return reply.code(302).header('location', antwort.weiterleiten).send();
  }
  if (antwort.datei) {
    for (const [k, v] of Object.entries({ ...dateiKoepfe(antwort.datei), ...antwort.datei.koepfe })) reply.header(k, v);
    // Ganz ausgeliefert (QS-Runde 11/2026): „finish“ kommt erst nach dem letzten Byte, bei einem Abbruch nur „close“.
    const ausgeliefert = antwort.datei.ausgeliefert;
    if (ausgeliefert && reply.request.method === 'GET') reply.raw.once('finish', ausgeliefert);
    return reply.code(antwort.status ?? 200).send(antwort.datei.inhalt); // 206: Teil einer Datei (#975)
  }
  // Stück für Stück (#444): ohne Länge, nicht zwischenspeichern (auch nicht in nginx: X-Accel-Buffering).
  if (antwort.strom) {
    reply
      .header('content-type', 'application/x-ndjson; charset=utf-8')
      .header('cache-control', 'no-store')
      .header('x-accel-buffering', 'no')
      .header('x-content-type-options', 'nosniff');
    zeit.senden = performance.now();
    return reply.code(200).send(antwort.strom);
  }
  reply.header('cache-control', 'no-store');
  for (const [n, v] of Object.entries(antwort.koepfe ?? {})) reply.header(n, v);
  reply.code(antwort.status ?? 200);
  zeit.senden = performance.now();
  return antwort.status === 204 || antwort.status === 304 || antwort.body === undefined ? reply.send() : reply.send(antwort.body);
}

/** Bereiche mit eigenem Parser: Körper als Bytes (#679) und Hochladen als Strom (#746). */
async function registriereKoerperBereiche(app: FastifyInstance, alle: Route[], definiere: (ziel: FastifyInstance, r: Route) => void) {
  // Körper als Bytes, wie sie ankamen (#679: Signatur des Aufrufs von außen): eigener Bereich, in dem jeder Content-Type
  // – auch JSON – als Puffer ankommt; die Grenze nennt die Route.
  await app.register(async (bereich) => {
    bereich.removeAllContentTypeParsers();
    bereich.addContentTypeParser('*', { parseAs: 'buffer' }, (_req, koerper, fertig) => fertig(null, koerper));
    for (const r of alle) if (r.rohKoerper && !r.strom) definiere(bereich, r);
  });
  // Hochladen als Strom (#746): eigener Bereich mit eigenem Parser für application/octet-stream – der Körper geht in
  // eine temporäre Datei (Prüfsumme beim Lesen), nicht in den Arbeitsspeicher. Anmeldung und Rolle prüft weiterhin
  // onRequest, bevor ein Byte gelesen wird (#683). Nach der Antwort (oder einem Abbruch) ist die Datei wieder weg.
  await app.register(async (bereich) => {
    bereich.removeContentTypeParser('application/octet-stream');
    bereich.addContentTypeParser('application/octet-stream', (req, nutzlast, fertig) => {
      const laenge = req.headers['content-length'] === undefined ? undefined : Number(req.headers['content-length']);
      nimmAuf(nutzlast, req.routeOptions.bodyLimit ?? MAX_DATEIGROESSE, laenge).then(
        (h) => fertig(null, h),
        (e) => fertig(e as Error, undefined),
      );
    });
    const aufraeumen = async (req: FastifyRequest) => {
      if (req.body instanceof Hochgeladen) await req.body.entferne().catch(() => {});
    };
    bereich.addHook('onResponse', aufraeumen);
    bereich.addHook('onRequestAbort', aufraeumen);
    for (const r of alle) if (r.strom) definiere(bereich, r);
  });
}

/** WebDAV-Laufwerk (#346): eigene Methoden und ein Bereich, in dem jeder Körper als Strom durchgeht. */
async function registriereWebdav(app: FastifyInstance, wd: Webdav, opt: Pick<Optionen, 'proxy' | 'gateways'> = {}) {
  const bekannt = new Set<string>((app.supportedMethods as string[] | undefined) ?? []);
  for (const [m, koerper] of WEBDAV_ZUSATZMETHODEN) if (!bekannt.has(m)) app.addHttpMethod(m, { hasBody: koerper });
  await app.register(async (bereich) => {
    bereich.removeAllContentTypeParsers();
    bereich.addContentTypeParser('*', (_req, nutzlast, fertig) => fertig(null, nutzlast));
    const handler = webdavHandler(wd, opt);
    // Der Parser reicht den Körper als Strom durch – dafür wirkt `bodyLimit` nicht (Fastify zählt nur, was es
    // selbst liest). Begrenzt wird in webdav/webdav-hilfen.ts beim Lesen (`lies()`/`leere()`, 100 MB); die Angabe hier
    // ist nur eine Obergrenze, falls ein Parser den Körper doch einmal selbst liest.
    for (const url of ['/webdav', '/webdav/*'])
      bereich.route({ method: [...WEBDAV_METHODEN], url, exposeHeadRoute: false, bodyLimit: MAX_DATEIGROESSE + MB, handler });
    // Windows fragt beim Verbinden manchmal erst OPTIONS auf „/“: dort dieselben DAV-Köpfe (ausgeschaltet 404).
    bereich.route({
      method: 'OPTIONS',
      url: '/',
      handler: async (req: FastifyRequest, reply: WebdavAntwort) => {
        const r = await wd.anfrage({ methode: 'OPTIONS', url: '/webdav/', ip: req.ip, kopf: () => undefined, koerper: null });
        reply.code(r.status);
        for (const [n, v] of Object.entries(r.koepfe)) reply.header(n, v);
        return r.body === undefined ? reply.send() : reply.send(r.body);
      },
    });
  });
}

/** Handler der WebDAV-Routen: Anfrage im eigenen Kontext an das Laufwerk, Antwort ohne Zwischenspeichern. */
function webdavHandler(wd: Webdav, opt: Pick<Optionen, 'proxy' | 'gateways'>) {
  return async (req: FastifyRequest, reply: WebdavAntwort) => {
    const k: Kontext = {
      anfrage: req.id,
      pfad: `${req.method} ${req.url.split('?')[0]}`,
      // Ohne den Pfad im Laufwerk (#2316): Er nennt Ordner und Dateien.
      muster: `${req.method} /webdav/*`,
      db: { anzahl: 0, ms: 0 },
      ursprung: ursprungAus(req, opt.proxy, opt.gateways).ursprung,
      gesehen: herkunft(req, opt).gesehen,
    };
    (req as MitKontext).dms = k;
    const koerper: Readable = req.body && typeof (req.body as { pipe?: unknown }).pipe === 'function' ? (req.body as Readable) : req.raw;
    const antwort = await kontext.run(k, () =>
      wd.anfrage({
        methode: req.method,
        url: req.url,
        ip: req.ip,
        ursprung: k.ursprung,
        koerper: ['GET', 'HEAD', 'OPTIONS', 'DELETE', 'COPY', 'MOVE', 'UNLOCK'].includes(req.method) ? null : koerper,
        kopf: (n: string) => {
          const v = req.headers[n];
          return Array.isArray(v) ? v[0] : v;
        },
      }),
    );
    if (antwort.lesend) (req as MitKontext).lesend = true;
    reply.code(antwort.status);
    for (const [n, v] of Object.entries(antwort.koepfe)) reply.header(n, v);
    if (!reply.hasHeader('cache-control')) reply.header('cache-control', 'no-store');
    return antwort.body === undefined || req.method === 'HEAD' || antwort.status === 204 || antwort.status === 304
      ? reply.send()
      : reply.send(antwort.body);
  };
}
