import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fuerPrettier, regeln } from './regeln.mjs';

test('Prettier prüft Code, JSON und Workflows, keine Bilder oder Lockfile-fremden Dateien', () => {
  assert.deepEqual(fuerPrettier(['a.ts', 'b.tsx', 'c.mjs', 'd.json', 'e.yml', 'f.png', 'g.css', 'h.md', 'Dockerfile']), [
    'a.ts',
    'b.tsx',
    'c.mjs',
    'd.json',
    'e.yml',
    'g.css',
    'h.md',
  ]);
});

test('alle Regeln haben Namen; ohne Schnipsel (Dependabot) entfällt nur die Release-Notiz', () => {
  const alle = regeln('abc');
  assert.deepEqual(
    alle.map((r) => r.name),
    [
      'Release-Schnipsel',
      'Bestandslisten wachsen nicht',
      'Anfang und Ende statt links und rechts',
      'Formatierung der geänderten Dateien',
      'Reihenfolge der Rauchtest-Bereiche',
    ],
  );
  assert.deepEqual(alle[0].befehl(), ['node', '.github/werkzeuge/version.mjs', 'pruefen', 'abc']);
  process.env.OHNE_SCHNIPSEL = '1';
  try {
    assert.equal(alle[0].befehl(), null);
  } finally {
    delete process.env.OHNE_SCHNIPSEL;
  }
});
