import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { festeUhr } from './hilfe-uhr';

describe('feste Uhr in Tests (#1778)', () => {
  it('Date steht auf dem Zeitpunkt, Timer laufen weiter', async (t) => {
    const jetzt = festeUhr(t, '2026-02-28T23:30:00Z');
    if (!process.env.TEST_JETZT) assert.equal(new Date().toISOString(), '2026-02-28T23:30:00.000Z');
    assert.equal(Date.now(), jetzt.getTime());
    await new Promise((ok) => setTimeout(ok, 5));
  });

  it('ungültiger Zeitpunkt fällt auf', (t) => {
    if (process.env.TEST_JETZT) return;
    assert.throws(() => festeUhr(t, 'kein Datum'), /ungültiger Zeitpunkt/);
  });
});
