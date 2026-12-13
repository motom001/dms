#!/usr/bin/env node
/**
 * Update-Quelle für die Probe des Installers (#1961): spielt auf 127.0.0.1 das GitHub-Release „Latest“ nach, mit dem
 * Installer und seiner Prüfsumme aus einem Ordner. Ablago findet sie über ABLAGO_PC_UPDATE_QUELLE.
 *
 *   node deploy/windows/update-quelle.mjs <Ordner mit Ablago-Setup-<Version>.exe(.sha256)> <Version> <Port>
 */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';

const [ordner, version, port] = process.argv.slice(2);
if (!ordner || !version || !port) {
  console.error('Aufruf: update-quelle.mjs <Ordner> <Version> <Port>');
  process.exit(2);
}
const basis = `http://127.0.0.1:${port}`;
const name = `Ablago-Setup-${version}.exe`;
for (const n of [name, `${name}.sha256`]) if (!existsSync(join(ordner, n))) throw new Error(`${n} fehlt in ${ordner}`);

createServer((anfrage, antwort) => {
  const pfad = new URL(anfrage.url ?? '/', basis).pathname;
  console.log(`${anfrage.method} ${pfad}`);
  if (pfad === '/latest') {
    antwort.setHeader('content-type', 'application/json');
    return antwort.end(
      JSON.stringify({
        tag_name: `v${version}`,
        assets: [name, `${name}.sha256`].map((n) => ({ name: n, browser_download_url: `${basis}/${n}` })),
      }),
    );
  }
  const datei = join(ordner, pfad.slice(1));
  if (pfad.startsWith('/Ablago-Setup-') && !pfad.includes('..') && existsSync(datei)) {
    antwort.setHeader('content-length', statSync(datei).size);
    return createReadStream(datei).pipe(antwort);
  }
  antwort.statusCode = 404;
  antwort.end();
}).listen(Number(port), '127.0.0.1', () => console.log(`Update-Quelle unter ${basis}/latest (Version ${version})`));
