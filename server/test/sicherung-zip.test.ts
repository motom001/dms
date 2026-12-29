/**
 * Sicherung als selbsterklärende ZIP (#1721): die Hülle selbst (unkomprimiert, byte-gleich, jeder Bereich einzeln,
 * ZIP64, mit und ohne bekannte CRC), ihr Inhalt (LIESMICH, angaben.json ohne E-Mail, sprechender Name) und das
 * Einspielen: ZIP und nackte Datei im Sicherungsordner, Prüfsumme vor dem Einspielen, Probleme gleich beim Wählen.
 */
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import type { Datenquelle } from '../src/sicherung/datenbankabzug';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Sicherung } from '../src/sicherung/sicherung';
import { Wiederherstellung } from '../src/sicherung/wiederherstellung';
import type { WiederherstellungsQuellen } from '../src/sicherung/wiederherstellung-hilfen';
import { Tresor, leiteAb, schluesselAusText } from '../src/geheimnisse/tresor';
import { liesZipVerzeichnis, ZipFehler } from '../src/formate/zip-huelle';
import { zipHuelle, type HuellenDatei } from './hilfen-zip-huelle-0357';
import { crc32, crcEnde, zipPuffer } from '../src/formate/zip';
import { ZWECK } from '../src/sicherung/sicherungsformat';
import { liesKopf, sha256Von } from '../src/sicherung/sicherung-lesen';
import { liesSicherung } from './hilfen-sicherung-0357';
import { huellenDateiname } from '../../shared/src/sicherungshuelle';

const HAUSHALT = '00000000-0000-4000-8000-000000000001';
const ordner: string[] = [];
after(async () => {
  for (const o of ordner) await rm(o, { recursive: true, force: true });
});
const neuerOrdner = async (vor: string) => {
  const o = await mkdtemp(join(tmpdir(), vor));
  ordner.push(o);
  return o;
};
const sammle = async (it: AsyncIterable<unknown>) => {
  const t: Buffer[] = [];
  for await (const b of it) t.push(b as Buffer);
  return Buffer.concat(t);
};

function daten(): Datenquelle {
  return {
    async imSchnappschuss(f) {
      return f({
        postgres: '17.0',
        migrationen: ['001_a.sql'],
        tabellen: [{ name: 'mappen', spalten: ['id'] }],
        zaehler: { mappen: 12, dokumente: 34, benutzer: 1 },
        inhalt: async () =>
          (async function* () {
            yield Buffer.from('1\n');
          })(),
      });
    },
    async groesse() {
      return 2_000_000;
    },
  };
}

/** Eine echte Sicherung (von Hand, mit „Wozu?“) und ihr Ordner. */
async function sicherung(wozu?: string) {
  const wurzel = await neuerOrdner('dms-zip-');
  const einstellungen = speicherEinstellungen();
  const tresor = new Tresor(einstellungen, join(wurzel, 'geheim', 'dms.schluessel'), () => null);
  await tresor.laden();
  await tresor.erzeuge();
  await mkdir(join(wurzel, 'files', HAUSHALT, 'ab'), { recursive: true });
  await writeFile(join(wurzel, 'files', HAUSHALT, 'ab', 'gross'), randomBytes(200_000));
  const s = new Sicherung(join(wurzel, 'sicherung'), join(wurzel, 'files'), HAUSHALT, {
    tresor,
    einstellungen,
    daten: daten(),
    mountinfo: '/gibt-es-nicht',
    umgebung: async () => ({ dms: '0.334.0', node: '26', system: 'Linux', architektur: 'x64' }),
  });
  const meta = (await (await s.starte('manuell', 'admin@example.org', wozu ? { wozu } : {})).fertig)!;
  const name = meta.datei.replace(/\.dms-sicherung$/, '');
  return { s, tresor, meta, name, inhalt: await readFile(join(s.ordner, meta.datei)) };
}

/** Die ZIP, wie „Herunterladen“ sie liefert. */
async function herunterladen(s: Sicherung, name: string) {
  const d = await s.datei(name);
  return { d, zip: await sammle(await d.oeffne({ start: 0, ende: d.groesse - 1 })) };
}

