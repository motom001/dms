/**
 * Kopien außer Haus mit dem Baustein aus basis-app (#2558): Die Einstellungen, wie 0.357.0 sie schrieb, gelten weiter –
 * und was Ablago jetzt schreibt, liest auch 0.357.0 (nach einem Zurück auf die alte Version).
 */
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, it } from 'node:test';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import type { Datenquelle } from '../src/sicherung/datenbankabzug';
import { Sicherung, type SchlankeMetadaten } from '../src/sicherung/sicherung';
import { Tresor } from '../src/geheimnisse/tresor';

const HAUSHALT = '00000000-0000-4000-8000-000000000001';
const LOKAL = '2026-11-02_0200-automatisch';
const WEG = '2026-11-01_0200-automatisch';
const ALT = '2026-10-01_1200-manuell';
const AUS = '2026-09-01_1200-manuell';
const ZIEL = 'WebDAV https://cloud.example.org/Ablago';

const schlank = (name: string, beginn: string, zeichen: string): SchlankeMetadaten => ({
  format: 1,
  schlank: true,
  datei: `${name}.dms-sicherung`,
  groesse: 5,
  sha256: zeichen.repeat(64),
  beginn,
  verschluesselung: { verfahren: 'AES-256-GCM, Schlüssel abgeleitet', fingerabdruck: 'ab12' },
});

/** Geschrieben von 0.357.0. */
const extern = {
  [LOKAL]: {
    webdav: {
      status: 'fehlgeschlagen',
      grund: 'Anmeldung abgelehnt',
      endgueltig: true,
      ziel: ZIEL,
      bytes: 2,
      gesamt: 5,
      seit: '2026-11-02T02:05:00.000Z',
      am: '2026-11-02T02:06:00.000Z',
    },
    s3: { status: 'geprueft', pruefung: 'stichprobe', seit: '2026-11-02T02:05:00.000Z', am: '2026-11-02T02:07:00.000Z' },
  },
};
const entfernt = {
  [WEG]: {
    webdav: { ziel: ZIEL, meta: schlank(WEG, '2026-11-01T02:00:00.000Z', 'b'), am: '2026-11-01T02:10:00.000Z', status: 'geprueft', pruefung: 'pruefsumme' },
  },
  // Vor #1327 ohne Stand.
  [ALT]: { webdav: { ziel: ZIEL, meta: schlank(ALT, '2026-10-01T12:00:00.000Z', 'c'), am: '2026-10-01T12:10:00.000Z' } },
};
const ausgeblendet = {
  [AUS]: {
    sha256: 'd'.repeat(64),
    von: 'markus@example.org',
    am: '2026-10-05T08:00:00.000Z',
    zeile: {
      name: AUS,
      datei: `${AUS}.dms-sicherung`,
      paket: 'webdav',
      paketName: 'Sicherungsziel WebDAV',
      ziel: ZIEL,
      groesse: 5,
      sha256: 'd'.repeat(64),
      beginn: '2026-09-01T12:00:00.000Z',
      holbar: false,
      grund: 'kann-nicht',
    },
  },
};

const wurzeln: string[] = [];
after(async () => {
  for (const w of wurzeln) await rm(w, { recursive: true, force: true });
});

