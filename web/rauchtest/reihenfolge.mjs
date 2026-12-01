/**
 * Reihenfolge der Rauchtest-Bereiche (#1775): Jede Datei unter bereiche/ trägt in der ersten Zeile
 *
 *   // Reihenfolge im Gesamtlauf (#1775): 120
 *
 * Kleinere Zahl läuft früher. rauchtest.mjs findet die Bereiche damit selbst – ein neuer Bereich ändert keine gemeinsame
 * Liste, und zwei Pull Requests mit neuen Bereichen kommen sich nicht in die Quere. Zahlen in Zehnerschritten lassen
 * Platz für Bereiche dazwischen. Ohne Abhängigkeiten, damit es auch ohne Playwright läuft (Job „regeln“).
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const KOPF = /^\/\/ Reihenfolge im Gesamtlauf \(#1775\): (\d+)\s*$/;

/** Die Bereiche eines Ordners in Laufreihenfolge (Dateinamen). Wirft, wenn eine Zahl fehlt oder doppelt ist. */
export function bereiche(ordner) {
  const liste = readdirSync(ordner)
    .filter((f) => f.endsWith('.mjs') && !f.endsWith('.test.mjs'))
    .map((datei) => {
      const ersteZeile = readFileSync(join(ordner, datei), 'utf8').split('\n', 1)[0];
      const m = KOPF.exec(ersteZeile);
      if (!m) throw new Error(`${datei}: erste Zeile muss „// Reihenfolge im Gesamtlauf (#1775): <Zahl>“ sein`);
      return { datei, zahl: Number(m[1]) };
    })
    .sort((a, b) => a.zahl - b.zahl);
  for (let i = 1; i < liste.length; i++) {
    const [a, b] = [liste[i - 1], liste[i]];
    if (a.zahl === b.zahl) throw new Error(`${a.datei} und ${b.datei}: gleiche Reihenfolge ${a.zahl}`);
  }
  return liste.map((b) => b.datei);
}
