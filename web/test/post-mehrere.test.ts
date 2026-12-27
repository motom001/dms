/**
 * Mehrere Post auf einmal zuordnen (#1650): je Post eine neue Mappe des gewählten Typs, die gewählte Mappe im Verweisfeld,
 * die übrigen Felder aus der Erkennung, danach aufgelöst. Ausgelassen mit Grund: keine Post, Texterkennung läuft noch,
 * Fehler beim Anlegen; abgelehnte erkannte Werte → zweiter Versuch nur mit den gewählten Werten. Ohne Browser und Server:
 * Die Wege zum Server sind hier nachgebaut. Erfundene Beispieldaten: Kontoauszüge eines Girokontos.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import React from 'react';

const g = globalThis as Record<string, unknown>;
const speicher = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: () => null,
    get length() {
      return m.size;
    },
  };
};
g.location ??= new URL('http://127.0.0.1/');
g.localStorage ??= speicher();
g.sessionStorage ??= speicher();
g.addEventListener ??= () => {};
g.removeEventListener ??= () => {};
g.window ??= globalThis;
g.document ??= {
  title: '',
  querySelector: () => null,
  documentElement: { lang: 'de', dataset: {}, style: { setProperty() {} } },
  addEventListener() {},
  removeEventListener() {},
  createElement: () => ({ style: {} }),
};
g.React = React;
const WEB = new URL('../../web/src/', import.meta.url).href;
const { ordneMehrereZu, gemeinsameFelder } = (await import(WEB + 'ablage/post-mehrere.ts')) as typeof import('../src/ablage/post-mehrere');
type Api = import('../src/ablage/post-mehrere').PostMehrereApi;

const KONTOAUSZUG = {
  id: 'typ-auszug',
  name: 'Kontoauszug',
  erstellt: '',
  geaendert: '',
  felder: [
    { key: 'titel', label: 'Titel', typ: 'text' },
    { key: 'datum', label: 'Datum', typ: 'datum' },
    { key: 'konto', label: 'Konto', typ: 'referenz', zielTypen: ['typ-konto'], pflicht: true },
    { key: 'post_bezug', label: 'Bezug', typ: 'referenz', zielTypen: ['*'], system: true },
  ],
  register: [
    { key: 'allgemein', name: 'Allgemein', art: 'felder', felder: ['titel', 'datum', 'konto'] },
    { key: 'auszuege', name: 'Auszüge', art: 'dokumente' },
  ],
} as unknown as import('../../shared/src/model').Mappentyp;

const dok = (id: string, stand = 'fertig') => ({ id, name: `${id}.pdf`, registerKey: 'dokumente', ocr: { stand }, erstellt: '2026-01-01' });

/** Nachgebaute Wege zum Server: merkt sich, was angelegt und zugeordnet wurde. */
function nachbau(posten: Record<string, { typId?: string; betreff: string; doks: ReturnType<typeof dok>[] }>, x: Partial<Api> = {}) {
  const angelegt: Array<{ typId: string; werte: Record<string, unknown> }> = [];
  const zugeordnet: Array<{ post: string; ziel: string; register?: string; aufloesen: boolean; namen?: Record<string, string> }> = [];
  const api: Api = {
    mappe: async (id) => {
      const p = posten[id];
      if (!p) throw new Error('Diese Mappe gibt es nicht.');
      return {
        mappe: { id, typId: p.typId ?? 'typ-post', titel: p.betreff, werte: { betreff: p.betreff, datum: '2021-03-31' } },
        dokumente: p.doks,
      } as never;
    },
    vorschlaege: async (_typ, e) =>
      ({
        vorschlaege: { datum: { wert: `2021-0${e.dokumente[0].slice(-1)}-28`, sicherheit: 'hoch', fundstelle: '' } },
        bezuege: {},
        neu: {},
        verworfen: 0,
        zeichen: 100,
      }) as never,
    abgleich: async () => ({ treffer: [], verweise: {}, bezuege: {} }) as never,
    dokumentnamen: async (ids) => ({ namen: Object.fromEntries(ids.map((x) => [x, `2021-03-31 Auszug ${x}`])) }),
    mappeAnlegen: async (m) => {
      angelegt.push(m);
      return { id: `neu-${angelegt.length}`, typId: m.typId, titel: String(m.werte.titel ?? ''), werte: m.werte } as never;
    },
    zuordnen: async (post, e) => {
      zugeordnet.push({ post, ziel: e.ziel, register: e.register, aufloesen: e.aufloesen, ...(e.namen ? { namen: e.namen } : {}) });
      return { aufgeloest: true };
    },
    ...x,
  };
  return { api, angelegt, zugeordnet };
}

const wohin = { typ: KONTOAUSZUG, fest: { konto: 'girokonto' }, postTypId: 'typ-post' };

