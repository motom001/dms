/** Reihenfolge der Rauchtest-Bereiche (#1775): jede Datei unter bereiche/ hat eine eindeutige Zahl. Läuft im Job „regeln“. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { bereiche } from './reihenfolge.mjs';

test('alle Bereiche haben eine eindeutige Reihenfolge, die Einrichtung bleibt außen vor', () => {
  const liste = bereiche(fileURLToPath(new URL('./bereiche/', import.meta.url)));
  assert.ok(liste.length > 30);
  assert.equal(new Set(liste).size, liste.length);
});

test('fehlende oder doppelte Zahl fällt auf, kleinere Zahl läuft früher', () => {
  const ordner = mkdtempSync(join(tmpdir(), 'reihenfolge-'));
  try {
    writeFileSync(join(ordner, 'b.mjs'), '// Reihenfolge im Gesamtlauf (#1775): 20\n');
    writeFileSync(join(ordner, 'a.mjs'), '// Reihenfolge im Gesamtlauf (#1775): 30\n');
    writeFileSync(join(ordner, 'c.mjs'), '// Reihenfolge im Gesamtlauf (#1775): 10\n');
    assert.deepEqual(bereiche(ordner), ['c.mjs', 'b.mjs', 'a.mjs']);
    writeFileSync(join(ordner, 'd.mjs'), '// Reihenfolge im Gesamtlauf (#1775): 20\n');
    assert.throws(() => bereiche(ordner), /gleiche Reihenfolge 20/);
    writeFileSync(join(ordner, 'd.mjs'), '/** ohne Kopfzeile */\n');
    assert.throws(() => bereiche(ordner), /erste Zeile/);
  } finally {
    rmSync(ordner, { recursive: true, force: true });
  }
});
