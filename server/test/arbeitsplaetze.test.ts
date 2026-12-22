/** Arbeitsplätze unter Volllast (#2321): begrenzt gleichzeitig, Angemeldete zuerst, lange Anfragen halten niemanden auf. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import Fastify from 'fastify';
import { Arbeitsplaetze, PLAETZE_MIN, plaetzeFuer } from '../src/http/arbeitsplaetze';
import { Ueberlastschutz } from '../src/http/ueberlast';
import { bekannteAnmeldungen } from '../src/konten';

describe('Arbeitsplätze (#2321)', () => {
  it('Zahl folgt den Verbindungen, mit einem Mindestwert', () => {
    assert.equal(plaetzeFuer(2), PLAETZE_MIN);
    assert.equal(plaetzeFuer(20), 60);
  });

  it('Angemeldete kommen vor Anfragen ohne Anmeldung dran, jeder zwanzigste Platz bleibt fürs Anmelden', () => {
    const a = new Arbeitsplaetze(1);
    const folge: string[] = [];
    let frei!: () => void;
    const los = (name: string) => (f: () => void) => {
      folge.push(name);
      frei = f;
    };
    a.warte(true, los('erste'));
    for (let i = 0; i < 2; i++) a.warte(false, los('ohne'));
    for (let i = 0; i < 22; i++) a.warte(true, los('mit'));
    assert.equal(a.belegt, 1);
    assert.equal(a.wartend, 24);
    while (a.wartend) frei();
    assert.deepEqual(folge, ['erste', ...Array<string>(19).fill('mit'), 'ohne', 'mit', 'mit', 'mit', 'ohne']);
    frei();
    frei();
    assert.equal(a.belegt, 0, 'Freigeben wirkt einmal');
  });

  it('wer die Verbindung schließt, wartet nicht weiter', () => {
    const a = new Arbeitsplaetze(1);
    let frei!: () => void;
    a.warte(true, (f) => {
      frei = f;
    });
    const abbrechen = a.warte(true, () => assert.fail('schon weg'));
    abbrechen();
    frei();
    assert.equal(a.belegt, 0);
  });

  it('über HTTP: nur so viele zugleich; eine Anfrage, die auf eine andere wartet, blockiert sich nicht selbst', async () => {
    const schutz = new Ueberlastschutz(50);
    schutz.arbeit = new Arbeitsplaetze(1, 30);
    const app = Fastify();
    schutz.haengeEin(app);
    app.get('/api/innen', async () => ({ innen: true }));
    app.get('/api/aussen', async () => (await app.inject('/api/innen')).json());
    bekannteAnmeldungen.merke('arbeitsplatz-test');
    const r = await app.inject({ url: '/api/aussen', headers: { cookie: 'dms_sitzung=arbeitsplatz-test' } });
    assert.deepEqual(r.json(), { innen: true });
    const viele = await Promise.all(Array.from({ length: 20 }, () => app.inject('/api/innen')));
    assert.ok(viele.every((x) => x.statusCode === 200 || x.statusCode === 503));
    assert.equal(schutz.arbeit.belegt, 0);
    assert.equal(schutz.arbeit.wartend, 0);
    await app.close();
    schutz.leeren();
  });
});
