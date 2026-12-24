/** Länder eines Pakets (#2435) im Katalog und bei den Empfehlungen, Länderliste (#2436). */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { istLand, laenderNamen, landname } from '../src/laender';
import { empfehlungen, liesKatalog, passtZumLand } from '../src/pakete';

const eintrag = (id: string, laender?: unknown) => ({
  id,
  name: id,
  aktuell: '1.0.0',
  versionen: [{ version: '1.0.0', sha256: 'a'.repeat(64), archiv: `${id}.zip`, dms: '>=0.1.0' }],
  ...(laender === undefined ? {} : { laender }),
});
const katalog = liesKatalog({
  format: 1,
  empfohlen: ['ueberall', 'deutsch', 'kaputt'],
  pakete: [eintrag('ueberall'), eintrag('deutsch', ['DE']), eintrag('kaputt', 'DE')],
});

describe('Länder der Pakete (#2435)', () => {
  it('liest sie aus dem Katalog; Ungültiges zählt als fehlend', () => {
    assert.deepEqual(Object.fromEntries(katalog.pakete.map((p) => [p.id, p.laender])), {
      deutsch: ['DE'],
      kaputt: undefined,
      ueberall: undefined,
    });
  });

  it('ohne Angabe passt ein Paket überall', () => {
    assert.ok(passtZumLand(undefined, 'AT') && passtZumLand(['DE'], undefined) && passtZumLand(['DE', 'AT'], 'AT'));
    assert.equal(passtZumLand(['DE'], 'AT'), false);
  });

  it('empfiehlt nichts für andere Länder', () => {
    const ids = (land?: string) => empfehlungen(katalog, { beruflich: false, dms: '1.0.0', installiert: [], land }).map((p) => p.id);
    assert.deepEqual(ids('DE'), ['ueberall', 'deutsch', 'kaputt']);
    assert.deepEqual(ids(), ids('DE'));
    assert.deepEqual(ids('AT'), ['ueberall', 'kaputt']);
  });
});

describe('Länderliste (#2436)', () => {
  it('kennt alle Länder mit Namen in der Sprache der Person', () => {
    const alle = laenderNamen();
    assert.equal(Object.keys(alle).length, 250);
    assert.deepEqual([alle.DE, alle.AT, landname('AT', 'en')], ['Deutschland', 'Österreich', 'Austria']);
    for (const [k, n] of Object.entries(alle)) assert.notEqual(n, k, k);
    assert.ok(istLand('CH') && !istLand('XX') && !istLand('de') && !istLand(7));
  });
});
