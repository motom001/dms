/** Filter der Paketauswahl (#2614): jede Kategorie des Katalogs hat einen Namen, und jeder Filter steht einmal da. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import de from '../../shared/src/sprachen/de/pakete.json';
import en from '../../shared/src/sprachen/en/pakete.json';
import { filterVon, kategorieName, unterFilter } from '../src/werkbank/paket-ablauf/kategorien';

/** Wie `werkzeuge/kategorien.yaml` in dms-registry. */
const KATALOG = ['vorlagen', 'dateiformate', 'volltext', 'sprachen', 'ki', 'suche', 'post', 'sicherung', 'anbindungen', 'entwickler'];

const basis = { kategorien: ['vorlagen'] };
const kalender = { kategorien: ['anbindungen'] };
const uebersetzen = { kategorien: ['sprachen', 'ki'] };
const sprachpaket = { kategorien: ['sprachen'], sprache: true };

describe('Filter der Paketauswahl (#2614)', () => {
  it('kennt jede Kategorie des Katalogs auf Deutsch und Englisch, jeder Name einmal', () => {
    for (const texte of [de, en] as Array<Record<string, string>>) {
      const namen = KATALOG.map((k) => texte[`kategorie.${k}`]);
      assert.ok(
        namen.every((n) => n && n[0] === n[0].toUpperCase()),
        namen.join(', '),
      );
      assert.equal(new Set(namen).size, KATALOG.length);
    }
  });
  it('schreibt eine unbekannte Kategorie groß', () => {
    assert.equal(kategorieName('neuartig'), 'Neuartig');
  });
  it('zeigt „Sprachen und Regionen“ einmal und hinten, auch für Sprachpakete ohne Kategorie', () => {
    assert.deepEqual(filterVon([uebersetzen, basis, sprachpaket, kalender]), ['ki', 'vorlagen', 'anbindungen', 'sprachen']);
    assert.deepEqual(filterVon([basis, { sprache: true }]), ['vorlagen', 'sprachen']);
  });
  it('stellt Sprachpakete nur unter ihren Filter, Übersetzen unter beide Kategorien', () => {
    const unter = (f: string | null) => [basis, uebersetzen, sprachpaket].filter((p) => unterFilter(p, f));
    assert.deepEqual(unter(null), [basis, uebersetzen]);
    assert.deepEqual(unter('ki'), [uebersetzen]);
    assert.deepEqual(unter('sprachen'), [uebersetzen, sprachpaket]);
    assert.ok(unterFilter(sprachpaket, null, true), 'zeigt man nur bestimmte Pakete, gehören Sprachpakete dazu');
  });
});
