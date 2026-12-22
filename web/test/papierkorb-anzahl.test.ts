/** Zahl über der Liste des Papierkorbs (#2315): Mappen und Dokumente getrennt. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

const g = globalThis as Record<string, unknown>;
g.location = new URL('http://127.0.0.1/');
g.addEventListener = () => {};
g.removeEventListener = () => {};
g.dispatchEvent = () => true;
const { anzahlImKorb } = await import('../src/ablage/papierkorbStand');

const korb = (mappen: number, dokumente: number) => [
  ...Array.from({ length: mappen }, () => ({ art: 'mappe' as const })),
  ...Array.from({ length: dokumente }, () => ({ art: 'dokument' as const })),
];

describe('Papierkorb: Zahl über der Liste (#2315)', () => {
  it('nennt Mappen und Dokumente; was es nicht gibt, fehlt', () => {
    assert.equal(anzahlImKorb(korb(82, 1)), '82 Mappen, 1 Dokument');
    assert.equal(anzahlImKorb(korb(1, 2)), '1 Mappe, 2 Dokumente');
    assert.equal(anzahlImKorb(korb(3, 0)), '3 Mappen');
    assert.equal(anzahlImKorb(korb(0, 1)), '1 Dokument');
  });
});
