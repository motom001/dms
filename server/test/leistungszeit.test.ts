/**
 * Leistungsdatum einer Rechnung (#1905): Erkennungsart `leistungszeit` liest Tag, Zeitraum oder Monat hinter einer
 * Beschriftung in ein Textfeld – aus dem Text und aus der E-Rechnung. Texte sind erfunden.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { type ERechnung, vorschlaegeAusERechnung } from '../../shared/src/erechnung';
import { vorschlaegeAus } from '../../shared/src/erkennung';
import type { Feld } from '../../shared/src/model';

const FELDER = [
  { key: 'datum', label: 'Rechnungsdatum', typ: 'datum', erkennung: { art: 'datum' } },
  { key: 'leistungsdatum', label: 'Leistungsdatum', typ: 'text', maxLen: 80, erkennung: { art: 'leistungszeit' } },
] as Feld[];
const lies = (zeilen: string) =>
  vorschlaegeAus({ felder: FELDER }, `Malerbetrieb Beispiel\nRechnung R-2026-117\nDatum: 02.12.2026\n${zeilen}\nGesamtbetrag 119,00 €`)
    .leistungsdatum?.wert;

describe('Leistungsdatum (#1905)', () => {
  it('Tag, Zeitraum und Monat hinter der Beschriftung', () => {
    for (const [text, wert] of [
      ['Leistungsdatum: 14.11.2026', '14.11.2026'],
      ['Lieferdatum 3.11.26', '03.11.2026'],
      ['Liefer-/Leistungsdatum: 14.11.2026', '14.11.2026'],
      ['Liefer- und Leistungsdatum: 14.11.2026', '14.11.2026'],
      ['Lieferdatum/Leistungsdatum: 14.11.2026', '14.11.2026'],
      ['Datum der Leistung: 2026-11-14', '14.11.2026'],
      ['Leistungsdatum\n14.11.2026', '14.11.2026'],
      ['Leistungszeitraum: 01.11.2026 - 30.11.2026', '01.11.2026 – 30.11.2026'],
      ['Leistungszeitraum vom 01.11. bis 30.11.2026', '01.11.2026 – 30.11.2026'],
      ['Abrechnungszeitraum 01.01.2026 bis 31.12.2026', '01.01.2026 – 31.12.2026'],
      ['Leistungszeitraum: November 2026', 'November 2026'],
      ['Leistungsmonat 11/2026', '11/2026'],
      ['Die Arbeiten wurden ausgeführt im November 2026', 'November 2026'],
      ['Date of supply: 14.11.2026', '14.11.2026'],
    ])
      assert.equal(lies(text), wert, text);
  });

  it('„entspricht Rechnungsdatum“ zählt als Angabe, in beiden Richtungen', () => {
    for (const text of [
      'Leistungsdatum entspricht Rechnungsdatum',
      'Das Leistungsdatum entspricht dem Rechnungsdatum.',
      'Rechnungsdatum entspricht Lieferdatum',
      'Leistungsdatum = Rechnungsdatum',
      'Lieferdatum: siehe Rechnungsdatum',
    ])
      assert.equal(lies(text), 'wie Rechnungsdatum', text);
  });

  it('nichts, was kein Leistungsdatum ist', () => {
    for (const text of [
      '',
      'Lieferschein 4711 vom 14.11.2026',
      'Voraussichtliches Lieferdatum: 14.12.2026',
      'Leistungsdatum: 31.02.2026',
      'Rechnungsdatum Leistungsdatum Kundennummer\n02.12.2026 14.11.2026 4711',
      'Lieferdatum siehe Lieferschein',
    ])
      assert.equal(lies(text), undefined, text);
  });

  it('E-Rechnung: Zeitraum, sonst tatsächliches Lieferdatum', () => {
    const er = (x: Partial<ERechnung>): ERechnung => ({
      syntax: 'cii',
      gutschrift: false,
      waehrung: 'EUR',
      verkaeufer: {},
      kaeufer: {},
      positionen: [],
      datum: '2026-12-02',
      ...x,
    });
    const wert = (x: Partial<ERechnung>) => vorschlaegeAusERechnung({ felder: FELDER }, er(x)).leistungsdatum?.wert;
    assert.equal(wert({ leistungVon: '2026-11-01', leistungBis: '2026-11-30' }), '01.11.2026 – 30.11.2026');
    assert.equal(wert({ lieferdatum: '2026-11-14' }), '14.11.2026');
    assert.equal(wert({}), undefined);
  });
});
