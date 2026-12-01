/**
 * Paket-Vorschau (#1278, #1774): Basis übernimmt den früheren Ablageort des Kerns (#883); Umbau vorhandener Mappentypen
 * (#1041) – übernehmen und zusammenlegen, im Ablauf nie mit anderen zusammen. Gemeinsames in hilfe-pakete-planen.ts.
 */
import { before, describe, it } from 'node:test';
import { basis, dms, installiere, plane, pruefe, UMBAU_HAUSHALT, UMBAU_VERTRAEGE } from './hilfe-pakete-planen';

describe('Paket-Vorschau: Übernahme des Ablageorts', () => {
  it('der vorhandene Typ wird übernommen, kein zweiter', async () => {
    const x = dms();
    const alt = await x.d.mappentypen.legeTypAn({
      name: 'Ablageort',
      felder: [{ key: 'name', label: 'Name', typ: 'text' }],
      register: [{ key: 'allgemein', name: 'Allgemein', art: 'felder', felder: ['name'] }],
    } as never);
    await x.d.sichtenVerwaltung.legeSichtAn({ name: 'Orte', typen: [alt.id], bedingungen: [] } as never);
    x.d.kern.frueherAblageortTyp = async () => alt;
    pruefe(await plane(x, basis()), {
      typen: [
        { schluessel: 'organisation', dmsSchluessel: 'basis:organisation', name: 'Organisation', felder: 1 },
        {
          schluessel: 'ablageort',
          dmsSchluessel: 'basis:ablageort',
          name: 'Ablageort',
          felder: 1,
          vorhanden: true,
          beschriftungen: 0,
          aenderungen: [{ teil: 'ablageort/typ', art: 'typ', name: 'Ablageort', was: ['titelVorlage'], zustand: 'unbekannt' }],
        },
      ],
      sichten: [
        { schluessel: 'organisationen', name: 'Organisationen' },
        { schluessel: 'orte', name: 'Ablageort', vorhanden: true },
        { schluessel: 'orte_neu', name: 'Neue Orte' },
      ],
      probleme: [],
      hinweise: [
        'Den vorhandenen Mappentyp „Ablageort“ (Ablageort) übernimmt das Paket mit allen Mappen und Verweisen – es entsteht kein zweiter.',
      ],
    });
  });
});

