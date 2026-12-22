/** Reihenfolge der Rauchtest-Bereiche (#1775): jede Datei unter bereiche/ hat eine eindeutige Zahl. Läuft im Job „regeln“. */
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { bereiche, GRUPPEN } from './reihenfolge.mjs';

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

test('Gruppen (#1752): jeder Bereich läuft in genau einer, und die CI startet alle', () => {
  const ordner = fileURLToPath(new URL('./bereiche/', import.meta.url));
  const jeGruppe = GRUPPEN.map((g) => bereiche(ordner, g));
  for (const [i, liste] of jeGruppe.entries()) assert.ok(liste.length > 0, `Gruppe „${GRUPPEN[i]}“ ist leer`);
  assert.deepEqual(jeGruppe.flat().sort(), bereiche(ordner).sort());
  assert.throws(() => bereiche(ordner, 'gibtsnicht'), /gibt es nicht/);

  // Eine Gruppe, die in der Matrix fehlt, liefe nie.
  const ablauf = readFileSync(new URL('../../.github/workflows/image.yml', import.meta.url), 'utf8');
  const matrix = /^ +gruppe: \[([^\]]+)\]/m.exec(ablauf);
  assert.ok(matrix, 'image.yml: Matrix „gruppe: […]“ des Jobs rauchtests');
  assert.deepEqual(
    matrix[1].split(',').map((g) => g.trim()),
    GRUPPEN,
  );
});

test('ohne Angabe gehört ein Bereich zu „ablauf“, eine unbekannte Gruppe fällt auf', () => {
  const ordner = mkdtempSync(join(tmpdir(), 'gruppen-'));
  try {
    writeFileSync(join(ordner, 'a.mjs'), '// Reihenfolge im Gesamtlauf (#1775): 10\n');
    writeFileSync(join(ordner, 'b.mjs'), '// Reihenfolge im Gesamtlauf (#1775): 20 · Gruppe handy\n');
    assert.deepEqual(bereiche(ordner), ['a.mjs', 'b.mjs']);
    assert.deepEqual(bereiche(ordner, 'ablauf'), ['a.mjs']);
    assert.deepEqual(bereiche(ordner, 'handy'), ['b.mjs']);
    writeFileSync(join(ordner, 'c.mjs'), '// Reihenfolge im Gesamtlauf (#1775): 30 · Gruppe hand\n');
    assert.throws(() => bereiche(ordner), /„hand“ gibt es nicht/);
  } finally {
    rmSync(ordner, { recursive: true, force: true });
  }
});
