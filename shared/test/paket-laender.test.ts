/** Länder eines Pakets (#2435) bei den Empfehlungen, Länderliste (#2436). */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { andereLandnamen, istLand, laenderNamen, landname } from '../src/laender';
import { empfehlungen, passtZumLand, type Katalog, type KatalogPaket } from '../src/pakete';

const eintrag = (id: string, laender?: string[]) =>
  ({
    id,
    name: id,
    aktuell: '1.0.0',
    versionen: [{ version: '1.0.0', dms: '>=0.1.0', abhaengigkeiten: {}, code: false }],
    laender,
  }) as unknown as KatalogPaket;
const katalog: Katalog = {
  format: 1,
  erstellt: '',
  quelle: '',
  empfohlen: ['ueberall', 'deutsch'],
  pakete: [eintrag('ueberall'), eintrag('deutsch', ['DE'])],
};

describe('Länder der Pakete (#2435)', () => {
  it('ohne Angabe passt ein Paket überall', () => {
    assert.ok(passtZumLand(undefined, 'AT') && passtZumLand(['DE'], undefined) && passtZumLand(['DE', 'AT'], 'AT'));
    assert.equal(passtZumLand(['DE'], 'AT'), false);
  });

  it('empfiehlt nichts für andere Länder', () => {
    const ids = (land?: string) => empfehlungen(katalog, { beruflich: false, dms: '1.0.0', installiert: [], land }).map((p) => p.id);
    assert.deepEqual(ids('DE'), ['ueberall', 'deutsch']);
    assert.deepEqual(ids(), ids('DE'));
    assert.deepEqual(ids('AT'), ['ueberall']);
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

  it('nennt ein Land auch auf Englisch und in den Landessprachen (#2616)', () => {
    assert.deepEqual(andereLandnamen('DE'), ['Germany', 'Deutschland']);
    assert.deepEqual(andereLandnamen('AT'), ['Austria', 'Österreich']);
    for (const name of ['Switzerland', 'Schweiz', 'Suisse', 'Svizzera']) assert.ok(andereLandnamen('CH').includes(name), name);
    assert.ok(andereLandnamen('GR').includes('Ελλάδα'));
    for (const k of Object.keys(laenderNamen())) assert.ok(andereLandnamen(k).every(Boolean), k);
  });
});
