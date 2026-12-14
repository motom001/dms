/**
 * Kanal zwischen Starter (starter.ts) und Taskleisten-Programm (#1960): je Zeile ein JSON-Objekt auf der Standardausgabe
 * des Starters, Befehle als einzelne Wörter auf seiner Standardeingabe. Das Taskleisten-Programm liest nur `art` und die
 * Felder dazu; Unbekanntes übergeht es.
 */
export type Nachricht =
  | { art: 'schritt'; schritt: string }
  | { art: 'bereit'; adresse: string; stufe: number; daten: string; fassung?: string }
  | { art: 'oeffnen'; adresse: string }
  | { art: 'meldung'; titel: string; text: string }
  | { art: 'fehler'; text: string; code?: string }
  | { art: 'beendet' }
  // Eine neue Fassung ist installiert und gilt ab dem nächsten Start (#1961).
  | { art: 'update-bereit'; version: string }
  // Nur fürs Protokoll des Taskleisten-Programms (starter.log), ohne Meldung.
  | { art: 'protokoll'; text: string };

export type Befehl = 'oeffnen' | 'sichern' | 'beenden';

/** Ist das Taskleisten-Programm weg (Rohr zu), schreibt der Starter nichts mehr dorthin – er beendet sich ja gerade. */
let offen = true;
export function kanalZu(): void {
  offen = false;
}

export function sende(n: Nachricht, schreibe: (z: string) => void = (z) => process.stdout.write(z)): void {
  if (!offen) return;
  try {
    schreibe(`${JSON.stringify(n)}\n`);
  } catch {
    offen = false;
  }
}
