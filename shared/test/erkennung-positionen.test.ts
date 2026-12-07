import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { positionenAusText, positionsSumme } from '../src/erkennung';
import { pruefePlausibel } from '../src/erkennung/plausibel';
import { positionAusERechnung } from '../src/erechnung';
import type { Feld } from '../src/model';

// Erfundene Zahnarztrechnung (Persona Jonas Beispiel, Praxis Dr. Muster), wie die Abrechnungsstellen sie drucken.
const GOZ = `Praxis Dr. Erika Muster · Zahnärztin
Rechnung Nr. 2025-0815 vom 02.04.2025
Patient: Jonas Beispiel

Datum      GOZ   Leistung                              Faktor  Anz.  Betrag
12.03.2025 0010  Eingehende Untersuchung                2,3     1    12,94 €
           Ä1    Beratung, auch telefonisch             2,3     1    10,72 €
           4050  Entfernung harter Beläge, je Zahn      2,3    10    15,50 €
19.03.2025 2060  Präparieren einer Kavität, Füllung     3,5     1    47,28 €

Rechnungsbetrag                                                     86,44 €
Bitte überweisen Sie den Betrag bis zum 02.05.2025.`;

describe('Positionen aus GOÄ/GOZ-Rechnungen (#1899)', () => {
  it('liest Datum (auch übernommen), Ziffer, Leistung, Faktor, Anzahl und Betrag', () => {
    const p = positionenAusText(GOZ);
    assert.ok(p);
    assert.equal(p.positionen.length, 4);
    assert.equal(p.summe, 86.44);
    assert.deepEqual(p.positionen[0], {
      beschreibung: 'Eingehende Untersuchung',
      artikelnummer: 'GOZ 0010',
      menge: 1,
      einzelpreis: 12.94,
      gesamt: 12.94,
      faktor: 2.3,
      datum: '2025-03-12',
    });
    assert.equal(p.positionen[1].datum, '2025-03-12');
    assert.equal(p.positionen[1].artikelnummer, 'Ä1');
    assert.equal(p.positionen[2].menge, 10);
    assert.equal(p.positionen[2].einzelpreis, 1.55);
    assert.equal(p.positionen[3].datum, '2025-03-19');
    assert.equal(p.positionen[3].faktor, 3.5);
  });

  it('Felder der Position: Datum und Faktor nach ihren Wörtern', () => {
    const p = positionenAusText(GOZ)!;
    const felder = [
      { key: 'rechnung', label: 'Rechnung', typ: 'referenz' },
      { key: 'datum', label: 'Datum', typ: 'datum' },
      { key: 'faktor', label: 'Faktor', typ: 'zahl' },
      { key: 'menge', label: 'Menge', typ: 'zahl' },
      { key: 'beschreibung', label: 'Beschreibung', typ: 'text' },
      { key: 'gesamtpreis', label: 'Gesamtpreis', typ: 'betrag' },
    ] as Feld[];
    const w = positionAusERechnung({ felder }, p.positionen[2], { waehrung: 'EUR', gutschrift: false } as never, 'rechnung');
    assert.deepEqual(w, {
      datum: '2025-03-12',
      faktor: 2.3,
      menge: 10,
      beschreibung: 'Entfernung harter Beläge, je Zahn',
      gesamtpreis: { betrag: 15.5, waehrung: 'EUR' },
    });
  });

  it('keine Tabelle: Lieferantenrechnung ohne Faktor, Kontoauszug, eine einzelne Zeile ohne Bestätigung', () => {
    assert.equal(positionenAusText('Rechnung\n1 Bremsbeläge 2 49,90 €\nGesamt 99,80 €'), null);
    assert.equal(positionenAusText('Kontoauszug\n12.03.2025 Lastschrift Stadtwerke 2,3 1 12,94'), null);
    assert.equal(positionenAusText('GOÄ-Rechnung\n12.03.2025 1 Beratung 2,3 1 10,72 €\nGesamt 120,00 €'), null);
    assert.equal(positionenAusText('GOÄ-Rechnung\n12.03.2025 1 Beratung 2,3 1 10,72 €\nGesamt 10,72 €')?.positionen.length, 1);
  });

  it('Summe bestätigt den Rechnungsbetrag oder ersetzt den Betrag einer einzelnen Position', () => {
    assert.equal(positionsSumme(GOZ), 86.44);
    const lage = (erstesBetrag: string) => ({
      text: GOZ,
      felder: [{ feld: { key: 'betrag', label: 'Betrag', typ: 'betrag' } as Feld, art: 'betrag' as const }],
      erstesBetrag,
      paare: [],
      gruppen: [],
      heute: new Date('2025-04-10T00:00:00Z'),
    });
    const passt = { betrag: { wert: { betrag: 86.44, waehrung: 'EUR' }, sicherheit: 'mittel' as const, fundstelle: '' } };
    pruefePlausibel(passt, lage('betrag'));
    assert.equal(passt.betrag.sicherheit, 'hoch');
    const falsch = { betrag: { wert: { betrag: 47.28, waehrung: 'EUR' }, sicherheit: 'mittel' as const, fundstelle: '' } };
    pruefePlausibel(falsch, lage('betrag'));
    assert.deepEqual(falsch.betrag.wert, { betrag: 86.44, waehrung: 'EUR' });
    assert.match(falsch.betrag.fundstelle, /86,44/);
  });
});
