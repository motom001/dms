/** Einrichtungsassistent (#119): Anbindung, Einrichtungscode, Einrichtungsmodus, Mandant und Administrator. */
import { NUR_LINUX } from './plattform';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  alsUrl,
  anbindungAus,
  AnbindungVerwaltung,
  ausUrl,
  ausVariablen,
  deute,
  liesAnbindung,
  schreibeAnbindung,
  type Anbindung,
  type Pruefung,
} from '../src/datenbank/anbindung';
import { Einrichtung } from '../src/einrichtung/einrichtung';
import { codeArtAus, eigenerCode, Einrichtungscode, fensterAus } from '../src/einrichtung/einrichtungscode';
import { newSetupCode } from '@basis-app/server/setup';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Fachfehler } from '../src/grundlagen/fehler';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';

const ordner = () => mkdtemp(join(tmpdir(), 'dms-einrichtung-'));
const A: Anbindung = { host: 'db', port: 5432, datenbank: 'dms', benutzer: 'dms', passwort: 'gä#heim/1' };

describe('Datenbank-Anbindung (#119)', () => {
  it('URL hin und zurück, auch mit Sonderzeichen im Passwort', () => {
    const url = alsUrl(A);
    assert.equal(url, 'postgres://dms:g%C3%A4%23heim%2F1@db:5432/dms');
    assert.deepEqual(ausUrl(url), A);
    assert.equal(ausUrl('mysql://x@y/z'), null);
    assert.equal(ausUrl('kaputt'), null);
  });

  it('ABLAGO_DB_PASSWORT (#184): Standard-Anbindung mit Passwort, Host änderbar, Sonderzeichen ohne Maskieren', () => {
    assert.equal(ausVariablen({}), null);
    assert.deepEqual(ausVariablen({ ABLAGO_DB_PASSWORT: 'a:b@c/d' }), {
      host: 'db',
      port: 5432,
      datenbank: 'dms',
      benutzer: 'dms',
      passwort: 'a:b@c/d',
    });
    assert.equal(ausVariablen({ ABLAGO_DB_PASSWORT: 'x', ABLAGO_DB_HOST: 'datenbank' })?.host, 'datenbank');
    assert.equal(ausVariablen({ ABLAGO_DB_PASSWORT: 'x', ABLAGO_DB_PORT: '5433' })?.port, 5433);
    assert.equal(ausVariablen({ ABLAGO_DB_PASSWORT: 'x', ABLAGO_DB_PORT: 'kaputt' })?.port, 5432);
  });

  it('Eingabe prüfen; leeres Passwort heißt „wie bisher“', () => {
    assert.throws(
      () => anbindungAus({ host: '', port: 99999, datenbank: '', benutzer: '' }, null),
      (e: unknown) => e instanceof Fachfehler && Object.keys((e.details as { felder: object }).felder).length === 4,
    );
    assert.equal(anbindungAus({ host: 'db', port: '5432', datenbank: 'dms', benutzer: 'dms', passwort: '' }, A).passwort, A.passwort);
    assert.equal(anbindungAus({ host: 'db', port: 5432, datenbank: 'dms', benutzer: 'dms', passwort: 'neu' }, A).passwort, 'neu');
  });

  it('verständliche Meldungen', () => {
    assert.equal(deute({ code: 'ENOTFOUND' }, A).art, 'nicht_erreichbar');
    assert.equal(deute({ code: 'ECONNREFUSED' }, A).art, 'nicht_erreichbar');
    assert.match(deute({ code: '28P01' }, A).text, /Passwort für den Benutzer „dms“ ist falsch/);
    assert.equal(deute({ code: '3D000' }, A).art, 'datenbank_fehlt');
  });

  it('Datei nur für den Besitzer lesbar, mit Mandant', { skip: NUR_LINUX }, async () => {
    const o = await ordner();
    await schreibeAnbindung(o, { ...A, mandant: '00000000-0000-4000-8000-000000000001' });
    assert.equal((await stat(join(o, 'datenbank.json'))).mode & 0o777, 0o600);
    assert.deepEqual(await liesAnbindung(o), { ...A, mandant: '00000000-0000-4000-8000-000000000001' });
    assert.equal(await liesAnbindung(join(o, 'fehlt')), null);
  });

  it('Werkbank: erst testen, leere Datenbank nur mit Bestätigung, Hinweis auf ABLAGO_DATABASE_URL', async () => {
    const o = await ordner();
    let antwort: Pruefung = { ok: false, art: 'anmeldung', text: 'Passwort falsch', technisch: '28P01' };
    const v = new AnbindungVerwaltung(
      o,
      { ...A, mandant: 'm' },
      { ...A, host: 'anders' },
      () => {},
      async () => antwort,
    );
    assert.equal((await v.stand()).umgebung, 'abweichend');
    assert.equal((await v.stand()).anbindung.passwortGesetzt, true);
    assert.ok(!('passwort' in (await v.stand()).anbindung));
    await assert.rejects(v.speichere({ host: 'db2', port: 5432, datenbank: 'dms', benutzer: 'dms' }, 'admin'), /Passwort falsch/);
    antwort = { ok: true, postgres: '17', eingerichtet: false, benutzer: 0 };
    await assert.rejects(
      v.speichere({ host: 'db2', port: 5432, datenbank: 'dms', benutzer: 'dms' }, 'admin'),
      (e: unknown) => e instanceof Fachfehler && e.status === 409,
    );
    antwort = { ok: true, postgres: '17', eingerichtet: true, benutzer: 3 };
    const s = await v.speichere({ host: 'db2', port: 5432, datenbank: 'dms', benutzer: 'dms' }, 'admin');
    assert.equal(s.neustartNoetig, true);
    const datei = await liesAnbindung(o);
    assert.equal(datei?.host, 'db2');
    assert.equal(datei?.passwort, A.passwort, 'Passwort bleibt');
    assert.equal(datei?.mandant, 'm', 'Mandant bleibt');
  });
});

