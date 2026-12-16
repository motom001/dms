/** Texterkennung (#1898): verlesene Daten auf Knicken. Briefe und Daten sind erfunden. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { findeAngaben, nummerHinterWort, nummernGeglaettet, verleseneDaten, vorschlaegeAus } from '../../shared/src/erkennung';
import type { Feld } from '../../shared/src/model';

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

describe('verlesene Fälligkeit neben der Bezeichnung (#1898)', () => {
  const felder: Feld[] = [
    { key: 'rechnungsdatum', label: 'Rechnungsdatum', typ: 'datum', erkennung: {} },
    { key: 'faellig_am', label: 'Fällig am', typ: 'datum', erkennung: {} },
  ];
  const heute = new Date(Date.UTC(2026, 7, 20));

  it('„Fällig am 3l.0e.2026“ → 31.08.2026, unsicher', () => {
    const v = vorschlaegeAus({ felder }, BRIEF('14.08.2026', 'Fällig am 3l.0e.2026'), undefined, { heute });
    assert.equal(v.faellig_am?.wert, '2026-08-31');
    assert.equal(v.faellig_am?.sicherheit, 'niedrig');
  });

  it('ein lesbares Datum neben der Bezeichnung bleibt „wahrscheinlich“', () => {
    const v = vorschlaegeAus({ felder }, BRIEF('14.08.2026', 'Fällig am 31.08.2026'), undefined, { heute });
    assert.equal(v.faellig_am?.wert, '2026-08-31');
    assert.equal(v.faellig_am?.sicherheit, 'mittel');
  });
});

describe('Nummern auf Knicken (#1898)', () => {
  it('verlesene Ziffern in einer Ziffernfolge werden Ziffern – Wörter und kurze Folgen bleiben', () => {
    assert.equal(nummernGeglaettet('Rechnungsnummer: 12345678O9'), 'Rechnungsnummer: 1234567809');
    assert.equal(nummernGeglaettet('Nr. l234567890'), 'Nr. 1234567890');
    assert.equal(nummernGeglaettet('Oslo 1O1 Olli'), 'Oslo 1O1 Olli', 'zu kurz oder ohne Ziffern');
    assert.equal(nummernGeglaettet('12OOO45'), '12OOO45', 'mehr als zwei verlesene Zeichen');
    assert.equal(nummernGeglaettet('R-2026-0042'), 'R-2026-0042');
  });

  it('„Rechnungsnummer: 12345678O9“ → 1234567809, nur „wahrscheinlich“', () => {
    const n = findeAngaben(BRIEF('14.08.2026', 'Rechnungsnummer: 12345678O9')).nummern.find((x) => x.label === 'Rechnungsnummer');
    assert.equal(n?.wert, '1234567809');
    assert.equal(n?.sicherheit, 'mittel');
    const lesbar = findeAngaben(BRIEF('14.08.2026', 'Rechnungsnummer: 1234567809')).nummern.find((x) => x.label === 'Rechnungsnummer');
    assert.equal(lesbar?.sicherheit, 'hoch');
  });

  it('hinter dem Wort des Felds: getrennte Hälften gehören zusammen', () => {
    assert.equal(nummerHinterWort('Rechnung 12345 67890\nSeite 1', ['rechnung'])?.wert, '12345 67890');
    assert.equal(nummerHinterWort('Rechnung Nr. 12345 678O9', ['rechnung'])?.wert, '12345 67809');
    assert.equal(nummerHinterWort('Rechnung Nr. 12345 678O9', ['rechnung'])?.sicherheit, 'mittel');
    assert.equal(nummerHinterWort('Rechnung 4711 2 Seiten', ['rechnung'])?.wert, '4711', 'eine Seitenzahl gehört nicht dazu');
    assert.equal(nummerHinterWort('Rechnung Nr. 4711 vom 14.08.2026', ['rechnung'])?.wert, '4711');
  });
});