/** Eintrag aus einer ZIP im Speicher (über eine Datei, wie beim Einspielen). */
async function eintraege(zip: Buffer) {
  const o = await neuerOrdner('dms-zip-lesen-');
  await writeFile(join(o, 'x.zip'), zip);
  const liste = await liesZipVerzeichnis(join(o, 'x.zip'));
  const inhalt = (n: string) => {
    const e = liste.find((x) => x.name === n)!;
    return zip.subarray(e.start, e.start + e.groesse);
  };
  return { liste, inhalt };
}

describe('ZIP-Hülle (#1721)', () => {
  it('unkomprimiert, byte-gleich, jeder Bereich einzeln – mit und ohne CRC vorab, mit und ohne ZIP64', async () => {
    const o = await neuerOrdner('dms-huelle-');
    const daten = randomBytes(300_000);
    await writeFile(join(o, 'gross.bin'), daten);
    const crc = crcEnde(crc32(daten));
    const { oeffneStrom } = await import('../src/dateien/dateispeicher');
    for (const bekannt of [true, false])
      for (const zip64 of [false, true]) {
        let gelesen = 0;
        const gross: HuellenDatei = {
          name: 'x.dms-sicherung',
          groesse: daten.length,
          crc32: bekannt ? crc : null,
          lies: async ({ start, ende }) => {
            gelesen += ende - start + 1;
            return oeffneStrom(join(o, 'gross.bin'), { start, end: ende });
          },
        };
        const klein = [
          { name: 'LIESMICH.txt', daten: Buffer.from('Grüße\r\n') },
          { name: 'angaben.json', daten: Buffer.from('{"a":1}') },
        ];
        const h = zipHuelle(klein, gross, new Date('2026-11-27T08:19:00Z'), zip64);
        const voll = await sammle(h.oeffne({ start: 0, ende: h.groesse - 1 }));
        assert.equal(voll.length, h.groesse);
        assert.equal(h.zip64, zip64);
        assert.equal(gelesen, daten.length, 'die Datei einmal gelesen, auch ohne CRC vorab');
        assert.ok((await sammle(zipHuelle(klein, gross, new Date('2026-11-27T08:19:00Z'), zip64).oeffne({ start: 0, ende: h.groesse - 1 }))).equals(voll));
        const z = await eintraege(voll);
        assert.deepEqual(
          z.liste.map((e) => [e.name, e.methode, e.groesse, e.komprimiert]),
          [
            ['LIESMICH.txt', 0, 9, 9],
            ['angaben.json', 0, 7, 7],
            ['x.dms-sicherung', 0, daten.length, daten.length],
          ],
        );
        assert.equal(z.liste[2].crc, crc);
        assert.equal(Boolean(z.liste[2].flags & 0x0008), !bekannt, 'Datendeskriptor nur ohne CRC vorab');
        assert.ok(z.inhalt('x.dms-sicherung').equals(daten));
        // Bereiche: Anfang, über die Grenzen der Teile, nur das Ende (dort steht die CRC – ohne sie vorab erst rechnen).
        for (const [a, b] of [
          [0, 99],
          [50, 200_000],
          [h.groesse - 300, h.groesse - 1],
          [h.groesse - 1, h.groesse - 1],
        ])
          assert.ok((await sammle(h.oeffne({ start: a, ende: b }))).equals(voll.subarray(a, b + 1)), `${bekannt} ${zip64} ${a}-${b}`);
      }
  });

  it('erkennt Unvollständiges und Fremdes', async () => {
    const o = await neuerOrdner('dms-huelle-kaputt-');
    const zip = zipPuffer([{ name: 'a.txt', daten: Buffer.from('a') }]);
    await writeFile(join(o, 'halb.zip'), zip.subarray(0, zip.length - 10));
    await writeFile(join(o, 'fremd.zip'), Buffer.from('kein zip, nur Text'));
    await assert.rejects(liesZipVerzeichnis(join(o, 'halb.zip')), (x) => x instanceof ZipFehler && x.art === 'unvollstaendig');
    await assert.rejects(liesZipVerzeichnis(join(o, 'fremd.zip')), (x) => x instanceof ZipFehler && x.art === 'keine');
  });

  it('sprechender Dateiname: Wozu und Version', () => {
    assert.equal(
      huellenDateiname('2026-11-27_0819-manuell', { wozu: 'Vor dem Versionswechsel', umgebung: { dms: '0.334.0' } }),
      '2026-11-27_0819-manuell-Vor-dem-Versionswechsel-0.334.0.zip',
    );
    assert.equal(huellenDateiname('2026-11-27_0819-manuell', { wozu: 'Müll & Ärger / Steuer 2025?' }), '2026-11-27_0819-manuell-Muell-Aerger-Steuer-2025.zip');
    assert.equal(huellenDateiname('2026-11-27_0200-automatisch', null), '2026-11-27_0200-automatisch.zip');
  });
});