describe('Einrichtungscode (#119)', () => {
  it('Format ohne verwechselbare Zeichen', () => {
    for (let i = 0; i < 50; i++) assert.match(newSetupCode(), /^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);
  });

  it('Datei, Prüfung ohne Groß-/Kleinschreibung und Bindestriche, Sperre, Entfernen', async () => {
    const o = await ordner();
    let jetzt = 0;
    const c = new Einrichtungscode(o, () => jetzt);
    const code = await c.bereitstellen();
    assert.equal((await readFile(join(o, 'EINRICHTUNGSCODE'), 'utf8')).trim(), code);
    assert.equal(await new Einrichtungscode(o).bereitstellen(), code, 'bleibt über Neustarts gleich');
    c.pruefe(code.toLowerCase().replace(/-/g, ' '));
    assert.throws(() => c.pruefe(undefined), /Bitte den Einrichtungscode eingeben/);
    // Zehn falsche Codes sperren; ein leeres Feld ist kein Versuch (#2561).
    for (let i = 0; i < 10; i++) assert.throws(() => c.pruefe('AAAA-AAAA-AAAA'), /stimmt nicht/);
    assert.throws(() => c.pruefe(code), /Zu viele/);
    jetzt += 11 * 60_000;
    c.pruefe(code);
    await c.entfernen();
    assert.ok(!existsSync(join(o, 'EINRICHTUNGSCODE')));
    assert.throws(() => c.pruefe(code), /bereits abgeschlossen/);
  });

  it('abgeschaltet (ABLAGO_EINRICHTUNGSCODE=aus, #176): keine Datei, jede Eingabe gilt – nur aus dem Heimnetz (#1359)', async () => {
    const o = await ordner();
    const c = new Einrichtungscode(o, Date.now, 'aus');
    assert.equal(await c.bereitstellen(), '');
    assert.ok(!existsSync(join(o, 'EINRICHTUNGSCODE')));
    assert.equal(c.noetigFuer(true), false);
    assert.equal(c.noetigFuer(false), false);
    assert.equal(c.aktiv, false);
    const heim = { heimnetz: true },
      aussen = { heimnetz: false };
    c.pruefe(heim);
    c.pruefe({ code: 'egal', heimnetz: true });
    assert.equal(c.stimmt(heim), true);
    // Von außen (oder ohne Angabe zur Herkunft): 403 mit Hinweis, auch mit irgendeinem Code.
    for (const x of [aussen, { code: 'AAAA-AAAA-AAAA', heimnetz: false }, undefined, 'AAAA-AAAA-AAAA']) {
      assert.throws(
        () => c.pruefe(x),
        (e: unknown) => e instanceof Fachfehler && e.status === 403 && /nur aus dem Heimnetz/.test(e.message),
      );
      assert.equal(c.stimmt(x), false);
    }
    const konten = new Konten(speicherKontoRepo(), null, 'http://dms');
    let name: string | null = 'Mandant';
    const einst = speicherEinstellungen();
    const e = new Einrichtung({
      konten,
      code: c,
      einstellungen: einst,
      mandant: {
        name: async () => name,
        umbenennen: async (n) => {
          name = n;
        },
      },
      schriftzug: async () => {},
    });
    assert.equal(e.codeNoetig(true), false);
    assert.equal(e.codeNoetig(false), false);
    await assert.rejects(
      e.einrichten({ mandant: 'Familie Ohne Code', name: 'Admin', email: 'admin@example.org', passwort: 'ein-langes-passwort' }, aussen, {
        ip: '203.0.113.7',
        geraet: '',
      }),
      /nur aus dem Heimnetz/,
    );
    const r = await e.einrichten(
      { mandant: 'Familie Ohne Code', name: 'Admin', email: 'admin@example.org', passwort: 'ein-langes-passwort' },
      heim,
      { ip: '1', geraet: '' },
    );
    assert.deepEqual(r.benutzer.verwaltung, ['*']);
    assert.deepEqual(await einst.lies('ki_typen'), { ausgenommen: [] }, 'Dienste im Netz (#1635): neue Installation – alle Bereiche');
    assert.deepEqual(
      await einst.lies('zuordnen_typen'),
      { ausgenommen: [] },
      'Post automatisch zuordnen (#1639): wie in „Was Ablago darf“',
    );
    await assert.rejects(
      e.einrichten({ mandant: 'X', name: 'B', email: 'b@example.org', passwort: 'ein-langes-passwort' }, heim, { ip: '1', geraet: '' }),
      /bereits abgeschlossen/,
    );
  });
});

