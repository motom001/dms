/**
 * Steuerangaben einer Rechnung (#1905): Steuernummer und Hinweise auf Befreiung, Umkehr der Steuerschuld und
 * Kleinunternehmer; Erkennungsart `steuerangabe` füllt ein Feld mit allem, was gefunden wurde. Texte sind erfunden.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { findeAngaben, findeSteuerangaben, steuerangabeWert, vorschlaegeAus } from '../../shared/src/erkennung';

const werte = (text: string) => findeSteuerangaben(text).map((f) => f.wert);
const feld = (text: string) => {
  const v = vorschlaegeAus(
    {
      felder: [{ key: 'gefundene_steuerangabe', label: 'Gefundene Steuerangabe', typ: 'text', erkennung: { art: 'steuerangabe' } }],
    },
    text,
  );
  return v.gefundene_steuerangabe?.wert ?? null;
};

describe('Steuerangaben (#1905)', () => {
  it('Steuernummer nur mit Beschriftung, in den üblichen Schreibweisen', () => {
    assert.deepEqual(werte('Malerbetrieb Beispiel · Steuernummer: 123/456/78901'), ['steuernummer: 123/456/78901']);
    assert.deepEqual(werte('St.-Nr. 12/345/67890'), ['steuernummer: 12/345/67890']);
    assert.deepEqual(werte('StNr 2181508150'), ['steuernummer: 2181508150']);
    assert.deepEqual(werte('USt-Nr.: 123 / 4567 / 8901'), ['steuernummer: 123/4567/8901']);
    assert.deepEqual(werte('Steuer-Nr. 123/456/78901 und nochmal Steuernummer 123/456/78901'), ['steuernummer: 123/456/78901']);
    // Ohne Beschriftung, eine USt-IdNr. oder ein Aktenzeichen ist keine Steuernummer.
    assert.deepEqual(werte('Aktenzeichen 123/456/78901'), []);
    assert.deepEqual(werte('USt-IdNr. DE123456789'), []);
    assert.deepEqual(werte('Kundennummer 1234567890'), []);
  });

  it('Hinweise auf Befreiung, Umkehr der Steuerschuld und Kleinunternehmer', () => {
    assert.deepEqual(werte('Steuerschuldnerschaft des Leistungsempfängers'), ['reverse-charge']);
    assert.deepEqual(werte('Reverse Charge – VAT to be paid by the recipient'), ['reverse-charge']);
    assert.deepEqual(werte('Gemäß § 13b UStG schuldet der Leistungsempfänger die Steuer.'), ['reverse-charge']);
    assert.deepEqual(werte('Kein Ausweis der Umsatzsteuer, da Kleinunternehmer gemäß § 19 UStG.'), ['kleinunternehmer']);
    assert.deepEqual(werte('Umsatzsteuerfrei nach § 4 Nr. 14 UStG'), ['befreiung']);
    assert.deepEqual(werte('Die Leistung ist steuerfrei.'), ['befreiung']);
    assert.deepEqual(werte('Steuerfreie innergemeinschaftliche Lieferung'), ['befreiung']);
  });

  it('Umsatzsteuersätze: vor oder hinter dem Wort, höchster zuerst, nie Versicherungsteuer oder 0 %', () => {
    assert.deepEqual(werte('zzgl. 19 % MwSt. 19,00 €'), ['satz: 19']);
    assert.deepEqual(werte('MwSt. 7% 1,40\nMwSt. 19% 24,70'), ['satz: 19', 'satz: 7']);
    assert.deepEqual(werte('Umsatzsteuer (19,0 %): 38,00 €'), ['satz: 19']);
    assert.deepEqual(werte('inkl. 19 % gesetzlicher USt'), ['satz: 19']);
    assert.deepEqual(werte('inkl. 19 % Versicherungsteuer'), []);
    assert.deepEqual(werte('0 % USt'), []);
    assert.deepEqual(werte('3 % Skonto bei Zahlung in 8 Tagen'), []);
    assert.equal(feld('Steuernummer 12/345/67890\n19 % USt 19,00 €'), 'steuernummer: 12/345/67890; satz: 19');
  });

  it('Feldwert: USt-IdNr., Steuernummer, Hinweise – in fester Reihenfolge, sonst nichts', () => {
    const text = [
      'Elektro Beispiel GmbH, Musterweg 1, 12345 Musterstadt',
      'Rechnung Nr. 2026-117 vom 03.11.2026',
      'Gemäß § 13b UStG schuldet der Leistungsempfänger die Umsatzsteuer.',
      'Steuernummer 123/456/78901 · USt-IdNr. DE123456789',
    ].join('\n');
    assert.equal(feld(text), 'ustid: DE123456789; steuernummer: 123/456/78901; reverse-charge');
    assert.equal(feld('Rechnung\nSteuernummer 12/345/67890\nGesamt 119,00 €'), 'steuernummer: 12/345/67890');
    assert.equal(feld('Rechnung\nGesamt 119,00 €'), null);
    assert.equal(steuerangabeWert(findeAngaben('Bitte zahlen').ustids, []), null);
  });

  it('ohne Art kein Wert: Ein Feld ohne erkennung.art „steuerangabe“ bekommt ihn nicht', () => {
    const v = vorschlaegeAus({ felder: [{ key: 'notiz', label: 'Notiz', typ: 'text', erkennung: {} }] }, 'Steuernummer 123/456/78901');
    assert.notEqual(v.notiz?.wert, 'steuernummer: 123/456/78901');
  });
});
