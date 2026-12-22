/**
 * Überlastschutz (#544): Kommen mehr Anfragen gleichzeitig, als das DMS sinnvoll abarbeiten kann (etwa ein
 * falsch eingestelltes WebDAV-Programm), antwortet es sofort mit 503 und `Retry-After` statt jede Anfrage
 * in eine immer längere Warteschlange zu stellen, bis Programme und Browser aufgeben. So bleiben Antwortzeit
 * und Arbeitsspeicher begrenzt, und das DMS erholt sich von selbst, sobald die Last nachlässt.
 *
 * Gezählt werden Anfragen an `/api/` und `/webdav`, vom Eingang bis die Antwort fertig oder die Verbindung
 * zu ist. Nie abgewiesen werden die Gesundheitsprüfung des Containers und die Messwerte für den Lasttest.
 * Grenze: `ABLAGO_MAX_ANFRAGEN` (Vorgabe 250 – das Zweieinhalbfache der realistischen Obergrenze von 100).
 *
 * Je IP-Bereich (#1205): Anfragen ohne Anmeldung (weder Sitzungs-Cookie noch `Authorization`) belegen je Bereich
 * (IPv4 /24, IPv6 /64) höchstens `anteilOhneAnmeldung` Plätze und zusammen nie den Teil, der für Angemeldete frei
 * bleibt (`RESERVE_ANGEMELDET`). So kann eine fremde Adresse mit vielen langsamen Anfragen die Familie nicht
 * aussperren. Anfragen mit Anmeldungsangaben aus öffentlichen Bereichen belegen je Bereich höchstens die Hälfte – ein
 * gefälschtes Cookie kostet nichts, darf also nicht alles öffnen. Aus dem Heimnetz (private Adressen, auch ein Proxy
 * ohne `ABLAGO_TRUST_PROXY`) gilt für sie nur die gemeinsame Grenze. Die Grenzen gelten je Prozess (#745).
 *
 * Angemeldete zuerst (#2321): Für sie zählen nur die Plätze der Angemeldeten – eine Flut ohne Anmeldung nimmt ihnen
 * keinen weg. Umgekehrt weichen Anfragen ohne Anmeldung, sobald insgesamt drei Viertel der Plätze belegt sind; nur ein
 * kleiner Sockel (`sockelOhneAnmeldung`) bleibt ihnen, damit man sich auch dann noch anmelden kann. Mit Arbeitsplätzen
 * (arbeitsplaetze.ts) dürfen Angemeldete die Grenze bis zur Hälfte überschreiten (`maxAngemeldete`): Sie warten dann nur,
 * statt abgewiesen zu werden, wenn sich ihre Verbindungen ungleich auf die Prozesse verteilen.
 */
import { AsyncResource } from 'node:async_hooks';
import { isIP } from 'node:net';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { ipv6Netz64 } from '../anmeldung/anmeldesperre';
import { istPrivat } from '../datenschutz/abruf';
import { bekannteAnmeldungen, type BekannteAnmeldungen } from '../konten';
import { kontext, leise, protokoll } from '../protokoll/protokoll';
import type { Arbeitsplaetze } from './arbeitsplaetze';
import { t } from '../sprache/sprache';

export const MAX_ANFRAGEN_VORGABE = 250;
export const MAX_ANFRAGEN_MIN = 20;
export const MAX_ANFRAGEN_MAX = 10_000;
/** Sekunden bis zum nächsten Versuch (Kopfzeile Retry-After). */
export const WIEDER_IN_S = 5;

