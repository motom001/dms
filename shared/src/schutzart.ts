/**
 * Schutzart der Anmeldung (#1945, #1963, #1964): wie streng Ablago beim Anmelden und vor dem Verwaltungsmodus fragt.
 *
 * - `voll`: E-Mail-Adresse und Passwort; der Verwaltungsmodus verlangt eine erneute Anmeldung (wie bisher). Vorgabe für
 *   alle Installationen, die vor der Schutzart eingerichtet wurden.
 * - `passwort`: nur ein Passwort, kein Benutzername. Bei einem Konto nur das Passwortfeld, bei mehreren Kacheln mit Name.
 *   Kennworthinweis nach einem Fehlversuch. Der Verwaltungsmodus beginnt ohne erneute Anmeldung.
 * - `ohne`: Passwort bewusst abgeschaltet – nur, solange es genau ein Konto gibt. Jeder im Netzwerk kommt hinein.
 *
 * Rückfragen vor großen Schritten (Löschen) und die Anmeldesperre bleiben in jeder Schutzart.
 */
const SCHUTZARTEN = ['voll', 'passwort', 'ohne'] as const;
export type Schutzart = (typeof SCHUTZARTEN)[number];

/**
 * Reihenfolge der Wahl in Einrichtung und Werkbank (#2253): die sichere zuerst (und in der Einrichtung vorgewählt), „Nur
 * mit Passwort“ daneben. Ohne Passwort steht nie zur Wahl (#1964).
 */
export const SCHUTZART_WAHL = ['voll', 'passwort'] as const;

export const istSchutzart = (v: unknown): v is Schutzart => typeof v === 'string' && (SCHUTZARTEN as readonly string[]).includes(v);

/** Leichte Schutzart: kein Benutzername beim Anmelden, keine erneute Anmeldung vor dem Verwaltungsmodus. */
export const istLeicht = (s: Schutzart) => s !== 'voll';

/** Höchstlänge des Kennworthinweises (#1963). */
export const HINWEIS_MAX = 120;

/**
 * Verrät der Hinweis das Passwort? Abgelehnt wird ein Hinweis, der das Passwort enthält – ohne Rücksicht auf Groß- und
 * Kleinschreibung, Leer- und Satzzeichen (#1963). Ein Passwort nur aus Zeichen ohne Buchstaben und Ziffern vergleicht
 * Ablago so, wie es ist.
 */
export function hinweisVerraetPasswort(hinweis: string, passwort: string): boolean {
  const klein = (s: string) => s.toLocaleLowerCase('de');
  const glatt = (s: string) => klein(s).replace(/[^\p{L}\p{N}]/gu, '');
  if (!glatt(passwort)) return !!passwort && klein(hinweis).includes(klein(passwort));
  const h = glatt(hinweis);
  const p = glatt(passwort);
  return !!p && h.includes(p);
}

/** „Nur ein Passwort“ (#1963) mit Kennworthinweis aus „Dein Konto“ im Einrichtungsplan; sonst nichts (volle Anmeldung). */
export function schutzartAus(ko: Record<string, unknown>): { schutzart?: 'passwort'; hinweis?: string } {
  if (ko.schutzart !== 'passwort') return {};
  const hinweis = typeof ko.hinweis === 'string' ? ko.hinweis.replace(/\s+/g, ' ').trim().slice(0, HINWEIS_MAX) : '';
  return { schutzart: 'passwort', ...(hinweis ? { hinweis } : {}) };
}

/**
 * Konten ohne E-Mail-Adresse (#1963): Die Datenbank verlangt eine Adresse je Konto, darum bekommt ein Konto ohne eine
 * eine nie zustellbare (`.invalid`, RFC 2606) – wie Notfall-, Dienst- und Systemkonten. Die Oberfläche zeigt sie nie.
 */
export const OHNE_EMAIL_ENDUNG = '@konto.invalid';
export const hatEchteEmail = (email: string | null | undefined): email is string => !!email && !email.endsWith('.invalid');
/** E-Mail-Adresse zum Anzeigen: leer bei einem Konto ohne (#1963). */
export const emailAnzeige = (email: string | null | undefined) => (hatEchteEmail(email) ? email : '');