// Fastify fehlt in manchen lokalen Umgebungen; in der CI läuft der Test immer.
const mitFastify = await import('fastify').then(
  () => true,
  () => false,
);

describe('Einrichtungscode weitergeben (#1593)', () => {
  it('eigener Wert: mindestens 12 Buchstaben und Ziffern, 6 verschiedene; sonst mit Grund abgelehnt', () => {
    assert.equal(eigenerCode(undefined), null);
    assert.equal(eigenerCode('  '), null);
    assert.equal(eigenerCode('aus'), null, 'die Schalter sind kein Code');
    assert.equal(eigenerCode(' Immer '), null);
    assert.deepEqual(eigenerCode('Haus-am-See-2026'), { code: 'Haus-am-See-2026' });
    for (const [wert, grund] of [
      ['kurz-123', /mindestens 12/],
      ['AAAAAAAAAAAAAAAA', /verschiedene/],
      ['1234-1234-1234', /verschiedene/],
      ['x'.repeat(30) + 'abcdefghijklmnopqrstuvwxyz0123456789', /höchstens 64/],
    ] as const) {
      const e = eigenerCode(wert);
      assert.ok(e && 'fehler' in e && grund.test(e.fehler), wert);
    }
  });

  it('eigener Code gilt statt des zufälligen, ersetzt die Datei und steht nicht im Protokoll', async () => {
    const o = await ordner();
    await new Einrichtungscode(o).bereitstellen();
    const ausgaben: string[] = [];
    const log = console.log;
    console.log = (...x: unknown[]) => void ausgaben.push(x.join(' '));
    let c: Einrichtungscode;
    try {
      c = new Einrichtungscode(o, Date.now, 'heimnetz', 'Haus-am-See-2026');
      assert.equal(await c.bereitstellen(), 'Haus-am-See-2026');
    } finally {
      console.log = log;
    }
    assert.ok(!ausgaben.join('\n').includes('Haus-am-See'), 'nicht im Protokoll');
    assert.ok(!ausgaben.join('\n').includes('#einrichtungscode='), 'kein Link mit dem eigenen Code');
    assert.equal((await readFile(join(o, 'EINRICHTUNGSCODE'), 'utf8')).trim(), 'Haus-am-See-2026');
    c.pruefe({ code: 'haus am see 2026', heimnetz: false });
    assert.throws(() => c.pruefe({ code: 'Haus-am-See-2025', heimnetz: false }), /stimmt nicht/);
    // Ein weiterer Prozess übernimmt ihn aus der Datei (#745).
    const zweiter = new Einrichtungscode(o, Date.now, 'heimnetz');
    await zweiter.uebernimm();
    zweiter.pruefe({ code: 'HAUSAMSEE2026', heimnetz: false });
  });

  it('Zeitfenster nach dem Start: ohne Code, auch von außen; danach wieder mit; jeder Start öffnet es neu', async () => {
    const o = await ordner();
    let jetzt = 1_000_000;
    const c = new Einrichtungscode(o, () => jetzt, 'heimnetz', null, 5);
    await c.bereitstellen();
    const aussen = { heimnetz: false };
    assert.equal(c.noetigFuer(false), false);
    assert.equal(c.stimmt(aussen), true);
    c.pruefe(aussen);
    await c.pruefeGeteilt(aussen);
    jetzt += 5 * 60_000;
    assert.equal(c.noetigFuer(false), true, 'nach 5 Minuten wieder mit Code');
    assert.throws(() => c.pruefe(aussen), /eingeben/);
    assert.equal(c.stimmt(aussen), false);
    const neu = new Einrichtungscode(o, () => jetzt, 'heimnetz', null, 5);
    await neu.uebernimm();
    neu.pruefe(aussen);
    await neu.entfernen();
    assert.throws(() => neu.pruefe(aussen), /bereits abgeschlossen/, 'nur bis zur Einrichtung');
  });

  it('Einrichtungs-Sitzung (#2265): wer im Fenster anfängt, richtet zu Ende ein – höchstens zwei Stunden, nur dieser Browser', async () => {
    const o = await ordner();
    let jetzt = 1_000_000;
    const c = new Einrichtungscode(o, () => jetzt, 'heimnetz', null, 5);
    await c.bereitstellen();
    assert.equal(c.sitzungAusstellen(true), null, 'im Heimnetz geht es ohnehin ohne Code');
    const ausweis = c.sitzungAusstellen(false);
    assert.ok(ausweis?.startsWith('pass.'));
    jetzt += 30 * 60_000;
    assert.equal(c.sitzungAusstellen(false), null, 'nach dem Fenster gibt es keinen neuen Ausweis');
    const mit = { code: ausweis!, heimnetz: false };
    c.pruefe(mit);
    await c.pruefeGeteilt(mit);
    assert.equal(c.stimmt(mit), true);
    // Anderer Browser ohne Ausweis: Code nötig, und die Oberfläche erfährt, dass sie das Feld zeigen soll.
    assert.throws(
      () => c.pruefe({ heimnetz: false }),
      (e: unknown) =>
        e instanceof Fachfehler && e.status === 403 && (e.details as { einrichtungscode?: boolean }).einrichtungscode === true,
    );
    // Ein zweiter Prozess kennt den Code aus der Datei und erkennt den Ausweis.
    const zweiter = new Einrichtungscode(o, () => jetzt, 'heimnetz', null, 5);
    await zweiter.uebernimm();
    zweiter.pruefe(mit);
    // Gefälscht oder verändert: zählt nicht, aber auch nicht als Fehlversuch.
    const [, bis, zeichen] = ausweis!.split('.');
    for (let i = 0; i < 12; i++)
      assert.throws(() => c.pruefe({ code: `pass.${Number(bis) + 1000}.${zeichen}`, heimnetz: false }), /eingeben/);
    c.pruefe(mit);
    // Nach zwei Stunden ist er abgelaufen.
    jetzt += 91 * 60_000;
    assert.throws(() => c.pruefe(mit), /eingeben/);
    assert.equal(c.stimmt(mit), false);
    // Nach der Einrichtung ist jeder Ausweis wertlos.
    jetzt -= 91 * 60_000;
    await c.entfernen();
    assert.throws(() => c.pruefe(mit), /bereits abgeschlossen/);
  });

  it('ABLAGO_EINRICHTUNGSFENSTER: Vorgabe 5 Minuten, bei „immer“ keins, 0 schaltet ab, höchstens 60', () => {
    assert.equal(fensterAus(undefined, 'heimnetz'), 5);
    assert.equal(fensterAus('', 'aus'), 5);
    assert.equal(fensterAus(undefined, 'immer'), 0);
    assert.equal(fensterAus('0', 'heimnetz'), 0);
    assert.equal(fensterAus('15', 'immer'), 15);
    assert.equal(fensterAus('999', 'heimnetz'), 60);
    assert.equal(fensterAus('viel', 'heimnetz'), 5);
  });

  it('Code vorab als Datei (etwa vom Hoster): gilt und steht nicht neu im Protokoll', async () => {
    const o = await ordner();
    const { writeFile } = await import('node:fs/promises');
    await writeFile(join(o, 'EINRICHTUNGSCODE'), 'Hoster-Kunde-4711-xyz\n');
    const c = new Einrichtungscode(o, Date.now, 'heimnetz');
    assert.equal(await c.bereitstellen(), 'Hoster-Kunde-4711-xyz');
    c.pruefe({ code: 'HOSTERKUNDE4711XYZ', heimnetz: false });
  });

  it('zufälliger Code: das Protokoll nennt ihn und den Link zum Weitergeben', async () => {
    const ausgaben: string[] = [];
    const log = console.log;
    console.log = (...x: unknown[]) => void ausgaben.push(x.join(' '));
    let code: string;
    try {
      code = await new Einrichtungscode(await ordner(), Date.now, 'heimnetz').bereitstellen();
    } finally {
      console.log = log;
    }
    assert.ok(ausgaben.join('\n').includes(`/#einrichtungscode=${code}`));
  });
});

