/** Neue Register beim Paket-Update an ihrer Stelle (#1719), nicht mehr am Ende. */
import assert from 'node:assert/strict';
import { it } from 'node:test';
import { fuegeRegisterEin } from '../src/pakete/verwaltung/typ-update';

const r = (...keys: string[]) => keys.map((key) => ({ key }));
const keys = (x: { key: string }[]) => x.map((y) => y.key);

it('Fahrzeuge 2.9.0: „Technische Daten“ landet hinter „Allgemein“, nicht hinter „Historie“', () => {
  const paket = r('allgemein', 'technik', 'dokumente', 'verknuepfungen', 'historie');
  assert.deepEqual(keys(fuegeRegisterEin(r('allgemein', 'dokumente', 'verknuepfungen', 'historie'), paket, r('technik'))), keys(paket));
});

it('selbst umgestellte Reihenfolge bleibt; Vorgänger fehlt → weiter vorn suchen, sonst ans Ende', () => {
  const paket = r('a', 'b', 'neu1', 'c', 'neu2');
  // Verwaltung hat c vor a gestellt und b entfernt.
  assert.deepEqual(keys(fuegeRegisterEin(r('c', 'a', 'eigen'), paket, r('neu1', 'neu2'))), ['c', 'neu2', 'a', 'neu1', 'eigen']);
  assert.deepEqual(keys(fuegeRegisterEin(r('x'), r('neu', 'x'), r('neu'))), ['x', 'neu'], 'ohne Vorgänger im Paket ans Ende');
  assert.deepEqual(keys(fuegeRegisterEin(r('a'), r('a'), r('a'))), ['a'], 'vorhandenes nicht doppelt');
});

it('mehrere neue hintereinander behalten ihre Reihenfolge', () => {
  assert.deepEqual(keys(fuegeRegisterEin(r('a', 'z'), r('a', 'n1', 'n2', 'z'), r('n1', 'n2'))), ['a', 'n1', 'n2', 'z']);
});