describe('Sicherung herunterladen als ZIP (#1721)', () => {
  it('LIESMICH und angaben.json: Anlass, Version, Umfang, Fingerabdruck, Platz, Prüfsumme – ohne E-Mail', async () => {
    const x = await sicherung('Vor dem Versionswechsel');
    const { d, zip } = await herunterladen(x.s, x.name);
    assert.equal(d.dateiname, `${x.name}-Vor-dem-Versionswechsel-0.334.0.zip`);
    assert.equal(d.mime, 'application/zip');
    assert.equal(typeof x.meta.crc32, 'number', 'neue Sicherungen merken ihre CRC');
    const z = await eintraege(zip);
    assert.deepEqual(
      z.liste.map((e) => e.name),
      ['LIESMICH.txt', 'angaben.json', x.meta.datei],
    );
    assert.ok(z.inhalt(x.meta.datei).equals(x.inhalt));
    assert.ok(!zip.includes(Buffer.from('admin@example.org')), 'keine E-Mail-Adresse in der ZIP');

    const angaben = JSON.parse(z.inhalt('angaben.json').toString('utf8')) as Record<string, unknown> & {
      platz: { sicherungBytes: number; dateienBytes: number; datenbankBytes: number; benoetigtBytes: number };
    };
    assert.equal('ausgeloestVon' in angaben, false);
    assert.equal(angaben.sha256, x.meta.sha256);
    assert.equal(angaben.haushaltId, HAUSHALT, 'die Ablage-Id darf bleiben');
    assert.equal(angaben.wozu, 'Vor dem Versionswechsel');
    assert.equal(angaben.platz.sicherungBytes, x.inhalt.length);
    assert.equal(angaben.platz.datenbankBytes, x.meta.groessen.datenbankBytes);
    assert.equal(angaben.platz.dateienBytes, x.meta.groessen.dateienBytes);
    assert.ok(angaben.platz.benoetigtBytes > angaben.platz.dateienBytes + angaben.platz.datenbankBytes);

    const text = z.inhalt('LIESMICH.txt').toString('utf8');
    for (const teil of [
      'Ablago-Sicherung vom',
      'Art: von Hand',
      'Wozu: Vor dem Versionswechsel',
      'Ablago-Version: 0.334.0',
      'Mappen: 12, Dokumente: 34',
      `Fingerabdruck des Schlüssels: ${x.meta.verschluesselung.fingerabdruck}`,
      'Diesen Fingerabdruck findest du auf deinem Notfallblatt. Stimmt er überein, ist das der passende Schlüssel.',
      'Zum Wiederherstellen braucht das Zielgerät zusätzlich etwa',
      x.meta.sha256,
      '„Aus einer Sicherung wiederherstellen“',
      'https://help.ablago.app/admin/aktuell/wiederherstellen/#neues-nas-alte-sicherung',
      'https://help.ablago.app/admin/aktuell/verschluesselung/#notfallblatt',
    ])
      assert.ok(text.includes(teil), `LIESMICH nennt: ${teil}`);
    assert.ok(text.includes('\r\n'), 'Zeilenenden für Windows');
  });

  it('ältere Sicherung ohne CRC: Datendeskriptor, trotzdem Weiterlesen bis ans Ende; ohne Metadaten die Datei allein', async () => {
    const x = await sicherung();
    const pfadJson = join(x.s.ordner, `${x.name}.json`);
    const j = JSON.parse(await readFile(pfadJson, 'utf8')) as Record<string, unknown>;
    const { d: mit } = await herunterladen(x.s, x.name);
    delete j.crc32;
    await writeFile(pfadJson, JSON.stringify(j));
    const { d, zip } = await herunterladen(x.s, x.name);
    assert.notEqual(d.etag, mit.etag, 'andere Bytes, anderer ETag');
    const z = await eintraege(zip);
    assert.ok(z.liste[2].flags & 0x0008);
    assert.ok(z.inhalt(x.meta.datei).equals(x.inhalt));
    const schluss = await sammle(await d.oeffne({ start: d.groesse - 50, ende: d.groesse - 1 }));
    assert.ok(schluss.equals(zip.subarray(d.groesse - 50)));
    // Jeder Bereich gleicht derselben Stelle der ganzen ZIP – Anfang, über die Grenzen der Teile, letztes Byte.
    for (const [start, ende] of [[0, 99], [50, 100_000], [d.groesse - 300, d.groesse - 1], [d.groesse - 1, d.groesse - 1]])
      assert.ok((await sammle(await d.oeffne({ start, ende }))).equals(zip.subarray(start, ende + 1)), `${start}-${ende}`);

    await rm(pfadJson);
    const ohne = await x.s.datei(x.name);
    assert.equal(ohne.dateiname, `${x.name}.dms-sicherung`);
    assert.ok((await sammle(await ohne.oeffne({ start: 0, ende: ohne.groesse - 1 }))).equals(x.inhalt));
  });
});

