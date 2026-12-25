/**
 * Starter für Ablago als Programm auf dem PC (#1960, eigenes Bündel dist/starter.js aus src/pc/starter.ts). Ihn startet das Taskleisten-Programm
 * (deploy/windows/starter/Ablago.cs) unsichtbar; beide sprechen über Standardein- und -ausgabe (pc/kanal.ts):
 *
 * - Der Starter legt das mitgelieferte PostgreSQL an und startet es (pc/postgres.ts), startet Ablago als Kindprozess
 *   mit allen Ordnern unter dem Datenordner (pc/orte.ts) und meldet „bereit“, sobald Ablago antwortet.
 * - Von Hand gestartet öffnet er sofort den Browser mit einer Startseite, die den Fortschritt zeigt (pc/startseite.ts, #2484);
 *   mit „ABLAGO_PC_NICHT_OEFFNEN“ (Autostart) erst auf „Öffnen“.
 * - „Öffnen“ legt einen Einmal-Link an (pc/einmal.ts): Der Browser meldet sich damit ohne Passwort an – das darf nur,
 *   wer den Datenordner lesen kann, also der Windows-Benutzer selbst (Zugriffsstufe 1, Vorgabe).
 * - „Beenden“ beendet Ablago geordnet (IPC statt Signal, prozesse/beenden.ts) und danach PostgreSQL.
 * - Stürzt Ablago ab, startet der Starter es neu – höchstens dreimal in fünf Minuten, dann meldet er den Fehler.
 */
