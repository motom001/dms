/**
 * Mitgeliefertes PostgreSQL für Ablago als Programm (#1960): anlegen, nur auf 127.0.0.1 starten, Rolle und Datenbank
 * für Ablago einrichten, sauber beenden. Plattformneutral (Windows-PC, später auch andere Systeme ohne Container);
 * unter Linux im Image erledigt das deploy/komplett/start.sh.
 *
 * - Angelegt mit `initdb`: Superuser `postgres` mit eigenem Zufallspasswort (über eine Datei, nie in der Befehlszeile),
 *   Anmeldung nur mit Passwort (scram-sha-256), Locale C und Datenprüfsummen wie in dms-komplett.
 * - Eigene pg_hba.conf: nur 127.0.0.1 und ::1, nur mit Passwort. Unter Windows gibt es keinen Unix-Socket, über den
 *   „trust“ sicher wäre – andere Windows-Benutzer am selben PC erreichen 127.0.0.1 ebenfalls.
 * - Gestartet mit `pg_ctl` (wartet, bis PostgreSQL bereit ist, und hält es unabhängig vom Starter am Laufen); läuft
 *   schon eins für diesen Ordner (Starter abgestürzt), wird es weiter genutzt.
 * - Rolle `ablago` ohne Superuser, Datenbank `ablago`, Erweiterungen pg_trgm und unaccent im Schema
 *   `erweiterungen_dms` – wie dms-komplett nach #1354.
 * - Die Passwörter liegen in `zugang.json` im Ordner des PostgreSQL (unter %LOCALAPPDATA% nur für den Windows-Benutzer
 *   lesbar).
 */
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { join } from 'node:path';
import postgres from 'postgres';

export interface PostgresOrte {
  /** Ordner mit initdb, pg_ctl und postgres (z. B. <Programm>\pgsql\bin). */
  bin: string;
  /** Ordner für alles von PostgreSQL: darin `daten` (PGDATA), `pg_hba.conf`, `zugang.json`, `postgres.log`. */
  ordner: string;
}

export interface Zugang {
  port: number;
  superuser: string;
  superuserPasswort: string;
  benutzer: string;
  passwort: string;
  datenbank: string;
}

/** Erster Port, den der Starter versucht – abseits von 5432, damit ein vorhandenes PostgreSQL nicht stört. */
const PORT_VORGABE = 54329;

const HBA = [
  '# Ablago (#1960): nur über 127.0.0.1 und ::1, nur mit Passwort.',
  'host    all   all   127.0.0.1/32   scram-sha-256',
  'host    all   all   ::1/128        scram-sha-256',
  '',
].join('\n');

const exe = (bin: string, name: string) => join(bin, process.platform === 'win32' ? `${name}.exe` : name);
const zufall = () => randomBytes(24).toString('base64url');
const datenOrdner = (o: PostgresOrte) => join(o.ordner, 'daten');

