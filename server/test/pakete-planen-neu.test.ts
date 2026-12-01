/**
 * Paket-Vorschau (#1278, #1774): neue Pakete – leere Ablage, Abhängigkeit aus dem Katalog, zu neue Ablago-Version, Code
 * ohne Modul, im Ablauf, Basis ohne Ablageort, beruflich, schon installiert. Gemeinsames in hilfe-pakete-planen.ts.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Dateien } from './hilfe-pakete-planen';
import { basis, basisOhneOrt, dms, installiere, katalog, katalogVersion, plane, probe, pruefe } from './hilfe-pakete-planen';

describe('Paket-Vorschau: leere Ablage', () => {
  const x = dms();
  const k = katalog([
    {
      id: 'basis',
      name: 'Basis',
      versionen: [katalogVersion('1.0.0', { inhalt: { mappentypen: [{ schluessel: 'akte', name: 'Akte' }], sichten: [], beispiele: 0 } })],
    },
  ]);

  it('Basis neu: Typen, Ansichten und was mitkommt', async () => {
    pruefe(await plane(x, basis()), {
      typen: [
        { schluessel: 'organisation', dmsSchluessel: 'basis:organisation', name: 'Organisation', felder: 1 },
        { schluessel: 'ablageort', dmsSchluessel: 'basis:ablageort', name: 'Ablageort', felder: 1 },
      ],
      sichten: [
        { schluessel: 'organisationen', name: 'Organisationen' },
        { schluessel: 'orte', name: 'Ablageorte' },
        { schluessel: 'orte_neu', name: 'Neue Orte' },
      ],
      probleme: [],
      hinweise: [],
      mitkommt: {
        mappentypen: [
          { schluessel: 'organisation', name: 'Organisation', felder: 1 },
          { schluessel: 'ablageort', name: 'Ablageort', felder: 1 },
        ],
        sichten: [
          { schluessel: 'organisationen', name: 'Organisationen' },
          { schluessel: 'orte', name: 'Ablageorte' },
          { schluessel: 'orte_neu', name: 'Neue Orte' },
        ],
        vorlagen: 0,
        beispiele: 0,
        beispielDokumente: 0,
        tipps: 0,
      },
    });
  });

  it('Probe ohne Basis: Abhängigkeit aus dem Katalog, deren Typ „Akte“ den Namen schon hat', async () => {
    pruefe(await plane(x, probe('1.0.0'), katalogVersion('1.0.0'), k), {
      abhaengigkeiten: [{ id: 'basis', bereich: '>=1.0.0', verfuegbar: '1.0.0' }],
      typen: [
        {
          schluessel: 'akte',
          dmsSchluessel: 'probe:akte',
          name: 'Akte',
          felder: 7,
          konflikt: 'Einen Mappentyp „Akte“ gibt es schon.',
          vorschlag: 'Akte (Probe)',
          archiv: { jahre: 6, stichtag: 'ende', stichtagName: 'Ende' },
        },
        { schluessel: 'vorgang', dmsSchluessel: 'probe:vorgang', name: 'Vorgang', felder: 2 },
      ],
      sichten: [
        { schluessel: 'akten', name: 'Akten' },
        { schluessel: 'offene', name: 'Offene Vorgänge', eltern: 'akten' },
        {
          schluessel: 'fremd',
          name: 'Fremde',
          ausgelassen: 'Ansicht „Fremde“ wird nicht installiert: Den Mappentyp „Anderer Typ“ gibt es in dieser Installation nicht.',
        },
        {
          schluessel: 'fremd_kind',
          name: 'Fremde Kinder',
          eltern: 'fremd',
          ausgelassen: 'Ansicht „Fremde Kinder“ wird nicht installiert: Sie steht unter „Fremde“, die nicht installiert wird.',
        },
        { schluessel: 'teils', name: 'Teils', ohne: ['Zweiter', 'Org'] },
      ],
      beispiele: 2,
      probleme: [
        '„dms:ablageort“ steht für „basis:ablageort“ – diesen Mappentyp gibt es hier nicht. Den Ablageort bringt das Paket Basis mit: bitte zuerst Basis ab 1.6.0 installieren.',
        'Mappentyp „Akte“: Den Namen hat schon ein Mappentyp aus „Basis“, das als Abhängigkeit mitinstalliert wird. Bitte einen anderen wählen, etwa „Akte (Probe)“.',
      ],
      fehlercodes: ['namenskonflikt'],
      namenskonflikte: [
        'Mappentyp „Akte“: Den Namen hat schon ein Mappentyp aus „Basis“, das als Abhängigkeit mitinstalliert wird. Bitte einen anderen wählen, etwa „Akte (Probe)“.',
      ],
      hinweise: [
        '„dms:ablageort“ ist veraltet und gilt nur noch bis Ablago 1.0. Das Paket sollte stattdessen auf „basis:ablageort“ (Paket Basis) verweisen.',
        'Nutzt Mappentypen aus Ablago: Benutzer (aus Ablago), Rolle (aus Ablago).',
        'Bringt 2 Gruppen gleichbedeutender Wörter für die Suche mit (Werkbank → Gleichbedeutende Wörter).',
        'Ansicht „Fremde“ wird nicht installiert: Den Mappentyp „Anderer Typ“ gibt es in dieser Installation nicht.',
        'Ansicht „Fremde Kinder“ wird nicht installiert: Sie steht unter „Fremde“, die nicht installiert wird.',
        'Ansicht „Teils“ kommt ohne den Mappentyp „Zweiter“, „Org“ – den gibt es in dieser Installation nicht.',
      ],
      automatisierungen: [
        { schluessel: 'erinnern', name: 'Erinnern', beschreibung: 'Erinnert an das Ende.', neu: true },
        { schluessel: 'angelegt', name: 'Angelegt', beschreibung: '', neu: true },
      ],
      ablaufvorlagen: [{ schluessel: 'wiedervorlage', name: 'Wiedervorlage', karten: ['Aufgabe an wer sie anwendet'], neu: true }],
      laeufer: {
        rechte: [
          { text: 'Mappen lesen: Akte, organisation (basis)', hilfe: 'pakete.recht.lesen' },
          { text: 'Mappen anlegen und ändern: Akte', hilfe: 'pakete.recht.schreiben' },
          { text: 'kein Zugriff auf Netzwerk und Internet', hilfe: 'pakete.recht.netz' },
          {
            text: 'Reagiert auf diese Ereignisse:',
            hilfe: 'pakete.ereignisse',
            unter: [
              { text: 'Eine Mappe ist geändert (mit den Schlüsseln der geänderten Felder) – zu: Akte', hilfe: 'pakete.ereignis.mappe' },
            ],
          },
        ],
        bestaetigen: true,
      },
      aktionen: [
        { schluessel: 'vorlage', name: 'Vorlage', rechte: ['dokument_hinzufuegen'], typen: ['Akte'], dialog: 'dms:vorlage', neu: true },
        { schluessel: 'notiz', name: 'Notiz', rechte: ['lesen'], typen: ['Akte', 'organisation (basis)'], neu: true },
        { schluessel: 'neu', name: 'Neu', rechte: ['mappen_anlegen'], typen: ['Akte'], neu: true },
      ],
      kurzanleitung: { de: ['Erst eine Akte anlegen.'] },
      mitkommt: {
        mappentypen: [
          { schluessel: 'akte', name: 'Akte', beschreibung: 'Eine Akte', felder: 7 },
          { schluessel: 'vorgang', name: 'Vorgang', felder: 2 },
        ],
        sichten: [
          { schluessel: 'akten', name: 'Akten' },
          { schluessel: 'offene', name: 'Offene Vorgänge' },
          { schluessel: 'fremd', name: 'Fremde' },
          { schluessel: 'fremd_kind', name: 'Fremde Kinder' },
          { schluessel: 'teils', name: 'Teils' },
        ],
        vorlagen: 0,
        beispiele: 2,
        beispielDokumente: 0,
        wortlisten: [
          ['Akte', 'Ordner'],
          ['Vorgang', 'Fall'],
        ],
        automatisierungen: [
          {
            schluessel: 'erinnern',
            name: 'Erinnern',
            beschreibung: 'Erinnert an das Ende.',
            wenn: { art: 'datum', typ: 'Akte', feld: 'Ende', vorlauf: 30, einheit: 'tage', uhrzeit: '07:00' },
            dann: [{ art: 'aufgabe', empfaenger: [{ art: 'ersteller' }] }],
          },
          {
            schluessel: 'angelegt',
            name: 'Angelegt',
            wenn: { art: 'ereignis', ereignis: 'mappe.angelegt', typ: 'organisation' },
            dann: [{ art: 'aufgabe', empfaenger: [{ art: 'ersteller' }] }],
          },
        ],
        ablaufvorlagen: [{ schluessel: 'wiedervorlage', name: 'Wiedervorlage', karten: ['Aufgabe an wer sie anwendet'] }],
        aktionen: [
          { schluessel: 'vorlage', name: 'Vorlage', rechte: ['dokument_hinzufuegen'] },
          { schluessel: 'notiz', name: 'Notiz', rechte: ['lesen'] },
          { schluessel: 'neu', name: 'Neu', rechte: ['mappen_anlegen'] },
        ],
        tipps: 0,
        einstellungen: [{ titel: '' }],
        code: true,
      },
    });
  });

  it('Angaben aus dem Katalog: Liesmich, Änderungen und Quelle', async () => {
    const v = (await plane(x, probe('1.0.0'), katalogVersion('1.0.0'), k)) as { paket: Record<string, unknown> };
    const { readme, changelog, quelle } = v.paket;
    assert.deepEqual(
      { readme, changelog, quelle },
      { readme: '# Liesmich', changelog: '## Änderungen', quelle: 'https://example.org/quelle' },
    );
  });

  it('zu neue Ablago-Version und Code ohne gebautes Modul', async () => {
    const ohneModul: Dateien = probe('1.0.0');
    delete ohneModul['code/modul.wasm'];
    const manifest = String(ohneModul['manifest.yaml']).replace('dms: ">=0.231.0"', 'dms: ">=9.0.0"');
    pruefe(await plane(x, { ...ohneModul, 'manifest.yaml': manifest }), {
      dmsOk: false,
      abhaengigkeiten: [{ id: 'basis', bereich: '>=1.0.0' }],
      probleme: [
        'Das Paket braucht Ablago >=9.0.0; diese Installation hat Version 0.290.13. Bitte zuerst Ablago aktualisieren.',
        '„dms:ablageort“ steht für „basis:ablageort“ – diesen Mappentyp gibt es hier nicht. Den Ablageort bringt das Paket Basis mit: bitte zuerst Basis ab 1.6.0 installieren.',
      ],
      hinweise: [
        'Das Paket enthält Code, aber kein gebautes Modul (code/modul.wasm) – im Paket-Läufer läuft deshalb nichts; Einstellungen lassen sich schon pflegen.',
        '„dms:ablageort“ ist veraltet und gilt nur noch bis Ablago 1.0. Das Paket sollte stattdessen auf „basis:ablageort“ (Paket Basis) verweisen.',
        'Nutzt Mappentypen aus Ablago: Benutzer (aus Ablago), Rolle (aus Ablago).',
        'Bringt 2 Gruppen gleichbedeutender Wörter für die Suche mit (Werkbank → Gleichbedeutende Wörter).',
        'Ansicht „Fremde“ wird nicht installiert: Den Mappentyp „Anderer Typ“ gibt es in dieser Installation nicht.',
        'Ansicht „Fremde Kinder“ wird nicht installiert: Sie steht unter „Fremde“, die nicht installiert wird.',
        'Ansicht „Teils“ kommt ohne den Mappentyp „Zweiter“, „Org“ – den gibt es in dieser Installation nicht.',
      ],
    });
  });

  it('im Ablauf: kein Namenskonflikt mit der Abhängigkeit, die davor kommt', async () => {
    pruefe(await plane(x, probe('1.0.0'), undefined, k, {}, {}, { ablauf: true }), {
      typen: [
        {
          schluessel: 'akte',
          dmsSchluessel: 'probe:akte',
          name: 'Akte',
          felder: 7,
          archiv: { jahre: 6, stichtag: 'ende', stichtagName: 'Ende' },
        },
        { schluessel: 'vorgang', dmsSchluessel: 'probe:vorgang', name: 'Vorgang', felder: 2 },
      ],
      probleme: [
        '„dms:ablageort“ steht für „basis:ablageort“ – diesen Mappentyp gibt es hier nicht. Den Ablageort bringt das Paket Basis mit: bitte zuerst Basis ab 1.6.0 installieren.',
      ],
      fehlercodes: [],
      namenskonflikte: [],
    });
  });
});

describe('Paket-Vorschau: Basis ohne Ablageort', () => {
  it('dms:ablageort zeigt ins Leere, Beispiele auf Basis bleiben leer', async () => {
    const x = dms();
    await installiere(x, basisOhneOrt());
    pruefe(await plane(x, probe('1.0.0')), {
      abhaengigkeiten: [{ id: 'basis', bereich: '>=1.0.0', installiert: '1.0.0', ok: true }],
      sichten: [
        { schluessel: 'akten', name: 'Akten' },
        { schluessel: 'offene', name: 'Offene Vorgänge', eltern: 'akten' },
        {
          schluessel: 'fremd',
          name: 'Fremde',
          ausgelassen: 'Ansicht „Fremde“ wird nicht installiert: Den Mappentyp „Anderer Typ“ gibt es in dieser Installation nicht.',
        },
        {
          schluessel: 'fremd_kind',
          name: 'Fremde Kinder',
          eltern: 'fremd',
          ausgelassen: 'Ansicht „Fremde Kinder“ wird nicht installiert: Sie steht unter „Fremde“, die nicht installiert wird.',
        },
        { schluessel: 'teils', name: 'Teils', ohne: ['Zweiter'] },
      ],
      probleme: [
        '„dms:ablageort“ steht für „basis:ablageort“ – diesen Mappentyp gibt es hier nicht. Den Ablageort bringt das Paket Basis mit: bitte zuerst Basis ab 1.6.0 installieren.',
      ],
      hinweise: [
        '„dms:ablageort“ ist veraltet und gilt nur noch bis Ablago 1.0. Das Paket sollte stattdessen auf „basis:ablageort“ (Paket Basis) verweisen.',
        'Nutzt Mappentypen aus Ablago: Benutzer (aus Ablago), Rolle (aus Ablago).',
        'Bringt 2 Gruppen gleichbedeutender Wörter für die Suche mit (Werkbank → Gleichbedeutende Wörter).',
        'Einige Beispiele zeigen auf Beispiele von „Basis“. Die sind hier nicht installiert – diese Verweise bleiben leer.',
        'Ansicht „Fremde“ wird nicht installiert: Den Mappentyp „Anderer Typ“ gibt es in dieser Installation nicht.',
        'Ansicht „Fremde Kinder“ wird nicht installiert: Sie steht unter „Fremde“, die nicht installiert wird.',
        'Ansicht „Teils“ kommt ohne den Mappentyp „Zweiter“ – den gibt es in dieser Installation nicht.',
      ],
      laeufer: {
        rechte: [
          { text: 'Mappen lesen: Akte, Organisation (basis)', hilfe: 'pakete.recht.lesen' },
          { text: 'Mappen anlegen und ändern: Akte', hilfe: 'pakete.recht.schreiben' },
          { text: 'kein Zugriff auf Netzwerk und Internet', hilfe: 'pakete.recht.netz' },
          {
            text: 'Reagiert auf diese Ereignisse:',
            hilfe: 'pakete.ereignisse',
            unter: [
              { text: 'Eine Mappe ist geändert (mit den Schlüsseln der geänderten Felder) – zu: Akte', hilfe: 'pakete.ereignis.mappe' },
            ],
          },
        ],
        bestaetigen: true,
      },
      aktionen: [
        { schluessel: 'vorlage', name: 'Vorlage', rechte: ['dokument_hinzufuegen'], typen: ['Akte'], dialog: 'dms:vorlage', neu: true },
        { schluessel: 'notiz', name: 'Notiz', rechte: ['lesen'], typen: ['Akte', 'Organisation (basis)'], neu: true },
        { schluessel: 'neu', name: 'Neu', rechte: ['mappen_anlegen'], typen: ['Akte'], neu: true },
      ],
    });
  });
});

describe('Paket-Vorschau: mit Basis', () => {
  const x = dms();
  const bereit = installiere(x, basis());

  it('Basis schon installiert', async () => {
    await bereit;
    pruefe(await plane(x, basis()), {
      installiert: '1.0.0',
      herkunft: { art: 'hochgeladen', von: 'admin@example.org', am: 'ZEIT' },
      update: true,
      typen: [
        {
          schluessel: 'organisation',
          dmsSchluessel: 'basis:organisation',
          name: 'Organisation',
          felder: 1,
          vorhanden: true,
          beschriftungen: 0,
        },
        { schluessel: 'ablageort', dmsSchluessel: 'basis:ablageort', name: 'Ablageort', felder: 1, vorhanden: true, beschriftungen: 0 },
      ],
      sichten: [
        { schluessel: 'organisationen', name: 'Organisationen', vorhanden: true, zustand: 'gleich' },
        { schluessel: 'orte', name: 'Ablageorte', vorhanden: true, zustand: 'gleich' },
        { schluessel: 'orte_neu', name: 'Neue Orte', vorhanden: true, zustand: 'gleich' },
      ],
      probleme: ['Version 1.0.0 ist schon installiert.'],
      fehlercodes: ['schon-installiert'],
    });
  });

  it('beruflich: Aufbewahrung nach jahreBeruflich', async () => {
    await bereit;
    const merkmale = x.d.kern.merkmale.bind(x.d.kern);
    x.d.kern.merkmale = async () => ({ ...(await merkmale()), beruflich: true });
    try {
      pruefe(await plane(x, probe('1.0.0')), {
        typen: [
          {
            schluessel: 'akte',
            dmsSchluessel: 'probe:akte',
            name: 'Akte',
            felder: 7,
            archiv: { jahre: 10, stichtag: 'ende', stichtagName: 'Ende' },
          },
          { schluessel: 'vorgang', dmsSchluessel: 'probe:vorgang', name: 'Vorgang', felder: 2 },
        ],
        probleme: [],
      });
    } finally {
      x.d.kern.merkmale = merkmale;
    }
  });
});
