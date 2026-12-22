/** Nummernbereich am Ablageort (#2283): lesen, vergleichen, Überschneidung, Hinweis beim Aufkleberbogen. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  grenzenFehler,
  imBereich,
  liesNummernbereich,
  ohneAblageort,
  schreibeNummernbereich,
  ueberschneidenSich,
  zerlegeNummer,
} from '../src/nummernbereich';

const A = { schluessel: 'archivnummer', name: 'Archivnummer', muster: 'A-{zaehler:6}' };
const JAHR = { schluessel: 'beleg', name: 'Belege', muster: 'B{jjjj}/{zaehler}' };
const b = (s: string) => liesNummernbereich(s)!;

describe('Nummernbereich (#2283)', () => {
  it('liest und schreibt ganzen Kreis und Bereich; Halbes ist keiner', () => {
    assert.deepEqual(b('steuer'), { kreis: 'steuer' });
    assert.deepEqual(b('archivnummer A-000100 A-000180'), { kreis: 'archivnummer', von: 'A-000100', bis: 'A-000180' });
    for (const x of ['', 'archivnummer A-000100', 'A-1 b c', null, 3]) assert.equal(liesNummernbereich(x), null);
    assert.equal(schreibeNummernbereich({ kreis: 'archivnummer', von: 'A-000100', bis: 'A-000180' }), 'archivnummer A-000100 A-000180');
    assert.equal(schreibeNummernbereich({ kreis: '', von: 'A-1' }), '');
  });
  it('zerlegt nach dem Muster, auch mit Jahr und ohne feste Stellen', () => {
    assert.deepEqual(zerlegeNummer(A.muster, 'a-000123'), [0, 0, 0, 123]);
    assert.equal(zerlegeNummer(A.muster, 'S-000123'), null);
    assert.deepEqual(zerlegeNummer(JAHR.muster, 'B2026/12'), [2026, 0, 0, 12]);
  });
  it('Nummer im Bereich: Grenzen zählen mit, der Zähler zählt als Zahl', () => {
    const r = b('archivnummer A-000100 A-000180');
    assert.deepEqual(
      ['A-000099', 'A-000100', 'A-000180', 'A-000181', 'S-000120'].map((n) => imBereich(r, A, n)),
      [false, true, true, false, false],
    );
    assert.ok(imBereich(b('beleg B2025/900 B2026/3'), JAHR, 'B2026/2'));
    assert.ok(!imBereich(b('beleg B2025/900 B2026/3'), JAHR, 'B2026/12'));
    assert.ok(imBereich(b('archivnummer'), A, 'A-999999'));
  });
  it('Überschneidung: Grenze, ganzer Kreis; andere Kreise nie', () => {
    const r = b('archivnummer A-000100 A-000180');
    assert.ok(ueberschneidenSich(r, b('archivnummer A-000180 A-000200'), A));
    assert.ok(!ueberschneidenSich(r, b('archivnummer A-000181 A-000200'), A));
    assert.ok(ueberschneidenSich(r, b('archivnummer'), A));
    assert.ok(!ueberschneidenSich(r, b('steuer'), A));
  });
  it('Fehler: passt nicht zum Muster, verkehrt herum', () => {
    assert.ok(grenzenFehler(b('archivnummer S-000100 S-000180'), A));
    assert.ok(grenzenFehler(b('archivnummer A-000180 A-000100'), A));
    assert.equal(grenzenFehler(b('archivnummer A-000100 A-000180'), A), null);
  });
  it('Aufkleber: meldet Nummern hinter dem Ende, sonst nichts', () => {
    const kiste = { mappeId: 'k', titel: 'Kiste 2026', bereich: b('archivnummer A-000001 A-000003') };
    assert.deepEqual(ohneAblageort(['A-000002', 'A-000003', 'A-000004', 'A-000005'], [kiste], A), {
      ab: 'A-000004',
      anzahl: 2,
      ort: kiste,
    });
    assert.equal(ohneAblageort(['A-000002'], [kiste], A), null);
    assert.equal(ohneAblageort(['A-000004'], [], A), null, 'ohne Ablageorte mit Nummern kein Hinweis');
  });
});
