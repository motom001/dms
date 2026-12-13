/**
 * Kanal zwischen Starter (starter.ts) und Taskleisten-Programm (#1960): je Zeile ein JSON-Objekt auf der Standardausgabe
 * des Starters, Befehle als einzelne Wörter auf seiner Standardeingabe. Das Taskleisten-Programm liest nur `art` und die
 * Felder dazu; Unbekanntes übergeht es.
 */
export type Nachricht =
  | { art: 'schritt'; schritt: string }
  | { art: 'bereit'; adresse: string; stufe: number; daten: string }
  | { art: 'oeffnen'; adresse: string }
  | { art: 'meldung'; titel: string; text: string }
  | { art: 'fehler'; text: string; code?: string }
  | { art: 'beendet' };

export type Befehl = 'oeffnen' | 'sichern' | 'beenden';

export function sende(n: Nachricht, schreibe: (z: string) => void = (z) => process.stdout.write(z)): void {
  schreibe(`${JSON.stringify(n)}\n`);
}
