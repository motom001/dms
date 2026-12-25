/** Eine Update-Runde (#2501): erst die Sicherung, dann Paket für Paket – abbrechbar, und nie ohne zu sagen, worauf sie wartet. */
import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import './dom-ersatz';
import type { Anmeldung, Auftrag, RundenHelfer } from '../src/werkbank/pakete/alle-runde';

const { brichRundeAb, starteRunde, vergissRunde } = await import('../src/werkbank/pakete/alle-runde');
const { paketRunde, setzeRunde } = await import('../src/paket-runde');
const { rundenText } = await import('../src/PaketRundeZeile');
const { sicherungVorher } = await import('../src/werkbank/paket-vorschau/zustand');

let reihenfolge: string[] = [];
const FRISCH: Anmeldung = { person: 'lena', aktiv: true, frisch: true };

const auftrag = (id: string, mehr: Partial<Auftrag> = {}): Auftrag => ({
  id,
  neueId: id,
  name: id,
  von: '1.0.0',
  auf: '1.1.0',
  abhaengigkeiten: {},
  frisch: false,
  spaeter: false,
  aktualisiere: async () => {
    reihenfolge.push(id);
    return { zustand: 'fertig' };
  },
  ...mehr,
});
const helfer = (mehr: Partial<RundenHelfer> = {}): RundenHelfer => ({
  sichere: async () => {
    reihenfolge.push('sicherung');
    return null;
  },
  anmeldung: async () => FRISCH,
  takt: 1,
  ...mehr,
});
const starte = (auftraege: Auftrag[], h = helfer(), mehr: Partial<Parameters<typeof starteRunde>[0]> = {}) =>
  starteRunde({ pfad: '/werkbank/pakete/alle', auftraege, sichern: true, nicht: [], danach: [], ...mehr }, h);
const stand = () => paketRunde()!.pakete.map((p) => `${p.id} ${p.lauf.zustand}`);

beforeEach(() => {
  reihenfolge = [];
});
afterEach(() => setzeRunde(null));

describe('Update-Runde: Ablauf (#2501)', () => {
  it('sichert zuerst und aktualisiert dann der Reihe nach', async () => {
    assert.equal(await starte([auftrag('a'), auftrag('b')]), true);
    assert.deepEqual(reihenfolge, ['sicherung', 'a', 'b']);
    assert.equal(paketRunde()?.phase, 'fertig');
    assert.equal(paketRunde()?.sicherung?.zustand, 'fertig');
  });

  it('ohne gelungene Sicherung läuft kein Paket', async () => {
    await starte([auftrag('a')], helfer({ sichere: async () => 'Platte voll' }));
    assert.deepEqual(reihenfolge, []);
    assert.deepEqual(stand(), ['a ausgelassen']);
    assert.equal(paketRunde()?.sicherung?.fehler, 'Platte voll');
  });

  it('es läuft immer nur eine; die laufende lässt sich nicht vergessen', async () => {
    let weiter = () => {};
    const erste = starte([auftrag('a')], helfer({ sichere: () => new Promise((r) => (weiter = () => r(null))) }));
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(await starte([auftrag('b')]), false);
    vergissRunde();
    assert.equal(paketRunde()?.phase, 'sicherung');
    weiter();
    await erste;
    assert.deepEqual(reihenfolge, ['a']);
    vergissRunde();
    assert.equal(paketRunde(), null);
  });

  it('Abbrechen während der Sicherung: nichts wird aktualisiert', async () => {
    await starte(
      [auftrag('a')],
      helfer({
        sichere: async () => {
          brichRundeAb();
          return null;
        },
      }),
    );
    assert.deepEqual(reihenfolge, []);
    assert.deepEqual(stand(), ['a ausgelassen']);
    assert.equal(paketRunde()?.sicherung?.zustand, 'ausgelassen');
  });

  it('Abbrechen zwischendrin: das laufende Paket wird fertig, der Rest bleibt', async () => {
    const a = auftrag('a', {
      aktualisiere: async () => {
        brichRundeAb();
        return { zustand: 'fertig' };
      },
    });
    await starte([a, auftrag('b')]);
    assert.deepEqual(stand(), ['a fertig', 'b ausgelassen']);
  });

  it('scheitert ein Paket, fällt nur weg, was davon abhängt', async () => {
    const haus = auftrag('haus', { aktualisiere: async () => ({ zustand: 'fehler', text: 'kaputt' }) });
    await starte([haus, auftrag('miete', { abhaengigkeiten: { haus: '>=1.1.0' } }), auftrag('auto')]);
    assert.deepEqual(stand(), ['haus fehler', 'miete ausgelassen', 'auto fertig']);
  });

  it('„kommt danach“ wird erst bereit, wenn das andere Paket wirklich neu ist', async () => {
    const danach = [{ id: 'miete', name: 'Miete', auf: '3.0.0', braucht: 'haus' }];
    await starte([auftrag('haus')], helfer(), { danach });
    assert.equal(paketRunde()?.danach[0]?.bereit, true);
    setzeRunde(null);
    await starte([auftrag('haus', { aktualisiere: async () => ({ zustand: 'fehler' }) })], helfer(), { danach });
    assert.equal(paketRunde()?.danach[0]?.bereit, false);
  });
});

