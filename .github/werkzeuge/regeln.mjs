#!/usr/bin/env node
/**
 * Schnelle Regeln zuerst (#1777): was ein Pull Request erfüllen muss und sich in einer Minute prüfen lässt – lokal mit
 * `npm run pruefen`, in der CI als erster Job „regeln“ in „Prüfen und Image bauen“. Beide rufen dieses Skript auf; die
 * Regeln selbst stehen nur in den Werkzeugen, die es startet (keine zweite Fassung):
 *
 * 1. Release-Schnipsel (version.mjs pruefen, #952): genau einer, wenn das Programm sich ändert, Kopfzeile `art:`.
 * 2. Bestandslisten wachsen nicht (ausnahmen-zaehlen.mjs, #899).
 * 3. Formatierung der geänderten Dateien (Prettier, #1280) – die volle Prüfung aller Dateien macht der Job „stil“.
 * 4. Reihenfolge der Rauchtest-Bereiche (#1775).
 *
 *   node .github/werkzeuge/regeln.mjs [basis]
 *
 * Basis: im Pull Request der erste Elternteil des Merge-Refs (das aktuelle main), lokal `git merge-base origin/main
 * HEAD`. Läuft alle Regeln durch und meldet am Ende alle Funde; Code 1, wenn eine scheitert. Prettier braucht `npm ci`.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim();
const ci = Boolean(process.env.GITHUB_ACTIONS);

/** Endungen, die Prettier prüft (wie `npm run format:pruefen`, Ausnahmen in .prettierignore). */
const PRETTIER = /\.(?:[cm]?[jt]sx?|json|jsonc|css|ya?ml|md)$/;

/** Geänderte Dateien, die Prettier prüfen soll (ohne gelöschte). */
export function fuerPrettier(dateien) {
  return dateien.filter((d) => PRETTIER.test(d));
}

function geaenderteDateien(basis) {
  return git('diff', '--name-only', '--diff-filter=d', basis, 'HEAD')
    .split('\n')
    .filter((d) => d && existsSync(d));
}

export const regeln = (basis) => [
  // Dependabot bringt keinen Schnipsel mit (#952); der Job „regeln“ setzt dafür OHNE_SCHNIPSEL.
  {
    name: 'Release-Schnipsel',
    befehl: () => (process.env.OHNE_SCHNIPSEL ? null : ['node', '.github/werkzeuge/version.mjs', 'pruefen', basis]),
  },
  { name: 'Bestandslisten wachsen nicht', befehl: ['node', '.github/werkzeuge/ausnahmen-zaehlen.mjs', basis] },
  {
    name: 'Anfang und Ende statt links und rechts',
    befehl: ['node', '.github/werkzeuge/seiten-pruefen.mjs'],
    hilfe: 'margin-inline-start statt margin-left (Entwicklerhandbuch → Stil und Abhängigkeiten).',
  },
  {
    name: 'Formatierung der geänderten Dateien',
    befehl: () => {
      const dateien = fuerPrettier(geaenderteDateien(basis));
      return dateien.length ? ['npx', 'prettier', '--check', '--log-level', 'warn', '--ignore-unknown', ...dateien] : null;
    },
    hilfe: '`npm run format` behebt das.',
  },
  { name: 'Reihenfolge der Rauchtest-Bereiche', befehl: ['node', '--test', '--test-reporter=dot', 'web/rauchtest/reihenfolge.test.mjs'] },
];

function main() {
  const basis = process.argv[2] || git('merge-base', 'origin/main', 'HEAD');
  const gescheitert = [];
  for (const regel of regeln(basis)) {
    const befehl = typeof regel.befehl === 'function' ? regel.befehl() : regel.befehl;
    if (!befehl) {
      console.log(`○ ${regel.name}: nichts zu prüfen`);
      continue;
    }
    if (ci) console.log(`::group::${regel.name}`);
    const r = spawnSync(befehl[0], befehl.slice(1), { stdio: 'inherit' });
    if (ci) console.log('::endgroup::');
    if (r.status === 0) console.log(`✔ ${regel.name}`);
    else {
      gescheitert.push(regel);
      console.log(`✖ ${regel.name}${regel.hilfe ? ` – ${regel.hilfe}` : ''}`);
    }
  }

  if (gescheitert.length) {
    const text = gescheitert.map((r) => r.name + (r.hilfe ? ` (${r.hilfe})` : '')).join('; ');
    console.log(ci ? `::error title=Regeln::${text}` : `\nNicht erfüllt: ${text}`);
    process.exit(1);
  }
  console.log(
    '\nAlle schnellen Regeln erfüllt. Tests, Typen und OXLint laufen weiter in der CI (oder lokal: npm test, npm run typecheck, npm run lint).',
  );
}

if (import.meta.url === `file://${process.argv[1]}`) main();
