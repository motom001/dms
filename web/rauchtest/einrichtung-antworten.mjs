/**
 * Die ganze Einrichtung mit jeder Antwort auf „Wie viel soll Ablago von sich aus tun?“ (#2618). Die übrigen Rauchtests
 * richten Ablago einmal mit den empfohlenen Antworten ein – so blieb unbemerkt, dass „Alles erledigen“ bei „Jetzt
 * einrichten“ scheiterte. Hier bekommt jede Antwort ein eigenes, frisches Ablago (eigene Datenbank, eigene Datenwurzel).
 * Dazu die Rettung: eine in einer älteren Version stecken gebliebene Einrichtung läuft nach dem Update weiter. Und alle
 * Schritte am Handy, auf Deutsch und Englisch (#2587).
 *
 *   npm run build && node web/rauchtest/einrichtung-antworten.mjs [fehlerordner]
 *
 * Braucht nur den Bau und ein PostgreSQL, in dem die Rolle Datenbanken anlegen darf (DB_HOST, DB_BENUTZER, DB_PASSWORT
 * wie bei lokal.mjs) – Ablago startet der Test selbst.
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

// Der Zugang zu PostgreSQL ist der des Servers – die Rauchtests bringen keinen eigenen mit.
const { default: postgres } = createRequire(new URL('../../server/package.json', import.meta.url))('postgres');

const WURZEL = fileURLToPath(new URL('../../', import.meta.url));
const FEHLERORDNER = process.argv[2] ?? 'rauchtest-fehler';
const DB = {
  host: process.env.DB_HOST ?? 'localhost',
  user: process.env.DB_BENUTZER ?? 'dms',
  password: process.env.DB_PASSWORT ?? 'dms',
};
const LENA = { name: 'Lena Becker', email: 'lena@example.org', passwort: 'rauchtest-passwort-1' };

let browser;
before(async () => {
  browser = await chromium.launch();
});
after(() => browser?.close());

/** Ein Befehl an PostgreSQL, außerhalb der Datenbank von Ablago. */
async function sql(befehl) {
  const verbindung = postgres({ ...DB, database: 'postgres', max: 1, onnotice: () => {} });
  try {
    await verbindung.unsafe(befehl);
  } finally {
    await verbindung.end();
  }
}

async function freierPort() {
  const s = createServer().listen(0, '127.0.0.1');
  await once(s, 'listening');
  const { port } = s.address();
  s.close();
  await once(s, 'close');
  return port;
}

/**
 * Frisches Ablago mit angebundener, leerer Datenbank; danach die Seite im Browser an `f`. `mitDatenbank: false`: Die
 * Anbindung fragt der Assistent; `code`: Er fragt auch nach dem Einrichtungscode.
 */
async function mitAblago(name, f, { mitDatenbank = true, code = false, geraet = {} } = {}) {
  const dbName = `dms_antworten_${name}_${Date.now()}`;
  await sql(`CREATE DATABASE ${dbName}`);
  const daten = await mkdtemp(join(tmpdir(), 'ablago-antworten-'));
  const port = await freierPort();
  const basis = `http://localhost:${port}`;
  const ablago = spawn(process.execPath, ['server/dist/index.js'], {
    cwd: WURZEL,
    env: {
      ...process.env,
      ABLAGO_DATENWURZEL: join(daten, 'daten'),
      ABLAGO_EINGANG: join(daten, 'eingang'),
      ...(mitDatenbank
        ? { ABLAGO_DATABASE_URL: `postgres://${DB.user}:${encodeURIComponent(DB.password)}@${DB.host}:5432/${dbName}` }
        : {}),
      ...(code ? { ABLAGO_EINRICHTUNGSCODE: 'immer' } : {}),
      ABLAGO_VERSION: 'rauchtest',
      ABLAGO_PROZESSE: '1',
      PORT: String(port),
    },
    stdio: 'ignore',
  });
  const kontext = await browser.newContext({ viewport: { width: 1366, height: 900 }, locale: 'de-DE', ...geraet });
  const s = await kontext.newPage();
  try {
    await bereit(basis, ablago, mitDatenbank);
    // Ohne Katalog: Die Pakete sind hier nicht das Thema und sollen nicht aus dem Internet kommen.
    await s.route('**/api/einrichtung/pakete/**', (r) => r.fulfill({ status: 502, json: { fehler: 'Katalog im Test aus' } }));
    await f(s, basis, { dbName, daten: join(daten, 'daten') });
  } catch (e) {
    await mkdir(FEHLERORDNER, { recursive: true });
    await s.screenshot({ path: join(FEHLERORDNER, `einrichtung-antworten-${name}.png`), fullPage: true }).catch(() => {});
    throw e;
  } finally {
    await kontext.close();
    if (ablago.exitCode === null) {
      ablago.kill('SIGTERM');
      await once(ablago, 'exit');
    }
    await sql(`DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`);
    await rm(daten, { recursive: true, force: true });
  }
}