describe('Paket-Vorschau: Umbau', () => {
  const x = dms();
  before(() => installiere(x, basis('1.0.0', 'herausgeber: org.example\n')));

  it('ohne das umzubauende Paket: nichts umzubauen', async () => {
    pruefe(await plane(x, UMBAU_VERTRAEGE), {
      typen: [{ schluessel: 'vertrag', dmsSchluessel: 'vertraege:vertrag', name: 'Versicherung', felder: 3 }],
      umbau: [],
      probleme: [],
    });
  });

  describe('mit Haushalt', () => {
    before(() => installiere(x, UMBAU_HAUSHALT));

    it('übernehmen und zusammenlegen', async () => {
      pruefe(await plane(x, UMBAU_VERTRAEGE), {
        typen: [
          {
            schluessel: 'vertrag',
            dmsSchluessel: 'vertraege:vertrag',
            name: 'Versicherung',
            felder: 3,
            konflikt: 'Einen Mappentyp „Versicherung“ gibt es schon.',
            vorschlag: 'Versicherung (Verträge)',
            uebernimmt: 'Vertrag',
          },
        ],
        umbau: [
          {
            von: { id: 'T(haushalt:vertrag)', kennung: 'haushalt:vertrag', name: 'Vertrag', paket: 'Haushalt' },
            nach: { kennung: 'vertraege:vertrag', name: 'Versicherung' },
            art: 'uebernehmen',
            mappen: 0,
            imPapierkorb: 0,
            felder: [
              { von: 'Vertragspartner', nach: 'Anbieter', anzahl: 0, notiz: 0 },
              { von: 'Betrag', nach: 'Betrag', anzahl: 0, notiz: 0 },
            ],
            rechte: {},
            umgeleitet: { felder: 0, ansichten: 0 },
          },
          {
            von: { id: 'T(haushalt:versicherung)', kennung: 'haushalt:versicherung', name: 'Versicherung', paket: 'Haushalt' },
            nach: { id: 'T(haushalt:vertrag)', kennung: 'vertraege:vertrag', name: 'Versicherung' },
            art: 'zusammenlegen',
            mappen: 0,
            imPapierkorb: 0,
            felder: [
              { von: 'Versicherer', nach: 'Anbieter', anzahl: 0, notiz: 0 },
              { von: 'Beitrag', nach: 'Betrag', anzahl: 0, notiz: 0 },
            ],
            rechte: {},
            umgeleitet: { felder: 0, ansichten: 0 },
          },
        ],
        probleme: [
          'Mappentyp „Versicherung“: Den Namen hat schon der Mappentyp aus dem Paket „Haushalt“. Bitte einen anderen wählen, etwa „Versicherung (Verträge)“.',
        ],
        fehlercodes: ['namenskonflikt'],
      });
    });

    it('im Ablauf: nur einzeln', async () => {
      pruefe(await plane(x, UMBAU_VERTRAEGE, undefined, undefined, {}, {}, { ablauf: true }), {
        typen: [
          {
            schluessel: 'vertrag',
            dmsSchluessel: 'vertraege:vertrag',
            name: 'Versicherung',
            felder: 3,
            konflikt: 'Einen Mappentyp „Versicherung“ gibt es schon.',
            vorschlag: 'Versicherung (Verträge)',
            uebernimmt: 'Vertrag',
          },
        ],
        umbau: [
          {
            von: { id: 'T(haushalt:vertrag)', kennung: 'haushalt:vertrag', name: 'Vertrag', paket: 'Haushalt' },
            nach: { kennung: 'vertraege:vertrag', name: 'Versicherung' },
            art: 'uebernehmen',
            mappen: 0,
            imPapierkorb: 0,
            felder: [
              { von: 'Vertragspartner', nach: 'Anbieter', anzahl: 0, notiz: 0 },
              { von: 'Betrag', nach: 'Betrag', anzahl: 0, notiz: 0 },
            ],
            rechte: {},
            umgeleitet: { felder: 0, ansichten: 0 },
          },
          {
            von: { id: 'T(haushalt:versicherung)', kennung: 'haushalt:versicherung', name: 'Versicherung', paket: 'Haushalt' },
            nach: { id: 'T(haushalt:vertrag)', kennung: 'vertraege:vertrag', name: 'Versicherung' },
            art: 'zusammenlegen',
            mappen: 0,
            imPapierkorb: 0,
            felder: [
              { von: 'Versicherer', nach: 'Anbieter', anzahl: 0, notiz: 0 },
              { von: 'Beitrag', nach: 'Betrag', anzahl: 0, notiz: 0 },
            ],
            rechte: {},
            umgeleitet: { felder: 0, ansichten: 0 },
          },
        ],
        probleme: [
          '„Verträge“ baut vorhandene Mappentypen um. Aktualisiere es einzeln – mit eigener Vorschau und Bestätigung.',
          'Mappentyp „Versicherung“: Den Namen hat schon der Mappentyp aus dem Paket „Haushalt“. Bitte einen anderen wählen, etwa „Versicherung (Verträge)“.',
        ],
        fehlercodes: ['umbau-einzeln', 'namenskonflikt'],
      });
    });

    it('mit einem davor geplanten Typ gleichen Namens', async () => {
      const geplant = { typen: new Set(['versicherung']), sichten: new Set<string>() };
      pruefe(await plane(x, UMBAU_VERTRAEGE, undefined, undefined, {}, {}, { geplant }), {
        typen: [
          {
            schluessel: 'vertrag',
            dmsSchluessel: 'vertraege:vertrag',
            name: 'Versicherung',
            felder: 3,
            konflikt: 'Einen Mappentyp „Versicherung“ gibt es schon.',
            vorschlag: 'Versicherung (Verträge)',
            uebernimmt: 'Vertrag',
          },
        ],
        umbau: [
          {
            von: { id: 'T(haushalt:vertrag)', kennung: 'haushalt:vertrag', name: 'Vertrag', paket: 'Haushalt' },
            nach: { kennung: 'vertraege:vertrag', name: 'Versicherung' },
            art: 'uebernehmen',
            mappen: 0,
            imPapierkorb: 0,
            felder: [
              { von: 'Vertragspartner', nach: 'Anbieter', anzahl: 0, notiz: 0 },
              { von: 'Betrag', nach: 'Betrag', anzahl: 0, notiz: 0 },
            ],
            rechte: {},
            umgeleitet: { felder: 0, ansichten: 0 },
          },
          {
            von: { id: 'T(haushalt:versicherung)', kennung: 'haushalt:versicherung', name: 'Versicherung', paket: 'Haushalt' },
            nach: { id: 'T(haushalt:vertrag)', kennung: 'vertraege:vertrag', name: 'Versicherung' },
            art: 'zusammenlegen',
            mappen: 0,
            imPapierkorb: 0,
            felder: [
              { von: 'Versicherer', nach: 'Anbieter', anzahl: 0, notiz: 0 },
              { von: 'Beitrag', nach: 'Betrag', anzahl: 0, notiz: 0 },
            ],
            rechte: {},
            umgeleitet: { felder: 0, ansichten: 0 },
          },
        ],
        probleme: [
          'Mappentyp „Versicherung“: Den Namen hat schon der Mappentyp aus dem Paket „Haushalt“. Bitte einen anderen wählen, etwa „Versicherung (Verträge)“.',
        ],
        fehlercodes: ['namenskonflikt'],
      });
    });
  });
});
