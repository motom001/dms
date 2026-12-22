import type { Systemuebersicht } from '../api/betrieb';

/** Zeilen der Einstellungen, die verraten, wo jemand Ablago und seine Mails betreibt (feste Schlüssel des Servers). */
const NUR_IN_DER_WERKBANK = ['Adresse', 'E-Mail'];

/** Übersicht zum Einfügen in ein öffentliches Issue (#2374): ohne die eigene Adresse und den Mailserver. */
export function ohneAdressen(u: Systemuebersicht): Systemuebersicht {
  const einstellungen = Object.fromEntries(Object.entries(u.einstellungen).filter(([k]) => !NUR_IN_DER_WERKBANK.includes(k)));
  return { ...u, einstellungen };
}