/** Anteil der Plätze, der Anfragen mit Anmeldungsangaben vorbehalten bleibt (#1205). */
const RESERVE_ANGEMELDET = 0.25;
/** Plätze je IP-Bereich ohne Anmeldung: 10 % der Grenze, mindestens 10 (#1205). */
export const anteilOhneAnmeldung = (max: number) => Math.max(10, Math.floor(max * 0.1));
/** Ab so vielen laufenden Anfragen (mit und ohne Anmeldung) weichen die ohne Anmeldung (#1205, #2321). */
export const ohneAnmeldungZusammen = (max: number) => max - Math.ceil(max * RESERVE_ANGEMELDET);
/** Plätze ohne Anmeldung, die auch bei voller Last bleiben (#2321): 4 % der Grenze, mindestens 2 – fürs Anmelden. */
export const sockelOhneAnmeldung = (max: number) => Math.min(max, Math.max(2, Math.floor(max * 0.04)));
/** Angemeldete zusammen, wenn Arbeitsplätze begrenzen, wie viele wirklich zugleich laufen (#2321): die Hälfte mehr. */
const maxAngemeldete = (max: number) => Math.ceil(max * 1.5);
/** Plätze je IP-Bereich mit Anmeldungsangaben: die Hälfte der Grenze, mindestens 10. */
export const anteilAngemeldet = (max: number) => Math.max(10, Math.ceil(max / 2));
const SITZUNG_COOKIE = /(?:^|;\s*)dms_sitzung=([^;]*)/;
/**
 * Anfragen, die beim Eingang nicht als angemeldet gelten (#1870): so lange dürfen sie einen Platz halten, dann trennt
 * Ablago die Verbindung (langsam gesendete Rümpfe) – außer ihre Angaben sind inzwischen geprüft. Ausgenommen ist
 * WebDAV: Programme melden sich dort erst nach einer Absage an.
 */
const OHNE_ANMELDUNG_MAX_MS = 60_000;
/**
 * Plätze für das Prüfen unbekannter Angaben schon beim Eingang (#1870): 2 % der Grenze, mindestens 2. Je IP-Bereich
 * höchstens einer (#1873), damit eine Adresse mit vielen gefälschten Angaben nicht alle Plätze für sich hält.
 */
const pruefPlaetze = (max: number) => Math.max(2, Math.ceil(max * 0.02));
/**
 * Ist kein Prüfplatz frei, wartet die Anfrage kurz darauf (#2321), statt gleich wie ohne Anmeldung zu zählen: Nach einem
 * Neustart kennt der Prozess noch niemanden, und in einer Flut hieße das 503 für die ganze Familie. Höchstens so viele
 * warten und höchstens so lange – mit gefälschten Angaben lässt sich so nichts aufstauen.
 */
const PRUEF_WARTENDE_MAX = 100;
const PRUEF_WARTEN_MS = 2000;

/** Prüft unbekannte Angaben beim Eingang (Sitzung, API-Schlüssel); merkt gültige in `bekannteAnmeldungen`. */
export type AnmeldungsPruefer = (a: { sitzung?: string; authorization?: string }) => Promise<boolean>;

/** IP-Bereich für die Zählung: IPv4 /24, IPv6 /64, sonst die Angabe selbst. */
export function ueberlastBereich(ip: string | undefined): string {
  const a = (ip ?? '').replace(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i, '$1').trim();
  if (isIP(a) === 4) return `${a.replace(/\.\d+$/, '.0')}/24`;
  return ipv6Netz64(a) ?? (a || '–');
}

/** Für das Protokoll gekürzt wie bei `kuerzeIp` (Datenschutz): IPv4 /24, IPv6 /48. */
export function fuersProtokoll(bereich: string): string {
  return bereich.includes(':') ? `${bereich.split(':').slice(0, 3).join(':')}::/48` : bereich;
}

/** Wert des Sitzungs-Cookies, so dekodiert wie in der Route (`leseCookie`). */
function sitzungAus(cookie: string | undefined): string | undefined {
  const roh = SITZUNG_COOKIE.exec(cookie ?? '')?.[1]?.trim();
  if (!roh) return undefined;
  try {
    return decodeURIComponent(roh);
  } catch {
    return undefined;
  }
}

