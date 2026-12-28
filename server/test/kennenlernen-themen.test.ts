/**
 * Kennenlernen, Themen vertiefen (#2522): Seiten je Mensch und in beliebiger Zahl, Listen, Zeilen mit „Wer kümmert sich
 * darum?“, Mappen, die nach und nach entstehen, und was beim Einrichten daraus wird. Namen sind erfunden.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parse } from 'yaml';
import type { GespraechStand, Kennenlernen, Zeile } from '../../shared/src/kennenlernen';
import { Durchgang, themenAus, ungewoehnlich } from '../../shared/src/kennenlernen-ablauf';
import { folgenAus } from '../../shared/src/kennenlernen-folgen';
import { pruefeKennenlernen } from '../../shared/src/kennenlernen-pruefen';
import { bereinigeStand } from '../../shared/src/kennenlernen-stand';
import type { Benutzer, Mappe } from '../../shared/src/model';
import type { InstalliertesPaket } from '../../shared/src/pakete';
import { KennenlernenDienst } from '../src/entdecken/kennenlernen';

const FRAGEN = `fuer: privat
vorstellung: { titel: Hallo, text: Ich bin Ablago., bitte: Hast du Zeit? }
dank: { titel: Danke, text: Bis bald. }
seiten:
  - schluessel: leute
    titel: Wer?
    wozu: Für Briefe.
    fragen: [{ schluessel: leute, art: haushalt }]
  - schluessel: fahrt
    titel: Womit?
    wozu: Für Termine.
    fragen:
      - schluessel: fahrt
        art: auswahl
        mehrere: true
        antworten:
          - schluessel: auto
            text: Auto
            folgt: [{ mappe: { typ: "fahrzeuge:fahrzeug", kennung: auto, name: Auto, werte: { bezeichnung: Auto, art: Pkw } } }]
          - { schluessel: rad, text: Rad }
themen:
  - schluessel: fahrzeuge
    titel: Fahrzeuge
    kurz: Kennzeichen, Plakette
    kennt: fahrt
    wenn: { frage: fahrt, eine_von: [auto] }
    seiten:
      - schluessel: auto
        titel: Erzählst du mir etwas über das Auto?
        wozu: Ein Name genügt.
        mehr: { text: Es gibt noch ein weiteres Auto, titel: "Und das {nr}. Auto?" }
        mappe:
          typ: fahrzeuge:fahrzeug
          kennung: auto
          reiter: Fahrzeug
          leer: Auto
          name: "{auto_name}"
          werte: { bezeichnung: "{auto_name}", art: Pkw, hu: "{auto_hu}", halter: { person: auto_wer } }
        fragen:
          - { schluessel: auto_name, art: eingabe, text: Name, leer: "Name: mehr brauche ich nicht", voll: "Name: {wert}" }
          - { schluessel: auto_hu, art: datum, genau: monat, text: Nächste HU, folgt: [{ naechstes: "HU {wert} für {auto_name}" }] }
          - schluessel: auto_wer
            art: personen
            text: Wer kümmert sich darum?
            folgt: [{ notiz: "{auto_name}: {wert} kümmert sich", wenn: { frage: auto_wer, andere: true } }]
          - schluessel: auto_vers
            art: eingabe
            text: Versichert bei
            folgt:
              - mappe:
                  typ: vertraege:vertrag
                  kennung: kfz
                  name: "Kfz-Versicherung {auto_name}"
                  werte:
                    bezeichnung: "Kfz-Versicherung {auto_name}"
                    art: { vorgabe: "vertraege:versicherung" }
                    von: { mappe: { typ: "basis:organisation", name: "{wert}", gleich: [name], werte: { name: "{wert}", art: Versicherung } } }
              - { fehlt: "Police für {auto_name}", wenn: { frage: auto_wer, andere: false } }
  - schluessel: kinder
    titel: Kinder
    kurz: Schule
    wenn: { frage: leute, ab: 1, art: kind }
    seiten:
      - schluessel: kind
        titel: Was gibt es rund um {person}?
        wozu: Für Zeugnisse.
        je: kind
        fragen: [{ schluessel: schule, art: eingabe, text: Schule, folgt: [{ notiz: "{person} geht auf {wert}" }] }]
  - schluessel: dinge
    titel: Dinge
    kurz: was fehlen würde
    minuten: 2
    seiten:
      - schluessel: dinge
        titel: Was wäre ärgerlich?
        wozu: Für die Garantie.
        fragen:
          - schluessel: dinge
            art: liste
            plus: Noch etwas
            folgt: [{ mappe: { typ: "haushalt:anschaffung", name: "{wert}", werte: { gegenstand: "{wert}" } } }]
          - { schluessel: beleg, art: auswahl, text: Beleg?, mehrere: true, aus: [dinge], folgt: [{ fehlt: "Kaufbeleg {wert}" }] }
  - schluessel: vertraege
    titel: Verträge
    kurz: Handy, Strom
    seiten:
      - schluessel: vertraege
        titel: Welche?
        wozu: Für Fristen.
        fragen:
          - schluessel: vertraege
            art: auswahl
            mehrere: true
            antworten:
              - { schluessel: handy, text: Handy }
              - { schluessel: garage, text: Garage, wenn: { frage: fahrt, eine_von: [auto] } }
          - { schluessel: eigene, art: liste, text: Noch mehr? }
      - schluessel: vertrag_wer
        titel: Und wer kümmert sich?
        wozu: Für die Zuständigkeit.
        fragen:
          - schluessel: vertrag
            art: zeilen
            aus: [vertraege, eigene]
            nummer: Vertragsnummer
            extra: Läuft über die Miete
            folgt:
              - mappe: { typ: "vertraege:vertrag", kennung: vertrag, name: "{wert}", werte: { bezeichnung: "{wert}", vertragsnummer: "{nummer}" } }
                wenn: { frage: wer, keine_von: [extra, jemand] }
              - { fehlt: "Vertrag {wert}", wenn: { frage: wer, andere: false } }
              - { notiz: "{wert} läuft über die Miete", wenn: { frage: wer, eine_von: [extra] } }
  - schluessel: gesundheit
    titel: Gesundheit
    kurz: Impfpass
    teil: ich
    vertraulich: true
    seiten:
      - schluessel: gesund
        titel: Welche Papiere?
        wozu: Nur Papiere.
        fragen: [{ schluessel: praxis, art: eingabe, folgt: [{ notiz: "{wert}" }] }]
`;
const lies = (yaml: string) => pruefeKennenlernen(parse(yaml) as Record<string, unknown>);
const K = lies(FRAGEN).gespraech as Kennenlernen;
const TOM = { name: 'Tom', art: 'erwachsen' as const };
const MIA = { name: 'Mia Berg', art: 'kind' as const };
const stand = (antworten: GespraechStand['antworten'], mehr?: GespraechStand['mehr']): GespraechStand => ({
  ich: 'Lena',
  nachname: 'Muster',
  antworten,
  mehr,
});
const AUTO = { leute: [TOM], fahrt: ['auto'] };
const wo = (s: GespraechStand) =>
  themenAus(new Durchgang(K, s)).map((x) => [
    x.thema.schluessel,
    ...x.seiten.map((y) => [y.seite.schluessel, y.nr, y.person].filter(Boolean).join(' ')),
  ]);

describe('Kennenlernen: Themen (#2522)', () => {
  it('erscheinen nur, wenn es etwas zu fragen gibt; Seiten je Kind und in beliebiger Zahl', () => {
    assert.deepEqual(lies(FRAGEN).fehler, []);
    assert.deepEqual(wo(stand({})), [
      ['dinge', 'dinge'],
      ['vertraege', 'vertraege'],
      ['gesundheit', 'gesund'],
    ]);
    const s = stand({ leute: [TOM, MIA], fahrt: ['auto'], vertraege: ['garage'] }, { auto: 2 });
    assert.deepEqual(wo(s).slice(0, 2), [
      ['fahrzeuge', 'auto', 'auto 2', 'auto 3'],
      ['kinder', 'kind Mia Berg'],
    ]);
    assert.deepEqual(wo(s)[3], ['vertraege', 'vertraege', 'vertrag_wer']);
  });

  it('eine Mappe entsteht nach und nach: erst „Auto“, dann Name, Halter und Versicherung', () => {
    const erst = folgenAus(K, stand(AUTO));
    assert.deepEqual(erst.mappen, [
      { schluessel: 'mappe:fahrzeuge:fahrzeug:auto', typ: 'fahrzeuge:fahrzeug', name: 'Auto', werte: { bezeichnung: 'Auto', art: 'Pkw' } },
    ]);
    const f = folgenAus(
      K,
      stand(
        { ...AUTO, auto_name: 'Rotes Auto', auto_hu: '2027-09-30', auto_wer: ['Tom'], auto_vers: 'Ahorn', 'auto_name#2': 'Bulli' },
        { auto: 2 },
      ),
    );
    assert.deepEqual(
      f.mappen.map((m) => [m.name, m.schluessel]),
      [
        ['Rotes Auto', 'mappe:fahrzeuge:fahrzeug:auto'],
        ['Tom Muster', 'mappe:basis:person:person@Tom'],
        ['Ahorn', 'mappe:basis:organisation:{"name":"Ahorn","art":"Versicherung"}'],
        ['Kfz-Versicherung Rotes Auto', 'mappe:vertraege:vertrag:kfz'],
        ['Bulli', 'mappe:fahrzeuge:fahrzeug:auto#2'],
      ],
    );
    assert.deepEqual(f.mappen[0].werte, {
      bezeichnung: 'Rotes Auto',
      art: 'Pkw',
      hu: '2027-09-30',
      halter: { auf: 'mappe:basis:person:person@Tom' },
    });
    assert.deepEqual([f.naechstes, f.fehlt, f.notizen], [['HU 09/2027 für Rotes Auto'], [], ['Rotes Auto: Tom kümmert sich']]);
    assert.deepEqual([...f.pakete].sort(), ['basis', 'fahrzeuge', 'vertraege']);
  });

  it('ohne Nachnamen kein Verweis auf einen Menschen; wer nicht mehr dabei ist, zählt nicht', () => {
    const s = stand({ ...AUTO, auto_name: 'Rotes Auto', auto_wer: ['Tom'] });
    assert.equal(folgenAus(K, { ...s, nachname: undefined }).mappen.length, 1);
    assert.deepEqual(folgenAus(K, { ...s, antworten: { ...s.antworten, leute: [] } }).notizen, []);
  });

  it('Listen: je Zeile eine Mappe, die Zeilen stehen weiter zur Wahl', () => {
    const f = folgenAus(K, stand({ dinge: ['Laptop', ' ', 'Sofa'], beleg: ['Sofa', 'Alt'] }));
    assert.deepEqual([f.mappen.map((m) => m.name), f.fehlt], [['Laptop', 'Sofa'], ['Kaufbeleg Sofa']]);
  });

  it('Zeilen: wer sich kümmert, entscheidet, was entsteht und was fehlt', () => {
    const s = stand({
      leute: [TOM],
      vertraege: ['handy'],
      eigene: ['Garten', 'Strom'],
      vertrag: [
        { zeile: 'handy', nummer: '77' },
        { zeile: 'handy', nr: 2, wer: 'Tom' },
        { zeile: 'Strom', wer: 'extra' },
        { zeile: 'weg', wer: 'Lena' },
      ],
    });
    const f = folgenAus(K, s);
    assert.deepEqual(
      f.mappen.map((m) => [m.schluessel.split(':').at(-1), m.name, m.werte.vertragsnummer]),
      [
        ['vertrag/handy', 'Handy', '77'],
        ['vertrag/handy#2', 'Handy (2)', undefined],
        ['vertrag/Garten', 'Garten', undefined],
      ],
    );
    assert.deepEqual([f.fehlt, f.notizen], [['Vertrag Handy', 'Vertrag Garten'], ['Strom läuft über die Miete']]);
  });

  it('Zeilen: Anbieter oder Nummer fehlen nur bei eigenen Verträgen, bis sie dastehen (#2620)', () => {
    const f = (vertrag: Zeile[]) => folgenAus(K, stand({ vertraege: ['handy'], vertrag })).fehlt.filter((x) => x.includes(':'));
    assert.deepEqual(f([{ zeile: 'handy', wer: 'Lena' }]), ['Handy: Anbieter und Vertragsnummer']);
    assert.deepEqual(f([{ zeile: 'handy', wer: 'Lena', anbieter: 'Funk AG' }]), ['Handy: Vertragsnummer']);
    assert.deepEqual(f([{ zeile: 'handy', wer: 'Lena', anbieter: 'Funk AG', nummer: '77' }]), []);
    assert.deepEqual(f([{ zeile: 'handy', wer: 'Tom' }]), []);
  });

  it('Ein unlesbares Datum zählt nicht als Antwort und steht unter „Fehlt noch“ (#2620)', () => {
    for (const auto_hu of ['gdfgdfgdf', '2027-13-45']) {
      const f = folgenAus(K, stand({ ...AUTO, auto_name: 'Rotes Auto', auto_hu }));
      assert.equal(f.mappen.find((m) => m.typ === 'fahrzeuge:fahrzeug')!.werte.hu, undefined);
      assert.deepEqual([f.naechstes, f.fehlt], [[], ['Rotes Auto: Nächste HU']]);
    }
  });

  it('„Weiß ich gerade nicht“ ist keine Antwort und steht unter „Fehlt noch“ (#2620)', () => {
    const k = lies(
      FRAGEN.replace('genau: monat, text: Nächste HU', 'genau: monat, nachsehen: true, kurz: HU, text: Nächste HU'),
    ).gespraech!;
    const { antworten } = bereinigeStand({ antworten: { ...AUTO, auto_name: 'Rotes Auto', auto_hu: false, auto_vers: false } }, k);
    assert.deepEqual([antworten.auto_hu, antworten.auto_vers], [false, undefined], 'nur wo der Knopf steht');
    const f = folgenAus(k, stand(antworten));
    assert.deepEqual([f.naechstes, f.fehlt], [[], ['Rotes Auto: HU']]);
  });

  it('Bei einem ungewöhnlichen Datum fragt Ablago nach (#2620)', () => {
    const frage = (genau: 'monat' | 'monatsanfang' | undefined, iso: string) =>
      ungewoehnlich({ schluessel: 'x', art: 'datum', genau }, iso, '2026-12-27');
    assert.deepEqual(
      [frage('monat', '2019-05-31'), frage('monat', '2026-12-31'), frage('monat', '2207-05-31'), frage('monat', 'bald')],
      ['vorbei', null, 'weit', null],
    );
    assert.deepEqual([frage('monatsanfang', '2019-05-01'), frage('monatsanfang', '2028-05-01')], [null, 'kommt']);
    assert.deepEqual([frage(undefined, '2019-05-01'), frage(undefined, '1019-05-01')], [null, 'weit']);
  });

  it('Felder mit mehreren Verweisen: alle Gewählten', () => {
    const k = lies(FRAGEN.replace('halter: { person: auto_wer }', 'halter: { personen: auto_wer }')).gespraech!;
    const f = folgenAus(k, stand({ ...AUTO, auto_name: 'Rotes Auto', auto_wer: ['Lena', 'Tom'] }));
    assert.deepEqual(f.mappen[0].werte.halter, { auf: ['mappe:basis:person:person', 'mappe:basis:person:person@Tom'] });
  });

  it('Vertrauliches lässt sich weglassen', () => {
    const s = stand({ praxis: 'Praxis Ahorn' });
    assert.deepEqual(folgenAus(K, s).notizen, ['Praxis Ahorn']);
    assert.deepEqual(folgenAus(K, s, 'de', { ohneVertrauliches: true }).notizen, []);
  });

  it('merkt sich nur, was zur Frage passt', () => {
    const x = bereinigeStand(
      {
        antworten: {
          leute: [TOM, MIA],
          'schule@Mia Berg': 'Ahornschule',
          'schule@Fremd': 'weg',
          auto_hu: 'bald',
          'auto_hu#2': '2027-09-30',
          dinge: ['Laptop', 7, ''],
          vertrag: [{ zeile: 'handy', nr: 999, wer: 'Tom', fremd: 1 }, { nr: 2 }],
        },
        mehr: { auto: 500, dinge: 2, fremd: 1 },
        themen: ['dinge', 'fremd'],
        seite: 'auto#2',
      },
      K,
    );
    assert.deepEqual(x, {
      zustand: 'neu',
      antworten: {
        leute: [TOM, MIA],
        auto_hu: 'bald',
        'auto_hu#2': '2027-09-30',
        dinge: ['Laptop', ''],
        vertrag: [{ zeile: 'handy', wer: 'Tom' }],
        'schule@Mia Berg': 'Ahornschule',
      },
      andere: {},
      seite: 'auto#2',
      mehr: { auto: 20 },
      themen: ['dinge'],
    });
  });

  it('nennt Fehler mit ihrer Stelle', () => {
    const fehler = (alt: string, neu: string) => {
      assert.ok(FRAGEN.includes(alt), alt);
      return lies(FRAGEN.replace(alt, neu)).fehler.join('\n');
    };
    assert.match(fehler('minuten: 2', 'minuten: 0'), /themen\[2\]: minuten/);
    assert.match(fehler('je: kind', 'je: hund'), /themen\[1\]\.seiten\[0\]: je erwartet/);
    assert.match(fehler('aus: [vertraege, eigene]', 'aus: [leute]'), /aus erwartet/);
    assert.match(fehler('aus: [dinge]', 'aus: [fahrt]'), /aus erwartet/);
    assert.match(fehler('person: auto_wer', 'person: auto_name'), /„halter“ erwartet/);
    assert.match(fehler('gleich: [name]', 'gleich: [ort]'), /gleich nennt/);
    assert.match(fehler('genau: monat', 'genau: tag'), /genau erwartet/);
    assert.match(fehler('kennt: fahrt', 'kennt: flug'), /flug/);
    assert.match(fehler('{ notiz: "{wert}" }', '{ notiz: "{wer}" }'), /Platzhalter „wer“/);
    assert.match(fehler('art: liste\n            plus', 'art: eingabe\n            plus'), /unbekannte Angabe plus/);
  });
});

const LENA = { id: 'lena', name: 'Lena Muster', rolle: 'admin' } as Benutzer;

describe('Kennenlernen: aus Themen einrichten (#2522)', () => {
  it('legt Verwiesenes zuerst an, ergänzt später und lässt Änderungen von Hand stehen', async () => {
    const gemerkt: Record<string, unknown> = {};
    const mappen: Mappe[] = [{ id: 'alt', typId: 't-org', werte: { name: 'ahorn', art: 'Lieferant' } } as unknown as Mappe];
    const paket = (id: string, typen: Record<string, string>, mehr = {}) => ({ id, typen, ...mehr }) as unknown as InstalliertesPaket;
    const d = new KennenlernenDienst({
      einstellungen: async () => gemerkt,
      setzeEinstellung: async (_b, k, w) => void (gemerkt[k] = structuredClone(w)),
      pakete: async () => [
        paket('zuhause', {}, { kennenlernen: K }),
        paket('basis', { person: 't-person', organisation: 't-org' }),
        paket('fahrzeuge', { fahrzeug: 't-fahrzeug' }),
        paket('vertraege', { vertrag: 't-vertrag' }, { vorgaben: { versicherung: { mappe: 'v-vers' } } }),
      ],
      felder: async (typId) => (typId === 't-person' ? [{ key: 'beziehung', label: 'Beziehung', mehrfach: true }] : []),
      mappen: async (typId) => mappen.filter((m) => m.typId === typId),
      setzeLand: async () => undefined,
      legeAn: async (_b, typId, werte) => {
        const m = { id: `m${mappen.length}`, typId, werte: { ...werte } } as unknown as Mappe;
        mappen.push(m);
        return m;
      },
      aendere: async (_b, id, werte) => Object.assign(mappen.find((m) => m.id === id)!.werte, werte),
      wendeAn: async () => new Set(),
      benenne: async () => undefined,
      nutzer: async () => [],
      rechte: async () => ({ lesen: new Set(), anlegen: new Set() }),
      lesbar: async (_b, ids) => new Set(ids),
    });
    const merke = (antworten: GespraechStand['antworten'], mehr = {}) => d.merke(LENA, 'zuhause', { antworten, ...mehr });
    const werte = (typId: string) => mappen.filter((m) => m.typId === typId).map((m) => m.werte);

    await merke(AUTO);
    await d.einrichten(LENA, 'zuhause');
    assert.deepEqual(werte('t-fahrzeug'), [{ bezeichnung: 'Auto', art: 'Pkw' }]);

    const mehr = { ...AUTO, auto_name: 'Rotes Auto', auto_wer: ['Tom'], auto_vers: 'Ahorn' };
    await merke(mehr);
    const e = await d.einrichten(LENA, 'zuhause');
    assert.deepEqual(
      e.mappen.map((m) => m.text),
      ['Tom Muster', 'Rotes Auto', 'Ahorn', 'Kfz-Versicherung Rotes Auto'],
    );
    assert.deepEqual(werte('t-person'), [{ vorname: 'Tom', nachname: 'Muster', beziehung: ['Familie'] }]);
    const [auto] = werte('t-fahrzeug');
    assert.deepEqual(auto, { bezeichnung: 'Rotes Auto', art: 'Pkw', halter: 'm2' });
    assert.deepEqual(werte('t-org'), [{ name: 'ahorn', art: 'Lieferant' }], 'die vorhandene Organisation genügt');
    assert.deepEqual(werte('t-vertrag'), [{ bezeichnung: 'Kfz-Versicherung Rotes Auto', art: 'v-vers', von: 'alt' }]);

    auto.bezeichnung = 'Mein Schatz';
    await merke({ ...mehr, auto_name: 'Blaues Auto', auto_hu: '2027-09-30' });
    await d.einrichten(LENA, 'zuhause');
    assert.deepEqual(auto, { bezeichnung: 'Mein Schatz', art: 'Pkw', halter: 'm2', hu: '2027-09-30' });

    // Abgewählt: Das Auto entsteht ohne Verweis.
    await merke({ ...mehr, 'auto_name#2': 'Bulli', 'auto_wer#2': ['Lena'] }, { mehr: { auto: 1 }, ohne: ['mappe:basis:person:person'] });
    await d.einrichten(LENA, 'zuhause');
    assert.deepEqual(werte('t-fahrzeug')[1], { bezeichnung: 'Bulli', art: 'Pkw' });
  });
});
