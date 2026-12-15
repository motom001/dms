/**
 * Erkennung aus der Qualitätsrunde Dezember 2026 (#2008–#2011): Skonto als Abzug, leere Kästchen, Kennungen mit
 * Leerzeichen und kein Raten, wenn das Paket sagt, wo der Wert steht. Texte erfunden (Personas, „Muster“-Firmen).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { vorschlaegeAus } from '../src/erkennung';
import { liesKennungAmAnfang } from '../src/erkennung/beschriftet';
import type { Feld, Mappentyp } from '../src/model';

type Typ = Pick<Mappentyp, 'felder'> & { name?: string };
const feld = (key: string, label: string, typ: Feld['typ'], x: Partial<Feld> = {}): Feld => ({ key, label, typ, ...x });

describe('Skonto ist der Abzug, nicht der Betrag danach (#2011)', () => {
  const RECHNUNG: Typ = {
    name: 'Rechnung',
    felder: [
      feld('betrag', 'Betrag', 'betrag', { erkennung: { art: 'betrag' } }),
      feld('datum', 'Datum', 'datum', { erkennung: { art: 'datum' } }),
      feld('skonto', 'Skonto', 'betrag', { erkennung: {} }),
      feld('skonto_bis', 'Skonto bis', 'datum', { erkennung: {} }),
    ],
  };
  const kopf = 'Holzhandel Muster GmbH · Musterweg 1 · 12345 Musterstadt\nRechnung R-2025-0118 vom 11.02.2025\n';

  it('„mit 2 % Skonto (569,07 €)“: der Abzug ist die Differenz zum Gesamtbetrag', () => {
    const text = `${kopf}Gesamtbetrag 580,68 €\nZahlbar bis 25.02.2025 mit 2 % Skonto (569,07 €) oder innerhalb von 30 Tagen netto.`;
    const v = vorschlaegeAus(RECHNUNG, text);
    assert.deepEqual(v.betrag?.wert, { betrag: 580.68, waehrung: 'EUR' });
    assert.deepEqual(v.skonto?.wert, { betrag: 11.61, waehrung: 'EUR' });
  });

  it('nur der Prozentsatz: Ablago rechnet ihn vom Gesamtbetrag', () => {
    const text = `${kopf}Gesamtbetrag 1.000,00 €\nBei Zahlung innerhalb von 10 Tagen 3 % Skonto.`;
    assert.deepEqual(vorschlaegeAus(RECHNUNG, text).skonto?.wert, { betrag: 30, waehrung: 'EUR' });
  });

  it('steht der Abzug selbst da, bleibt er', () => {
    const text = `${kopf}Gesamtbetrag 580,68 €\nSkonto 2 %: 11,61 € bei Zahlung bis 25.02.2025`;
    assert.deepEqual(vorschlaegeAus(RECHNUNG, text).skonto?.wert, { betrag: 11.61, waehrung: 'EUR' });
  });

  it('mehr als 10 % ist kein Skonto – lieber leer', () => {
    const text = `${kopf}Gesamtbetrag 100,00 €\nSkonto (50,00 €) bei Zahlung bis 25.02.2025`;
    assert.equal(vorschlaegeAus(RECHNUNG, text).skonto, undefined);
  });
});

describe('Leeres Kästchen: diese Option ist nicht angekreuzt (#2009)', () => {
  const AU: Typ = {
    felder: [
      feld('bescheinigung', 'Bescheinigung', 'auswahl', {
        optionen: ['Erstbescheinigung', 'Folgebescheinigung'],
        erkennung: { art: 'auswahl' },
      }),
    ],
  };
  it('„☐ Erstbescheinigung ☒ Folgebescheinigung“ ist eine Folgebescheinigung', () => {
    assert.equal(
      vorschlaegeAus(AU, 'Arbeitsunfähigkeitsbescheinigung\n☐ Erstbescheinigung ☒ Folgebescheinigung').bescheinigung?.wert,
      'Folgebescheinigung',
    );
    assert.equal(vorschlaegeAus(AU, '[ ] Erstbescheinigung [x] Folgebescheinigung').bescheinigung?.wert, 'Folgebescheinigung');
    assert.equal(vorschlaegeAus(AU, '☒ Erstbescheinigung ☐ Folgebescheinigung').bescheinigung?.wert, 'Erstbescheinigung');
  });
});

describe('Kennung mit Leerzeichen hinter den Wörtern des Pakets (#2010)', () => {
  it('liest Kennzeichen, Registernummer und Versicherungsnummer mit Leerzeichen – ein Wort danach beendet sie', () => {
    const lies = (s: string) => {
      const g = liesKennungAmAnfang(s);
      return g && g !== 'passtNicht' ? g.wert : g;
    };
    assert.equal(lies('AF-MW 714 · Halterin'), 'AF-MW 714');
    assert.equal(lies('HS-KV 207 Zulassung'), 'HS-KV 207');
    assert.equal(lies('G 214/2010'), 'G 214/2010');
    assert.equal(lies('99 220481 W 999'), '99 220481 W 999');
    assert.equal(lies('1/2021 vom 01.01.2021'), '1/2021');
    assert.equal(lies('AB-123 VOM 12.03.2026'), 'AB-123');
    assert.equal(lies('4711 EUR'), '4711');
  });

  it('die längste Lesart, die zum Muster des Felds passt', () => {
    const fin = (w: string) => /^[A-HJ-NPR-Z0-9]{17}$/.test(w);
    const g = liesKennungAmAnfang('VEL1C0G0000048213 4 0400', fin);
    assert.ok(g && g !== 'passtNicht');
    assert.equal(g.wert, 'VEL1C0G0000048213');
  });

  it('Kennzeichen am Fahrzeug hinter „Amtliches Kennzeichen“', () => {
    const FAHRZEUG: Typ = {
      felder: [
        feld('kennzeichen', 'Kennzeichen', 'text', {
          maxLen: 20,
          erkennung: { art: 'nummer', woerter: { vor: ['Amtliches Kennzeichen', 'Kennzeichen'] } },
        }),
      ],
    };
    assert.equal(
      vorschlaegeAus(FAHRZEUG, 'Zulassungsbescheinigung Teil I\nA Amtliches Kennzeichen   EN-TB 512\n').kennzeichen?.wert,
      'EN-TB 512',
    );
  });
});

describe('Nennt das Paket Wörter vor dem Wert, rät die Erkennung nicht (#2009)', () => {
  const AU: Typ = {
    felder: [
      feld('beginn', 'Von', 'datum', { erkennung: { art: 'datum', woerter: { vor: ['arbeitsunfähig seit'] } } }),
      feld('ende', 'Bis', 'datum', {
        erkennung: {
          art: 'datum',
          woerter: { vor: ['arbeitsunfähig bis einschließlich', 'voraussichtlich arbeitsunfähig bis einschließlich'] },
        },
      }),
    ],
  };
  it('Von und Bis hinter ihren Wörtern', () => {
    const v = vorschlaegeAus(
      AU,
      'Praxis Muster · Musterstadt, 13.02.2026\narbeitsunfähig seit 09.02.2026 · voraussichtlich arbeitsunfähig bis einschließlich 13.02.2026',
    );
    assert.equal(v.beginn?.wert, '2026-02-09');
    assert.equal(v.ende?.wert, '2026-02-13');
  });

  it('fehlen die Wörter, bekommt das Feld nicht das Datum des Schreibens', () => {
    const v = vorschlaegeAus(AU, 'Praxis Muster · Musterstadt, 13.02.2026\nBescheinigung für die Krankenkasse');
    assert.equal(v.beginn, undefined);
    assert.equal(v.ende, undefined);
  });

  it('ein anderes Datumsfeld ohne Wörter bekommt dann das Datum des Schreibens', () => {
    const URKUNDE: Typ = {
      felder: [
        feld('ereignis_am', 'Datum des Ereignisses', 'datum', { erkennung: { art: 'datum', woerter: { vor: ['ist am', 'wurde am'] } } }),
        feld('ausgestellt_am', 'Ausgestellt am', 'datum', { erkennung: { art: 'datum' } }),
      ],
    };
    const v = vorschlaegeAus(
      URKUNDE,
      'Geburtsurkunde\nMarkus Muster ist am 22.04.1981 in Musterstadt geboren.\nMusterstadt, den 27.04.1981',
    );
    assert.equal(v.ereignis_am?.wert, '1981-04-22');
    assert.equal(v.ausgestellt_am?.wert, '1981-04-27');
  });

  it('Zeitraum: kein erster Treffer irgendwo im Text („30 Tage nach Zugang fällig“)', () => {
    const VERTRAG: Typ = {
      felder: [
        feld('kuendigungsfrist', 'Kündigungsfrist', 'zeitraum', {
          erkennung: { art: 'zeitraum', woerter: { vor: ['mit einer Frist von'] } },
        }),
      ],
    };
    assert.equal(vorschlaegeAus(VERTRAG, 'Rahmenvertrag\nRechnungen sind 30 Tage nach Zugang fällig.').kuendigungsfrist, undefined);
    assert.deepEqual(
      vorschlaegeAus(VERTRAG, 'Der Vertrag kann mit einer Frist von 3 Monaten zum Jahresende gekündigt werden.').kuendigungsfrist?.wert,
      {
        anzahl: 3,
        einheit: 'monate',
      },
    );
  });
});
