/**
 * Paket-Vorschau (#1278, #1774): Update von Probe 1.0.0 (mit Mappen im alten Textfeld) auf 1.1.0 – neue Felder und
 * Register, Umwandeln, geänderte Automatisierungen, ohne Code, ohne Prüfwert der Ansichten, gelöschte Typen und Ansichten.
 * Die Fälle bauen aufeinander auf und laufen in dieser Reihenfolge. Gemeinsames in hilfe-pakete-planen.ts.
 */
import { before, describe, it } from 'node:test';
import { aendere, basis, dms, ICH, installiere, plane, probe, pruefe } from './hilfe-pakete-planen';

describe('Paket-Vorschau: Update', () => {
  const x = dms();

  before(async () => {
    await installiere(x, basis());
    const ip = await installiere(x, probe('1.0.0'), true);
    const typId = ip.typen.akte;
    await x.d.mappen.legeMappeAn({ typId, werte: { name: 'Eins', altname: 'Stadtwerke' } }, ICH.id);
    await x.d.mappen.legeMappeAn({ typId, werte: { name: 'Zwei', altname: '' } }, ICH.id);
  });

  it('dieselbe Version ist schon installiert', async () => {
    pruefe(await plane(x, probe('1.0.0')), {
      installiert: '1.0.0',
      update: true,
      typen: [
        { schluessel: 'akte', dmsSchluessel: 'probe:akte', name: 'Akte', felder: 7, vorhanden: true, beschriftungen: 0 },
        { schluessel: 'vorgang', dmsSchluessel: 'probe:vorgang', name: 'Vorgang', felder: 2, vorhanden: true, beschriftungen: 0 },
      ],
      sichten: [
        { schluessel: 'akten', name: 'Akten', vorhanden: true, zustand: 'gleich' },
        { schluessel: 'offene', name: 'Offene Vorgänge', eltern: 'akten', vorhanden: true, zustand: 'gleich' },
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
        { schluessel: 'teils', name: 'Teils', vorhanden: true, zustand: 'gleich' },
      ],
      probleme: ['Version 1.0.0 ist schon installiert.'],
      fehlercodes: ['schon-installiert'],
      automatisierungen: [
        { schluessel: 'erinnern', name: 'Erinnern', beschreibung: 'Erinnert an das Ende.' },
        { schluessel: 'angelegt', name: 'Angelegt', beschreibung: '' },
      ],
      ablaufvorlagen: [{ schluessel: 'wiedervorlage', name: 'Wiedervorlage', karten: ['Aufgabe an wer sie anwendet'] }],
      aktionen: [
        { schluessel: 'vorlage', name: 'Vorlage', rechte: ['dokument_hinzufuegen'], typen: ['Akte'], dialog: 'dms:vorlage' },
        { schluessel: 'notiz', name: 'Notiz', rechte: ['lesen'], typen: ['Akte', 'Organisation (basis)'] },
        { schluessel: 'neu', name: 'Neu', rechte: ['mappen_anlegen'], typen: ['Akte'] },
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
      },
    });
  });

  it('auf 1.1.0: neue Felder, Register, Umwandeln, geänderte Automatisierung', async () => {
    x.d.paketAutomatisierungenVergleich = async () => ({ erinnern: { id: 'x', aenderungen: ['Uhrzeit 07:00 → 08:00'] } });
    pruefe(await plane(x, probe('1.1.0')), {
      typen: [
        {
          schluessel: 'akte',
          dmsSchluessel: 'probe:akte',
          name: 'Akte',
          felder: 10,
          vorhanden: true,
          neueFelder: ['Stellen', 'Notiz', 'IBAN'],
          neueRegister: ['Verlauf'],
          umwandeln: [{ feld: 'Stellen', aus: 'Alte Stelle', anzahl: 1 }],
          beschriftungen: 0,
          abschnitte: ['Daten'],
          aenderungen: [{ teil: 'akte/typ', art: 'typ', name: 'Akte', was: ['beschreibung'], zustand: 'aktualisiert' }],
        },
        { schluessel: 'vorgang', dmsSchluessel: 'probe:vorgang', name: 'Vorgang', felder: 2, vorhanden: true, beschriftungen: 0 },
      ],
      sichten: [
        { schluessel: 'akten', name: 'Akten', vorhanden: true, zustand: 'gleich' },
        { schluessel: 'offene', name: 'Offene Vorgänge', eltern: 'akten', vorhanden: true, zustand: 'gleich' },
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
        { schluessel: 'teils', name: 'Teils', vorhanden: true, zustand: 'gleich' },
        { schluessel: 'neu', name: 'Neue Akten', eltern: 'akten' },
      ],
      probleme: [],
      hinweise: [
        '„dms:ablageort“ ist veraltet und gilt nur noch bis Ablago 1.0. Das Paket sollte stattdessen auf „basis:ablageort“ (Paket Basis) verweisen.',
        'Nutzt Mappentypen aus Ablago: Benutzer (aus Ablago), Rolle (aus Ablago).',
        'Bringt 2 Gruppen gleichbedeutender Wörter für die Suche mit (Werkbank → Gleichbedeutende Wörter).',
        'Einige Beispiele zeigen auf Beispiele von „Basis“. Die sind hier nicht installiert – diese Verweise bleiben leer.',
        'Ansicht „Fremde“ wird nicht installiert: Den Mappentyp „Anderer Typ“ gibt es in dieser Installation nicht.',
        'Ansicht „Fremde Kinder“ wird nicht installiert: Sie steht unter „Fremde“, die nicht installiert wird.',
      ],
      automatisierungen: [
        {
          schluessel: 'erinnern',
          name: 'Erinnern',
          beschreibung: 'Erinnert an das Ende.',
          geaendert: { id: 'x', aenderungen: ['Uhrzeit 07:00 → 08:00'] },
        },
        { schluessel: 'angelegt', name: 'Angelegt', beschreibung: '' },
      ],
      ablaufvorlagen: [{ schluessel: 'wiedervorlage', name: 'Wiedervorlage', karten: ['Aufgabe an wer sie anwendet'] }],
      einstellungen: {},
      aktionen: [
        { schluessel: 'vorlage', name: 'Vorlage', rechte: ['dokument_hinzufuegen'], typen: ['Akte'], dialog: 'dms:vorlage' },
        { schluessel: 'notiz', name: 'Notiz', rechte: ['lesen', 'herausgeben'], typen: ['Akte', 'Organisation (basis)'], neu: true },
        { schluessel: 'neu', name: 'Neu', rechte: ['mappen_anlegen'], typen: ['Akte'], neu: true },
        { schluessel: 'dazu', name: 'Dazu', rechte: ['lesen'], typen: ['Akte'], neu: true },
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
        // #1817: die Rechte der installierten Version, damit die Oberfläche neue heikle Punkte erkennt.
        vorher: [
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
      },
    });
  });

  it('Vergleich der Automatisierungen scheitert: kein Abbruch', async () => {
    x.d.paketAutomatisierungenVergleich = async () => {
      throw new Error('Probefehler');
    };
    pruefe(await plane(x, probe('1.1.0')), {
      automatisierungen: [
        { schluessel: 'erinnern', name: 'Erinnern', beschreibung: 'Erinnert an das Ende.' },
        { schluessel: 'angelegt', name: 'Angelegt', beschreibung: '' },
      ],
      probleme: [],
    });
    x.d.paketAutomatisierungenVergleich = undefined;
  });

  it('ohne Code', async () => {
    pruefe(await plane(x, probe('1.1.0', { code: false })), {
      einstellungen: {},
      laeufer: null,
      aktionen: [{ schluessel: 'vorlage', name: 'Vorlage', rechte: ['dokument_hinzufuegen'], typen: ['Akte'], dialog: 'dms:vorlage' }],
      hinweise: [
        '„dms:ablageort“ ist veraltet und gilt nur noch bis Ablago 1.0. Das Paket sollte stattdessen auf „basis:ablageort“ (Paket Basis) verweisen.',
        'Nutzt Mappentypen aus Ablago: Benutzer (aus Ablago), Rolle (aus Ablago).',
        'Bringt 2 Gruppen gleichbedeutender Wörter für die Suche mit (Werkbank → Gleichbedeutende Wörter).',
        'Einige Beispiele zeigen auf Beispiele von „Basis“. Die sind hier nicht installiert – diese Verweise bleiben leer.',
        'Ansicht „Fremde“ wird nicht installiert: Den Mappentyp „Anderer Typ“ gibt es in dieser Installation nicht.',
        'Ansicht „Fremde Kinder“ wird nicht installiert: Sie steht unter „Fremde“, die nicht installiert wird.',
      ],
      probleme: [],
    });
  });

  it('ohne Prüfwert der Ansichten (vor #1125): Vergleich mit der Fassung im Paket', async () => {
    await aendere(x, 'probe', (p) => ({ ...p, sichtStand: undefined }));
    pruefe(await plane(x, probe('1.1.0')), {
      sichten: [
        { schluessel: 'akten', name: 'Akten', vorhanden: true, zustand: 'gleich' },
        { schluessel: 'offene', name: 'Offene Vorgänge', eltern: 'akten', vorhanden: true, zustand: 'gleich' },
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
        { schluessel: 'teils', name: 'Teils', vorhanden: true, zustand: 'gleich' },
        { schluessel: 'neu', name: 'Neue Akten', eltern: 'akten' },
      ],
      probleme: [],
    });
  });

  it('gelöschte Typen und Ansichten; die Kennung hat schon ein anderer Typ', async () => {
    await aendere(x, 'probe', (p) => ({
      ...p,
      typen: { vorgang: '00000000-0000-4000-8000-00000000dead' },
      sichten: { ...p.sichten, offene: '00000000-0000-4000-8000-00000000beef', fremd: '00000000-0000-4000-8000-00000000f00d' },
    }));
    pruefe(await plane(x, probe('1.1.0')), {
      typen: [
        {
          schluessel: 'akte',
          dmsSchluessel: 'probe:akte',
          name: 'Akte',
          felder: 10,
          konflikt: 'Einen Mappentyp „Akte“ gibt es schon.',
          vorschlag: 'Akte (Probe)',
          archiv: { jahre: 6, stichtag: 'ende', stichtagName: 'Ende' },
        },
        { schluessel: 'vorgang', dmsSchluessel: 'probe:vorgang', name: 'Vorgang', felder: 2, geloescht: true },
      ],
      sichten: [
        { schluessel: 'akten', name: 'Akten', vorhanden: true, zustand: 'unbekannt' },
        { schluessel: 'offene', name: 'Offene Vorgänge', eltern: 'akten', vorhanden: true, zustand: 'geloescht' },
        { schluessel: 'fremd', name: 'Fremde', vorhanden: true, zustand: 'geloescht' },
        {
          schluessel: 'fremd_kind',
          name: 'Fremde Kinder',
          eltern: 'fremd',
          ausgelassen: 'Ansicht „Fremde Kinder“ wird nicht installiert: Sie steht unter „Fremde“, die nicht installiert wird.',
        },
        { schluessel: 'teils', name: 'Teils', vorhanden: true, zustand: 'unbekannt' },
        { schluessel: 'neu', name: 'Neue Akten', eltern: 'akten' },
      ],
      probleme: [
        'Die Kennung „probe:akte“ hat schon ein Mappentyp. Dieses Paket war wohl schon einmal installiert; benenne den Typ in der Werkbank um oder lösche ihn.',
        'Mappentyp „Akte“: Den Namen hat schon ein selbst angelegter Mappentyp. Bitte einen anderen wählen, etwa „Akte (Probe)“.',
      ],
      fehlercodes: ['namenskonflikt'],
      namenskonflikte: [
        'Mappentyp „Akte“: Den Namen hat schon ein selbst angelegter Mappentyp. Bitte einen anderen wählen, etwa „Akte (Probe)“.',
      ],
    });
  });
});
