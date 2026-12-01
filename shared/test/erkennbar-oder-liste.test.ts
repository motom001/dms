/**
 * „Woran man ihn erkennt“ (#1793): Eine Aufzählung mit „oder“ ist eine Oder-Liste und zählt als eine Angabe; nennt sich
 * das Dokument wie eine der Arten vom Anfang, ist das allein ein Beleg. Texte wie in den Paketen, Dokumente erfunden.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { daempfe, erkennbarImText, erkennbarSicherheit, SCHWELLE_STANDARD } from '../src/klassifizierung';

const GESUNDHEITSPASS = 'Impfpass, Mutterpass oder Untersuchungsheft: Eintrag, Stempel';
const KONTOAUSZUG = 'Kontoauszug mit Kontostand, Buchungen, Saldo und Wertstellung';
const WARTUNG = 'Wartung, Instandhaltung oder Prüfung einer Anlage mit Befund';

describe('„Woran man ihn erkennt“ als Oder-Liste (#1793)', () => {
  it('eine Oder-Liste zählt als eine Angabe, eine Möglichkeit reicht', () => {
    const impfpass = 'Internationale Bescheinigungen über Impfungen\nImpfpass\nLena Muster, geb. 14.03.1990';
    assert.deepEqual(erkennbarImText(GESUNDHEITSPASS, impfpass), { gefunden: 1, von: 3, dokumentart: true });
    assert.deepEqual(erkennbarImText(GESUNDHEITSPASS, `${impfpass}\nEintrag 1: Tetanus`), { gefunden: 2, von: 3, dokumentart: true });
  });

  it('nur „Impfpass“ im Dokument ist ein Beleg – vorher keiner', () => {
    const { gefunden, von, dokumentart } = erkennbarImText(GESUNDHEITSPASS, 'IMPFPASS\nLena Muster');
    assert.ok(erkennbarSicherheit(gefunden, von, dokumentart) >= SCHWELLE_STANDARD);
    // Ohne „dokumentart“ bleibt es bei der Regel „ab zwei Angaben und 40 %“.
    assert.equal(erkennbarSicherheit(gefunden, von), 0);
  });

  it('die Dokumentart zählt nur als eigenes Wort, nicht als Teil eines anderen', () => {
    assert.equal(erkennbarImText(GESUNDHEITSPASS, 'Impfpassnummer 123').dokumentart, undefined);
    assert.equal(erkennbarImText('Ausweis, Reisepass oder Führerschein: Geburtsort', 'Reisepässe').dokumentart, undefined);
    assert.equal(erkennbarImText('Ausweis, Reisepass oder Führerschein: Geburtsort', 'Ihr Ausweises').dokumentart, true);
    // Eine Oder-Liste hinten (Merkmale) nennt keine Dokumentart.
    assert.equal(erkennbarImText('Gerät mit Kaufdatum, Garantie, Reparatur oder Seriennummer', 'Garantie').dokumentart, undefined);
  });

  it('eine Möglichkeit aus mehreren Wörtern braucht alle', () => {
    assert.deepEqual(erkennbarImText(WARTUNG, 'Prüfung bestanden'), { gefunden: 0, von: 2 });
    assert.deepEqual(erkennbarImText(WARTUNG, 'Prüfung der Anlage, Befund ohne Mängel'), { gefunden: 2, von: 2, dokumentart: true });
    assert.deepEqual(erkennbarImText(WARTUNG, 'Wartungsprotokoll'), { gefunden: 1, von: 2 });
  });

  it('Und-Teile zählen wie bisher je Wort', () => {
    assert.deepEqual(erkennbarImText(KONTOAUSZUG, 'Kontoauszug 11/2026, Buchungen, Wertstellung'), { gefunden: 3, von: 5 });
    assert.deepEqual(erkennbarImText('Enthält Rechnungsnummer, Betrag und Zahlungsziel', 'Rechnungsnummer R-1, Betrag 12,00 EUR'), {
      gefunden: 2,
      von: 3,
    });
  });

  it('nennt sich das Dokument selbst so, ist der kleine Anteil kein Gegenanzeichen', () => {
    const ueber = { art: 'ueberschrift-fehlt' as const };
    const kaum = { art: 'erkennbar' as const, gefunden: 1, von: 4 };
    assert.ok(daempfe(0.5, [ueber, kaum], SCHWELLE_STANDARD) < daempfe(0.5, [ueber, { ...kaum, dokumentart: true }], SCHWELLE_STANDARD));
  });
});
