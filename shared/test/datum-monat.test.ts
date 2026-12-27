/**
 * Datumsfeld mit Genauigkeit „Monat“ (#1722): gespeichert als Monatsletzter, angezeigt als „04/2028“, eingegeben als
 * Monat und Jahr; die Erkennung liest „April 2028“, „Apr. 2028“, „04/2028“, „04.2028“ und – hinter einem Erkennungswort
 * – „042028“. Felder mit Genauigkeit „Tag“ bekommen aus einem bloßen Monat weiter keinen Vorschlag. Texte erfunden
 * (Prüfdienst Muster, Lena Muster).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { pruefeVorschlaege, vorschlaegeAus } from '../src/erkennung';
import { formatiere, pruefeMappe, type Feld, type Mappentyp } from '../src/model';
import {
  genauText,
  gespeichert,
  leseGenau,
  leseMonat,
  mitSchraegstrich,
  monatsletzter,
  monatText,
  nurJahr,
  nurMonat,
  ohneTag,
} from '../src/monatsdatum';

type Typ = Pick<Mappentyp, 'felder'>;
const feld = (key: string, label: string, typ: Feld['typ'], x: Partial<Feld> = {}): Feld => ({ key, label, typ, ...x });
const HEUTE = new Date(Date.UTC(2026, 10, 27));

/** Hauptuntersuchung wie im Paket fahrzeuge (dms-registry #278): „Nächste HU“ nur mit Monat. */
const HU = (genauigkeit: Feld['genauigkeit'] | null, woerter = true): Typ => ({
  felder: [
    feld('geprueft_am', 'Geprüft am', 'datum', { erkennung: {} }),
    feld('naechste_hu', 'Nächste HU', 'datum', {
      ...(genauigkeit ? { genauigkeit } : {}),
      erkennung: woerter ? { woerter: { vor: ['(8)', 'Nächste HU', 'nächste HU fällig'] } } : {},
    }),
  ],
});
/** null = ohne Angabe (wie bisher, also Tag). */
const hu = (text: string, genauigkeit: Feld['genauigkeit'] | null = 'monat', woerter = true) =>
  vorschlaegeAus(HU(genauigkeit, woerter), text, undefined, { heute: HEUTE }).naechste_hu;

