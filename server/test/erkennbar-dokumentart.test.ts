/**
 * „Woran man ihn erkennt“ (#1793): Eine Dokumentart vom Anfang zählt allein nur, wenn sich das Dokument selbst so nennt
 * (als Überschrift). Gegenbeispiele aus der Qualitätsprüfung: Alltagspost, in der dieselben Wörter im Fließtext stehen.
 * Texte von „Woran man ihn erkennt“ wie in den Paketen, Schreiben erfunden.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Mappentyp } from '../../shared/src/model';
import { nenntSichPruefer, perErkennbar } from '../src/erkennung/klassifizierung-wege';

const TYPEN = {
  person: 'Visitenkarte oder Kontaktdaten',
  bestellung: 'Bestellung oder Auftragsbestätigung: Bestellnummer, Artikel, Lieferung',
  konto: 'Kontoeröffnung, Kontovertrag oder Kreditkarte: Kontoinhaber, IBAN',
  therapie: 'Verordnung oder Rezept: Therapie, Heilmittel',
  vorsorge: 'Rente, Altersvorsorge oder Rentenversicherung: Versicherungsnummer, Beitrag',
  arztbrief: 'Arztbrief oder Befund: Diagnose, Untersuchung',
  niederlassung: 'Filiale oder Niederlassung mit Öffnungszeiten',
  bescheinigung: 'Bescheinigung oder Meldebescheinigung: Familienname, Geburtsdatum, Anschrift',
  gesundheitspass: 'Impfpass, Mutterpass oder Untersuchungsheft: Eintrag, Stempel',
  impfung: 'Impfung mit Impfstoff, Chargennummer, Auffrischung',
};
const ZIELE = Object.entries(TYPEN).map(([id, erkennbarAn]) => ({ id, name: id, erkennbarAn, felder: [] }) as unknown as Mappentyp);
const belege = (text: string) => Object.fromEntries(perErkennbar(text, ZIELE).map((b) => [b.typId, b.sicherheit]));

describe('Dokumentart nur, wenn sich das Dokument so nennt (#1793)', () => {
  it('Impfpass: nur Gesundheitspass, nicht „Bescheinigungen über Impfungen“', () => {
    const text = 'Internationale Bescheinigungen über Impfungen\nImpfpass\nLena Muster, geb. 14.03.1990';
    assert.deepEqual(belege(text), { gesundheitspass: 0.3 });
  });

  it('Online-Rechnung mit „Ihre Bestellung“ und „bezahlt mit Kreditkarte“: kein Beleg', () => {
    const text = [
      'Beispielshop GmbH · Musterweg 1 · 01067 Musterstadt',
      'Lena Muster',
      'Rechnung Nr. R-2026-4711',
      'Vielen Dank für Ihre Bestellung vom 28.11.2026. Der Betrag wurde bezahlt mit Kreditkarte.',
    ].join('\n');
    assert.deepEqual(belege(text), {});
  });

  it('Datenschutzhinweis mit „Verordnung (EU) 2016/679“ und Rente im Fließtext: kein Beleg', () => {
    const text = [
      'Beispielversicherung AG',
      'Ihre Rechnung 2027',
      'Wir verarbeiten Ihre Daten nach der Verordnung (EU) 2016/679. Auch für Ihre spätere Rente beraten wir Sie gern.',
    ].join('\n');
    assert.deepEqual(belege(text), {});
  });

  it('„Ihre Kontaktdaten“ und „Kontaktdaten:“ geben Person keinen Beleg', () => {
    assert.deepEqual(belege('Stadtwerke Musterstadt\nJahresabrechnung 2025\nIhre Kontaktdaten haben wir aktualisiert.'), {});
    assert.deepEqual(belege('Stadtwerke Musterstadt\nKontaktdaten: Telefon 0351 000 000'), {});
  });

  it('Handwerkerrechnung mit „ohne Befund“, Kontoauszug mit „Filiale Musterstadt“ im Text: kein Beleg', () => {
    assert.deepEqual(belege('Beispiel Haustechnik\nRechnung 12/2026\nPrüfung der Heizungsanlage ohne Befund.'), {});
    assert.deepEqual(belege('Beispielbank\nKontoauszug 11/2026\nIhre Filiale Musterstadt ist für Sie da.'), {});
  });

  it('ein Arztbrief, der sich so nennt, bekommt den Beleg', () => {
    assert.deepEqual(belege('Praxis Dr. Beispiel\nArztbrief\nPatientin: Lena Muster'), { arztbrief: 0.3 });
    assert.equal(nenntSichPruefer('Praxis\nBefund:\nohne')('befund'), false, 'Feldname mit Doppelpunkt');
  });
});
