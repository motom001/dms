#!/usr/bin/env node
/**
 * Source-Maps und Abhängigkeiten im Image (#1399):
 *
 *   node quellkarten-pruefen.mjs [app-ordner]   (Vorgabe /app)
 *
 * 1. Jede Source-Map in server/dist führt auf TypeScript-Quellen (../src/…ts), ohne eingebetteten Quelltext
 *    (sourcesContent), der Worker des Paket-Läufers auf @basis-app/packages. Stacktraces mit --enable-source-maps zeigen so weiter Datei und Zeile.
 * 2. In node_modules liegen keine Source-Maps und Typdeklarationen mehr (deploy/image/abhaengigkeiten-verschlanken.sh),
 *    die Lizenzdateien von pdf-lib aber schon.
 * Läuft im gebauten Image (Workflow „Prüfen und Image bauen“, image-probe). Nur node, keine Abhängigkeiten.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { SourceMap } from 'node:module';
import { join } from 'node:path';

const app = process.argv[2] ?? '/app';
const dist = join(app, 'server', 'dist');
const fehler = [];

/** Bündel ohne eigenen Code (#2499): Der Worker des Paket-Läufers ist nur der Import aus @basis-app/packages, dessen Dateien JavaScript sind. */
const AUS_BASIS_APP = new Set(['arbeiter.mjs.map']);

const karten = readdirSync(dist).filter((n) => n.endsWith('.map'));
if (karten.length === 0) fehler.push(`keine Source-Maps in ${dist}`);
for (const name of karten) {
  const karte = JSON.parse(readFileSync(join(dist, name), 'utf8'));
  if (karte.sourcesContent) fehler.push(`${name}: enthält sourcesContent`);
  if (AUS_BASIS_APP.has(name)) {
    if (!karte.sources.some((q) => q.includes('node_modules/@basis-app/packages/dist/')))
      fehler.push(`${name}: keine Quellen aus @basis-app/packages`);
    continue;
  }
  const eigene = karte.sources.filter((q) => /^(\.\.\/)+(src|shared\/src)\/.*\.ts$/.test(q));
  if (eigene.length === 0) fehler.push(`${name}: keine TypeScript-Quellen unter src/`);
  // Stellen ab der Mitte des Bündels zurückführen (davor stehen oft eingebundene JSON-Dateien): Eine muss auf eine
  // Zeile einer .ts-Datei zeigen.
  const karteObj = new SourceMap(karte);
  const code = readFileSync(join(dist, name.slice(0, -'.map'.length)), 'utf8').split('\n');
  const ts = code.slice(Math.floor(code.length / 2)).some((z, i) => {
    const t = karteObj.findEntry(Math.floor(code.length / 2) + i, Math.max(0, z.search(/\S/)));
    return t.originalSource?.endsWith('.ts') && t.originalLine >= 0;
  });
  if (!ts) fehler.push(`${name}: keine Stelle der zweiten Hälfte führt auf eine TypeScript-Zeile`);
}

const reste = [];
const durchsuche = (ordner) => {
  for (const e of readdirSync(ordner, { withFileTypes: true })) {
    const pfad = join(ordner, e.name);
    if (e.isDirectory()) durchsuche(pfad);
    else if (/\.(map|d\.ts|d\.cts|d\.mts)$/.test(e.name)) reste.push(pfad);
  }
};
durchsuche(join(app, 'node_modules'));
if (reste.length) fehler.push(`${reste.length} Source-Maps/Typdeklarationen in node_modules, z. B. ${reste[0]}`);
for (const lizenz of ['pdf-lib/LICENSE.md', '@pdf-lib/standard-fonts/LICENSE.md', '@pdf-lib/upng/LICENSE']) {
  if (!existsSync(join(app, 'node_modules', lizenz))) fehler.push(`Lizenzdatei fehlt: node_modules/${lizenz}`);
}

if (fehler.length) {
  for (const f of fehler) console.log(`::error::${f}`);
  process.exit(1);
}
console.log(
  `Source-Maps: ${karten.length} in server/dist, ohne Quelltext, führen auf TypeScript bzw. @basis-app/packages; node_modules ohne Maps und Typen`,
);
