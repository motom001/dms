/**
 * Abmelden nach Ruhezeit (#2604): ein Wert in Tagen für alle, gezählt ab der letzten Nutzung. Über HTTP (Fastify inject)
 * wie im Betrieb: Vorgabe, Verlängern durch Nutzung, Höchstalter und dass Verlängern eine frische Anmeldung braucht.
 */
import assert from 'node:assert/strict';
import { after, describe, it, mock } from 'node:test';
import { Dienst } from '../src/dienst/dienst';
import { speicherRepo } from '../src/repo/speicher';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Konten } from '../src/konten';
import { pgKontoRepo, speicherKontoRepo, type KontoRepo } from '../src/konten/konto-repo';
import { imModus } from './hilfen';
import { eigeneDatenbank, type EigeneDatenbank } from './hilfe-db';

const PW = 'ein-langes-passwort';
const TAG = 86_400_000;

describe('Abmelden nach Ruhezeit (#2604)', () => {
  const offen: Array<() => Promise<unknown>> = [];
  after(async () => {
    mock.timers.reset();
    for (const f of offen) await f();
  });
  const start = async () => {
    mock.timers.reset();
    mock.timers.enable({ apis: ['Date'], now: Date.now() });
    const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
    const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
    d.verbindeKonten(konten.papierkorbHaken());
    await konten.einrichten({ email: 'lena@example.org', name: 'Lena', passwort: PW });
    const { baueApp } = await import('../src/http/http');
    const { ApiSchluesselDienst, speicherApiSchluesselRepo } = await import('../src/anmeldung/apischluessel');
    const app = await baueApp(d, konten, { apiSchluessel: new ApiSchluesselDienst(speicherApiSchluesselRepo()) });
    offen.push(() => app.close());
    const rufe = (cookie: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: object, kopf: Record<string, string> = {}) =>
      app.inject({ method, url, ...(payload ? { payload } : {}), headers: { 'x-dms': '1', cookie, ...kopf } });
    const anmelden = async () => {
      const r = await rufe('', 'POST', '/api/konto/anmelden', { email: 'lena@example.org', passwort: PW });
      assert.equal(r.statusCode, 200, r.body);
      const cookie = ([] as string[]).concat(r.headers['set-cookie'] as string | string[])[0];
      assert.match(cookie, /Max-Age=31536000/);
      return cookie.split(';')[0];
    };
    const c = await anmelden();
    // Wie die Oberfläche: Nach einer Eingabe trägt die Anfrage das Kennzeichen, von selbst gestellte nicht.
    const gilt = async (cookie = c, kopf = {}) => !!(await rufe(cookie, 'GET', '/api/konto/status', undefined, kopf)).json().benutzer;
    const benutze = (cookie = c) => gilt(cookie, { 'x-dms-aktiv': '1' });
    const setze = async (tage: unknown, passwort?: string) => {
      await rufe(c, 'POST', '/api/konto/verwaltung', passwort ? { passwort } : {});
      return rufe(c, 'PUT', '/api/werkbank/anmeldeschutz/ruhezeit', { tage });
    };
    return { konten, rufe, anmelden, gilt, benutze, setze, c };
  };
  const vergeht = (tage: number) => mock.timers.tick(tage * TAG);

  it('Vorgabe 30 Tage, gezählt ab der letzten Nutzung', async () => {
    const x = await start();
    assert.equal(await x.konten.ruhezeit(), 30);
    vergeht(29);
    assert.equal(await x.benutze(), true);
    vergeht(29);
    assert.equal(await x.benutze(), true, 'die Nutzung hat verlängert');
    vergeht(31);
    assert.equal(await x.benutze(), false);
  });

  it('ein offener Tab, der von selbst nachfragt, hält die Anmeldung nicht', async () => {
    const x = await start();
    for (let i = 0; i < 29; i++) {
      vergeht(1);
      for (const url of ['/api/wartung', '/api/ablage/stand', '/api/konto/status']) await x.rufe(x.c, 'GET', url);
    }
    assert.equal(await x.gilt(), true);
    vergeht(2);
    assert.equal(await x.gilt(), false);
  });

  it('„Als anderer Benutzer anmelden“ endet spätestens nach 30 Tagen', async () => {
    const x = await start();
    const lena = (await x.konten.listeBenutzer())[0];
    const { benutzer } = await x.konten.legeBenutzerAn({ email: 'max@example.org', name: 'Max' }, lena.id);
    const v = await x.konten.vertrete(imModus(lena), undefined, benutzer.id, { geraet: 'Browser', ip: '127.0.0.1' });
    const gilt = async () => !!(await x.konten.anmeldungZu(v.schluessel, { aktiv: true }));
    assert.equal((await x.setze(90)).statusCode, 200);
    vergeht(29);
    assert.equal(await gilt(), true);
    vergeht(2);
    assert.equal(await gilt(), false);
  });

  it('auch bei ständiger Nutzung endet eine Anmeldung nach 365 Tagen', async () => {
    const x = await start();
    for (let i = 0; i < 18; i++) {
      vergeht(20);
      assert.equal(await x.benutze(), true, `Tag ${(i + 1) * 20}`);
    }
    vergeht(6);
    assert.equal(await x.benutze(), false);
  });

  it('Kürzen gilt sofort für alle Geräte, auch für schon länger unbenutzte', async () => {
    const x = await start();
    const altesGeraet = await x.anmelden();
    vergeht(5);
    assert.equal(await x.benutze(), true);
    assert.equal((await x.setze(3, PW)).statusCode, 200);
    assert.equal(await x.benutze(altesGeraet), false);
    assert.equal(await x.benutze(), true);
  });

  it('Verlängern nur mit frischer Anmeldung; nur ganze Tage von 1 bis 365', async () => {
    const x = await start();
    for (const falsch of [0, 366, 1.5, '30', null]) assert.equal((await x.setze(falsch)).statusCode, 422, String(falsch));
    assert.equal((await x.setze(60)).statusCode, 200, 'gerade erst angemeldet');
    mock.timers.tick(20 * 60_000);
    assert.equal((await x.setze(7)).statusCode, 200, 'kürzen ohne frische Anmeldung');
    const r = await x.setze(90);
    assert.equal(r.statusCode, 403, r.body);
    assert.equal(r.json().details.frisch, true);
    assert.equal(await x.konten.ruhezeit(), 7);
  });
});