/** Welche Anmeldungsangaben bringt die Anfrage mit (Sitzungs-Cookie, API-Schlüssel, WebDAV)? */
function anmeldungsangaben(kopf: { cookie?: string; authorization?: string }): { sitzung?: string; authorization?: string } {
  const sitzung = sitzungAus(kopf.cookie);
  const authorization = kopf.authorization?.trim() || undefined;
  return { ...(sitzung ? { sitzung } : {}), ...(authorization ? { authorization } : {}) };
}

/**
 * Zählt die Anfrage als angemeldet? Nur, wenn ihre Angaben in diesem Prozess kürzlich geprüft und gültig waren (#1870):
 * Ungeprüfte oder gefälschte Angaben zählen wie Anfragen ohne Anmeldung.
 */
export function mitAnmeldung(
  kopf: { cookie?: string; authorization?: string },
  bekannt: Pick<BekannteAnmeldungen, 'kennt'> = bekannteAnmeldungen,
): boolean {
  const a = anmeldungsangaben(kopf);
  return bekannt.kennt(a.sitzung) || bekannt.kennt(a.authorization);
}

/** Woher die Anfrage kommt; ohne Angabe zählt nur die gemeinsame Grenze. */
export interface Herkunft {
  bereich: string;
  angemeldet: boolean;
  /** Private Adresse: Anfragen mit Anmeldungsangaben ohne Anteil je Bereich. */
  privat?: boolean;
}

const AUSGENOMMEN = new Set(['/api/gesundheit', '/api/werkbank/last']);
/** Zusammenfassung der Abweisungen im Protokoll (#920): höchstens eine Zeile je Minute. */
export const MELDUNG_MS = 60_000;
/** Anfragen, die der Überlastschutz abgewiesen hat (#920): ohne eigene Zeile „… 503“ als Fehler im Protokoll. */
const abgewiesene = new WeakSet<object>();
export const vomUeberlastschutzAbgewiesen = (req: FastifyRequest) => abgewiesene.has(req);
const log = protokoll.modul('system');

export interface UeberlastEinstellung {
  max: number;
  quelle: 'vorgabe' | 'umgebung';
  fehler?: string;
}

export function maxAnfragenAus(env: Record<string, string | undefined>): UeberlastEinstellung {
  const roh = env.ABLAGO_MAX_ANFRAGEN?.trim();
  if (!roh) return { max: MAX_ANFRAGEN_VORGABE, quelle: 'vorgabe' };
  const n = Number(roh);
  if (!Number.isInteger(n) || n < MAX_ANFRAGEN_MIN || n > MAX_ANFRAGEN_MAX) {
    return {
      max: MAX_ANFRAGEN_VORGABE,
      quelle: 'vorgabe',
      fehler: t('meldungen.ueberlast.dms-max-anfragen-ist', { roh, MAX_ANFRAGEN_MIN, MAX_ANFRAGEN_MAX }),
    };
  }
  return { max: n, quelle: 'umgebung' };
}

const istWebdav = (url: string) => {
  const pfad = url.split('?')[0];
  return pfad === '/webdav' || pfad.startsWith('/webdav/');
};

/** Zählt diese Anfrage mit? */
export function zaehlt(url: string): boolean {
  const pfad = url.split('?')[0];
  return (pfad.startsWith('/api/') || istWebdav(pfad)) && !AUSGENOMMEN.has(pfad);
}

