/** Rundgang (#1738): Hervorhebung des Ziels mit Mindestgröße; kleine Ziele rund (Kreis oder Pille). */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { lichtFuer } from '../src/entdecken/licht';

describe('Rundgang: Hervorhebung (#1738)', () => {
  it('kleines Ziel (Logo 28 × 28): Kreis von 64 px um die Mitte', () => {
    const l = lichtFuer({ left: 16, top: 10, width: 28, height: 28 });
    assert.equal(l.klein, true);
    assert.deepEqual(l.lage, { left: -2, top: -8, width: 64, height: 64 });
  });

  it('großes Ziel: 12 px Rand rundum, kein Kreis', () => {
    const l = lichtFuer({ left: 100, top: 200, width: 300, height: 400 });
    assert.equal(l.klein, false);
    assert.deepEqual(l.lage, { left: 88, top: 188, width: 324, height: 424 });
  });

  it('Logo mit Schriftzug (110 × 28): klein, als Pille mindestens 64 px hoch', () => {
    const l = lichtFuer({ left: 16, top: 10, width: 110, height: 28 });
    assert.equal(l.klein, true);
    assert.deepEqual(l.lage, { left: 4, top: -8, width: 134, height: 64 });
  });

  it('breit, aber niedrig (Suchfeld): mindestens 64 px hoch, nicht klein', () => {
    const l = lichtFuer({ left: 100, top: 10, width: 400, height: 30 });
    assert.equal(l.klein, false);
    assert.deepEqual(l.lage, { left: 88, top: -7, width: 424, height: 64 });
  });

  it('Schriftgröße „Groß“ (#1737): Logo mit langem Namen (200 × 30) bleibt klein, Grenzen wachsen mit', () => {
    assert.equal(lichtFuer({ left: 16, top: 10, width: 200, height: 30 }, 1.15).klein, true);
    assert.equal(lichtFuer({ left: 16, top: 10, width: 300, height: 30 }, 1).klein, false);
    assert.equal(lichtFuer({ left: 16, top: 10, width: 300, height: 30 }, 1.15).klein, true);
  });
});
