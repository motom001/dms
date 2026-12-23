/**
 * Paketseite (#2390): „Passt zu Ablago …“ meint das laufende Ablago, nicht die Version, mit der der Katalog zuletzt geprüft hat.
 */
import assert from 'node:assert/strict';
import { it } from 'node:test';
import { passtPlakette } from '../src/pakete';

it('nennt die eigene Version ohne den Zusatz des Baus', () => {
  assert.deepEqual(passtPlakette({ ablago: '0.355.1', passt: true }, '0.356.0+525fb4c', '>=0.341.0'), { passt: true, version: '0.356.0' });
});
it('warnt, wenn die eigene Version nicht reicht', () => {
  assert.deepEqual(passtPlakette({ ablago: '0.355.1', passt: true }, '0.340.0', '>=0.341.0'), { passt: false, version: '0.340.0' });
});
it('warnt vor einer neueren Version, die das Paket nicht mehr trägt', () => {
  const p = { ablago: '0.357.0', passt: false };
  assert.deepEqual(passtPlakette(p, '0.356.0', '>=0.341.0'), { passt: false, version: '0.357.0' });
  assert.deepEqual(passtPlakette(p, '0.358.0', '>=0.341.0'), { passt: true, version: '0.358.0' });
});
it('nimmt ohne eigene Version das Urteil des Katalogs', () => {
  assert.deepEqual(passtPlakette({ ablago: '0.355.1', passt: true }, 'Entwicklung', '>=0.341.0'), { passt: true, version: '0.355.1' });
  assert.equal(passtPlakette({}, undefined, undefined), null);
});