describe('Update-Runde: Bestätigung (#2501)', () => {
  it('ist die Anmeldung nicht mehr frisch, kommt der Umbau samt Abhängigen ans Ende und wartet sichtbar', async () => {
    let jetzt: Anmeldung = { ...FRISCH, frisch: false };
    const gesehen: string[] = [];
    const h = helfer({
      anmeldung: async () => {
        const r = paketRunde();
        if (r?.phase === 'bestaetigen') {
          gesehen.push(`${r.bestaetigen} ${rundenText(r)}`);
          jetzt = FRISCH;
        }
        return jetzt;
      },
    });
    await starte([auftrag('umbau', { frisch: true }), auftrag('dran', { abhaengigkeiten: { umbau: '>=1.1.0' } }), auftrag('auto')], h);
    assert.deepEqual(reihenfolge, ['sicherung', 'auto', 'umbau', 'dran']);
    assert.match(gesehen[0]!, /^frisch .*Bestätigung/);
  });

  it('abgelaufener Verwaltungsmodus: Die Runde wartet; Abbrechen beendet sie auch dann', async () => {
    const h = helfer({
      anmeldung: async () => {
        if (paketRunde()?.phase === 'bestaetigen') brichRundeAb();
        return { person: 'lena', aktiv: false, frisch: false };
      },
    });
    await starte([auftrag('a')], h);
    assert.deepEqual(stand(), ['a ausgelassen']);
  });

  it('meldet sich inzwischen jemand anderes an, hört die Runde auf', async () => {
    let n = 0;
    const h = helfer({ anmeldung: async () => (n++ ? { ...FRISCH, person: n > 2 ? 'tom' : 'lena', aktiv: n > 2 } : FRISCH) });
    await starte([auftrag('a')], h);
    assert.deepEqual(reihenfolge, ['sicherung']);
    assert.deepEqual(stand(), ['a ausgelassen']);
  });
});

describe('Vorher sichern (#702, #2501)', () => {
  const echt = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = echt;
  });
  /** Der Server antwortet der Reihe nach; die letzte Antwort bleibt. */
  const server = (...antworten: Array<[number, unknown]>) => {
    let i = 0;
    globalThis.fetch = (async () => {
      const [status, koerper] = antworten[Math.min(i++, antworten.length - 1)]!;
      return new Response(JSON.stringify(koerper), { status, headers: { 'content-type': 'application/json' } });
    }) as typeof fetch;
  };
  const lauf = (status: string, mehr = {}) => ({ status, gestartet: '2026-01-01T10:00:00Z', bytes: 1, gesamt: 2, ...mehr });

  it('meldet den Stand und übersteht einen kurzen Ausfall', async () => {
    server([200, lauf('laeuft')], [503, { fehler: 'kurz weg' }], [200, lauf('laeuft', { bytes: 2 })], [200, lauf('fertig')]);
    const bytes: number[] = [];
    assert.equal(await sicherungVorher({ takt: 1, melde: (l) => bytes.push(l.bytes) }), null);
    assert.equal(bytes.at(-1), 2);
  });

  it('ist der Stand nach einem Neustart weg, gilt sie nicht als gelungen', async () => {
    server([200, lauf('laeuft')], [200, null]);
    assert.match((await sicherungVorher({ takt: 1 })) ?? '', /nicht mehr zu sehen/);
  });

  it('abgelaufener Verwaltungsmodus: fragt nach und wartet weiter', async () => {
    server([200, lauf('laeuft')], [403, { fehler: 'abgelaufen', details: { verwaltungsmodus: true } }], [200, lauf('fertig')]);
    let gefragt = 0;
    const modus = async () => !!++gefragt;
    assert.equal(await sicherungVorher({ takt: 1, modus }), null);
    assert.equal(gefragt, 1);
  });
});