describe('Mehrere Post auf einmal zuordnen (#1650)', () => {
  it('legt je Post eine Mappe an: gewähltes Konto, Datum aus dem Dokument, Titel aus dem Betreff – und löst die Post auf', async () => {
    const { api, angelegt, zugeordnet } = nachbau({
      p1: { betreff: 'Auszug 1/2021', doks: [dok('d1')] },
      p2: { betreff: 'Auszug 2/2021', doks: [dok('d2')] },
    });
    const schritte: number[] = [];
    const r = await ordneMehrereZu(['p1', 'p2'], wohin, api, (n) => schritte.push(n));
    assert.equal(r.zugeordnet, 2);
    assert.deepEqual(r.liste, []);
    assert.deepEqual(schritte, [1, 2]);
    assert.deepEqual(
      angelegt.map((m) => m.werte),
      [
        { titel: 'Auszug 1/2021', datum: '2021-01-28', konto: 'girokonto' },
        { titel: 'Auszug 2/2021', datum: '2021-02-28', konto: 'girokonto' },
      ],
    );
    assert.deepEqual(zugeordnet, [
      { post: 'p1', ziel: 'neu-1', register: 'auszuege', aufloesen: true },
      { post: 'p2', ziel: 'neu-2', register: 'auszuege', aufloesen: true },
    ]);
    assert.deepEqual(
      r.neu.map((m) => m.id),
      ['neu-1', 'neu-2'],
    );
  });

  it('benennt nur Dokumente mit Scannernamen und nur auf Wunsch; eine Namensregel geht vor (#2598)', async () => {
    const lauf = async (x: { benennen?: boolean; typ?: typeof KONTOAUSZUG }) => {
      const { api, zugeordnet } = nachbau({
        p1: {
          betreff: 'Auszug',
          doks: [
            { ...dok('d1'), name: 'Scan_0001.pdf' },
            { ...dok('d2'), name: 'Auszug März.pdf' },
          ],
        },
      });
      await ordneMehrereZu(['p1'], { ...wohin, ...x }, api);
      return zugeordnet[0].namen;
    };
    assert.deepEqual(await lauf({ benennen: true }), { d1: '2021-03-31 Auszug d1' });
    assert.equal(await lauf({}), undefined);
    const register = KONTOAUSZUG.register.map((r) => (r.art === 'dokumente' ? { ...r, namensregel: '{datum}' } : r));
    assert.equal(await lauf({ benennen: true, typ: { ...KONTOAUSZUG, register } }), undefined);
  });

  it('lässt aus, was keine Post ist, deren Texterkennung noch liest oder die es nicht gibt – die übrigen laufen weiter', async () => {
    const { api, angelegt } = nachbau({
      p1: { betreff: 'Auszug 1/2021', doks: [dok('d1')] },
      vertrag: { typId: 'typ-vertrag', betreff: 'Ein Vertrag', doks: [] },
      p3: { betreff: 'Auszug 3/2021', doks: [dok('d3', 'laeuft')] },
    });
    const r = await ordneMehrereZu(['p1', 'vertrag', 'p3', 'weg'], wohin, api);
    assert.equal(r.zugeordnet, 1);
    assert.equal(angelegt.length, 1);
    assert.deepEqual(
      r.liste.map((x) => x.id),
      ['vertrag', 'p3', 'weg'],
    );
    assert.ok(r.liste.every((x) => x.grund.length > 0));
  });

  it('lehnt der Server die erkannten Werte ab, legt Ablago die Mappe nur mit den gewählten Werten und der Post an', async () => {
    let versuche = 0;
    const { api, angelegt } = nachbau(
      { p1: { betreff: 'Auszug 1/2021', doks: [dok('d1')] } },
      {
        mappeAnlegen: async (m) => {
          versuche++;
          if (m.werte.datum === '2021-01-28') throw Object.assign(new Error('Datum passt nicht zur Prüfregel.'), { status: 422 });
          angelegt.push(m);
          return { id: 'neu', typId: m.typId, titel: 'x', werte: m.werte } as never;
        },
      },
    );
    const r = await ordneMehrereZu(['p1'], wohin, api);
    assert.equal(versuche, 2);
    assert.equal(r.zugeordnet, 1);
    assert.deepEqual(angelegt[0].werte, { titel: 'Auszug 1/2021', datum: '2021-03-31', konto: 'girokonto' });
  });

  it('meldet einen Fehler beim Zuordnen und einen Hinweis, wenn die Post zugeordnet bleibt (ohne Recht zum Löschen)', async () => {
    const { api } = nachbau(
      { p1: { betreff: 'A', doks: [dok('d1')] }, p2: { betreff: 'B', doks: [dok('d2')] } },
      {
        zuordnen: async (post) => {
          if (post === 'p1') throw new Error('Du darfst diese Post nicht ändern.');
          return { aufgeloest: false, hinweis: 'Die Post bleibt zugeordnet.' };
        },
      },
    );
    const r = await ordneMehrereZu(['p1', 'p2'], wohin, api);
    assert.equal(r.zugeordnet, 1);
    assert.deepEqual(r.liste, [
      { id: 'p1', titel: 'A', grund: 'Du darfst diese Post nicht ändern.' },
      { id: 'p2', titel: 'B', grund: 'Die Post bleibt zugeordnet.' },
    ]);
  });

  it('gemeinsame Felder: nur eigene Verweisfelder; gewählte Werte gehen vor, leere nicht', async () => {
    assert.deepEqual(
      gemeinsameFelder(KONTOAUSZUG).map((f) => f.key),
      ['konto'],
    );
    const mitKonto = (fest: Record<string, null | string>, mehr = {}) => {
      const n = nachbau(
        { p1: { betreff: 'A', doks: [dok('d1')] } },
        {
          vorschlaege: async () =>
            ({
              vorschlaege: { konto: { wert: 'anderes-konto', sicherheit: 'hoch', fundstelle: '', ...mehr } },
              bezuege: {},
              neu: {},
            }) as never,
        },
      );
      return ordneMehrereZu(['p1'], { ...wohin, fest }, n.api).then(() => n.angelegt[0].werte.konto);
    };
    assert.equal(await mitKonto({ konto: 'girokonto' }), 'girokonto');
    assert.equal(await mitKonto({ konto: null }), 'anderes-konto');
    assert.equal(await mitKonto({ konto: null }, { strittig: true }), undefined, 'der Briefkopf widerspricht (#2472)');
  });
});
