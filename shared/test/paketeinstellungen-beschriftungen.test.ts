/**
 * Paketeinstellungen in mehreren Sprachen (#1815): `beschriftungen` an Abschnitten, Listen, Feldern und Aktionen lesen,
 * prüfen und in der Sprache zeigen; gespeicherte Werte (Optionen) bleiben unabhängig von der Sprache.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  beschreibungInSprache,
  feldInSprache,
  feldName,
  liesBeschreibung,
  optionName,
  pruefeWerte,
  type EinstellungFeld,
  type Verweisquelle,
} from '../src/paketeinstellungen';

const CODE = {
  einstellungen: [
    {
      abschnitt: 'Archivfassung anlegen für …',
      hilfe: 'Was eine Archivfassung bekommt.',
      beschriftungen: { en: { abschnitt: 'Create an archive copy for …', hilfe: 'What gets an archive copy.' } },
      felder: [
        {
          schluessel: 'text_pdf',
          name: 'PDFs mit Text',
          typ: 'janein',
          standard: true,
          hilfe: 'z. B. Online-Rechnungen',
          beschriftungen: { en: { name: 'PDFs with text', hilfe: 'e.g. online invoices' } },
        },
        {
          schluessel: 'art',
          name: 'Art',
          typ: 'auswahl',
          optionen: ['strom', 'gas'],
          beschriftungen: { de: { optionen: { strom: 'Strom' } }, en: { name: 'Kind', optionen: { strom: 'Electricity' } } },
        },
        {
          schluessel: 'dpi',
          name: 'Auflösung',
          typ: 'zahl',
          min: 150,
          max: 400,
          standard: 300,
          vorschlaege: [
            { wert: 150, name: 'gering' },
            { wert: 300, name: 'normal' },
          ],
          beschriftungen: { en: { name: 'Resolution', vorschlaege: { '300': 'normal – recommended' } } },
        },
        {
          schluessel: 'kennung',
          name: 'Kennung',
          typ: 'text',
          muster: '[A-Z]+',
          meldung: 'Nur Großbuchstaben.',
          beschriftungen: { en: { meldung: 'Capital letters only.' } },
        },
      ],
    },
    {
      liste: 'regeln',
      name: 'Regeln',
      eintrag: 'Regel',
      beschriftungen: { en: { name: 'Rules', eintrag: 'Rule' } },
      felder: [{ schluessel: 'absender', name: 'Absender', typ: 'text', pflicht: true, beschriftungen: { en: { name: 'Sender' } } }],
    },
  ],
  aktionen: [{ schluessel: 'los', name: 'Jetzt anwenden', hilfe: 'Hilfe', beschriftungen: { en: { name: 'Apply now' } } }],
};

const Q: Verweisquelle = { typen: [], benutzer: [], rollen: [], sichten: [], typVon: () => null };

describe('Paketeinstellungen: Beschriftungen lesen (#1815)', () => {
  it('liest Beschriftungen an Abschnitt, Liste, Feld und Aktion ohne Fehler', () => {
    const { beschreibung, fehler } = liesBeschreibung(CODE);
    assert.deepEqual(fehler, []);
    const [ab, li] = beschreibung!.bloecke;
    assert.equal(ab.beschriftungen?.en.abschnitt, 'Create an archive copy for …');
    assert.equal(li.beschriftungen?.en.eintrag, 'Rule');
    assert.deepEqual(ab.felder[1].beschriftungen?.en.optionen, { strom: 'Electricity' });
    assert.equal(beschreibung!.aktionen[0].beschriftungen?.en.name, 'Apply now');
  });

  it('ohne Beschriftungen bleibt die Beschreibung wie bisher', () => {
    const { beschreibung } = liesBeschreibung({ einstellungen: [{ abschnitt: 'A', felder: [{ schluessel: 'x', typ: 'text' }] }] });
    assert.deepEqual(beschreibung!.bloecke[0], { art: 'abschnitt', titel: 'A', felder: [{ schluessel: 'x', name: 'x', typ: 'text' }] });
  });

  it('meldet unbekannte Optionen, Vorschläge, Angaben und Sprachen', () => {
    const { fehler } = liesBeschreibung({
      einstellungen: [
        {
          abschnitt: 'A',
          beschriftungen: { en: { eintrag: 'x' }, english: { abschnitt: 'A' } },
          felder: [
            { schluessel: 'a', typ: 'auswahl', optionen: ['x'], beschriftungen: { en: { optionen: { y: 'Y' } } } },
            {
              schluessel: 'z',
              typ: 'zahl',
              vorschlaege: [{ wert: 1, name: 'eins' }],
              beschriftungen: { en: { vorschlaege: { '2': 'two' } } },
            },
            { schluessel: 't', typ: 'text', beschriftungen: { en: { optionen: { a: 'A' }, name: '' } } },
            { schluessel: 'u', typ: 'text', beschriftungen: 'en' },
          ],
        },
      ],
    });
    assert.deepEqual(fehler, [
      'einstellungen[1].felder[1]/a.beschriftungen.en.optionen: „y“ ist kein fester Wert dieses Felds.',
      'einstellungen[1].felder[2]/z.beschriftungen.en.vorschlaege: „2“ ist kein fester Wert dieses Felds.',
      'einstellungen[1].felder[3]/t.beschriftungen.en.optionen: nur bei passenden Feldern, als Zuordnung fester Wert → Text.',
      'einstellungen[1].felder[3]/t.beschriftungen.en.name: Text fehlt oder ist länger als 500 Zeichen.',
      'einstellungen[1].felder[4]/u: beschriftungen als Zuordnung Sprache → Texte (höchstens 30 Sprachen).',
      'einstellungen[1].beschriftungen.en: unbekannte Angabe „eintrag“.',
      'einstellungen[1].beschriftungen.english: ungültige Sprache oder keine Texte.',
    ]);
  });
});

describe('Paketeinstellungen: Texte in der Sprache (#1815)', () => {
  const b = liesBeschreibung(CODE).beschreibung!;

  it('zeigt auf Englisch die englischen Texte', () => {
    const en = beschreibungInSprache(b, 'en');
    const [ab, li] = en.bloecke;
    assert.equal(ab.art === 'abschnitt' && ab.titel, 'Create an archive copy for …');
    assert.equal(ab.hilfe, 'What gets an archive copy.');
    assert.deepEqual(
      ab.felder.map((f) => [f.name, f.hilfe ?? null]),
      [
        ['PDFs with text', 'e.g. online invoices'],
        ['Kind', null],
        ['Resolution', null],
        ['Kennung', null],
      ],
    );
    assert.deepEqual(ab.felder[2].vorschlaege, [
      { wert: 150, name: 'gering' },
      { wert: 300, name: 'normal – recommended' },
    ]);
    assert.equal(ab.felder[3].meldung, 'Capital letters only.');
    assert.equal(li.art === 'liste' && `${li.name}/${li.eintrag}`, 'Rules/Rule');
    assert.deepEqual(en.aktionen[0], { ...b.aktionen[0], name: 'Apply now' });
  });

  it('auf Deutsch und in Sprachen ohne Texte bleibt der Ausgangstext', () => {
    assert.deepEqual(
      beschreibungInSprache(b, 'de').bloecke[0].felder.map((f) => f.name),
      ['PDFs mit Text', 'Art', 'Auflösung', 'Kennung'],
    );
    assert.equal(feldName(b.bloecke[0].felder[0], 'tr'), 'PDFs mit Text');
  });

  it('Optionen: Sprache, sonst Deutsch, sonst der feste Wert – gespeichert wird der feste Wert', () => {
    const art = b.bloecke[0].felder[1];
    assert.deepEqual(
      ['strom', 'gas'].map((o) => optionName(art, o, 'en')),
      ['Electricity', 'gas'],
    );
    assert.equal(optionName(art, 'strom', 'tr'), 'Strom');
    assert.deepEqual(feldInSprache(art, 'en').optionen, ['strom', 'gas']);
    const { werte, fehler } = pruefeWerte(b, { art: 'strom', text_pdf: true, dpi: 300, regeln: [] }, Q);
    assert.deepEqual(fehler, {});
    assert.equal(werte.art, 'strom');
  });

  it('ein Feld zweimal übersetzen ändert nichts', () => {
    const f: EinstellungFeld = b.bloecke[0].felder[0];
    assert.deepEqual(feldInSprache(feldInSprache(f, 'en'), 'en'), feldInSprache(f, 'en'));
  });
});
