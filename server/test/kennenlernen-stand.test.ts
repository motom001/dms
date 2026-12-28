/**
 * Kennenlernen im Server (#2520): welches Gespräch dran ist, was gemerkt wird und was dabei wegfällt. Namen sind erfunden.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Kennenlernen } from '../../shared/src/kennenlernen';
import { bereinigeStand, waehle } from '../../shared/src/kennenlernen-stand';
import type { Benutzer, Mappe } from '../../shared/src/model';
import type { InstalliertesPaket } from '../../shared/src/pakete';
import { KennenlernenDienst } from '../src/entdecken/kennenlernen';
import { Fachfehler } from '../src/grundlagen/fehler';

const FRAGEN: Kennenlernen = {
  fuer: 'privat',
  vorstellung: { titel: 'Hallo', text: 'Ich bin Ablago.', bitte: 'Hast du Zeit?' },
  dank: { titel: 'Danke', text: 'Bis bald.' },
  seiten: [
    { schluessel: 'leute', titel: 'Wer?', wozu: 'Für Briefe.', teil: 'alle', fragen: [{ schluessel: 'leute', art: 'haushalt' }] },
    {
      schluessel: 'beruf',
      titel: 'Beruf?',
      wozu: 'Für Gehaltszettel.',
      teil: 'ich',
      andere: { titel: 'Und {person}?' },
      fragen: [
        {
          schluessel: 'beruf',
          art: 'auswahl',
          mehrere: true,
          antworten: [
            { schluessel: 'angestellt', text: 'Angestellt' },
            { schluessel: 'rente', text: 'In Rente' },
            { schluessel: 'nichts', text: 'Nichts', allein: true },
          ],
        },
        { schluessel: 'firma', art: 'eingabe', text: 'Firma' },
        { schluessel: 'jahre', art: 'zahl', text: 'Jahre' },
      ],
    },
  ],
};
const paket = (id: string, kennenlernen?: Kennenlernen, mehr = {}) => ({ id, kennenlernen, ...mehr }) as InstalliertesPaket;
const LENA = { id: 'lena', name: 'Lena Muster', rolle: 'admin' } as Benutzer;
const TOM = { id: 'tom', rolle: 'mitglied' } as unknown as Benutzer;

function dienst(...pakete: InstalliertesPaket[]) {
  const gemerkt: Record<string, Record<string, unknown>> = {};
  return new KennenlernenDienst({
    einstellungen: async (b) => gemerkt[b.id] ?? {},
    setzeEinstellung: async (b, k, w) => void (gemerkt[b.id] = { ...gemerkt[b.id], [k]: w }),
    pakete: async () => pakete,
    felder: async () => [],
    mappen: async (typId) => mappen.filter((m) => m.typId === typId),
    setzeLand: async (_b, id, land) => void (mappen.find((m) => m.id === id)!.land = land),
    legeAn: async (_b, typId, werte) => {
      if (werte.name === 'Kaputt') throw new Fachfehler(422, 'Pflichtfeld fehlt');
      if (werte.name === 'Absturz' && absturz.an) throw new Error('weg');
      const m = { id: `m${mappen.length + 1}`, typId, werte } as unknown as Mappe;
      mappen.push(m);
      return m;
    },
    aendere: async (_b, id, werte) => Object.assign(mappen.find((m) => m.id === id)!.werte, werte),
    wendeAn: async () => new Set(),
    benenne: async () => undefined,
    jetzt: () => new Date('2026-12-26T10:00:00Z'),
    nutzer: async () => [],
    rechte: async () => ({ lesen: new Set(), anlegen: new Set() }),
    lesbar: async (_b, ids) => new Set(ids),
  });
}
const mappen: Mappe[] = [];
const absturz = { an: false };
const FERTIG = { zustand: 'fertig', antworten: {}, andere: {} };

describe('Kennenlernen: welches Gespräch dran ist (#2520)', () => {
  it('ohne Paket mit Fragen, in Vertretung und ohne Verwaltung keines', async () => {
    assert.equal((await dienst(paket('haus')).stand(LENA)).gespraech, null);
    const d = dienst(paket('zuhause', FRAGEN));
    assert.equal((await d.stand(LENA, { vertretung: true })).gespraech, null);
    assert.equal((await d.stand(TOM)).gespraech, null);
    assert.equal((await d.stand(LENA)).gespraech?.stand.zustand, 'neu');
  });

  it('erst zu Hause, dann der Betrieb; angehaltene Pakete fragen nicht', async () => {
    const d = dienst(
      paket('betrieb', { ...FRAGEN, fuer: 'beruflich' }),
      paket('zuhause', FRAGEN),
      paket('alt', FRAGEN, { angehalten: true }),
    );
    assert.equal((await d.stand(LENA)).gespraech?.paket, 'zuhause');
    await d.merke(LENA, 'zuhause', FERTIG);
    assert.equal((await d.stand(LENA)).gespraech?.paket, 'betrieb');
    await d.merke(LENA, 'betrieb', FERTIG);
    assert.equal((await d.stand(LENA)).gespraech?.stand.zustand, 'fertig');
    await assert.rejects(d.merke(LENA, 'alt', FERTIG), /gibt es nicht/);
    await assert.rejects(d.merke(TOM, 'zuhause', FERTIG), /gibt es nicht/);
  });

  it('merkt Antworten je Person und Paket, mit Zeitpunkt', async () => {
    const d = dienst(paket('zuhause', FRAGEN));
    const stand = { zustand: 'pause', seite: 'beruf', antworten: { beruf: ['rente'] }, andere: {} };
    await d.merke(LENA, 'zuhause', stand);
    assert.deepEqual((await d.stand(LENA)).gespraech?.stand, { ...stand, am: '2026-12-26T10:00:00.000Z' });
  });
});

describe('Kennenlernen: was gemerkt wird (#2520)', () => {
  const sauber = (antworten: unknown, andere: unknown = {}) => bereinigeStand({ zustand: 'pause', antworten, andere }, FRAGEN);

  it('nur, was zu den Fragen passt', () => {
    assert.deepEqual(sauber({ beruf: ['rente', 'pirat'], firma: 7, jahre: -1, fremd: 'x' }).antworten, { beruf: ['rente'] });
    assert.deepEqual(sauber({ beruf: ['rente', 'nichts'] }).antworten, { beruf: ['nichts'] });
    assert.equal(bereinigeStand('Unsinn', FRAGEN).zustand, 'neu');
  });

  it('Antworten für andere nur, solange die Person dabei und erwachsen ist', () => {
    const leute = [
      { name: 'Tom', art: 'erwachsen' },
      { name: 'Mia', art: 'kind' },
      { name: ' tom ', art: 'erwachsen' },
    ];
    const x = sauber({ 'beruf@Tom': ['rente'], 'beruf@Mia': ['rente'], 'beruf@Eva': ['rente'], leute }, { beruf: ['Tom', 'Eva'] });
    assert.deepEqual(x.antworten['beruf@Tom'], ['rente']);
    assert.deepEqual(Object.keys(x.antworten).sort(), ['beruf@Tom', 'leute']);
    assert.deepEqual(x.andere, { beruf: ['Tom'] });
    assert.equal((x.antworten.leute as unknown[]).length, 2);
  });

  it('Antippen: noch einmal nimmt zurück, „allein“ schließt den Rest aus', () => {
    const f = FRAGEN.seiten[1].fragen[0];
    assert.deepEqual(waehle(f, ['rente'], 'angestellt'), ['rente', 'angestellt']);
    assert.deepEqual(waehle(f, ['rente'], 'nichts'), ['nichts']);
    assert.deepEqual(waehle(f, ['nichts'], 'rente'), ['rente']);
  });
});

describe('Kennenlernen: einrichten (#2521)', () => {
  const folge = (schluessel: string, name: string, typ = 'haus:ding') => ({
    schluessel,
    text: name,
    folgt: [{ mappe: { typ, name, werte: { name } } }, { fehlt: `Beleg ${name}` }],
  });
  const EINRICHTEN = {
    ...FRAGEN,
    seiten: [
      {
        schluessel: 'dinge',
        titel: 'Was?',
        wozu: 'Darum.',
        teil: 'alle',
        fragen: [
          {
            schluessel: 'dinge',
            art: 'auswahl',
            mehrere: true,
            antworten: [folge('auto', 'Auto'), folge('kaputt', 'Kaputt'), folge('absturz', 'Absturz'), folge('fern', 'Fern', 'fort:ding')],
          },
        ],
      },
    ],
  } as unknown as Kennenlernen;
  const start = async (dinge: string[], mehr = {}) => {
    mappen.length = 0;
    absturz.an = false;
    const d = dienst(paket('zuhause', EINRICHTEN), paket('haus', undefined, { typen: { ding: 'typ-ding' } }));
    await d.merke(LENA, 'zuhause', { zustand: 'pause', antworten: { dinge }, andere: {}, ...mehr });
    return d;
  };

  it('vorher entsteht nichts; zweimal bestätigt, auch gleichzeitig, entsteht nichts doppelt', async () => {
    const d = await start(['auto']);
    assert.equal(mappen.length, 0);
    const [a, b] = await Promise.all([d.einrichten(LENA, 'zuhause'), d.einrichten(LENA, 'zuhause')]);
    assert.equal(mappen.length, 1);
    assert.deepEqual(a.mappen, [{ id: 'm1', text: 'Auto', typ: 'haus:ding', typId: 'typ-ding' }]);
    assert.deepEqual(b.mappen, a.mappen);
    const { liste, gespraech } = await d.stand(LENA);
    assert.deepEqual(
      liste.map((x) => x.text),
      ['Beleg Auto'],
    );
    assert.equal(gespraech?.stand.zustand, 'fertig');
  });

  it('trägt das andere Land an neuen Mappen ein, später zählt die Mappe (#2641)', async () => {
    const d = await start(['auto'], { laender: { 'mappe:haus:ding:Auto': 'AT', fremd: 'Unsinn' } });
    const { schluessel } = (await d.folgen(LENA, 'zuhause')).folgen.mappen[0];
    const { stand } = (await d.stand(LENA)).gespraech!;
    assert.deepEqual(Object.values(stand.laender ?? {}), ['AT']);
    await d.merke(LENA, 'zuhause', { ...stand, laender: { [schluessel]: 'AT' } });
    await d.einrichten(LENA, 'zuhause');
    assert.equal(mappen[0].land, 'AT');
    mappen[0].land = 'CH';
    await d.einrichten(LENA, 'zuhause');
    assert.equal(mappen[0].land, 'CH');
  });

  it('nimmt eine Mappe, die es mit diesen Angaben schon gibt', async () => {
    const d = await start(['auto']);
    mappen.push({ id: 'alt', typId: 'typ-ding', werte: { name: ' auto ', farbe: 'rot' } } as unknown as Mappe);
    assert.equal((await d.einrichten(LENA, 'zuhause')).mappen[0].id, 'alt');
    assert.equal(mappen.length, 1);
  });

  it('Abgewähltes entsteht nicht; was nicht geht, steht mit Grund unter „Fehlt noch“', async () => {
    const auto = 'mappe:haus:ding:{"name":"Auto"}';
    const d = await start(['auto', 'kaputt', 'fern'], { ohne: [auto, 'fehlt:Beleg Auto'] });
    const e = await d.einrichten(LENA, 'zuhause');
    assert.equal(mappen.length, 0);
    assert.deepEqual(
      e.offen.map((x) => x.text),
      ['Kaputt', 'Fern'],
    );
    assert.match(e.offen[1].grund, /nicht installiert/);
    const { liste } = await d.stand(LENA);
    assert.deepEqual(
      liste.map((x) => x.text),
      ['Kaputt', 'Fern', 'Beleg Kaputt', 'Beleg Fern'],
    );
    assert.ok(liste.every((x) => x.art === 'fehlt'));
  });

  it('macht nach einem Abbruch weiter', async () => {
    const d = await start(['auto', 'absturz']);
    absturz.an = true;
    await assert.rejects(d.einrichten(LENA, 'zuhause'), /weg/);
    absturz.an = false;
    // Umbenannt: Das schon Angelegte erkennt der Server am Gemerkten, nicht am Namen.
    mappen[0].werte.name = 'Unser Auto';
    assert.equal((await d.einrichten(LENA, 'zuhause')).mappen.length, 2);
    assert.equal(mappen.length, 2);
  });

  it('das Ergebnis schreibt nur der Server; Entferntes kommt nicht wieder', async () => {
    const d = await start(['auto'], { ergebnis: { mappen: { x: 'fremd' }, liste: [] } });
    assert.equal((await d.stand(LENA)).gespraech?.stand.ergebnis, undefined);
    await d.einrichten(LENA, 'zuhause');
    await d.entferne(LENA, 'zuhause', 'fehlt:Beleg Auto');
    assert.deepEqual((await d.stand(LENA)).liste, []);
    await d.einrichten(LENA, 'zuhause');
    assert.deepEqual((await d.stand(LENA)).liste, []);
    await assert.rejects(d.einrichten(TOM, 'zuhause'), /gibt es nicht/);
  });
});
