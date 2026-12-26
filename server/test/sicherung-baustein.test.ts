/**
 * Sicherungen mit dem Baustein aus basis-app (#2556): Dateien und Angaben bleiben, wie Ablago sie bis 0.357.0 selbst
 * schrieb – alte liest der neue Teil, neue der bisherige.
 */
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Tresor } from '../src/geheimnisse/tresor';
import type { Datenquelle } from '../src/sicherung/datenbankabzug';
import { liesZipVerzeichnis } from '../src/formate/zip-huelle';
import { Sicherung, type Metadaten } from '../src/sicherung/sicherung';
import { liesKopf, liesSicherung, sammle, ZWECK } from '../src/sicherung/sicherungsformat';
import { schreibeSicherung, type Eintrag } from './hilfen-sicherung-0357';

const HAUSHALT = '00000000-0000-4000-8000-000000000001';
const ordner: string[] = [];
after(async () => {
  for (const o of ordner) await rm(o, { recursive: true, force: true });
});

const TABELLEN = [
  { name: 'mappen', spalten: ['id', 'titel'] },
  { name: 'sitzungen', spalten: ['x'] },
];
const ZAEHLER = { mappen: 2, dokumente: 1, benutzer: 1 };
const daten: Datenquelle = {
  async imSchnappschuss(f) {
    return f({
      postgres: '18.0',
      migrationen: ['001_a.sql', '002_b.sql'],
      tabellen: TABELLEN,
      zaehler: ZAEHLER,
      inhalt: async () =>
        (async function* () {
          yield Buffer.from('1\tA\n');
        })(),
    });
  },
  groesse: async () => 100,
};

async function aufbau() {
  const wurzel = await mkdtemp(join(tmpdir(), 'dms-baustein-'));
  ordner.push(wurzel);
  const einstellungen = speicherEinstellungen();
  const tresor = new Tresor(einstellungen, join(wurzel, 'geheim', 'dms.schluessel'), () => null);
  await tresor.laden();
  await tresor.erzeuge();
  await mkdir(join(wurzel, 'files', HAUSHALT, 'ab'), { recursive: true });
  await writeFile(join(wurzel, 'files', HAUSHALT, 'ab', 'abc'), 'Inhalt');
  const s = new Sicherung(join(wurzel, 'sicherung'), join(wurzel, 'files'), HAUSHALT, {
    tresor,
    einstellungen,
    daten,
    mountinfo: '/gibt-es-nicht',
    umgebung: async () => ({ dms: '0.358.0', node: '26', system: 'Linux', architektur: 'x64' }),
  });
  await mkdir(s.ordner, { recursive: true });
  return { s, tresor };
}

/** Datei und `.json`, wie 0.357.0 sie schrieb. */
async function alteSicherung(s: Sicherung, tresor: Tresor, name: string): Promise<Metadaten> {
  const datei = join(s.ordner, `${name}.dms-sicherung`);
  const inhalt = randomBytes(70_000);
  async function* eintraege(): AsyncGenerator<Eintrag> {
    yield {
      art: 'M',
      kopf: {
        format: 1,
        haushaltId: HAUSHALT,
        erstellt: '2026-12-24T01:00:00.000Z',
        migrationen: ['001_a.sql'],
        tabellen: TABELLEN,
        ohneInhalt: ['sitzungen'],
        zaehler: ZAEHLER,
      },
    };
    yield { art: 'T', kopf: { tabelle: 'mappen', spalten: ['id', 'titel'] }, daten: Buffer.from('1\tA\n') };
    yield { art: 'D', kopf: { pfad: 'ab/abc', groesse: inhalt.length }, daten: inhalt };
    yield { art: 'E', kopf: { tabellen: 1, dateien: 1 } };
  }
  const g = await schreibeSicherung(datei, tresor.abgeleitet(ZWECK)!, tresor.fingerabdruck!, eintraege());
  const meta: Metadaten = {
    format: 1,
    datei: `${name}.dms-sicherung`,
    haushaltId: HAUSHALT,
    umgebung: { dms: '0.357.0', node: '26', system: 'Linux', architektur: 'x64', datenbankStand: '001_a.sql', postgres: '18.0' },
    art: 'automatisch',
    ausgeloestVon: 'Zeitplan',
    beginn: '2026-12-24T01:00:00.000Z',
    ende: '2026-12-24T01:00:04.000Z',
    dauerSekunden: 4,
    anzahl: { ...ZAEHLER, dateien: 1, tabellen: 1, fassungen: 0, archivfassungen: 0 },
    groessen: { datenbankBytes: 4, dateienBytes: inhalt.length, sicherungBytes: g.bytes },
    verschluesselung: { verfahren: 'AES-256-GCM, Schlüssel wie früher beschrieben', fingerabdruck: tresor.fingerabdruck! },
    sha256: g.sha256,
    crc32: g.crc32,
    migrationen: ['001_a.sql'],
    nachgeholt: true,
  };
  await writeFile(join(s.ordner, `${name}.json`), `${JSON.stringify(meta, null, 2)}\n`);
  return meta;
}
const fertig = async (s: Sicherung) => {
  while (s.laeuft()) await new Promise((r) => setTimeout(r, 5));
  return s.aktuellerLauf();
};

