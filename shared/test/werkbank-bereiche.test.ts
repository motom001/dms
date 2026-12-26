/**
 * Die Liste der Werkbank-Bereiche aus basis-app antwortet wie Ablagos eigene bis 0.356 (#2544): Wege, Verwaltungsrechte,
 * Stufen, mittlere Spalte und alte Adressen. Die Tabelle ist die Antwort der alten Fassung, nicht aus der Liste berechnet.
 * Ändert sich ein Bereich mit Absicht, ändert sich hier seine Zeile.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BEREICHE,
  bereichWeg,
  darfSeite,
  hatMitte,
  inVorlage,
  liesAnsicht,
  seitenRecht,
  STUFEN,
  UMGEZOGEN,
  werkbankUmleitung,
  type Vorlage,
} from '../src/werkbankansicht';

/** Bereich, Weg, Rechte, die ihn öffnen, ab welcher Stufe, mit Mitte, Umleitung der Adresse mit `?offen=1`. */
const ERWARTET: ReadonlyArray<readonly [string, string, readonly string[], Vorlage | null, boolean, string | null]> = [
  ['uebersicht', '/werkbank', ['uebersicht'], null, true, null],
  ['ansicht', '/werkbank/ansicht', ['ansicht'], null, false, null],
  ['benutzer', '/werkbank/benutzer', ['benutzer'], 'einsteiger', true, null],
  ['verschluesselung', '/werkbank/verschluesselung', ['verschluesselung'], 'haushalt', false, null],
  ['aufbewahrung', '/werkbank/aufbewahrung', ['aufbewahrung'], 'selbstaendig', false, null],
  ['stempel', '/werkbank/stempel', ['stempel'], 'haushalt', true, '/werkbank/stempel/1'],
  ['typen', '/werkbank/typen', ['typen'], 'haushalt', true, null],
  ['sichten', '/werkbank/sichten', ['sichten'], 'haushalt', true, null],
  ['nummernkreise', '/werkbank/nummernkreise', ['nummernkreise'], 'selbstaendig', true, null],
  ['automatisierungen', '/werkbank/automatisierungen', ['automatisierungen'], 'haushalt', true, null],
  ['ablaufvorlagen', '/werkbank/ablaufvorlagen', ['ablaufvorlagen'], 'haushalt', true, null],
  ['rundgaenge', '/werkbank/rundgaenge', ['rundgaenge'], 'organisation', true, null],
  ['tipps', '/werkbank/tipps', ['tipps'], 'haushalt', true, null],
  ['pakete', '/werkbank/pakete', ['pakete'], 'einsteiger', true, null],
  ['demodaten', '/werkbank/demodaten', ['demodaten'], 'einsteiger', false, null],
  ['auskuenfte', '/werkbank/auskuenfte', ['auskuenfte'], 'selbstaendig', true, null],
  ['loeschkonzept', '/werkbank/loeschkonzept', ['loeschkonzept'], 'selbstaendig', false, null],
  ['loeschprotokoll', '/werkbank/loeschprotokoll', ['loeschkonzept', 'loeschprotokoll'], 'selbstaendig', false, null],
  ['postfaecher', '/werkbank/postfaecher', ['postfaecher'], 'haushalt', true, null],
  ['eingangsordner', '/werkbank/eingangsordner', ['eingangsordner'], 'haushalt', false, null],
  ['webdav', '/werkbank/webdav', ['webdav'], 'haushalt', false, null],
  [
    'texterkennung',
    '/werkbank/pakete/ablago.text',
    ['texterkennung'],
    'haushalt',
    false,
    '/werkbank/pakete/ablago.text?offen=1&reiter=einstellungen',
  ],
  ['woerter', '/werkbank/woerter', ['woerter'], 'haushalt', true, null],
  ['sicherung', '/werkbank/sicherung', ['sicherung'], 'einsteiger', false, null],
  ['vollexport', '/werkbank/vollexport', ['vollexport'], 'haushalt', false, null],
  ['papierkorb', '/werkbank/papierkorb', ['papierkorb'], 'einsteiger', true, null],
  ['betrieb', '/werkbank/betrieb', ['betrieb'], 'haushalt', false, null],
  ['grenzen', '/werkbank/grenzen', ['systemzustand', 'grenzen'], 'haushalt', false, null],
  ['region', '/werkbank/region', ['sprachen', 'region'], 'haushalt', false, null],
  ['sprachen', '/werkbank/region#sprachen', ['sprachen'], 'haushalt', false, '/werkbank/region?offen=1#sprachen'],
  ['organisation', '/werkbank/organisation', ['organisation'], 'haushalt', false, null],
  ['benutzerregeln', '/werkbank/benutzerregeln', ['benutzer', 'benutzerprofile', 'benutzerregeln'], 'haushalt', false, null],
  ['benutzerprofile', '/werkbank/benutzerregeln#profil', ['benutzerprofile'], 'haushalt', false, '/werkbank/benutzerregeln?offen=1#profil'],
  ['anmeldeschutz', '/werkbank/anmeldeschutz', ['anmeldeschutz'], 'haushalt', false, null],
  ['designs', '/werkbank/designs', ['designs'], 'organisation', true, null],
  ['anbindung', '/werkbank/anbindung', ['anbindung'], 'alles', false, null],
  ['systemzustand', '/werkbank/systemzustand', ['systemzustand'], 'haushalt', false, null],
  ['protokoll', '/werkbank/protokoll', ['protokoll'], 'haushalt', true, null],
  ['fehlermeldungen', '/werkbank/fehlermeldungen', ['pakete', 'fehlermeldungen'], 'haushalt', true, null],
  ['wartung', '/werkbank/wartung', ['wartung'], 'haushalt', false, null],
  ['aufgaben', '/werkbank/aufgaben', ['aufgaben'], 'haushalt', true, null],
  ['datenbank', '/werkbank/datenbank', ['datenbank'], null, false, '/werkbank/anbindung?offen=1'],
  ['speicherplatz', '/werkbank/speicherplatz', ['speicherplatz'], null, false, '/werkbank/systemzustand?offen=1'],
  ['darfweg', '/werkbank/darfweg', ['darfweg'], null, false, '/werkbank/aufbewahrung?offen=1'],
  ['suche', '/werkbank/suche', ['suche'], null, false, '/werkbank/pakete/ablago.text?offen=1#suche'],
  ['wiederherstellung', '/werkbank/wiederherstellung', ['wiederherstellung'], null, false, '/werkbank/sicherung?offen=1#wiederherstellen'],
  ['technik', '/werkbank/technik', ['technik'], null, false, '/werkbank/systemzustand?offen=1#version'],
  ['wartungsmodus', '/werkbank/wartungsmodus', ['wartungsmodus'], null, false, '/werkbank/wartung?offen=1#wartungsmodus'],
  ['datenschutz', '/werkbank/datenschutz', ['datenschutz'], null, false, '/werkbank/auskuenfte?offen=1'],
  ['nutzung', '/werkbank/nutzung', ['nutzung'], null, false, '/werkbank/organisation?offen=1#nutzung'],
  ['daten', '/werkbank/daten', ['daten'], null, false, '/werkbank/papierkorb?offen=1#aufbewahrung'],
];

