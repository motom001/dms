/**
 * „Woran man ihn erkennt“ (#1793): Eine Aufzählung mit „oder“ ist eine Oder-Liste und zählt als eine Angabe; nennt sich
 * das Dokument wie eine der Arten vom Anfang (als Überschrift, das prüft der Aufrufer), ist das allein ein Beleg.
 * Texte wie in den Paketen, Dokumente erfunden. Die Prüfung „als Überschrift“ mit echten Schreiben: server/test/erkennbar-dokumentart.test.ts.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { daempfe, erkennbarImText, erkennbarSicherheit, SCHWELLE_STANDARD } from '../src/klassifizierung';

const GESUNDHEITSPASS = 'Impfpass, Mutterpass oder Untersuchungsheft: Eintrag, Stempel';
const KONTOAUSZUG = 'Kontoauszug mit Kontostand, Buchungen, Saldo und Wertstellung';
const WARTUNG = 'Wartung, Instandhaltung oder Prüfung einer Anlage mit Befund';
/** Wie der Server: hier genügt „steht in einer eigenen Zeile“. */
const zeile = (text: string) => (art: string) => text.toLocaleLowerCase('de-DE').split('\n').includes(art);

describe('„Woran man ihn erkennt“ als Oder-Liste (#1793)', () => {
  it('eine Oder-Liste zählt als eine Angabe, eine Möglichkeit reicht', () => {
    const impfpass = 'Internationale Bescheinigungen über Impfungen\nImpfpass\nLena Muster, geb. 14.03.1990';
    assert.deepEqual(erkennbarImText(GESUNDHEITSPASS, impfpass), { gefunden: 1, von: 3 });
    assert.deepEqual(erkennbarImText(GESUNDHEITSPASS, impfpass, zeile(impfpass)), { gefunden: 1, von: 3, dokumentart: true });
    assert.deepEqual(erkennbarImText(GESUNDHEITSPASS, `${impfpass}\nEintrag 1: Tetanus`), { gefunden: 2, von: 3 });
  });

  it('nennt sich das Dokument so, ist das allein ein Beleg von genau 0,3 – sonst wie bisher keiner', () => {
    assert.equal(erkennbarSicherheit(1, 3, true), SCHWELLE_STANDARD);
    assert.equal(erkennbarSicherheit(1, 1, true), SCHWELLE_STANDARD, 'auch bei nur einer Angabe nicht mehr');
    assert.equal(erkennbarSicherheit(1, 3), 0);
    assert.equal(erkennbarSicherheit(4, 5, true), erkennbarSicherheit(4, 5), 'viele Angaben zählen wie bisher');
  });

  it('die Dokumentart zählt nur, wenn der Aufrufer sie als Überschrift bestätigt, und nur als einzelnes Wort', () => {
    assert.equal(erkennbarImText(GESUNDHEITSPASS, 'Ihr Impfpass liegt bei', () => false).dokumentart, undefined);
    // „Prüfung einer Anlage“ ist keine Dokumentart aus einem Wort.
    assert.equal(erkennbarImText(WARTUNG, 'Prüfung einer Anlage', () => true).dokumentart, undefined);
    assert.equal(erkennbarImText(WARTUNG, 'Wartung', () => true).dokumentart, true);
    // Eine Oder-Liste hinten (Merkmale) nennt keine Dokumentart.
    assert.deepEqual(
      erkennbarImText('Gerät mit Kaufdatum, Garantie, Reparatur oder Seriennummer', 'Garantie', () => true),
      {
        gefunden: 1,
        von: 4,
      },
    );
  });

  it('eine Möglichkeit aus mehreren Wörtern braucht alle', () => {
    assert.deepEqual(erkennbarImText(WARTUNG, 'Prüfung bestanden'), { gefunden: 0, von: 2 });
    assert.deepEqual(erkennbarImText(WARTUNG, 'Prüfung der Anlage, Befund ohne Mängel'), { gefunden: 2, von: 2 });
    assert.deepEqual(erkennbarImText(WARTUNG, 'Wartungsprotokoll'), { gefunden: 1, von: 2 });
  });

  it('Und-Teile zählen wie bisher je Wort', () => {
    assert.deepEqual(erkennbarImText(KONTOAUSZUG, 'Kontoauszug 11/2026, Buchungen, Wertstellung'), { gefunden: 3, von: 5 });
    // Hinten bindet „oder“ nur die Nachbarn: Kontostand, Buchungen, Zeitraum und (IBAN oder Kontonummer).
    const bank = 'Kontoauszug einer Bank: Kontostand, Buchungen, Zeitraum, IBAN oder Kontonummer';
    assert.deepEqual(erkennbarImText(bank, 'Kontoauszug, Kontonummer 123'), { gefunden: 2, von: 6 });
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