describe('Sicherungen mit dem Baustein aus basis-app (#2556)', () => {
  it('prüft eine Sicherung von 0.357.0 bis zum letzten Byte und packt sie zum Herunterladen, ohne eine Angabe zu verlieren', async () => {
    const { s, tresor } = await aufbau();
    const name = '2026-12-24_0200-automatisch';
    const meta = await alteSicherung(s, tresor, name);
    s.pruefe(name, 'admin@example.org');
    assert.deepEqual((await fertig(s))?.ergebnis, { ok: true });

    const d = await s.datei(name);
    const zip = join(s.ordner, 'x.zip');
    await writeFile(zip, await d.oeffne({ start: 0, ende: d.groesse - 1 }));
    const angaben = (await liesZipVerzeichnis(zip)).find((e) => e.name === 'angaben.json')!;
    const text = (await readFile(zip)).subarray(angaben.start, angaben.start + angaben.groesse).toString('utf8');
    const { platz, ...rest } = JSON.parse(text) as Record<string, unknown>;
    const { ausgeloestVon: _ohne, ...erwartet } = meta;
    assert.deepEqual(rest, erwartet);
    assert.ok(platz);
  });

  it('merkt eine Sicherung, die sich nicht mehr lesen lässt, obwohl ihre Prüfsumme stimmt', async () => {
    const { s, tresor } = await aufbau();
    const name = '2026-12-24_0200-automatisch';
    const meta = await alteSicherung(s, tresor, name);
    const datei = join(s.ordner, meta.datei);
    const b = await readFile(datei);
    b[b.length - 1] ^= 1;
    await writeFile(datei, b);
    await writeFile(join(s.ordner, `${name}.json`), JSON.stringify({ ...meta, sha256: createHash('sha256').update(b).digest('hex') }));
    s.pruefe(name, 'admin@example.org');
    assert.deepEqual((await fertig(s))?.ergebnis, { ok: false });
    assert.equal((await s.liste())[0].pruefung?.ok, false);
  });

  it('schreibt Kopf, Einträge und Angaben unter denselben Namen wie 0.357.0', async () => {
    const { s, tresor } = await aufbau();
    const alt = await alteSicherung(s, tresor, '2026-12-24_0200-automatisch');
    const { fertig: ende } = await s.starte('automatisch', 'Zeitplan', { nachgeholt: true });
    const neu = (await ende)!;
    assert.deepEqual(JSON.parse(await readFile(join(s.ordner, neu.datei.replace('.dms-sicherung', '.json')), 'utf8')), neu);

    /** Namen aller Felder, auch in Objekten darin. */
    const felder = (x: object): unknown =>
      Object.fromEntries(
        Object.entries(x)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([k, v]) => [k, v && typeof v === 'object' && !Array.isArray(v) ? felder(v as object) : typeof v]),
      );
    assert.deepEqual(felder(neu), felder(alt));

    const lies = async (m: Metadaten) => {
      const pfad = join(s.ordner, m.datei);
      const koepfe: Array<[string, unknown]> = [['kopf', felder((await liesKopf(pfad)).kopf)]];
      for await (const e of liesSicherung(pfad, tresor.abgeleitet(ZWECK)!)) {
        await sammle(e.daten);
        koepfe.push([e.art, felder(e.kopf)]);
      }
      return koepfe;
    };
    assert.deepEqual(await lies(neu), await lies(alt));
    assert.equal((await liesKopf(join(s.ordner, neu.datei))).kopf.ableitung, (await liesKopf(join(s.ordner, alt.datei))).kopf.ableitung);
  });
});