describe('Liste der Werkbank-Bereiche aus basis-app (#2544)', () => {
  it('kennt jeden Bereich und jede alte Adresse', () => {
    const bekannt = ERWARTET.map(([pfad]) => pfad).sort();
    assert.deepEqual(bekannt, ['uebersicht', 'ansicht', ...BEREICHE.map((b) => b.pfad), ...Object.keys(UMGEZOGEN)].sort());
  });

  for (const [pfad, weg, rechte, ab, mitte, umleitung] of ERWARTET)
    it(`${pfad}: Weg, Rechte, Stufe, Mitte und Umleitung wie bisher`, () => {
      assert.equal(bereichWeg(pfad), weg);
      assert.deepEqual(seitenRecht(pfad), rechte);
      assert.equal(hatMitte(pfad), mitte);
      assert.equal(werkbankUmleitung(pfad, undefined, '?offen=1'), umleitung);
      const abNr = ab === null ? STUFEN.length - 1 : STUFEN.indexOf(ab);
      assert.deepEqual(
        STUFEN.map((s) => inVorlage(s, pfad)),
        STUFEN.map((_, i) => i >= abNr),
      );
      // Genau diese Rechte öffnen die Seite; Übersicht und „Werkbank anpassen“ stehen allen offen, die verwalten.
      const offen = pfad === 'uebersicht' || pfad === 'ansicht';
      assert.equal(darfSeite(null, pfad), true);
      assert.equal(darfSeite([], pfad), offen);
      for (const { pfad: recht } of BEREICHE) assert.equal(darfSeite([recht], pfad), offen || rechte.includes(recht), recht);
    });

  it('die Namen von basis-app öffnen keine Seite', () => {
    for (const fremd of ['overview', 'customise']) {
      assert.equal(darfSeite([], fremd), false);
      assert.equal(hatMitte(fremd), false);
    }
  });

  it('liest eine gespeicherte Ansicht mit alten Namen, Unbekanntem und eigener Reihenfolge', () => {
    assert.deepEqual(liesAnsicht({ vorlage: 'haushalt', ein: ['datenbank', 'quatsch', 3], aus: ['suche', 'pakete', 'pakete'] }), {
      vorlage: 'haushalt',
      ein: ['anbindung'],
      aus: ['texterkennung', 'pakete'],
    });
    assert.deepEqual(liesAnsicht({ vorlage: 'gibtsnicht', gruppen: ['wartung', 'quatsch'], folge: { sichern: ['daten'] } }), {
      vorlage: 'alles',
      ein: [],
      aus: [],
      gruppen: ['wartung', 'benutzer', 'ablage', 'datenschutz', 'post', 'sichern', 'einstellungen'],
      folge: { sichern: ['papierkorb', 'sicherung', 'vollexport'] },
    });
  });
});
