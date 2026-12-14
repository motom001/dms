/**
 * Ablago als Windows-Dienst (#1962): server.json lesen, HTTPS vor Ablago (Anfragen und WebSocket-Upgrade weiterreichen,
 * X-Forwarded-*). Das Zertifikat erzeugt hier openssl (unter Windows der Installer); ohne openssl übersprungen.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type IncomingHttpHeaders } from 'node:http';
import { request } from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { connect } from 'node:tls';
import { after, describe, it } from 'node:test';
import { liesServerEinstellungen, liesZertifikat, starteHttps } from '../src/pc';

const ordner = mkdtempSync(join(tmpdir(), 'ablago-dienst-'));
after(() => rmSync(ordner, { recursive: true, force: true }));

function openssl(): boolean {
  try {
    execFileSync('openssl', ['version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

describe('Ablago als Windows-Dienst (#1962)', () => {
  it('server.json: Vorgaben, Port und eigene Datenbank', async () => {
    assert.deepEqual(await liesServerEinstellungen(join(ordner, 'leer')), { port: 8443, datenbank: null });
    writeFileSync(join(ordner, 'server.json'), '﻿{"port": 9443, "datenbank": " postgres://a:b@db:5432/ablago "}');
    assert.deepEqual(await liesServerEinstellungen(ordner), { port: 9443, datenbank: 'postgres://a:b@db:5432/ablago' });
    writeFileSync(join(ordner, 'server.json'), '{"port": 99999, "datenbank": "mysql://x"}');
    assert.deepEqual(await liesServerEinstellungen(ordner), { port: 8443, datenbank: null });
  });

  it('HTTPS reicht Anfragen und WebSocket an Ablago weiter', { skip: openssl() ? false : 'openssl fehlt' }, async () => {
    const tls = join(ordner, 'tls');
    mkdirSync(tls, { recursive: true });
    execFileSync(
      'openssl',
      [
        'req',
        '-x509',
        '-newkey',
        'rsa:2048',
        '-nodes',
        '-days',
        '1',
        '-subj',
        '/CN=localhost',
        '-addext',
        'subjectAltName=DNS:localhost',
        '-keyout',
        join(tls, 'k.pem'),
        '-out',
        join(tls, 'c.pem'),
      ],
      { stdio: 'ignore' },
    );
    execFileSync(
      'openssl',
      [
        'pkcs12',
        '-export',
        '-inkey',
        join(tls, 'k.pem'),
        '-in',
        join(tls, 'c.pem'),
        '-out',
        join(tls, 'ablago.pfx'),
        '-passout',
        'pass:geheim',
      ],
      { stdio: 'ignore' },
    );
    writeFileSync(join(tls, 'passwort.txt'), 'geheim\n');
    assert.equal(liesZertifikat(join(ordner, 'leer')), null);
    const z = liesZertifikat(ordner)!;

    // Das Testzertifikat als einzige Vertrauensbasis der Gegenseite (statt Prüfung abzuschalten).
    const ca = readFileSync(join(tls, 'c.pem'));
    let gesehen: IncomingHttpHeaders = {};
    let anfrage = '';
    const ablago = createServer((a, b) => {
      gesehen = a.headers;
      anfrage = `${a.method} ${a.url}`;
      b.setHeader('set-cookie', 'sitzung=1; HttpOnly');
      b.setHeader('content-type', 'text/plain');
      b.end('hallo');
    });
    const offen: import('node:stream').Duplex[] = [];
    ablago.on('upgrade', (a, sock) => {
      offen.push(sock);
      sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n');
      sock.on('data', (d) => sock.write(`echo:${d}`));
    });
    await new Promise<void>((ok) => ablago.listen(0, '127.0.0.1', ok));
    const port = (ablago.address() as { port: number }).port;
    const https = await starteHttps(z, 0, () => port, '127.0.0.1');
    const aussen = (https.address() as { port: number }).port;
    try {
      const antwort = await new Promise<{ status: number; text: string; cookie: string[] }>((ok, nein) => {
        const r = request(
          {
            host: '127.0.0.1',
            port: aussen,
            path: '/api/x?y=1',
            method: 'GET',
            ca,
            servername: 'localhost',
            headers: { host: 'ablago.example:8443' },
          },
          (a) => {
            let text = '';
            a.on('data', (d) => (text += d));
            a.on('end', () => ok({ status: a.statusCode!, text, cookie: a.headers['set-cookie'] ?? [] }));
          },
        );
        r.on('error', nein);
        r.end();
      });
      assert.equal(antwort.status, 200);
      assert.equal(antwort.text, 'hallo');
      assert.equal(anfrage, 'GET /api/x?y=1');
      assert.deepEqual(antwort.cookie, ['sitzung=1; HttpOnly']);
      assert.equal(gesehen['x-forwarded-proto'], 'https');
      assert.equal(gesehen['x-forwarded-host'], 'ablago.example:8443');
      assert.equal(gesehen['x-forwarded-for'], '127.0.0.1');
      assert.equal(gesehen.host, `127.0.0.1:${port}`);

      const echo = await new Promise<string>((ok, nein) => {
        const s = connect({ host: '127.0.0.1', port: aussen, ca, servername: 'localhost' }, () => {
          s.write('GET /api/ereignisse HTTP/1.1\r\nHost: ablago.example\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n');
        });
        let alles = '';
        s.on('data', (d) => {
          alles += d.toString();
          if (alles.includes('\r\n\r\n') && !alles.includes('echo:')) s.write('ping');
          if (alles.includes('echo:ping')) {
            s.destroy();
            ok(alles);
          }
        });
        s.on('error', nein);
      });
      assert.match(echo, /^HTTP\/1\.1 101/);
      assert.match(echo, /echo:ping/);
    } finally {
      for (const s of offen) s.destroy();
      https.closeAllConnections();
      ablago.closeAllConnections();
      https.close();
      ablago.close();
    }
  });
});
