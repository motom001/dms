#!/usr/bin/env node
/**
 * Probe für Ablago als Programm auf dem PC (#1960), in der Windows-CI und lokal: startet den Starter
 * (server/dist/starter.js) wie das Taskleisten-Symbol, wartet auf „bereit“ und prüft über HTTP:
 *
 *   - „Öffnen“ während des Starts: Startseite im Browser (#2484), Stand und Einmal-Link nur mit dem Wert hinter #
 *   - Einmal-Link meldet das Konto „Ich“ an, ein zweites Mal nicht
 *   - fremder `Host` (DNS-Rebinding) → 421, Anmelden mit Passwort in Stufe 1 → 403
 *   - optional (PC_PROBE_FREMD): ein Skript, das als anderer Windows-Benutzer Einmal-Link und Anmeldung versucht
 *   - „beenden“ beendet Ablago und PostgreSQL geordnet
 *
 * Aufruf: node deploy/windows/pc-probe.mjs  (Umgebung: ABLAGO_PC_PGBIN = Ordner mit initdb/pg_ctl, optional
 * ABLAGO_PC_DATEN, PC_PROBE_FREMD = Befehl, der die Prüfung als anderer Benutzer ausführt und JSON ausgibt,
 * PC_PROBE_PROGRAMM = Ordner einer installierten Fassung, #1961).
 */
import { spawn, spawnSync } from 'node:child_process';
import { request } from 'node:http';
import { createInterface } from 'node:readline';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WURZEL = fileURLToPath(new URL('../..', import.meta.url));
const fehler = [];
const pruefe = (ok, text) => {
  console.log(`${ok ? '✔' : '✖'} ${text}`);
  if (!ok) fehler.push(text);
};

// PC_PROBE_PROGRAMM (#1961): eine installierte Fassung prüfen – mit ihrem Node.js, ihrem PostgreSQL und ohne Updater.
const PROGRAMM = process.env.PC_PROBE_PROGRAMM;
const k = spawn(
  PROGRAMM ? join(PROGRAMM, 'node', 'node.exe') : process.execPath,
  [PROGRAMM ? join(PROGRAMM, 'server', 'dist', 'starter.js') : `${WURZEL}server/dist/starter.js`],
  {
    env: {
      ...process.env,
      ABLAGO_PC_NICHT_OEFFNEN: '1',
      ...(PROGRAMM ? { ABLAGO_PC_PGBIN: '', ABLAGO_PC_UPDATE: 'aus' } : {}),
    },
    stdio: ['pipe', 'pipe', 'inherit'],
  },
);
const warteSchlange = [];
const nachrichten = [];
createInterface({ input: k.stdout }).on('line', (z) => {
  let n;
  try {
    n = JSON.parse(z);
  } catch {
    return console.log(`  (Starter) ${z}`);
  }
  console.log(`  ← ${JSON.stringify(n)}`);
  nachrichten.push(n);
  for (const w of [...warteSchlange]) if (w.art === n.art || n.art === 'fehler') w.ok(n);
});
const warte = (art, ms) =>
  new Promise((ok, nein) => {
    const da = nachrichten.find((n) => n.art === art);
    if (da) return ok(da);
    const w = {
      art,
      ok: (n) => (
        clearTimeout(uhr),
        warteSchlange.splice(warteSchlange.indexOf(w), 1),
        n.art === 'fehler' ? nein(new Error(n.text)) : ok(n)
      ),
    };
    const uhr = setTimeout(() => nein(new Error(`kein „${art}“ nach ${ms / 1000} s`)), ms);
    warteSchlange.push(w);
  });
const befehl = (b) => k.stdin.write(`${b}\n`);

/** HTTP mit frei wählbarem Host-Kopf (fetch erlaubt ihn nicht). */
function http(url, { method = 'GET', headers = {}, body } = {}) {
  return new Promise((ok, nein) => {
    const r = request(url, { method, headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...headers } }, (a) => {
      let text = '';
      a.on('data', (d) => (text += d));
      a.on('end', () => ok({ status: a.statusCode, headers: a.headers, text }));
    });
    r.on('error', nein);
    if (body) r.write(JSON.stringify(body));
    r.end();
  });
}

/** Startseite (#2484) wie im Browser verfolgen: alle Stände, bis Ablago bereit ist. */
function verfolge(url, headers) {
  return new Promise((ok, nein) => {
    const staende = [];
    let rest = '';
    const r = request(url, { headers }, (a) => {
      a.on('error', nein);
      a.on('end', () => nein(new Error('Startseite endet vor „bereit“')));
      a.on('data', (d) => {
        const zeilen = (rest + d).split('\n');
        rest = zeilen.pop();
        staende.push(...zeilen.map((z) => JSON.parse(z)));
        if (staende.at(-1)?.zustand === 'bereit') {
          r.destroy();
          ok(staende);
        }
      });
    });
    r.on('error', nein);
    r.end();
  });
}