describe('Genauigkeit Monat: Speichern, Anzeige, Eingabe (#1722)', () => {
  it('gespeichert wird der Monatsletzte – auch im Februar eines Schaltjahrs', () => {
    assert.equal(monatsletzter('2028-04'), '2028-04-30');
    assert.equal(monatsletzter('2028-04-15'), '2028-04-30');
    assert.equal(monatsletzter('2028-02'), '2028-02-29');
    assert.equal(monatsletzter('2027-02-01'), '2027-02-28');
    assert.equal(monatsletzter('2027-12'), '2027-12-31');
    for (const x of ['2028-13', '2028-04-31', '04/2028', '', '2028']) assert.equal(monatsletzter(x), null, x);
  });

  it('Eingabe: Monat und Jahr genügen, ein ganzes Datum zählt für seinen Monat', () => {
    for (const x of ['04/2028', '4/2028', '04.2028', '4.2028', '04 2028', '042028', '2028-04', ' 04/2028 ', '15.04.2028', '2028-04-15'])
      assert.equal(leseMonat(x), '2028-04-30', x);
    // Wie auf der Plakette oder ausgeschrieben (#2620).
    for (const x of ['04/28', '4/28', 'April 2028', 'april 28', 'Apr. 2028', '15. April 2028']) assert.equal(leseMonat(x), '2028-04-30', x);
    for (const [x, iso] of [
      ['März 2027', '2027-03-31'],
      ['May 2027', '2027-05-31'],
      ['Dez. 27', '2027-12-31'],
      ['Sept 2027', '2027-09-30'],
    ])
      assert.equal(leseMonat(x), iso, x);
    for (const x of ['', '13/28', '04.28', 'Ma 2027', 'gdfgdfgdf', 'Hallo 2027', '13/2028', '00/2028', 'April', '4711', '1234567'])
      assert.equal(leseMonat(x), null, x);
  });

  it('Beim Tippen kommt der Schrägstrich von selbst, sonst bleibt alles, wie es ist (#2620)', () => {
    const tippe = (text: string) => [...text].reduce((alt, z) => mitSchraegstrich(alt, alt + z), '');
    for (const [x, soll] of [
      ['032018', '03/2018'],
      ['03/2018', '03/2018'],
      ['03.2018', '03.2018'],
      ['3/2018', '3/2018'],
      ['122018', '12/2018'],
      ['15.03.2018', '15.03.2018'],
      ['12.03.2018', '12.03.2018'],
      ['2018-03', '2018-03'],
      ['2018', '2018'],
      ['März 2018', 'März 2018'],
    ])
      assert.equal(tippe(x), soll, x);
    assert.equal(mitSchraegstrich('03/', '03'), '03', 'Löschen setzt ihn nicht wieder');
    assert.equal(mitSchraegstrich('03', '032'), '03/2', 'Weitertippen schon');
    assert.equal(mitSchraegstrich('', '032018'), '032018', 'Eingefügtes bleibt bis zum Verlassen des Felds');
  });

  it('Anzeige „04/2028“, Feld mit Genauigkeit Tag unverändert „30.04.2028“', () => {
    const monat = feld('naechste_hu', 'Nächste HU', 'datum', { genauigkeit: 'monat' });
    assert.equal(monatText('2028-04-30'), '04/2028');
    assert.equal(formatiere(monat, '2028-04-30'), '04/2028');
    assert.equal(formatiere(feld('d', 'Datum', 'datum'), '2028-04-30'), '30.04.2028');
    assert.equal(formatiere(feld('d', 'Datum', 'datum', { genauigkeit: 'tag' }), '2028-04-30'), '30.04.2028');
    assert.equal(formatiere(monat, ''), '');
  });

  it('nur am Datumsfeld', () => {
    assert.ok(nurMonat({ typ: 'datum', genauigkeit: 'monat' }));
    assert.ok(!nurMonat({ typ: 'datum' }));
    assert.ok(!nurMonat({ typ: 'text', genauigkeit: 'monat' }));
  });

  it('Prüfung: der Monatsletzte ist ein gültiges Datum, Text wie „04/20“ nicht', () => {
    const t: Typ = { felder: [feld('naechste_hu', 'Nächste HU', 'datum', { genauigkeit: 'monat' })] };
    const ctx = { typVon: () => undefined, doppelt: () => undefined };
    assert.deepEqual(pruefeMappe(t, { naechste_hu: '2028-04-30' }, ctx).felder, {});
    assert.equal(pruefeMappe(t, { naechste_hu: '04/20' }, ctx).felder.naechste_hu?.length, 1);
  });
});

