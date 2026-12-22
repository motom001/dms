/**
 * Rauchtests lokal mit einem Befehl (#1779): baut Ablago als Testbau, startet es frisch (eigene Datenwurzel, eigene
 * Datenbank, ein Prozess wie in der CI), holt Playwright mit Chromium, falls es fehlt, und startet einen Bereich oder
 * alle. Danach wird Ablago beendet.
 *
 *   npm run rauchtest                         alle Bereiche (dauert wie in der CI eine Viertelstunde und mehr)
 *   npm run rauchtest -- werkbank-post        ein Bereich unter web/rauchtest/bereiche/ (Sekunden bis Minuten)
 *   npm run rauchtest -- werkbank-post --ohne-bau   ohne neuen Bau (schneller, wenn sich nur Tests geändert haben)
 *   RAUCHTEST_GRUPPE=handy npm run rauchtest  eine Gruppe wie in der CI (ablauf, bausteine, handy; #1752)
 *
 * Braucht ein PostgreSQL, in dem die Rolle Datenbanken anlegen darf (Entwicklerhandbuch → Loslegen):
 * DB_HOST (Vorgabe localhost), DB_BENUTZER (dms), DB_PASSWORT (dms). Jeder Lauf nimmt eine neue Datenbank
 * `dms_rauchtest_<zeit>` – alte lassen sich mit `dropdb` aufräumen. Fehlerbilder landen in rauchtest-fehler/.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, openSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WURZEL = fileURLToPath(new URL('../../', import.meta.url));
const HIER = fileURLToPath(new URL('./', import.meta.url));
const args = process.argv.slice(2);
const ohneBau = args.includes('--ohne-bau');
const bereich = args.find((a) => !a.startsWith('--'));
const PORT = process.env.PORT || '3100';

// Windows (#1959): npm und npx sind dort .cmd-Dateien, die nur über die Shell starten.
const SHELL = process.platform === 'win32';

function lauf(befehl, argumente, optionen = {}) {
  const r = spawnSync(befehl, argumente, { stdio: 'inherit', cwd: WURZEL, shell: SHELL, ...optionen });
  if (r.status !== 0) {
    console.error(`✖ ${befehl} ${argumente.join(' ')} scheiterte (Code ${r.status}).`);
    process.exit(r.status || 1);
  }
}

let skript = join(HIER, 'rauchtest.mjs');
if (bereich) {
  const datei = bereich.endsWith('.mjs') ? bereich : `${bereich}.mjs`;
  skript = join(HIER, 'bereiche', datei);
  if (!existsSync(skript)) {
    const alle = readdirSync(join(HIER, 'bereiche')).map((d) => d.replace(/\.mjs$/, ''));
    console.error(`✖ Bereich „${bereich}“ gibt es nicht. Vorhanden:\n  ${alle.join('\n  ')}`);
    process.exit(1);
  }
}

if (!ohneBau) {
  console.log('→ Testbau mit Musterseite (VITE_MUSTER=1 npm run build) …');
  lauf('npm', ['run', 'build'], { env: { ...process.env, VITE_MUSTER: '1' } });
}
if (!existsSync(join(HIER, 'node_modules', 'playwright'))) {
  console.log('→ Playwright für die Rauchtests (eigenes Lockfile) …');
  lauf('npm', ['ci', '--no-audit', '--no-fund'], { cwd: HIER });
}
lauf('npx', ['playwright', 'install', 'chromium'], { cwd: HIER });

const daten = mkdtempSync(join(tmpdir(), 'ablago-rauchtest-'));
const eingang = mkdtempSync(join(tmpdir(), 'ablago-rauchtest-eingang-'));
const dbName = `dms_rauchtest_${Date.now()}`;
const umgebung = {
  ...process.env,
  ABLAGO_DATENWURZEL: daten,
  ABLAGO_EINGANG: eingang,
  PORT,
  ABLAGO_VERSION: 'rauchtest',
  ABLAGO_PROZESSE: '1',
  // Testdaten-Erzeuger (#1919): Kern-Beispiele für die Rauchtests.
  ABLAGO_LASTTEST_DATEN: 'ja',
};

console.log(`→ Ablago starten (Port ${PORT}, Daten in ${daten}, Datenbank ${dbName}) …`);
// RAUCHTEST_PROTOKOLL=<datei>: die Ausgabe von Ablago dorthin (die CI unter Windows zeigt sie bei einem Fehler, #1959).
const protokoll = process.env.RAUCHTEST_PROTOKOLL ? openSync(process.env.RAUCHTEST_PROTOKOLL, 'a') : 'ignore';
const ablago = spawn(process.execPath, ['server/dist/index.js'], { cwd: WURZEL, env: umgebung, stdio: ['ignore', protokoll, 'inherit'] });
const beenden = () => ablago.exitCode === null && ablago.kill('SIGTERM');
process.on('exit', beenden);
process.on('SIGINT', () => process.exit(130));

const basis = `http://localhost:${PORT}`;
const bis = Date.now() + 60_000;
for (;;) {
  try {
    // Jede Antwort genügt: Im Einrichtungsmodus (noch ohne Datenbank) meldet Ablago sich, aber nicht „gesund“.
    await fetch(`${basis}/api/gesundheit`);
    break;
  } catch {
    // Ablago startet noch – gleich noch einmal fragen.
  }
  if (ablago.exitCode !== null || Date.now() > bis) {
    console.error('✖ Ablago ist nicht gestartet (siehe Ausgabe oben).');
    process.exit(1);
  }
  await new Promise((ok) => setTimeout(ok, 500));
}

console.log(`→ Rauchtests: ${bereich ?? (process.env.RAUCHTEST_GRUPPE ? `Gruppe ${process.env.RAUCHTEST_GRUPPE}` : 'alle Bereiche')} …`);
const r = spawnSync(process.execPath, [skript, join(WURZEL, 'rauchtest-fehler'), join(WURZEL, 'rauchtest-muster')], {
  cwd: WURZEL,
  stdio: 'inherit',
  env: {
    ...process.env,
    ABLAGO_URL: basis,
    ABLAGO_DATENWURZEL: daten,
    DB_HOST: process.env.DB_HOST || 'localhost',
    DB_PASSWORT: process.env.DB_PASSWORT || 'dms',
    DB_NAME: dbName,
  },
});
process.exit(r.status ?? 1);
