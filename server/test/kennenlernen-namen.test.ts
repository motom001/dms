/** Kennenlernen: Firmen und Personen vorschlagen, die Ablago schon kennt (#2658). Alle Namen sind erfunden. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Antwort, FrageAngabe, Kennenlernen } from '../../shared/src/kennenlernen';
import { Durchgang } from '../../shared/src/kennenlernen-ablauf';
import { folgenAus } from '../../shared/src/kennenlernen-folgen';
import {
  bekannteFuer,
  fastGleich,
  genannte,
  namenIn,
  namensfeld,
  namensVorschlaege,
  type Bekannt,
} from '../../shared/src/kennenlernen-namen';
import type { Benutzer, Mappe } from '../../shared/src/model';
import type { InstalliertesPaket } from '../../shared/src/pakete';
import { KennenlernenDienst } from '../src/entdecken/kennenlernen';

const org = (name: string, art?: string) => ({
  mappe: { typ: 'basis:organisation', gleich: ['name'], name, werte: { name, ...(art ? { art } : {}) } },
});
const VERMIETER = { typ: 'basis:person', kennung: 'vermieter', name: '{vermieter}', werte: { nachname: '{vermieter}' } };
const FRAGEN = {
  fuer: 'privat',
  vorstellung: { titel: '', text: '', bitte: '' },
  dank: { titel: '', text: '' },
  seiten: [
    { schluessel: 'leute', teil: 'alle', titel: 'Wer?', wozu: '', fragen: [{ schluessel: 'leute', art: 'haushalt' }] },
    {
      schluessel: 'wohnen',
      teil: 'alle',
      titel: 'Wohnen',
      wozu: '',
      fragen: [
        { schluessel: 'feger', art: 'eingabe', folgt: [org('{wert}', 'Handwerker')] },
        {
          schluessel: 'art',
          art: 'auswahl',
          antworten: [
            { schluessel: 'privat', text: 'Privat', folgt: [{ mappe: VERMIETER }] },
            { schluessel: 'firma', text: 'Firma', folgt: [org('{vermieter}', 'Vermieter')] },
          ],
        },
        { schluessel: 'vermieter', art: 'eingabe' },
        { schluessel: 'telefon', art: 'eingabe' },
        { schluessel: 'betriebe', art: 'liste', folgt: [org('{wert}', 'Handwerker')] },
      ],
    },
    {
      schluessel: 'konto',
      teil: 'alle',
      titel: 'Konto',
      wozu: '',
      mappe: { typ: 'finanzen:konto', name: 'Konto', reiter: '', leer: '', werte: { bank: org('{bank}', 'Bank') } },
      fragen: [
        { schluessel: 'bank', art: 'eingabe' },
        { schluessel: 'namen', art: 'liste' },
        {
          schluessel: 'vertrag',
          art: 'zeilen',
          aus: ['namen'],
          folgt: [{ mappe: { typ: 'vertraege:vertrag', name: '{wert}', werte: { name: '{wert}', von: org('{anbieter}') } } }],
        },
      ],
    },
  ],
} as unknown as Kennenlernen;

const lage = (antworten: Record<string, Antwort> = {}) => {
  const stand = { ich: 'Lena', nachname: 'Muster', antworten };
  const d = new Durchgang(FRAGEN, stand);
  const feld = (k: string) => {
    const jetzt = d.schritte.find((x) => x.fragen.some((f) => f.schluessel === k))!;
    return namensfeld(d, jetzt, d.frage(k)!);
  };
  return { feld, folgen: folgenAus(FRAGEN, stand, 'de') };
};
const firma = (name: string, ...art: string[]): Bekannt => ({ typ: 'basis:organisation', name, art });
const namen = (l: Bekannt[]) => l.map((x) => x.name);

describe('Kennenlernen: bekannte Firmen und Personen (#2658)', () => {
  it('erkennt an den Folgen, wo ein Name gefragt ist und welche Art passt', () => {
    const { feld } = lage({ namen: ['Strom'] });
    const o = ['basis:organisation'];
    assert.deepEqual(feld('feger'), { typen: o, art: ['Handwerker'] });
    assert.deepEqual(feld('betriebe'), { typen: o, art: ['Handwerker'] });
    assert.deepEqual(feld('bank'), { typen: o, art: ['Bank'] });
    assert.deepEqual(feld('vertrag'), { typen: o, art: [] });
    for (const k of ['telefon', 'namen', 'art', 'leute']) assert.equal(feld(k), null, k);
  });

  it('Person oder Firma: Solange es offen ist beides, danach nur, was gewählt ist', () => {
    assert.deepEqual(lage().feld('vermieter')!.typen, ['basis:person', 'basis:organisation']);
    assert.deepEqual(lage({ art: ['privat'] }).feld('vermieter')!.typen, ['basis:person']);
    assert.deepEqual(lage({ art: ['firma'] }).feld('vermieter'), { typen: ['basis:organisation'], art: ['Vermieter'] });
  });

  it('kennt, wer im Gespräch schon vorkam, aber nicht den Haushalt', () => {
    const { folgen } = lage({
      leute: [{ name: 'Tom', art: 'erwachsen', nachname: 'Muster' }],
      feger: 'Kaminkehrerei Ahorn',
      art: ['privat'],
      vermieter: 'Birke',
    });
    assert.deepEqual(genannte(folgen), [
      { typ: 'basis:organisation', name: 'Kaminkehrerei Ahorn', art: ['Handwerker'] },
      { typ: 'basis:person', name: 'Birke' },
    ]);
  });

  it('passende Art zuerst, darin Anfang vor Mitte, jeder Name einmal', () => {
    const alle = [
      firma('Birkenbank', 'Bank'),
      firma('Ahorn Bank', 'Bank'),
      { ...firma('Kaminkehrerei Ahorn', 'Handwerker'), da: true },
      firma('kaminkehrerei ahorn'),
      { typ: 'basis:person', name: 'Hanna Ahorn' } as Bekannt,
    ];
    const fuer = bekannteFuer({ typen: ['basis:organisation'], art: ['Handwerker'] }, alle);
    assert.deepEqual(namen(fuer), ['Kaminkehrerei Ahorn', 'Ahorn Bank', 'Birkenbank']);
    assert.equal(fuer[0].da, true);
    assert.deepEqual(namen(namensVorschlaege('ahorn', fuer)), ['Kaminkehrerei Ahorn', 'Ahorn Bank']);
    const banken = bekannteFuer({ typen: ['basis:organisation'], art: [] }, alle);
    assert.deepEqual(namen(namensVorschlaege('bank', banken)), ['Ahorn Bank', 'Birkenbank']);
    assert.deepEqual(namen(namensVorschlaege('birke', banken)), ['Birkenbank']);
    assert.deepEqual(namen(namensVorschlaege('ahorn', banken)), ['Ahorn Bank', 'Kaminkehrerei Ahorn']);
    assert.deepEqual(namen(namensVorschlaege('', fuer)), namen(fuer));
    assert.deepEqual(namensVorschlaege('esche', fuer), []);
  });

  it('fragt nur bei fast gleichen Namen nach', () => {
    const alle = [
      { ...firma('Ahorn Versicherung AG'), da: true },
      firma('Ahorn Versicherungen'),
      firma('Müller GmbH & Co. KG'),
      firma('Esche'),
      firma('Praxis 12'),
    ];
    for (const [text, name] of [
      ['Ahorn Versicherungen', 'Ahorn Versicherung AG'],
      ['ahorn-versicherung', 'Ahorn Versicherung AG'],
      ['Ahorn Versciherung', 'Ahorn Versicherung AG'],
      ['Mueller', 'Müller GmbH & Co. KG'],
    ])
      assert.equal(fastGleich(text, alle)?.name, name, text);
    for (const text of ['Ahorn', 'Birke Versicherung', 'Buche', 'Praxis 13', 'ahorn versicherung ag', '', 'GmbH'])
      assert.equal(fastGleich(text, alle), undefined, text);
  });

  it('tauscht genau den einen Namen aus', () => {
    const f = (art: string) => ({ schluessel: 'x', art }) as FrageAngabe;
    assert.deepEqual(namenIn(f('liste'), ['A', 'B'], 'Lena')[1].statt('C'), ['A', 'C']);
    const zeilen = [
      { zeile: 'a', wer: 'Tom', anbieter: 'alt' },
      { zeile: 'b', wer: 'Lena', anbieter: 'B' },
    ];
    const [eigener, ...mehr] = namenIn(f('zeilen'), zeilen, 'Lena');
    assert.deepEqual([eigener.name, mehr], ['B', []]);
    assert.deepEqual(eigener.statt('C'), [zeilen[0], { ...zeilen[1], anbieter: 'C' }]);
    assert.deepEqual(namenIn(f('eingabe'), false, 'Lena'), []);
  });

  it('schlägt nur vor, was die Person lesen darf, und nimmt die Person mit ganzem Namen', async () => {
    const m = (id: string, typId: string, titel: string, werte = {}) => ({ id, typId, titel, werte }) as unknown as Mappe;
    const bestand = [
      m('o1', 'o', 'Ahorn Bank', { art: ['Bank'] }),
      m('o2', 'o', 'Geheim GmbH'),
      m('p1', 'p', 'Hanna Ahorn', { vorname: 'Hanna', nachname: 'Ahorn' }),
      m('p2', 'p', 'Kim Verborgen'),
    ];
    const gemerkt: Record<string, unknown> = {};
    const angelegt: string[] = [];
    const dienst = new KennenlernenDienst({
      einstellungen: async () => gemerkt,
      setzeEinstellung: async (_b, k, w) => void (gemerkt[k] = structuredClone(w)),
      benenne: async () => undefined,
      setzeLand: async () => undefined,
      pakete: async () =>
        [
          { id: 'zuhause', typen: {}, kennenlernen: FRAGEN },
          { id: 'basis', typen: { organisation: 'o', person: 'p' } },
        ] as unknown as InstalliertesPaket[],
      mappen: async (typ) => bestand.filter((x) => x.typId === typ),
      felder: async () => [],
      legeAn: async (_b, typ, werte) => (angelegt.push(String(werte.nachname)), m(`neu${angelegt.length}`, typ, '')),
      aendere: async () => undefined,
      nutzer: async () => [],
      rechte: async () => ({ lesen: new Set<string>(), anlegen: new Set<string>() }),
      lesbar: async (_b, ids) => new Set(ids.filter((x) => !['o2', 'p2'].includes(x))),
      wendeAn: async () => new Set(),
    });
    const ich = { id: 'lena', name: 'Lena Muster', email: 'lena@example.org', rolle: 'admin' } as Benutzer;
    assert.deepEqual(await dienst.bekannte(ich), [
      { typ: 'basis:organisation', name: 'Ahorn Bank', art: ['Bank'] },
      { typ: 'basis:person', name: 'Hanna Ahorn' },
    ]);
    assert.deepEqual(await dienst.bekannte(ich, { vertretung: true }), []);
    const richteEin = async (vermieter: string) => {
      delete gemerkt.kennenlernen;
      await dienst.merke(ich, 'zuhause', { antworten: { art: ['privat'], vermieter } });
      const { ergebnis } = await dienst.einrichten(ich, 'zuhause');
      return Object.entries(ergebnis.mappen).find(([k]) => k.endsWith(':vermieter'))?.[1];
    };
    assert.equal(await richteEin('Hanna Ahorn'), 'p1');
    assert.ok(!angelegt.includes('Hanna Ahorn'));
    // Nicht Lesbares verrät sich nicht: Es entsteht eine neue Mappe.
    assert.match((await richteEin('Kim Verborgen'))!, /^neu/);
  });
});