describe('Einrichtungsmodus ohne Datenbank (#119)', () => {
  it('nur mit Code; prüft, legt an, übernimmt und gibt den Port frei', { skip: !mitFastify && 'fastify nicht installiert' }, async () => {
    const { einrichtungsmodus } = await import('../src/einrichtung/einrichtungsmodus');
    const o = await ordner();
    const code = new Einrichtungscode(o);
    const port = 4300 + Math.floor(Math.random() * 500);
    let vorhanden = false;
    const fertig = einrichtungsmodus({
      geheim: o,
      code,
      vorbelegt: null,
      quelle: null,
      fehler: null,
      port,
      host: '127.0.0.1',
      pruefe: async (a) =>
        vorhanden
          ? { ok: true, postgres: '17', eingerichtet: false, benutzer: 0 }
          : { ok: false, ...deute({ code: '3D000' }, a), anlegenMoeglich: true },
      anlegen: async () => {
        vorhanden = true;
      },
    });
    const url = `http://127.0.0.1:${port}`;
    for (let i = 0; i < 50 && !existsSync(join(o, 'EINRICHTUNGSCODE')); i++) await new Promise((r) => setTimeout(r, 20));
    await new Promise((r) => setTimeout(r, 100));
    const c = (await readFile(join(o, 'EINRICHTUNGSCODE'), 'utf8')).trim();
    const post = (pfad: string, body: unknown, mitCode = c) =>
      fetch(url + pfad, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-dms': '1', 'x-einrichtungscode': mitCode },
        body: JSON.stringify(body),
      });
    const st = (await (await fetch(`${url}/api/konto/status`)).json()) as { einrichtung: { phase: string } };
    assert.equal(st.einrichtung.phase, 'datenbank');
    assert.equal((await fetch(`${url}/api/mappen`)).status, 503);
    const eingabe = { anbindung: { host: 'db', port: 5432, datenbank: 'dms', benutzer: 'dms', passwort: 'x' } };
    assert.equal((await post('/api/einrichtung/datenbank/pruefen', eingabe, 'FALSCH')).status, 403);
    const p = (await (await post('/api/einrichtung/datenbank/pruefen', eingabe)).json()) as {
      ok: boolean;
      art: string;
      anlegenMoeglich: boolean;
    };
    assert.equal(p.art, 'datenbank_fehlt');
    assert.equal(p.anlegenMoeglich, true);
    assert.equal(((await (await post('/api/einrichtung/datenbank/anlegen', eingabe)).json()) as { ok: boolean }).ok, true);
    assert.equal((await post('/api/einrichtung/datenbank/uebernehmen', eingabe)).status, 200);
    const a = await fertig;
    assert.equal(a.host, 'db');
    assert.equal((await liesAnbindung(o))?.passwort, 'x');
    await assert.rejects(fetch(`${url}/api/konto/status`), 'Port ist wieder frei');
  });
});

