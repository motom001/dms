/**
 * Felder für mehrere Mappen ändern (#1414): „dasselbe Feld“ über Mappentypen hinweg, welche Felder nie angeboten werden,
 * der neue Wert je Modus, das Recht und welche Automatisierungen eine Änderung auslöst.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { betroffeneAutomatisierungen, darfMehrereAendern, gemeinsameFelder, nachAussen, neuerWert } from '../src/mehrere-aendern';
import type { Feld, Mappentyp } from '../src/model';
import type { Automatisierung } from '../src/automatisierung';

const typ = (id: string, felder: Feld[], system?: Mappentyp['system']) => ({ id, name: id, felder, system }) as unknown as Mappentyp;

describe('Felder für mehrere Mappen ändern (#1414)', () => {
  it('dasselbe Feld: Kennung, Feldart, Verweisziel und Werteliste – nicht der Name', () => {
    const rechnung = typ('rechnung', [
      { key: 'kostenstelle', label: 'Kostenstelle', typ: 'text' },
      { key: 'partner', label: 'Partner', typ: 'referenz', zielTypen: ['org'] },
      { key: 'stand', label: 'Stand', typ: 'auswahl', optionen: ['offen', 'bezahlt'] },
      { key: 'notiz', label: 'Notiz', typ: 'langtext' },
      { key: 'nr', label: 'Nummer', typ: 'text', eindeutig: true },
      { key: 'kennwort', label: 'Kennwort', typ: 'passwort' },
    ]);
    const vertrag = typ('vertrag', [
      { key: 'kostenstelle', label: 'Kostenträger', typ: 'text' },
      { key: 'partner', label: 'Partner', typ: 'referenz', zielTypen: ['person'] },
      { key: 'stand', label: 'Stand', typ: 'auswahl', optionen: ['bezahlt', 'offen'] },
      { key: 'bemerkung', label: 'Notiz', typ: 'langtext' },
      { key: 'nr', label: 'Nummer', typ: 'text', eindeutig: true },
      { key: 'kennwort', label: 'Kennwort', typ: 'passwort' },
    ]);
    assert.deepEqual(
      gemeinsameFelder([rechnung, vertrag]).map((f) => f.key),
      ['kostenstelle', 'stand'],
      'anderes Verweisziel, nur gleicher Name, eindeutig und Passwort fallen weg; Reihenfolge der Werte egal',
    );
    assert.deepEqual(
      gemeinsameFelder([rechnung]).map((f) => f.key),
      ['kostenstelle', 'partner', 'stand', 'notiz'],
    );
    assert.deepEqual(gemeinsameFelder([]), []);
    const anders = typ('x', [{ key: 'stand', label: 'Stand', typ: 'auswahl', optionen: ['offen'] }]);
    assert.deepEqual(gemeinsameFelder([rechnung, anders]), [], 'andere Werteliste');
  });

  it('nie: Systemfelder, berechnete Felder, geschützte Felder', () => {
    const t = typ('t', [
      { key: 'a', label: 'A', typ: 'text', system: true },
      { key: 'b', label: 'B', typ: 'zahl', berechnetVon: 'paket' },
      { key: 'c', label: 'C', typ: 'text' },
    ]);
    assert.deepEqual(
      gemeinsameFelder([t]).map((f) => f.key),
      ['c'],
    );
    const post = typ('post', [{ key: 'kanal', label: 'Kanal', typ: 'auswahl', optionen: ['Scan'] }], 'post');
    assert.deepEqual(gemeinsameFelder([post]), [], 'Kanal der Post ist geschützt');
  });

  it('neuer Wert je Modus: nur leere füllen, überschreiben, leeren', () => {
    assert.equal(neuerWert('leere', '', 'A'), 'A');
    assert.equal(neuerWert('leere', 'B', 'A'), undefined, 'gesetzt bleibt');
    assert.equal(neuerWert('ueberschreiben', 'B', 'A'), 'A');
    assert.equal(neuerWert('ueberschreiben', 'A', 'A'), undefined, 'schon so');
    assert.equal(neuerWert('leeren', 'B', 'A'), null);
    assert.equal(neuerWert('leeren', null, 'A'), undefined, 'schon leer');
  });

  it('Recht: Gesamte Verwaltung oder eine Rolle mit dem Recht; nie ein Konto, das kein Mensch ist', () => {
    const mit = { werte: { mehrere_aendern: true } };
    const ohne = { werte: { name: 'Mitglied' } };
    assert.equal(darfMehrereAendern({ verwaltung: ['*'] }, []), true);
    assert.equal(darfMehrereAendern({ verwaltung: ['sicherung'] }, [ohne]), false, 'ein Bereich der Verwaltung reicht nicht');
    assert.equal(darfMehrereAendern({ verwaltung: [] }, [ohne, mit]), true);
    assert.equal(darfMehrereAendern({ verwaltung: ['*'], art: 'dienst' }, [mit]), false);
    assert.equal(darfMehrereAendern(null, [mit]), false);
  });

  it('betroffene Automatisierungen: „Mappe gespeichert“ für Typ und Feld, „Datum erreicht“ an diesem Feld', () => {
    const a = (id: string, wenn: unknown, x: Partial<Automatisierung> = {}) =>
      ({ id, name: id, aktiv: true, angehalten: null, wenn, dann: [], sonst: [], ...x }) as unknown as Automatisierung;
    const liste = [
      a('alle', { art: 'mappe.geaendert' }),
      a('typ', { art: 'mappe.geaendert', typ: 'rechnung' }),
      a('anderer-typ', { art: 'mappe.geaendert', typ: 'vertrag' }),
      a('feld', { art: 'mappe.geaendert', typ: 'rechnung', felder: ['kostenstelle'] }),
      a('anderes-feld', { art: 'mappe.geaendert', typ: 'rechnung', felder: ['betrag'] }),
      a('aus', { art: 'mappe.geaendert' }, { aktiv: false }),
      a('datum', { art: 'datum', typ: 'rechnung', feld: 'kostenstelle', vorlauf: 3 }),
      a('angelegt', { art: 'mappe.angelegt' }),
    ];
    assert.deepEqual(
      betroffeneAutomatisierungen(liste, 'rechnung', 'kostenstelle').map((x) => x.id),
      ['alle', 'typ', 'feld', 'datum'],
    );
    assert.equal(nachAussen(a('m', {}, { dann: [{ id: '1', art: 'email', an: [], betreff: '', text: '' }] })), true);
    assert.equal(nachAussen(a('m', {}, { dann: [{ id: '1', art: 'stopp' }] })), false);
  });
});