export class Ueberlastschutz {
  laufend = 0;
  abgewiesen = 0;
  hoechstens = 0;
  /** Davon ohne Anmeldungsangaben (#1205). */
  ohneAnmeldung = 0;
  /** Prüfer für unbekannte Angaben beim Eingang (#1870); ohne ihn zählen sie wie ohne Anmeldung. */
  pruefer: AnmeldungsPruefer | null = null;
  /** Wie viele angenommene Anfragen zugleich bearbeitet werden (#2321); ohne: alle. */
  arbeit: Arbeitsplaetze | null = null;
  /** Gerade laufende Prüfungen beim Eingang. */
  pruefend = 0;
  /** IP-Bereiche mit einer laufenden Prüfung beim Eingang (#1873): je Bereich höchstens eine. */
  private pruefendeBereiche = new Set<string>();
  /** Laufende und wartende Prüfungen je Angabe: Mehrere Anfragen derselben Person prüfen nur einmal (#2321). */
  private pruefungen = new Map<string, Promise<boolean>>();
  /** Wer auf einen freien Prüfplatz wartet (#2321). */
  private pruefWartende = new Set<() => void>();
  /** Abgewiesen, weil ein IP-Bereich seinen Anteil ausgeschöpft hatte (#1205). */
  abgewiesenJeBereich = 0;
  private jeBereich = new Map<string, { ohne: number; mit: number }>();
  /** Bereiche (gekürzt) mit Abweisungen seit der letzten Zeile im Protokoll. */
  private bereicheGemeldet = new Map<string, number>();
  private gemeldet = 0;
  /** Wann zuletzt abgewiesen wurde (für den Engpass-Hinweis im Systemzustand). */
  zuletztAbgewiesen: number | null = null;
  private seitMeldung = 0;

  constructor(
    readonly max: number,
    readonly quelle: UeberlastEinstellung['quelle'] = 'vorgabe',
    private uhr: () => number = Date.now,
    /** Zeitgrenze für Anfragen ganz ohne Anmeldungsangaben (Tests kürzer). */
    readonly ohneAnmeldungMaxMs = OHNE_ANMELDUNG_MAX_MS,
  ) {}

  /** Darf die Anfrage hinein? Wenn ja, zählt sie bis `fertig()` (ohne Herkunft nur die gemeinsame Grenze). */
  herein(): boolean {
    return this.eintreten() !== null;
  }

  fertig() {
    if (this.laufend > 0) this.laufend--;
  }

  /**
   * Wie `herein()`, aber mit Herkunft (#1205): Gibt die Funktion zum Freigeben zurück (einmal wirksam), oder `null`,
   * wenn die Anfrage abgewiesen ist.
   */
  eintreten(h?: Herkunft): (() => void) | null {
    const z = h ? (this.jeBereich.get(h.bereich) ?? { ohne: 0, mit: 0 }) : null;
    const bereichVoll =
      !!h && !!z && (h.angemeldet ? !h.privat && z.mit >= anteilAngemeldet(this.max) : z.ohne >= anteilOhneAnmeldung(this.max));
    // #2321: Angemeldete zählen nur gegen Angemeldete; wer nicht angemeldet ist, weicht, sobald es eng wird.
    const voll = !h
      ? this.laufend >= this.max
      : h.angemeldet
        ? this.laufend - this.ohneAnmeldung >= (this.arbeit ? maxAngemeldete(this.max) : this.max)
        : this.laufend >= ohneAnmeldungZusammen(this.max) && this.ohneAnmeldung >= sockelOhneAnmeldung(this.max);
    if (voll || bereichVoll) {
      this.abgewiesen++;
      if (bereichVoll && h) {
        this.abgewiesenJeBereich++;
        const k = fuersProtokoll(h.bereich);
        this.bereicheGemeldet.set(k, (this.bereicheGemeldet.get(k) ?? 0) + 1);
      }
      this.zuletztAbgewiesen = this.uhr();
      this.melde();
      return null;
    }
    this.laufend++;
    if (this.laufend > this.hoechstens) this.hoechstens = this.laufend;
    if (h && z) {
      if (h.angemeldet) z.mit++;
      else {
        z.ohne++;
        this.ohneAnmeldung++;
      }
      this.jeBereich.set(h.bereich, z);
    }
    let frei = false;
    return () => {
      if (frei) return;
      frei = true;
      this.fertig();
      if (!h || !z) return;
      if (h.angemeldet) z.mit--;
      else {
        z.ohne--;
        this.ohneAnmeldung--;
      }
      if (!z.mit && !z.ohne) this.jeBereich.delete(h.bereich);
    };
  }

