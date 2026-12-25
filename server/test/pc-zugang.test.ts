/**
 * Ablago als Programm auf dem PC (#1960): Zugriffsstufen, `Host`-Prüfung gegen DNS-Rebinding, Einmal-Link vom
 * Starter und das Konto „Ich“ beim ersten Start. Über HTTP wie im Betrieb (fastify inject).
 */
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Einrichtung } from '../src/einrichtung/einrichtung';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';
import {
  EINMAL_DATEI,
  hostErlaubt,
  hostName,
  loeseEinmalLinkEin,
  neuerEinmalLink,
  pcSchranke,
  pcStufeAus,
  rechnerNamen,
  richtePcEin,
  PC_KONTO,
  vonDiesemRechner,
} from '../src/pc';
import { hatGesamt } from '../../shared/src/verwaltungsrecht';

const offen: Array<() => Promise<unknown>> = [];
after(async () => {
  for (const f of offen) await f();
});
async function ordner() {
  const o = await mkdtemp(join(tmpdir(), 'ablago-pc-'));
  offen.push(() => rm(o, { recursive: true, force: true }));
  return o;
}

describe('Ablago am PC: Stufe und Host (#1960)', () => {
  it('Stufe nur mit ABLAGO_VARIANTE=pc, Vorgabe 1', () => {
    assert.equal(pcStufeAus({}), null);
    assert.equal(pcStufeAus({ ABLAGO_VARIANTE: 'pc' }), 1);
    assert.equal(pcStufeAus({ ABLAGO_VARIANTE: 'pc', ABLAGO_PC_STUFE: '3' }), 3);
    assert.equal(pcStufeAus({ ABLAGO_VARIANTE: 'pc', ABLAGO_PC_STUFE: '7' }), 1);
  });

  it('Host ohne Port und Klammern; Namen des Rechners klein, mit .local und ABLAGO_PC_NAMEN', () => {
    assert.equal(hostName('LOCALHOST:41230'), 'localhost');
    assert.equal(hostName('[::1]:41230'), '::1');
    assert.equal(hostName('::1'), null);
    assert.equal(hostName(''), null);
    assert.deepEqual(rechnerNamen({ ABLAGO_PC_NAMEN: 'ablago.fritz.box, Buero' }, 'WOHNZIMMER-PC'), [
      'wohnzimmer-pc',
      'wohnzimmer-pc.local',
      'ablago.fritz.box',
      'buero',
    ]);
  });

  it('Stufe 1 und 2 nur Loopback; Stufe 3 auch IP-Adressen und Rechnername – nie ein fremder Name (DNS-Rebinding)', () => {
    const namen = ['wohnzimmer-pc'];
    for (const h of ['localhost:41230', '127.0.0.1:41230', '[::1]:41230', 'app.localhost']) {
      assert.ok(hostErlaubt(h, 1, namen), h);
      assert.ok(hostErlaubt(h, 3, namen), h);
    }
    assert.equal(hostErlaubt('192.168.1.20:41230', 2, namen), false);
    assert.equal(hostErlaubt('wohnzimmer-pc:41230', 1, namen), false);
    assert.ok(hostErlaubt('192.168.1.20:41230', 3, namen));
    assert.ok(hostErlaubt('[fe80::1]:41230', 3, namen));
    assert.ok(hostErlaubt('Wohnzimmer-PC:41230', 3, namen));
    assert.equal(hostErlaubt('boese.example:41230', 3, namen), false);
    assert.equal(hostErlaubt(undefined, 3, namen), false);
  });

  it('Gegenstelle: nur Loopback zählt als dieser Rechner', () => {
    assert.ok(vonDiesemRechner('127.0.0.1'));
    assert.ok(vonDiesemRechner('::ffff:127.0.0.1'));
    assert.ok(vonDiesemRechner('::1'));
    assert.equal(vonDiesemRechner('192.168.1.20'), false);
    assert.equal(vonDiesemRechner(undefined), false);
  });

  it('Stufe 1 sperrt jede Anmeldung ohne Einmal-Link, Stufe 2 nicht', () => {
    const a = (pfad: string) => ({ host: 'localhost', gegenstelle: '127.0.0.1', pfad });
    for (const p of [
      '/api/konto/anmelden',
      '/api/konto/anmelden/code',
      '/api/konto/passkey/anmelden',
      '/api/konto/anbieter/start?x=1',
      '/api/konto/passwort-setzen',
      '/api/konto/link/abc',
      '/api/konto/einrichten',
      '/webdav/Dokumente',
    ]) {
      assert.equal(pcSchranke(a(p), 1, []), 'anmeldeweg', p);
      assert.equal(pcSchranke(a(p), 2, []), null, p);
    }
    assert.equal(pcSchranke(a('/api/pc/anmelden'), 1, []), null);
    assert.equal(pcSchranke(a('/api/konto/status'), 1, []), null);
    assert.equal(pcSchranke({ host: 'localhost', gegenstelle: '192.168.1.20', pfad: '/' }, 2, []), 'gegenstelle');
    assert.equal(pcSchranke({ host: 'localhost', gegenstelle: '192.168.1.20', pfad: '/' }, 3, []), null);
    assert.equal(pcSchranke({ host: 'boese.example', gegenstelle: '127.0.0.1', pfad: '/' }, 1, []), 'host');
  });
});

