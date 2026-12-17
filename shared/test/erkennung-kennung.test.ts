/**
 * Erkennung nach Feldkennung (#1717): Werte neben und unter amtlichen Kennungen. Die Texte sind Fahrzeugscheine aus dem
 * Demo-Satz (dms-grundlagen, Block zb1), als PDF gedruckt und mit `pdftotext -layout` gelesen – Spalten über Leerzeichen.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { liesFeldErkennung, teilVon, vorschlaegeAus, wertBeiKennung } from '../src/erkennung';
import type { Feld } from '../src/model';

const ZB1 = readFileSync(new URL('./erkennung-kennung-zb1.txt', import.meta.url), 'utf8');
/** Oldtimer mit H-Kennzeichen: viele leere Kästchen. */
const ZB1_LEER = readFileSync(new URL('./erkennung-kennung-zb1-leer.txt', import.meta.url), 'utf8');
const ALLE = new Set([
  'A',
  'B',
  '2.1',
  '2.2',
  'E',
  '3',
  '4',
  'J',
  'D.1',
  '12',
  '13',
  'K',
  '6',
  '16',
  '17',
  '22',
  'P.2/P.4',
  'P.3',
  '14',
  'O.1',
  '15.1',
  'I',
  'X',
]);
const wert = (text: string, k: string, o: Parameters<typeof wertBeiKennung>[2] = {}) => {
  const r = wertBeiKennung(text, [k], { bekannt: ALLE, ...o });
  return r && r !== 'leer' ? r.wert : r;
};

describe('wertBeiKennung', () => {
  it('liest Werte unter der Kennung in ihrer Spalte', () => {
    assert.equal(wert(ZB1, 'B'), '14.06.2019');
    assert.equal(wert(ZB1, '2.1'), '9911');
    assert.equal(wert(ZB1, '2.2'), 'KCA00012 4');
    assert.equal(wert(ZB1, 'E'), 'VEL1K0T0000012345');
    assert.equal(wert(ZB1, 'P.2/P.4'), '85/6000');
    assert.equal(wert(ZB1, 'P.3'), 'Benzin');
    assert.equal(wert(ZB1, '14'), 'EURO 6');
  });
  it('nimmt „K“ als Kennung, nicht den Wert „K“ in Feld 17', () => {
    assert.equal(wert(ZB1, 'K'), 'e9*2007/46*0412*05');
    assert.equal(wert(ZB1, '17'), 'K');
  });
  it('überspringt die Beschreibung neben der Kennung und nimmt den Wert nach einem Doppelpunkt', () => {
    assert.equal(wert(ZB1, 'A'), 'AF-MW 714');
    assert.equal(wert(ZB1, 'X'), '06.23');
    assert.equal(wert(ZB1, 'I', { passt: (w) => /^\d\d\.\d\d\.\d{4}$/.test(w) }), '09.03.2022');
  });
  it('liest einen langen Wert ohne Nachbarn ganz (Feld 22)', () => {
    assert.equal(wert(ZB1, '22'), 'O.1: 1500 BIS 12% STEIG.*DATUM ZUR EMISSIONSKLASSE: 14.06.2019*');
  });
  it('meldet leere Kästchen als leer – Strich, leer oder gleich die nächste Reihe', () => {
    assert.equal(wert(ZB1, '12'), 'leer');
    assert.equal(wert(ZB1_LEER, 'K'), 'leer');
    assert.equal(wert(ZB1_LEER, '14'), 'leer');
    assert.equal(wert(ZB1_LEER, 'O.1'), 'leer');
  });
  it('ohne Kennung im Text: null', () => {
    assert.equal(wertBeiKennung('Rechnung Nr. 4711 vom 03.04.2026', ['P.3'], { bekannt: ALLE }), null);
  });
});

describe('teilVon', () => {
  it('teilt an „/“, sonst an Leerzeichen', () => {
    assert.equal(teilVon('85/6000', 1), '85');
    assert.equal(teilVon('85/6000', 2), '6000');
    assert.equal(teilVon('KCA00012 4', 1), 'KCA00012');
    assert.equal(teilVon('KCA00012 4', 3), '');
    assert.equal(teilVon('KCA00012 4', undefined), 'KCA00012 4');
  });
});

describe('liesFeldErkennung – kennung', () => {
  it('liest Kennung als Liste und den Teil nur mit Kennung', () => {
    assert.deepEqual(liesFeldErkennung({ kennung: 'K' }, 'text'), { kennung: ['K'] });
    assert.deepEqual(liesFeldErkennung({ kennung: ['0.2', '0.2.1', '0.2'], teil: 2 }, 'text'), { kennung: ['0.2', '0.2.1'], teil: 2 });
    assert.deepEqual(liesFeldErkennung({ teil: 2 }, 'text'), {});
    assert.deepEqual(liesFeldErkennung({ kennung: 'mit Leerzeichen', teil: 0 }, 'text'), {});
    assert.deepEqual(liesFeldErkennung({ kennung: 'B' }, 'referenz'), {});
  });
});

describe('vorschlaegeAus mit Feldkennungen', () => {
  const feld = (key: string, typ: Feld['typ'], kennung: string, x: Partial<Feld> = {}, teil?: number): Feld => ({
    key,
    label: key,
    typ,
    erkennung: { kennung: [kennung], ...(teil ? { teil } : {}) },
    ...x,
  });
  const typ = {
    name: 'Zulassungsbescheinigung Teil I',
    felder: [
      feld('kennzeichen', 'text', 'A'),
      feld('erstzulassung', 'datum', 'B'),
      feld('ausgestellt', 'datum', 'I'),
      feld('hsn', 'text', '2.1'),
      feld('tsn', 'text', '2.2', {}, 1),
      feld('fin', 'text', 'E'),
      feld('kw', 'zahl', 'P.2/P.4', {}, 1),
      feld('kraftstoff', 'auswahl', 'P.3', { optionen: ['Benzin', 'Diesel', 'Elektro'] }),
      feld('typgenehmigung', 'text', 'K'),
      feld('anhaengelast', 'zahl', '12'),
    ],
  };
  it('füllt die Felder sicher aus ihren Kästchen', () => {
    const v = vorschlaegeAus(typ, ZB1);
    const w = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x.wert]));
    assert.deepEqual(w, {
      kennzeichen: 'AF-MW 714',
      erstzulassung: '2019-06-14',
      ausgestellt: '2022-03-09',
      hsn: '9911',
      tsn: 'KCA00012',
      fin: 'VEL1K0T0000012345',
      kw: 85,
      kraftstoff: 'Benzin',
      typgenehmigung: 'e9*2007/46*0412*05',
    });
    assert.ok(Object.values(v).every((x) => x.sicherheit === 'hoch'));
  });
  it('nutzt die Kennungen nicht, wenn der Text nicht zum Typ gehört', () => {
    const v = vorschlaegeAus(typ, ZB1, undefined, { kennungen: false });
    assert.notEqual(v.typgenehmigung?.wert, 'e9*2007/46*0412*05');
  });
});
