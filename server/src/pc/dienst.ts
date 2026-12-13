/**
 * Ablago als Windows-Dienst („Als Server im Netz“, #1962). Der Dienst (deploy/windows/starter/Dienst.cs) startet den
 * Starter mit ABLAGO_PC_BETRIEB=server. Anders als am PC:
 *
 * - normale Konten und der Einrichtungsassistent (kein Konto „Ich“, kein Einmal-Link, keine Zugriffsstufen),
 * - Datenbank mitgeliefert (wie am PC) oder eine eigene PostgreSQL-Verbindung aus `server.json`,
 * - Ablago selbst nur auf 127.0.0.1; davor nimmt der Starter HTTPS aus dem Netz an (`starteHttps`) und reicht die
 *   Anfragen samt WebSocket weiter, mit X-Forwarded-For/-Proto/-Host (Ablago vertraut 127.0.0.1 ohnehin).
 *
 *   <Daten>\server.json        { "port": 8443, "datenbank": "postgres://…" (optional) }
 *   <Daten>\tls\ablago.pfx     Zertifikat mit Schlüssel (der Installer legt ein selbst signiertes an; austauschbar)
 *   <Daten>\tls\passwort.txt   Kennwort der PFX-Datei
 */
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { request, type IncomingMessage } from 'node:http';
import { createServer, type Server } from 'node:https';
import { connect, type Socket } from 'node:net';
import { join } from 'node:path';

export interface ServerEinstellungen {
  /** Port für HTTPS im Netz. */
  port: number;
  /** Eigene Datenbank (postgres://…); ohne: die mitgelieferte. */
  datenbank: string | null;
}

const HTTPS_PORT = 8443;

export async function liesServerEinstellungen(daten: string): Promise<ServerEinstellungen> {
  let x: { port?: unknown; datenbank?: unknown } = {};
  try {
    x = JSON.parse((await readFile(join(daten, 'server.json'), 'utf8')).replace(/^﻿/, '')) as typeof x;
  } catch {
    // keine oder unlesbare server.json: Vorgaben
  }
  const port = Number(x.port);
  const db = typeof x.datenbank === 'string' ? x.datenbank.trim() : '';
  return {
    port: Number.isInteger(port) && port > 0 && port < 65_536 ? port : HTTPS_PORT,
    datenbank: /^postgres(ql)?:\/\//.test(db) ? db : null,
  };
}

export interface Zertifikat {
  pfx: Buffer;
  passphrase: string;
}

/** Zertifikat aus <Daten>\tls; null, wenn keins da ist. */
export function liesZertifikat(daten: string): Zertifikat | null {
  try {
    return {
      pfx: readFileSync(join(daten, 'tls', 'ablago.pfx')),
      passphrase: readFileSync(join(daten, 'tls', 'passwort.txt'), 'utf8').trim(),
    };
  } catch {
    return null;
  }
}

const SPRUNG = new Set(['connection', 'keep-alive', 'proxy-connection', 'transfer-encoding', 'upgrade', 'te', 'trailer']);

function weiterKoepfe(a: IncomingMessage, ziel: string): Record<string, string | string[]> {
  const k: Record<string, string | string[]> = {};
  for (const [n, v] of Object.entries(a.headers)) if (v !== undefined && !SPRUNG.has(n)) k[n] = v;
  k['x-forwarded-for'] = a.socket.remoteAddress ?? '';
  k['x-forwarded-proto'] = 'https';
  if (a.headers.host) k['x-forwarded-host'] = a.headers.host;
  k.host = ziel;
  return k;
}

/**
 * HTTPS auf `port` (alle Adressen) annehmen und an Ablago auf 127.0.0.1:`ziel()` weiterreichen. `ziel` fragt den
 * Port je Anfrage ab – nach einem Neustart von Ablago kann er wechseln.
 */
export function starteHttps(z: Zertifikat, port: number, ziel: () => number, host = '0.0.0.0'): Promise<Server> {
  const s = createServer({ pfx: z.pfx, passphrase: z.passphrase, minVersion: 'TLSv1.2' }, (a, b) => {
    const p = ziel();
    const weiter = request(
      { host: '127.0.0.1', port: p, method: a.method, path: a.url, headers: weiterKoepfe(a, `127.0.0.1:${p}`) },
      (r) => {
        const k = { ...r.headers };
        for (const n of SPRUNG) delete k[n];
        b.writeHead(r.statusCode ?? 502, k);
        r.pipe(b);
      },
    );
    weiter.on('error', () => {
      if (!b.headersSent) b.writeHead(502, { 'content-type': 'text/plain; charset=utf-8' });
      b.end('Ablago ist gerade nicht erreichbar.');
    });
    a.pipe(weiter);
  });
  // WebSocket (und jedes andere Upgrade): die Kopfzeilen neu schreiben, danach Bytes durchreichen.
  s.on('upgrade', (a: IncomingMessage, sock: Socket, kopf: Buffer) => {
    const p = ziel();
    const zu = connect(p, '127.0.0.1', () => {
      const k = weiterKoepfe(a, `127.0.0.1:${p}`);
      k.connection = 'Upgrade';
      k.upgrade = a.headers.upgrade ?? 'websocket';
      const zeilen = [
        `${a.method} ${a.url} HTTP/1.1`,
        ...Object.entries(k).flatMap(([n, v]) => (Array.isArray(v) ? v : [v]).map((w) => `${n}: ${w}`)),
      ];
      zu.write(`${zeilen.join('\r\n')}\r\n\r\n`);
      if (kopf.length) zu.write(kopf);
      zu.pipe(sock);
      sock.pipe(zu);
    });
    const schliesse = () => {
      sock.destroy();
      zu.destroy();
    };
    for (const e of ['error', 'close'] as const) {
      zu.on(e, schliesse);
      sock.on(e, schliesse);
    }
  });
  return new Promise((ok, nein) => {
    s.once('error', nein);
    s.listen(port, host, () => {
      s.off('error', nein);
      ok(s);
    });
  });
}
