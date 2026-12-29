/**
 * Bestand der Anmeldung aus 0.357.0 (#2703): In `daten/anmeldung-0357` liegt eine Sicherung, die Ablago 0.357.0 selbst
 * geschrieben hat, mit einem Konto je Anmeldeart. Alles ist ausgedacht und nur für diesen Satz.
 */
import { createECDH, createHash, createPrivateKey, createPublicKey } from 'node:crypto';
import { Authenticator } from './hilfen-authenticator';

const aus = (text: string) => createHash('sha256').update(text).digest();

/** Schlüssel der Sicherung. */
export const SATZ_SCHLUESSEL = aus('Testanmeldung aus Ablago 0.357.0');

/** Das Gerät, mit dem Bea dort einen Passkey angelegt hat – immer dasselbe, damit es sich später wieder anmelden kann. */
export function festesGeraet(o: { zaehler?: number; nutzer?: string } = {}): Authenticator {
  const ec = createECDH('prime256v1');
  const d = aus('Gerät von Bea aus Ablago 0.357.0');
  ec.setPrivateKey(d);
  const punkt = ec.getPublicKey();
  const privateKey = createPrivateKey({
    format: 'jwk',
    key: {
      kty: 'EC',
      crv: 'P-256',
      d: d.toString('base64url'),
      x: punkt.subarray(1, 33).toString('base64url'),
      y: punkt.subarray(33).toString('base64url'),
    },
  });
  return Object.assign(new Authenticator(), {
    schluessel: { privateKey, publicKey: createPublicKey(privateKey) },
    kennung: aus('Kennung von Bea').subarray(0, 16),
    zaehler: o.zaehler ?? 0,
    nutzer: o.nutzer ?? '',
  });
}
