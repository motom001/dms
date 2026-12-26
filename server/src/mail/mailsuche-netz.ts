/**
 * Netzzugriffe der Server-Suche (#2500) an Rechner, die nicht zur eigenen Domain gehören: Wohin sie gehen, bestimmt der
 * MX-Eintrag der Domain, also nicht Ablago. Deshalb nur öffentliche Adressen (geprüft beim Verbinden,
 * `@basis-app/packages/addresses`), nur mit gültigem Zertifikat und ohne Weiterleitung.
 */
import https from 'node:https';
import net from 'node:net';
import tls from 'node:tls';
import type { LookupAddress } from 'node:dns';
import nodemailer from 'nodemailer';
import { checkingLookup, type Resolve } from '@basis-app/packages/addresses';
import { IMAP_PORT } from '../../../shared/src/mailanbieter';
import { MAILSUCHE_ANTWORT_MAX } from '../grundlagen/grenzen';

/** Inhalt einer Datei per HTTPS; null bei allem außer 200, bei zu großer Antwort und bei jedem Fehler. */
export function holeOeffentlich(url: string, signal: AbortSignal, aufloesen?: Resolve): Promise<string | null> {
  return new Promise((fertig) => {
    const req = https.request(
      url,
      { agent: false, signal, headers: { accept: 'application/xml, text/xml' }, lookup: checkingLookup(false, aufloesen) as never },
      (res) => {
        const teile: Buffer[] = [];
        let gelesen = 0;
        res.on('data', (s: Buffer) => {
          gelesen += s.length;
          if (gelesen > MAILSUCHE_ANTWORT_MAX) req.destroy(new Error('zu groß'));
          else teile.push(s);
        });
        res.on('error', () => fertig(null));
        res.on('end', () => fertig(res.statusCode === 200 ? Buffer.concat(teile).toString('utf8') : null));
      },
    );
    req.on('error', () => fertig(null));
    req.end();
  });
}

const adressen = (host: string, aufloesen?: Resolve) =>
  new Promise<LookupAddress[]>((ok, fehler) =>
    checkingLookup(false, aufloesen)(host, { all: true }, (e, a) => (e ? fehler(e) : ok(a as LookupAddress[]))),
  );

/** Nimmt der Server Anmeldungen an? Der Name wird geprüft aufgelöst, verbunden wird mit genau dieser Adresse. */
export async function nimmtAnmeldung(
  host: string,
  port: number,
  verbindung: 'ssl' | 'starttls',
  ms: number,
  aufloesen?: Resolve,
): Promise<boolean> {
  return probeServer(host, port, verbindung, ms, aufloesen).catch(() => false);
}

/** Wie `nimmtAnmeldung`, aber eine gescheiterte Verbindung wirft ihre Ursache, eine Adresse im eigenen Netz `AddressBlocked`. */
export async function probeServer(
  host: string,
  port: number,
  verbindung: 'ssl' | 'starttls',
  ms: number,
  aufloesen?: Resolve,
): Promise<boolean> {
  const [ziel] = await adressen(host, aufloesen);
  return !!ziel && (await bietetAnmeldung(ziel.address, { host, port, verbindung, ms }));
}

/**
 * Baut eine verschlüsselte SMTP-Verbindung auf und legt gleich wieder auf. `forceAuth` ohne Zugangsdaten: nodemailer
 * meldet ENOAUTH genau dann, wenn der Server nach der Verschlüsselung eine Anmeldung anbietet. Einen reinen
 * Empfangsserver erkennt Ablago so und schlägt ihn nicht vor. Der Name in der Begrüßung verrät das Gerät nicht.
 */
export async function bietetAnmeldung(
  adresse: string,
  o: { host: string; port: number; verbindung: 'ssl' | 'starttls'; ms: number; ca?: string },
): Promise<boolean> {
  try {
    await nodemailer
      .createTransport({
        host: adresse,
        port: o.port,
        secure: o.verbindung === 'ssl',
        requireTLS: o.verbindung === 'starttls',
        tls: { servername: o.host, ca: o.ca },
        name: '[127.0.0.1]',
        forceAuth: true,
        connectionTimeout: o.ms,
        greetingTimeout: o.ms,
        socketTimeout: o.ms,
      } as Parameters<typeof nodemailer.createTransport>[0])
      .verify();
    return false;
  } catch (e) {
    if ((e as { code?: string }).code === 'ENOAUTH') return true;
    throw e;
  }
}

/** Meldet sich auf 993 ein IMAP-Server (#2495)? Auflösung und Verbindung wie bei `nimmtAnmeldung`. */
export async function bietetAbruf(host: string, ms: number, aufloesen?: Resolve): Promise<boolean> {
  return probeAbruf(host, IMAP_PORT, 'ssl', ms, aufloesen).catch(() => false);
}

/** Wie `bietetAbruf` an einem gefundenen Server (#2535), auch mit STARTTLS; scheitert die Verbindung, wirft sie die Ursache. */
export async function probeAbruf(
  host: string,
  port: number,
  verbindung: 'ssl' | 'starttls',
  ms: number,
  aufloesen?: Resolve,
): Promise<boolean> {
  const [ziel] = await adressen(host, aufloesen);
  return !!ziel && (await begruesstImap(ziel.address, { host, port, verbindung, ms }));
}

/**
 * Baut die Verbindung auf, wartet auf die Begrüßung („* OK …“), verschlüsselt bei STARTTLS und legt auf. Gesendet wird
 * höchstens der Befehl STARTTLS.
 */
export function begruesstImap(
  adresse: string,
  o: { host: string; port: number; verbindung?: 'ssl' | 'starttls'; ms: number; ca?: string },
): Promise<boolean> {
  return new Promise((fertig, scheitert) => {
    const starttls = o.verbindung === 'starttls';
    const ziel = { host: adresse, port: o.port };
    const sicher = { servername: o.host, ca: o.ca };
    const s = starttls ? net.connect(ziel) : tls.connect({ ...ziel, ...sicher });
    const raeumeAuf = () => {
      clearTimeout(uhr);
      s.destroy();
    };
    const ende = (ja: boolean) => {
      raeumeAuf();
      fertig(ja);
    };
    const fehler = (e: Error) => {
      raeumeAuf();
      scheitert(e);
    };
    const abbruch = (code: string) => fehler(Object.assign(new Error(`${code} ${o.host}:${o.port}`), { code }));
    // Auch ein Server, der tröpfchenweise antwortet, hält die Suche nicht auf.
    const uhr = setTimeout(() => abbruch('ETIMEDOUT'), o.ms);
    s.once('close', () => abbruch('ECONNRESET'));
    s.on('error', fehler);
    s.once('data', (x: Buffer) => {
      if (!x.toString('latin1').startsWith('* OK')) return ende(false);
      if (!starttls) return ende(true);
      s.once('data', (y: Buffer) => {
        if (!/^a1 OK/im.test(y.toString('latin1'))) return ende(false);
        tls.connect({ socket: s, ...sicher }, () => ende(true)).on('error', fehler);
      });
      s.write('a1 STARTTLS\r\n');
    });
  });
}
