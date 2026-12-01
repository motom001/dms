/**
 * Paket-Vorschau (#1278, #1774): Namenskonflikte – mit installierten Paketen, nach dem Umbenennen, mit Paketen davor im
 * selben Ablauf, in einer Sammeldatei und mit einer Abhängigkeit aus dem Katalog. Gemeinsames in hilfe-pakete-planen.ts.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { basis, dms, installiere, katalog, katalogVersion, konflikt, mitExtern, plane, pruefe } from './hilfe-pakete-planen';

describe('Paket-Vorschau: Namenskonflikte', () => {
  const x = dms();
  const bereit = installiere(x, basis());

  it('Typ und oberste Ansicht heißen wie die von Basis', async () => {
    await bereit;
    pruefe(await plane(x, konflikt()), {
      typen: [
        {
          schluessel: 'organisation',
          dmsSchluessel: 'konflikt:organisation',
          name: 'Organisation',
          felder: 1,
          konflikt: 'Einen Mappentyp „Organisation“ gibt es schon.',
          vorschlag: 'Organisation (Konflikt)',
        },
        { schluessel: 'zweite', dmsSchluessel: 'konflikt:zweite', name: 'Organisation (Konflikt)', felder: 1 },
        { schluessel: 'geplant', dmsSchluessel: 'konflikt:geplant', name: 'Geplant', felder: 1 },
      ],
      sichten: [
        {
          schluessel: 'organisationen',
          name: 'Organisationen',
          konflikt: 'Eine Ansicht „Organisationen“ gibt es schon.',
          vorschlag: 'Organisationen (Konflikt)',
        },
        { schluessel: 'unter', name: 'Organisationen', eltern: 'organisationen' },
        { schluessel: 'geplant', name: 'Geplante Sicht' },
        {
          schluessel: 'fremd',
          name: 'Fremd',
          ausgelassen:
            'Ansicht „Fremd“ wird nicht installiert: Den Mappentyp „Aus der Sammlung“, „Fehlt“ gibt es in dieser Installation nicht.',
        },
      ],
      probleme: [
        'Mappentyp „Organisation“: Den Namen hat schon der Mappentyp aus dem Paket „Basis“. Bitte einen anderen wählen, etwa „Organisation (Konflikt)“.',
        'Ansicht „Organisationen“: Den Namen hat auf der obersten Ebene schon die Ansicht aus dem Paket „Basis“. Bitte einen anderen wählen, etwa „Organisationen (Konflikt)“.',
      ],
      fehlercodes: ['namenskonflikt', 'namenskonflikt'],
      namenskonflikte: [
        'Mappentyp „Organisation“: Den Namen hat schon der Mappentyp aus dem Paket „Basis“. Bitte einen anderen wählen, etwa „Organisation (Konflikt)“.',
        'Ansicht „Organisationen“: Den Namen hat auf der obersten Ebene schon die Ansicht aus dem Paket „Basis“. Bitte einen anderen wählen, etwa „Organisationen (Konflikt)“.',
      ],
      hinweise: ['Ansicht „Fremd“ wird nicht installiert: Den Mappentyp „Aus der Sammlung“, „Fehlt“ gibt es in dieser Installation nicht.'],
    });
  });

  it('umbenannt: kein Konflikt mehr, aber mit dem, was davor im Ablauf geplant ist', async () => {
    await bereit;
    const geplant = { typen: new Set(['geplant']), sichten: new Set(['geplante sicht']) };
    const v = await plane(
      x,
      konflikt(),
      undefined,
      undefined,
      { organisation: 'Stelle', zweite: ' Zweite ' },
      { organisationen: 'Stellen', unter: 'Unter' },
      { geplant },
    );
    pruefe(v, {
      typen: [
        { schluessel: 'organisation', dmsSchluessel: 'konflikt:organisation', name: 'Stelle', felder: 1 },
        { schluessel: 'zweite', dmsSchluessel: 'konflikt:zweite', name: 'Zweite', felder: 1 },
        {
          schluessel: 'geplant',
          dmsSchluessel: 'konflikt:geplant',
          name: 'Geplant',
          felder: 1,
          konflikt: 'Einen Mappentyp „Geplant“ gibt es schon.',
          vorschlag: 'Geplant (Konflikt)',
        },
      ],
      sichten: [
        { schluessel: 'organisationen', name: 'Stellen' },
        { schluessel: 'unter', name: 'Unter', eltern: 'organisationen' },
        {
          schluessel: 'geplant',
          name: 'Geplante Sicht',
          konflikt: 'Eine Ansicht „Geplante Sicht“ gibt es schon.',
          vorschlag: 'Geplante Sicht (Konflikt)',
        },
        {
          schluessel: 'fremd',
          name: 'Fremd',
          ausgelassen:
            'Ansicht „Fremd“ wird nicht installiert: Den Mappentyp „Aus der Sammlung“, „Fehlt“ gibt es in dieser Installation nicht.',
        },
      ],
      probleme: [
        'Mappentyp „Geplant“: Den Namen hat schon ein Mappentyp aus einem Paket, das davor im selben Ablauf installiert wird. Bitte einen anderen wählen, etwa „Geplant (Konflikt)“.',
        'Ansicht „Geplante Sicht“: Den Namen hat auf der obersten Ebene schon eine Ansicht aus einem Paket, das davor im selben Ablauf installiert wird. Bitte einen anderen wählen, etwa „Geplante Sicht (Konflikt)“.',
      ],
      namenskonflikte: [
        'Mappentyp „Geplant“: Den Namen hat schon ein Mappentyp aus einem Paket, das davor im selben Ablauf installiert wird. Bitte einen anderen wählen, etwa „Geplant (Konflikt)“.',
        'Ansicht „Geplante Sicht“: Den Namen hat auf der obersten Ebene schon eine Ansicht aus einem Paket, das davor im selben Ablauf installiert wird. Bitte einen anderen wählen, etwa „Geplante Sicht (Konflikt)“.',
      ],
    });
    // Die Vorschau merkt sich die Namen dieses Pakets für die Pakete danach im Ablauf.
    assert.deepEqual(
      { typen: [...geplant.typen], sichten: [...geplant.sichten] },
      {
        typen: ['geplant', 'ablageort', 'benutzer', 'organisation', 'post', 'rolle', 'stelle', 'zweite'],
        sichten: ['geplante sicht', 'stellen'],
      },
    );
  });

  it('Sammeldatei: fremder Typ fehlt auch dort', async () => {
    await bereit;
    pruefe(await plane(x, konflikt(), undefined, undefined, {}, {}, { sammel: new Set(['sammel:typ']) }), {
      sichten: [
        {
          schluessel: 'organisationen',
          name: 'Organisationen',
          konflikt: 'Eine Ansicht „Organisationen“ gibt es schon.',
          vorschlag: 'Organisationen (Konflikt)',
        },
        { schluessel: 'unter', name: 'Organisationen', eltern: 'organisationen' },
        { schluessel: 'geplant', name: 'Geplante Sicht' },
        { schluessel: 'fremd', name: 'Fremd', ohne: ['Aus der Sammlung', 'Fehlt'] },
      ],
      probleme: [
        'Ansicht „Fremd“: Den Mappentyp „Fehlt“ (fehlt:typ) gibt es weder in dieser Ablage noch in der Sammeldatei. Ablago installiert die Sammeldatei so nicht – nimm das Paket mit dem Typ in die Sammeldatei auf oder installiere es vorher.',
        'Mappentyp „Organisation“: Den Namen hat schon der Mappentyp aus dem Paket „Basis“. Bitte einen anderen wählen, etwa „Organisation (Konflikt)“.',
        'Ansicht „Organisationen“: Den Namen hat auf der obersten Ebene schon die Ansicht aus dem Paket „Basis“. Bitte einen anderen wählen, etwa „Organisationen (Konflikt)“.',
      ],
      fehlercodes: ['fremder-typ', 'namenskonflikt', 'namenskonflikt'],
      hinweise: ['Ansicht „Fremd“ kommt ohne den Mappentyp „Aus der Sammlung“, „Fehlt“ – den gibt es in dieser Installation nicht.'],
    });
  });

  describe('Abhängigkeit aus dem Katalog mit Typ „Organisation“', () => {
    const k = katalog([
      {
        id: 'extern',
        name: 'Extern',
        versionen: [
          katalogVersion('1.0.0', {
            inhalt: {
              mappentypen: [
                { schluessel: 'organisation', name: 'Organisation' },
                { schluessel: 'ding', name: 'Ding' },
              ],
              sichten: [],
              beispiele: 0,
            },
          }),
        ],
      },
    ]);

    it('einzeln', async () => {
      await bereit;
      pruefe(await plane(x, mitExtern(), undefined, k), {
        abhaengigkeiten: [
          { id: 'extern', bereich: '>=1.0.0', verfuegbar: '1.0.0' },
          {
            id: 'basis',
            bereich: '>=2.0.0',
            installiert: '1.0.0',
            problem: '„basis“ ist in Version 1.0.0 installiert, das Paket braucht >=2.0.0. Bitte „basis“ zuerst aktualisieren.',
          },
        ],
        typen: [
          {
            schluessel: 'ding',
            dmsSchluessel: 'nutzer:ding',
            name: 'Ding',
            felder: 1,
            konflikt: 'Einen Mappentyp „Ding“ gibt es schon.',
            vorschlag: 'Ding (Nutzer)',
          },
        ],
        probleme: [
          '„basis“ ist in Version 1.0.0 installiert, das Paket braucht >=2.0.0. Bitte „basis“ zuerst aktualisieren.',
          'Abhängigkeit „Extern“: Ihren Mappentyp „Organisation“ gibt es schon – der Mappentyp aus dem Paket „Basis“. Installiere „Extern“ vorher einzeln und wähle dort einen anderen Namen.',
          'Mappentyp „Ding“: Den Namen hat schon ein Mappentyp aus „Extern“, das als Abhängigkeit mitinstalliert wird. Bitte einen anderen wählen, etwa „Ding (Nutzer)“.',
        ],
        fehlercodes: ['namenskonflikt-abhaengigkeit', 'namenskonflikt'],
        namenskonflikte: [
          'Mappentyp „Ding“: Den Namen hat schon ein Mappentyp aus „Extern“, das als Abhängigkeit mitinstalliert wird. Bitte einen anderen wählen, etwa „Ding (Nutzer)“.',
        ],
      });
    });

    it('im Ablauf', async () => {
      await bereit;
      pruefe(await plane(x, mitExtern(), undefined, k, {}, {}, { ablauf: true }), {
        typen: [{ schluessel: 'ding', dmsSchluessel: 'nutzer:ding', name: 'Ding', felder: 1 }],
        probleme: ['„basis“ ist in Version 1.0.0 installiert, das Paket braucht >=2.0.0. Bitte „basis“ zuerst aktualisieren.'],
        fehlercodes: [],
        namenskonflikte: [],
      });
    });

    it('in einer Sammeldatei', async () => {
      await bereit;
      pruefe(await plane(x, mitExtern(), undefined, k, {}, {}, { sammel: new Set() }), {
        typen: [{ schluessel: 'ding', dmsSchluessel: 'nutzer:ding', name: 'Ding', felder: 1 }],
        probleme: ['„basis“ ist in Version 1.0.0 installiert, das Paket braucht >=2.0.0. Bitte „basis“ zuerst aktualisieren.'],
        fehlercodes: [],
        namenskonflikte: [],
      });
    });
  });
});
