/**
 * Mahnung (#1901): Mahnstufe nur aus der Überschrift, gemahnte Rechnung über Aussteller und Betrag.
 * Alle Briefe, Firmen, Nummern und Beträge sind erfunden (Personas Lena und Jonas Muster).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { gemahnteRechnungen, liesFeldErkennung, ueberschriftOption, vorschlaegeAus } from '../../shared/src/erkennung';
import type { Feld, Mappentyp } from '../../shared/src/model';

const OPTIONEN = ['keine', 'Erinnerung', '1. Mahnung', '2. Mahnung', 'Inkasso'];
const MAHNSTUFE = {
  key: 'mahnstufe',
  label: 'Mahnstufe',
  typ: 'auswahl',
  optionen: OPTIONEN,
  erkennung: liesFeldErkennung(
    {
      art: 'auswahl',
      ueberschrift: true,
      woerter: {
        jeOption: {
          Erinnerung: ['Zahlungserinnerung', 'Freundliche Erinnerung'],
          '1. Mahnung': ['1. Mahnung', 'Erste Mahnung', 'Mahnung'],
          '2. Mahnung': ['2. Mahnung', '3. Mahnung', 'Letzte Mahnung'],
          Inkasso: ['Inkasso'],
        },
      },
    },
    'auswahl',
    OPTIONEN,
  ),
} as Feld;
const RECHNUNG = {
  id: 'rechnung',
  felder: [{ key: 'von', label: 'Rechnungssteller', typ: 'referenz' }, { key: 'betrag', label: 'Betrag', typ: 'betrag' }, MAHNSTUFE],
} as unknown as Pick<Mappentyp, 'id' | 'felder'>;

const BRIEF = (titel: string, text = '') => `Abrechnungsdienst Beispiel GmbH · Postfach 1 · 01067 Musterstadt
Lena Muster
Lindenweg 4
01069 Musterstadt
                                         Musterstadt, 03.07.2025
${titel}
Sehr geehrte Frau Muster,
für die Behandlung von Mia Muster haben wir bisher keinen Zahlungseingang feststellen können.
${text}
offener Betrag: 186,42 €`;

describe('Mahnstufe aus der Überschrift (#1901)', () => {
  it('liesFeldErkennung: ueberschrift nur bei Auswahl', () => {
    assert.equal(MAHNSTUFE.erkennung?.ueberschrift, true);
    assert.equal(liesFeldErkennung({ ueberschrift: true }, 'text')?.ueberschrift, undefined);
  });

  it('Titel „1. Mahnung“, „Zahlungserinnerung“, „Betreff: 2. Mahnung“, „Inkasso“', () => {
    assert.equal(ueberschriftOption(MAHNSTUFE, BRIEF('1. Mahnung'))?.wert, '1. Mahnung');
    assert.equal(ueberschriftOption(MAHNSTUFE, BRIEF('Mahnung zur Rechnung 2025-0815'))?.wert, '1. Mahnung');
    assert.equal(ueberschriftOption(MAHNSTUFE, BRIEF('Zahlungserinnerung'))?.wert, 'Erinnerung');
    assert.equal(ueberschriftOption(MAHNSTUFE, BRIEF('Betreff: 2. Mahnung Rechnung 2025-0815'))?.wert, '2. Mahnung');
    assert.equal(ueberschriftOption(MAHNSTUFE, BRIEF('Letzte Mahnung vor Abgabe an das Inkasso'))?.wert, '2. Mahnung');
    const v = vorschlaegeAus({ felder: [MAHNSTUFE] } as Pick<Mappentyp, 'felder'>, BRIEF('1. Mahnung'));
    assert.equal(v.mahnstufe?.wert, '1. Mahnung');
    assert.equal(v.mahnstufe?.sicherheit, 'mittel');
    assert.match(v.mahnstufe?.fundstelle ?? '', /1\. Mahnung/);
  });

  it('nicht im Fließtext und nie über den Namen einer Option („keine“, „Erinnerung“)', () => {
    const rechnung = BRIEF(
      'Rechnung',
      'Bitte zahlen Sie bis zum 20.07.2025, sonst erhalten Sie eine Mahnung.\nkeine Erinnerung an Termine, keine Leistung ohne Inkasso-Hinweis.',
    );
    assert.equal(ueberschriftOption(MAHNSTUFE, rechnung), null);
    assert.equal(vorschlaegeAus({ felder: [MAHNSTUFE] } as Pick<Mappentyp, 'felder'>, rechnung).mahnstufe, undefined);
  });
});

describe('gemahnte Rechnung über Aussteller und Betrag (#1901)', () => {
  const m = (id: string, von: string, betrag: number, geaendert = '2025-06-01') => ({
    id,
    typId: 'rechnung',
    werte: { von, betrag: { betrag, waehrung: 'EUR' } },
    geaendert,
  });

  it('gleicher Aussteller und Betrag → Treffer mit Beleg „Betrag“; anderer Aussteller oder Betrag nicht', () => {
    const r = gemahnteRechnungen(
      BRIEF('1. Mahnung'),
      RECHNUNG,
      [m('a', 'dienst', 186.42), m('b', 'andere', 186.42), m('c', 'dienst', 99)],
      'dienst',
    );
    assert.deepEqual(
      r.map((x) => x.mappeId),
      ['a'],
    );
    assert.equal(r[0].sicherheit, 'mittel');
    assert.equal(r[0].belege[0].feld, 'Betrag');
    assert.equal(r[0].belege[0].wert, '186,42 €');
  });
});
