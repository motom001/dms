/**
 * Abmelden nach Ruhezeit (#2604): ein Wert für das ganze Ablago, für alle Geräte und Netze gleich. Er zählt in Tagen ab
 * der letzten Nutzung.
 */
export const RUHEZEIT_VORGABE = 30;
/** Zugleich das Höchstalter einer Anmeldung: Browser behalten Cookies nicht viel länger als ein Jahr (400 Tage). */
export const RUHEZEIT_MAX = 365;

export const istRuhezeit = (w: unknown): w is number => Number.isInteger(w) && (w as number) >= 1 && (w as number) <= RUHEZEIT_MAX;