describe('Einrichtungscode nur von außerhalb des Heimnetzes (#1965)', () => {
  it('ABLAGO_EINRICHTUNGSCODE: leer oder unbekannt ist die Vorgabe, „aus“ und „immer“ wörtlich', () => {
    assert.equal(codeArtAus(undefined), 'heimnetz');
    assert.equal(codeArtAus(''), 'heimnetz');
    assert.equal(codeArtAus('123456'), 'heimnetz');
    assert.equal(codeArtAus('aus'), 'aus');
    assert.equal(codeArtAus(' Immer '), 'immer');
  });

  it('aus dem Heimnetz ohne Code, von außen nur mit Code; Fehlversuche nur von außen', async () => {
    const o = await ordner();
    let jetzt = 0;
    const c = new Einrichtungscode(o, () => jetzt, 'heimnetz');
    const code = await c.bereitstellen();
    assert.equal((await readFile(join(o, 'EINRICHTUNGSCODE'), 'utf8')).trim(), code, 'für die Einrichtung von unterwegs');
    assert.equal(c.noetigFuer(true), false);
    assert.equal(c.noetigFuer(false), true);
    const heim = { heimnetz: true };
    c.pruefe(heim);
    c.pruefe({ code: 'AAAA-AAAA-AAAA', heimnetz: true });
    assert.equal(c.stimmt(heim), true);
    for (const x of [{ heimnetz: false }, undefined, '']) {
      assert.throws(
        () => c.pruefe(x),
        (e: unknown) => e instanceof Fachfehler && e.status === 403 && /eingeben/.test(e.message),
      );
      assert.equal(c.stimmt(x), false);
    }
    c.pruefe({ code, heimnetz: false });
    assert.equal(c.stimmt({ code, heimnetz: false }), true);
    for (let i = 0; i < 10; i++) assert.throws(() => c.pruefe({ code: 'AAAA-AAAA-AAAA', heimnetz: false }), /stimmt nicht/);
    assert.throws(() => c.pruefe({ code, heimnetz: false }), /Zu viele/);
    c.pruefe(heim);
    jetzt += 11 * 60_000;
    c.pruefe({ code, heimnetz: false });
    await c.entfernen();
    assert.throws(() => c.pruefe(heim), /bereits abgeschlossen/, 'auch im Heimnetz nur bis zur Einrichtung');
  });

  it('„Dein Konto“ aus dem Heimnetz ohne Code; Status meldet den Code nur für außen', async () => {
    const o = await ordner();
    const code = new Einrichtungscode(o, Date.now, 'heimnetz');
    const c = await code.bereitstellen();
    let name: string | null = 'Mandant';
    const e = new Einrichtung({
      konten: new Konten(speicherKontoRepo(), null, 'http://dms'),
      code,
      einstellungen: speicherEinstellungen(),
      mandant: {
        name: async () => name,
        umbenennen: async (n) => {
          name = n;
        },
      },
      schriftzug: async () => {},
    });
    assert.equal(e.codeNoetig(true), false);
    assert.equal(e.codeNoetig(false), true);
    const daten = { mandant: 'Familie Heim', name: 'Admin', email: 'admin@example.org', passwort: 'ein-langes-passwort' };
    await assert.rejects(e.einrichten(daten, { heimnetz: false }, { ip: '203.0.113.7', geraet: '' }), /eingeben/);
    await assert.rejects(
      e.einrichten(daten, { code: 'AAAA-AAAA-AAAA', heimnetz: false }, { ip: '203.0.113.7', geraet: '' }),
      /stimmt nicht/,
    );
    const r = await e.einrichten(daten, { heimnetz: true }, { ip: '192.168.1.20', geraet: '' });
    assert.deepEqual(r.benutzer.verwaltung, ['*']);
    assert.ok(!existsSync(code.datei), 'Code nach der Einrichtung gelöscht');
    assert.equal(e.codeNoetig(false), false);
    await assert.rejects(e.einrichten(daten, { code: c, heimnetz: false }, { ip: '1', geraet: '' }), /bereits abgeschlossen/);
  });

  it(
    'Einrichtungsmodus: direkt aus dem Heimnetz ohne Code, über einen nicht vertrauten Proxy nur mit Code',
    { skip: !mitFastify && 'fastify nicht installiert' },
    async () => {
      const { einrichtungsmodus } = await import('../src/einrichtung/einrichtungsmodus');
      const o = await ordner();
      const port = 4800 + Math.floor(Math.random() * 500);
      const fertig = einrichtungsmodus({
        geheim: o,
        code: new Einrichtungscode(o, Date.now, 'heimnetz'),
        vorbelegt: null,
        quelle: null,
        fehler: null,
        port,
        host: '127.0.0.1',
        pruefe: async () => ({ ok: true, postgres: '17', eingerichtet: false, benutzer: 0 }),
        anlegen: async () => {},
      });
      const url = `http://127.0.0.1:${port}`;
      for (let i = 0; i < 50 && !existsSync(join(o, 'EINRICHTUNGSCODE')); i++) await new Promise((r) => setTimeout(r, 20));
      await new Promise((r) => setTimeout(r, 100));
      const c = (await readFile(join(o, 'EINRICHTUNGSCODE'), 'utf8')).trim();
      // Über einen Reverse-Proxy ohne ABLAGO_TRUST_PROXY gilt die Anfrage nicht als Heimnetz (wie beim Notfallzugang).
      const aussen = { 'x-forwarded-for': '203.0.113.7' };
      const status = async (koepfe: Record<string, string> = {}) =>
        ((await (await fetch(`${url}/api/konto/status`, { headers: koepfe })).json()) as { einrichtung: { code: boolean } }).einrichtung
          .code;
      assert.equal(await status(), false);
      assert.equal(await status(aussen), true);
      const post = (pfad: string, koepfe: Record<string, string>) =>
        fetch(url + pfad, { method: 'POST', headers: { 'content-type': 'application/json', 'x-dms': '1', ...koepfe }, body: '{}' });
      assert.equal((await post('/api/einrichtung/code', aussen)).status, 403);
      assert.equal((await post('/api/einrichtung/code', { ...aussen, 'x-einrichtungscode': 'AAAA-AAAA-AAAA' })).status, 403);
      assert.equal((await post('/api/einrichtung/code', { ...aussen, 'x-einrichtungscode': c })).status, 200);
      assert.equal((await post('/api/einrichtung/code', {})).status, 200);
      const eingabe = { anbindung: { host: 'db', port: 5432, datenbank: 'dms', benutzer: 'dms', passwort: 'x' } };
      const r = await fetch(`${url}/api/einrichtung/datenbank/uebernehmen`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-dms': '1' },
        body: JSON.stringify(eingabe),
      });
      assert.equal(r.status, 200);
      assert.equal((await fertig).host, 'db');
    },
  );
});