/** Ein Programm von PostgreSQL ausführen; Fehler mit seiner Ausgabe. */
function lauf(befehl: string, args: string[], env: NodeJS.ProcessEnv = process.env, cwd?: string): Promise<string> {
  return new Promise((ok, nein) => {
    const k = spawn(befehl, args, { env, cwd, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let aus = '';
    k.stdout.on('data', (d: Buffer) => (aus += d.toString()));
    k.stderr.on('data', (d: Buffer) => (aus += d.toString()));
    k.on('error', nein);
    let fertig = false;
    const ende = (code: number | null) => {
      if (fertig) return;
      fertig = true;
      k.stdout.destroy();
      k.stderr.destroy();
      if (code === 0) ok(aus);
      else nein(new Error(`${befehl} ${args[0] ?? ''} endete mit ${code}: ${aus.trim().slice(-2000)}`));
    };
    k.on('close', ende);
    // Unter Windows erbt das von `pg_ctl start` gestartete PostgreSQL die Ausgabe-Rohre; „close“ käme dann erst, wenn
    // PostgreSQL endet. Nach dem Ende des Prozesses selbst daher nur kurz auf restliche Ausgabe warten.
    k.on('exit', (code) => setTimeout(() => ende(code), 300).unref());
  });
}

/** Ist der Port auf 127.0.0.1 frei? */
export function portFrei(port: number): Promise<boolean> {
  return new Promise((ok) => {
    const s = createServer();
    s.once('error', () => ok(false));
    s.listen({ port, host: '127.0.0.1', exclusive: true }, () => s.close(() => ok(true)));
  });
}

/** Erster freier Port ab `ab` (höchstens 50 Versuche). */
export async function freierPort(ab: number): Promise<number> {
  for (let p = ab; p < ab + 50; p++) if (await portFrei(p)) return p;
  throw new Error(`Kein freier Port zwischen ${ab} und ${ab + 49}`);
}

async function liesZugang(o: PostgresOrte): Promise<Zugang | null> {
  try {
    return JSON.parse(await readFile(join(o.ordner, 'zugang.json'), 'utf8')) as Zugang;
  } catch {
    return null;
  }
}

async function schreibeZugang(o: PostgresOrte, z: Zugang) {
  await writeFile(join(o.ordner, 'zugang.json'), JSON.stringify(z, null, 2), { mode: 0o600 });
}

/** Gibt es schon eine Datenbank in diesem Ordner? */
const angelegt = (o: PostgresOrte) => existsSync(join(datenOrdner(o), 'PG_VERSION'));

/** Hauptversion der Datenbank im Ordner (aus PG_VERSION); null, wenn keine da ist. */
async function datenVersion(o: PostgresOrte, ordner = datenOrdner(o)): Promise<number | null> {
  try {
    return Number((await readFile(join(ordner, 'PG_VERSION'), 'utf8')).trim()) || null;
  } catch {
    return null;
  }
}

/** Hauptversion der mitgelieferten Programme (`postgres --version`). */
async function programmVersion(o: Pick<PostgresOrte, 'bin'>): Promise<number> {
  const aus = await lauf(exe(o.bin, 'postgres'), ['--version']);
  const m = / (\d+)(?:\.\d+)?/.exec(aus);
  if (!m) throw new Error(`Version von PostgreSQL nicht erkannt: ${aus.trim()}`);
  return Number(m[1]);
}

/** Neu anlegen (nur, wenn der Ordner noch keine Datenbank hat). */
async function legeAn(o: PostgresOrte, port: number): Promise<Zugang> {
  await mkdir(o.ordner, { recursive: true });
  const z: Zugang = {
    port,
    superuser: 'postgres',
    superuserPasswort: zufall(),
    benutzer: 'ablago',
    passwort: zufall(),
    datenbank: 'ablago',
  };
  await initdb(o, z, datenOrdner(o));
  await schreibeZugang(o, z);
  return z;
}

async function initdb(o: PostgresOrte, z: Zugang, ordner: string) {
  const pwDatei = join(o.ordner, `.initdb-${randomBytes(8).toString('hex')}`);
  await writeFile(pwDatei, z.superuserPasswort, { mode: 0o600 });
  try {
    await lauf(exe(o.bin, 'initdb'), [
      '-D',
      ordner,
      '-U',
      z.superuser,
      `--pwfile=${pwDatei}`,
      '--auth=scram-sha-256',
      '-E',
      'UTF8',
      '--locale=C',
      '--data-checksums',
    ]);
  } finally {
    await rm(pwDatei, { force: true });
  }
}

/** Ordner mit den Programmen einer bestimmten Hauptversion unter den Kandidaten (z. B. pgsql\bin älterer Fassungen). */
async function findeProgramme(kandidaten: string[], haupt: number): Promise<string | null> {
  for (const bin of kandidaten) {
    if (!existsSync(exe(bin, 'postgres'))) continue;
    const v = await programmVersion({ bin }).catch(() => {
      return null; // unlesbar: kein Kandidat für pg_upgrade
    });
    if (v === haupt) return bin;
  }
  return null;
}

/**
 * Neue Hauptversion (#1961): Die Datenbank mit `pg_upgrade` (Kopie, nicht --link) in einen neuen Ordner übernehmen.
 * Der alte bleibt als `daten-<alt>` liegen – für den Rückfall auf die vorige Fassung und bis zum nächsten Update.
 */
async function hebeAn(o: PostgresOrte, z: Zugang, altBin: string, ist: number) {
  const alt = datenOrdner(o);
  const neu = join(o.ordner, 'daten-neu');
  await rm(neu, { recursive: true, force: true });
  if (await laeuft(o)) await lauf(exe(altBin, 'pg_ctl'), ['stop', '-D', alt, '-m', 'fast', '-w', '-t', '60']);
  await initdb(o, z, neu);
  const p1 = await freierPort(50_432);
  const p2 = await freierPort(p1 + 1);
  await lauf(
    exe(o.bin, 'pg_upgrade'),
    ['-b', altBin, '-B', o.bin, '-d', alt, '-D', neu, '-U', z.superuser, '-p', String(p1), '-P', String(p2)],
    { ...process.env, PGPASSWORD: z.superuserPasswort },
    o.ordner,
  );
  const ablage = join(o.ordner, `daten-${ist}`);
  await rm(ablage, { recursive: true, force: true });
  await rename(alt, ablage);
  await rename(neu, alt);
}

/**
 * Rückfall auf eine ältere Fassung mit älterem PostgreSQL (#1961): Liegt der Ordner vor dem Update noch da
 * (`daten-<soll>`), wird er wieder der aktuelle; der neuere bleibt als `daten-<ist>-verworfen` liegen.
 */
async function tauscheZurueck(o: PostgresOrte, ist: number, soll: number): Promise<boolean> {
  const vorher = join(o.ordner, `daten-${soll}`);
  if ((await datenVersion(o, vorher)) !== soll) return false;
  const verworfen = join(o.ordner, `daten-${ist}-verworfen`);
  await rm(verworfen, { recursive: true, force: true });
  await rename(datenOrdner(o), verworfen);
  await rename(vorher, datenOrdner(o));
  return true;
}

/**
 * Nach einem gelungenen Start: verworfene Ordner (daten-<n>-verworfen) löschen und von den Ordnern vor einem Update
 * (daten-<n>) nur den jüngsten behalten – für den Rückfall auf die vorige Fassung.
 */
export async function raeumeAltDatenAuf(o: PostgresOrte): Promise<void> {
  const namen = await readdir(o.ordner).catch(() => [] as string[]);
  const vorher = namen
    .map((n) => /^daten-(\d+)$/.exec(n)?.[1])
    .filter((n): n is string => !!n)
    .map(Number);
  const behalte = vorher.length ? Math.max(...vorher) : null;
  for (const n of namen) {
    const m = /^daten-(\d+)(-verworfen)?$/.exec(n);
    if (m && (m[2] || Number(m[1]) !== behalte)) await rm(join(o.ordner, n), { recursive: true, force: true });
  }
}

const pgCtlArgs = (o: PostgresOrte, z: Zugang) => [
  '-D',
  datenOrdner(o),
  '-l',
  join(o.ordner, 'postgres.log'),
  '-o',
  `-p ${z.port} -c listen_addresses=127.0.0.1 -c hba_file="${join(o.ordner, 'pg_hba.conf')}"` +
    // Außerhalb von Windows legt PostgreSQL seinen Unix-Socket sonst unter /var/run ab (dort fehlen die Rechte); hier im
    // eigenen Ordner. Die pg_hba.conf hat keine Zeile „local“: Über den Socket kommt niemand hinein.
    (process.platform === 'win32' ? '' : ` -c unix_socket_directories="${o.ordner}"`),
];

/** Läuft für diesen Ordner schon ein PostgreSQL (`pg_ctl status`)? */
export async function laeuft(o: PostgresOrte): Promise<boolean> {
  try {
    await lauf(exe(o.bin, 'pg_ctl'), ['status', '-D', datenOrdner(o)]);
    return true;
  } catch {
    return false;
  }
}

/**
 * Anlegen (falls nötig), starten und für Ablago einrichten. Liefert den Zugang für Ablago (Rolle `ablago`).
 * `meldung` bekommt die Schritte für die Vorstart-Seite und das Protokoll.
 */
export async function starte(
  o: PostgresOrte,
  meldung: (schritt: 'pg-anlegen' | 'pg-upgrade' | 'pg-zurueck' | 'pg-start' | 'pg-bereit') => void = () => {},
  /** Ordner mit Programmen älterer Hauptversionen (pgsql\bin der vorigen Fassungen) für pg_upgrade. */
  altProgramme: string[] = [],
): Promise<Zugang> {
  let z = await liesZugang(o);
  if (!angelegt(o)) {
    meldung('pg-anlegen');
    z = await legeAn(o, await freierPort(z?.port ?? PORT_VORGABE));
  } else if (!z)
    throw new Error(`Zugang zur Datenbank fehlt (${join(o.ordner, 'zugang.json')}) – die Datenbank lässt sich so nicht öffnen.`);
  const soll = await programmVersion(o);
  const ist = await datenVersion(o);
  if (ist !== soll) {
    const altBin = ist && ist < soll ? await findeProgramme(altProgramme, ist) : null;
    if (altBin && ist) {
      meldung('pg-upgrade');
      await hebeAn(o, z, altBin, ist);
    } else if (ist && ist > soll && (await tauscheZurueck(o, ist, soll))) {
      meldung('pg-zurueck');
    } else {
      throw Object.assign(new Error(`Die Datenbank stammt von PostgreSQL ${ist}, mitgeliefert ist ${soll}.`), {
        code: 'EPGVERSION',
        ist,
        soll,
      });
    }
  }
  await writeFile(join(o.ordner, 'pg_hba.conf'), HBA);
  meldung('pg-start');
  if (!(await laeuft(o))) {
    if (!(await portFrei(z.port))) {
      z.port = await freierPort(z.port + 1);
      await schreibeZugang(o, z);
    }
    await lauf(exe(o.bin, 'pg_ctl'), ['start', '-w', '-t', '120', ...pgCtlArgs(o, z)]);
  }
  await richteEin(z);
  meldung('pg-bereit');
  return z;
}

/** Rolle, Datenbank und Erweiterungen für Ablago (mehrfach ausführbar). */
async function richteEin(z: Zugang) {
  const verbinde = (db: string) =>
    postgres({
      host: '127.0.0.1',
      port: z.port,
      user: z.superuser,
      password: z.superuserPasswort,
      database: db,
      max: 1,
      onnotice: () => {},
    });
  const s = verbinde('postgres');
  try {
    const [r] = await s`SELECT 1 AS da FROM pg_roles WHERE rolname = ${z.benutzer}`;
    // Namen sind feste Bezeichner aus legeAn (ablago), keine Eingaben.
    if (!r) await s.unsafe(`CREATE ROLE "${z.benutzer}" LOGIN`);
    await s.unsafe(`ALTER ROLE "${z.benutzer}" WITH LOGIN NOSUPERUSER PASSWORD '${z.passwort.replaceAll("'", "''")}'`);
    const [d] = await s`SELECT 1 AS da FROM pg_database WHERE datname = ${z.datenbank}`;
    if (!d) await s.unsafe(`CREATE DATABASE "${z.datenbank}" OWNER "${z.benutzer}"`);
  } finally {
    await s.end({ timeout: 5 });
  }
  const a = verbinde(z.datenbank);
  try {
    await a.unsafe(`CREATE SCHEMA IF NOT EXISTS erweiterungen_dms AUTHORIZATION "${z.benutzer}"`);
    await a.unsafe('CREATE EXTENSION IF NOT EXISTS pg_trgm SCHEMA erweiterungen_dms');
    await a.unsafe('CREATE EXTENSION IF NOT EXISTS unaccent SCHEMA erweiterungen_dms');
  } finally {
    await a.end({ timeout: 5 });
  }
}

/** Sauber beenden (`pg_ctl stop -m fast`: laufende Abfragen enden, Daten bleiben vollständig). */
export async function beende(o: PostgresOrte): Promise<void> {
  if (!(await laeuft(o))) return;
  await lauf(exe(o.bin, 'pg_ctl'), ['stop', '-D', datenOrdner(o), '-m', 'fast', '-w', '-t', '60']);
}

/** Adresse für Ablago (ABLAGO_DATABASE_URL). */
export const adresse = (z: Zugang) =>
  `postgres://${encodeURIComponent(z.benutzer)}:${encodeURIComponent(z.passwort)}@127.0.0.1:${z.port}/${encodeURIComponent(z.datenbank)}`;

const superuserUmgebung = (z: Zugang) => ({ ...process.env, PGPASSWORD: z.superuserPasswort });
const verbindung = (z: Zugang) => ['-h', '127.0.0.1', '-p', String(z.port), '-U', z.superuser];

/** Sicherung der Datenbank vor dem Start einer neuen Fassung (#1961): `pg_dump` im eigenen Format. */
export async function sichereDatenbank(o: PostgresOrte, z: Zugang, datei: string): Promise<void> {
  await mkdir(join(datei, '..'), { recursive: true });
  const teil = `${datei}.teil`;
  await lauf(exe(o.bin, 'pg_dump'), [...verbindung(z), '-d', z.datenbank, '-Fc', '-f', teil], superuserUmgebung(z));
  await rename(teil, datei);
}

/**
 * Rückfall auf die vorige Fassung (#1961): Die Datenbank aus der Sicherung vor dem Update wiederherstellen – die neue
 * Fassung wurde nie bereit, es kam also nichts hinzu; ihre Migrationen wären für die vorige Fassung unbekannt.
 */
export async function stelleDatenbankWiederHer(o: PostgresOrte, z: Zugang, datei: string): Promise<void> {
  const s = postgres({
    host: '127.0.0.1',
    port: z.port,
    user: z.superuser,
    password: z.superuserPasswort,
    database: 'postgres',
    max: 1,
    onnotice: () => {},
  });
  try {
    await s.unsafe(`DROP DATABASE IF EXISTS "${z.datenbank}" WITH (FORCE)`);
    await s.unsafe(`CREATE DATABASE "${z.datenbank}" OWNER "${z.benutzer}"`);
  } finally {
    await s.end({ timeout: 5 });
  }
  await lauf(exe(o.bin, 'pg_restore'), [...verbindung(z), '-d', z.datenbank, '--exit-on-error', datei], superuserUmgebung(z));
}
