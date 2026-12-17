/** Angaben „Was Ablago darf“ im Katalog (#2022): lesen, vergleichen, als Code für die Einordnung. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { codeAusDarf, gleicheDarf, liesKatalogDarf, paketStufe } from '../../shared/src/pakete';

describe('Angaben „Was Ablago darf“ im Katalog (#2022)', () => {
  const darf = {
    netz: ['https://api.example.org'],
    adressen: [{ schluessel: 'url', name: 'Server' }],
    schnittstellen: ['dms:texterkennung'],
    herausgeber: 'app.ablago',
  };

  it('liest gültige Angaben, Ungültiges zählt als fehlend', () => {
    assert.deepEqual(liesKatalogDarf(darf), darf);
    assert.deepEqual(liesKatalogDarf({ netz: [], adressen: [{ schluessel: 'u', name: '' }], schnittstellen: [] }), {
      netz: [],
      adressen: [{ schluessel: 'u', name: 'u' }],
      schnittstellen: [],
    });
    for (const x of [
      null,
      [],
      'netz',
      { netz: [] },
      { netz: [1], adressen: [], schnittstellen: [] },
      { ...darf, adressen: [{ name: 'x' }] },
    ])
      assert.equal(liesKatalogDarf(x), undefined, JSON.stringify(x));
  });

  it('vergleicht ohne Reihenfolge und Doppelte; jede Abweichung zählt', () => {
    assert.ok(gleicheDarf(darf, { ...darf, schnittstellen: ['dms:texterkennung', 'dms:texterkennung'] }));
    assert.ok(!gleicheDarf(darf, { ...darf, netz: [] }));
    assert.ok(!gleicheDarf(darf, { ...darf, adressen: [] }));
    assert.ok(!gleicheDarf(darf, { ...darf, schnittstellen: [] }));
    assert.ok(!gleicheDarf(darf, { ...darf, herausgeber: undefined }));
  });

  it('als Code: dieselbe Stufe wie aus dem Manifest', () => {
    assert.equal(paketStufe(codeAusDarf(darf)), 'netz');
    assert.equal(paketStufe(codeAusDarf({ ...darf, netz: [] })), 'netz', 'eine Adresse zum Eintragen reicht');
    assert.equal(paketStufe(codeAusDarf({ netz: [], adressen: [], schnittstellen: [] })), 'lokal');
  });
});
