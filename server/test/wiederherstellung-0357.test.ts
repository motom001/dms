/**
 * Der feste Satz aus 0.357.0 (#2701): eine Sicherung mit den Beispieldaten, geschrieben von Ablago 0.357.0 selbst – mit
 * Passwortfeld, umgewandelter Fassung und Archivfassung. Sie muss sich mit jeder späteren Version zurückspielen lassen,
 * auf jedem System, auf dem die Tests laufen (auch unter Windows).
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import type postgres from 'postgres';
import { pgEinstellungen } from '../src/einstellungen/einstellungen';
import { entschluesseleMit, Tresor } from '../src/geheimnisse/tresor';
import { pgDatenquelle } from '../src/sicherung/datenbankabzug';
import { Sicherung } from '../src/sicherung/sicherung';
import { Wiederherstellung } from '../src/sicherung/wiederherstellung';
import type { WiederherstellungsQuellen } from '../src/sicherung/wiederherstellung-hilfen';
import { eigeneDatenbank, MIGRATIONEN } from './hilfe-db';

const url = process.env.TEST_DATABASE_URL;
const SATZ = fileURLToPath(new URL('./daten/sicherung-0357', import.meta.url));
const NAME = '2026-12-24_0200-manuell';
/** Die Ablage in der Sicherung und die des neuen Systems. */
const DAMALS = '00000000-0000-4000-8000-000000000357';
const HIER = '00000000-0000-4000-8000-000000000001';
/** Ausgedacht, nur für diesen Satz. */
const schluessel = createHash('sha256').update('Testsicherung aus Ablago 0.357.0').digest();
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');

