/**
 * Signierte Paketkataloge (#594, motom001/dms-registry#74): Ed25519 über die exakten Bytes von `katalog.json`,
 * geprüft von `@basis-app/packages` (#2498) mit `crypto.verify` aus Node. Hier stehen Ablagos Namen und Meldungen dazu.
 *
 * Dateien neben `katalog.json`:
 *
 *     katalog.sig              {"format":1,"verfahren":"ed25519","schluessel":"<kennung>","signatur":"<base64>","erstellt":"<ISO>"}
 *     katalog.schluessel       öffentlicher Schlüssel (PEM) – nur bei eigenen Katalogen, nicht beim offiziellen
 *     katalog.schluessel.sig   wie katalog.sig, aber über die Bytes von katalog.schluessel, signiert mit dem
 *                              BISHERIGEN Schlüssel – geordneter Schlüsselwechsel
 *
 * Kennung und Fingerabdruck: SHA-256 über die 32 Bytes des öffentlichen Schlüssels, hexadezimal; die Kennung
 * sind die ersten 16 Zeichen, der Fingerabdruck alle 64 in Vierergruppen. Die Registry rechnet genauso
 * (werkzeuge/signieren.py).
 */
import { onlyTestKeys, readPublicKey, SignatureError, timeOf, verifySignature, type PublicKey } from '@basis-app/packages/signature';
import { PROJEKT_SCHLUESSEL, type Projektschluessel } from './projektschluessel';
import { basisText } from '../sprache/basistexte';
import { t } from '../sprache/sprache';
import { SIGNATUR_MAX } from '../grundlagen/grenzen';

export const SIGNATUR_DATEI = 'katalog.sig';
export const SCHLUESSEL_DATEI = 'katalog.schluessel';
export const WECHSEL_DATEI = 'katalog.schluessel.sig';
export { SIGNATUR_MAX };

export interface Schluessel {
  key: PublicKey['key'];
  kennung: string;
  fingerabdruck: string;
  pem: string;
}

/** Öffentlichen Ed25519-Schlüssel lesen (PEM, SPKI); wirft bei allem anderen mit verständlichem Grund. */
export function liesSchluessel(pem: string): Schluessel {
  try {
    const { key, id, fingerprint, pem: sauber } = readPublicKey(pem);
    return { key, kennung: id, fingerabdruck: fingerprint, pem: sauber };
  } catch (e) {
    if (e instanceof SignatureError) throw new Error(basisText(e.key, e.values), { cause: e });
    throw e;
  }
}

/** Beide Schlüssel des DMS-Projekts (aktiv und Reserve); Tests geben eigene mit. */
export function projektSchluessel(liste: readonly Projektschluessel[] = PROJEKT_SCHLUESSEL): Schluessel[] {
  return liste.map((s) => liesSchluessel(s.pem));
}
/** Sind die Schlüssel noch Testschlüssel? */
export const nurTestschluessel = (liste: readonly Projektschluessel[] = PROJEKT_SCHLUESSEL) =>
  onlyTestKeys(liste.map(({ pem, test }) => ({ role: 'signing', pem, test })));

export type Pruefergebnis = { ok: true; schluessel: Schluessel } | { ok: false; grund: string };

/** Prüft Daten gegen eine Signaturdatei und eine Liste erlaubter Schlüssel. */
export function pruefeSignatur(daten: Buffer, sigRoh: Buffer, erlaubt: Schluessel[]): Pruefergebnis {
  const schluessel = erlaubt.map((k) => ({ key: k.key, id: k.kennung, fingerprint: k.fingerabdruck, pem: k.pem }));
  const r = verifySignature(daten, sigRoh, schluessel);
  if (r.ok) return { ok: true, schluessel: erlaubt[schluessel.indexOf(r.key as (typeof schluessel)[number])] };
  if (r.reason === 'signature.unknownKey')
    return { ok: false, grund: t('meldungen.katalogsignatur.unbekannter-schluessel', { schluessel: r.values?.key ?? '' }) };
  if (r.reason === 'signature.mismatch') return { ok: false, grund: t('meldungen.katalogsignatur.signatur-passt-nicht-zum') };
  return { ok: false, grund: basisText(r.reason, r.values) };
}

/** Zeitpunkt aus `erstellt` (ISO); NaN, wenn keiner. */
export const zeitVon = timeOf;
