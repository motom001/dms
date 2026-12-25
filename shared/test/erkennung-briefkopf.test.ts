/**
 * Briefkopf gegen gefundene Organisation (#2472): Absenderzeile mit Komma, Firmennamen vergleichen, Name ohne Satzzeichen.
 * Alle Firmen, Anschriften und Nummern sind erfunden.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { briefkopfAus, findeAngaben, stammdatenAbweichungen, vergleicheFirma } from '../src/erkennung';
import type { Feld } from '../src/model';

describe('Absenderzeile mit Komma (#2472)', () => {
  const kopf = (zeile: string) => briefkopfAus(`${zeile}\nLena Muster\nLindenweg 4\n01234 Beispielort\n\nIhr Vertrag`);

  it('Firma, Straße und Ort – auch nur mit Postanschrift oder Postfach', () => {
    const { fundstelle, ...a } = kopf('Beispiel Versicherung AG, Postanschrift: 12345 Musterstadt')!;
    assert.deepEqual(a, { name: 'Beispiel Versicherung AG', plz: '12345', ort: 'Musterstadt', zeile: true });
    assert.equal(fundstelle, 'Beispiel Versicherung AG, Postanschrift: 12345 Musterstadt');
    const b = kopf('Muster Energie GmbH, Hafenstraße 12, 12345 Musterstadt')!;
    assert.deepEqual([b.name, b.strasse, b.hausnummer, b.plz], ['Muster Energie GmbH', 'Hafenstraße', '12', '12345']);
    const c = kopf('Muster, Beispiel & Partner GmbH, Postfach 10 20, 12345 Musterstadt')!;
    assert.deepEqual([c.name, c.strasse], ['Muster, Beispiel & Partner GmbH', 'Postfach 10 20']);
  });

  it('kein Briefkopf: Anschrift einer Person, Lieferadresse, Satz mit Kommas', () => {
    for (const zeile of [
      'Lena Muster, Lindenweg 4, 01234 Beispielort',
      'Lieferadresse: Muster GmbH, Hafenstraße 12, 12345 Musterstadt',
      'wir haben Ihren Vertrag bei der Muster GmbH, 12345 Musterstadt',
      'Muster GmbH, Hafenstraße 12, 12345 Musterstadt, Telefon 0123 456789',
    ])
      assert.equal(kopf(zeile), null, zeile);
  });
});

describe('Firmennamen vergleichen (#2472)', () => {
  it('Rechtsform, Satzzeichen, Kurzname und Kürzel sind kein Widerspruch', () => {
    assert.equal(vergleicheFirma('Beispiel Versicherung AG', 'Beispiel Versicherung,'), 'gleich');
    assert.equal(vergleicheFirma('Müller & Söhne GmbH & Co. KG', 'Mueller und Soehne'), 'gleich');
    assert.equal(vergleicheFirma('Beispiel Versicherungen', 'Beispiel Versicherung AG'), 'gleich');
    assert.equal(vergleicheFirma('Stadtwerke Musterstadt GmbH', 'Stadtwerke'), 'aehnlich');
    assert.equal(vergleicheFirma('Stadtwerke Musterstadt GmbH', 'SWM'), 'aehnlich');
    assert.equal(vergleicheFirma('Musterwerke AG', 'Muster Werke'), 'gleich');
    assert.equal(vergleicheFirma('GmbH', 'Muster AG'), 'aehnlich', 'ohne vergleichbares Wort nie ein Widerspruch');
  });
  it('Firmen desselben Konzerns sind verschieden', () => {
    assert.equal(vergleicheFirma('Beispiel Versicherung AG', 'Beispiel Lebensversicherung AG'), 'anders');
    assert.equal(vergleicheFirma('Beispiel Versicherung AG', 'Muster Krankenversicherung AG'), 'anders');
    assert.equal(vergleicheFirma('Muster24 AG', 'Muster-Nord Versicherung'), 'anders');
  });
});

describe('Stammdaten und Briefkopf (#2472)', () => {
  const typ = {
    felder: [
      { key: 'name', label: 'Name', typ: 'text' },
      { key: 'strasse', label: 'Straße', typ: 'text' },
      { key: 'plz', label: 'PLZ', typ: 'text' },
    ] as Feld[],
  };
  const a = findeAngaben('Beispiel Versicherung AG · Hafenstraße 12 · 12345 Musterstadt\n\nIhr Vertrag');
  const vergleiche = (werte: Record<string, string>) => stammdatenAbweichungen(typ, werte, a, { name: werte.name });

  it('bietet einen Namen mit Komma am Ende ohne es an', () => {
    const [x, ...rest] = vergleiche({ name: 'Beispiel Versicherung AG,', strasse: 'Hafenstraße 12', plz: '12345' });
    assert.deepEqual([x.art, x.hinterlegt, x.werte], ['name', 'Beispiel Versicherung AG,', { name: 'Beispiel Versicherung AG' }]);
    assert.equal(rest.length, 0);
    assert.deepEqual(vergleiche({ name: 'Beispiel Versicherung AG', strasse: 'Hafenstraße 12', plz: '12345' }), []);
    assert.deepEqual(vergleiche({ name: 'Muster Bank AG,' }), [], 'nur, wenn sie der Aussteller ist');
  });

  it('die Anschrift einer anderen Firma ist keine Abweichung', () => {
    assert.deepEqual(vergleiche({ name: 'Muster Krankenversicherung AG', strasse: 'Nordweg 1', plz: '54321' }), []);
    assert.equal(vergleiche({ name: 'Beispiel Versicherung', strasse: 'Nordweg 1', plz: '54321' })[0].art, 'anschrift');
  });
});
