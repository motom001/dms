/**
 * „Auch möglich“ braucht mehr als den Ort (#2191): Eine Niederlassung, deren Name nur ihr Ort ist, und ein Name hinter
 * einer Postleitzahl sind kein Grund für einen Absender. Daten erfunden.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { findeMappen } from '../src/erkennung';
import type { Feld, Mappentyp } from '../src/model';

const feld = (key: string, label: string, x: Partial<Feld> = {}): Feld => ({ key, label, typ: 'text', ...x });
const ORG: Pick<Mappentyp, 'id' | 'felder'> = {
  id: 'org',
  felder: [
    feld('name', 'Name', { erkennung: { art: 'name' }, wiederfinden: true }),
    feld('telefon', 'Telefon', { format: 'telefon', erkennung: { art: 'telefon' }, wiederfinden: true }),
    feld('ort', 'Ort', { erkennung: { art: 'ort' } }),
  ],
};
const NL: Pick<Mappentyp, 'id' | 'felder'> = {
  id: 'nl',
  felder: [feld('name', 'Name', { erkennung: { art: 'name' }, wiederfinden: true }), feld('ort', 'Ort', { erkennung: { art: 'ort' } })],
};
const BRIEF = `Versicherung Muster AG · Postfach 10 · 54321 Beispielburg
Lena Muster
Musterweg 3
12345 Musterstadt

Ihr Vertrag 4711`;

describe('„Auch möglich“ braucht mehr als den Ort (#2191)', () => {
  it('eine Niederlassung, deren Name ihr Ort ist, passt nicht', () => {
    // Auch in einer eigenen Zeile („Musterstadt, den 14.01.2026“): Der Ort allein sagt nichts über den Absender.
    const t = findeMappen(`Musterstadt\n${BRIEF}`, [NL], [{ id: 'n1', typId: 'nl', werte: { name: 'Musterstadt', ort: 'Musterstadt' } }]);
    assert.deepEqual(t, []);
  });

  it('ein Name, der nur hinter einer Postleitzahl steht, passt nicht', () => {
    const t = findeMappen(BRIEF, [ORG], [{ id: 'o1', typId: 'org', werte: { name: 'Musterstadt', ort: 'Anderswo' } }]);
    assert.deepEqual(t, []);
  });

  it('derselbe Name in einer eigenen Zeile zählt weiter, mit Grund', () => {
    const t = findeMappen(`Musterstadt\n${BRIEF}`, [ORG], [{ id: 'o1', typId: 'org', werte: { name: 'Musterstadt', ort: 'Anderswo' } }]);
    assert.equal(t.length, 1);
    assert.deepEqual(t[0].gruende, ['Name Musterstadt']);
  });

  it('Telefon oder Name des Absenders genügen wie bisher', () => {
    const t = findeMappen(
      `${BRIEF}\nTelefon 0541 123456`,
      [ORG],
      [{ id: 'o2', typId: 'org', werte: { name: 'Versicherung Muster AG', telefon: '0541 123456', ort: 'Beispielburg' } }],
    );
    assert.equal(t.length, 1);
    assert.ok(t[0].stark);
    assert.deepEqual(t[0].gruende, ['Name Versicherung Muster AG', 'Telefon 0541 123456']);
  });
});