describe('Genauigkeit Monat: Erkennung (#1722)', () => {
  const BRIEF = 'Prüfdienst Muster · Musterstraße 1 · 12345 Musterstadt\nHalterin: Lena Muster\nDatum: 14.01.2026\n';

  it('„nächste HU fällig April 2028“, „04/2028“, „042028“ → 2028-04-30', () => {
    for (const zeile of ['nächste HU fällig April 2028', '(8) Nächste HU: 04/2028', '(8) Nächste HU 042028']) {
      const v = hu(BRIEF + zeile);
      assert.equal(v?.wert, '2028-04-30', zeile);
      assert.equal(v?.sicherheit, 'hoch', zeile);
    }
  });

  it('weitere Schreibweisen hinter dem Erkennungswort: „Apr. 2028“, „April 2028“, „04.2028“, „4/2028“, „MÄRZ 2027“', () => {
    for (const [zeile, wert] of [
      ['(8) Nächste HU: Apr. 2028', '2028-04-30'],
      ['(8) Nächste HU / Plakette: April 2028 / ja', '2028-04-30'],
      ['(8) Nächste HU 04.2028', '2028-04-30'],
      ['(8) Nächste HU 4/2028', '2028-04-30'],
      ['(8) Nächste HU: MÄRZ 2027', '2027-03-31'],
      ['(8) Nächste HU: Maerz 2027', '2027-03-31'],
      ['(8) Nächste HU: Feb 2028', '2028-02-29'],
      // Ein ganzes Datum zählt für seinen Monat.
      ['(8) Nächste HU / Plakette: 15.10.2028', '2028-10-31'],
    ])
      assert.equal(hu(BRIEF + zeile)?.wert, wert, zeile);
  });

  it('ohne Erkennungswörter: neben der Bezeichnung („Nächste HU“), aber nie „042028“ und nie das Briefdatum', () => {
    assert.equal(hu(BRIEF + 'Nächste HU fällig April 2028', 'monat', false)?.wert, '2028-04-30');
    assert.equal(hu(BRIEF + 'Nächste HU: 04/2028', 'monat', false)?.wert, '2028-04-30');
    assert.equal(hu(BRIEF + 'Nächste HU 042028', 'monat', false), undefined);
    assert.equal(hu(BRIEF + 'Bitte vormerken.', 'monat', false), undefined);
    // Das Datum von „Geprüft am“ bleibt tagesgenau.
    const v = vorschlaegeAus(HU('monat', false), BRIEF + 'Nächste HU: 04/2028', undefined, { heute: HEUTE });
    assert.equal(v.geprueft_am?.wert, '2026-01-14');
  });

  it('Feld mit Genauigkeit Tag bekommt aus einem bloßen Monat keinen Vorschlag', () => {
    for (const zeile of ['nächste HU fällig April 2028', '(8) Nächste HU: 04/2028', '(8) Nächste HU 042028', '(8) Nächste HU: Apr. 2028']) {
      assert.equal(hu(zeile, null), undefined, zeile);
      assert.equal(hu(zeile, 'tag'), undefined, zeile);
      assert.equal(hu(zeile, null, false), undefined, `${zeile} (ohne Wörter)`);
    }
    // Ein ganzes Datum bleibt dort, wie es ist.
    assert.equal(hu('(8) Nächste HU: 15.10.2028', null)?.wert, '2028-10-15');
  });

  it('keine Monate aus Telefonnummern, Daten oder langen Zahlen', () => {
    const t = (text: string) => hu(text, 'monat', false);
    assert.equal(t('Nächste HU 01/04/2028 Uhr'), undefined, 'kein Datum mit Schrägstrich, kein Monat daraus');
    assert.equal(t('Nächste HU Tel. 0351/20284711'), undefined);
    assert.equal(t('Nächste HU 13/2028'), undefined);
  });

  it('Plausibilität (#1709): der Monat in zwei Jahren zählt ganz – „11/2028“ im November 2026 bleibt sicher', () => {
    assert.equal(hu('(8) Nächste HU: 11/2028')?.sicherheit, 'hoch');
    assert.equal(hu('(8) Nächste HU: 12/2028')?.sicherheit, 'niedrig');
  });

  it('Antworten aus Paketen (dms:erkennen) werden zum Monatsletzten', () => {
    const typ = HU('monat');
    const { vorschlaege } = pruefeVorschlaege(typ as Mappentyp, {
      naechste_hu: { wert: '2028-04-01', sicherheit: 'hoch', fundstelle: 'x' },
    });
    assert.equal(vorschlaege.naechste_hu?.wert, '2028-04-30');
    const tag = pruefeVorschlaege(HU(null) as Mappentyp, { naechste_hu: '2028-04-01' });
    assert.equal(tag.vorschlaege.naechste_hu?.wert, '2028-04-01');
  });
});

