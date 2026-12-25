/**
 * Daten über HTTP holen (Kataloge, Pakete) mit Grenzen für Größe und Weiterleitungen. Den Abruf macht
 * `@basis-app/packages` (#2498); hier stehen Ablagos Grenze und Meldungen.
 */
import { fetchBytes, FetchError } from '@basis-app/packages/download';
import { inMB } from '../../../../shared/src/pakete';
import { Fachfehler } from '../../grundlagen/fehler';
import { t } from '../../sprache/sprache';
import { ARCHIV_MAX } from '../../grundlagen/grenzen';
import { basisText } from '../../sprache/basistexte';

function alsFachfehler({ key, values: w, status }: FetchError, url: string): Fachfehler {
  switch (key) {
    case 'fetch.httpsOnly':
      return new Fachfehler(422, t('meldungen.pakete.pakete-gibt-es-nur'));
    case 'fetch.tooManyRedirects':
      return new Fachfehler(502, t('pakete.herkunft.fehler.weiterleitungen', { url }));
    case 'fetch.redirectNotHttps':
      return new Fachfehler(502, t('pakete.herkunft.fehler.weiterleitung', { url, ziel: w.target }));
    case 'fetch.status':
      return new Fachfehler(502, `${url}: ${w.status} ${w.reason ?? ''}`.trim(), { status });
    case 'fetch.tooLarge':
      return new Fachfehler(422, t('pakete.groesse.zuGross', { groesse: inMB(Number(w.size)), max: inMB(Number(w.max)) }));
    default:
      return new Fachfehler(502, basisText(key, w));
  }
}

/**
 * Holt eine Adresse mit Zeitlimit (20 s bis zur Antwort, 5 Minuten insgesamt, #644) und Größengrenze; nur HTTPS (bzw.
 * HTTP für localhost). Weiterleitungen folgt es höchstens fünf und nur auf `https://`-Adressen (#594) – auch von
 * localhost aus.
 */
export async function holeDaten(url: string, max = ARCHIV_MAX): Promise<Buffer> {
  try {
    const d = await fetchBytes(url, { max, userAgent: 'dms-paketverwaltung (https://github.com/motom001/dms)' });
    return Buffer.from(d.buffer, d.byteOffset, d.byteLength);
  } catch (e) {
    // Netzfehler (DNS, Verbindung, TLS) bleiben, wie Node sie wirft
    if (e instanceof FetchError) throw e.key === 'fetch.failed' ? e.cause : alsFachfehler(e, url);
    throw e;
  }
}

export const TAG_MS = 86_400_000;

/** Datei neben einem Katalog, z. B. katalog.sig neben katalog.json. */
export const daneben = (url: string, datei: string) => new URL(datei, url).href;