describe('Einspielen aus der ZIP (#1721)', () => {
  /** Ein frisches Gerät: leerer Sicherungsordner, kein Schlüssel; die Wiederherstellung ohne Datenbank (nur Abgleich und Prüfsumme). */
  async function neuesGeraet() {
    const wurzel = await neuerOrdner('dms-zip-neu-');
    const einstellungen = speicherEinstellungen();
    const tresor = new Tresor(einstellungen, join(wurzel, 'geheim', 'dms.schluessel'), () => null);
    await tresor.laden();
    const s = new Sicherung(join(wurzel, 'sicherung'), join(wurzel, 'files'), HAUSHALT, {
      tresor,
      einstellungen,
      daten: daten(),
      mountinfo: '/gibt-es-nicht',
      umgebung: async () => ({ dms: '0.335.0', node: '26', system: 'Linux', architektur: 'x64' }),
    });
    await mkdir(s.ordner, { recursive: true });
    await mkdir(join(wurzel, 'files'), { recursive: true });
    const q = {
      sicherung: s,
      tresor,
      dateiWurzel: join(wurzel, 'files'),
      sql: { unsafe: () => Promise.reject(new Error('keine Datenbank im Test')) },
      laufzeit: async () => ({ dms: '0.335.0', postgres: '17.0', architektur: 'x64', haushaltId: HAUSHALT, migrationen: ['001_a.sql'] }),
      einrichtungNoetig: async () => true,
      wartungAktiv: () => false,
      neustart: () => {},
    } as unknown as WiederherstellungsQuellen;
    return { s, wh: new Wiederherstellung(q) };
  }

  it('nimmt die ZIP wie sie ist: Angaben aus angaben.json, die Sicherung an ihrer Stelle, Platz gleich im Abgleich', async () => {
    const x = await sicherung('Vor dem Umzug');
    const { d, zip } = await herunterladen(x.s, x.name);
    const n = await neuesGeraet();
    await writeFile(join(n.s.ordner, d.dateiname), zip);

    const liste = await n.s.listeZumWiederherstellen();
    assert.equal(liste.length, 1);
    assert.equal(liste[0].name, x.name);
    assert.equal(liste[0].huelle?.zip, d.dateiname);
    assert.equal(liste[0].meta?.wozu, 'Vor dem Umzug');
    assert.equal(liste[0].meta?.ausgeloestVon, '');
    assert.equal(liste[0].bytes, x.inhalt.length);
    assert.deepEqual(await n.s.liste(), [], 'die Werkbank zeigt nur Sicherungen im Ordner');

    // Gelesen wird der Bereich in der ZIP – Prüfsumme, Kopf und Inhalt wie bei der nackten Datei.
    const ort = await n.s.fundort(x.name);
    assert.equal(typeof ort, 'object');
    assert.equal(await sha256Von(ort), x.meta.sha256);
    assert.equal((await liesKopf(ort)).fingerprint, x.meta.verschluesselung.fingerabdruck);
    const it = liesSicherung(ort, leiteAb(schluesselAusText(x.tresor.alsText()!)!, ZWECK))[Symbol.asyncIterator]();
    const erst = await it.next();
    await it.return?.(undefined);
    assert.equal(erst.value?.art, 'M');

    const a = await n.wh.abgleich(x.name, x.tresor.alsText()!);
    assert.deepEqual(a.probleme, []);
    assert.equal(a.schluesselNoetig, false);
    assert.ok(a.hinweise.some((h) => h.includes(d.dateiname) && h.includes('angaben.json')));
    assert.equal(a.meta.verschluesselung.fingerabdruck, x.meta.verschluesselung.fingerabdruck);
    assert.ok(a.platz && a.platz.benoetigt > x.meta.groessen.dateienBytes && a.platz.reicht);
    // Die nackte Datei daneben geht vor (z. B. entpackt): dann nur einmal in der Liste.
    await writeFile(join(n.s.ordner, x.meta.datei), x.inhalt);
    assert.equal((await n.s.listeZumWiederherstellen()).length, 1);
    assert.equal(typeof (await n.s.fundort(x.name)), 'string');
  });

  it('nimmt auch die entpackte Datei allein', async () => {
    const x = await sicherung();
    const n = await neuesGeraet();
    await writeFile(join(n.s.ordner, x.meta.datei), x.inhalt);
    const a = await n.wh.abgleich(x.name, x.tresor.alsText()!);
    assert.deepEqual(a.probleme, []);
    assert.equal(a.meta.anzahl.mappen, 12);
  });

  it('unvollständige oder neu gepackte ZIP: gleich beim Wählen ein Problem', async () => {
    const x = await sicherung();
    const { zip } = await herunterladen(x.s, x.name);
    const n = await neuesGeraet();
    await writeFile(join(n.s.ordner, 'abgebrochen.zip'), zip.subarray(0, zip.length - 100));
    await writeFile(join(n.s.ordner, 'neu-gepackt.zip'), zipPuffer([{ name: x.meta.datei, daten: x.inhalt }]));
    await writeFile(join(n.s.ordner, 'urlaub.zip'), zipPuffer([{ name: 'foto.jpg', daten: Buffer.from('x') }]));
    const liste = await n.s.listeZumWiederherstellen();
    assert.deepEqual(
      liste.map((e) => [e.name, e.huelle?.zip, !!e.huelle?.problem]).sort(),
      [
        ['abgebrochen', 'abgebrochen.zip', true],
        [x.name, 'neu-gepackt.zip', true],
      ].sort(),
      'die ZIP ohne Sicherung steht nicht in der Liste',
    );
    await assert.rejects(n.wh.abgleich('abgebrochen'), /unvollständig oder beschädigt/);
    await assert.rejects(n.wh.abgleich(x.name), /neu gepackt/);
  });

  it('beschädigte Sicherung in der ZIP: Die Prüfsumme aus angaben.json hält das Einspielen gleich am Anfang an', async () => {
    const x = await sicherung();
    const { d, zip } = await herunterladen(x.s, x.name);
    const z = await eintraege(zip);
    const e = z.liste.find((y) => y.name === x.meta.datei)!;
    const kaputt = Buffer.from(zip);
    kaputt[e.start + Math.floor(e.groesse / 2)] ^= 0xff;
    const n = await neuesGeraet();
    await writeFile(join(n.s.ordner, d.dateiname), kaputt);
    const lauf = await n.wh.starte({ name: x.name, schluessel: x.tresor.alsText() }, null);
    assert.equal(lauf.schritte[0].name, 'Prüfsumme der Datei');
    let stand = n.wh.aktuellerLauf()!;
    for (let i = 0; i < 200 && stand.status === 'laeuft'; i++) {
      await new Promise((r) => setTimeout(r, 10));
      stand = n.wh.aktuellerLauf()!;
    }
    assert.equal(stand.status, 'fehler');
    assert.match(stand.fehler!, /Prüfsumme/);
    assert.equal(stand.schritte[0].status, 'fehler');
    assert.ok(stand.schritte.slice(1).every((s) => s.status === 'ausgelassen'), 'nichts eingespielt');
    assert.equal(createHash('sha256').update(x.inhalt).digest('hex'), x.meta.sha256);
  });
});