describe('Mandant und „Dein Konto“ mit Code (#119, #821)', () => {
  it('legt beides an, setzt Schriftzug, löscht den Code, merkt die weiteren Schritte', async () => {
    const o = await ordner();
    const code = new Einrichtungscode(o);
    const c = await code.bereitstellen();
    const konten = new Konten(speicherKontoRepo(), null, 'http://dms');
    let name: string | null = 'Mandant';
    let schriftzug = '';
    const e = new Einrichtung({
      konten,
      code,
      einstellungen: speicherEinstellungen(),
      mandant: {
        name: async () => name,
        umbenennen: async (n) => {
          name = n;
        },
      },
      schriftzug: async (t) => {
        schriftzug = t;
      },
    });
    assert.equal(e.codeNoetig(true), true, 'ABLAGO_EINRICHTUNGSCODE=immer: auch im Heimnetz');
    const daten = { mandant: '  Familie   Muster ', name: 'Admin', email: 'admin@example.org', passwort: 'ein-langes-passwort' };
    await assert.rejects(e.einrichten(daten, 'FALSCH', { ip: '1', geraet: '' }), /stimmt nicht/);
    await assert.rejects(e.einrichten({ ...daten, mandant: '' }, c, { ip: '1', geraet: '' }), /Namen angeben/);
    const r = await e.einrichten(daten, c, { ip: '1', geraet: '' });
    assert.deepEqual(r.benutzer.verwaltung, ['*']);
    assert.equal(name, 'Familie Muster');
    assert.equal(schriftzug, 'Familie Muster');
    assert.equal(e.codeNoetig(false), false);
    assert.ok(!existsSync(code.datei));
    assert.deepEqual(await e.stand(), { offen: true, erledigt: [], uebersprungen: [], mandant: 'Familie Muster' });
    await e.merke('schluessel', false, 'admin');
    // #821: Einen Schritt „erster Benutzer“ gibt es nicht mehr – nur „Dein Konto“, das „Jetzt einrichten“ anlegt.
    await assert.rejects(e.merke('benutzer', false, 'admin'), /Unbekannter Schritt/);
    // Pakete dazuholen (#460): ein eigener Schritt, überspringbar.
    await e.merke('pakete', true, 'admin');
    await e.merke('optional', true, 'admin');
    const s = await e.merke('fertig', false, 'admin');
    assert.equal(s.offen, false);
    assert.deepEqual(s.uebersprungen, ['pakete', 'optional']);
    await assert.rejects(e.einrichten(daten, c, { ip: '1', geraet: '' }), /bereits abgeschlossen/);
  });
});

