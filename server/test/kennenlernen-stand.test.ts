/**
 * Kennenlernen im Server (#2520): welches Gespräch dran ist, was gemerkt wird und was dabei wegfällt. Namen sind erfunden.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Kennenlernen } from '../../shared/src/kennenlernen';
import { bereinigeStand, waehle } from '../../shared/src/kennenlernen-stand';
import type { Benutzer } from '../../shared/src/model';
import type { InstalliertesPaket } from '../../shared/src/pakete';
import { KennenlernenDienst } from '../src/entdecken/kennenlernen';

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
const LENA = { id: 'lena', rolle: 'admin' } as Benutzer;
const TOM = { id: 'tom', rolle: 'mitglied' } as unknown as Benutzer;

function dienst(...pakete: InstalliertesPaket[]) {
  const gemerkt: Record<string, Record<string, unknown>> = {};
  return new KennenlernenDienst({
    einstellungen: async (b) => gemerkt[b.id] ?? {},
    setzeEinstellung: async (b, k, w) => void (gemerkt[b.id] = { ...gemerkt[b.id], [k]: w }),
    pakete: async () => pakete,
    jetzt: () => new Date('2026-12-26T10:00:00Z'),
  });
}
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
