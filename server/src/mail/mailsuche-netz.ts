/**
 * Netzzugriffe der Server-Suche (#2500) an Rechner, die nicht zur eigenen Domain gehören: Wohin sie gehen, bestimmt der
 * MX-Eintrag der Domain, also nicht Ablago. Deshalb nur öffentliche Adressen (geprüft beim Verbinden,
 * `@basis-app/packages/addresses`), nur mit gültigem Zertifikat und ohne Weiterleitung.
 */
import https from 'node:https';
import type { LookupAddress } from 'node:dns';
import nodemailer from 'nodemailer';
import { checkingLookup, type Resolve } from '@basis-app/packages/addresses';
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

/**
 * Baut eine verschlüsselte SMTP-Verbindung auf und legt gleich wieder auf. `forceAuth` ohne Zugangsdaten: nodemailer
 * meldet ENOAUTH genau dann, wenn der Server nach der Verschlüsselung eine Anmeldung anbietet. Einen reinen
 * Empfangsserver erkennt Ablago so und schlägt ihn nicht vor. Der Name in der Begrüßung verrät das Gerät nicht.
 */
export async function nimmtAnmeldung(
  host: string,
  port: number,
  verbindung: 'ssl' | 'starttls',
  ms: number,
  aufloesen?: Resolve,
): Promise<boolean> {
  try {
    const [ziel] = await adressen(host, aufloesen);
    if (!ziel) return false;
    await nodemailer
      .createTransport({
        host: ziel.address,
        port,
        secure: verbindung === 'ssl',
        requireTLS: verbindung === 'starttls',
        tls: { servername: host },
        name: '[127.0.0.1]',
        forceAuth: true,
        connectionTimeout: ms,
        greetingTimeout: ms,
        socketTimeout: ms,
      } as Parameters<typeof nodemailer.createTransport>[0])
      .verify();
    return false;
  } catch (e) {
    return (e as { code?: string }).code === 'ENOAUTH';
  }
}