import { fork, type ChildProcess } from 'node:child_process';
import { createWriteStream, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { basename, delimiter, dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { liesServerEinstellungen, liesZertifikat, starteHttps } from './dienst';
import { neuerEinmalLink } from './einmal';
import { kanalZu, sende as sendeAnTaskleiste, type Befehl, type Nachricht } from './kanal';
import { letzteFassung, liesEinstellungen, merkeFassung, merkePort, orteAus, schuetzeDatenordner, type PcOrte } from './orte';
import {
  adresse,
  beende as beendePostgres,
  starte as startePostgres,
  freierPort,
  portFrei,
  raeumeAltDatenAuf,
  sichereDatenbank,
  stelleDatenbankWiederHer,
  type Zugang,
} from './postgres';
import { PcStartseite } from './startseite';
import { eigeneFassung, starteUpdater, vergleiche, type Updater } from './update';
import { BEENDEN_NACHRICHT } from '../prozesse/beenden';

// Gebündelt liegt der Starter in server/dist/starter.js, der Programmordner zwei Ebenen darüber; zum Ausprobieren aus dem
// Quelltext nennt ABLAGO_PC_PROGRAMM ihn.
const PROGRAMM = process.env.ABLAGO_PC_PROGRAMM || fileURLToPath(new URL('../..', import.meta.url));
const orte = orteAus(process.env, PROGRAMM);
const NEUSTARTS = 3;
const NEUSTART_FENSTER_MS = 5 * 60_000;
const BEENDEN_MS = 15_000;

// Installiert (#1961): Das Taskleisten-Programm nennt die Installation; die Fassung liegt in <Installation>\fassungen\<Version>.
const INSTALLATION =
  process.env.ABLAGO_PC_INSTALLATION ||
  (basename(dirname(PROGRAMM.replace(/[\\/]+$/, ''))) === 'fassungen' ? dirname(dirname(PROGRAMM.replace(/[\\/]+$/, ''))) : '');
const fassung = await eigeneFassung(PROGRAMM);

// Windows-Dienst „Als Server im Netz“ (#1962, pc/dienst.ts): normale Konten, HTTPS davor, Datenbank wählbar.
const SERVER = process.env.ABLAGO_PC_BETRIEB === 'server';

let ablago: ChildProcess | null = null;
let ablagoPort = 0;
let bereit = false;
let https: import('node:https').Server | null = null;
let updater: Updater | null = null;
let basis = '';
let ende = false;
/** Mitgelieferte Datenbank: Die Anbindung gehört dem Starter (Kennzeichen für Ablago, datenbank/anbindung.ts). */
let mitgelieferteDatenbank = false;
/** Letztes Lebenszeichen von Ablago beim Start – solange es vorangeht, wartet der Starter weiter. */
let letzteRegung = 0;
/** Soll sich der Browser von selbst öffnen, sobald Ablago bereit ist? Beim Autostart erst nach „Öffnen“. */
let browserGewuenscht = process.env.ABLAGO_PC_NICHT_OEFFNEN !== '1';
const neustarts: number[] = [];

// Startseite (#2484): nur am PC; der Dienst hat keinen Browser vor sich.
const startseite = SERVER ? null : await new PcStartseite(() => neuerEinmalLink(orte, basis)).starte();

/** Nachricht ans Taskleisten-Programm; die Startseite zeigt denselben Stand. */
function sende(n: Nachricht) {
  sendeAnTaskleiste(n);
  if (n.art === 'schritt') startseite?.setze(n.schritt === 'beenden' ? { zustand: 'ende' } : { zustand: 'startet', schritt: n.schritt });
  else if (n.art === 'bereit') startseite?.setze({ zustand: 'bereit' });
  else if (n.art === 'fehler') startseite?.setze({ zustand: 'fehler', fehler: n.text });
}

function umgebung(o: PcOrte, db: string, port: number, stufe: number): NodeJS.ProcessEnv {
  const pc: NodeJS.ProcessEnv = SERVER
    ? // Server (#1962): Einrichtungsassistent mit normalen Konten; Ablago nur hinter dem HTTPS des Starters.
      // Ein Prozess wie am PC, bis mehrere Prozesse unter Windows geprüft sind.
      // X-Forwarded-* kommt nur vom HTTPS des Starters auf diesem Rechner.
      { ABLAGO_HOST: '127.0.0.1', ABLAGO_TRUST_PROXY: 'loopback', ABLAGO_PROZESSE: process.env.ABLAGO_PROZESSE ?? '1' }
    : {
        ABLAGO_VARIANTE: 'pc',
        ABLAGO_PC_STUFE: String(stufe),
        // Für Einstellungen › Zugriff: Dort schreibt Ablago die neue Stufe in pc.json und bittet um einen Neustart.
        ABLAGO_PC_DATEN: o.daten,
        // Beim ersten Start legt Ablago Ablage und Konto „Ich“ selbst an – ohne Einrichtungscode.
        ABLAGO_EINRICHTUNGSCODE: 'aus',
        // Stufe 1 und 2: nur dieser PC; Stufe 3: offen im Netzwerk (#1960).
        ABLAGO_HOST: stufe === 3 ? '0.0.0.0' : '127.0.0.1',
        // Ein Prozess genügt am PC und hält den Speicher klein.
        ABLAGO_PROZESSE: process.env.ABLAGO_PROZESSE ?? '1',
      };
  return {
    ...process.env,
    NODE_ENV: 'production',
    ...pc,
    ABLAGO_DATABASE_URL: db,
    ...(mitgelieferteDatenbank ? { ABLAGO_DATENBANK_VOM_STARTER: '1' } : {}),
    ABLAGO_DATENWURZEL: o.ablago,
    ABLAGO_EINGANG: o.eingang,
    ABLAGO_WERKZEUG_ARBEIT: o.werkzeuge,
    ABLAGO_KONSOLE_DATEI: join(o.daten, 'konsole.json'),
    PORT: String(port),
    // Version für Werkbank und Protokoll (#1961): aus fassung.json der Installation.
    ...(fassung ? { ABLAGO_VERSION: fassung.version, ABLAGO_COMMIT: fassung.commit ?? '', ABLAGO_GEBAUT: fassung.gebaut ?? '' } : {}),
    // Dokumentwerkzeuge aus dem Programmordner zuerst.
    PATH: [...o.werkzeugPfade, process.env.PATH ?? process.env.Path ?? ''].join(delimiter),
  };
}

async function wartenBisBereit(url: string, k: ChildProcess) {
  letzteRegung = Date.now();
  for (;;) {
    // Bis Ablago bereit ist, antwortet unter dem Port die Startseite (einrichtung/startmodus.ts) mit 503.
    const ok = await fetch(`${url}/api/gesundheit`).then(
      (r) => r.ok,
      () => false,
    );
    if (ok) return;
    if (k.exitCode !== null) throw new Error(`Ablago ist beim Start beendet worden (Code ${k.exitCode}).`);
    // Zwei Minuten ohne Fortschritt: Auf einem langsamen PC dauern die Schritte zusammen auch länger.
    if (Date.now() - letzteRegung > 120_000) throw new Error('Ablago antwortet seit zwei Minuten nicht.');
    await new Promise((ok) => setTimeout(ok, 300));
  }
}

async function starteAblago(db: string): Promise<void> {
  const e = await liesEinstellungen(orte);
  const port = e.port && (await portBaldFrei(e.port)) ? e.port : await freierPort(e.port ?? 41_230);
  bereit = false;
  basis = `http://127.0.0.1:${port}`;
  ablagoPort = port;
  mkdirSync(orte.protokolle, { recursive: true });
  if (port !== e.port) await merkePort(orte, port);
  const log = createWriteStream(join(orte.protokolle, 'ablago.log'), { flags: 'a' });
  const k = fork(join(PROGRAMM, 'server', 'dist', 'index.js'), [], {
    env: umgebung(orte, db, port, e.stufe),
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
    windowsHide: true,
  });
  k.stdout?.pipe(log);
  k.stderr?.pipe(log);
  ablago = k;
  k.on('exit', (code) => void abgestuerzt(db, k, code));
  k.on('message', (m: unknown) => {
    const n = m as { ablago?: unknown; schritt?: unknown; nr?: unknown; von?: unknown } | null;
    if (n?.ablago === 'neustart') void neustarten(db, k);
    // Fortschritt beim Start (start/startseite.ts), nur für die Startseite.
    if (n?.ablago === 'start' && typeof n.schritt === 'string') {
      letzteRegung = Date.now();
      const zahl = (x: unknown) => (typeof x === 'number' ? x : null);
      startseite?.setze({ zustand: 'startet', schritt: n.schritt, nr: zahl(n.nr), von: zahl(n.von) });
    }
  });
  await wartenBisBereit(basis, k);
  bereit = true;
  if (SERVER && !https) await starteServerHttps();
  sende({ art: 'bereit', adresse: basis, stufe: e.stufe, daten: orte.daten, fassung: fassung?.version });
  void raeumeAltDatenAuf(orte.postgres).catch((x: Error) => sende({ art: 'protokoll', text: `Aufräumen: ${x.message}` }));
  if (!updater && INSTALLATION && fassung && process.env.ABLAGO_PC_UPDATE !== 'aus') {
    updater = starteUpdater({
      installation: INSTALLATION,
      version: fassung.version,
      ordner: orte.updates,
      quelle: process.env.ABLAGO_PC_UPDATE_QUELLE || undefined,
      bereit: (version) => sende({ art: 'update-bereit', version }),
      fehler: (text) => sende({ art: 'protokoll', text: `Update: ${text}` }),
    });
  }
}

/** HTTPS fürs Netz (#1962); ohne Zertifikat bleibt Ablago nur auf diesem Rechner erreichbar. */
async function starteServerHttps() {
  const se = await liesServerEinstellungen(orte.daten);
  const z = liesZertifikat(orte.daten);
  if (!z)
    return sende({ art: 'fehler', text: `Kein Zertifikat in ${join(orte.daten, 'tls')} – Ablago ist nur auf diesem Rechner erreichbar.` });
  https = await starteHttps(z, se.port, () => ablagoPort);
  sende({ art: 'protokoll', text: `HTTPS auf Port ${se.port}` });
}

/** pgsql\bin der anderen Fassungen (für pg_upgrade nach einem Wechsel der Hauptversion). */
function andereProgramme(): string[] {
  if (!INSTALLATION) return process.env.ABLAGO_PC_PGBIN_ALT ? [process.env.ABLAGO_PC_PGBIN_ALT] : [];
  const f = join(INSTALLATION, 'fassungen');
  const ordner = existsSync(f) ? readdirSync(f).map((n) => join(f, n, 'pgsql', 'bin')) : [];
  return [...(process.env.ABLAGO_PC_PGBIN_ALT ? [process.env.ABLAGO_PC_PGBIN_ALT] : []), ...ordner];
}

/**
 * Wechsel der Fassung (#1961). Neuer als zuletzt: erst die Datenbank sichern (die Migrationen laufen danach in Ablago).
 * Älter (Rückfall, weil die neue nicht bereit wurde): die Sicherung vor dem Update zurückspielen – außer PostgreSQL hat
 * schon den Ordner von vorher zurückgetauscht.
 */
async function wechsleFassung(z: Zugang, zurueckgetauscht: boolean) {
  if (!fassung) return;
  const vorher = await letzteFassung(orte);
  if (vorher && vorher !== fassung.version) {
    if (vergleiche(fassung.version, vorher) > 0) {
      sende({ art: 'schritt', schritt: 'sicherung' });
      await sichereDatenbank(orte.postgres, z, join(orte.updates, `vor-${vorher}-auf-${fassung.version}.dump`));
    } else if (!zurueckgetauscht) {
      const d = join(orte.updates, `vor-${fassung.version}-auf-${vorher}.dump`);
      if (existsSync(d)) {
        sende({ art: 'schritt', schritt: 'wiederherstellen' });
        await stelleDatenbankWiederHer(orte.postgres, z, d);
      }
    }
  }
  await merkeFassung(orte, fassung.version);
  // Sicherungen vor Updates: die drei neuesten bleiben.
  const alt = existsSync(orte.updates)
    ? readdirSync(orte.updates)
        .filter((n) => /^vor-.+\.dump$/.test(n))
        .sort((a, b) => vergleiche(b.split('-auf-')[1].replace(/\.dump$/, ''), a.split('-auf-')[1].replace(/\.dump$/, '')))
    : [];
  for (const n of alt.slice(3)) rmSync(join(orte.updates, n), { force: true });
}

/** Neue Zugriffsstufe (Einstellungen › Zugriff): Ablago geordnet beenden und mit der Stufe aus pc.json neu starten. */
async function neustarten(db: string, k: ChildProcess) {
  if (ende || ablago !== k) return;
  ablago = null;
  bereit = false;
  startseite?.setze({ zustand: 'startet', schritt: 'ablago' });
  await beendeKind(k);
  try {
    await starteAblago(db);
  } catch (e) {
    sende({ art: 'fehler', text: (e as Error).message });
  }
}

/** Ablago geordnet beenden (IPC statt Signal), nach BEENDEN_MS hart. */
function beendeKind(k: ChildProcess): Promise<void> {
  if (k.exitCode !== null) return Promise.resolve();
  return new Promise<void>((ok) => {
    const uhr = setTimeout(() => {
      k.kill();
      ok();
    }, BEENDEN_MS);
    k.once('exit', () => {
      clearTimeout(uhr);
      ok();
    });
    if (k.connected) k.send(BEENDEN_NACHRICHT);
    else k.kill();
  });
}

/** Der gemerkte Port – nach einem Neustart gibt ihn der vorige Prozess erst kurz danach frei (höchstens 5 s warten). */
async function portBaldFrei(port: number) {
  for (let i = 0; i < 20; i++) {
    if (await portFrei(port)) return true;
    await new Promise((ok) => setTimeout(ok, 250));
  }
  return false;
}

async function abgestuerzt(db: string, k: ChildProcess, code: number | null) {
  if (ende || ablago !== k) return;
  ablago = null;
  const jetzt = Date.now();
  while (neustarts.length && jetzt - neustarts[0] > NEUSTART_FENSTER_MS) neustarts.shift();
  if (neustarts.length >= NEUSTARTS) {
    sende({ art: 'fehler', text: `Ablago ist mehrfach unerwartet beendet worden (zuletzt Code ${code}). Protokoll: ${orte.protokolle}` });
    return;
  }
  neustarts.push(jetzt);
  bereit = false;
  startseite?.setze({ zustand: 'startet', schritt: 'ablago' });
  sende({ art: 'meldung', titel: 'Ablago startet neu', text: `Ablago wurde unerwartet beendet (Code ${code}) und startet neu.` });
  try {
    await starteAblago(db);
  } catch (e) {
    sende({ art: 'fehler', text: (e as Error).message });
  }
}

async function oeffnen() {
  // Als Dienst gibt es keinen Einmal-Link: Angemeldet wird mit den normalen Konten.
  if (SERVER) return;
  // Noch nicht bereit: die Startseite, sie geht danach selbst weiter.
  if (!bereit) {
    browserGewuenscht = true;
    return sende({ art: 'oeffnen', adresse: startseite!.neueAdresse() });
  }
  sende({ art: 'oeffnen', adresse: await neuerEinmalLink(orte, basis) });
}

async function beenden(code = 0) {
  if (ende) return;
  ende = true;
  sende({ art: 'schritt', schritt: 'beenden' });
  updater?.stopp();
  https?.close();
  if (ablago) await beendeKind(ablago);
  try {
    await beendePostgres(orte.postgres);
  } catch (e) {
    sende({ art: 'fehler', text: `PostgreSQL ließ sich nicht sauber beenden: ${(e as Error).message}` });
  }
  startseite?.schliesse();
  sende({ art: 'beendet' });
  process.exit(code);
}

function befehl(b: Befehl) {
  if (b === 'oeffnen') void oeffnen();
  else if (b === 'sichern') {
    if (ablago?.connected) ablago.send({ ablago: 'sichern' });
  } else if (b === 'beenden') void beenden();
}

createInterface({ input: process.stdin }).on('line', (z) => befehl(z.trim() as Befehl));
// Endet das Taskleisten-Programm (auch hart), endet die Standardeingabe: dann geordnet beenden.
process.stdin.on('end', () => void beenden());
process.stdin.on('error', () => void beenden());
// Hart beendetes Taskleisten-Programm: Schreiben scheitert (EPIPE) – nicht abstürzen, sondern Ablago und PostgreSQL
// geordnet beenden (sonst liefe PostgreSQL ohne Starter weiter).
process.stdout.on('error', () => {
  kanalZu();
  void beenden();
});
process.on('SIGINT', () => void beenden());
process.on('SIGBREAK', () => void beenden());

try {
  // Zuerst der Browser (#2484): Wer auf das Symbol klickt, sieht sofort, dass etwas passiert.
  if (!SERVER && browserGewuenscht) await oeffnen();
  // Als Dienst setzt der Server-Installer die Rechte des Datenordners (Dienstkonto, SYSTEM, Administratoren).
  if (!SERVER) schuetzeDatenordner(orte);
  // Als Dienst mit eigener Datenbank (#1962): kein mitgeliefertes PostgreSQL, keine Sicherung beim Fassungswechsel
  // (die eigene Datenbank sichert ihr Betreiber; Ablago selbst sichert wie immer nach Zeitplan).
  const eigene = SERVER ? (await liesServerEinstellungen(orte.daten)).datenbank : null;
  if (eigene) {
    if (fassung) await merkeFassung(orte, fassung.version);
    sende({ art: 'schritt', schritt: 'ablago' });
    await starteAblago(eigene);
  } else await mitgeliefert();
} catch (e) {
  const f = e as Error & { code?: string };
  sende({ art: 'fehler', text: f.message, code: f.code });
  await beenden(1);
}

async function mitgeliefert() {
  mitgelieferteDatenbank = true;
  let zurueckgetauscht = false;
  const z = await startePostgres(
    orte.postgres,
    (schritt) => {
      if (schritt === 'pg-zurueck') zurueckgetauscht = true;
      sende({ art: 'schritt', schritt });
    },
    andereProgramme(),
  );
  await wechsleFassung(z, zurueckgetauscht);
  sende({ art: 'schritt', schritt: 'ablago' });
  await starteAblago(adresse(z));
  // Sieht jemand der Startseite zu, geht sie selbst weiter. Ist das Fenster zu, öffnet sich ein neues.
  if (startseite && browserGewuenscht && !(await startseite.wirdAngesehen()) && !ende) await oeffnen();
}