describe('Einmal-Link vom Starter (#1960)', () => {
  it('gilt genau einmal und nur mit dem richtigen Wert; die Datei ist danach weg', async () => {
    const daten = await ordner();
    const link = await neuerEinmalLink({ ablago: daten }, 'http://127.0.0.1:41230');
    assert.match(link, /^http:\/\/127\.0\.0\.1:41230\/pc\/anmelden#[\w-]{43}$/);
    const wert = link.split('#')[1];
    const geheim = join(daten, 'geheim');
    const inhalt = await readFile(join(geheim, EINMAL_DATEI), 'utf8');
    assert.ok(!inhalt.includes(wert), 'nur der Prüfwert liegt auf der Platte');
    assert.ok(await loeseEinmalLinkEin(geheim, wert));
    assert.equal(existsSync(join(geheim, EINMAL_DATEI)), false);
    assert.equal(await loeseEinmalLinkEin(geheim, wert), false, 'zweites Mal');
  });

  it('falscher Wert oder abgelaufen: nein – und der Link ist verbraucht', async () => {
    const daten = await ordner();
    const geheim = join(daten, 'geheim');
    const wert = (await neuerEinmalLink({ ablago: daten }, 'http://x', 1000)).split('#')[1];
    assert.equal(await loeseEinmalLinkEin(geheim, wert, 1000 + 3 * 60_000), false, 'abgelaufen');
    const zweiter = (await neuerEinmalLink({ ablago: daten }, 'http://x')).split('#')[1];
    assert.equal(await loeseEinmalLinkEin(geheim, `${zweiter.slice(0, -1)}${zweiter.endsWith('A') ? 'B' : 'A'}`), false);
    assert.equal(await loeseEinmalLinkEin(geheim, zweiter), false, 'nach einem Fehlversuch neu öffnen');
    for (const unsinn of [undefined, 42, '', '../../etc', 'x'.repeat(500)]) assert.equal(await loeseEinmalLinkEin(geheim, unsinn), false);
  });
});

describe('Erster Start am PC und Anmelden über HTTP (#1960)', () => {
  async function aufbau(stufe: 1 | 2 | 3) {
    const daten = await ordner();
    const einstellungen = speicherEinstellungen();
    const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen });
    const konten = new Konten(speicherKontoRepo(), null, 'http://127.0.0.1', d.systemtypen.benutzerspiegel());
    d.verbindeKonten(konten.papierkorbHaken());
    let name = '';
    const einrichtung = new Einrichtung({
      konten,
      code: null,
      einstellungen,
      mandant: { name: async () => name, umbenennen: async (n) => void (name = n) },
    });
    const neustarts: number[] = [];
    await writeFile(join(daten, 'pc.json'), JSON.stringify({ port: 41230, stufe }));
    const pc = await richtePcEin({
      stufe,
      env: {},
      geheim: join(daten, 'ablago', 'geheim'),
      einrichtungNoetig: await konten.einrichtungNoetig(),
      einrichtung,
      einstellungen,
      daten,
      neustart: () => neustarts.push(Date.now()),
      aktiv: async (id) => !!(await konten.listeBenutzer()).find((b) => b.id === id && b.aktiv),
      verwaltende: async () => (await konten.listeBenutzer()).filter((b) => b.aktiv && hatGesamt(b)),
    });
    const { baueApp } = await import('../src/http/http');
    const app = await baueApp(d, konten, { pc, einrichtung });
    offen.push(() => app.close());
    const link = async () => (await neuerEinmalLink({ ablago: join(daten, 'ablago') }, 'http://127.0.0.1:41230')).split('#')[1];
    return { app, konten, einrichtung, einstellungen, daten, pc, link, neustarts, name: () => name };
  }

  it('legt Ablage und Konto „Ich“ ohne Passwort an; der Einmal-Link meldet es an, ein zweites Mal nicht', async () => {
    const { app, konten, einstellungen, link, name } = await aufbau(1);
    const alle = await konten.listeBenutzer();
    assert.equal(alle.length, 1);
    const [ich] = alle;
    assert.equal(ich.name, 'Ich');
    assert.ok(hatGesamt(ich));
    assert.equal(ich.hatPasswort, false);
    assert.match(ich.email, /^konto-[0-9a-f]{12}@konto\.invalid$/);
    assert.equal(await einstellungen.lies(PC_KONTO), ich.id);
    assert.equal(name(), 'Meine Ablage');
    const wert = await link();
    const r = await app.inject({ method: 'POST', url: '/api/pc/anmelden', payload: { wert }, headers: { 'x-dms': '1' } });
    assert.equal(r.statusCode, 200, r.body);
    const cookie = ([] as string[]).concat(r.headers['set-cookie'] as string | string[])[0].split(';')[0];
    const status = await app.inject({ method: 'GET', url: '/api/konto/status', headers: { cookie } });
    assert.equal(status.json().benutzer?.id, ich.id);
    const nochmal = await app.inject({ method: 'POST', url: '/api/pc/anmelden', payload: { wert }, headers: { 'x-dms': '1' } });
    assert.equal(nochmal.statusCode, 410);
    // Ohne x-dms (Formular einer fremden Seite, CSRF): abgelehnt wie überall.
    const csrf = await app.inject({ method: 'POST', url: '/api/pc/anmelden', payload: { wert: await link() } });
    assert.equal(csrf.statusCode, 403);
  });

  it('offener Assistent (#2484): beginnt vorn, im Verwaltungsmodus, und benennt Ablage und Konto', async () => {
    const { app, konten, einrichtung, link, name } = await aufbau(1);
    const r = await app.inject({ method: 'POST', url: '/api/pc/anmelden', payload: { wert: await link() }, headers: { 'x-dms': '1' } });
    const cookie = ([] as string[]).concat(r.headers['set-cookie'] as string | string[])[0].split(';')[0];
    const status = async () => (await app.inject({ method: 'GET', url: '/api/konto/status', headers: { cookie } })).json().einrichtung;
    const benenne = (payload: object) =>
      app.inject({ method: 'POST', url: '/api/werkbank/einrichtung/pc', payload, headers: { 'x-dms': '1', cookie } });
    assert.deepEqual([(await status()).assistent, (await status()).sammeln], [true, true]);
    // Prüfen ohne „Dein Konto“: Das Konto gibt es schon.
    const plan = { ablage: 'Familie Beispiel', konto: { name: '', email: '' } };
    const probleme = await app.inject({
      method: 'POST',
      url: '/api/einrichtung/pruefen',
      payload: { plan },
      headers: { 'x-dms': '1', cookie },
    });
    assert.deepEqual(probleme.json().probleme, {});
    // Ohne erneute Anmeldung: Der Einmal-Link hat den Verwaltungsmodus schon begonnen.
    const ok = await benenne({ sprache: 'de', mandant: ' Familie  Beispiel ', name: 'Alex Beispiel' });
    assert.equal(ok.statusCode, 200, ok.body);
    assert.equal(name(), 'Familie Beispiel');
    assert.equal((await konten.listeBenutzer())[0].name, 'Alex Beispiel');
    assert.equal((await benenne({ sprache: 'de', mandant: 'Familie Beispiel', name: '' })).statusCode, 200);
    assert.equal((await konten.listeBenutzer())[0].name, 'Ich');
    assert.equal((await benenne({ sprache: 'de', mandant: 'x'.repeat(31) })).statusCode, 422);
    // Sobald ein Schritt erledigt ist, geht es wie sonst beim Abschluss weiter.
    await einrichtung.merke('schluessel', false, 'test');
    assert.equal((await status()).sammeln, undefined);
    await einrichtung.merke('fertig', false, 'test');
    assert.equal((await benenne({ sprache: 'de', mandant: 'Anders' })).statusCode, 409);
    // Danach meldet der Einmal-Link ohne Verwaltungsmodus an.
    const spaeter = await konten.anmeldenAmPc((await konten.listeBenutzer())[0].id);
    assert.ok(spaeter.schluessel);
  });

  it('Stufe 1: fremder Host, fremde Gegenstelle und Anmelden mit Passwort abgewiesen', async () => {
    const { app } = await aufbau(1);
    const host = await app.inject({ method: 'GET', url: '/api/gesundheit', headers: { host: 'boese.example:41230' } });
    assert.equal(host.statusCode, 421);
    const fern = await app.inject({ method: 'GET', url: '/api/gesundheit', remoteAddress: '192.168.1.20' });
    assert.equal(fern.statusCode, 421);
    const pw = await app.inject({
      method: 'POST',
      url: '/api/konto/anmelden',
      payload: { email: 'x@example.org', passwort: 'irgendwas-langes' },
      headers: { 'x-dms': '1' },
    });
    assert.equal(pw.statusCode, 403);
    assert.match(pw.json().fehler, /Ablago-Symbol/);
    assert.equal((await app.inject({ method: 'GET', url: '/api/gesundheit' })).statusCode, 200);
    assert.equal((await app.inject({ method: 'GET', url: '/api/pc' })).json().stufe, 1);
  });

  it('Stufe 3: Zugriff aus dem Netz mit IP-Adresse, Anmelden mit Passwort erlaubt', async () => {
    const { app } = await aufbau(3);
    const r = await app.inject({
      method: 'GET',
      url: '/api/gesundheit',
      remoteAddress: '192.168.1.20',
      headers: { host: '192.168.1.5:41230' },
    });
    assert.equal(r.statusCode, 200);
    const pw = await app.inject({
      method: 'POST',
      url: '/api/konto/anmelden',
      payload: { email: 'x@example.org', passwort: 'irgendwas-langes' },
      headers: { 'x-dms': '1', host: '192.168.1.5:41230' },
      remoteAddress: '192.168.1.20',
    });
    assert.equal(pw.statusCode, 401);
  });

  it('Zugriffsstufe ändern: ab Stufe 2 nur mit eigenem Passwort; schreibt pc.json und bittet um Neustart', async () => {
    const { app, konten, daten, link, neustarts } = await aufbau(1);
    const anmelden = async () => {
      const r = await app.inject({ method: 'POST', url: '/api/pc/anmelden', payload: { wert: await link() }, headers: { 'x-dms': '1' } });
      const cookie = ([] as string[]).concat(r.headers['set-cookie'] as string | string[])[0].split(';')[0];
      // „admin“ verlangt den Verwaltungsmodus; das Konto aus dem Einmal-Link hat „Gesamte Verwaltung“.
      await app.inject({ method: 'POST', url: '/api/konto/verwaltung', payload: {}, headers: { 'x-dms': '1', cookie } });
      return (stufe: unknown) =>
        app.inject({ method: 'PUT', url: '/api/werkbank/pc/zugriff', payload: { stufe }, headers: { 'x-dms': '1', cookie } });
    };
    let setze = await anmelden();
    const ohne = await setze(2);
    assert.equal(ohne.statusCode, 409, ohne.body);
    assert.match(ohne.json().fehler, /Passwort/);
    assert.equal(neustarts.length, 0);
    const [ich] = await konten.listeBenutzer();
    // Ein neues Passwort beendet die Sitzungen – danach wieder über den Einmal-Link.
    await konten.setzePasswortDirekt(ich.email, 'ein-langes-passwort');
    setze = await anmelden();
    const mit = await setze(2);
    assert.equal(mit.statusCode, 200, mit.body);
    assert.deepEqual(JSON.parse(await readFile(join(daten, 'pc.json'), 'utf8')), { port: 41230, stufe: 2 });
    assert.equal(neustarts.length, 1);
    assert.equal((await setze(5)).statusCode, 422);
  });

  it('Stufe 3 nennt Angemeldeten den Namen des Rechners im Netz, anderen nicht', async () => {
    const { app, link } = await aufbau(3);
    assert.deepEqual((await app.inject({ method: 'GET', url: '/api/pc' })).json(), { stufe: 3 });
    const r = await app.inject({ method: 'POST', url: '/api/pc/anmelden', payload: { wert: await link() }, headers: { 'x-dms': '1' } });
    const cookie = ([] as string[]).concat(r.headers['set-cookie'] as string | string[])[0].split(';')[0];
    const lage = (await app.inject({ method: 'GET', url: '/api/pc', headers: { cookie } })).json();
    assert.equal(lage.stufe, 3);
    assert.match(lage.name, /\.local$/);
    assert.ok(hostErlaubt(`${lage.name}:41230`, 3, [lage.name]));
  });

  it('ohne PC-Betrieb gibt es die Schnittstellen nicht (GET /api/pc: stufe null)', async () => {
    const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
    const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
    const { baueApp } = await import('../src/http/http');
    const app = await baueApp(d, konten, {});
    offen.push(() => app.close());
    assert.equal((await app.inject({ method: 'GET', url: '/api/pc' })).json().stufe, null);
    assert.equal(
      (await app.inject({ method: 'POST', url: '/api/pc/anmelden', payload: { wert: 'x'.repeat(43) }, headers: { 'x-dms': '1' } }))
        .statusCode,
      404,
    );
    assert.equal((await app.inject({ method: 'GET', url: '/api/gesundheit', headers: { host: 'boese.example' } })).statusCode, 200);
  });
});
