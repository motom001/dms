import { Resolver } from 'node:dns/promises';
import { registrableDomain } from '@basis-app/packages/public-suffix';
import {
  anbieterFuerAdresse,
  anbieterFuerMx,
  anbieterFuerServer,
  domainVon,
  type MailAnbieter,
  type MailAnbieterId,
  type MailVerbindung,
} from '../../../shared/src/mailanbieter';
import { Fachfehler } from '../grundlagen/fehler';
import { protokoll } from '../protokoll/protokoll';
import { t } from '../sprache/sprache';
import { MAILSUCHE_ANTWORT_MAX as MAX_ANTWORT } from '../grundlagen/grenzen';
import { holeOeffentlich, nimmtAnmeldung, probeServer } from './mailsuche-netz';

/**
 * Server und Port für den E-Mail-Versand aus der eigenen Adresse finden (#813, #2500) – in dieser Reihenfolge:
 *
 * 1. Eingebaute Liste gängiger Anbieter (shared/src/mailanbieter.ts): kein Netzaufruf.
 *
 * Alles Weitere fragt im Netz und läuft nur mit ausdrücklichem Ja (`nachfragen`); ohne antwortet die Suche mit
 * `frage: true` und fragt niemanden, auch kein DNS.
 *
 * 2. DNS der eigenen Domain: SRV `_submissions._tcp` und `_submission._tcp` (RFC 8314, RFC 6186) und MX (eigene
 *    Domain bei IONOS, Strato, Microsoft 365, Google). Die Anfrage geht an den DNS-Server des Geräts.
 * 3. Die Autoconfig-Datei der eigenen Domain: `https://autoconfig.<domain>/mail/config-v1.1.xml` und
 *    `https://<domain>/.well-known/autoconfig/mail/config-v1.1.xml`.
 * 4. Die Autoconfig-Datei des Hosters, dem der MX-Server gehört: `https://autoconfig.<domain des MX>/…`. So steht es im
 *    Autoconfig-Entwurf der IETF („MX lookup“); nötig, wenn der Hoster für die Kundendomain kein Zertifikat hat.
 * 5. Der MX-Server selbst: Nimmt er Anmeldungen auf 465 oder 587 an, verschlüsselt und mit gültigem Zertifikat auf
 *    seinen Namen, ist er der Vorschlag. Dabei geht nichts außer dem Verbindungsaufbau hinaus.
 * 6. Die Thunderbird-Datenbank (autoconfig.thunderbird.net) nur auf ausdrücklichen Wunsch (eigener Knopf).
 *
 * Hinaus geht nur die Domain. Den Parameter `emailaddress`, den manche Hoster erwarten, füllt Ablago mit dem festen
 * Namen `mail@<domain>`. Adresse und Passwort verlassen das Gerät dabei nie. Jede Abfrage hat ein Zeitlimit. `gefragt`
 * nennt, wen Ablago gefragt hat; `bei` nennt den fremden Betreiber, damit die Oberfläche ihn bestätigen lässt.
 */

export type Fundquelle = 'liste' | 'dns' | 'mx' | 'autoconfig' | 'hoster' | 'mxserver' | 'thunderbird';

export interface MailFund {
  host: string;
  port: number;
  verbindung: MailVerbindung;
  quelle: Fundquelle;
  /** Bekannter Anbieter (für Hinweise und OAuth). */
  anbieter: MailAnbieterId | null;
  /** Benutzername laut Autoconfig: die ganze Adresse (Standard) oder nur der Teil vor dem @. */
  benutzer: 'adresse' | 'lokalteil';
  /** Domain des Betreibers, wenn der Server weder zur eigenen Domain noch zu einem bekannten Anbieter gehört. */
  bei: string | null;
}

export interface MailSuche {
  fund: MailFund | null;
  domain: string;
  gefragt: string[];
  /** Nicht in der eingebauten Liste und noch ohne Ja: Erst fragen, dann mit `nachfragen` noch einmal suchen. */
  frage?: true;
}

export interface SucheOptionen {
  /** Die Person hat zugestimmt, dass Ablago im Netz nachfragt. */
  nachfragen?: boolean;
  /** Nur die Thunderbird-Datenbank fragen (eigener Knopf, schließt das Ja ein). */
  thunderbird?: boolean;
}

