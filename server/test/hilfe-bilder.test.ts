/**
 * Handbuch mit Bildern (#2115): Archiv sicher entpacken, nur passende Version ausliefern, herunterladen mit Prüfsumme,
 * hochladen, entfernen, Vorrang vor der eingebauten Hilfe.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { after, before, describe, it } from 'node:test';
import type { FastifyInstance } from 'fastify';
import { entpackeTarGz, sichererPfad, TarFehler } from '../src/oberflaeche/tar';
import { HilfeMitBildern, hilfeBilderAdresse } from '../src/oberflaeche/hilfe-bilder';
import { richteOberflaecheEin } from '../src/oberflaeche/auslieferer';
import { oberflaecheSenden } from '../src/oberflaeche/oberflaeche';
import { NUR_LINUX } from './plattform';

const echtesFastify = await import('fastify').then(
  (m) => typeof m.default === 'function',
  () => false,
);
const ohneFastify = echtesFastify ? false : 'Fastify nicht installiert';

/* ---------- ein kleines tar zum Testen (ustar) ---------- */

interface Eintrag {
  name: string;
  art?: '0' | '1' | '2' | '5';
  daten?: string;
  link?: string;
  /** Größe im Kopf, auch für Ordner und Links (sonst 0 bzw. die Länge der Daten). */
  groesse?: number;
}

function kopf(e: Eintrag, groesse: number): Buffer {
  const k = Buffer.alloc(512);
  const schreibe = (text: string, von: number, laenge: number) => k.write(text.slice(0, laenge), von, 'utf8');
  schreibe(e.name, 0, 100);
  schreibe('0000644\0', 100, 8);
  schreibe('0000000\0', 108, 8);
  schreibe('0000000\0', 116, 8);
  schreibe(groesse.toString(8).padStart(11, '0') + '\0', 124, 12);
  schreibe('00000000000\0', 136, 12);
  schreibe('        ', 148, 8);
  schreibe(e.art ?? '0', 156, 1);
  if (e.link) schreibe(e.link, 157, 100);
  schreibe('ustar\0', 257, 6);
  schreibe('00', 263, 2);
  let summe = 0;
  for (const b of k) summe += b;
  schreibe(summe.toString(8).padStart(6, '0') + '\0 ', 148, 8);
  return k;
}

function tarGz(eintraege: Eintrag[]): Buffer {
  const teile: Buffer[] = [];
  for (const e of eintraege) {
    const daten = Buffer.from(e.daten ?? '');
    const g = e.groesse ?? (e.art && e.art !== '0' ? 0 : daten.length);
    teile.push(kopf(e, g));
    if (g) teile.push(daten, Buffer.alloc((512 - (g % 512)) % 512));
  }
  teile.push(Buffer.alloc(1024));
  return gzipSync(Buffer.concat(teile));
}

const GRENZEN = { eintraege: 100, datei: 1024 * 1024, zusammen: 4 * 1024 * 1024 };

const handbuch = (version: string, extra: Eintrag[] = []) =>
  tarGz([
    { name: './', art: '5' },
    { name: './ablago-hilfe.json', daten: JSON.stringify({ version, bilder: true }) },
    { name: './benutzer/', art: '5' },
    { name: './benutzer/index.html', daten: 'BENUTZER MIT BILDERN' },
    { name: './benutzer/bilder/ablage.png', daten: 'PNG' },
    { name: './admin/bilder/ablage.png', art: '1', link: './benutzer/bilder/ablage.png' },
    ...extra,
  ]);

let wurzel = '';
before(async () => {
  wurzel = await mkdtemp(join(tmpdir(), 'dms-hilfe-bilder-'));
});
after(async () => {
  if (wurzel) await rm(wurzel, { recursive: true, force: true });
});

async function entpacke(archiv: Buffer, g = GRENZEN) {
  const ziel = await mkdtemp(join(wurzel, 'ziel-'));
  const datei = join(ziel, '..', `${ziel.split(/[\\/]/).pop()}.tar.gz`);
  await writeFile(datei, archiv);
  return { ziel, ergebnis: await entpackeTarGz(createReadStream(datei), ziel, g) };
}

