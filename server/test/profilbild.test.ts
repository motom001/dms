/**
 * Profilbild (#431): Format und Größe geprüft, Metadaten entfernt (PNG, JPEG, WebP), Regeln der Verwaltung, Bild vom
 * Anmelde-Anbieter, Auskunft und Löschen mit der Person – im Arbeitsspeicher und (mit TEST_DATABASE_URL) in PostgreSQL.
 * Alle Namen sind erfunden.
 */
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { bildInfo, farbtonVon, initialen, ohneMetadaten, pruefeBild } from '../../shared/src/profilbild';
import { Fachfehler } from '../src/grundlagen/fehler';
import { Konten } from '../src/konten';
import { speicherKontoRepo, type KontoRepo } from '../src/konten/konto-repo';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';

const wirft = (p: Promise<unknown>, status: number) => assert.rejects(p, (e: unknown) => e instanceof Fachfehler && e.status === status);

/** Abschnitt einer PNG-Datei (Prüfsumme egal – geprüft wird sie hier nicht). */
const abschnitt = (typ: string, daten: Buffer) => {
  const l = Buffer.alloc(4);
  l.writeUInt32BE(daten.length);
  return Buffer.concat([l, Buffer.from(typ, 'latin1'), daten, Buffer.alloc(4)]);
};
function png(breite = 2, hoehe = 2, mitText = true) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(breite, 0);
  ihdr.writeUInt32BE(hoehe, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    abschnitt('IHDR', ihdr),
    ...(mitText ? [abschnitt('tEXt', Buffer.from('Ort\0Musterstadt')), abschnitt('eXIf', Buffer.from('GPS 52.5 13.4'))] : []),
    abschnitt('IDAT', Buffer.from([1, 2, 3, 4])),
    abschnitt('IEND', Buffer.alloc(0)),
  ]);
}
function jpeg() {
  const seg = (m: number, d: Buffer) => Buffer.concat([Buffer.from([0xff, m, (d.length + 2) >> 8, (d.length + 2) & 0xff]), d]);
  const sof = Buffer.from([8, 0, 3, 0, 4, 1, 1, 0x11, 0]);
  return Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    seg(0xe0, Buffer.from('JFIF\0\x01\x01')),
    seg(0xe1, Buffer.from('Exif\0\0GPS Musterstadt')),
    seg(0xfe, Buffer.from('Kommentar')),
    seg(0xc0, sof),
    Buffer.from([0xff, 0xda, 0, 2, 9, 9, 0xff, 0xd9]),
  ]);
}
function webp() {
  const teil = (typ: string, d: Buffer) => {
    const l = Buffer.alloc(4);
    l.writeUInt32LE(d.length);
    return Buffer.concat([Buffer.from(typ, 'latin1'), l, d, d.length % 2 ? Buffer.alloc(1) : Buffer.alloc(0)]);
  };
  const vp8x = Buffer.alloc(10);
  vp8x[0] = 0x08 | 0x04;
  vp8x.writeUIntLE(63, 4, 3);
  vp8x.writeUIntLE(31, 7, 3);
  const rumpf = Buffer.concat([teil('VP8X', vp8x), teil('VP8L', Buffer.from([0x2f, 0, 0, 0, 0])), teil('EXIF', Buffer.from('GPS 1 2'))]);
  const kopf = Buffer.from('RIFF0000WEBP', 'latin1');
  kopf.writeUInt32LE(rumpf.length + 4, 4);
  return Buffer.concat([kopf, rumpf]);
}

