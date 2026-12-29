/**
 * Sicherung im Browser hochladen (#2270): in Stücken bis 8 MB, lückenlos, nie über die Größe hinaus, nur die Dateien,
 * die Ablago zum Wiederherstellen liest; Abschluss prüft Art, Größe und die SHA-256 gegen die .json daneben und
 * überschreibt nichts. Fortsetzen nach einem Abbruch an der Stelle, an der die Teildatei endet.
 */
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { mkdtemp, readdir, readFile, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { SicherungHochladen } from '../src/sicherung/sicherung-hochladen';
import { MAGIE } from '../src/sicherung/sicherungsformat';
import { STUECK_MAX } from '../src/grundlagen/grenzen';

const ordner: string[] = [];
after(async () => {
  for (const o of ordner) await rm(o, { recursive: true, force: true });
});
async function neu() {
  const o = await mkdtemp(join(tmpdir(), 'dms-hochladen-'));
  ordner.push(o);
  return { o, h: new SicherungHochladen({ ordner: o }) };
}
/** Eine Datei, die wie eine Sicherung beginnt (Kopf mit Format 1), danach Zufall. */
function sicherung(groesse: number) {
  const kopf = Buffer.from(JSON.stringify({ format: 1, verfahren: 'AES-256-GCM', fingerabdruck: 'ABCD-EFGH-IJKL-MNOP', nonce: 'AAAAAAAAAAAAAAAA' }));
  const laenge = Buffer.alloc(4);
  laenge.writeUInt32BE(kopf.length);
  const anfang = Buffer.concat([MAGIE, laenge, kopf]);
  return Buffer.concat([anfang, randomBytes(groesse - anfang.length)]);
}
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');
async function ganz(h: SicherungHochladen, datei: string, inhalt: Buffer, stueck = STUECK_MAX) {
  let { versatz } = await h.beginne(datei, inhalt.length, 'test');
  while (versatz < inhalt.length) {
    const teil = inhalt.subarray(versatz, versatz + stueck);
    versatz = (await h.nimm(datei, String(versatz), Buffer.from(teil), sha(teil))).versatz;
  }
  return h.schliesseAb(datei, 'test');
}

describe('Sicherung hochladen (#2270)', () => {
  it('in Stücken bis 8 MB, mit Prüfsumme je Stück, unverändert im Sicherungsordner; .json daneben', async () => {
    const { o, h } = await neu();
    const s = sicherung(STUECK_MAX * 2 + 1234);
    const json = Buffer.from(JSON.stringify({ format: 1, schlank: true, datei: 'a.dms-sicherung', groesse: s.length, sha256: sha(s) }));
    assert.deepEqual(await ganz(h, 'a.json', json), { datei: 'a.json', sha256: sha(json) });
    assert.deepEqual(await ganz(h, 'a.dms-sicherung', s), { datei: 'a.dms-sicherung', sha256: sha(s) });
    assert.ok((await readFile(join(o, 'a.dms-sicherung'))).equals(s));
    assert.deepEqual((await readdir(o)).filter((n) => n.startsWith('.')), [], 'keine Teildateien übrig');
  });

  it('lückenlos: falscher Versatz → 409 mit der erwarteten Stelle; nie über die Größe; beschädigtes Stück abgelehnt', async () => {
    const { h } = await neu();
    const s = sicherung(5000);
    await h.beginne('b.dms-sicherung', s.length, 'test');
    await h.nimm('b.dms-sicherung', '0', s.subarray(0, 1000));
    await assert.rejects(h.nimm('b.dms-sicherung', '0', s.subarray(0, 1000)), (e: { status: number; details: unknown }) => {
      assert.equal(e.status, 409);
      assert.deepEqual(e.details, { versatz: 1000 });
      return true;
    });
    await assert.rejects(h.nimm('b.dms-sicherung', '1000', randomBytes(4001)), { status: 422 });
    await assert.rejects(h.nimm('b.dms-sicherung', '1000', s.subarray(1000, 2000), '0'.repeat(64)), { status: 422 });
    await assert.rejects(h.nimm('b.dms-sicherung', '1000', Buffer.alloc(0)), { status: 422 });
    await assert.rejects(h.schliesseAb('b.dms-sicherung', 'test'), { status: 409 }, 'unvollständig');
    await assert.rejects(h.nimm('nie.dms-sicherung', '0', s.subarray(0, 10)), { status: 404 }, 'nicht begonnen');
  });

  it('nur Sicherung, .json und .zip mit gültigem Namen – keine Pfade, nichts Verstecktes', async () => {
    const { h } = await neu();
    for (const d of ['../x.dms-sicherung', 'a/b.dms-sicherung', '.x.dms-sicherung', 'x.txt', 'x.dms-sicherung.teil', '..dms-sicherung', 'a..b.zip', 42, '']) {
      await assert.rejects(h.beginne(d, 10, 'test'), { status: 422 }, String(d));
    }
    await assert.rejects(h.beginne('a.json', 2 * 1024 * 1024, 'test'), { status: 422 }, '.json höchstens 1 MB');
    await assert.rejects(h.beginne('a.dms-sicherung', 0, 'test'), { status: 422 });
    await assert.rejects(h.beginne('a.dms-sicherung', -5, 'test'), { status: 422 });
  });

  it('Abschluss prüft die Art: keine Sicherung, keine ZIP, kaputte .json → abgelehnt, Teildatei weg', async () => {
    const { o, h } = await neu();
    await assert.rejects(ganz(h, 'k.dms-sicherung', randomBytes(3000)), { status: 422 });
    await assert.rejects(ganz(h, 'k.zip', randomBytes(3000)), { status: 422 });
    await assert.rejects(ganz(h, 'k.json', Buffer.from('kein json')), { status: 422 });
    assert.deepEqual(await readdir(o), []);
    const zip = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), randomBytes(100)]);
    assert.equal((await ganz(h, 'k.zip', zip)).datei, 'k.zip');
  });

  it('SHA-256 gegen die .json daneben: abweichend → abgelehnt; vorhandene Dateien werden nie überschrieben', async () => {
    const { o, h } = await neu();
    const s = sicherung(4000);
    await writeFile(join(o, 'c.json'), JSON.stringify({ sha256: sha(sicherung(4000)) }));
    await assert.rejects(ganz(h, 'c.dms-sicherung', s), { status: 422 });
    await writeFile(join(o, 'd.dms-sicherung'), 'alt');
    await assert.rejects(h.beginne('d.dms-sicherung', s.length, 'test'), { status: 409 });
    assert.equal(await readFile(join(o, 'd.dms-sicherung'), 'utf8'), 'alt');
  });

  it('fortsetzen: gleiche Datei und Größe → weiter am Ende der Teildatei, auch in einem anderen Prozess; andere Größe → von vorn', async () => {
    const { o, h } = await neu();
    const s = sicherung(9000);
    await h.beginne('e.dms-sicherung', s.length, 'test');
    await h.nimm('e.dms-sicherung', '0', s.subarray(0, 4000));
    const anderer = new SicherungHochladen({ ordner: o });
    assert.deepEqual(await anderer.beginne('e.dms-sicherung', s.length, 'test'), { datei: 'e.dms-sicherung', versatz: 4000, groesse: 9000 });
    await anderer.nimm('e.dms-sicherung', '4000', s.subarray(4000));
    assert.equal((await anderer.schliesseAb('e.dms-sicherung', 'test')).sha256, sha(s), 'Prüfsumme neu gerechnet');
    await h.beginne('f.dms-sicherung', 100, 'test');
    await h.nimm('f.dms-sicherung', '0', s.subarray(0, 50));
    assert.equal((await h.beginne('f.dms-sicherung', 200, 'test')).versatz, 0);
  });

  it('Liegengebliebenes älter als ein Tag räumt das nächste Hochladen weg; Abbrechen räumt sofort', async () => {
    const { o, h } = await neu();
    await h.beginne('g.dms-sicherung', 100, 'test');
    const alt = new Date(Date.now() - 2 * 24 * 60 * 60_000);
    for (const n of await readdir(o)) await utimes(join(o, n), alt, alt);
    await h.beginne('h.dms-sicherung', 100, 'test');
    assert.deepEqual((await readdir(o)).sort(), ['.hochladen-h.dms-sicherung.json', '.hochladen-h.dms-sicherung.teil']);
    await h.verwirf('h.dms-sicherung');
    assert.deepEqual(await readdir(o), []);
  });
});
