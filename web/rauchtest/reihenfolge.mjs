/**
 * Reihenfolge der Rauchtest-Bereiche (#1775): Jede Datei unter bereiche/ trägt in der ersten Zeile
 *
 *   // Reihenfolge im Gesamtlauf (#1775): 120
 *
 * Kleinere Zahl läuft früher. rauchtest.mjs findet die Bereiche damit selbst – ein neuer Bereich ändert keine gemeinsame
 * Liste, und zwei Pull Requests mit neuen Bereichen kommen sich nicht in die Quere. Zahlen in Zehnerschritten lassen
 * Platz für Bereiche dazwischen. Ohne Abhängigkeiten, damit es auch ohne Playwright läuft (Job „regeln“).
 *
 * Gruppen (#1752): In der CI laufen drei Gruppen nebeneinander, jede gegen ihr eigenes Ablago. Eine andere Gruppe als
 * „ablauf“ steht hinter der Zahl:
 *
 *   // Reihenfolge im Gesamtlauf (#1775): 140 · Gruppe bausteine
 *
 * Ohne Angabe gehört ein Bereich zu „ablauf“ – ein neuer Bereich läuft also immer mit. Die Matrix des Jobs `rauchtests`
 * (.github/workflows/image.yml) nennt dieselben Gruppen; reihenfolge.test.mjs vergleicht beides.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Etwa gleich lang (Stand 12/2026: je 9 bis 11 Minuten); wird eine deutlich länger, zieht ein Bereich um. */
export const GRUPPEN = ['ablauf', 'bausteine', 'handy'];

const KOPF = /^\/\/ Reihenfolge im Gesamtlauf \(#1775\): (\d+)(?: · Gruppe ([a-z-]+))?\s*$/;

/**
 * Die Bereiche eines Ordners in Laufreihenfolge (Dateinamen), ohne `gruppe` alle. Wirft, wenn eine Zahl fehlt oder
 * doppelt ist oder eine Gruppe unbekannt ist.
 */
export function bereiche(ordner, gruppe) {
  if (gruppe && !GRUPPEN.includes(gruppe)) throw new Error(`Gruppe „${gruppe}“ gibt es nicht (${GRUPPEN.join(', ')})`);
  const liste = readdirSync(ordner)
    .filter((f) => f.endsWith('.mjs') && !f.endsWith('.test.mjs'))
    .map((datei) => {
      const ersteZeile = readFileSync(join(ordner, datei), 'utf8').split('\n', 1)[0];
      const m = KOPF.exec(ersteZeile);
      if (!m)
        throw new Error(
          `${datei}: erste Zeile muss „// Reihenfolge im Gesamtlauf (#1775): <Zahl>“ sein, dahinter höchstens „ · Gruppe <name>“`,
        );
      const eigene = m[2] ?? GRUPPEN[0];
      if (!GRUPPEN.includes(eigene)) throw new Error(`${datei}: Gruppe „${eigene}“ gibt es nicht (${GRUPPEN.join(', ')})`);
      return { datei, zahl: Number(m[1]), gruppe: eigene };
    })
    .sort((a, b) => a.zahl - b.zahl);
  for (let i = 1; i < liste.length; i++) {
    const [a, b] = [liste[i - 1], liste[i]];
    if (a.zahl === b.zahl) throw new Error(`${a.datei} und ${b.datei}: gleiche Reihenfolge ${a.zahl}`);
  }
  return liste.filter((b) => !gruppe || b.gruppe === gruppe).map((b) => b.datei);
}
