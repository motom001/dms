/**
 * Windows-Grundlage (#1959): Werkzeugnamen mit Pfad und Endung, Beenden ohne Linux-Signale, Wiederholungen bei
 * Dateisperren. Läuft auf jedem System; was Windows selbst braucht, prüft die CI auf windows-latest.
 */
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { describe, it } from 'node:test';
import { trotzSperre } from '../src/grundlagen/dateisystem';
import { BEENDEN_NACHRICHT, beimBeenden, bitteBeenden, selbstBeenden } from '../src/prozesse/beenden';
import { programmName } from '../src/prozesse/werkzeuggrenzen';
import { dienstAdresse } from '../src/prozesse/werkzeugprotokoll';

describe('Windows-Grundlage (#1959): Werkzeugnamen', () => {
  it('unter Windows nach / und \\ getrennt, ohne .exe; sonst nur nach /', () => {
    assert.equal(programmName('C:\\Programme\\Ablago\\qpdf.exe', true), 'qpdf');
    assert.equal(programmName('D:/werkzeuge/poppler/pdftoppm.EXE', true), 'pdftoppm');
    assert.equal(programmName('pdftotext', true), 'pdftotext');
    assert.equal(programmName('/usr/bin/qpdf', false), 'qpdf');
    // Unter Linux ist ein Backslash ein gewöhnliches Zeichen im Namen.
    assert.equal(programmName('a\\qpdf.exe', false), 'a\\qpdf.exe');
  });
});

describe('Windows-Grundlage (#1959): Werkzeugdienst über eine Named Pipe', () => {
  it('unter Windows eine Pipe aus dem Pfad, fest je Pfad; unter Linux der Socket selbst', () => {
    const a = dienstAdresse('C:\\Ablago\\werkzeuge.sock', true);
    assert.match(a, /^\\\\\.\\pipe\\ablago-werkzeuge-[0-9a-f]{16}$/);
    assert.equal(dienstAdresse('C:\\Ablago\\werkzeuge.sock', true), a);
    assert.notEqual(dienstAdresse('D:\\anders.sock', true), a);
    assert.equal(dienstAdresse('\\\\.\\pipe\\eigene', true), '\\\\.\\pipe\\eigene');
    assert.equal(dienstAdresse('/run/ablago/werkzeuge.sock', false), '/run/ablago/werkzeuge.sock');
  });
});

describe('Windows-Grundlage (#1959): Beenden ohne Linux-Signale', () => {
  const kind = (connected: boolean) => {
    const k = { connected, gesendet: [] as unknown[], signale: [] as unknown[] };
    return Object.assign(k, { send: (m: unknown) => k.gesendet.push(m), kill: (s?: NodeJS.Signals) => k.signale.push(s) });
  };

  it('bitteBeenden: unter Windows per IPC, ohne Verbindung oder unter Linux mit SIGTERM', () => {
    const w = kind(true);
    bitteBeenden(w, 'win32');
    assert.deepEqual([w.gesendet, w.signale], [[BEENDEN_NACHRICHT], []]);
    const ohne = kind(false);
    bitteBeenden(ohne, 'win32');
    assert.deepEqual(ohne.signale, ['SIGTERM']);
    const l = kind(true);
    bitteBeenden(l, 'linux');
    assert.deepEqual([l.gesendet, l.signale], [[], ['SIGTERM']]);
  });

  it('beimBeenden: SIGTERM, SIGINT, unter Windows SIGBREAK und die IPC-Nachricht – andere Nachrichten nicht', () => {
    for (const platform of ['win32', 'linux'] as const) {
      const p = Object.assign(new EventEmitter(), { platform });
      let n = 0;
      beimBeenden(() => n++, p as unknown as NodeJS.Process);
      p.emit('SIGTERM');
      p.emit('SIGINT');
      p.emit('SIGBREAK');
      p.emit('message', { ablago: 'anders' });
      p.emit('message', { dms: 'kanal', ablago: 'beenden' });
      assert.equal(n, platform === 'win32' ? 4 : 3, platform);
    }
  });

  it('selbstBeenden: unter Windows als Ereignis (process.kill beendete sofort), sonst SIGTERM an sich selbst', () => {
    const ereignisse: unknown[] = [];
    const signale: unknown[] = [];
    const p = (platform: NodeJS.Platform) => ({
      platform,
      pid: 7,
      emit: (e: string) => ereignisse.push(e),
      kill: (pid: number, s: string) => signale.push([pid, s]),
    });
    selbstBeenden(p('win32') as unknown as NodeJS.Process);
    selbstBeenden(p('linux') as unknown as NodeJS.Process);
    assert.deepEqual(ereignisse, ['SIGTERM']);
    assert.deepEqual(signale, [[7, 'SIGTERM']]);
  });
});

describe('Windows-Grundlage (#1959): Dateisperren', () => {
  const fehler = (code: string) => Object.assign(new Error(code), { code });

  it('wiederholt bei EPERM, EBUSY und EACCES, bis es geht', async () => {
    let n = 0;
    const r = await trotzSperre(
      async () => {
        n++;
        if (n < 3) throw fehler(n === 1 ? 'EPERM' : 'EBUSY');
        return 'ok';
      },
      { immer: true, pauseMs: 1 },
    );
    assert.deepEqual([r, n], ['ok', 3]);
  });

  it('andere Fehler sofort, eine bleibende Sperre nach den Versuchen', async () => {
    let n = 0;
    await assert.rejects(
      trotzSperre(
        async () => {
          n++;
          throw fehler('ENOENT');
        },
        { immer: true, pauseMs: 1 },
      ),
      { code: 'ENOENT' },
    );
    assert.equal(n, 1);
    n = 0;
    await assert.rejects(
      trotzSperre(
        async () => {
          n++;
          throw fehler('EACCES');
        },
        { immer: true, pauseMs: 1, versuche: 4 },
      ),
      { code: 'EACCES' },
    );
    assert.equal(n, 4);
  });
});