describe('Nach der Einrichtung: erste Sicherung (#1509)', () => {
  it('erst mit „Einrichtung abschließen“ (also mit Notfallblatt), nur einmal; Assistent nicht fertig → keine automatische Sicherung', async () => {
    const aufrufe: string[] = [];
    let blatt = false;
    const einstellungen = speicherEinstellungen();
    const e = new Einrichtung({
      konten: new Konten(speicherKontoRepo(), null, 'http://dms'),
      code: null,
      einstellungen,
      mandant: { name: async () => 'Familie Muster', umbenennen: async () => {} },
      notfallblattAktuell: async () => blatt,
      nachAbschluss: async (von) => {
        aufrufe.push(von);
      },
    });
    await einstellungen.schreibe('einrichtung', { offen: true, erledigt: [], uebersprungen: [] });
    await e.merke('schluessel', false, 'lena@example.org');
    await e.merke('optional', true, 'lena@example.org');
    await assert.rejects(e.merke('fertig', false, 'lena@example.org'), /Notfallblatt herunterladen/);
    assert.deepEqual(aufrufe, [], 'ohne Abschluss keine Sicherung');
    blatt = true;
    await e.merke('fertig', false, 'lena@example.org');
    await e.merke('fertig', false, 'lena@example.org');
    assert.deepEqual(aufrufe, ['lena@example.org'], 'genau einmal, beim Abschluss');
  });
});