describe('tar entpacken (#2115)', () => {
  it('Dateien, Ordner und harte Links (gleiche Bilder einmal im Archiv)', { skip: NUR_LINUX }, async () => {
    const { ziel, ergebnis } = await entpacke(handbuch('1.2.3'));
    assert.equal(await readFile(join(ziel, 'benutzer', 'index.html'), 'utf8'), 'BENUTZER MIT BILDERN');
    assert.equal(await readFile(join(ziel, 'admin', 'bilder', 'ablage.png'), 'utf8'), 'PNG');
    const a = await stat(join(ziel, 'benutzer', 'bilder', 'ablage.png'));
    const b = await stat(join(ziel, 'admin', 'bilder', 'ablage.png'));
    assert.equal(a.ino, b.ino, 'harter Link, keine Kopie');
    assert.equal(ergebnis.dateien, 4);
  });

  it('lehnt Pfade außerhalb, symbolische Links und Links auf Unbekanntes ab', async () => {
    for (const name of ['../draussen.txt', '/etc/passwd', 'a/../../b', 'a\\b']) assert.throws(() => sichererPfad(name), TarFehler, name);
    assert.equal(sichererPfad('./a/./b/'), 'a/b');
    assert.equal(sichererPfad('./'), null);
    await assert.rejects(entpacke(tarGz([{ name: '../draussen.txt', daten: 'X' }])), TarFehler);
    await assert.rejects(entpacke(tarGz([{ name: 'link', art: '2', link: '/etc/passwd' }])), /Nicht erlaubte Art/);
    await assert.rejects(entpacke(tarGz([{ name: 'hart', art: '1', link: 'gibt-es-nicht' }])), /unbekannte Datei/);
    await assert.rejects(entpacke(tarGz([{ name: 'hart', art: '1', link: '../../etc/passwd' }])), TarFehler);
    assert.deepEqual(await readdir(wurzel).then((n) => n.filter((x) => x === 'draussen.txt')), []);
  });

  it('Grenzen gelten beim Lesen; kaputte Archive sind ein TarFehler', async () => {
    await assert.rejects(entpacke(handbuch('1.2.3'), { ...GRENZEN, eintraege: 3 }), /Zu viele Einträge/);
    await assert.rejects(entpacke(handbuch('1.2.3'), { ...GRENZEN, datei: 5 }), /Datei zu groß/);
    await assert.rejects(entpacke(handbuch('1.2.3'), { ...GRENZEN, zusammen: 10 }), /zu groß/);
    await assert.rejects(entpacke(Buffer.from('kein gzip')), TarFehler);
    await assert.rejects(entpacke(gzipSync(Buffer.alloc(512, 1))), /Kein gültiges tar/);
  });

  it('Ordner und harte Links mit Größe sind ungültig; doppelte Namen ein TarFehler', async () => {
    // Die Größe würde sonst ungezählt in den Speicher gelesen (Prüfung #2122).
    const riesig = 8 ** 11 - 1;
    await assert.rejects(entpacke(tarGz([{ name: 'ordner/', art: '5', groesse: riesig }])), /Ungültiger Eintrag/);
    await assert.rejects(
      entpacke(
        tarGz([
          { name: 'a', daten: 'A' },
          { name: 'b', art: '1', link: 'a', groesse: riesig },
        ]),
      ),
      /Ungültiger Eintrag/,
    );
    await assert.rejects(
      entpacke(
        tarGz([
          { name: 'a', daten: 'A' },
          { name: 'a', daten: 'B' },
        ]),
      ),
      (x) => x instanceof TarFehler && /doppelt/.test(x.message),
    );
    await assert.rejects(
      entpacke(
        tarGz([
          { name: 'a', daten: 'A' },
          { name: 'a/b', daten: 'B' },
        ]),
      ),
      (x) => x instanceof TarFehler,
    );
  });
});

/* ---------- Herunterladen, Hochladen, Ausliefern ---------- */

/** fetch-Ersatz: Release-Adresse leitet weiter (wie GitHub), dort liegen Archiv und Prüfsumme. */
function release(archiv: Buffer | null, summe?: string): { abruf: typeof fetch; aufrufe: string[] } {
  const aufrufe: string[] = [];
  const abruf = (async (u: URL | string) => {
    const url = String(u);
    aufrufe.push(url);
    if (url.startsWith('https://github.com/'))
      return new Response(null, { status: 302, headers: { location: url.replace('https://github.com/', 'https://objekte.example/') } });
    if (!archiv) return new Response('Not Found', { status: 404 });
    if (url.endsWith('.sha256'))
      return new Response(`${summe ?? createHash('sha256').update(archiv).digest('hex')}  hilfe-mit-bildern.tar.gz\n`);
    return new Response(new Uint8Array(archiv), { headers: { 'content-length': String(archiv.length) } });
  }) as typeof fetch;
  return { abruf, aufrufe };
}

