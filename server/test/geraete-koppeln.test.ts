/**
 * Meine Geräte (#1921, #1922): Koppeln per Code, Schlüssel-Stufe „Post einliefern“, Liste und Trennen. Über den echten
 * HTTP-Adapter (Fastify), wie die Thunderbird-Erweiterung und die Oberfläche es tun. Namen und Adressen sind erfunden.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { koppelcodeAus, KOPPEL_ZEICHEN, zeigeKoppelcode } from '../../shared/src/geraete';
import { speicherKurzzustand } from '../src/zwischenspeicher/kurzzustand';
import { ApiSchluesselDienst, speicherApiSchluesselRepo } from '../src/anmeldung/apischluessel';
import { FEHLVERSUCHE_MAX, Koppeln } from '../src/anmeldung';

const echtesFastify = await import('fastify').then(
  (m) => typeof m.default === 'function',
  () => false,
);

interface Antwort {
  statusCode: number;
  body: string;
  headers: Record<string, string | string[] | undefined>;
}
interface App {
  inject(o: { method: string; url: string; headers?: Record<string, string>; payload?: unknown; remoteAddress?: string }): Promise<Antwort>;
  close(): Promise<unknown>;
}

const EML = Buffer.from(
  [
    'From: Stadtwerke Musterstadt <rechnung@example.org>',
    'To: lena@example.org',
    'Subject: Ihre Rechnung Dezember',
    'Date: Tue, 15 Dec 2026 09:00:00 +0100',
    'Message-ID: <rechnung-1@example.org>',
    'Content-Type: text/plain; charset=utf-8',
    '',
    'Hallo Lena, anbei die Rechnung.',
    '',
  ].join('\r\n'),
);

describe('Kopplungscode (#1921)', () => {
  it('liest Eingaben mit Strich, Leerzeichen und klein; verwechselbare Zeichen gibt es nicht', () => {
    assert.equal(koppelcodeAus('k7px-3mna'), 'K7PX3MNA');
    assert.equal(koppelcodeAus(' K7PX 3MNA '), 'K7PX3MNA');
    assert.equal(koppelcodeAus('K7PX-3MN'), null);
    assert.equal(koppelcodeAus('K0PX-3MNA'), null, 'keine Null');
    assert.equal(koppelcodeAus(42), null);
    assert.equal(zeigeKoppelcode('K7PX3MNA'), 'K7PX-3MNA');
    for (const z of '01ILOUV') assert.ok(!KOPPEL_ZEICHEN.includes(z), z);
  });

  it('Ablauf: anfragen, prüfen, erlauben, genau einmal abholen; falsche Codes sind begrenzt', async () => {
    let jetzt = Date.parse('2026-12-16T20:00:00Z');
    const schluessel = new ApiSchluesselDienst(speicherApiSchluesselRepo());
    const k = new Koppeln(
      speicherKurzzustand(() => jetzt),
      () => schluessel,
      () => jetzt,
    );
    const lena = { id: '00000000-0000-4000-8000-0000000000aa' };
    await assert.rejects(k.anfrage({ art: 'outlook' }, '192.168.1.2'), (e: { status?: number }) => e.status === 422);
    const a = await k.anfrage({ art: 'thunderbird' }, '192.168.1.2');
    assert.match(a.code, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    assert.deepEqual(await k.abholen({ abholen: a.abholen }), { stand: 'wartet', intervall: 3 });
    const p = await k.pruefe(lena, a.code.toLowerCase());
    assert.equal(p.art.name, 'Thunderbird');
    await k.entscheide(lena, a.code, true);
    await assert.rejects(k.pruefe(lena, a.code), (e: { status?: number }) => e.status === 404, 'Code ist verbraucht');
    const r = await k.abholen({ abholen: a.abholen });
    assert.equal(r.stand, 'erlaubt');
    assert.ok(r.stand === 'erlaubt' && r.schluessel.startsWith('dms_') && r.recht === 'einliefern');
    await assert.rejects(k.abholen({ abholen: a.abholen }), (e: { status?: number }) => e.status === 410, 'nur einmal');
    const [s] = await schluessel.liste(lena as never);
    assert.deepEqual([s.geraet, s.recht, s.name], ['thunderbird', 'einliefern', 'Thunderbird']);

    // Abgelehnt: Das Gerät erfährt es, ein Schlüssel entsteht nicht.
    const b = await k.anfrage({ art: 'thunderbird' }, '192.168.1.2');
    await k.entscheide(lena, b.code, false);
    assert.deepEqual(await k.abholen({ abholen: b.abholen }), { stand: 'abgelehnt' });
    assert.equal((await schluessel.liste(lena as never)).length, 1);

    // Abgelaufen nach 10 Minuten.
    const c = await k.anfrage({ art: 'thunderbird' }, '192.168.1.2');
    jetzt += 11 * 60_000;
    await assert.rejects(k.pruefe(lena, c.code), (e: { status?: number }) => e.status === 404);
    await assert.rejects(k.abholen({ abholen: c.abholen }), (e: { status?: number }) => e.status === 410);

    // Falsche Codes: nach FEHLVERSUCHE_MAX ist Schluss, auch für den richtigen.
    const d = await k.anfrage({ art: 'thunderbird' }, '192.168.1.2');
    const jonas = { id: '00000000-0000-4000-8000-0000000000bb' };
    for (let i = 0; i < FEHLVERSUCHE_MAX; i++)
      await assert.rejects(k.pruefe(jonas, 'AAAA-AAAA'), (e: { status?: number }) => e.status === 404);
    await assert.rejects(k.pruefe(jonas, d.code), (e: { status?: number }) => e.status === 429);
  });

  it('Anfragen je IP-Bereich sind begrenzt', async () => {
    const k = new Koppeln(speicherKurzzustand(), () => new ApiSchluesselDienst(speicherApiSchluesselRepo()));
    for (let i = 0; i < 10; i++) await k.anfrage({ art: 'thunderbird' }, '203.0.113.0/24');
    await assert.rejects(k.anfrage({ art: 'thunderbird' }, '203.0.113.0/24'), (e: { status?: number }) => e.status === 429);
    await k.anfrage({ art: 'thunderbird' }, '198.51.100.1');
  });
});

describe(
  'Thunderbird koppeln und Post einliefern über HTTP (#1921, #1922)',
  { skip: echtesFastify ? false : 'Fastify nicht installiert' },
  () => {
    let app: App;
    let konten: import('../src/konten').Konten;
    let cookie = '';
    const sitzung = (method: string, url: string, payload?: unknown) =>
      app.inject({ method, url, headers: { cookie, 'x-dms': '1' }, ...(payload !== undefined ? { payload } : {}) });
    const mitSchluessel = (s: string, method: string, url: string, payload?: Buffer) =>
      app.inject({
        method,
        url,
        headers: { authorization: `Bearer ${s}`, ...(payload ? { 'content-type': 'application/octet-stream' } : {}) },
        ...(payload ? { payload } : {}),
      });
    let schluessel = '';
    const gemeldet: Array<{ von: string; text: string }> = [];
    const mails: Array<{ an: string; betreff: string }> = [];
    const mailer = { sende: async (an: string, betreff: string) => void mails.push({ an, betreff }) } as never;

    before(async () => {
      const { baueApp } = await import('../src/http/http');
      const { Dienst } = await import('../src/dienst/dienst');
      const { speicherRepo } = await import('../src/repo/speicher');
      const { speicherDateien } = await import('../src/dateien/dateispeicher');
      const { speicherEinstellungen } = await import('../src/einstellungen/einstellungen');
      const { Konten } = await import('../src/konten');
      const { speicherKontoRepo } = await import('../src/konten/konto-repo');
      const dienst = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
      konten = new Konten(speicherKontoRepo(), mailer, 'http://nas', dienst.systemtypen.benutzerspiegel());
      dienst.verbindeKonten(konten.papierkorbHaken());
      app = (await baueApp(dienst, konten, {
        apiSchluessel: new ApiSchluesselDienst(speicherApiSchluesselRepo()),
        fehlermeldungen: {
          melde: async (von: string, e: { text: string }) => (gemeldet.push({ von, text: e.text }), { id: 'm' }),
        } as never,
      })) as unknown as App;
      const e = await app.inject({
        method: 'POST',
        url: '/api/konto/einrichten',
        headers: { 'x-dms': '1' },
        payload: { email: 'lena@example.org', name: 'Lena', passwort: 'ein-langes-passwort' },
      });
      assert.equal(e.statusCode, 201);
      cookie = String(e.headers['set-cookie']).split(';')[0];
    });
    after(async () => {
      await app?.close();
    });

    it('das Gerät fragt ohne Anmeldung und ohne X-DMS einen Code an; Lena erlaubt; das Gerät holt den Schlüssel', async () => {
      const a = await app.inject({ method: 'POST', url: '/api/v1/geraete/koppeln', payload: { art: 'thunderbird' } });
      assert.equal(a.statusCode, 201, a.body);
      const { code, abholen } = JSON.parse(a.body) as { code: string; abholen: string };
      const warten = await app.inject({ method: 'POST', url: '/api/v1/geraete/koppeln/abholen', payload: { abholen } });
      assert.equal(warten.statusCode, 202);
      const p = await sitzung('POST', '/api/konto/geraete/koppeln/pruefen', { code });
      assert.equal(p.statusCode, 200, p.body);
      assert.equal(JSON.parse(p.body).name, 'Thunderbird');
      assert.equal((await sitzung('POST', '/api/konto/geraete/koppeln', { code, erlauben: true })).statusCode, 200);
      const r = await app.inject({ method: 'POST', url: '/api/v1/geraete/koppeln/abholen', payload: { abholen } });
      assert.equal(r.statusCode, 200);
      schluessel = (JSON.parse(r.body) as { schluessel: string }).schluessel;
      assert.ok(schluessel.startsWith('dms_'));
    });

    it('erlauben geht nur angemeldet und aus der eigenen Oberfläche', async () => {
      const a = JSON.parse((await app.inject({ method: 'POST', url: '/api/v1/geraete/koppeln', payload: { art: 'thunderbird' } })).body);
      const ohne = await app.inject({ method: 'POST', url: '/api/konto/geraete/koppeln', payload: { code: a.code, erlauben: true } });
      assert.equal(ohne.statusCode, 403, 'ohne X-DMS');
      const fremd = await app.inject({
        method: 'POST',
        url: '/api/konto/geraete/koppeln',
        headers: { 'x-dms': '1' },
        payload: { code: a.code, erlauben: true },
      });
      assert.equal(fremd.statusCode, 401);
    });

    it('„Das war ich nicht“: abgelehnt, gemeldet und per Mail an die anderen, die verwalten – einfaches Ablehnen meldet nichts', async () => {
      await konten.legeBenutzerAn({ email: 'jonas@example.org', name: 'Jonas', verwaltung: ['*'] });
      await konten.legeBenutzerAn({ email: 'mia@example.org', name: 'Mia' });
      const neu = async () =>
        JSON.parse((await app.inject({ method: 'POST', url: '/api/v1/geraete/koppeln', payload: { art: 'iphone' } })).body) as {
          code: string;
          abholen: string;
        };
      mails.length = 0;
      const still = await neu();
      const r1 = await sitzung('POST', '/api/konto/geraete/koppeln', { code: still.code, erlauben: false });
      assert.equal(JSON.parse(r1.body).gemeldet, false);
      assert.deepEqual([gemeldet.length, mails.length], [0, 0]);
      const a = await neu();
      const r = await sitzung('POST', '/api/konto/geraete/koppeln', { code: a.code, erlauben: false, melden: true });
      assert.equal(r.statusCode, 200, r.body);
      assert.deepEqual([JSON.parse(r.body).erlaubt, JSON.parse(r.body).gemeldet], [false, true]);
      assert.equal(gemeldet.length, 1);
      assert.deepEqual(
        mails.map((m) => m.an),
        ['jonas@example.org'],
      );
      const holen = await app.inject({ method: 'POST', url: '/api/v1/geraete/koppeln/abholen', payload: { abholen: a.abholen } });
      assert.equal(holen.statusCode, 403, 'das Gerät bekommt keinen Zugang');
    });

    it('„Post einliefern“: legt Mail-Dateien als Post an und liest ihren Stand – sonst nichts', async () => {
      const r = await mitSchluessel(schluessel, 'POST', '/api/v1/post/maildatei?name=Rechnung.eml', EML);
      assert.equal(r.statusCode, 201, r.body);
      const post = JSON.parse(r.body) as { id: string; titel: string };
      const s = await mitSchluessel(schluessel, 'GET', `/api/v1/post/maildatei/${post.id}`);
      assert.equal(s.statusCode, 200, s.body);
      const stand = JSON.parse(s.body) as { neu: boolean; link: string; titel: string };
      assert.equal(stand.neu, true);
      assert.match(stand.link, new RegExp(`^/ablage/[^/]+/${post.id}$`));
      for (const [m, u] of [
        ['GET', '/api/v1/mappen'],
        ['GET', '/api/v1/ich'],
        ['GET', '/api/v1/ich/zaehler'],
        ['GET', `/api/v1/mappen/${post.id}`],
        ['POST', '/api/v1/post'],
        ['GET', '/api/konto/status'],
      ] as const)
        assert.equal((await mitSchluessel(schluessel, m, u)).statusCode, 403, `${m} ${u}`);
    });

    it('Meine Geräte: Liste ohne Schlüssel; Trennen wirkt sofort', async () => {
      const l = await sitzung('GET', '/api/konto/geraete');
      const geraete = JSON.parse(l.body) as Array<{ id: string; art: string; name: string }>;
      assert.equal(geraete.length, 1);
      assert.deepEqual([geraete[0].art, geraete[0].name], ['thunderbird', 'Thunderbird']);
      assert.ok(!l.body.includes(schluessel.slice(4, 20)));
      // Ablago legt die Stufe fest: ändern geht nicht.
      const aendern = await sitzung('PUT', `/api/konto/api-schluessel/${geraete[0].id}`, { name: 'X', recht: 'schreiben' });
      assert.equal(aendern.statusCode, 409);
      assert.equal((await sitzung('DELETE', `/api/konto/geraete/${geraete[0].id}`)).statusCode, 204);
      assert.equal((await mitSchluessel(schluessel, 'POST', '/api/v1/post/maildatei?name=x.eml', EML)).statusCode, 401);
      assert.deepEqual(JSON.parse((await sitzung('GET', '/api/konto/geraete')).body), []);
    });

    it('#2369: Die iPhone-App bekommt „lesen und schreiben“ – erlauben nur mit frischer Anmeldung, der Code bleibt gültig', async () => {
      const koppeln = async () =>
        JSON.parse((await app.inject({ method: 'POST', url: '/api/v1/geraete/koppeln', payload: { art: 'iphone' } })).body) as {
          code: string;
          abholen: string;
        };
      const a = await koppeln();
      const jetzt = Date.now;
      try {
        Date.now = () => jetzt() + 11 * 60_000; // Anmeldung liegt länger als zehn Minuten zurück
        const spaet = await koppeln();
        const alt = await sitzung('POST', '/api/konto/geraete/koppeln', { code: spaet.code, erlauben: true });
        assert.equal(alt.statusCode, 403, alt.body);
        assert.match(alt.body, /"frisch":true/);
        const nochDa = await sitzung('POST', '/api/konto/geraete/koppeln/pruefen', { code: spaet.code });
        assert.deepEqual([nochDa.statusCode, JSON.parse(nochDa.body).recht], [200, 'schreiben']);
        // Ablehnen geht immer.
        assert.equal((await sitzung('POST', '/api/konto/geraete/koppeln', { code: spaet.code, erlauben: false })).statusCode, 200);
      } finally {
        Date.now = jetzt;
      }
      assert.equal((await sitzung('POST', '/api/konto/geraete/koppeln', { code: a.code, erlauben: true })).statusCode, 200);
      const r = await app.inject({ method: 'POST', url: '/api/v1/geraete/koppeln/abholen', payload: { abholen: a.abholen } });
      const s = JSON.parse(r.body) as { schluessel: string; name: string; recht: string };
      assert.deepEqual([s.name, s.recht], ['iPhone', 'schreiben']);
      const ich = await mitSchluessel(s.schluessel, 'GET', '/api/v1/ich');
      assert.equal(ich.statusCode, 200);
      assert.equal(JSON.parse(ich.body).schluessel.passwoerter, false, 'keine Passwortfelder');
      const [g] = JSON.parse((await sitzung('GET', '/api/konto/geraete')).body) as Array<{ id: string; art: string }>;
      assert.equal(g.art, 'iphone');
      assert.equal((await sitzung('DELETE', `/api/konto/geraete/${g.id}`)).statusCode, 204);
      assert.equal((await mitSchluessel(s.schluessel, 'GET', '/api/v1/ich')).statusCode, 401);
    });

    it('#2197: Homey, Home Assistant und CustosHome bekommen einen Schlüssel mit fester Stufe; jeder eigene Schlüssel steht in der Liste', async () => {
      const homey = await sitzung('POST', '/api/konto/geraete/schluessel', { art: 'homey' });
      assert.equal(homey.statusCode, 201, homey.body);
      const h = JSON.parse(homey.body) as { name: string; recht: string; schluessel: string };
      assert.deepEqual([h.name, h.recht], ['Homey', 'zaehler']);
      assert.equal((await mitSchluessel(h.schluessel, 'GET', '/api/v1/ich/zaehler')).statusCode, 200);
      assert.equal((await mitSchluessel(h.schluessel, 'GET', '/api/v1/mappen')).statusCode, 403);
      const custos = JSON.parse((await sitzung('POST', '/api/konto/geraete/schluessel', { art: 'custoshome', recht: 'schreiben' })).body);
      assert.equal(custos.recht, 'lesen', 'die Stufe kommt aus der Tabelle, nicht aus der Anfrage');
      // Was sich per Code koppelt, bekommt hier keinen Schlüssel – und umgekehrt.
      assert.equal((await sitzung('POST', '/api/konto/geraete/schluessel', { art: 'thunderbird' })).statusCode, 422);
      assert.equal((await app.inject({ method: 'POST', url: '/api/v1/geraete/koppeln', payload: { art: 'homey' } })).statusCode, 422);
      // Ein unter Schnittstellen selbst angelegter Schlüssel (etwa für ein MCP-Programm) steht auch unter Meine Geräte.
      assert.equal((await sitzung('POST', '/api/konto/api-schluessel', { name: 'Eigenes Skript', recht: 'zaehler' })).statusCode, 201);
      const liste = JSON.parse((await sitzung('GET', '/api/konto/geraete')).body) as Array<{
        art: string | null;
        name: string;
        recht: string;
      }>;
      assert.deepEqual(
        liste.map((g) => [g.art, g.name, g.recht]).sort(),
        [
          ['custoshome', 'CustosHome', 'lesen'],
          ['homey', 'Homey', 'zaehler'],
          [null, 'Eigenes Skript', 'zaehler'],
        ].sort(),
      );
    });
  },
);
