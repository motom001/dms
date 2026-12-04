/**
 * Lint mit Bestand (#1844): Namen, Komplexität in zwei Stufen, Abgleich mit lint-bestand.json, Aufräumen.
 * Aufruf: `node --test .github/werkzeuge/lint.test.mjs` (CI-Job „stil“, Schritt Lint).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abgleichen, aufraeumen, meldungen, regelName, zaehle, zeile } from './lint.mjs';

const fund = (filename, code, message = 'x', severity = 'error', line = 1) => ({
  filename,
  code,
  message,
  severity,
  labels: [{ span: { line, column: 3 } }],
});

test('Regelnamen wie in ESLint', () => {
  assert.equal(regelName('eslint(max-params)'), 'max-params');
  assert.equal(regelName('typescript(no-explicit-any)'), '@typescript-eslint/no-explicit-any');
  assert.equal(regelName('react-hooks(exhaustive-deps)'), 'react-hooks/exhaustive-deps');
  assert.equal(regelName('ablago(bausteine)'), 'ablago/bausteine');
  // Syntaxfehler und unnötige Ausnahmen im Code haben keine Regel.
  assert.equal(regelName(undefined), 'oxlint');
});

test('Komplexität: ab 15 ein Hinweis, über 20 zusätzlich ein Fehler', () => {
  const l = meldungen({
    diagnostics: [
      fund('a.ts', 'eslint(complexity)', 'function `f` has a complexity of 17. Maximum allowed is 15.', 'warning'),
      fund('a.ts', 'eslint(complexity)', 'function `g` has a complexity of 21. Maximum allowed is 15.', 'warning'),
    ],
  });
  assert.deepEqual(
    l.map((m) => [m.regel, m.stufe]),
    [
      ['ablago/komplexitaet-hinweis', 'warning'],
      ['complexity', 'error'],
      ['ablago/komplexitaet-hinweis', 'warning'],
    ],
  );
});

test('Bestand zählt nur Fehler mit Regel', () => {
  const l = meldungen({
    diagnostics: [
      fund('b.ts', 'eslint(max-params)'),
      fund('a.ts', 'eslint(max-params)'),
      fund('a.ts', 'eslint(max-params)'),
      fund('a.ts', 'eslint(no-debugger)', 'x', 'warning'),
      fund('a.ts', undefined, 'Unexpected token'),
    ],
  });
  assert.deepEqual(zaehle(l), { 'a.ts': { 'max-params': { count: 2 } }, 'b.ts': { 'max-params': { count: 1 } } });
});

test('Abgleich: bis zur Zahl im Bestand still, darüber melden sich alle; übrige Einträge fallen auf', () => {
  const l = meldungen({
    diagnostics: [
      fund('a.ts', 'eslint(max-params)', 'x', 'error', 1),
      fund('a.ts', 'eslint(max-params)', 'x', 'error', 9),
      fund('b.ts', 'eslint(max-depth)'),
      fund('c.ts', undefined, 'Unused eslint-disable directive'),
    ],
  });
  const bestand = {
    'a.ts': { 'max-params': { count: 1 } },
    'b.ts': { 'max-depth': { count: 1 } },
    'd.ts': { complexity: { count: 2 } },
  };
  const { offen, ueberzaehlig } = abgleichen(l, bestand);
  assert.deepEqual(
    offen.map((m) => `${m.datei}:${m.zeile} ${m.regel}`),
    ['a.ts:1 max-params', 'a.ts:9 max-params', 'c.ts:1 oxlint'],
  );
  assert.deepEqual(ueberzaehlig, [{ datei: 'd.ts', regel: 'complexity', bestand: 2, gefunden: 0 }]);
  // Nur einzelne Dateien: übrige Einträge anderer Dateien zählen nicht.
  assert.deepEqual(abgleichen(l, bestand, new Set(['a.ts'])).ueberzaehlig, []);
});

test('Aufräumen senkt, erhöht nie und streicht Einträge ohne Fund', () => {
  const bestand = { 'a.ts': { 'max-params': { count: 3 }, complexity: { count: 1 } }, 'b.ts': { 'max-depth': { count: 1 } } };
  const gefunden = { 'a.ts': { 'max-params': { count: 2 }, complexity: { count: 4 } }, 'c.ts': { 'max-depth': { count: 1 } } };
  assert.deepEqual(aufraeumen(bestand, gefunden), { 'a.ts': { complexity: { count: 1 }, 'max-params': { count: 2 } } });
});

test('Anmerkung für GitHub Actions', () => {
  const [m] = meldungen({ diagnostics: [fund('a.ts', 'eslint(max-params)', '50%\nmehr')] });
  assert.equal(zeile(m, true), '::error file=a.ts,line=1,col=3,title=max-params::50%25%0Amehr');
});