export interface SucheDeps {
  srv(name: string): Promise<Array<{ name: string; port: number; priority: number; weight: number }>>;
  mx(domain: string): Promise<Array<{ exchange: string; priority: number }>>;
  /** fetch-ähnlich; Tests stellen ihn nach. */
  abruf(
    url: string,
    init: { signal: AbortSignal; redirect: 'error' | 'follow'; headers: Record<string, string> },
  ): Promise<{ ok: boolean; status: number; text(): Promise<string> }>;
  /** GET an einen fremden Hoster: nur öffentliche Adressen, keine Weiterleitung; null = nichts gefunden. */
  abrufHoster(url: string, signal: AbortSignal): Promise<string | null>;
  /** Nimmt der Server verschlüsselt, mit gültigem Zertifikat und öffentlicher Adresse Anmeldungen an? */
  nimmtAnmeldung(host: string, port: number, verbindung: 'ssl' | 'starttls', ms: number): Promise<boolean>;
  /** Dieselbe Probe an einem gefundenen Server; scheitert sie, wirft sie die Ursache. */
  probeServer(host: string, port: number, verbindung: 'ssl' | 'starttls', ms: number): Promise<boolean>;
  /** Zeitlimit je Abfrage in Millisekunden. */
  zeitMs?: number;
}

export const SUCHE_ZEIT_MS = 4000;
const log = protokoll.modul('mail');

export function standardSuche(): SucheDeps {
  const r = new Resolver({ timeout: SUCHE_ZEIT_MS, tries: 1 });
  return {
    srv: (n) => r.resolveSrv(n),
    mx: (d) => r.resolveMx(d),
    abruf: (url, init) => fetch(url, init),
    abrufHoster: holeOeffentlich,
    nimmtAnmeldung,
    probeServer,
  };
}

const gueltigerHost = (h: string) => /^[a-z0-9.-]+$/i.test(h) && h.includes('.') && h.length <= 253;

/** Mit Zeitlimit; Fehler und Zeitüberschreitung gelten als „nichts gefunden“. */
async function mitZeit<T>(p: Promise<T>, ms: number): Promise<T | null> {
  let t: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      p,
      new Promise<null>((r) => {
        t = setTimeout(() => r(null), ms);
      }),
    ]);
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

/** Fester Name statt der echten Adresse für den Parameter `emailaddress`. */
const PLATZHALTER = 'mail';
/** Benutzername ist nur der Teil vor dem @: als Platzhalter der Datei oder schon mit unserem festen Namen gefüllt. */
const NUR_LOKALTEIL = new RegExp(`^(%EMAILLOCALPART%|${PLATZHALTER})$`, 'i');