describe('Ende der laufenden Sitzungen (#2604)', () => {
  const HAUSHALT = '00000000-0000-4000-8000-000000000001';
  const LENA = '00000000-0000-4000-8000-000000000010';
  const VERTRETUNG = '00000000-0000-4000-8000-000000000030';
  const pruefe = async (repo: KontoRepo) => {
    await repo.legeBenutzerAn({ id: LENA, email: 'lena@example.org', name: 'Lena', passwortHash: null });
    const inTagen = (n: number) => new Date(Date.now() + n * TAG);
    const nahe = (ist: Date, tage: number) => assert.ok(Math.abs(ist.getTime() - inTagen(tage).getTime()) < 60_000, ist.toISOString());
    const ablauf = async (h: string) => (await repo.holeSitzung(h))!.ablauf;
    await repo.legeSitzungAn('gilt', LENA, inTagen(30), { geraet: 'Browser', ip: '127.0.0.1' });
    await repo.setzeRuhezeitDerSitzungen(7, { sitzung: 365, vertretung: 30 });
    nahe(await ablauf('gilt'), 7);
    await repo.setzeRuhezeitDerSitzungen(90, { sitzung: 60, vertretung: 30 });
    nahe(await ablauf('gilt'), 60);
    await repo.beruehreSitzung('gilt', inTagen(20));
    nahe(await ablauf('gilt'), 20);
    await repo.legeVertretungAn({ id: VERTRETUNG, benutzerId: LENA, adminId: LENA, adminName: 'Lena' });
    await repo.legeSitzungAn('vertretung', LENA, inTagen(5), { geraet: 'Browser', ip: '127.0.0.1', vertretungId: VERTRETUNG });
    await repo.setzeRuhezeitDerSitzungen(90, { sitzung: 365, vertretung: 30 });
    nahe(await ablauf('vertretung'), 30);
    nahe(await ablauf('gilt'), 90);
    await repo.legeSitzungAn('vorbei', LENA, inTagen(-1), { geraet: 'Alt', ip: '127.0.0.1' });
    await repo.setzeRuhezeitDerSitzungen(90, { sitzung: 365, vertretung: 30 });
    assert.equal(await repo.holeAnmeldung!('vorbei'), undefined, 'Verlängern weckt nichts auf');
  };
  it('im Arbeitsspeicher', () => pruefe(speicherKontoRepo()));

  let db: EigeneDatenbank | undefined;
  after(async () => db?.ende());
  it('in PostgreSQL', { skip: process.env.TEST_DATABASE_URL ? false : 'TEST_DATABASE_URL nicht gesetzt' }, async () => {
    db = await eigeneDatenbank('ruhezeit');
    await db.sql`INSERT INTO haushalte (id, name) VALUES (${HAUSHALT}, 'Test') ON CONFLICT DO NOTHING`;
    await pruefe(pgKontoRepo(db.sql, HAUSHALT));
  });
});
