/** Anzeige einer laufenden Installation (#2622): Stand melden, verlorene Antwort nachholen, nach dem Neuladen weiter warten. */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import type { PaketFortschritt } from '../../shared/src/pakete';

const g = globalThis as Record<string, unknown>;
g.location ??= new URL('http://127.0.0.1/');
const speicher = { getItem: () => null, setItem() {}, removeItem() {} };
g.localStorage ??= speicher;
g.sessionStorage ??= speicher;
g.window ??= globalThis;
g.addEventListener ??= () => {};
g.dispatchEvent ??= () => true;
g.document ??= { documentElement: { lang: 'de', dataset: {}, style: {} }, addEventListener() {}, removeEventListener() {} };

// Nach „kein Netz“ sieht die Erreichbarkeit in Sekunden wieder nach; das soll den Test nicht offen halten.
const zeitgeber = globalThis.setTimeout;
g.setTimeout = (f: () => void, ms = 0) => (ms > 1000 ? zeitgeber(f, ms).unref() : zeitgeber(f, ms));

const { ApiFehler } = await import('../src/api/anfrage');
const { imHintergrund, laufendes, mitFortschritt } = await import('../src/api/fortschritt');
const { fortschrittText } = await import('../src/werkbank/PaketFortschritt');

const stand = (x: Partial<PaketFortschritt> = {}): PaketFortschritt => ({
  ...{ lauf: 'lauf-0001', art: 'pakete', laeuft: true, phase: 'laden', nr: 5, anzahl: 27, name: 'Basis' },
  ...{ fertig: 4, von: 54, sekunden: 1 },
  ...x,
});
const fetchVorher = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = fetchVorher;
});
/** Der Server antwortet der Reihe nach; die letzte Antwort bleibt. */
function server(...antworten: Array<PaketFortschritt | null | 'weg'>) {
  let i = 0;
  globalThis.fetch = (async () => {
    const a = antworten[Math.min(i++, antworten.length - 1)];
    if (a === 'weg') throw new TypeError('kein Netz');
    return new Response(JSON.stringify(a), { headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
}

describe('Fortschritt einer Installation (#2622)', () => {
  it('sagt, welches Paket dran ist, und wann es ungewöhnlich lange dauert', () => {
    assert.equal(fortschrittText(stand()), 'Paket 5 von 27: Basis wird geladen.');
    assert.equal(fortschrittText(stand({ phase: 'installieren' })), 'Paket 5 von 27: Basis wird installiert.');
    assert.match(fortschrittText(stand({ sekunden: 30 })), /ungewöhnlich lange/);
    assert.equal(fortschrittText(stand({ phase: 'unterlagen', nr: 3, anzahl: 93, sekunden: 99 })), 'Unterlage 3 von 93 wird abgelegt.');
  });

  it('meldet nur den eigenen Lauf', async () => {
    server(stand({ lauf: 'anderer-lauf' }), stand());
    const gesehen: PaketFortschritt[] = [];
    let gemeldet = () => {};
    const ersteMeldung = new Promise<void>((ok) => (gemeldet = ok));
    const r = await mitFortschritt(
      () => ersteMeldung.then(() => 'fertig'),
      (f) => {
        gesehen.push(f);
        gemeldet();
      },
      'lauf-0001',
      1,
    );
    assert.equal(r, 'fertig');
    assert.ok(gesehen.length && gesehen.every((f) => f.lauf === 'lauf-0001'));
  });

  it('Antwort verloren: wartet auf das Ergebnis vom Server, auch über eine kurze Unterbrechung', async () => {
    server(stand(), 'weg', stand({ nr: 6 }), stand({ laeuft: false, ergebnis: { installiert: [1] } }));
    const r = await mitFortschritt(() => Promise.reject(new ApiFehler(504, 'Zeit')), undefined, 'lauf-0001', 1);
    assert.deepEqual(r, { installiert: [1] });
  });

  it('kennt der Server den Lauf nicht mehr, bleibt der Fehler; eine Absage gilt sofort', async () => {
    server(null);
    await assert.rejects(
      mitFortschritt(() => Promise.reject(new ApiFehler(0, 'weg')), undefined, 'lauf-0001', 1),
      /weg/,
    );
    server(stand());
    await assert.rejects(
      mitFortschritt(() => Promise.reject(new ApiFehler(409, 'Rechte')), undefined, 'lauf-0001', 1),
      /Rechte/,
    );
  });

  it('im Hintergrund: wartet auf das Ergebnis; ein Fehler kommt an wie auf eine Anfrage', async () => {
    server(stand(), stand({ laeuft: false, ergebnis: { installiert: [2] } }));
    const gesehen: number[] = [];
    const r = await imHintergrund(
      async () => {},
      (f) => gesehen.push(f.nr),
      'lauf-0001',
      1,
    );
    assert.deepEqual([r, gesehen], [{ installiert: [2] }, [5]]);
    server(stand({ laeuft: false, fehler: { status: 409, meldung: 'Rechte', details: { gruende: ['a'] } } }));
    await assert.rejects(
      imHintergrund(async () => {}, undefined, 'lauf-0001', 1),
      (e) => e instanceof ApiFehler && e.status === 409 && e.gruende[0] === 'a',
    );
    server(null);
    await assert.rejects(
      imHintergrund(async () => {}, undefined, 'lauf-0001', 1),
      /antwortet nicht mehr/,
    );
  });

  it('nach dem Neuladen: wartet auf den laufenden; ein fertiger zählt nur mit derselben Kennung', async () => {
    server(stand(), stand({ laeuft: false, ergebnis: 'da' }));
    assert.equal(await laufendes('pakete', () => {}, undefined, 1), 'da');
    server(stand({ laeuft: false, ergebnis: 'da' }));
    assert.equal(await laufendes('pakete', () => {}, 'lauf-0001', 1), 'da');
    assert.equal(await laufendes('pakete', () => {}, 'lauf-0009', 1), undefined);
    assert.equal(await laufendes('demodaten', () => {}, 'lauf-0001', 1), undefined);
  });
});