describe('Anbindung und Mandant gegen PostgreSQL (#119)', { skip: !process.env.TEST_DATABASE_URL && 'ohne TEST_DATABASE_URL' }, () => {
  it('fehlende Datenbank erkennen, anlegen, migrieren; Mandant bestimmen und merken', async () => {
    const { pruefeAnbindung, legeDatenbankAn } = await import('../src/datenbank/anbindung');
    const { verbinde, migriere } = await import('../src/datenbank/db');
    const { bestimmeMandant, STANDARD_MANDANT } = await import('../src/datenbank/mandant');
    const basis = ausUrl(process.env.TEST_DATABASE_URL)!;
    const a: Anbindung = { ...basis, datenbank: `dms_einr_${Date.now().toString(36)}` };
    const fehlt = await pruefeAnbindung(a);
    assert.equal(fehlt.ok, false);
    assert.equal(!fehlt.ok && fehlt.art, 'datenbank_fehlt');
    assert.equal(!fehlt.ok && fehlt.anlegenMoeglich, true);
    await legeDatenbankAn(a);
    try {
      const leer = await pruefeAnbindung(a);
      assert.deepEqual(leer.ok && [leer.eingerichtet, leer.benutzer], [false, 0]);
      const sql = verbinde(alsUrl(a));
      try {
        await migriere(sql, fileURLToPath(new URL('../migrations', import.meta.url)), () => {});
        const gemerkt: Anbindung[] = [];
        const [{ n: designsVorher }] = await sql`SELECT count(*)::int AS n FROM designs WHERE haushalt_id = ${STANDARD_MANDANT}`;
        const neu = await bestimmeMandant(sql, { ...a }, async (x) => {
          gemerkt.push(x);
        });
        // #814: Eine neue Installation bekommt eine zufällige Ablage-Id, nicht die feste aus der ersten Migration.
        assert.equal(neu.quelle, 'neu');
        assert.notEqual(neu.id, STANDARD_MANDANT);
        assert.match(neu.id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
        assert.equal(gemerkt[0].mandant, neu.id);
        // Was die Migrationen für den Standard-Mandanten angelegt haben, gehört jetzt der neuen Ablage.
        assert.ok(designsVorher > 0);
        assert.equal((await sql`SELECT count(*)::int AS n FROM designs WHERE haushalt_id = ${neu.id}`)[0].n, designsVorher);
        assert.equal((await sql`SELECT count(*)::int AS n FROM haushalte WHERE id = ${STANDARD_MANDANT}`)[0].n, 0);
        // Mit der Id in der Anbindung bleibt sie beim nächsten Start dieselbe.
        const nochmal = await bestimmeMandant(sql, { ...a, mandant: neu.id }, async () => {
          throw new Error('nichts zu merken');
        });
        assert.deepEqual([nochmal.id, nochmal.quelle], [neu.id, 'datei']);
        // Bisherige Installation ohne Id in der Anbindung: der Mandant mit Benutzern
        const id = '11111111-1111-4111-8111-111111111111';
        await sql`INSERT INTO haushalte (id, name) VALUES (${id}, 'Mandant')`;
        await sql`INSERT INTO benutzer (id, haushalt_id, email, name, rolle) VALUES (gen_random_uuid(), ${id}, 'x@example.org', 'X', 'admin')`;
        const bestand = await bestimmeMandant(sql, { ...a }, async () => {});
        assert.deepEqual([bestand.id, bestand.quelle], [id, 'bestand']);
        // Datei ist führend
        const datei = await bestimmeMandant(sql, { ...a, mandant: STANDARD_MANDANT }, async () => {
          throw new Error('nichts zu merken');
        });
        assert.deepEqual([datei.id, datei.quelle], [STANDARD_MANDANT, 'datei']);
        // #2203: Dienst- und Systemkonten zählen nicht als Benutzer.
        await sql`INSERT INTO benutzer (id, haushalt_id, email, name, rolle, art, paket_id)
          VALUES (gen_random_uuid(), ${id}, 'paket@dienst.invalid', 'Paket', 'mitglied', 'dienst', 'kontakte')`;
        await sql`INSERT INTO benutzer (id, haushalt_id, email, name, rolle, art, systemkonto)
          VALUES (gen_random_uuid(), ${id}, 'automatisierung@system.invalid', 'Automatisierung', 'mitglied', 'system', 'automatisierung')`;
        const ok = await pruefeAnbindung(a);
        assert.deepEqual(ok.ok && [ok.eingerichtet, ok.benutzer], [true, 1]);
      } finally {
        await sql.end();
      }
    } finally {
      const admin = verbinde(alsUrl(basis));
      await admin.unsafe(`DROP DATABASE IF EXISTS "${a.datenbank}" WITH (FORCE)`);
      await admin.end();
    }
  });
});
