/**
 * Gekürzte IBAN und Nummern (#1731): Ein Konto findet sich auch, wenn der Brief nur den Anfang und das Ende zeigt.
 * Alle IBANs und Nummern sind erfunden bzw. Beispiel-IBANs.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { findeMappen, gleicheAb, maskiertGefunden } from '../../shared/src/erkennung';
import type { Feld, Mappentyp } from '../../shared/src/model';

const IBAN = 'DE02 1203 0000 0000 2020 51';
const KONTO = {
  id: 'konto',
  felder: [{ key: 'iban', label: 'IBAN', typ: 'text', erkennung: { art: 'iban' }, wiederfinden: true } as Feld],
} as Pick<Mappentyp, 'id' | 'felder'>;
const m = (id: string, iban: string) => ({ id, typId: 'konto', werte: { iban } });

describe('gekürzte IBAN (#1731)', () => {
  it('Platzhalter #, *, X und •, Zahl der Platzhalter egal, auch über einen Zeilenumbruch', () => {
    for (const t of [
      'vom Konto DE02 #### #### #### ##20 51 ab.',
      'IBAN: DE02 **** **** **** 2051',
      'IBAN DE02 XXXX XXXX XXXX XX20 51',
      'IBAN DE02 •••• •••• 2051',
      'IBAN DE02 #### ####\n        #### ##20 51',
      'IBAN DE02############2051',
    ])
      assert.ok(maskiertGefunden(t, IBAN, 'iban'), t);
  });

  it('nicht ohne Länderkennzeichen mit Prüfziffer und 4 Stellen hinten; nicht bei anderem Ende oder Anfang', () => {
    for (const t of [
      'IBAN **** **** **** **** 2051',
      'IBAN DE02 #### #### #### #### 51',
      'IBAN DE03 #### #### 2051',
      'IBAN DE02 #### #### 2052',
    ])
      assert.equal(maskiertGefunden(t, IBAN, 'iban'), null, t);
    // Ganz ausgeschrieben ist sie nicht „gekürzt“ – die findet der normale Abgleich.
    assert.equal(maskiertGefunden(`IBAN ${IBAN}`, IBAN, 'iban'), null);
    // „x“ in Wörtern und Fußnoten-Sternchen sind keine Platzhalter.
    assert.equal(maskiertGefunden('Taxxxi DE02 2051', IBAN, 'iban'), null);
    assert.equal(maskiertGefunden('Preis** DE02 2051', IBAN, 'iban'), null);
  });

  it('Nummer: mindestens 6 sichtbare Stellen', () => {
    assert.ok(maskiertGefunden('Kartennummer 4111 11** **** 1111', '4111 1111 2222 1111', 'nummer'));
    assert.equal(maskiertGefunden('Kartennummer **** **** **** 1111', '4111 1111 2222 1111', 'nummer'), null);
    assert.equal(maskiertGefunden('Kunde ****-1234', 'K-99-1234', 'email'), null);
  });

  it('Abgleich: nur wenn genau eine Mappe passt; dann stark, aber höchstens mittel', () => {
    const t = 'Lastschrift vom Konto IBAN DE02 #### #### #### ##20 51';
    const eins = gleicheAb(t, [KONTO], [m('a', IBAN), m('b', 'DE02 5001 0517 5407 3249 77')], KONTO);
    assert.equal(eins.treffer.length, 1);
    assert.equal(eins.treffer[0].mappeId, 'a');
    assert.equal(eins.treffer[0].sicherheit, 'mittel');
    assert.equal(eins.treffer[0].unsicher, false);
    const zwei = gleicheAb(t, [KONTO], [m('a', IBAN), m('b', 'DE02 9999 0000 0000 0020 51')], KONTO);
    assert.equal(zwei.treffer.length, 0);
    // findeMappen nur mit `teilweise` – und dann schwach (Sicherheit mittel beim Verweis).
    assert.equal(findeMappen(t, [KONTO], [m('a', IBAN)]).length, 0);
    const f = findeMappen(t, [KONTO], [m('a', IBAN)], { teilweise: true });
    assert.equal(f.length, 1);
    assert.equal(f[0].stark, false);
    assert.match(f[0].gruende[0], /DE02 #### #### #### ##20 51/);
  });
});
