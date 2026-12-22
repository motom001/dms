/**
 * Den nächsten Brief im Voraus laden (#2348): Reihe in „Neue Post“ und der kurze Vorrat an Antworten. Ohne Browser und
 * Server: `fetch` ist nachgebaut und zählt mit.
 */
import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

const g = globalThis as Record<string, unknown>;
const speicher = { getItem: () => null, setItem() {}, removeItem() {} };
g.location ??= new URL('http://127.0.0.1/');
g.localStorage ??= speicher;
g.sessionStorage ??= speicher;
g.window ??= globalThis;
g.addEventListener ??= () => {};
g.removeEventListener ??= () => {};
g.dispatchEvent ??= () => true;
g.document ??= {
  documentElement: { lang: 'de', dataset: {}, style: { setProperty() {} } },
  addEventListener() {},
  querySelector: () => null,
};
const bilder: string[] = [];
g.Image = class {
  set src(x: string) {
    bilder.push(x);
  }
};

const WEB = new URL('../../web/src/', import.meta.url).href;
const V = (await import(WEB + 'ablage/uebernehmen/vorausladen.ts')) as typeof import('../src/ablage/uebernehmen/vorausladen');
const { beiEigenerAenderung } = (await import(WEB + 'api/anfrage.ts')) as typeof import('../src/api/anfrage');

const DOK = {
  id: 'd1',
  name: 'Rechnung.pdf',
  mime: 'application/pdf',
  sha256: 'abcdefabcdefabcdef',
  erstellt: '2026-01-01',
  registerKey: 'dokumente',
  ocr: { stand: 'fertig' },
};
const TYP = { id: 'rechnung', name: 'Rechnung', felder: [], register: [{ key: 'dokumente', art: 'dokumente' }], ausPost: true };
let erkennen = true;
const gefragt: string[] = [];
const antwort = (url: string): unknown => {
  if (url.startsWith('/api/mappen/b?')) return { mappe: { id: 'b', werte: {} }, dokumente: [DOK] };
  if (url.endsWith('/vorbereiten')) return { erkennen };
  if (url === '/api/klassifizieren') return { typen: [], wege: [], bezuege: {}, vorschlag: { typId: 'rechnung', sicherheit: 1 } };
  if (url.includes('/wortpositionen')) return { seiten: [{ woerter: [] }, { woerter: [] }, { woerter: [] }] };
  return {};
};
g.fetch = async (url: string) => {
  gefragt.push(url);
  return new Response(JSON.stringify(antwort(url)), { status: 200, headers: { 'content-type': 'application/json' } });
};
const ruhe = () => new Promise((ok) => setTimeout(ok, 30));

describe('Nächsten Brief im Voraus laden (#2348)', () => {
  beforeEach(() => {
    V.merkeReihe('np', ['a', 'b', 'c']);
    V.erledigtWeiter('np', 'x', true); // leert den Vorrat der Erkennung
    V.merkeReihe('np', ['a', 'b', 'c']);
    gefragt.length = 0;
    bilder.length = 0;
    erkennen = true;
  });

  it('nach dem Speichern kommt der folgende Brief, am Ende wieder der erste', () => {
    assert.equal(V.erledigtWeiter('np', 'b', true), 'c');
    assert.deepEqual(V.gemerkteReihe('np'), ['a', 'c']);
    assert.equal(V.erledigtWeiter('np', 'c', true), 'a');
    assert.equal(V.erledigtWeiter('np', 'a', true), undefined, 'letzter Brief');
    assert.equal(V.erledigtWeiter('andere', 'a', true), undefined, 'andere Ansicht: Reihe unbekannt');
  });

  it('holt Mappe, Bilder, Wörter, Vorschlag, Felder und Abgleich, ohne den Brief als geöffnet zu zählen', async () => {
    await V.bereiteVor('b', undefined, [TYP] as never);
    await ruhe();
    assert.ok(gefragt.includes('/api/mappen/b?voraus=1'));
    assert.ok(gefragt.includes('/api/typen/rechnung/vorschlaege'));
    assert.equal(gefragt.filter((x) => x === '/api/abgleich').length, 2, 'für „Vorhandene Mappe“ und für den Typ');
    assert.equal(bilder.length, 2, 'nur die ersten Seiten');
    assert.equal(V.vorausMappe('b')?.mappe.id, 'b');
    // Die Seite nimmt die Antwort aus dem Vorrat – einmal; danach fragt sie wieder selbst.
    let live = 0;
    const laden = async () => ++live;
    await V.ausVorrat(V.schluessel.felder('rechnung', 'd1'), laden);
    assert.equal(live, 0);
    await V.ausVorrat(V.schluessel.felder('rechnung', 'd1'), laden);
    assert.equal(live, 1);
  });

  it('nach einer neuen Mappe gelten Felder und Abgleich nicht mehr, der Vorschlag, Mappe und Wörter schon', async () => {
    await V.bereiteVor('b', undefined, [TYP] as never);
    await ruhe();
    V.erledigtWeiter('np', 'a', true);
    let live = 0;
    await V.ausVorrat(V.schluessel.klass('d1'), async () => ++live);
    await V.ausVorrat(V.schluessel.felder('rechnung', 'd1'), async () => ++live);
    await V.ausVorrat(V.schluessel.woerter(DOK, false), async () => ++live);
    assert.equal(live, 1);
    assert.ok(V.vorausMappe('b'));
  });

  it('nach „Nur erledigen“ gilt alles weiter', async () => {
    await V.bereiteVor('b', undefined, [TYP] as never);
    await ruhe();
    V.erledigtWeiter('np', 'a', false);
    let live = 0;
    await V.ausVorrat(V.schluessel.felder('rechnung', 'd1'), async () => ++live);
    assert.equal(live, 0);
  });

  it('bei „Nichts von sich aus“ keine Erkennung im Voraus', async () => {
    erkennen = false;
    await V.bereiteVor('b', undefined, [TYP] as never);
    await ruhe();
    assert.ok(!gefragt.includes('/api/klassifizieren'));
  });

  it('Vorausladen ist keine eigene Änderung: Die Zahlen links werden nicht neu gezählt', async () => {
    let geaendert = 0;
    const weg = beiEigenerAenderung(() => geaendert++);
    await V.bereiteVor('b', undefined, [TYP] as never);
    await ruhe();
    weg();
    assert.equal(geaendert, 0);
  });
});
