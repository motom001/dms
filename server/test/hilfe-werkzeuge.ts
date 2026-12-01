/**
 * Fehlende Dokumentwerkzeuge in Tests (#1779): Lokal fehlt oft `qpdf` oder `poppler-utils` – dann überspringt ein Test,
 * der sie braucht, mit Hinweis, statt beim ersten Lauf eines Neuen rot zu sein. In der CI (`CI` gesetzt) wird nie
 * übersprungen: Dort sind die Werkzeuge installiert, und ein fehlendes soll auffallen.
 *
 *   describe('…', { skip: fehlt('qpdf') }, () => { … });
 */
import { execFileSync } from 'node:child_process';

function vorhanden(befehl: string): boolean {
  try {
    execFileSync(befehl, ['--version'], { stdio: 'ignore' });
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code !== 'ENOENT';
  }
}

/** Grund zum Überspringen, wenn eines der Werkzeuge lokal fehlt; in der CI immer `false`. */
export function fehlt(...befehle: string[]): string | false {
  if (process.env.CI) return false;
  const weg = befehle.filter((b) => !vorhanden(b));
  return weg.length ? `${weg.join(', ')} fehlt – siehe Entwicklerhandbuch → Loslegen → Voraussetzungen` : false;
}
