/**
 * Netzsperre der Dokumentwerkzeuge (#1448): deploy/image/ohne-netz.c übersetzen (wenn ein C-Compiler da ist) und
 * prüfen, dass ein Programm darunter keine Netz-Sockets öffnen kann, lokale Sockets aber schon. Im Image prüft
 * .github/werkzeuge/werkzeuge-pruefen.mjs dasselbe über den Werkzeugdienst, auf amd64 und arm64.
 */
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const QUELLE = fileURLToPath(new URL('../../deploy/image/ohne-netz.c', import.meta.url));
const cc = ['cc', 'gcc'].find((c) => spawnSync(c, ['--version']).status === 0);
const passend = process.platform === 'linux' && (process.arch === 'x64' || process.arch === 'arm64');

describe('ohne-netz (#1448)', { skip: !cc || !passend ? 'kein C-Compiler oder nicht Linux amd64/arm64' : false }, () => {
  let dir: string;
  let prog: string;
  before(() => {
    dir = mkdtempSync(join(tmpdir(), 'dms-ohne-netz-'));
    prog = join(dir, 'ohne-netz');
    execFileSync(cc!, ['-O2', '-Wall', '-Wextra', '-Werror', '-o', prog, QUELLE]);
  });
  after(() => rmSync(dir, { recursive: true, force: true }));

  it('ohne Filter: Netz offen; mit Filter: gesperrt, lokale Sockets gehen', () => {
    assert.equal(spawnSync(prog, ['--pruefen'], { encoding: 'utf8' }).stdout.trim(), 'netz:offen unix:ja');
    const r = spawnSync(prog, ['/bin/sh', '-c', `"${prog}" --pruefen`], { encoding: 'utf8' });
    assert.equal(r.stdout.trim(), 'netz:gesperrt unix:ja');
    assert.equal(r.status, 0);
  });

  it('Programm unter dem Filter: connect scheitert mit EACCES, Dateien gehen', () => {
    const skript =
      "require('fs').writeFileSync(process.argv[1], 'x');" +
      "require('net').connect(9, '192.0.2.1').on('error', (e) => { console.log(e.code); process.exit(0); });";
    const r = spawnSync(prog, [process.execPath, '-e', skript, join(dir, 'datei')], { encoding: 'utf8', timeout: 10_000 });
    assert.equal(r.stdout.trim(), 'EACCES', r.stderr);
  });

  it('Aufruf ohne Programm: Code 2; fehlendes Programm: 127', () => {
    assert.equal(spawnSync(prog, []).status, 2);
    assert.equal(spawnSync(prog, ['/gibt/es/nicht']).status, 127);
  });
});