describe('Sicherung aus 0.357.0 zurückspielen (#2701)', { skip: url ? false : 'TEST_DATABASE_URL nicht gesetzt' }, () => {
  const wurzeln: string[] = [];
  after(async () => {
    for (const w of wurzeln) await rm(w, { recursive: true, force: true });
  });

  /** Ein frisches Ablago mit dem Satz im Sicherungsordner. */
  async function frisch(mehr: Partial<WiederherstellungsQuellen> = {}) {
    const { sql, url: adresse } = await eigeneDatenbank('wh357', { jeTest: true });
    const wurzel = await mkdtemp(join(tmpdir(), 'dms-wh357-'));
    wurzeln.push(wurzel);
    await cp(SATZ, join(wurzel, 'sicherung'), { recursive: true });
    await mkdir(join(wurzel, 'files'));
    const einstellungen = pgEinstellungen(sql, HIER);
    const tresor = new Tresor(einstellungen, join(wurzel, 'geheim', 'dms.schluessel'), () => null);
    await tresor.laden();
    const sicherung = new Sicherung(join(wurzel, 'sicherung'), join(wurzel, 'files'), HIER, {
      tresor,
      einstellungen,
      daten: pgDatenquelle(sql),
      mountinfo: '/gibt-es-nicht',
      umgebung: async () => ({ dms: '9.0.0', node: process.versions.node, system: 'Linux', architektur: 'x64' }),
    });
    const mandanten: string[] = [];
    const w = new Wiederherstellung({
      url: adresse,
      sql,
      migrationen: MIGRATIONEN,
      dateiWurzel: join(wurzel, 'files'),
      sicherung,
      tresor,
      laufzeit: async () => ({
        dms: '9.0.0',
        postgres: '18.0',
        architektur: 'x64',
        haushaltId: HIER,
        migrationen: (await readdir(MIGRATIONEN)).filter((f) => f.endsWith('.sql')).sort(),
      }),
      wartungAktiv: () => false,
      einrichtungNoetig: async () => true,
      neustart: () => {},
      mandantUebernehmen: async (id) => void mandanten.push(id),
      ...mehr,
    });
    sicherung.sperre = () => w.laeuft();
    return { sql, wurzel, tresor, sicherung, w, mandanten };
  }
  const warte = async (w: Wiederherstellung) => {
    for (let i = 0; i < 3000 && w.aktuellerLauf()?.status === 'laeuft'; i++) await new Promise((r) => setTimeout(r, 20));
    return w.aktuellerLauf()!;
  };
  const schemas = async (sql: postgres.Sql, art: string) =>
    (await sql`SELECT nspname FROM pg_namespace WHERE nspname LIKE ${`${art}%`}`).map((r) => String(r.nspname));
  const alleDateien = async (ordner: string) =>
    (await readdir(ordner, { recursive: true, withFileTypes: true })).filter((d) => d.isFile()).map((d) => join(d.parentPath, d.name));
  const eingabe = { name: NAME, schluessel: schluessel.toString('base64url') };

  it('auf einem frischen System: jede Angabe, jede Datei, Passwortfeld, Fassungen, Schlüssel und die Ablage von damals', async () => {
    const x = await frisch();
    const a = await x.w.abgleich(NAME, eingabe.schluessel);
    assert.deepEqual(a.probleme, []);
    assert.equal(a.meta.wozu, 'Testsatz');
    await x.w.starte(eingabe, null);
    const lauf = await warte(x.w);
    assert.equal(lauf.status, 'neustart', JSON.stringify(lauf, null, 1));
    assert.deepEqual(
      lauf.schritte
        .map((s) => s.status)
        .slice(0, -1)
        .filter((s) => s !== 'ok'),
      [],
      JSON.stringify(lauf.schritte),
    );
    assert.match(lauf.schritte[1].info!, /59 Tabellen, 7 Dateien.*Fassung.*Archivfassung/);

    const n = async (t: string) => Number((await x.sql.unsafe(`SELECT count(*)::int AS n FROM ${t}`))[0].n);
    assert.deepEqual([await n('mappen'), await n('dokumente'), await n('benutzer')], [8, 3, 1]);
    const [router] = await x.sql`SELECT werte FROM mappen WHERE haushalt_id = ${DAMALS} AND werte->>'name' = 'Router'`;
    assert.equal(entschluesseleMit(schluessel, String(router.werte.pw)), 'geheim-a');
    assert.equal((await readFile(x.tresor.datei, 'utf8')).trim(), eingabe.schluessel);
    assert.deepEqual(x.mandanten, [DAMALS]);

    const ordner = join(x.wurzel, 'files', DAMALS);
    assert.equal((await alleDateien(ordner)).length, 7);
    for (const { sha256, name } of await x.sql`SELECT sha256, name FROM dokumente`) {
      const inhalt = await readFile(join(ordner, String(sha256).slice(0, 2), String(sha256)));
      assert.equal(sha(inhalt), sha256, name);
    }
    for (const [art, name] of [
      ['fassungen', 'scan.tif'],
      ['archivfassungen', 'brief.pdf'],
    ]) {
      const [{ sha256 }] = await x.sql`SELECT sha256 FROM dokumente WHERE name = ${name}`;
      const pfad = join(ordner, art, sha256.slice(0, 2), sha256);
      assert.equal(sha(await readFile(`${pfad}.fassung`)), JSON.parse(await readFile(`${pfad}.json`, 'utf8')).sha256, art);
    }
    assert.deepEqual(
      (await readdir(join(x.wurzel, 'files'))).filter((f) => f.startsWith('.')),
      [],
      'kein Zwischenordner bleibt',
    );
    assert.deepEqual(await schemas(x.sql, 'dms_wh_'), []);
  });

  it('aus der Datei allein, ohne die Angaben daneben', async () => {
    const x = await frisch();
    await rm(join(x.sicherung.ordner, `${NAME}.json`));
    await x.w.starte(eingabe, null);
    const lauf = await warte(x.w);
    assert.equal(lauf.status, 'neustart', JSON.stringify(lauf, null, 1));
    assert.equal(Number((await x.sql`SELECT count(*)::int AS n FROM mappen`)[0].n), 8);
  });

  it('scheitert der letzte Schritt, ist alles wie vorher: Datenbank, Schlüsseldatei, Ordner', async () => {
    const x = await frisch({ mandantUebernehmen: () => Promise.reject(new Error('Ordner schreibgeschützt')) });
    await mkdir(join(x.wurzel, 'geheim'), { recursive: true });
    await writeFile(x.tresor.datei, 'der-bisherige\n');
    await x.w.starte(eingabe, null);
    const lauf = await warte(x.w);
    assert.equal(lauf.status, 'fehler');
    assert.equal(lauf.fehler, 'Ordner schreibgeschützt');
    assert.equal(lauf.schritte.find((s) => s.name === 'Umschalten')?.status, 'fehler');
    assert.equal(Number((await x.sql`SELECT count(*)::int AS n FROM mappen`)[0].n), 0);
    assert.deepEqual(await schemas(x.sql, 'dms_'), []);
    assert.equal(await readFile(x.tresor.datei, 'utf8'), 'der-bisherige\n');
    assert.deepEqual(await readdir(join(x.wurzel, 'geheim')), ['dms.schluessel']);
    assert.deepEqual(
      (await readdir(join(x.wurzel, 'files'))).filter((f) => f.startsWith('.')),
      [],
    );
  });

  it('Angaben daneben, die jemand geändert hat, zählen nicht: Die Ablage steht in der Sicherung selbst', async () => {
    const x = await frisch();
    const json = join(x.sicherung.ordner, `${NAME}.json`);
    await writeFile(json, (await readFile(json, 'utf8')).replace(DAMALS, HIER));
    await x.w.starte(eingabe, null);
    const lauf = await warte(x.w);
    assert.equal(lauf.status, 'fehler');
    assert.match(lauf.fehler!, /passen nicht zusammen/);
    assert.deepEqual(await schemas(x.sql, 'dms_'), []);
  });
});