async function warteBisFertig(h: HilfeMitBildern) {
  for (let i = 0; i < 200 && (await h.ansicht()).laeuft; i++) await new Promise((r) => setTimeout(r, 10));
}

describe('Handbuch mit Bildern (#2115)', () => {
  it('Adresse der Datei am Release der laufenden Version', () => {
    assert.equal(hilfeBilderAdresse('0.355.0'), 'https://github.com/motom001/dms/releases/download/v0.355.0/hilfe-mit-bildern.tar.gz');
  });

  it('herunterladen: Weiterleitung, Prüfsumme, entpacken; danach liefert es die Dateien', { skip: NUR_LINUX }, async () => {
    const ordner = join(wurzel, 'laden');
    const { abruf, aufrufe } = release(handbuch('1.2.3'));
    const h = new HilfeMitBildern({ ordner, version: '1.2.3', abruf });
    assert.equal((await h.ansicht()).version, null);
    assert.equal(h.dateien(), null);
    const a = await h.herunterladen();
    assert.equal(a.version, '1.2.3');
    assert.equal(a.passt, true);
    assert.equal(a.herkunft, 'heruntergeladen');
    assert.ok(
      aufrufe.some((u) => u.startsWith('https://objekte.example/')),
      'folgt der Weiterleitung',
    );
    assert.ok(h.dateien()?.has('benutzer/index.html'));
    // Nichts bleibt liegen außer aktiv/ und stand.json.
    assert.deepEqual((await readdir(ordner)).sort(), ['aktiv', 'stand.json']);
  });

  it('falsche Prüfsumme und fehlende Datei am Release: verständlicher Fehler, nichts geändert', { skip: NUR_LINUX }, async () => {
    const ordner = join(wurzel, 'falsch');
    const h = new HilfeMitBildern({ ordner, version: '1.2.3', abruf: release(handbuch('1.2.3'), '0'.repeat(64)).abruf });
    await assert.rejects(h.herunterladen(), /Prüfsumme/);
    assert.equal((await h.ansicht()).version, null);
    const fehlt = new HilfeMitBildern({ ordner, version: '1.2.3', abruf: release(null).abruf });
    await assert.rejects(fehlt.herunterladen(), (e: Error & { status?: number }) => e.status === 404 && /noch nicht/.test(e.message));
  });

  it('im Hintergrund: läuft, danach fertig; ein Fehler steht im Stand', { skip: NUR_LINUX }, async () => {
    const gut = new HilfeMitBildern({ ordner: join(wurzel, 'hintergrund'), version: '1.2.3', abruf: release(handbuch('1.2.3')).abruf });
    assert.equal((await gut.starteHerunterladen()).laeuft, true);
    await warteBisFertig(gut);
    assert.equal((await gut.ansicht()).passt, true);
    const schlecht = new HilfeMitBildern({ ordner: join(wurzel, 'hintergrund-fehler'), version: '1.2.3', abruf: release(null).abruf });
    await schlecht.starteHerunterladen();
    await warteBisFertig(schlecht);
    for (let i = 0; i < 50 && !(await schlecht.ansicht()).fehler; i++) await new Promise((r) => setTimeout(r, 10));
    assert.match((await schlecht.ansicht()).fehler ?? '', /noch nicht/);
  });

  it('hochladen: nur ein Handbuch der laufenden Version', { skip: NUR_LINUX }, async () => {
    const ordner = join(wurzel, 'hoch');
    const h = new HilfeMitBildern({ ordner, version: '2.0.0' });
    const datei = async (inhalt: Buffer) => {
      const p = join(wurzel, `hoch-${Math.random()}.tar.gz`);
      await writeFile(p, inhalt);
      return p;
    };
    await assert.rejects(h.hochladen(await datei(handbuch('1.9.0'))), /Version 1\.9\.0.*2\.0\.0/);
    await assert.rejects(h.hochladen(await datei(tarGz([{ name: 'irgendwas.txt', daten: 'X' }]))), /kein Handbuch/);
    await assert.rejects(h.hochladen(await datei(Buffer.from('kaputt'))), /kein gültiges Handbuch-Archiv/);
    assert.equal((await h.ansicht()).version, null);
    const a = await h.hochladen(await datei(handbuch('2.0.0')));
    assert.equal(a.herkunft, 'hochgeladen');
    assert.equal(a.passt, true);
    // Entfernen: danach wieder die eingebaute Hilfe.
    assert.equal((await h.entfernen()).version, null);
    assert.equal(h.dateien(), null);
  });

  it('nach einem Update passt die Fassung nicht mehr: nicht ausliefern, Stand sagt es', { skip: NUR_LINUX }, async () => {
    const ordner = join(wurzel, 'update');
    await new HilfeMitBildern({ ordner, version: '1.0.0', abruf: release(handbuch('1.0.0')).abruf }).herunterladen();
    const neu = new HilfeMitBildern({ ordner, version: '1.1.0', abruf: release(null).abruf });
    const a = await neu.ansicht();
    assert.equal(a.version, '1.0.0');
    assert.equal(a.passt, false);
    assert.equal(neu.dateien(), null);
  });

  it('zweiter Lauf gleichzeitig: 409', { skip: NUR_LINUX }, async () => {
    const ordner = join(wurzel, 'sperre');
    await mkdir(join(ordner, '.laeuft'), { recursive: true });
    const h = new HilfeMitBildern({ ordner, version: '1.2.3', abruf: release(handbuch('1.2.3')).abruf });
    await assert.rejects(h.herunterladen(), (e: Error & { status?: number }) => e.status === 409);
    assert.equal((await h.ansicht()).laeuft, true);
  });

  it(
    '/hilfe/ zeigt die Fassung mit Bildern vor der eingebauten – außer „Hilfe online öffnen“',
    { skip: NUR_LINUX || ohneFastify },
    async () => {
      const web = join(wurzel, 'web');
      await mkdir(join(web, 'hilfe', 'benutzer'), { recursive: true });
      await writeFile(join(web, 'index.html'), 'OBERFLAECHE');
      await writeFile(join(web, 'hilfe', 'index.html'), 'START EINGEBAUT');
      await writeFile(join(web, 'hilfe', 'benutzer', 'index.html'), 'BENUTZER EINGEBAUT');
      const h = new HilfeMitBildern({ ordner: join(wurzel, 'ausliefern'), version: '1.2.3', abruf: release(handbuch('1.2.3')).abruf });
      let online = false;
      const { default: fastify } = await import('fastify');
      const app = fastify() as unknown as FastifyInstance;
      richteOberflaecheEin(app, web);
      app.setNotFoundHandler((q, r) =>
        oberflaecheSenden(q.url, r, web, { online, referer: q.headers.referer, mitBildern: (u, x) => h.sende(u, x, 'SANDBOX') }),
      );
      const hole = async (url: string) => {
        const r = await app.inject({ method: 'GET', url });
        return { status: r.statusCode, body: r.body, ort: r.headers.location, csp: r.headers['content-security-policy'] };
      };
      assert.equal((await hole('/hilfe/benutzer/')).body, 'BENUTZER EINGEBAUT', 'ohne Nachladen: eingebaut');
      await h.herunterladen();
      const mit = await hole('/hilfe/benutzer/');
      assert.equal(mit.body, 'BENUTZER MIT BILDERN');
      assert.equal(mit.csp, 'SANDBOX', 'nachgeladene Seiten nur in der Sandbox');
      const bild = await hole('/hilfe/admin/bilder/ablage.png');
      assert.equal(bild.body, 'PNG');
      assert.equal(bild.csp, 'SANDBOX', 'jede Datei daraus, nicht nur HTML');
      const start = await hole('/hilfe/');
      assert.equal(start.body, 'START EINGEBAUT', 'was die Fassung nicht hat, kommt aus der eingebauten');
      assert.equal(start.csp, undefined, 'eingebaute Seiten ohne Sandbox');
      assert.equal((await hole('/hilfe/benutzer')).status, 301, 'Schrägstrich wie bisher');
      online = true;
      assert.equal((await hole('/hilfe/benutzer/?eingebaut')).body, 'BENUTZER MIT BILDERN', 'Link „Eingebautes Handbuch öffnen“');
      await h.entfernen();
      online = false;
      assert.equal((await hole('/hilfe/benutzer/')).body, 'BENUTZER EINGEBAUT');
      await app.close();
    },
  );
});
