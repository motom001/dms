/**
 * Updates von Ablago am PC (#1961): Versionen vergleichen, fassungen.ini lesen, neue Version im Release finden,
 * Installer laden und prüfen (Prüfsumme, Signatur). Das Installieren selbst prüft die Windows-CI
 * (deploy/windows/installer-probe.ps1).
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { eigeneFassung, lade, liesFassungen, pruefeSignatur, suche, vergleiche } from '../src/pc';

const ordner = mkdtempSync(join(tmpdir(), 'ablago-update-'));
after(() => rmSync(ordner, { recursive: true, force: true }));

const installer = Buffer.from('MZ – kein echter Installer');
const summe = createHash('sha256').update(installer).digest('hex');

function release(version: string, mit = true) {
  const basis = 'https://github.com/motom001/dms/releases/download';
  return {
    tag_name: `v${version}`,
    assets: mit
      ? [
          { name: `Ablago-Setup-${version}.exe`, browser_download_url: `${basis}/v${version}/Ablago-Setup-${version}.exe` },
          { name: `Ablago-Setup-${version}.exe.sha256`, browser_download_url: `${basis}/v${version}/Ablago-Setup-${version}.exe.sha256` },
        ]
      : [],
  };
}

const abrufVon = (rel: unknown, summeText = `${summe}  Ablago-Setup.exe\n`, inhalt = installer) =>
  (async (url: string) => {
    if (url.endsWith('/latest')) return Response.json(rel);
    if (url.endsWith('.sha256')) return new Response(summeText);
    if (url.endsWith('.exe')) return new Response(inhalt);
    return new Response('nicht da', { status: 404 });
  }) as (url: string) => Promise<Response>;

describe('Updates am PC (#1961)', () => {
  it('vergleicht Versionen numerisch, Vorabversionen vor der fertigen', () => {
    assert.equal(vergleiche('0.353.10', '0.353.9'), 1);
    assert.equal(vergleiche('v1.0.0', '1.0.0'), 0);
    assert.equal(vergleiche('1.0.0-rc.1', '1.0.0'), -1);
    assert.equal(vergleiche('1.0.0', '1.0.0-vorher'), 1);
    assert.equal(vergleiche('0.9.0', '0.10.0'), -1);
  });

  it('liest fassungen.ini (Abschnitt, Leerzeichen, BOM) und ohne Datei leer', async () => {
    writeFileSync(join(ordner, 'fassungen.ini'), '﻿[Ablago]\r\naktuell=0.353.0\r\nvorige = 0.352.0\r\nnaechste=\r\n; Kommentar\r\n');
    assert.deepEqual(await liesFassungen(ordner), { aktuell: '0.353.0', vorige: '0.352.0', naechste: '' });
    assert.deepEqual(await liesFassungen(join(ordner, 'gibt-es-nicht')), {});
  });

  it('liest die eigene Fassung aus fassung.json, ohne sie null', async () => {
    writeFileSync(join(ordner, 'fassung.json'), JSON.stringify({ version: '0.353.0', commit: 'abc1234' }));
    assert.deepEqual(await eigeneFassung(ordner), { version: '0.353.0', commit: 'abc1234', gebaut: undefined });
    assert.equal(await eigeneFassung(join(ordner, 'leer')), null);
  });

  it('findet eine neuere Version mit Installer und Prüfsumme', async () => {
    const a = await suche('0.353.0', {}, { abruf: abrufVon(release('0.354.0')) });
    assert.equal(a?.version, '0.354.0');
    assert.match(a!.installer, /Ablago-Setup-0\.354\.0\.exe$/);
    assert.equal(a!.pruefsumme, summe);
  });

  it('kein Angebot: gleich alt, älter, ohne Installer, schon fehlgeschlagen oder schon als nächste installiert', async () => {
    assert.equal(await suche('0.354.0', {}, { abruf: abrufVon(release('0.354.0')) }), null);
    assert.equal(await suche('0.355.0', {}, { abruf: abrufVon(release('0.354.0')) }), null);
    assert.equal(await suche('0.353.0', {}, { abruf: abrufVon(release('0.354.0', false)) }), null);
    assert.equal(await suche('0.353.0', { fehlgeschlagen: '0.354.0' }, { abruf: abrufVon(release('0.354.0')) }), null);
    assert.equal(await suche('0.353.0', { naechste: '0.354.0' }, { abruf: abrufVon(release('0.354.0')) }), null);
  });

  it('nur https oder 127.0.0.1 als Quelle und für Anhänge', async () => {
    await assert.rejects(
      suche('0.353.0', {}, { quelle: 'http://example.org/latest', abruf: abrufVon(release('0.354.0')) }),
      /nicht erlaubt/,
    );
    const fremd = release('0.354.0');
    fremd.assets[0].browser_download_url = 'http://example.org/Ablago-Setup-0.354.0.exe';
    assert.equal(await suche('0.353.0', {}, { abruf: abrufVon(fremd) }), null);
    const lokal = await suche('0.353.0', {}, { quelle: 'http://127.0.0.1:9/latest', abruf: abrufVon(release('0.354.0')) });
    assert.equal(lokal?.version, '0.354.0');
  });

  it('lädt den Installer und behält ihn nur mit passender Prüfsumme', async () => {
    const a = (await suche('0.353.0', {}, { abruf: abrufVon(release('0.354.0')) }))!;
    const ziel = join(ordner, 'updates');
    const datei = await lade(a, ziel, abrufVon(release('0.354.0')));
    assert.deepEqual(readFileSync(datei), installer);
    await assert.rejects(lade(a, join(ordner, 'falsch'), abrufVon(release('0.354.0'), undefined, Buffer.from('anders'))), /Prüfsumme/);
    assert.equal(existsSync(join(ordner, 'falsch', 'Ablago-Setup-0.354.0.exe')), false);
    assert.equal(existsSync(join(ordner, 'falsch', 'Ablago-Setup-0.354.0.exe.teil')), false);
  });

  it('Signatur: ohne signierte Installation genügt die Prüfsumme, sonst derselbe Unterzeichner', async () => {
    const unsigniert = async () => ({ gueltig: false, von: '' });
    await pruefeSignatur('neu.exe', ordner, unsigniert);
    const signiert = (neu: { gueltig: boolean; von: string }) => async (datei: string) =>
      datei.endsWith('Ablago.exe') ? { gueltig: true, von: 'CN=SignPath Foundation' } : neu;
    await pruefeSignatur('neu.exe', ordner, signiert({ gueltig: true, von: 'CN=SignPath Foundation' }));
    await assert.rejects(pruefeSignatur('neu.exe', ordner, signiert({ gueltig: false, von: '' })), /Signatur/);
    await assert.rejects(pruefeSignatur('neu.exe', ordner, signiert({ gueltig: true, von: 'CN=Jemand anderes' })), /Signatur/);
  });
});
