#!/usr/bin/env node
/**
 * Bestandslisten ohne Überbleibsel (#1754): Einträge, die im Code nicht mehr vorkommen, räumt der Pull Request ab, der
 * sie überflüssig macht – nicht mehr ein Bot-PR auf main (früher Workflow „Bestandslisten aufräumen“, #899).
 *
 * - `node .github/werkzeuge/bestandslisten-aufraeumen.mjs` (auch `npm run lint:aufraeumen`): streicht in
 *   eslint-suppressions.json, was nicht mehr vorkommt (`eslint --prune-suppressions`), und schreibt die Liste von
 *   dependency-cruiser neu. Danach endet jede Datei mit einem Zeilenumbruch (ESLint schreibt keinen, #1483).
 * - `… --pruefen` (CI, Job „stil“): nur dependency-cruiser – schreibt die Liste in eine Zwischendatei und vergleicht.
 *   Für ESLint braucht es keinen eigenen Lauf: Ohne `--pass-on-unpruned-suppressions` scheitert der ESLint-Schritt
 *   selbst, wenn ein Eintrag übrig ist.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const DEPCRUISE = '.dependency-cruiser-known-violations.json';
const ESLINT = 'eslint-suppressions.json';
const ORDNER = ['server/src', 'server/test', 'web/src', 'web/test', 'shared/src', 'shared/test'];

/** Zeilenumbruch am Ende ergänzen, wenn er fehlt. */
export function mitUmbruch(text) {
  return text.endsWith('\n') ? text : `${text}\n`;
}

/** Liste bekannter Verstöße von dependency-cruiser in `ziel` schreiben. */
function depcruise(ziel) {
  execFileSync('npx', ['depcruise', ...ORDNER, '--config', '.dependency-cruiser.cjs', '--output-type', 'baseline', '--output-to', ziel], {
    stdio: 'inherit',
  });
  writeFileSync(ziel, mitUmbruch(readFileSync(ziel, 'utf8')));
}

function pruefen() {
  const neu = join(mkdtempSync(join(tmpdir(), 'bestand-')), 'depcruise.json');
  depcruise(neu);
  if (readFileSync(neu, 'utf8') === readFileSync(DEPCRUISE, 'utf8')) {
    console.log(`${DEPCRUISE}: aktuell.`);
    return;
  }
  console.log(
    `::error file=${DEPCRUISE},title=Bestandsliste nicht aktuell (#1754)::Die Liste bekannter Verstöße passt nicht mehr zum Code. ` +
      'Bitte `npm run lint:aufraeumen` ausführen und das Ergebnis mit einchecken.',
  );
  process.exitCode = 1;
}

function aufraeumen() {
  try {
    execFileSync('npx', ['eslint', '--prune-suppressions', '--quiet', '.'], { stdio: 'inherit' });
  } catch {
    // Übrige Fehler meldet `npm run lint`; die Liste ist trotzdem bereinigt.
  }
  writeFileSync(ESLINT, mitUmbruch(readFileSync(ESLINT, 'utf8')));
  depcruise(DEPCRUISE);
  console.log('Bestandslisten aufgeräumt. Bitte mit einchecken.');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--pruefen')) pruefen();
  else aufraeumen();
}
