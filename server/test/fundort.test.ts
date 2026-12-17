/** Fundort je Art der Erkennung (#1716): Rangfolge zwischen sonst gleich guten Treffern. Alle Angaben sind erfunden. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Feld } from '../../shared/src/model';
import { findeAngaben, fundortPunkte, seitenlage, vorschlaegeAus } from '../../shared/src/erkennung';

const feld = (key: string, label: string, typ: Feld['typ'], x: Partial<Feld> = {}): Feld => ({ key, label, typ, ...x });
const fuell = (n: number, wort = 'Inhalt') => Array.from({ length: n }, (_, i) => `${wort} ${i + 1}`);

describe('Fundort (#1716)', () => {
  it('Lage: Seite, Höhe, Fußzeile und Erläuterungen (nur bis zum Ende ihrer Seite)', () => {
    const seite1 = ['Kopf', ...fuell(20), 'Hinweise', 'klein', 'Fuß 1', 'Fuß 2'].join('\n');
    const seite2 = ['Oben', ...fuell(3)].join('\n');
    const text = `${seite1}\f${seite2}`;
    const lage = seitenlage(text);
    assert.deepEqual(lage(0), { seite: 1, seiten: 2, y: 0, fuss: false, erlaeuterung: false });
    assert.equal(lage(text.indexOf('klein')).erlaeuterung, true);
    assert.equal(lage(text.indexOf('Fuß 2')).fuss, true);
    const oben = lage(text.indexOf('Oben'));
    assert.deepEqual(oben, { seite: 2, seiten: 2, y: 0, fuss: false, erlaeuterung: false });
    assert.equal(fundortPunkte(oben, 'ende'), 0.25);
    assert.equal(fundortPunkte(lage(text.indexOf('Inhalt 3')), 'kopf'), 0.5);
    assert.equal(fundortPunkte(lage(text.indexOf('klein')), 'kopf'), -1);
    assert.equal(fundortPunkte(lage(text.indexOf('klein')), 'ueberall'), 0);
  });

  it('Betrag: der Gesamtbetrag unten auf der letzten Seite, nicht der größere unter „Hinweise“', () => {
    const text = [
      'Rechnung Nr. R-1',
      ...fuell(6, 'Position'),
      'Gesamtbetrag 84,20 €',
      'Hinweise',
      'Gesamtbetrag bei Ratenzahlung 999,00 €',
    ].join('\n');
    assert.equal(findeAngaben(text).betrag?.wert.betrag, 84.2);
  });

  it('Nummer: von zwei beschrifteten Stellen die oben auf Seite 1; mit fundort „ende“ die auf der letzten Seite', () => {
    const text = ['Kundennummer: K-100', ...fuell(5)].join('\n') + '\f' + [...fuell(5), 'Kundennummer: K-200'].join('\n');
    const typ = (x: Partial<Feld> = {}) => ({
      felder: [feld('kundennummer', 'Kundennummer', 'text', { erkennung: { art: 'nummer' as const }, ...x })],
    });
    assert.equal(vorschlaegeAus(typ(), text).kundennummer?.wert, 'K-100');
    assert.equal(vorschlaegeAus(typ({ erkennung: { art: 'nummer', fundort: 'ende' } }), text).kundennummer?.wert, 'K-200');
  });

  it('Auswahl: eine Option unter „Erläuterungen“ zählt weniger als eine spätere im Inhalt', () => {
    const text =
      ['Erläuterungen', 'Sie können jederzeit in ein Tagesgeld wechseln.', '', ''].join('\n') +
      '\f' +
      ['Ihr Girokonto', ...fuell(3)].join('\n');
    const typ = { felder: [feld('art', 'Art', 'auswahl', { optionen: ['Girokonto', 'Tagesgeld'], erkennung: { art: 'auswahl' } })] };
    assert.equal(vorschlaegeAus(typ, text).art?.wert, 'Girokonto');
  });
});
