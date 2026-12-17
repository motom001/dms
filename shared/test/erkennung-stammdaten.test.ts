/**
 * Stammdatenabgleich (#1555): Abweichungen zwischen Dokument und verknüpfter Mappe – IBAN, USt-IdNr., Anschrift, Nummern.
 * Nur eingebaute Erkennung. Firmen, Anschriften und Nummern sind erfunden (IBAN mit gültiger Prüfziffer, kein echtes Konto).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { findeAngaben, stammdatenAbweichungen } from '../src/erkennung';
import type { Feld } from '../src/model';

const ORG = {
  felder: [
    { key: 'name', label: 'Name', typ: 'text' },
    { key: 'iban', label: 'IBAN', typ: 'text' },
    { key: 'ustid', label: 'USt-IdNr.', typ: 'text' },
    { key: 'strasse', label: 'Straße', typ: 'text' },
    { key: 'hausnummer', label: 'Hausnummer', typ: 'text' },
    { key: 'plz', label: 'PLZ', typ: 'text' },
    { key: 'ort', label: 'Ort', typ: 'text' },
    { key: 'kundennummer', label: 'Kundennummer', typ: 'text' },
  ] as Feld[],
};
const HINTERLEGT = {
  name: 'Stadtwerke Beispielstadt GmbH',
  iban: 'DE02 1203 0000 0000 2020 51',
  ustid: 'DE123456789',
  strasse: 'Hafenstraße',
  hausnummer: '12',
  plz: '12345',
  ort: 'Beispielstadt',
  kundennummer: '4711-0815',
};
const brief = (o: { iban?: string; ustid?: string; anschrift?: string; kunde?: string } = {}) =>
  findeAngaben(`Stadtwerke Beispielstadt GmbH · ${o.anschrift ?? 'Hafenstraße 12 · 12345 Beispielstadt'}

Lena Muster
Lindenweg 4
01234 Beispielort

Rechnung Nr. R-2026-0815
Kundennummer: ${o.kunde ?? '4711-0815'}
Datum: 03.11.2026

Bitte überweisen Sie 84,20 € auf unser Konto
IBAN ${o.iban ?? 'DE02 1203 0000 0000 2020 51'}
USt-IdNr. ${o.ustid ?? 'DE123456789'}`);
const name = HINTERLEGT.name;

describe('Stammdatenabgleich (#1555)', () => {
  it('alles wie hinterlegt: kein Hinweis', () => {
    assert.deepEqual(stammdatenAbweichungen(ORG, HINTERLEGT, brief(), { name }), []);
  });

  it('neue IBAN: Hinweis mit beiden Werten und dem Wert zum Übernehmen – Leerzeichen zählen nicht', () => {
    const a = stammdatenAbweichungen(ORG, HINTERLEGT, brief({ iban: 'DE89 3704 0044 0532 0130 00' }), { name });
    assert.equal(a.length, 1);
    assert.equal(a[0].art, 'iban');
    assert.equal(a[0].hinterlegt, 'DE02 1203 0000 0000 2020 51');
    assert.equal(a[0].imDokument, 'DE89 3704 0044 0532 0130 00');
    assert.deepEqual(a[0].werte, { iban: 'DE89 3704 0044 0532 0130 00' });
    assert.deepEqual(stammdatenAbweichungen(ORG, { ...HINTERLEGT, iban: 'DE02120300000000202051' }, brief(), { name }), []);
  });

  it('die eigene IBAN des Haushalts zählt nicht; ohne hinterlegte IBAN kein Hinweis', () => {
    const eigene = new Set(['DE89370400440532013000']);
    assert.deepEqual(
      stammdatenAbweichungen(ORG, HINTERLEGT, brief({ iban: 'DE89 3704 0044 0532 0130 00' }), { name, eigeneIbans: eigene }),
      [],
    );
    assert.deepEqual(
      stammdatenAbweichungen(ORG, { ...HINTERLEGT, iban: '' }, brief({ iban: 'DE89 3704 0044 0532 0130 00' }), { name }),
      [],
    );
  });

  it('andere USt-IdNr., Anschrift und Kundennummer', () => {
    const a = stammdatenAbweichungen(
      ORG,
      HINTERLEGT,
      brief({ ustid: 'DE987654321', anschrift: 'Am Markt 3 · 12347 Beispielstadt', kunde: '9999-1234' }),
      { name },
    );
    assert.deepEqual(
      a.map((x) => x.art),
      ['ustid', 'anschrift', 'nummer'],
    );
    const anschrift = a.find((x) => x.art === 'anschrift')!;
    assert.deepEqual(anschrift.werte, { strasse: 'Am Markt', hausnummer: '3', plz: '12347', ort: 'Beispielstadt' });
    assert.equal(a.find((x) => x.art === 'nummer')!.imDokument, '9999-1234');
  });

  it('„Str.“ und „Straße“ gelten als gleich', () => {
    assert.deepEqual(stammdatenAbweichungen(ORG, HINTERLEGT, brief({ anschrift: 'Hafenstr. 12 · 12345 Beispielstadt' }), { name }), []);
  });
});
