/** Zeile „Installiert über“ in „Version und Updates“ (#2374). */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'node:test';
import { installiertUeber } from '../src/system/system';

it('Angabe der Vorlage geht vor, auf eine kurze Zeile gebracht', () => {
  assert.equal(
    installiertUeber({ ABLAGO_INSTALLIERT_UEBER: ' TrueNAS\n(Custom App) ', ABLAGO_VARIANTE: 'linux' }, true),
    'TrueNAS (Custom App)',
  );
  assert.equal(installiertUeber({ ABLAGO_INSTALLIERT_UEBER: 'x'.repeat(500) }, true).length, 60);
});

it('ohne Angabe: Programm, Paket, Docker oder unbekannt', () => {
  assert.equal(installiertUeber({ ABLAGO_VARIANTE: 'pc' }, false), 'Programm für Windows');
  assert.equal(installiertUeber({ ABLAGO_VARIANTE: 'linux' }, false), 'Linux-Paket');
  assert.equal(installiertUeber({ ABLAGO_VARIANTE: 'komplett' }, true), 'Docker');
  assert.equal(installiertUeber({ ABLAGO_INSTALLIERT_UEBER: ' ' }, false), 'nicht bekannt');
});

it('jede Compose-Vorlage nennt ihren Weg', () => {
  const deploy = join(import.meta.dirname, '../../deploy');
  for (const o of ['komplett', 'nas', 'qnap', 'raspberry-pi', 'synology', 'truenas', 'ugreen', 'unraid']) {
    assert.ok(readdirSync(deploy).includes(o));
    assert.match(readFileSync(join(deploy, o, 'docker-compose.yml'), 'utf8'), /^ {6}ABLAGO_INSTALLIERT_UEBER: ".+"$/m, o);
  }
});
