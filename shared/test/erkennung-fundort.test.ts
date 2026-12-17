/** Fundort am Feld (#1716): die Einstellung bleibt beim Einlesen erhalten, Unbekanntes fällt weg. */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { liesFeldErkennung } from '../src/erkennung';

describe('liesFeldErkennung – fundort', () => {
  it('behält einen bekannten Fundort', () => {
    assert.equal(liesFeldErkennung({ fundort: 'ende' }, 'datum')?.fundort, 'ende');
  });
  it('lässt einen unbekannten Fundort weg', () => {
    assert.equal(liesFeldErkennung({ fundort: 'mitte' }, 'datum')?.fundort, undefined);
  });
});
