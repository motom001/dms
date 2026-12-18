/**
 * Felder einer Rechnung aus der Durchsicht liegengebliebener Post (#1890, #1893–#1896): Rechnungsdatum, Fälligkeit,
 * Bezahlt per, Rechnungsnummer und Betrag. Die Belege sind nachgebaut; alle Namen, Nummern und Beträge sind erfunden.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { findeAngaben, vorschlaegeAus } from '../src/erkennung';
import type { Feld } from '../src/model';

const f = (key: string, label: string, typ: Feld['typ'], erkennung: Feld['erkennung'] = {}, x: Partial<Feld> = {}): Feld => ({
  key,
  label,
  typ,
  erkennung,
  ...x,
});

/** Wie die Rechnung im Paket rechnung_bestellung: Felder, die die Erkennung füllt. */
const zahlweise = (woerter?: Record<string, string[]>) =>
  f(
    'zahlweise',
    'Bezahlt per',
    'auswahl',
    { art: 'auswahl', ...(woerter ? { woerter: { jeOption: woerter } } : {}) },
    { optionen: ['Überweisung', 'Lastschrift', 'Karte', 'bar', 'PayPal und Co.', 'Rechnung'] },
  );
const rechnung = (woerter?: Record<string, string[]>) => ({
  name: 'Rechnung',
  felder: [
    f('betrag', 'Betrag', 'betrag', { art: 'betrag' }, { negativ: true }),
    f('rechnungsnummer', 'Rechnungsnummer', 'text', { art: 'nummer' }),
    f('datum', 'Rechnungsdatum', 'datum', { art: 'datum' }),
    f('faellig_am', 'Fällig am', 'datum'),
    zahlweise(woerter),
    f('skonto', 'Skonto', 'betrag'),
    f('skonto_bis', 'Skonto bis', 'datum'),
    f('zahlungseingang_am', 'Zahlungseingang am', 'datum'),
  ],
});
const RECHNUNG = rechnung();
/** Erkennungswörter je Option, wie das Paket sie mitbringt (dms-registry, rechnung_bestellung 1.8.2). */
const MIT_WOERTERN = rechnung({
  Überweisung: ['überweisen', 'Überweisungsträger'],
  Lastschrift: ['abgebucht', 'eingezogen', 'abbuchen', 'Lastschriftmandat'],
  Karte: ['EC-Karte', 'girocard', 'Kreditkarte', 'Kartenzahlung'],
  Rechnung: ['auf Rechnung', 'Kauf auf Rechnung'],
});

const KOPF = `Abrechnung Beispiel GmbH · Postfach 12 34 · 01067 Musterstadt
Lena Muster
Lindenweg 4
01069 Musterstadt`;

describe('Rechnungsdatum: kein Geburtsdatum, kein Termin (#1890)', () => {
  it('Mahnung: „Geburtsdatum:“ vor „Rechnung vom:“ – das Rechnungsdatum gewinnt', () => {
    for (const patientin of ['Patientin: Lena Muster, Geburtsdatum: 12.03.1960', 'Patientin: Lena Muster\nGeburtsdatum: 12.03.1960']) {
      const v = vorschlaegeAus(RECHNUNG, `${KOPF}\n1. Mahnung\n${patientin}\nRechnung vom: 15.06.2026\noffener Betrag: 120,50 €`);
      assert.equal(v.datum?.wert, '2026-06-15', patientin);
      assert.equal(v.datum?.sicherheit, 'hoch');
    }
  });

  it('Heilmittelrechnung: die Terminliste vor dem Rechnungsdatum zählt nicht', () => {
    const text = `${KOPF}\nRechnung\nDie Behandlung erfolgte an folgenden Terminen: 02.06.2026, 09.06.2026 und 16.06.2026\nMusterstadt, 30.06.2026\nZuzahlung gesamt 38,40 €`;
    assert.equal(vorschlaegeAus(RECHNUNG, text).datum?.wert, '2026-06-30');
  });

  it('„geb.“, „Geb.-Datum“ und „geboren am“: nie das Datum des Schreibens, auch ohne anderes Datum', () => {
    for (const geb of ['geb. 12.03.1960', 'Geb.-Datum: 12.03.1960', 'geboren am 12.03.1960'])
      assert.equal(findeAngaben(`Ihre Daten\nLena Muster\n${geb}\nBeitragsrechnung`).datum, null, geb);
  });

  it('Geburtstag einer angelegten Person ohne Beschriftung: über keineDaten ausgeschlossen', () => {
    const text = `Beispiel Versicherung AG\nIhre Daten\nLena Muster 12.03.1960\nBeitragsrechnung\nErstellt 05.01.2026`;
    // Seit #2186 auch ohne Wissen um die Person: mehr als zehn Jahre vor dem jüngsten Datum ist es nicht das Briefdatum.
    assert.equal(findeAngaben(text).datum?.wert, '2026-01-05', 'ohne Wissen um die Person: zu weit vor dem jüngsten Datum');
    assert.equal(findeAngaben(text, { keineDaten: new Set(['1960-03-12']) }).datum?.wert, '2026-01-05');
  });
});

