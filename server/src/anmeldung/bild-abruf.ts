/**
 * Profilbild vom Anbieter holen (#431). Die Adresse steht im Token und kommt bei manchen Anbietern von der Person selbst –
 * deshalb nur https, nur öffentliche Adressen (geprüft beim Verbinden, `@basis-app/packages/addresses`), auch nach jeder
 * Weiterleitung. Im eigenen Netz nur der Rechner des Anbieters selbst. Höchstens BILD_MAX Bytes, 10 Sekunden für alles.
 */
import https from 'node:https';
import { isIP } from 'node:net';
import { BILD_MAX } from '../../../shared/src/profilbild';
import { addressAllowed, checkingLookup, dnsAll, type Resolve } from '@basis-app/packages/addresses';
import { blockedMessage, readableError } from '../grundlagen/address-blocked';

const WEITERLEITUNGEN_MAX = 3;
const ZEITLIMIT_MS = 10_000;

export interface BildAuftrag {
  url: string;
  koepfe: Record<string, string>;
  /** Rechnername des Anbieters: Er darf auch im eigenen Netz stehen. */
  anbieter: string;
}
interface Antwort {
  status: number;
  weiter?: string;
  inhalt: Buffer;
}

/** Eine Anfrage ohne Weiterleitung; bricht ab, sobald mehr als BILD_MAX Bytes kommen. */
function hole(u: URL, a: BildAuftrag, signal: AbortSignal, aufloesen: Resolve): Promise<Antwort> {
  const host = u.hostname.replace(/^\[|\]$/g, '');
  const heimnetz = u.hostname === a.anbieter;
  // IP-Adresse direkt in der Adresse: Node ruft dann kein lookup – also hier prüfen.
  if (isIP(host) && !addressAllowed(host, heimnetz)) return Promise.reject(new Error(blockedMessage(host)));
  return new Promise((fertig, fehler) => {
    const req = https.request(
      u,
      { agent: false, signal, headers: a.koepfe, lookup: checkingLookup(heimnetz, aufloesen) as never },
      (res) => {
        const teile: Buffer[] = [];
        let gelesen = 0;
        res.on('data', (t: Buffer) => {
          gelesen += t.length;
          if (gelesen > BILD_MAX) req.destroy(new Error('zu groß'));
          else teile.push(t);
        });
        res.on('error', fehler);
        res.on('end', () => fertig({ status: res.statusCode ?? 0, weiter: res.headers.location, inhalt: Buffer.concat(teile) }));
      },
    );
    req.on('error', (e) => fehler(readableError(e)));
    req.end();
  });
}

/** Das Bild; null = der Anbieter hat keines (404). Wirft bei gesperrten Adressen und allen anderen Fehlern. */
export async function holeBild(a: BildAuftrag, aufloesen: Resolve = dnsAll): Promise<Buffer | null> {
  const signal = AbortSignal.timeout(ZEITLIMIT_MS);
  let u = new URL(a.url);
  let koepfe = a.koepfe;
  for (let i = 0; i <= WEITERLEITUNGEN_MAX; i++) {
    if (u.protocol !== 'https:' || u.username || u.password) throw new Error('nur https, ohne Zugangsdaten');
    const r = await hole(u, { ...a, koepfe }, signal, aufloesen);
    if (r.status === 404) return null;
    if (r.status >= 200 && r.status < 300) return r.inhalt;
    if (r.status < 300 || r.status >= 400 || !r.weiter) throw new Error(`HTTP ${r.status}`);
    const ziel = new URL(r.weiter, u);
    // Das Zugriffstoken nie an einen anderen Rechner weitergeben.
    if (ziel.host !== u.host) koepfe = Object.fromEntries(Object.entries(koepfe).filter(([k]) => k.toLowerCase() !== 'authorization'));
    u = ziel;
  }
  throw new Error('zu viele Weiterleitungen');
}