describe('Profilbild (#431): Bausteine', () => {
  it('erkennt PNG, JPEG und WebP mit Größe; SVG und Übergroßes nicht', () => {
    assert.deepEqual(bildInfo(png(40, 30)), { art: 'image/png', breite: 40, hoehe: 30 });
    assert.deepEqual(bildInfo(jpeg()), { art: 'image/jpeg', breite: 4, hoehe: 3 });
    assert.deepEqual(bildInfo(webp()), { art: 'image/webp', breite: 64, hoehe: 32 });
    assert.deepEqual(pruefeBild(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')), { fehler: 'art' });
    assert.deepEqual(pruefeBild(png(2000, 10)), { fehler: 'kante' });
    assert.deepEqual(pruefeBild(Buffer.alloc(0)), { fehler: 'leer' });
    assert.deepEqual(pruefeBild(Buffer.alloc(600 * 1024, 1)), { fehler: 'gross' });
  });

  it('entfernt Metadaten, die Bilddaten bleiben', () => {
    const p = Buffer.from(ohneMetadaten(png(), 'image/png'));
    assert.ok(!p.includes('Musterstadt') && !p.includes('GPS'), 'PNG ohne tEXt und eXIf');
    assert.deepEqual(p, png(2, 2, false));
    const j = Buffer.from(ohneMetadaten(jpeg(), 'image/jpeg'));
    assert.ok(!j.includes('Exif') && !j.includes('Kommentar') && j.includes('JFIF'), 'JPEG ohne APP1 und Kommentar');
    assert.deepEqual(bildInfo(j), { art: 'image/jpeg', breite: 4, hoehe: 3 });
    const w = Buffer.from(ohneMetadaten(webp(), 'image/webp'));
    assert.ok(!w.includes('EXIF') && !w.includes('GPS'), 'WebP ohne EXIF');
    assert.equal(w[20] & 0x0c, 0, 'Merker für EXIF und XMP gelöscht');
    assert.equal(w.readUInt32LE(4), w.length - 8, 'Größe im RIFF-Kopf stimmt');
  });

  it('Initialen und Farbe ohne Bild', () => {
    assert.equal(initialen('Lena Muster'), 'LM');
    assert.equal(initialen('lena@example.org'), 'L');
    assert.equal(initialen('Jonas'), 'J');
    assert.equal(initialen(''), '?');
    assert.equal(farbtonVon('abc'), farbtonVon('abc'));
    assert.ok(farbtonVon('abc') >= 0 && farbtonVon('abc') < 360);
  });
});

async function pgRepo(): Promise<{ repo: KontoRepo; ende: () => Promise<void> } | null> {
  if (!process.env.TEST_DATABASE_URL) return null;
  const { ausUrl, alsUrl, legeDatenbankAn } = await import('../src/datenbank/anbindung');
  const { verbinde, migriere } = await import('../src/datenbank/db');
  const { pgKontoRepo } = await import('../src/konten/konto-repo');
  const a = { ...ausUrl(process.env.TEST_DATABASE_URL)!, datenbank: `dms_profilbild_${Date.now().toString(36)}` };
  await legeDatenbankAn(a);
  const sql = verbinde(alsUrl(a));
  await migriere(sql, fileURLToPath(new URL('../migrations', import.meta.url)), () => {});
  const h = '00000000-0000-4000-8000-000000000001';
  await sql`INSERT INTO haushalte (id) VALUES (${h}) ON CONFLICT DO NOTHING`.catch(() => {});
  return {
    repo: pgKontoRepo(sql, h),
    ende: async () => {
      await sql.end();
      const admin = verbinde(alsUrl(a, 'postgres'));
      await admin.unsafe(`DROP DATABASE IF EXISTS "${a.datenbank}" WITH (FORCE)`);
      await admin.end();
    },
  };
}

for (const pg of [false, true]) {
  describe(
    `Profilbild (#431): Konten${pg ? ' – PostgreSQL' : ''}`,
    { skip: pg && !process.env.TEST_DATABASE_URL && 'ohne TEST_DATABASE_URL' },
    () => {
      const enden: Array<() => Promise<void>> = [];
      after(async () => {
        for (const e of enden) await e();
      });
      async function aufbau() {
        const db = pg ? await pgRepo() : null;
        if (db) enden.push(db.ende);
        const k = new Konten(db?.repo ?? speicherKontoRepo(), null, 'http://nas:3000');
        k.verbindeSchutzart(speicherEinstellungen());
        const { benutzer: lena } = await k.einrichten({ email: 'lena@example.org', name: 'Lena Muster', passwort: 'ein-langes-passwort' });
        const { benutzer: jonas } = await k.legeBenutzerAn({ email: 'jonas@example.org', name: 'Jonas Muster' }, lena.id);
        return { k, lena, jonas, bilder: k.profilbilder };
      }

      it('eigenes Bild: setzen ohne Metadaten, ersetzen, entfernen; Stand wechselt', async () => {
        const { lena, bilder } = await aufbau();
        assert.deepEqual(await bilder.stand(lena.id), { an: true, selbst: true, bild: null, quelle: null });
        const s1 = await bilder.setzeEigenes(lena.id, png());
        assert.equal(s1.quelle, 'eigen');
        const b = await bilder.bild(lena.id);
        assert.ok(!b.bild.includes('Musterstadt'));
        assert.equal(b.art, 'image/png');
        const s2 = await bilder.setzeEigenes(lena.id, jpeg());
        assert.notEqual(s2.bild, s1.bild, 'neuer Stand, neue Adresse');
        assert.equal((await bilder.bild(lena.id)).art, 'image/jpeg');
        await wirft(bilder.setzeEigenes(lena.id, Buffer.from('<svg/>')), 422);
        await bilder.setzeEigenes(lena.id, null);
        await wirft(bilder.bild(lena.id), 404);
      });

      it('Regeln: selbst ändern aus, Bilder aus (mit und ohne Löschen); Verwaltung setzt und entfernt', async () => {
        const { lena, jonas, bilder } = await aufbau();
        await bilder.setzeEigenes(jonas.id, png());
        await bilder.setzeRegeln({ selbst: false }, 'lena@example.org');
        await wirft(bilder.setzeEigenes(jonas.id, png()), 403);
        await wirft(bilder.setzeEigenes(jonas.id, null), 403);
        const v = await bilder.setzeVonVerwaltung(lena.id, webp(), 'lena@example.org');
        assert.equal(v.quelle, 'verwaltung');
        await bilder.setzeRegeln({ an: false }, 'lena@example.org');
        await wirft(bilder.bild(jonas.id), 404);
        assert.equal((await bilder.stand(jonas.id)).bild, null, 'aus: nur Initialen');
        assert.equal((await bilder.staende()).size, 0);
        assert.ok(await bilder.gespeichert(jonas.id), 'gespeichert bleibt es, solange nicht gelöscht');
        const r = await bilder.setzeRegeln({ an: false, loeschen: true }, 'lena@example.org');
        assert.equal(r.geloescht, 2);
        assert.equal(await bilder.gespeichert(jonas.id), undefined);
        await bilder.setzeRegeln({ an: true, selbst: true }, 'lena@example.org');
        assert.deepEqual(await bilder.regeln(), { an: true, selbst: true });
        await wirft(bilder.setzeRegeln({ an: 'ja' }, 'x'), 422);
        await bilder.setzeVonVerwaltung(jonas.id, png(), 'lena@example.org');
        await bilder.setzeVonVerwaltung(jonas.id, null, 'lena@example.org');
        assert.equal(await bilder.gespeichert(jonas.id), undefined);
      });

      it('vom Anbieter: übernehmen und auffrischen; eigenes bleibt, solange selbst ändern erlaubt ist; Fehler ändern nichts', async () => {
        const { jonas, bilder } = await aufbau();
        await bilder.vomAnbieter(jonas.id, async () => png(8, 8));
        assert.equal((await bilder.stand(jonas.id)).quelle, 'anbieter');
        const vorher = (await bilder.stand(jonas.id)).bild;
        await bilder.vomAnbieter(jonas.id, async () => png(8, 8));
        assert.equal((await bilder.stand(jonas.id)).bild, vorher, 'gleiches Bild: kein neuer Stand');
        await bilder.vomAnbieter(jonas.id, async () => {
          throw new Error('nicht erreichbar');
        });
        await bilder.vomAnbieter(jonas.id, async () => Buffer.from('<svg/>'));
        assert.equal((await bilder.stand(jonas.id)).bild, vorher);
        await bilder.setzeEigenes(jonas.id, jpeg());
        await bilder.vomAnbieter(jonas.id, async () => png(9, 9));
        assert.equal((await bilder.stand(jonas.id)).quelle, 'eigen', 'eigenes bleibt');
        await bilder.setzeRegeln({ selbst: false }, 'x');
        await bilder.vomAnbieter(jonas.id, async () => png(9, 9));
        assert.equal((await bilder.stand(jonas.id)).quelle, 'anbieter', 'ohne „selbst ändern“ gilt das des Anbieters');
      });

      it('fällt mit der Person weg', async () => {
        const { k, lena, jonas, bilder } = await aufbau();
        await bilder.setzeEigenes(jonas.id, png());
        await k.loescheBenutzer(lena, jonas.id);
        assert.equal(await bilder.gespeichert(jonas.id), undefined);
      });
    },
  );
}
