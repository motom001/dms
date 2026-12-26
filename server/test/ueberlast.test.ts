/**
 * Überlastschutz und Verbindungen zur Datenbank (#544): Grenzen aus der Umgebung, sofortige 503 mit
 * Retry-After über der Grenze, Gesundheitsprüfung nie abgewiesen, Zähler nach Antwort und Abbruch zurück.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Arbeitsplaetze } from '../src/http/arbeitsplaetze';
import Fastify from 'fastify';
import { CONNECTIONS_DEFAULT } from '@basis-app/postgres';
import { verbindungenAus } from '../src/datenbank/db';
import { BEKANNT_MS, BekannteAnmeldungen, bekannteAnmeldungen } from '../src/konten';
import {
  anteilAngemeldet,
  anteilOhneAnmeldung,
  fuersProtokoll,
  MAX_ANFRAGEN_VORGABE,
  maxAnfragenAus,
  mitAnmeldung,
  ohneAnmeldungZusammen,
  sockelOhneAnmeldung,
  ueberlastBereich,
  Ueberlastschutz,
  WIEDER_IN_S,
  zaehlt,
} from '../src/http/ueberlast';

describe('Einstellungen (#544)', () => {
  it('ABLAGO_DB_VERBINDUNGEN: Vorgabe 10, 2–100, sonst Hinweis', () => {
    assert.deepEqual(verbindungenAus({}), { max: CONNECTIONS_DEFAULT, quelle: 'vorgabe' });
    assert.equal(CONNECTIONS_DEFAULT, 10);
    assert.deepEqual(verbindungenAus({ ABLAGO_DB_VERBINDUNGEN: '20' }), { max: 20, quelle: 'umgebung' });
    for (const x of ['1', '101', 'viele', '2.5']) {
      const v = verbindungenAus({ ABLAGO_DB_VERBINDUNGEN: x });
      assert.equal(v.max, 10);
      assert.match(v.fehler!, /ABLAGO_DB_VERBINDUNGEN/);
    }
  });
  it('ABLAGO_MAX_ANFRAGEN: Vorgabe 250, 20–10.000', () => {
    assert.deepEqual(maxAnfragenAus({}), { max: MAX_ANFRAGEN_VORGABE, quelle: 'vorgabe' });
    assert.deepEqual(maxAnfragenAus({ ABLAGO_MAX_ANFRAGEN: '500' }), { max: 500, quelle: 'umgebung' });
    assert.match(maxAnfragenAus({ ABLAGO_MAX_ANFRAGEN: '5' }).fehler!, /ABLAGO_MAX_ANFRAGEN/);
  });
  it('gezählt werden API und WebDAV, nicht Gesundheitsprüfung, Messwerte und Oberfläche', () => {
    assert.ok(zaehlt('/api/mappen?sicht=x'));
    assert.ok(zaehlt('/webdav/Ablage/a.pdf'));
    assert.ok(zaehlt('/webdav'));
    assert.ok(!zaehlt('/api/gesundheit'));
    assert.ok(!zaehlt('/api/werkbank/last'));
    assert.ok(!zaehlt('/assets/index.js'));
    assert.ok(!zaehlt('/webdavx'));
  });
});

describe('Überlastschutz (#544)', () => {
  it('über der Grenze sofort 503 mit Retry-After; danach wieder frei, auch nach Abbruch', async () => {
    const schutz = new Ueberlastschutz(2);
    const app = Fastify();
    schutz.haengeEin(app);
    let loslassen!: () => void;
    const tor = new Promise<void>((r) => {
      loslassen = r;
    });
    app.get('/api/langsam', async () => {
      await tor;
      return { ok: true };
    });
    app.get('/api/schnell', async () => ({ ok: true }));
    app.get('/api/gesundheit', async () => ({ ok: true }));
    await app.listen({ port: 0, host: '127.0.0.1' });
    const basis = `http://127.0.0.1:${(app.server.address() as { port: number }).port}`;
    try {
      // Mit Anmeldungsangaben: sonst greift schon der Anteil ohne Anmeldung (#1205).
      const headers = { authorization: 'Basic eDp5' };
      bekannteAnmeldungen.merke(headers.authorization);
      const a = fetch(`${basis}/api/langsam`, { headers });
      const abbruch = new AbortController();
      const b = fetch(`${basis}/api/langsam`, { signal: abbruch.signal, headers }).catch(() => null);
      for (let i = 0; i < 50 && schutz.laufend < 2; i++) await new Promise((r) => setTimeout(r, 20));
      assert.equal(schutz.laufend, 2);
      // Angemeldet: Ohne Anmeldung bliebe noch der Sockel (#2321).
      const voll = await fetch(`${basis}/api/schnell`, { headers });
      assert.equal(voll.status, 503);
      assert.equal(voll.headers.get('retry-after'), String(WIEDER_IN_S));
      assert.match(((await voll.json()) as { fehler: string }).fehler, /beschäftigt/);
      assert.equal((await fetch(`${basis}/api/gesundheit`)).status, 200, 'Gesundheitsprüfung nie abgewiesen');
      abbruch.abort();
      await b;
      for (let i = 0; i < 50 && schutz.laufend > 1; i++) await new Promise((r) => setTimeout(r, 20));
      assert.equal(schutz.laufend, 1, 'abgebrochene Anfrage zählt nicht mehr');
      assert.equal((await fetch(`${basis}/api/schnell`)).status, 200);
      loslassen();
      assert.equal((await a).status, 200);
      for (let i = 0; i < 50 && schutz.laufend > 0; i++) await new Promise((r) => setTimeout(r, 20));
      assert.deepEqual(
        { ...schutz.stand(), hoechstens: undefined, zuletztAbgewiesen: undefined },
        {
          max: 2,
          quelle: 'vorgabe',
          laufend: 0,
          ohneAnmeldung: 0,
          hoechstens: undefined,
          abgewiesen: 1,
          abgewiesenJeBereich: 0,
          zuletztAbgewiesen: undefined,
        },
      );
    } finally {
      loslassen();
      await app.close();
    }
  });
});

describe('Überlastschutz im Protokoll (#920): Hinweis statt Fehler, höchstens eine Zeile je Minute', () => {
  it('erste Abweisung sofort, weitere am Ende der Minute zusammengefasst – nie als Warnung oder Fehler', async () => {
    const { protokoll } = await import('../src/protokoll/protokoll');
    let uhr = Date.parse('2026-11-06T12:00:00Z');
    const u = new Ueberlastschutz(1, 'vorgabe', () => uhr);
    const zeilen: Array<{ stufe: string; text: string; daten?: Record<string, unknown> }> = [];
    const vorher = protokoll.letzteNr;
    const warn = protokoll.beobachte((x) => {
      if (x.modul === 'system' && x.text.startsWith('Überlast')) zeilen.push(x);
    });
    try {
      assert.equal(u.herein(), true);
      for (let i = 0; i < 5; i++) {
        uhr += 1000;
        assert.equal(u.herein(), false);
      }
      assert.deepEqual(zeilen, [], 'keine Warnung, kein Fehler');
      const info = () => protokoll.eintraege({ seit: vorher, modul: 'system' }).filter((x) => x.text.startsWith('Überlast'));
      assert.equal(info().length, 1, 'die erste sofort');
      assert.equal(info()[0].stufe, 'info');
      u.leeren();
      assert.equal(info().length, 2, 'die übrigen vier zusammen');
      assert.match(info()[0].text, /weitere 4 Anfragen mit 503 abgewiesen/);
      assert.equal(info()[0].daten?.seitLetzterMeldung, 4);
      u.leeren();
      assert.equal(info().length, 2, 'nichts offen – keine Zeile');
      uhr += 10_000;
      u.herein();
      u.leeren();
      assert.equal(info().length, 3, 'nach der Zusammenfassung erst wieder nach einer Minute eine eigene Zeile');
      uhr += 61_000;
      u.herein();
      assert.equal(info().length, 4);
    } finally {
      warn();
      u.leeren();
    }
  });

  it('abgewiesene Anfragen: keine Zeile „… 503“ als Fehler (nur Debug), andere 5xx weiter als Fehler', async () => {
    const { speicherRepo } = await import('../src/repo/speicher');
    const { speicherDateien } = await import('../src/dateien/dateispeicher');
    const { Dienst } = await import('../src/dienst/dienst');
    const { Konten } = await import('../src/konten');
    const { speicherKontoRepo } = await import('../src/konten/konto-repo');
    const { baueApp } = await import('../src/http/http');
    const { protokoll } = await import('../src/protokoll/protokoll');
    const dienst = new Dienst(speicherRepo(), speicherDateien());
    const konten = new Konten(speicherKontoRepo(), null, 'http://nas', dienst.systemtypen.benutzerspiegel());
    const ueberlast = new Ueberlastschutz(20);
    ueberlast.laufend = 20;
    const app = await baueApp(dienst, konten, { ueberlast });
    const fehler: string[] = [];
    const weg = protokoll.beobachte((x) => {
      if (x.stufe === 'error') fehler.push(x.text);
    });
    try {
      // Angemeldet: Ohne Anmeldung bliebe noch der Sockel (#2321).
      const authorization = 'Basic eDp5';
      bekannteAnmeldungen.merke(authorization);
      const r = await app.inject({ method: 'GET', url: '/api/typen', headers: { authorization } });
      assert.equal(r.statusCode, 503);
      await new Promise((x) => setTimeout(x, 10));
      assert.deepEqual(fehler, []);
    } finally {
      weg();
      ueberlast.leeren();
      await app.close();
    }
  });
});

describe('Systemzustand: Werte und Engpässe nennen die Variable (#544)', () => {
  it('Engpässe aus Wartezeit, Verbindungen, Arbeiter-Warteschlange und Überlastschutz', async () => {
    const { engpaesseAus, ENGPASS_VARIABLE, ENGPASS_MINUTEN } = await import('../../shared/src/systemlast');
    const jetzt = Date.parse('2026-11-02T12:00:00Z');
    assert.deepEqual(engpaesseAus({ schleife: false, jetzt }), []);
    assert.deepEqual(engpaesseAus({ schleife: true, jetzt }), ['schleife']);
    // Verbindungen: erst ab 6 Messungen und üblich über 50 ms.
    assert.deepEqual(engpaesseAus({ schleife: false, verbindungen: { median: 80, messungen: 3 }, jetzt }), []);
    assert.deepEqual(engpaesseAus({ schleife: false, verbindungen: { median: 40, messungen: 12 }, jetzt }), []);
    assert.deepEqual(engpaesseAus({ schleife: false, verbindungen: { median: 80, messungen: 12 }, jetzt }), ['verbindungen']);
    // Abgewiesenes zählt ENGPASS_MINUTEN lang.
    const vor = (min: number) => new Date(jetzt - min * 60_000).toISOString();
    assert.deepEqual(engpaesseAus({ schleife: false, arbeiterAbgewiesen: vor(2), ueberlastAbgewiesen: vor(ENGPASS_MINUTEN + 1), jetzt }), [
      'arbeiter',
    ]);
    assert.deepEqual(engpaesseAus({ schleife: false, ueberlastAbgewiesen: vor(1), jetzt }), ['ueberlast']);
    assert.deepEqual(ENGPASS_VARIABLE, {
      schleife: 'ABLAGO_ARBEITER',
      verbindungen: 'ABLAGO_DB_VERBINDUNGEN',
      arbeiter: 'ABLAGO_ARBEITER',
      ueberlast: 'ABLAGO_MAX_ANFRAGEN',
    });
  });

  it('Überlastschutz merkt sich, wann er zuletzt abgewiesen hat; Herkunft der Grenze im Stand', () => {
    let uhr = Date.parse('2026-11-02T12:00:00Z');
    const u = new Ueberlastschutz(1, 'umgebung', () => uhr);
    assert.equal(u.stand().zuletztAbgewiesen, null);
    assert.equal(u.herein(), true);
    uhr += 1000;
    assert.equal(u.herein(), false);
    assert.deepEqual(
      { ...u.stand() },
      {
        max: 1,
        quelle: 'umgebung',
        laufend: 1,
        ohneAnmeldung: 0,
        hoechstens: 1,
        abgewiesen: 1,
        abgewiesenJeBereich: 0,
        zuletztAbgewiesen: '2026-11-02T12:00:01.000Z',
      },
    );
  });

  it('Werte für den Systemzustand über GET /api/werkbank/systemlast', async () => {
    const { speicherRepo } = await import('../src/repo/speicher');
    const { speicherDateien } = await import('../src/dateien/dateispeicher');
    const { Dienst } = await import('../src/dienst/dienst');
    const { Konten } = await import('../src/konten');
    const { speicherKontoRepo } = await import('../src/konten/konto-repo');
    const { Systemlast } = await import('../src/system/systemlast');
    const { baueApp } = await import('../src/http/http');
    const dienst = new Dienst(speicherRepo(), speicherDateien());
    const konten = new Konten(speicherKontoRepo(), null, 'http://nas', dienst.systemtypen.benutzerspiegel());
    const ueberlast = new Ueberlastschutz(300, 'umgebung');
    const app = await baueApp(dienst, konten, { systemlast: new Systemlast({ lies: () => null }), ueberlast });
    try {
      const e = await app.inject({
        method: 'POST',
        url: '/api/konto/einrichten',
        headers: { 'x-dms': '1' },
        payload: { email: 'lena@example.org', name: 'Lena', passwort: 'ein-langes-passwort' },
      });
      const cookie = String(e.headers['set-cookie']).split(';')[0];
      const r = await app.inject({ method: 'GET', url: '/api/werkbank/systemlast', headers: { cookie, 'x-dms': '1' } });
      assert.equal(r.statusCode, 200, r.body);
      const s = r.json();
      assert.deepEqual(s.grenzen.anfragen, { wert: 300, quelle: 'umgebung', variable: 'ABLAGO_MAX_ANFRAGEN', min: 20, max: 10000 });
      assert.equal(s.grenzen.arbeiter.variable, 'ABLAGO_ARBEITER');
      assert.deepEqual(s.engpaesse, []);
    } finally {
      await app.close();
    }
  });
});

describe('Überlastschutz je IP-Bereich (#1205)', () => {
  it('Bereiche, Anmeldungsangaben und Anteile', () => {
    assert.equal(ueberlastBereich('192.0.2.17'), '192.0.2.0/24');
    assert.equal(ueberlastBereich('::ffff:192.0.2.17'), '192.0.2.0/24');
    assert.equal(ueberlastBereich('2001:db8:1:2:3:4:5:6'), '2001:db8:1:2::/64');
    assert.equal(ueberlastBereich('2001:db8:1:2::9'), ueberlastBereich('2001:db8:1:2:ffff::1'));
    assert.equal(fuersProtokoll('2001:db8:1:2::/64'), '2001:db8:1::/48');
    assert.equal(fuersProtokoll('192.0.2.0/24'), '192.0.2.0/24');
    // #1870: nur geprüfte Angaben zählen als angemeldet.
    let uhr = 1_000_000;
    const bekannt = new BekannteAnmeldungen(() => uhr);
    assert.ok(!mitAnmeldung({ cookie: 'a=1; dms_sitzung=abc' }, bekannt), 'ungeprüftes Cookie zählt wie ohne Anmeldung');
    assert.ok(!mitAnmeldung({ authorization: 'Bearer dms_x' }, bekannt));
    bekannt.merke('abc');
    bekannt.merke('Bearer dms_x');
    assert.ok(mitAnmeldung({ cookie: 'a=1; dms_sitzung=abc' }, bekannt));
    assert.ok(mitAnmeldung({ authorization: 'Bearer dms_x' }, bekannt));
    assert.ok(!mitAnmeldung({ cookie: 'dms_sitzung=abd' }, bekannt), 'anderer Wert');
    assert.ok(!mitAnmeldung({ cookie: 'dms_sitzung=; a=1' }, bekannt), 'leeres Cookie (abgemeldet) zählt nicht');
    assert.ok(!mitAnmeldung({ cookie: 'x_dms_sitzung=abc' }, bekannt));
    assert.ok(!mitAnmeldung({ cookie: 'dms_sitzung=%E0%A4%A' }, bekannt), 'kaputt kodiert');
    assert.ok(!mitAnmeldung({}, bekannt));
    uhr += BEKANNT_MS + 1;
    assert.ok(!mitAnmeldung({ cookie: 'dms_sitzung=abc' }, bekannt), 'nach Ablauf wieder ungeprüft');
    assert.deepEqual([anteilOhneAnmeldung(250), ohneAnmeldungZusammen(250), anteilAngemeldet(250)], [25, 187, 125]);
    assert.deepEqual([anteilOhneAnmeldung(20), ohneAnmeldungZusammen(20), anteilAngemeldet(20)], [10, 15, 10]);
  });

  it('Flut ohne Anmeldung aus einem Bereich: nur dieser Bereich bekommt 503, Angemeldete und andere Bereiche kommen durch', () => {
    const u = new Ueberlastschutz(250);
    const fremd = { bereich: ueberlastBereich('203.0.113.9'), angemeldet: false };
    const frei: Array<() => void> = [];
    for (let i = 0; i < 25; i++) frei.push(u.eintreten(fremd)!);
    assert.ok(frei.every(Boolean));
    assert.equal(u.eintreten({ ...fremd, bereich: ueberlastBereich('203.0.113.200') }), null, 'gleicher /24-Bereich');
    assert.equal(u.stand().abgewiesenJeBereich, 1);
    assert.ok(u.eintreten({ bereich: ueberlastBereich('203.0.113.9'), angemeldet: true }), 'mit Anmeldung');
    assert.ok(u.eintreten({ bereich: ueberlastBereich('198.51.100.4'), angemeldet: false }), 'anderer Bereich');
    // Freigeben wirkt einmal: zweimal aufrufen zählt nicht doppelt.
    frei[0]();
    frei[0]();
    assert.equal(u.stand().ohneAnmeldung, 25);
    assert.ok(u.eintreten(fremd), 'ein Platz wieder frei');
    u.leeren();
  });

  it('viele Bereiche ohne Anmeldung: Angemeldete behalten alle ihre Plätze (#2321), ihre Grenze greift weiter', () => {
    const u = new Ueberlastschutz(100);
    let rein = 0;
    for (let b = 0; b < 20; b++) for (let i = 0; i < 10; i++) if (u.eintreten({ bereich: `198.51.${b}.0/24`, angemeldet: false })) rein++;
    assert.equal(rein, ohneAnmeldungZusammen(100));
    assert.equal(rein, 75);
    // Die Flut nimmt Angemeldeten keinen Platz: Sie kommen bis zu ihrer eigenen Grenze hinein.
    let angemeldet = 0;
    for (let b = 0; b < 12; b++)
      for (let i = 0; i < 10; i++) if (u.eintreten({ bereich: `192.0.${b}.0/24`, angemeldet: true })) angemeldet++;
    assert.equal(angemeldet, 100);
    assert.equal(u.laufend, 175);
    assert.equal(u.eintreten({ bereich: '192.0.9.0/24', angemeldet: true }), null, 'Notbremse');
    u.leeren();
  });

  it('Anfragen ohne Anmeldung weichen, wenn es eng wird – bis auf einen Sockel fürs Anmelden (#2321)', () => {
    const u = new Ueberlastschutz(100);
    for (let i = 0; i < 80; i++) assert.ok(u.eintreten({ bereich: `192.0.${i}.0/24`, angemeldet: true }));
    let rein = 0;
    for (let b = 0; b < 20; b++) if (u.eintreten({ bereich: `198.51.${b}.0/24`, angemeldet: false })) rein++;
    assert.equal(rein, sockelOhneAnmeldung(100));
    assert.equal(rein, 4);
    let angemeldet = 80;
    for (let b = 100; b < 130; b++) if (u.eintreten({ bereich: `192.0.${b}.0/24`, angemeldet: true })) angemeldet++;
    assert.equal(angemeldet, 100);
    u.leeren();
  });

  it('gefälschtes Cookie aus einem öffentlichen Bereich: höchstens die Hälfte; aus dem Heimnetz nur die gemeinsame Grenze', () => {
    const u = new Ueberlastschutz(100);
    let rein = 0;
    for (let i = 0; i < 100; i++) if (u.eintreten({ bereich: '203.0.113.0/24', angemeldet: true })) rein++;
    assert.equal(rein, 50);
    assert.ok(u.eintreten({ bereich: '192.0.2.0/24', angemeldet: true }));
    const heim = new Ueberlastschutz(100);
    rein = 0;
    for (let i = 0; i < 120; i++) if (heim.eintreten({ bereich: '192.168.1.0/24', angemeldet: true, privat: true })) rein++;
    assert.equal(rein, 100, 'Lasttest und Proxy ohne ABLAGO_TRUST_PROXY: wie bisher');
    u.leeren();
    heim.leeren();
  });

  it('über HTTP: Flut ohne Anmeldung, danach angemeldete Anfrage → 200; Protokoll nennt den Bereich gekürzt', async () => {
    const { protokoll } = await import('../src/protokoll/protokoll');
    const schutz = new Ueberlastschutz(100);
    const app = Fastify();
    schutz.haengeEin(app);
    let loslassen!: () => void;
    const tor = new Promise<void>((r) => {
      loslassen = r;
    });
    app.get('/api/langsam', async () => {
      await tor;
      return { ok: true };
    });
    app.get('/api/schnell', async () => ({ ok: true }));
    const vorher = protokoll.letzteNr;
    try {
      const flut = Array.from({ length: anteilOhneAnmeldung(100) }, () => app.inject({ method: 'GET', url: '/api/langsam' }));
      for (let i = 0; i < 50 && schutz.laufend < 10; i++) await new Promise((r) => setTimeout(r, 10));
      assert.equal(schutz.stand().ohneAnmeldung, 10);
      const abgewiesen = await app.inject({ method: 'GET', url: '/api/schnell' });
      assert.equal(abgewiesen.statusCode, 503);
      assert.equal(abgewiesen.headers['retry-after'], String(WIEDER_IN_S));
      const gefaelscht = await app.inject({ method: 'GET', url: '/api/schnell', headers: { cookie: 'dms_sitzung=gefaelscht-1870' } });
      assert.equal(gefaelscht.statusCode, 503, 'ungeprüftes Cookie zählt wie ohne Anmeldung (#1870)');
      bekannteAnmeldungen.merke('geprueft-1870');
      const angemeldet = await app.inject({ method: 'GET', url: '/api/schnell', headers: { cookie: 'dms_sitzung=geprueft-1870' } });
      assert.equal(angemeldet.statusCode, 200);
      const zeile = protokoll.eintraege({ seit: vorher, modul: 'system' }).find((x) => x.text.startsWith('Überlast'));
      assert.match(zeile!.text, /IP-Bereich/);
      assert.deepEqual(zeile!.daten?.bereiche, { '127.0.0.0/24': 1 });
      assert.equal(schutz.stand().abgewiesenJeBereich, 2);
      loslassen();
      await Promise.all(flut);
      for (let i = 0; i < 50 && schutz.laufend > 0; i++) await new Promise((r) => setTimeout(r, 10));
      assert.equal(schutz.stand().ohneAnmeldung, 0);
    } finally {
      loslassen();
      schutz.leeren();
      await app.close();
    }
  });
});

describe('Überlastschutz: Zeitgrenze ohne Anmeldungsangaben (#1870)', () => {
  it('ungeprüft und Rumpf nach der Zeitgrenze nicht ganz da: getrennt – nicht bei geprüften (auch unterwegs), WebDAV und fertig empfangenen', async () => {
    const http = await import('node:http');
    const schutz = new Ueberlastschutz(100, 'vorgabe', Date.now, 150);
    const app = Fastify();
    schutz.haengeEin(app);
    let loslassen!: () => void;
    const tor = new Promise<void>((r) => {
      loslassen = r;
    });
    app.post('/api/rumpf', async () => ({ ok: true }));
    app.post('/webdav/rumpf', async () => ({ ok: true }));
    // Langer Download für Externe (/api/abruf/datei): Anfrage ganz empfangen, Antwort dauert.
    app.get('/api/langsam', async () => {
      await tor;
      return { ok: true };
    });
    await app.listen({ port: 0, host: '127.0.0.1' });
    const port = (app.server.address() as { port: number }).port;
    // Schickt Kopf und 1 von 10 Byte; den Rest erst auf Zuruf.
    const langsam = (pfad: string, cookie?: string) => {
      const q = http.request({
        port,
        host: '127.0.0.1',
        method: 'POST',
        path: pfad,
        headers: { 'content-type': 'application/json', 'content-length': '10', ...(cookie ? { cookie } : {}) },
      });
      const status = new Promise<number | string>((r) => {
        q.on('response', (x) => {
          x.resume();
          r(x.statusCode ?? 0);
        });
        q.on('error', () => r('getrennt'));
      });
      q.write('{');
      return { status, rest: () => q.end('"a":"bc"}') };
    };
    bekannteAnmeldungen.merke('bekannt-zeit-1870');
    try {
      const ohne = langsam('/api/rumpf');
      const gefaelscht = langsam('/api/rumpf', 'dms_sitzung=gefaelscht-zeit-1870');
      const bekannt = langsam('/api/rumpf', 'dms_sitzung=bekannt-zeit-1870');
      const unterwegs = langsam('/api/rumpf', 'dms_sitzung=unterwegs-1870');
      const dav = langsam('/webdav/rumpf');
      const download = fetch(`http://127.0.0.1:${port}/api/langsam`).then((r) => r.status);
      for (let i = 0; i < 50 && schutz.laufend < 6; i++) await new Promise((r) => setTimeout(r, 10));
      bekannteAnmeldungen.merke('unterwegs-1870');
      assert.equal(await ohne.status, 'getrennt');
      assert.equal(await gefaelscht.status, 'getrennt', 'ungeprüfte Angaben heben die Zeitgrenze nicht auf');
      for (let i = 0; i < 50 && schutz.laufend > 4; i++) await new Promise((r) => setTimeout(r, 10));
      assert.equal(schutz.laufend, 4, 'Plätze der getrennten Anfragen sind frei');
      await new Promise((r) => setTimeout(r, 200));
      for (const x of [bekannt, unterwegs, dav]) x.rest();
      loslassen();
      assert.equal(await bekannt.status, 200, 'geprüfte Sitzung ohne Zeitgrenze – große Uploads');
      assert.equal(await unterwegs.status, 200, 'unterwegs geprüft');
      assert.equal(await dav.status, 200, 'WebDAV ohne Zeitgrenze');
      assert.equal(await download, 200, 'ganz empfangen: langer Download bleibt');
    } finally {
      loslassen();
      schutz.leeren();
      await app.close();
    }
  });

  it('unbekannte Angaben prüft der Eingang über wenige eigene Plätze; sind sie belegt, zählen sie wie ohne Anmeldung', async () => {
    const schutz = new Ueberlastschutz(100);
    const geprueft: string[] = [];
    const wartend: Array<() => void> = [];
    let halten = false;
    schutz.pruefer = async (a) => {
      geprueft.push(a.sitzung ?? a.authorization ?? '');
      if (halten) await new Promise<void>((r) => wartend.push(r));
      return a.sitzung === 'echt-1870';
    };
    const app = Fastify();
    schutz.haengeEin(app);
    app.get('/api/schnell', async () => ({ ok: true }));
    try {
      // Anteil ohne Anmeldung aus 127.0.0.0/24 voll belegen.
      const frei = Array.from({ length: anteilOhneAnmeldung(100) }, () =>
        schutz.eintreten({ bereich: '127.0.0.0/24', angemeldet: false })!,
      );
      const echt = await app.inject({ method: 'GET', url: '/api/schnell', headers: { cookie: 'dms_sitzung=echt-1870' } });
      assert.equal(echt.statusCode, 200, 'nach Neustart oder langer Pause: beim Eingang geprüft statt abgewiesen');
      assert.ok(mitAnmeldung({ cookie: 'dms_sitzung=echt-1870' }) || geprueft.includes('echt-1870'));
      const falsch = await app.inject({ method: 'GET', url: '/api/schnell', headers: { cookie: 'dms_sitzung=falsch-1870' } });
      assert.equal(falsch.statusCode, 503);
      // Alle Prüfplätze belegt (2 bei 100, je IP-Bereich einer): weitere werden nicht geprüft.
      halten = true;
      const haengend = ['203.0.113.7', '198.51.100.7'].map((ip, i) =>
        app.inject({ method: 'GET', url: '/api/schnell', remoteAddress: ip, headers: { cookie: `dms_sitzung=haengt-${i}` } }),
      );
      for (let i = 0; i < 50 && schutz.pruefend < 2; i++) await new Promise((r) => setTimeout(r, 5));
      assert.equal(schutz.pruefend, 2);
      const n = geprueft.length;
      const ohnePruefung = await app.inject({ method: 'GET', url: '/api/schnell', headers: { cookie: 'dms_sitzung=echt-1870x' } });
      assert.equal(ohnePruefung.statusCode, 503);
      assert.equal(geprueft.length, n, 'nicht geprüft');
      halten = false;
      for (const w of wartend) w();
      await Promise.all(haengend);
      assert.equal(schutz.pruefend, 0);
      for (const f of frei) f();
    } finally {
      schutz.leeren();
      await app.close();
    }
  });

  it('mit Arbeitsplätzen warten Angemeldete bis zum Anderthalbfachen der Grenze, statt abgewiesen zu werden (#2321)', () => {
    const schutz = new Ueberlastschutz(100);
    const rein = (angemeldet: boolean) => schutz.eintreten({ bereich: '192.168.1.0/24', angemeldet, privat: true });
    const ohne = Array.from({ length: 160 }, () => rein(true)).filter((f) => f !== null);
    assert.equal(ohne.length, 100, 'ohne Arbeitsplätze gilt die Grenze genau');
    for (const f of ohne) f();
    schutz.arbeit = new Arbeitsplaetze(10);
    const mit = Array.from({ length: 160 }, () => rein(true)).filter((f) => f !== null);
    assert.equal(mit.length, 150);
    for (const f of mit) f();
    assert.equal(schutz.laufend, 0);
    schutz.leeren();
  });

  it('eine unbekannte Sitzung wartet kurz auf einen Prüfplatz; mehrere Anfragen mit derselben prüft der Eingang einmal (#2321)', async () => {
    const schutz = new Ueberlastschutz(100);
    const geprueft: string[] = [];
    schutz.pruefer = async (a) => {
      geprueft.push(a.sitzung ?? '');
      await new Promise((r) => setTimeout(r, 40));
      return true;
    };
    const app = Fastify();
    schutz.haengeEin(app);
    app.get('/api/schnell', async () => ({ ok: true }));
    try {
      const frei = Array.from({ length: anteilOhneAnmeldung(100) }, () =>
        schutz.eintreten({ bereich: '203.0.113.0/24', angemeldet: false })!,
      );
      const rufe = (sitzung: string) =>
        app.inject({ method: 'GET', url: '/api/schnell', remoteAddress: '203.0.113.9', headers: { cookie: `dms_sitzung=${sitzung}` } });
      // Wie der Start einer Seite nach einem Neustart: mehrere Anfragen je Person, mehrere Personen hinter einer Adresse.
      const alle = await Promise.all(['eins-2321', 'eins-2321', 'eins-2321', 'zwei-2321', 'zwei-2321'].map(rufe));
      assert.deepEqual(
        alle.map((r) => r.statusCode),
        [200, 200, 200, 200, 200],
      );
      assert.deepEqual(geprueft.sort(), ['eins-2321', 'zwei-2321']);
      for (const f of frei) f();
    } finally {
      schutz.leeren();
      await app.close();
    }
  });

  it('je IP-Bereich läuft höchstens eine Prüfung beim Eingang; weitere zählen wie ohne Anmeldung (#1873)', async () => {
    const schutz = new Ueberlastschutz(1000);
    const geprueft: string[] = [];
    const wartend: Array<() => void> = [];
    schutz.pruefer = async (a) => {
      geprueft.push(a.sitzung ?? '');
      await new Promise<void>((r) => wartend.push(r));
      return true;
    };
    const app = Fastify();
    schutz.haengeEin(app);
    app.get('/api/schnell', async () => ({ ok: true }));
    const anfrage = (ip: string, sitzung: string) =>
      app.inject({ method: 'GET', url: '/api/schnell', remoteAddress: ip, headers: { cookie: `dms_sitzung=${sitzung}` } });
    try {
      const erste = anfrage('203.0.113.10', 'bereich-a-1-1873');
      for (let i = 0; i < 50 && schutz.pruefend < 1; i++) await new Promise((r) => setTimeout(r, 5));
      assert.equal(schutz.pruefend, 1);
      // Gleicher Bereich (/24): nicht geprüft, kommt aber wie ohne Anmeldung hinein.
      const zweite = await anfrage('203.0.113.11', 'bereich-a-2-1873');
      assert.equal(zweite.statusCode, 200);
      assert.deepEqual(geprueft, ['bereich-a-1-1873'], 'zweite Anfrage aus demselben Bereich nicht geprüft');
      assert.equal(schutz.stand().ohneAnmeldung, 0, 'nach der Antwort wieder frei');
      // Anderer Bereich: bekommt seinen eigenen Prüfplatz (20 bei 1000).
      const andere = anfrage('198.51.100.10', 'bereich-b-1873');
      for (let i = 0; i < 50 && schutz.pruefend < 2; i++) await new Promise((r) => setTimeout(r, 5));
      assert.equal(schutz.pruefend, 2);
      assert.deepEqual(geprueft, ['bereich-a-1-1873', 'bereich-b-1873']);
      for (const w of wartend.splice(0)) w();
      assert.equal((await erste).statusCode, 200);
      assert.equal((await andere).statusCode, 200);
      assert.equal(schutz.pruefend, 0);
      // Ist die Prüfung fertig, darf derselbe Bereich wieder prüfen.
      const danach = anfrage('203.0.113.12', 'bereich-a-3-1873');
      for (let i = 0; i < 50 && schutz.pruefend < 1; i++) await new Promise((r) => setTimeout(r, 5));
      assert.equal(geprueft.at(-1), 'bereich-a-3-1873');
      for (const w of wartend.splice(0)) w();
      await danach;
    } finally {
      schutz.leeren();
      await app.close();
    }
  });
});

describe('Geprüfte Anmeldungsangaben (#1870)', () => {
  it('eine gültige Sitzung merkt sich der Prozess, eine unbekannte nicht; Zahl begrenzt', async () => {
    const { Konten } = await import('../src/konten');
    const { speicherKontoRepo } = await import('../src/konten/konto-repo');
    const { BEKANNT_MAX } = await import('../src/konten');
    const k = new Konten(speicherKontoRepo(), null, 'http://nas:3000');
    const { schluessel } = await k.einrichten({ email: 'admin@example.org', name: 'Lena', passwort: 'ein-langes-passwort' });
    assert.ok(await k.anmeldungZu(schluessel));
    assert.ok(mitAnmeldung({ cookie: `dms_sitzung=${encodeURIComponent(schluessel)}` }));
    assert.equal(await k.anmeldungZu('erfunden-1870'), undefined);
    assert.ok(!mitAnmeldung({ cookie: 'dms_sitzung=erfunden-1870' }));
    const b = new BekannteAnmeldungen();
    for (let i = 0; i <= BEKANNT_MAX; i++) b.merke(`s${i}`);
    assert.ok(!b.kennt('s0'), 'die älteste fällt heraus');
    assert.ok(b.kennt(`s${BEKANNT_MAX}`));
  });

  it('Prüfer beim Eingang: Sitzung über Konten, API-Schlüssel als Bearer und im WebDAV-Passwort', async () => {
    const { Konten } = await import('../src/konten');
    const { speicherKontoRepo } = await import('../src/konten/konto-repo');
    const { anmeldungsPruefer } = await import('../src/http/ueberlast-pruefer');
    const k = new Konten(speicherKontoRepo(), null, 'http://nas:3000');
    const { schluessel } = await k.einrichten({ email: 'admin@example.org', name: 'Lena', passwort: 'ein-langes-passwort' });
    const gefragt: string[] = [];
    const p = anmeldungsPruefer(k, {
      pruefe: async (kopf: string | undefined) => {
        gefragt.push(kopf ?? '');
        if (kopf === 'Bearer dms_gut') return { id: 's' } as never;
        throw new Error('401');
      },
    });
    assert.equal(await p({ sitzung: schluessel }), true);
    assert.equal(await p({ sitzung: 'erfunden-pruefer-1870' }), false);
    assert.equal(await p({ authorization: 'Bearer dms_gut' }), true);
    assert.ok(mitAnmeldung({ authorization: 'Bearer dms_gut' }));
    const basicGut = `Basic ${Buffer.from('lena@example.org:dms_gut').toString('base64')}`;
    assert.equal(await p({ authorization: basicGut }), true, 'WebDAV: Schlüssel im Passwort');
    assert.ok(mitAnmeldung({ authorization: basicGut }));
    assert.equal(await p({ authorization: 'Bearer dms_schlecht' }), false);
    const n = gefragt.length;
    assert.equal(await p({ authorization: `Basic ${Buffer.from('lena@example.org:passwort').toString('base64')}` }), false);
    assert.equal(await p({ authorization: 'Bearer anderes' }), false);
    assert.equal(gefragt.length, n, 'Passwörter und fremde Formate fragen die Datenbank nicht');
  });
});
