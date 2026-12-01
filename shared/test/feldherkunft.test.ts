/** Herkunft je Feld und Konfliktprüfung bei Updates (#1760, Teil 1 von #654). */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { feldHerkunft, fremdeFelder } from '../../shared/src/feldherkunft';
import type { Feld } from '../../shared/src/model';
import type { TypBild } from '../../shared/src/typvergleich';

const feld = (key: string, mehr: Partial<Feld> = {}) => ({ key, label: key, typ: 'text', ...mehr }) as Feld;
const bild = (...keys: string[]): TypBild => ({
  name: 'Niederlassung',
  beschreibung: '',
  titelVorlage: '',
  felder: keys.map((key) => ({ key, label: key, werte: {} })),
  register: [],
});
const typ = {
  id: 't1',
  paket: 'basis',
  felder: [feld('name'), feld('ort'), feld('kostenstelle'), feld('notiz'), feld('_sys', { system: true })],
};

describe('Herkunft je Feld (#1760)', () => {
  it('aus dem Paketstand: Paket, sonst selbst angelegt; Systemfelder ohne', () => {
    const h = feldHerkunft(typ, [{ id: 'basis', name: 'Basis', typStand: { t1: bild('name', 'ort') } }]);
    assert.deepEqual(h, {
      name: { art: 'paket', paket: 'basis', name: 'Basis' },
      ort: { art: 'paket', paket: 'basis', name: 'Basis' },
      kostenstelle: { art: 'selbst' },
      notiz: { art: 'selbst' },
    });
  });

  it('Feld aus einem anderen Paket (Nachtrag); hat auch das Ursprungspaket es im Stand, gehört es dem anderen', () => {
    const h = feldHerkunft(typ, [
      { id: 'basis', name: 'Basis', typStand: { t1: bild('name', 'ort') } },
      { id: 'filialen', name: 'Filialen', typStand: { t1: bild('kostenstelle', 'ort') } },
    ]);
    assert.equal(h?.kostenstelle.art === 'paket' && h.kostenstelle.name, 'Filialen');
    assert.equal(h?.ort.art === 'paket' && h.ort.name, 'Filialen');
    assert.equal(h?.name.art === 'paket' && h.name.name, 'Basis');
    assert.deepEqual(h?.notiz, { art: 'selbst' });
  });

  it('ohne Paketstand (eigener Typ, Installation vor #653): keine Herkunft', () => {
    assert.equal(feldHerkunft(typ, []), undefined);
    assert.equal(feldHerkunft(typ, [{ id: 'basis', name: 'Basis' }]), undefined);
    assert.equal(feldHerkunft(typ, [{ id: 'basis', name: 'Basis', typStand: { anderer: bild('name') } }]), undefined);
  });
});

describe('Konfliktprüfung beim Update (#1760)', () => {
  it('Felder des Pakets, die am Typ schon stehen, aber nicht in seinem Stand: fremd', () => {
    const paket = [{ key: 'name' }, { key: 'kostenstelle' }, { key: 'neu' }, { key: '_sys' }];
    assert.deepEqual([...fremdeFelder(paket, typ, bild('name', 'ort'))], ['kostenstelle']);
  });

  it('ohne Paketstand: keine Konflikte (Verhalten wie vor #653)', () => {
    assert.equal(fremdeFelder([{ key: 'kostenstelle' }], typ, undefined).size, 0);
  });
});
