/**
 * Woher Ablago die Adresse einer Anfrage kennt (#2599): selbst gesehen, von einem genannten Reverse-Proxy oder nur gemeldet.
 * Ausnahmen beim Anmeldeschutz gelten nur für gesehene Adressen; gezählt wird auch mit gemeldeten.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Anmeldesperre } from '../src/anmeldung/anmeldesperre';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { adressHerkunft } from '../src/http/adress-herkunft';
import { EigeneProxys } from '../src/http/eigene-proxys';
import { Gateways } from '../src/http/gateway';
import { proxyVertrauen, type ProxyVertrauen } from '../src/http/proxy';
import { kontext, type Kontext } from '../src/protokoll/protokoll';

const DOCKER = new Gateways(() => ['172.17.0.1']);
const AUTO = proxyVertrauen(undefined, DOCKER).trust;

async function herkunft(peer: string, xff: string | null, vertrauen: ProxyVertrauen, bestaetigt: string[] = []) {
  const proxys = new EigeneProxys();
  for (const x of bestaetigt) await proxys.bestaetige(x, 'vera@example.org');
  const kopf = (n: string) => (n === 'x-forwarded-for' ? (xff ?? undefined) : undefined);
  const h = adressHerkunft({ peer, kopf }, vertrauen, DOCKER, proxys);
  return [h.gesehen, h.unbestaetigt];
}

describe('Adresse einer Anfrage (#2599)', () => {
  it('ohne Proxy: Ablago sieht das Gerät selbst; hinter einem Gateway ohne Meldung nicht', async () => {
    assert.deepEqual(await herkunft('192.168.1.20', null, AUTO), ['192.168.1.20', null]);
    assert.deepEqual(await herkunft('203.0.113.7', null, false), ['203.0.113.7', null]);
    assert.deepEqual(await herkunft('::ffff:192.168.1.20', null, AUTO), ['192.168.1.20', null]);
    assert.deepEqual(await herkunft('172.17.0.1', null, AUTO), [null, null]);
  });

  it('nicht genannter Proxy: Adresse nur gemeldet; die Werkbank fragt nach ihm, außer mit ABLAGO_TRUST_PROXY', async () => {
    assert.deepEqual(await herkunft('172.18.0.5', '203.0.113.7', AUTO), [null, '172.18.0.5']);
    assert.deepEqual(await herkunft('172.17.0.1', '192.168.1.5', AUTO), [null, '172.17.0.1']);
    assert.deepEqual(await herkunft('203.0.113.9', '192.168.1.5', AUTO), [null, null], 'eine öffentliche Gegenstelle nie anbieten');
    assert.deepEqual(await herkunft('172.18.0.5', '203.0.113.7', false), [null, null]);
    assert.deepEqual(await herkunft('172.18.0.5', '203.0.113.7', true), [null, null], 'allen glauben nennt niemanden');
    assert.deepEqual(await herkunft('172.18.0.9', '203.0.113.7', ['172.18.0.5']), [null, null]);
  });

  it('genannter Proxy: es zählt, was er gesehen hat – nicht, was davor in der Kette steht', async () => {
    assert.deepEqual(await herkunft('172.18.0.5', '203.0.113.7', AUTO, ['172.18.0.5']), ['203.0.113.7', null]);
    assert.deepEqual(await herkunft('172.18.0.5', '192.168.1.5, 203.0.113.7', AUTO, ['172.18.0.5']), ['203.0.113.7', null]);
    assert.deepEqual(await herkunft('172.18.0.5', '192.168.1.5, 203.0.113.7', ['172.18.0.0/16']), ['203.0.113.7', null]);
    assert.deepEqual(await herkunft('127.0.0.1', '192.168.1.5', ['loopback']), ['192.168.1.5', null], 'benanntes Netz');
    assert.deepEqual(await herkunft('172.17.0.1', '192.168.1.5', ['172.17.0.1']), ['192.168.1.5', null]);
    assert.deepEqual(await herkunft('172.17.0.1', '192.168.1.5', ['uniquelocal']), [null, null], 'ein Gateway muss selbst dastehen');
  });

  it('zwei Proxys hintereinander: Der zweite wird nach dem ersten angeboten', async () => {
    const kette = '203.0.113.7, 192.168.1.10';
    assert.deepEqual(await herkunft('172.18.0.5', kette, AUTO, ['172.18.0.5']), ['192.168.1.10', '192.168.1.10']);
    assert.deepEqual(await herkunft('172.18.0.5', kette, AUTO, ['172.18.0.5', '192.168.1.10']), ['203.0.113.7', null]);
  });

  it('bestätigte Proxys stehen in den Einstellungen; ein anderer Prozess liest sie nach', async () => {
    const e = speicherEinstellungen();
    let jetzt = 0;
    const a = new EigeneProxys(() => jetzt);
    const b = new EigeneProxys(() => jetzt);
    await a.verbinde(e);
    await b.verbinde(e);
    await a.bestaetige('::ffff:172.18.0.5', 'vera@example.org');
    assert.ok(a.ist('172.18.0.5'));
    jetzt = 11_000;
    b.ist('172.18.0.5');
    await new Promise((ok) => setImmediate(ok));
    assert.ok(b.ist('172.18.0.5'));
    assert.equal(await a.entferne('172.18.0.5', 'vera@example.org'), true);
    assert.equal(await a.entferne('172.18.0.5', 'vera@example.org'), false);
    assert.ok(!a.ist('172.18.0.5'));
  });

  it('Anmeldeschutz: „Nie sperren“ gilt für gesehene Adressen, nicht für gemeldete', async () => {
    const sperre = new Anmeldesperre();
    await sperre.speichere({ ausnahmen: ['192.168.0.0/16'] }, 'vera@example.org');
    const versuche = (gesehen: string | null | undefined, konto: string) =>
      kontext.run({ anfrage: 'x', db: { anzahl: 0, ms: 0 }, ...(gesehen === undefined ? {} : { gesehen }) } as Kontext, async () => {
        for (let i = 0; i < 12; i++) {
          try {
            const v = await sperre.versuch(konto, '192.168.1.5');
            await sperre.fehlschlag(konto, '192.168.1.5', false, v);
          } catch (e) {
            return (e as { status?: number }).status;
          }
        }
        return 'frei';
      });
    assert.equal(await versuche('192.168.1.5', 'a@example.org'), 'frei');
    assert.equal(await versuche(null, 'b@example.org'), 429, 'nur gemeldet');
    assert.equal(await versuche('172.18.0.5', 'c@example.org'), 429, 'gesehen hat Ablago eine andere');
  });
});