async function pruefeStartseite() {
  await warte('schritt', 60_000);
  befehl('oeffnen');
  const { adresse } = await warte('oeffnen', 10_000);
  nachrichten.splice(
    nachrichten.findIndex((n) => n.art === 'oeffnen'),
    1,
  );
  const [seite, wert] = adresse.split('/#');
  const kopf = { 'x-ablago-start': wert };
  pruefe(/^http:\/\/127\.0\.0\.1:\d+$/.test(seite) && wert?.length >= 40, 'Startseite schon während des Starts');
  pruefe((await http(`${seite}/`)).status === 200, 'Startseite antwortet');
  pruefe((await http(`${seite}/`, { headers: { host: 'ablago.boese.example' } })).status === 421, 'Startseite: fremder Host abgewiesen');
  pruefe((await http(`${seite}/stand`)).status === 403, 'Startseite: Stand nur mit dem Wert');
  pruefe((await http(`${seite}/weiter`, { method: 'POST' })).status === 403, 'Startseite: Einmal-Link nur mit dem Wert');
  const staende = await verfolge(`${seite}/stand`, kopf);
  pruefe(staende.length > 1, `Startseite zeigt den Fortschritt (${staende.length} Stände)`);
  const link = JSON.parse((await http(`${seite}/weiter`, { method: 'POST', headers: kopf })).text).adresse;
  pruefe(link?.includes('/pc/anmelden#'), 'Startseite geht mit dem Einmal-Link weiter');
  pruefe(
    (await http(`${seite}/weiter`, { method: 'POST', headers: kopf })).status === 403,
    'Startseite: derselbe Wert ein zweites Mal abgewiesen',
  );
}

try {
  await pruefeStartseite();
  const bereit = await warte('bereit', 240_000);
  pruefe(bereit.stufe === 1, `bereit unter ${bereit.adresse}, Zugriffsstufe 1`);
  const basis = bereit.adresse;
  befehl('oeffnen');
  const { adresse: link } = await warte('oeffnen', 10_000);
  const wert = link.split('#')[1];
  pruefe(link.startsWith(`${basis}/pc/anmelden#`) && wert?.length >= 40, 'Einmal-Link mit Wert hinter #');

  const x = { 'x-dms': '1' };
  const a = await http(`${basis}/api/pc/anmelden`, { method: 'POST', headers: x, body: { wert } });
  pruefe(a.status === 200, `Einmal-Link meldet an (${a.status} ${a.status === 200 ? '' : a.text.slice(0, 300)})`);
  const cookie = [].concat(a.headers['set-cookie'] ?? [])[0]?.split(';')[0] ?? '';
  const status = JSON.parse((await http(`${basis}/api/konto/status`, { headers: { cookie } })).text);
  pruefe(status.benutzer?.name === 'Ich' && status.pc?.stufe === 1, `angemeldet als „${status.benutzer?.name}“`);
  const nochmal = await http(`${basis}/api/pc/anmelden`, { method: 'POST', headers: x, body: { wert } });
  pruefe(nochmal.status === 410, `derselbe Link ein zweites Mal: ${nochmal.status}`);
  const fremd = await http(`${basis}/api/gesundheit`, { headers: { host: 'ablago.boese.example' } });
  pruefe(fremd.status === 421, `fremder Host (DNS-Rebinding): ${fremd.status}`);
  const pw = await http(`${basis}/api/konto/anmelden`, {
    method: 'POST',
    headers: x,
    body: { email: 'x@example.org', passwort: 'irgendein-passwort' },
  });
  pruefe(pw.status === 403, `Anmelden mit Passwort in Stufe 1: ${pw.status}`);
  const ohne = await http(`${basis}/api/pc/anmelden`, { method: 'POST', body: { wert: 'x'.repeat(43) } });
  pruefe(ohne.status === 403, `ohne x-dms (fremde Seite, CSRF): ${ohne.status}`);

  if (process.env.PC_PROBE_FREMD) {
    // Ein frischer Link liegt bereit – der andere Benutzer darf ihn trotzdem nicht lesen können.
    befehl('oeffnen');
    nachrichten.splice(
      nachrichten.findIndex((n) => n.art === 'oeffnen'),
      1,
    );
    await warte('oeffnen', 10_000);
    const r = spawnSync(process.env.PC_PROBE_FREMD, { shell: true, encoding: 'utf8', env: { ...process.env, PC_PROBE_BASIS: basis } });
    console.log(r.stdout, r.stderr);
    const ergebnis = JSON.parse((r.stdout.trim().split('\n').at(-1) || '{}').replace(/^\uFEFF/, ''));
    pruefe(ergebnis.linkLesbar === false, `anderer Windows-Benutzer liest den Einmal-Link nicht (${ergebnis.linkFehler ?? '?'})`);
    pruefe(ergebnis.passwort === 403, `anderer Windows-Benutzer: Anmelden mit Passwort ${ergebnis.passwort}`);
    pruefe(ergebnis.geraten === 410, `anderer Windows-Benutzer: geratener Link ${ergebnis.geraten}`);
    pruefe(ergebnis.status === null, 'anderer Windows-Benutzer ist nicht angemeldet');
  }
} catch (e) {
  pruefe(false, e.message);
} finally {
  befehl('beenden');
  await warte('beendet', 90_000).catch((e) => pruefe(false, e.message));
  const code = await new Promise((ok) => (k.exitCode !== null ? ok(k.exitCode) : k.once('exit', ok)));
  pruefe(code === 0, `Starter beendet mit Code ${code}`);
}
console.log(fehler.length ? `\n${fehler.length} Prüfung(en) gescheitert.` : '\nAlle Prüfungen bestanden.');
process.exit(fehler.length ? 1 : 0);
