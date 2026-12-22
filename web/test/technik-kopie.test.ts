/** Übersicht für GitHub (#2374): öffentlich, also ohne die eigene Adresse und den Mailserver. */
import assert from 'node:assert/strict';
import { it } from 'node:test';
import type { Systemuebersicht } from '../src/api/betrieb';
import { ohneAdressen } from '../src/werkbank/technik-kopie';

it('kopiert weder Adresse noch Mailserver, der Rest bleibt', () => {
  const einstellungen = { Adresse: 'https://ablago.example.org', 'E-Mail': 'über mail.example.org', ABLAGO_LOG_LEVEL: 'info' };
  const u = { dms: { version: '1.2.3' }, einstellungen } as unknown as Systemuebersicht;
  const kopie = ohneAdressen(u);
  assert.doesNotMatch(JSON.stringify(kopie), /example\.org/);
  assert.deepEqual(kopie.einstellungen, { ABLAGO_LOG_LEVEL: 'info' });
  assert.equal(kopie.dms.version, '1.2.3');
  assert.equal(u.einstellungen.Adresse, 'https://ablago.example.org');
});