describe('Genauigkeit Jahr, Monatserster und weitere Schreibweisen (#1715)', () => {
  const jahr = feld('geeicht_bis', 'Geeicht bis', 'datum', { genauigkeit: 'jahr' });
  const abrechnung = feld('abrechnungsmonat', 'Abrechnungsmonat', 'datum', { genauigkeit: 'monat', monatstag: 'erster' });

  it('gespeichert: Jahr → 31.12., mit monatstag erster der Erste; Tag bleibt', () => {
    assert.equal(gespeichert(jahr, '2031'), '2031-12-31');
    assert.equal(gespeichert(jahr, '2031-04-15'), '2031-12-31');
    assert.equal(gespeichert({ ...jahr, monatstag: 'erster' }, '2031'), '2031-01-01');
    assert.equal(gespeichert(abrechnung, '2026-11-30'), '2026-11-01');
    assert.equal(gespeichert(abrechnung, '2026-11'), '2026-11-01');
    assert.equal(gespeichert(feld('d', 'D', 'datum'), '2026-11-17'), '2026-11-17');
    for (const x of ['31', '2031-13', 'abc']) assert.equal(gespeichert(jahr, x), null, x);
  });

  it('Anzeige „2031“ und „11/2026“; Eingabe Jahr oder Monat', () => {
    assert.equal(formatiere(jahr, '2031-12-31'), '2031');
    assert.equal(formatiere(abrechnung, '2026-11-01'), '11/2026');
    assert.equal(genauText(jahr, '2031-12-31'), '2031');
    for (const x of ['2031', ' 2031 ', '04/2031', '15.04.2031', '2031-04-15']) assert.equal(leseGenau(jahr, x), '2031-12-31', x);
    assert.equal(leseGenau(abrechnung, '11/2026'), '2026-11-01');
    for (const x of ['', '31', 'April']) assert.equal(leseGenau(jahr, x), null, x);
    assert.ok(nurJahr(jahr) && ohneTag(jahr) && ohneTag(abrechnung) && !nurJahr(abrechnung));
  });

  const BRIEF = 'Prüfdienst Muster · Musterstraße 1 · 12345 Musterstadt\nHalterin: Lena Muster\nDatum: 14.01.2026\n';

  it('Erkennung Monat: „04/28“, „04.28“, englische Monatsnamen, „OKT. 2028“', () => {
    for (const [zeile, wert] of [
      ['(8) Nächste HU: 04/28', '2028-04-30'],
      ['(8) Nächste HU 06.23', '2023-06-30'],
      ['(8) Nächste HU: OKT. 2028', '2028-10-31'],
      ['(8) Nächste HU: October 2028', '2028-10-31'],
      ['(8) Nächste HU: May 2028', '2028-05-31'],
      ['(8) Nächste HU: Dec 2027', '2027-12-31'],
      ['(8) Nächste HU: Mar. 2028', '2028-03-31'],
    ])
      assert.equal(hu(BRIEF + zeile)?.wert, wert, zeile);
    // Ohne Erkennungswörter neben der Bezeichnung, aber nie aus einem Betrag.
    assert.equal(hu(BRIEF + 'Nächste HU 04/28', 'monat', false)?.wert, '2028-04-30');
    assert.equal(hu(BRIEF + 'Nächste HU Gebühr 04.28 €', 'monat', false), undefined);
    // Ein Feld mit Genauigkeit Tag nimmt keinen Monat auf Englisch.
    assert.equal(hu('(8) Nächste HU: October 2028', null), undefined);
  });

  it('Erkennung Jahr: „geeicht bis 2031“, ein Monat oder Datum zählt für sein Jahr', () => {
    const typ = { felder: [feld('geeicht_bis', 'Geeicht bis', 'datum', { genauigkeit: 'jahr', erkennung: {} })] };
    const v = (text: string) => vorschlaegeAus(typ, BRIEF + text, undefined, { heute: HEUTE }).geeicht_bis?.wert;
    assert.equal(v('Zähler geeicht bis 2031'), '2031-12-31');
    assert.equal(v('Geeicht bis: 04/2027'), '2027-12-31');
    assert.equal(v('Geeicht bis 15.06.2027'), '2027-12-31');
    assert.equal(v('Bitte prüfen.'), undefined, 'nie das Briefdatum');
    assert.equal(v('Geeicht bis Zählernummer 120318'), undefined, 'keine Jahreszahl aus einer Nummer');
    const mitWort = {
      felder: [feld('geeicht_bis', 'Eichfrist', 'datum', { genauigkeit: 'jahr', erkennung: { woerter: { vor: ['geeicht bis'] } } })],
    };
    assert.equal(vorschlaegeAus(mitWort, BRIEF + 'Zähler geeicht bis 2031', undefined, { heute: HEUTE }).geeicht_bis?.wert, '2031-12-31');
  });

  it('Monatserster aus der Erkennung und aus Paketantworten', () => {
    const typ = { felder: [{ ...abrechnung, erkennung: {} }] };
    assert.equal(
      vorschlaegeAus(typ, BRIEF + 'Abrechnungsmonat: November 2026', undefined, { heute: HEUTE }).abrechnungsmonat?.wert,
      '2026-11-01',
    );
    const p = pruefeVorschlaege(typ as Mappentyp, { abrechnungsmonat: '2026-11-30' });
    assert.equal(p.vorschlaege.abrechnungsmonat?.wert, '2026-11-01');
  });
});