/** Ausgehender Server aus einer Autoconfig-Datei (config-v1.1.xml); bevorzugt SSL/TLS, dann STARTTLS. */
export function ausAutoconfig(xml: string): Omit<MailFund, 'quelle' | 'anbieter' | 'bei'> | null {
  const bloecke = [...xml.matchAll(/<outgoingServer\b[^>]*type\s*=\s*["']smtp["'][^>]*>([\s\S]*?)<\/outgoingServer>/gi)].map((m) => m[1]);
  const feld = (b: string, n: string) => new RegExp(`<${n}>\\s*([^<]*?)\\s*</${n}>`, 'i').exec(b)?.[1] ?? '';
  const kandidaten = bloecke
    .map((b) => {
      const art = feld(b, 'socketType').toUpperCase();
      const verbindung: MailVerbindung | null = art === 'SSL' ? 'ssl' : art === 'STARTTLS' ? 'starttls' : null;
      const host = feld(b, 'hostname').toLowerCase();
      const port = Number(feld(b, 'port'));
      const benutzer: MailFund['benutzer'] = NUR_LOKALTEIL.test(feld(b, 'username')) ? 'lokalteil' : 'adresse';
      return verbindung && gueltigerHost(host) && Number.isInteger(port) && port > 0 && port < 65536
        ? { host, port, verbindung, benutzer }
        : null;
    })
    .filter((k): k is NonNullable<typeof k> => !!k);
  return kandidaten.find((k) => k.verbindung === 'ssl') ?? kandidaten[0] ?? null;
}

async function liesDatei(d: SucheDeps, url: string, redirect: 'error' | 'follow', ms: number): Promise<string | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await d.abruf(url, { signal: ctrl.signal, redirect, headers: { accept: t('meldungen.mailsuche.application-xml-text-xml') } });
    if (!r.ok) return null;
    const text = await r.text();
    return text.length > MAX_ANTWORT ? null : text;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const ohnePunkt = (name: string) => name.toLowerCase().replace(/\.$/, '');

/** MX-Server der Domain, bevorzugter zuerst; „.“ (kein Empfang, RFC 7505) und ungültige Namen fallen weg. */
const mxNamen = (l: Awaited<ReturnType<SucheDeps['mx']>> | null) =>
  [...(l ?? [])]
    .sort((a, b) => a.priority - b.priority)
    .map((m) => ohnePunkt(m.exchange))
    .filter(gueltigerHost);

/** Domains, unter denen der Hoster eines MX-Servers seine Autoconfig-Datei hat; nie eine öffentliche Endung wie co.uk. */
function hosterDomains(mx: string): string[] {
  const kurz = registrableDomain(mx);
  if (!kurz) return [];
  const lang = mx.slice(mx.indexOf('.') + 1);
  return lang !== kurz && lang.endsWith(`.${kurz}`) ? [lang, kurz] : [kurz];
}

type Treffer = Omit<MailFund, 'anbieter' | 'bei'>;

/** SRV-Eintrag der Domain; SSL/TLS (RFC 8314) vor STARTTLS (RFC 6186). */
async function ausSrv(d: SucheDeps, domain: string, ms: number): Promise<Treffer | null> {
  const [ssl, starttls] = await Promise.all([
    mitZeit(d.srv(`_submissions._tcp.${domain}`), ms),
    mitZeit(d.srv(`_submission._tcp.${domain}`), ms),
  ]);
  const erster = (l: Awaited<ReturnType<SucheDeps['srv']>> | null) =>
    [...(l ?? [])]
      .sort((a, b) => a.priority - b.priority || b.weight - a.weight)
      .find((s) => s.name && s.name !== '.' && gueltigerHost(s.name) && s.port > 0);
  const s1 = erster(ssl);
  const s = s1 ?? erster(starttls);
  return s ? { host: ohnePunkt(s.name), port: s.port, verbindung: s1 ? 'ssl' : 'starttls', quelle: 'dns', benutzer: 'adresse' } : null;
}

/** Autoconfig-Datei unter der eigenen Domain – ohne Weiterleitung an andere Adressen. */
async function ausEigenerDatei(d: SucheDeps, domain: string, gefragt: string[], ms: number): Promise<Treffer | null> {
  const mit = `?emailaddress=${encodeURIComponent(`${PLATZHALTER}@${domain}`)}`;
  for (const url of [
    `https://autoconfig.${domain}/mail/config-v1.1.xml${mit}`,
    `https://${domain}/.well-known/autoconfig/mail/config-v1.1.xml${mit}`,
  ]) {
    gefragt.push(new URL(url).host);
    const xml = await liesDatei(d, url, 'error', ms);
    const a = xml ? ausAutoconfig(xml) : null;
    if (a) return { ...a, quelle: 'autoconfig' };
  }
  return null;
}

/** Autoconfig-Datei des Hosters, dem der MX-Server gehört. */
async function ausHosterDatei(d: SucheDeps, domain: string, mx: string, gefragt: string[], ms: number): Promise<Treffer | null> {
  for (const h of hosterDomains(mx)) {
    if (h === domain) continue; // schon gefragt
    const host = `autoconfig.${h}`;
    gefragt.push(host);
    const url = `https://${host}/mail/config-v1.1.xml?emailaddress=${encodeURIComponent(`${PLATZHALTER}@${domain}`)}`;
    const xml = await mitZeit(d.abrufHoster(url, AbortSignal.timeout(ms)), ms);
    const a = xml ? ausAutoconfig(xml) : null;
    if (a) return { ...a, quelle: 'hoster' };
  }
  return null;
}

/** Der MX-Server selbst, wenn er Anmeldungen zum Versenden annimmt. */
async function ausMxServer(d: SucheDeps, mx: string, gefragt: string[], ms: number): Promise<Treffer | null> {
  gefragt.push(mx);
  const [ssl, starttls] = await Promise.all([
    mitZeit(d.nimmtAnmeldung(mx, 465, 'ssl', ms), ms),
    mitZeit(d.nimmtAnmeldung(mx, 587, 'starttls', ms), ms),
  ]);
  if (ssl) return { host: mx, port: 465, verbindung: 'ssl', quelle: 'mxserver', benutzer: 'adresse' };
  return starttls ? { host: mx, port: 587, verbindung: 'starttls', quelle: 'mxserver', benutzer: 'adresse' } : null;
}

/** Thunderbird-Datenbank: zur eigenen Domain, sonst zur Domain des Hosters (aus dem MX-Eintrag). */
async function ausThunderbird(d: SucheDeps, domain: string, gefragt: string[], ms: number): Promise<Treffer | null> {
  gefragt.push('autoconfig.thunderbird.net');
  const frage = async (x: string): Promise<Treffer | null> => {
    const xml = await liesDatei(d, `https://autoconfig.thunderbird.net/v1.1/${encodeURIComponent(x)}`, 'follow', ms);
    const a = xml ? ausAutoconfig(xml) : null;
    return a && { ...a, quelle: 'thunderbird' };
  };
  const eigene = await frage(domain);
  if (eigene) return eigene;
  gefragt.push(t('meldungen.mailsuche.dns', { domain }));
  const [mx] = mxNamen(await mitZeit(d.mx(domain), ms));
  for (const h of mx ? hosterDomains(mx) : []) {
    const a = h === domain ? null : await frage(h);
    if (a) return a;
  }
  return null;
}

/** Server zur Adresse suchen. Ohne `nachfragen` (oder `thunderbird`) nur in der eingebauten Liste, ohne Netz. */
export async function sucheMailserver(email: unknown, o: SucheOptionen, d: SucheDeps): Promise<MailSuche> {
  const adresse = typeof email === 'string' ? email.trim() : '';
  const domain = domainVon(adresse);
  if (!domain) throw new Fachfehler(422, t('meldungen.mailsuche.bitte-eine-gueltige-e'));
  const ms = d.zeitMs ?? SUCHE_ZEIT_MS;
  const gefragt: string[] = [];
  const ergebnis = (x: Treffer | null, bekannt?: MailAnbieterId): MailSuche => {
    if (!x) {
      log.info('Kein Mailserver zur Domain gefunden', { domain });
      return { fund: null, domain, gefragt };
    }
    const anbieter = bekannt ?? anbieterFuerServer(x.host)?.id ?? null;
    const betreiber = registrableDomain(x.host);
    const bei = anbieter || !betreiber || betreiber === registrableDomain(domain) ? null : betreiber;
    if (x.quelle !== 'liste') log.info('Mailserver gefunden', { domain, server: x.host, quelle: x.quelle });
    return { fund: { ...x, anbieter, bei }, domain, gefragt };
  };
  const vom = (a: MailAnbieter, quelle: 'liste' | 'mx') =>
    ergebnis({ host: a.host, port: a.port, verbindung: a.verbindung, quelle, benutzer: 'adresse' }, a.id);

  const bekannt = anbieterFuerAdresse(adresse);
  if (bekannt) return vom(bekannt, 'liste');
  if (o.thunderbird) return ergebnis(await ausThunderbird(d, domain, gefragt, ms));
  if (!o.nachfragen) return { fund: null, domain, gefragt, frage: true };

  gefragt.push(t('meldungen.mailsuche.dns', { domain }));
  const [srv, mxRoh] = await Promise.all([ausSrv(d, domain, ms), mitZeit(d.mx(domain), ms)]);
  if (srv) return ergebnis(srv);
  const mx = mxNamen(mxRoh);
  const mxAnbieter = mx.map(anbieterFuerMx).find(Boolean);
  if (mxAnbieter) return vom(mxAnbieter, 'mx');
  return ergebnis(
    (await ausEigenerDatei(d, domain, gefragt, ms)) ??
      (mx[0] ? ((await ausHosterDatei(d, domain, mx[0], gefragt, ms)) ?? (await ausMxServer(d, mx[0], gefragt, ms))) : null),
  );
}
