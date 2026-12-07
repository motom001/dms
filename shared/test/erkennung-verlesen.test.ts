/** Texterkennung (#1898): verlesene Daten auf Knicken. Briefe und Daten sind erfunden. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { findeAngaben, verleseneDaten } from '../../shared/src/erkennung';

const BRIEF = (datum: string, rest = '') => `Physiotherapie Beispiel · Am Markt 2 · 01067 Musterstadt
Lena Muster
Lindenweg 4
01069 Musterstadt
Rechnung
Rechnungsdatum: ${datum}
${rest}
Gesamtbetrag 42,50 €`;

describe('verlesene Daten (#1898)', () => {
  it('„14.0e.202s“ hinter „Rechnungsdatum:“ → 14.08.2025, unsicher', () => {
    assert.deepEqual(
      verleseneDaten(BRIEF('14.0e.202s')).map((x) => x.wert),
      ['2025-08-14'],
    );
    const d = findeAngaben(BRIEF('14.0e.202s')).datum;
    assert.equal(d?.wert, '2025-08-14');
    assert.equal(d?.sicherheit, 'niedrig');
    assert.equal(findeAngaben(BRIEF('O3.l1.2O26')).datum?.wert, '2026-11-03');
  });

  it('ein lesbares Datum mit Beschriftung geht vor; ohne Beschriftung, ungültig oder zu wenig Ziffern nie', () => {
    assert.equal(findeAngaben(BRIEF('14.08.2025', 'Datum: 1e.0e.202s')).datum?.wert, '2025-08-14');
    assert.deepEqual(verleseneDaten('Termin am 14.0e.202s'), []);
    assert.deepEqual(verleseneDaten('Datum: 34.0e.202s'), [], 'kein gültiges Datum');
    assert.deepEqual(verleseneDaten('Datum: se.Os.eSSs'), [], 'zu wenig echte Ziffern');
    assert.deepEqual(verleseneDaten('Datum: 14.08.2025'), [], 'lesbar – das findet alleDaten');
  });
});