describe('Fälligkeit (#1894)', () => {
  it('„überweisen Sie bitte … bis zum“', () => {
    const v = vorschlaegeAus(
      RECHNUNG,
      `${KOPF}\nRechnungsdatum: 30.06.2026\nDen Rechnungsbetrag überweisen Sie bitte auf unser Konto bis zum 15.07.2026.`,
    );
    assert.equal(v.faellig_am?.wert, '2026-07-15');
    assert.equal(v.faellig_am?.sicherheit, 'mittel');
  });

  it('„innerhalb von 28 Tagen“, „zahlbar binnen 2 Wochen“: Rechnungsdatum plus Frist', () => {
    const v = vorschlaegeAus(RECHNUNG, `${KOPF}\nDatum: 01.07.2026\nBitte überweisen Sie den Betrag innerhalb von 28 Tagen.`);
    assert.equal(v.faellig_am?.wert, '2026-07-29');
    const w = vorschlaegeAus(RECHNUNG, `${KOPF}\nDatum: 01.07.2026\nZahlbar binnen 2 Wochen ohne Abzug.`);
    assert.equal(w.faellig_am?.wert, '2026-07-15');
  });

  it('das Datum in der Zeile geht vor der Frist dahinter', () => {
    const v = vorschlaegeAus(RECHNUNG, `${KOPF}\nDatum: 01.07.2026\nZahlbar bis 10.07.2026 (10 Tage).`);
    assert.equal(v.faellig_am?.wert, '2026-07-10');
  });

  it('ohne Angabe sofort fällig: Rechnungsdatum, unsicher – „Skonto bis“ und „Zahlungseingang am“ bleiben leer', () => {
    const v = vorschlaegeAus(RECHNUNG, `${KOPF}\nRechnungsdatum: 30.06.2026\nGesamtbetrag 38,40 €`);
    assert.equal(v.faellig_am?.wert, '2026-06-30');
    assert.equal(v.faellig_am?.sicherheit, 'niedrig');
    assert.equal(v.skonto_bis, undefined);
    assert.equal(v.zahlungseingang_am, undefined);
  });

  it('Frist nur in einer Zeile ohne Datum; „Abbuchung am“ und „Einzug per Lastschrift am“', () => {
    const v = vorschlaegeAus(
      RECHNUNG,
      `${KOPF}\nDatum: 10.02.2025\nZahlbar bis 25.02.2025 mit 2 % Skonto (569,07 €) oder innerhalb von 30 Tagen netto.`,
    );
    assert.equal(v.faellig_am?.wert, '2025-02-25');
    assert.equal(v.skonto_bis, undefined, 'die 30 Tage gehören nicht zum Skonto');
    for (const z of ['Abbuchung am 16.10.2026', 'Einzug per Lastschrift am 16.10.2026'])
      assert.equal(vorschlaegeAus(RECHNUNG, `${KOPF}\nDatum: 02.10.2026\n${z}`).faellig_am?.wert, '2026-10-16', z);
  });

  it('verneint: „ist bei mir noch nicht eingegangen“ ist kein Zahlungseingang', () => {
    const v = vorschlaegeAus(RECHNUNG, `${KOPF}\nDatum: 10.07.2025\nDer Betrag ist bei mir noch nicht eingegangen. Bitte bis 25.07.2025.`);
    assert.equal(v.zahlungseingang_am, undefined);
  });

  it('Skonto mit Frist: „2 % Skonto bei Zahlung innerhalb von 10 Tagen“', () => {
    const v = vorschlaegeAus(RECHNUNG, `${KOPF}\nRechnungsdatum: 01.07.2026\n2 % Skonto bei Zahlung innerhalb von 10 Tagen.`);
    assert.equal(v.skonto_bis?.wert, '2026-07-11');
  });
});