it('liest und schreibt die Einstellungen von 0.357.0', async () => {
  const wurzel = await mkdtemp(join(tmpdir(), 'dms-ausserhaus-'));
  wurzeln.push(wurzel);
  const e = speicherEinstellungen();
  await e.schreibe('sicherung_extern', structuredClone(extern));
  await e.schreibe('sicherung_entfernt', structuredClone(entfernt));
  await e.schreibe('sicherung_ausgeblendet', structuredClone(ausgeblendet));
  await e.schreibe('sicherung_extern_gemeldet', `extern-fehler:${LOKAL}:webdav`);
  const ordner = join(wurzel, 'sicherung');
  await mkdir(ordner);
  await writeFile(join(ordner, `${LOKAL}.dms-sicherung`), 'inhal');
  const mails: string[] = [];
  const pakete = [
    { id: 'webdav', name: 'Sicherungsziel WebDAV', adresse: null },
    { id: 's3', name: 'Sicherungsziel S3', adresse: null },
  ];
  const s = new Sicherung(ordner, join(wurzel, 'files'), HAUSHALT, {
    tresor: new Tresor(e, join(wurzel, 'dms.schluessel'), () => null),
    einstellungen: e,
    daten: {} as Datenquelle,
    mountinfo: '/gibt-es-nicht',
    jetzt: () => new Date('2026-11-02T08:00:00Z'),
    umgebung: async () => ({ dms: '0.358.0', node: '26', system: 'Linux', architektur: 'x64' }),
    anAdmins: async (betreff) => void mails.push(String(betreff)),
  });
  s.extern = { pakete: async () => pakete, melde: async () => {} };

  // Lesen: Stand je Kopie, letzte Kopie, entfernte und ausgeblendete Sicherungen.
  assert.deepEqual((await s.liste())[0].extern, extern[LOKAL]);
  assert.equal((await s.externZustand())?.letzte?.paket, 's3');
  pakete.pop();
  const z = (await s.externZustand())!;
  assert.deepEqual([z.fehler?.name, z.fehler?.stand.grund], [LOKAL, 'Anmeldung abgelehnt']);
  assert.deepEqual([z.letzte?.name, z.letzte?.stand.status, z.letzte?.entfernt], [WEG, 'geprueft', true]);
  assert.equal(await s.melde(), null, 'zu diesem Vorfall ging schon eine E-Mail');
  assert.deepEqual(mails, []);
  const stand = (await s.entfernt.stand([LOKAL]))!;
  assert.deepEqual(
    stand.nur.map((x) => [x.name, x.sha256, x.grund]),
    [
      [WEG, 'b'.repeat(64), 'kann-nicht'],
      [ALT, 'c'.repeat(64), 'kann-nicht'],
    ],
  );
  assert.deepEqual(
    stand.ausgeblendet.map(({ von, am, ...zeile }) => ({ [zeile.name]: { sha256: zeile.sha256, von, am, zeile } })),
    [ausgeblendet],
  );

  // Schreiben: dieselben Namen und Werte; dazu nur der Beginn der Sicherung und bei ganz alten Einträgen der Stand.
  await s.entfernt.ausblenden([ALT], [LOKAL], 'markus@example.org');
  await s.entfernt.einblenden(ALT, 'markus@example.org');
  assert.deepEqual(await e.lies('sicherung_ausgeblendet'), ausgeblendet);
  await s.externRueckmeldung('webdav', LOKAL, { status: 'hochgeladen', pruefung: 'groesse' });
  const seit = '2026-11-02T02:05:00.000Z';
  assert.deepEqual(await e.lies('sicherung_extern'), {
    [LOKAL]: {
      webdav: { status: 'hochgeladen', pruefung: 'groesse', ziel: ZIEL, seit, am: '2026-11-02T08:00:00.000Z', beginn: seit },
      s3: { ...extern[LOKAL].s3, beginn: seit },
    },
  });
  await writeFile(join(ordner, `${LOKAL}.json`), JSON.stringify(vollstaendig()));
  await s.loesche(LOKAL, 'markus@example.org');
  const gemerkt = (await e.lies('sicherung_entfernt')) as Record<string, Record<string, unknown>>;
  assert.deepEqual(gemerkt[WEG], entfernt[WEG]);
  assert.deepEqual(gemerkt[ALT].webdav, { ...entfernt[ALT].webdav, status: 'hochgeladen' });
  assert.deepEqual(gemerkt[LOKAL].webdav, {
    ziel: ZIEL,
    meta: schlank(LOKAL, '2026-11-02T02:00:00.000Z', 'a'),
    am: '2026-11-02T08:00:00.000Z',
    status: 'hochgeladen',
    pruefung: 'groesse',
  });
  assert.equal(await e.lies('sicherung_extern'), null);
});

/** `<name>.json` neben der lokalen Sicherung, wie 0.357.0 sie schrieb. */
function vollstaendig() {
  const { schlank: _, groesse, ...kopf } = schlank(LOKAL, '2026-11-02T02:00:00.000Z', 'a');
  return {
    ...kopf,
    haushaltId: HAUSHALT,
    umgebung: { dms: '0.357.0', node: '26', system: 'Linux', architektur: 'x64', datenbankStand: '001_a.sql', postgres: '18.0' },
    art: 'automatisch',
    ausgeloestVon: 'Zeitplan',
    ende: '2026-11-02T02:05:00.000Z',
    dauerSekunden: 300,
    anzahl: { mappen: 1, dokumente: 1, benutzer: 1, dateien: 1, tabellen: 1 },
    groessen: { datenbankBytes: 1, dateienBytes: 1, sicherungBytes: groesse },
    migrationen: ['001_a.sql'],
  };
}
