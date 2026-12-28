/**
 * Kennenlernen (#2625): Die Person bestätigt ihren Namen und nennt ihre Anschrift einmal; beides steht danach am Konto,
 * bei ihr, bei den Menschen im Haushalt und am Zuhause. Alle Namen sind erfunden.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parse } from 'yaml';
import type { GespraechStand, Kontoname } from '../../shared/src/kennenlernen';
import { werIch } from '../../shared/src/kennenlernen-ablauf';
import { folgenAus } from '../../shared/src/kennenlernen-folgen';
import { pruefeKennenlernen } from '../../shared/src/kennenlernen-pruefen';
import { benenneUm, bereinigeStand } from '../../shared/src/kennenlernen-stand';
import type { Benutzer, Mappe } from '../../shared/src/model';
import type { InstalliertesPaket } from '../../shared/src/pakete';
import { KennenlernenDienst } from '../src/entdecken/kennenlernen';

const PERSON = 'typ: "basis:person", kennung: person, gleich: [vorname, nachname], name: "{vorname} {nachname}"';
const NAMEN = 'vorname: "{vorname}", nachname: "{nachname}"';
const FRAGEN = `
fuer: privat
vorstellung: { titel: Hallo, text: Ich bin Ablago., bitte: Hast du Zeit? }
dank: { titel: "Danke, {name}", text: Bis bald. }
seiten:
  - schluessel: ich
    titel: Wie heißt du?
    wozu: Dafür.
    fragen:
      - { schluessel: vor, art: eingabe, ich: vorname, text: Vorname }
      - { schluessel: nach, art: eingabe, ich: nachname, neben: true, text: Nachname }
      - { schluessel: strasse, art: eingabe, schmal: true, text: Straße, folgt: [{ mappe: { ${PERSON}, werte: { ${NAMEN}, strasse: "{strasse}" } } }] }
  - schluessel: leute
    titel: Wer noch?
    wozu: Dafür.
    fragen:
      - { schluessel: leute, art: haushalt, folgt: [{ mappe: { ${PERSON}, werte: { ${NAMEN}, strasse: "{strasse}" } } }] }
  - schluessel: arbeit
    teil: ich
    andere: { titel: "Und {person}?" }
    titel: Wo arbeitest du?
    wozu: Dafür.
    fragen:
      - schluessel: firma
        art: eingabe
        folgt:
          - mappe: { ${PERSON}, werte: { ${NAMEN}, organisation: { mappe: { typ: "basis:organisation", gleich: [name], name: "{wert}", werte: { name: "{wert}" } } } } }
      - { schluessel: ding_wer, art: personen, text: Wer kümmert sich?, folgt: [{ mappe: { typ: "basis:ding", name: Ding, werte: { name: Ding, halter: { person: ding_wer }, wer: { konto: ding_wer } } } }] }
`;
const lies = (text: string) => pruefeKennenlernen(parse(text) as Record<string, unknown>);
const K = lies(FRAGEN).gespraech!;
const TOM = { name: 'Tom', art: 'erwachsen' as const };
const folgen = (antworten: GespraechStand['antworten'], konto: Kontoname, mehr = {}) =>
  folgenAus(K, { ...werIch(K, antworten, konto), antworten, ...mehr }).mappen;
const LENA = { vorname: 'Lena', nachname: 'Muster' };

const nutzer = (id: string, name: string) => ({ id, name, email: `${id}@example.org` }) as Benutzer;

const aufbau = (name: string, andere: Benutzer[] = []) => {
  const gemerkt: Record<string, unknown> = {};
  const mappen: Mappe[] = [];
  const b = { id: 'b', name, email: 'lena@example.org', rolle: 'admin' } as Benutzer;
  const d = new KennenlernenDienst({
    einstellungen: async () => gemerkt,
    setzeEinstellung: async (_b, k, w) => void (gemerkt[k] = structuredClone(w)),
    wendeAn: async () => new Set(),
    benenne: async (_b, neu) => void (b.name = neu),
    pakete: async () =>
      [
        { id: 'zuhause', typen: {}, kennenlernen: K },
        { id: 'basis', typen: { person: 'person', organisation: 'org', ding: 'ding' } },
      ] as unknown as InstalliertesPaket[],
    felder: async () => [],
    mappen: async (typId) => mappen.filter((m) => m.typId === typId),
    setzeLand: async () => undefined,
    legeAn: async (_b, typId, werte) => {
      const m = { id: `m${mappen.length}`, typId, werte: { ...werte } } as unknown as Mappe;
      mappen.push(m);
      return m;
    },
    aendere: async (_b, id, werte) => Object.assign(mappen.find((m) => m.id === id)!.werte, werte),
    nutzer: async () => [b, ...andere],
    rechte: async () => ({ lesen: new Set(), anlegen: new Set() }),
    lesbar: async (_b, ids) => new Set(ids),
  });
  const einrichten = async (antworten: GespraechStand['antworten']) => {
    await d.merke(b, 'zuhause', { antworten });
    return d.einrichten(b, 'zuhause');
  };
  const ding = () => mappen.find((m) => m.typId === 'ding')?.werte;
  return { b, d, gemerkt, einrichten, ding, personen: () => mappen.filter((m) => m.typId === 'person').map((m) => m.werte) };
};

describe('Kennenlernen: wie jemand heißt (#2625)', () => {
  it('ein Konto ohne eigenen Namen wird nicht zerlegt', async () => {
    const konto = async (name: string) => {
      const { b, d } = aufbau(name);
      return (await d.stand(b)).konto!;
    };
    assert.deepEqual(await konto('Lena Muster'), LENA);
    assert.deepEqual(await konto('Lena'), { vorname: 'Lena' });
    assert.deepEqual(await konto('Mein Konto'), { vorname: 'Mein Konto', offen: true });
    assert.deepEqual(await konto('My account'), { vorname: 'My account', offen: true });
    assert.deepEqual(await konto('lena@example.org'), { vorname: 'lena@example.org', offen: true });
    assert.deepEqual(await konto(''), { vorname: 'lena@example.org', offen: true });
    assert.deepEqual(folgen({ strasse: 'Ahornweg' }, await konto('Mein Konto')), [], 'ohne Namen keine Person');
  });

  it('das Bestätigte zählt vor dem Konto, auch mit zwei Vornamen', () => {
    assert.deepEqual(werIch(K, { vor: ' ' }, LENA), { ich: 'Lena', nachname: 'Muster' });
    const [ich] = folgen({ vor: 'Lena Marie', nach: 'Beispiel', strasse: 'Ahornweg' }, { vorname: 'Mein Konto', offen: true });
    assert.deepEqual([ich.schluessel, ich.name], ['mappe:basis:person:person', 'Lena Marie Beispiel']);
    assert.deepEqual(ich.werte, { vorname: 'Lena Marie', nachname: 'Beispiel', strasse: 'Ahornweg' });
  });

  it('wer dazugehört, behält den eigenen Nachnamen; ein leerer bleibt offen', () => {
    const tom = (mehr: object) => folgen({ strasse: 'Ahornweg', leute: [{ ...TOM, ...mehr }] }, LENA)[1]?.werte;
    assert.deepEqual(tom({ nachname: 'Beispiel' }), { vorname: 'Tom', nachname: 'Beispiel', strasse: 'Ahornweg' });
    assert.equal(tom({ nachname: '' }), undefined);
    assert.equal(tom({})?.nachname, 'Muster', 'ältere Antworten');
    const leute = [{ ...TOM, nachname: ' Beispiel ' }];
    assert.deepEqual(bereinigeStand({ antworten: { leute } }, K).antworten.leute, [{ ...TOM, nachname: 'Beispiel' }]);
  });

  it('der Arbeitgeber steht auch bei der Person, für andere ebenso', () => {
    const l = folgen({ firma: 'Ahorn', 'firma@Tom': 'Linde', ding_wer: ['Lena'], leute: [{ ...TOM, nachname: 'Beispiel' }] }, LENA, {
      andere: { arbeit: ['Tom'] },
    });
    const person = (name: string) => l.find((m) => m.name === name)!;
    const org = (name: string) => ({ auf: person(name).schluessel });
    assert.deepEqual(person('Lena Muster').werte.organisation, org('Ahorn'));
    assert.deepEqual(person('Tom Beispiel').werte.organisation, org('Linde'));
    assert.deepEqual(person('Ding').werte.halter, { auf: 'mappe:basis:person:person' }, 'dieselbe Mappe');
    assert.equal(l.filter((m) => m.typ === 'basis:person').length, 2);
  });

  it('wer sich kümmert, steht mit dem eigenen Benutzer in der Mappe (#2629)', async () => {
    const leute = [{ ...TOM, nachname: 'Beispiel' }];
    const wer = async (ding_wer: string[], ...andere: Benutzer[]) => {
      const x = aufbau('Lena Muster', andere);
      await x.einrichten({ leute, ding_wer });
      return x.ding()?.wer;
    };
    assert.equal(await wer(['Lena']), 'b');
    assert.equal(await wer(['Tom'], nutzer('t', 'Tom Beispiel')), 't');
    assert.equal(await wer(['Tom'], nutzer('t', 'Tom')), 't');
    assert.equal(await wer(['Tom']), undefined, 'ohne Benutzer bleibt das Feld leer');
    assert.equal(await wer(['Tom'], nutzer('t', 'Tom Ahorn')), undefined, 'ein anderer Tom');
    assert.equal(await wer(['Tom'], nutzer('t', 'Tom'), nutzer('u', 'Tom Beispiel')), undefined, 'zwei passen');
  });

  it('der beim Weitergeben zugeordnete Benutzer zählt vor dem Namen (#2629)', async () => {
    const wer = async (konto: string) => {
      const x = aufbau('Lena Muster', [nutzer('t', 'Tom Beispiel'), nutzer('u', 'Ute Linde')]);
      const antworten = { leute: [{ ...TOM, nachname: 'Beispiel' }], ding_wer: ['Tom'] };
      await x.d.merke(x.b, 'zuhause', { antworten, konten: { Tom: konto } });
      await x.d.einrichten(x.b, 'zuhause');
      return x.ding()?.wer;
    };
    assert.equal(await wer('u'), 'u');
    assert.equal(await wer(''), undefined, 'hat keinen Zugang');
  });

  it('beim Umbenennen ziehen die eigenen Antworten nach', () => {
    const antworten = { ding_wer: ['Lena', 'Tom'], firma: 'Lena', leute: [TOM] };
    assert.deepEqual(benenneUm(K, antworten, 'Lena', 'Leni'), { ...antworten, ding_wer: ['Leni', 'Tom'] });
  });

  it('nennt Fehler im Paket', () => {
    const fehler = (alt: string, neu: string) => lies(FRAGEN.replace(alt, neu)).fehler.join('\n');
    assert.match(fehler('ich: nachname', 'ich: vorname'), /je einmal/);
    assert.match(fehler('ich: nachname', 'ich: spitzname'), /ich erwartet/);
    assert.match(fehler('schluessel: firma\n', 'schluessel: firma\n        ich: vorname\n'), /je einmal/);
    assert.match(fehler('neben: true', 'neben: ja-bitte'), /neben/);
  });
});

describe('Kennenlernen: Name und Anschrift einrichten (#2625)', () => {
  it('„Mein Konto“ bekommt den bestätigten Namen, ein eigener Kontoname bleibt', async () => {
    const x = aufbau('Mein Konto');
    assert.equal((await x.d.stand(x.b)).konto?.offen, true);
    await x.einrichten({ strasse: 'Ahornweg' });
    assert.equal(x.b.name, 'Mein Konto', 'ohne Angabe ändert sich nichts');
    await x.einrichten({ vor: 'Lena', nach: 'Muster', strasse: 'Ahornweg' });
    assert.equal(x.b.name, 'Lena Muster');
    assert.deepEqual(x.personen(), [{ vorname: 'Lena', nachname: 'Muster', strasse: 'Ahornweg' }]);
    const y = aufbau('Lena Muster');
    await y.einrichten({ vor: 'Leni', strasse: 'Ahornweg' });
    assert.equal(y.b.name, 'Lena Muster');
  });

  it('aus der schon angelegten Person „Mein Konto“ wird die richtige, ohne zweite Mappe', async () => {
    const x = aufbau('Mein Konto');
    await x.einrichten({ vor: 'Mein', nach: 'Konto', strasse: 'Ahornweg' });
    // So stand es vor #2625 da: am Vornamen des Kontos.
    x.b.name = 'Mein Konto';
    const { zuhause } = x.gemerkt.kennenlernen as { zuhause: { ergebnis: Record<'mappen' | 'werte', Record<string, unknown>> } };
    for (const teil of [zuhause.ergebnis.mappen, zuhause.ergebnis.werte]) {
      teil['mappe:basis:person:person@Mein'] = teil['mappe:basis:person:person'];
      delete teil['mappe:basis:person:person'];
    }
    await x.einrichten({ vor: 'Lena', nach: 'Muster', strasse: 'Ahornweg' });
    assert.deepEqual(x.personen(), [{ vorname: 'Lena', nachname: 'Muster', strasse: 'Ahornweg' }]);
  });
});