  /**
   * Höchstens eine Zeile je Minute im Protokoll – als Hinweis, nicht als Warnung oder Fehler (#920): Abweisen ist
   * gewollt (503 mit Retry-After). Die erste Abweisung nach einer ruhigen Minute steht sofort da; was danach in der
   * Minute dazukommt, fasst eine Zeile am Ende der Minute zusammen (nichts geht verloren, es hinkt nur nach).
   */
  private zeitgeber: ReturnType<typeof setTimeout> | null = null;
  private melde() {
    const jetzt = this.uhr();
    if (!this.zeitgeber && jetzt - this.gemeldet >= MELDUNG_MS) {
      this.schreibe(1, true);
      this.gemeldet = jetzt;
      return;
    }
    this.seitMeldung++;
    if (!this.zeitgeber) {
      // Ohne den Kontext der gerade abgewiesenen Anfrage (die Zeile gehört zu keiner Anfrage).
      this.zeitgeber = kontext.exit(() => setTimeout(() => this.leeren(), Math.max(0, this.gemeldet + MELDUNG_MS - jetzt)));
      this.zeitgeber.unref?.();
    }
  }

  /** Offene Zusammenfassung jetzt schreiben (Ende der Minute, Herunterfahren, Tests). */
  leeren() {
    if (this.zeitgeber) {
      clearTimeout(this.zeitgeber);
      this.zeitgeber = null;
    }
    if (!this.seitMeldung) return;
    this.schreibe(this.seitMeldung, false);
    this.seitMeldung = 0;
    this.gemeldet = this.uhr();
  }

  private schreibe(n: number, erste: boolean) {
    const bereiche = Object.fromEntries([...this.bereicheGemeldet].sort((a, b) => b[1] - a[1]).slice(0, 10));
    const jeBereich = this.bereicheGemeldet.size > 0;
    this.bereicheGemeldet.clear();
    log.info(
      erste
        ? jeBereich
          ? `Überlast: ein IP-Bereich hat seinen Anteil der ${this.max} Plätze ausgeschöpft – weitere Anfragen von dort werden mit 503 abgewiesen (gewollt, mit Retry-After)`
          : `Überlast: ${this.max} Anfragen gleichzeitig – weitere werden mit 503 abgewiesen (gewollt, mit Retry-After)`
        : `Überlast: in der letzten Minute weitere ${n} Anfragen mit 503 abgewiesen (Grenze ${this.max} gleichzeitig)`,
      { abgewiesen: this.abgewiesen, seitLetzterMeldung: n, ...(jeBereich ? { bereiche } : {}) },
    );
  }

  stand() {
    return {
      max: this.max,
      quelle: this.quelle,
      laufend: this.laufend,
      ohneAnmeldung: this.ohneAnmeldung,
      hoechstens: this.hoechstens,
      abgewiesen: this.abgewiesen,
      abgewiesenJeBereich: this.abgewiesenJeBereich,
      zuletztAbgewiesen: this.zuletztAbgewiesen === null ? null : new Date(this.zuletztAbgewiesen).toISOString(),
    };
  }

  /** Unbekannte Angaben beim Eingang prüfen (#1870); ist kein Platz frei, kurz darauf warten (#2321). */
  private pruefeEingang(bereich: string, angaben: { sitzung?: string; authorization?: string }): Promise<boolean> {
    const k = JSON.stringify([bereich, angaben.sitzung, angaben.authorization]);
    let p = this.pruefungen.get(k);
    if (!p) {
      p = this.pruefe(bereich, angaben).finally(() => this.pruefungen.delete(k));
      this.pruefungen.set(k, p);
    }
    return p;
  }