async function bereit(basis, ablago, mitDatenbank) {
  const bis = Date.now() + 90_000;
  while (Date.now() < bis) {
    if (ablago.exitCode !== null) throw new Error(`Ablago ist beendet (Code ${ablago.exitCode}).`);
    const ok = await fetch(`${basis}/api/gesundheit`).then(
      // Ohne Datenbank meldet Ablago sich, aber nicht gesund.
      (r) => r.ok || !mitDatenbank,
      () => false,
    );
    if (ok) return;
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('Ablago ist nicht gestartet.');
}

const weiter = (s) => s.getByRole('button', { name: 'Weiter', exact: true }).click();
const ueberschrift = (s, name) => s.getByRole('heading', { name }).waitFor();
const selbstFrage = (s) => s.getByRole('group', { name: 'Wie viel soll Ablago von sich aus tun?' });
const folgen = (s) => s.getByRole('group', { name: /^Das macht Ablago dann selbst/ });

/** Von der Sprache bis „Was darf Ablago?“. */
async function bisDarf(s, basis) {
  await s.goto(basis);
  await ueberschrift(s, 'Sprache');
  await weiter(s);
  await s.getByRole('button', { name: /^Neu einrichten/ }).click();
  await s.getByLabel(/Name deiner Ablage/).fill('Familie Becker');
  await weiter(s);
  await s.getByLabel('Name', { exact: true }).fill(LENA.name);
  await s.getByRole('textbox', { name: /E-Mail-Adresse/ }).fill(LENA.email);
  await s.getByLabel('Passwort', { exact: true }).fill(LENA.passwort);
  await s.getByLabel('Passwort wiederholen').fill(LENA.passwort);
  await weiter(s);
  await s.getByRole('radio', { name: /^Für zu Hause/ }).check();
  await weiter(s);
  await ueberschrift(s, 'Was darf Ablago?');
}

/** Nichts aus dem Internet laden, einen Notfallkontakt eintragen, bis zur Zusammenfassung. */
async function bisZusammenfassung(s) {
  await s.getByRole('button', { name: 'Nichts aus dem Internet laden' }).click();
  await ueberschrift(s, 'Optionales');
  const nk = s.locator('#notfallkontakte');
  await nk.getByRole('button', { name: '+ Notfallkontakt' }).click();
  await nk.getByLabel('Name', { exact: true }).fill('Markus Winkler');
  await nk.getByLabel('E-Mail', { exact: true }).fill('markus@example.org');
  await nk.getByRole('button', { name: 'Übernehmen' }).click();
  await nk.getByText('markus@example.org').waitFor();
  await weiter(s);
  await ueberschrift(s, 'Zusammenfassung');
}

const einrichten = (s) => s.getByRole('button', { name: 'Jetzt einrichten' }).click();

/** Eingerichtet, die Antwort gilt, und was unter „Optionales“ stand, ist angekommen. */
async function pruefeFertig(s, selbst) {
  await s.getByRole('heading', { name: /ist eingerichtet/ }).waitFor({ timeout: 60_000 });
  const lies = (pfad) => s.evaluate((p) => fetch(p, { headers: { 'x-dms': '1' } }).then((r) => r.json()), pfad);
  assert.equal((await lies('/api/werkbank/darf')).selbst, selbst);
  assert.deepEqual(
    (await lies('/api/werkbank/notfallkontakte')).kontakte.map((k) => k.email),
    ['markus@example.org'],
  );
}

for (const [selbst, knopf] of [
  ['nichts', /^Nichts/],
  ['vorschlag', /^Vorlegen/],
  ['alles', /^Alles erledigen/],
]) {
  test(`Einrichtung mit „${selbst}“ läuft durch (#2618)`, { timeout: 180_000 }, () =>
    mitAblago(selbst, async (s, basis) => {
      await bisDarf(s, basis);
      await selbstFrage(s).getByRole('radio', { name: knopf }).click();
      if (selbst === 'alles') {
        // Bestätigt wird sichtbar: was Ablago dann selbst tut, und ein Knopf, der das sagt.
        await folgen(s).waitFor();
        assert.equal(await s.getByRole('button', { name: 'Weiter', exact: true }).count(), 0);
        await s.getByRole('button', { name: 'Verstanden und weiter' }).click();
      } else {
        assert.equal(await folgen(s).count(), 0);
        await weiter(s);
      }
      await bisZusammenfassung(s);
      await einrichten(s);
      await pruefeFertig(s, selbst);
    }),
  );
}

test('Stecken geblieben mit „Alles erledigen“ (#2618): nach dem Update geht es an der Stelle weiter', { timeout: 180_000 }, () =>
  mitAblago('rettung', async (s, basis) => {
    await bisDarf(s, basis);
    await selbstFrage(s)
      .getByRole('radio', { name: /^Alles erledigen/ })
      .click();
    await s.getByRole('button', { name: 'Verstanden und weiter' }).click();
    await bisZusammenfassung(s);
    // Wie vor #2618: Die Bestätigung fehlt, der Server lehnt ab, und der gemerkte Stand kennt sie nicht. Er hat auch noch
    // die Form von vor #2563, als Ablago den Ablauf selbst führte (web/src/assistent/frueherer-stand.ts).
    const darf = '**/api/werkbank/darf';
    await s.route(darf, (r) => {
      const { bestaetigt: _weg, ...ohne } = r.request().postDataJSON();
      return r.continue({ postData: JSON.stringify(ohne) });
    });
    await einrichten(s);
    await ueberschrift(s, 'Etwas hat nicht geklappt');
    await s.unroute(darf);
    await s.evaluate(() => {
      const { answers, view, visited, run } = JSON.parse(sessionStorage.getItem('dms:assistent'));
      const { sammlung, abschluss: _neu, ...uebrige } = answers;
      delete sammlung.darfBestaetigt;
      const zustand = { waiting: 'wartet', running: 'laeuft', done: 'fertig', skipped: 'ausgelassen', failed: 'fehler' };
      const stufen = Object.fromEntries(
        Object.entries(run.stages).map(([s, { state, message }]) => [s, { zustand: zustand[state], meldung: message }]),
      );
      const frueher = {
        ...uebrige,
        sammlung: {
          ...sammlung,
          besucht: visited,
          ansicht: view === 'summary' ? 'zusammenfassung' : view,
          zurZusammenfassung: false,
          probleme: {},
        },
        lauf: { stufen, laeuft: false, fertig: false },
        aendern: null,
      };
      sessionStorage.setItem('dms:assistent', JSON.stringify(frueher));
    });
    await s.reload();
    // Die Meldung sagt, was fehlt; „Erneut versuchen“ hülfe nicht und steht darum nicht da.
    await s.getByText(/Dafür fehlt noch dein Einverständnis/).waitFor();
    assert.equal(await s.getByRole('button', { name: 'Erneut versuchen' }).count(), 0);
    await s.getByRole('button', { name: 'Ansehen und bestätigen' }).click();
    await folgen(s).waitFor();
    assert.ok(await folgen(s).evaluate((el) => el === document.activeElement), 'Der Knopf führt genau zur Bestätigung');
    // Zurück bestätigt nichts.
    await s.getByRole('button', { name: 'Zurück zum Einrichten' }).click();
    await s.getByRole('button', { name: 'Ansehen und bestätigen' }).click();
    await s.getByRole('button', { name: 'Verstanden und erneut versuchen' }).click();
    await pruefeFertig(s, 'alles');
  }),
);

/** Schmale Handys: Die Einrichtung passt ohne waagerechtes Rollen, und nichts ragt rechts hinaus (#2587). */
const HANDYBREITEN = [320, 360, 390];
async function passtAufsHandy(s, schritt) {
  for (const width of HANDYBREITEN) {
    await s.setViewportSize({ width, height: 800 });
    const { breit, drueber } = await s.evaluate((w) => {
      const rechts = (el) => el.getBoundingClientRect().right;
      const sichtbar = [...document.querySelectorAll('.ba-setup *')].filter((el) => !el.closest('.ba-sr, .sr'));
      return {
        breit: document.documentElement.scrollWidth,
        drueber: sichtbar.filter((el) => rechts(el) > w + 0.5).map((el) => `${el.tagName}.${el.className} bis ${Math.round(rechts(el))}`),
      };
    }, width);
    assert.ok(breit <= width, `${schritt}: ${breit} px breit bei ${width} px`);
    assert.deepEqual(drueber.slice(0, 5), [], `${schritt}: ragt bei ${width} px hinaus`);
  }
}

for (const sprache of ['de', 'en']) {
  const de = sprache === 'de';
  test(
    `Einrichtung am Handy auf ${de ? 'Deutsch' : 'Englisch'} (#2587): kein Schritt ist breiter als der Bildschirm`,
    { timeout: 180_000 },
    () =>
      mitAblago(
        `handy_${sprache}`,
        async (s, basis, { dbName, daten }) => {
          const gesehen = [];
          const titel = s.locator('.ba-setup h1');
          const pruefe = async () => {
            gesehen.push(await titel.innerText());
            await passtAufsHandy(s, gesehen.at(-1));
          };
          const haupt = s.locator('.ba-setup__buttons button[type="submit"]');
          // Weiter und warten, bis der nächste Schritt dasteht.
          const vor = async (knopf = haupt) => {
            const bisher = await titel.innerText();
            await knopf.click();
            await s.waitForFunction((x) => ![x, undefined].includes(document.querySelector('.ba-setup h1')?.innerText), bisher, {
              timeout: 90_000,
            });
            await pruefe();
          };
          await s.goto(basis);
          await titel.waitFor();
          await s.locator(`html[lang="${sprache}"]`).waitFor();
          await pruefe();
          await vor(); // Einrichtungscode
          const datei = await readFile(join(daten, 'geheim', 'EINRICHTUNGSCODE'), 'utf8');
          await s.locator('.ba-setup__code').fill(datei.trim());
          await vor(); // Datenbank
          const felder = s.locator('.ba-setup .raster input');
          for (const [i, wert] of [DB.host, '5432', dbName, DB.user, DB.password].entries()) await felder.nth(i).fill(wert);
          await s.getByRole('button', { name: de ? 'Verbindung prüfen' : 'Check connection' }).click();
          const uebernehmen = s.getByRole('button', { name: de ? 'Übernehmen und weiter' : 'Apply and continue' });
          await uebernehmen.waitFor();
          await passtAufsHandy(s, 'Datenbank geprüft');
          await uebernehmen.click();
          const neu = s.locator('.ba-setup__way').first();
          await neu.waitFor({ timeout: 90_000 });
          await pruefe(); // Neu oder Sicherung
          await vor(neu); // Ablage
          await s.locator('.ba-setup input[type="text"], .ba-setup input:not([type])').first().fill('Familie Becker');
          await vor(); // Konto
          await s.getByLabel('Name', { exact: true }).fill(LENA.name);
          await s.locator('.ba-setup input[type="email"]').fill(LENA.email);
          for (const feld of await s.locator('.ba-setup input[type="password"]').all()) await feld.fill(LENA.passwort);
          await vor(); // Nutzung
          await s.getByRole('radio').first().check();
          await vor(); // Was darf Ablago?
          await vor(); // Im Hintergrund
          await vor(s.getByRole('button', { name: de ? 'Nichts aus dem Internet laden' : 'Load nothing from the internet' })); // Optionales
          await vor(); // Zusammenfassung
          await vor(); // Lauf, dann fertig
          await s.getByRole('heading', { name: de ? /ist eingerichtet/ : /is set up/ }).waitFor({ timeout: 60_000 });
          await pruefe();
          assert.ok(new Set(gesehen).size >= 12, `Alle Schritte gesehen: ${gesehen.join(' · ')}`);
        },
        {
          mitDatenbank: false,
          code: true,
          geraet: { viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true, locale: de ? 'de-DE' : 'en-GB' },
        },
      ),
  );
}
