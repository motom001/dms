/** Vorschläge in die verknüpfte Mappe (#1717): Eingabe, Prüfung am Mappentyp und was sich am Ziel ändern würde. Daten erfunden. */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { bereinigeUebernahme, uebernahmeProbleme, zielAbgleich } from '../src/uebernahme';
import type { Feld } from '../src/model';

const fahrzeugFelder: Feld[] = [
  { key: 'kennzeichen', label: 'Kennzeichen', typ: 'text' },
  { key: 'hu_faellig', label: 'Nächste HU', typ: 'datum', genauigkeit: 'monat' },
  { key: 'fin', label: 'FIN', typ: 'text' },
];
const zb1: Feld[] = [
  {
    key: 'fahrzeug',
    label: 'Fahrzeug',
    typ: 'referenz',
    zielTypen: ['typ-fahrzeug'],
    uebernehmen: { felder: { kennzeichen: 'kennzeichen', naechste_hu: 'hu_faellig' }, pruefen: { fin: 'fin' }, datum: 'ausgestellt' },
  },
  { key: 'kennzeichen', label: 'Kennzeichen', typ: 'text' },
  { key: 'naechste_hu', label: 'Nächste HU', typ: 'datum', genauigkeit: 'monat' },
  { key: 'fin', label: 'FIN', typ: 'text' },
  { key: 'ausgestellt', label: 'Ausgestellt am', typ: 'datum' },
];

describe('bereinigeUebernahme', () => {
  it('liest die lange und die kurze Form', () => {
    assert.deepEqual(bereinigeUebernahme({ kennzeichen: 'kennzeichen', 'x y': 'z' }), { felder: { kennzeichen: 'kennzeichen' } });
    assert.deepEqual(bereinigeUebernahme({ felder: { a: 'b' }, pruefen: { fin: 'fin' }, datum: ' ausgestellt ' }), {
      felder: { a: 'b' },
      pruefen: { fin: 'fin' },
      datum: 'ausgestellt',
    });
    assert.equal(bereinigeUebernahme({ pruefen: { fin: 'fin' } }), undefined, 'ohne Felder keine Angabe');
    assert.equal(bereinigeUebernahme(['a']), undefined);
  });
});

describe('uebernahmeProbleme', () => {
  const pruefe = (felder: Feld[]) => uebernahmeProbleme(felder, felder[0], () => fahrzeugFelder);
  it('passt: Verweis mit einem Ziel, Felder hier und dort, Datum hier', () => {
    assert.deepEqual(pruefe(zb1), []);
  });
  it('meldet fehlende oder unpassende Felder', () => {
    const anders = [
      { ...zb1[0], uebernehmen: { felder: { kennzeichen: 'hu_faellig', fehlt: 'fin' }, datum: 'kennzeichen' } },
      ...zb1.slice(1),
    ];
    assert.equal(pruefe(anders).length, 3);
    assert.equal(pruefe([{ ...zb1[0], zielTypen: ['a', 'b'] }, ...zb1.slice(1)]).length, 1);
  });
});

describe('zielAbgleich', () => {
  const u = zb1[0].uebernehmen!;
  it('leeres Zielfeld: Vorschlag; anderer Wert: Änderung mit altem Wert; gleicher Wert: nichts', () => {
    const r = zielAbgleich(
      u,
      { kennzeichen: 'AF-MW 714', naechste_hu: '2027-06-30', fin: 'VEL1K0T0000012345' },
      { kennzeichen: 'af-mw 714 ', hu_faellig: '2025-06-30' },
    );
    assert.deepEqual(r.aenderungen, [{ feld: 'hu_faellig', von: 'naechste_hu', wert: '2027-06-30', alt: '2025-06-30' }]);
    assert.deepEqual(zielAbgleich(u, { kennzeichen: 'AF-MW 714' }, {}).aenderungen, [
      { feld: 'kennzeichen', von: 'kennzeichen', wert: 'AF-MW 714', alt: null },
    ]);
  });
  it('Prüffeld warnt nur bei verschiedenen Werten, Leerzeichen und Bindestriche egal', () => {
    assert.deepEqual(zielAbgleich(u, { fin: 'VEL1K0T0000012345' }, { fin: 'VEL 1K0T-0000012345' }).pruefungen, []);
    assert.equal(zielAbgleich(u, { fin: 'VEL1K0T0000012345' }, { fin: 'WVW1K0T0000099999' }).pruefungen.length, 1);
    assert.deepEqual(zielAbgleich(u, { fin: 'VEL1K0T0000012345' }, {}).pruefungen, [], 'leer am Ziel: nichts zu prüfen');
  });
});
