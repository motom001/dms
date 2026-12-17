/**
 * Meine Geräte (#1922): welche Geräte und Programme sich mit Ablago verbinden und was jedes darf – an genau einer
 * Stelle. Die Person wählt nie selbst eine Schlüsselstufe: Ablago kennt seine Clients und gibt jedem genau die Rechte,
 * die er braucht. Ein neuer Client bringt hier seinen Eintrag mit.
 */

/** Stufen eines Schlüssels, die ein Gerät bekommen kann (Teilmenge der Stufen in `apischluessel.ts`). */
type GeraeteRecht = 'einliefern';

export interface GeraeteArt {
  /** Kennung, die der Client beim Koppeln nennt. */
  kennung: string;
  /** Anzeigename, zugleich Name des Schlüssels. */
  name: string;
  /** Gruppe im Assistenten „Neues Gerät verbinden“. */
  gruppe: 'mailprogramm';
  /** Was der Schlüssel darf. */
  recht: GeraeteRecht;
  /** Verbindet sich per Code (#1921): Das Gerät zeigt einen Code, die Person bestätigt ihn in Ablago. */
  koppeln: true;
  /** Wo es den Client gibt. */
  download: string;
}

/** Thunderbird-Erweiterung „An Ablago“ (motom001/dms-clients#64): schickt Mails in „Neue Post“. */
export const THUNDERBIRD: GeraeteArt = {
  kennung: 'thunderbird',
  name: 'Thunderbird',
  gruppe: 'mailprogramm',
  recht: 'einliefern',
  koppeln: true,
  download: 'https://github.com/motom001/dms-clients/releases',
};

const GERAETE: readonly GeraeteArt[] = [THUNDERBIRD];

export const geraeteArt = (kennung: unknown): GeraeteArt | undefined =>
  typeof kennung === 'string' ? GERAETE.find((g) => g.kennung === kennung) : undefined;

/** Zeichen eines Kopplungscodes: ohne 0/O, 1/I/L und U/V, die man verwechselt. */
export const KOPPEL_ZEICHEN = 'ABCDEFGHJKMNPQRSTWXYZ23456789';
export const KOPPEL_LAENGE = 8;

/** Code, wie er dasteht: `K7PX-3MNA`. */
export const zeigeKoppelcode = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`;

/** Code, wie ihn jemand eingibt (klein, mit Strich oder Leerzeichen) → wie gespeichert; null, wenn er so nicht passt. */
export function koppelcodeAus(eingabe: unknown): string | null {
  if (typeof eingabe !== 'string') return null;
  const c = eingabe.toUpperCase().replace(/[\s-]/g, '');
  if (c.length !== KOPPEL_LAENGE) return null;
  for (const z of c) if (!KOPPEL_ZEICHEN.includes(z)) return null;
  return c;
}

/** Ungenutzt seit so vielen Tagen: Ablago schlägt vor, das Gerät zu trennen (#1922). */
export const LANGE_NICHT_TAGE = 90;

/** Grobe Herkunft der letzten Anfrage (#1922): aus dem Heimnetz oder von außen – keine Adresse. */
export type Herkunft = 'heimnetz' | 'aussen';