describe('Bezahlt per (#1893)', () => {
  const TEXT = `${KOPF}\nRechnung Nr. 2026-0412\nRechnungsdatum: 30.06.2026\nBitte überweisen Sie den Betrag bis zum 15.07.2026.`;

  it('„Rechnung“ steht auf jeder Rechnung: Der Name der Option allein zählt nicht', () => {
    assert.equal(vorschlaegeAus(RECHNUNG, TEXT).zahlweise, undefined, 'ohne Zahlungsangabe leer');
    assert.equal(vorschlaegeAus(RECHNUNG, `${KOPF}\nRechnung\nKauf auf Rechnung`).zahlweise, undefined);
  });

  it('mit den Wörtern des Pakets: Überweisung, Lastschrift, auf Rechnung', () => {
    assert.equal(vorschlaegeAus(MIT_WOERTERN, TEXT).zahlweise?.wert, 'Überweisung');
    const abbuchung = `${KOPF}\nBeitragsrechnung\nDer Betrag wird am 01.02.2026 von Ihrem Konto abgebucht.`;
    assert.equal(vorschlaegeAus(MIT_WOERTERN, abbuchung).zahlweise?.wert, 'Lastschrift');
    assert.equal(vorschlaegeAus(MIT_WOERTERN, `${KOPF}\nRechnung\nKauf auf Rechnung`).zahlweise?.wert, 'Rechnung');
  });

  it('Einheit hinter einer Zahl ist keine Option: „Vordruck 1,0 bar“', () => {
    assert.equal(vorschlaegeAus(RECHNUNG, `${KOPF}\nRechnung\nAusdehnungsgefäß Vordruck 1,0 bar, nachgefüllt`).zahlweise, undefined);
  });

  it('verneint zählt nicht: „Bitte nicht überweisen“', () => {
    const text = `${KOPF}\nRechnung\nBitte nicht überweisen, der Betrag wird von Ihrem Konto abgebucht.`;
    assert.equal(vorschlaegeAus(MIT_WOERTERN, text).zahlweise?.wert, 'Lastschrift');
  });
});

describe('Rechnungsnummer statt Verwendungszweck (#1895)', () => {
  const ZAHLUNG = 'Bitte überweisen Sie den Betrag unter Angabe der Rechnungsnummer 9988-776655.';

  it('„Rechnung Nr.“ oben geht vor der Nummer aus der Zahlungsaufforderung', () => {
    const v = vorschlaegeAus(RECHNUNG, `${KOPF}\nRechnung Nr. 2026-0412\n\fSeite 2\n${ZAHLUNG}`);
    assert.equal(v.rechnungsnummer?.wert, '2026-0412');
  });

  it('Nummer im Tabellenkopf: die Zeile darunter, gleiche Spalte', () => {
    const text = `${KOPF}\nRechnungsnummer    Rechnungsdatum\n2026-0412          30.06.2026\n${ZAHLUNG}`;
    const v = vorschlaegeAus(RECHNUNG, text);
    assert.equal(v.rechnungsnummer?.wert, '2026-0412');
    assert.equal(v.datum?.wert, '2026-06-30');
  });

  it('nur in der Zahlungsaufforderung: als Vorschlag, aber unsicher', () => {
    const v = vorschlaegeAus(RECHNUNG, `${KOPF}\n${ZAHLUNG}`);
    assert.equal(v.rechnungsnummer?.wert, '9988-776655');
    assert.equal(v.rechnungsnummer?.sicherheit, 'niedrig');
  });
});

describe('Betrag ohne €-Zeichen, Währung in der Überschrift (#1896)', () => {
  const KLINIK = `Universitätsklinikum Beispiel\nRechnungsdatum 03.07.2026\nLeistung   Einzelpreis   Faktor   Betrag in EUR\nBeratung   10,72   2,3   24,66\nUntersuchung   38,00   2,3   87,74`;

  it('Bezeichnung und Zahl in getrennten Zeilen (Texterkennung)', () => {
    const v = vorschlaegeAus(RECHNUNG, `${KLINIK}\nNettosumme in EUR\n112,40\nzu zahlender Betrag in Euro\n112,40`);
    assert.deepEqual(v.betrag?.wert, { betrag: 112.4, waehrung: 'EUR' });
    assert.equal(v.betrag?.sicherheit, 'hoch');
  });

  it('erst alle Bezeichnungen, dann alle Zahlen (Spalten nacheinander gelesen)', () => {
    const v = vorschlaegeAus(RECHNUNG, `${KLINIK}\nNettosumme in EUR\nzu zahlender Betrag in Euro\n112,40\n112,40`);
    assert.deepEqual(v.betrag?.wert, { betrag: 112.4, waehrung: 'EUR' });
  });

  it('nur eine Spalte „Betrag in EUR“ ohne Summe: keine Position als sicherer Gesamtbetrag', () => {
    const v = vorschlaegeAus(RECHNUNG, 'Leistung\nBetrag in EUR\n24,66\n87,74');
    assert.notEqual(v.betrag?.sicherheit, 'hoch');
  });
});