  private async pruefe(bereich: string, angaben: { sitzung?: string; authorization?: string }): Promise<boolean> {
    if (!this.pruefer) return false;
    const bis = performance.now() + PRUEF_WARTEN_MS;
    while (this.pruefend >= pruefPlaetze(this.max) || this.pruefendeBereiche.has(bereich)) {
      const rest = bis - performance.now();
      if (rest <= 0 || this.pruefWartende.size >= PRUEF_WARTENDE_MAX) return false;
      await new Promise<void>((weiter) => {
        const wach = () => {
          clearTimeout(uhr);
          this.pruefWartende.delete(wach);
          weiter();
        };
        const uhr = setTimeout(wach, rest);
        this.pruefWartende.add(wach);
      });
    }
    this.pruefend++;
    this.pruefendeBereiche.add(bereich);
    try {
      return !!(await this.pruefer(angaben).catch(leise('Überlastschutz: Prüfung beim Eingang')));
    } finally {
      this.pruefend--;
      this.pruefendeBereiche.delete(bereich);
      for (const wach of [...this.pruefWartende]) wach();
    }
  }

  /** Als erster Hook in Fastify einhängen. */
  haengeEin(app: FastifyInstance) {
    /** Angenommene Anfragen: beim Eingang als angemeldet gezählt? */
    const angenommen = new WeakMap<object, boolean>();
    // #2321: erst wenn die Anfrage ganz da ist (preHandler) – ein langsam gesendeter Rumpf hält keinen Arbeitsplatz.
    app.addHook('preHandler', (req, reply, weiter) => {
      const angemeldet = angenommen.get(req);
      if (!this.arbeit || angemeldet === undefined || reply.raw.destroyed) return weiter();
      // Weiter geht es, wenn eine andere Anfrage fertig ist – `bind` behält dabei den eigenen Kontext.
      const los = AsyncResource.bind((frei: () => void) => {
        reply.raw.once('close', frei);
        weiter();
      });
      const abbrechen = this.arbeit.warte(angemeldet || mitAnmeldung(req.headers), los);
      reply.raw.once('close', abbrechen);
    });
    app.addHook('onRequest', async (req, reply) => {
      if (!zaehlt(req.url)) return;
      const angaben = anmeldungsangaben(req.headers);
      let angemeldet = mitAnmeldung(req.headers);
      // req.ip folgt der Einstellung ABLAGO_TRUST_PROXY – wie bei der Anmeldesperre.
      const bereich = ueberlastBereich(req.ip);
      // #1870: Unbekannte Angaben (Neustart, anderer Prozess, lange nicht da) gleich prüfen – über wenige eigene Plätze,
      // damit gefälschte Angaben die Datenbank nicht beliebig oft fragen lassen. Sind sie belegt: wie ohne Anmeldung.
      // #1873: je IP-Bereich höchstens ein Platz, damit die übrigen für andere Bereiche frei bleiben.
      if (!angemeldet && (angaben.sitzung || angaben.authorization)) angemeldet = await this.pruefeEingang(bereich, angaben);
      const frei = this.eintreten({ bereich, angemeldet, privat: istPrivat(req.ip) });
      if (!frei) {
        abgewiesene.add(req);
        return reply
          .code(503)
          .header('retry-after', String(WIEDER_IN_S))
          .header('cache-control', 'no-store')
          .send({ fehler: t('systemzustand.ueberlast.meldung') });
      }
      angenommen.set(req, angemeldet);
      // #1870: Was beim Eingang nicht als angemeldet gilt, darf seinen Rumpf nicht unbegrenzt langsam senden (außer
      // WebDAV) – es sei denn, die Route hat die Angaben inzwischen geprüft.
      const zeitgrenze =
        angemeldet || istWebdav(req.url)
          ? null
          : setTimeout(() => {
              // Ist die Anfrage ganz empfangen (etwa ein langer Download für Externe), bleibt sie: Es geht nur um langsam
              // gesendete Rümpfe.
              if (!reply.raw.writableEnded && !req.raw.complete && !mitAnmeldung(req.headers)) req.raw.destroy();
            }, this.ohneAnmeldungMaxMs);
      zeitgrenze?.unref?.();
      reply.raw.once('close', () => {
        if (zeitgrenze) clearTimeout(zeitgrenze);
        frei();
      });
    });
  }
}
