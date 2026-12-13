/**
 * Ordner von Ablago auf dem PC (#1960). Programm und Daten sind getrennt: Das Programm liegt im Installationsordner
 * (%LOCALAPPDATA%\Programs\Ablago, #1961), die Daten unter %LOCALAPPDATA%\Ablago – oder dort, wohin sie verlegt sind
 * (ABLAGO_PC_DATEN, später aus der Einstellung „Datenordner“).
 *
 *   <Daten>\postgres     Datenbank (pc/postgres.ts)
 *   <Daten>\ablago       Dateien, Schlüssel, Sicherungen, Exporte (ABLAGO_DATENWURZEL)
 *   <Daten>\eingang      Eingangsordner
 *   <Daten>\werkzeuge    Arbeitsordner der Dokumentwerkzeuge (nur er ist für den AppContainer offen, #1959)
 *   <Daten>\protokolle   Ausgaben von Ablago und PostgreSQL
 *   <Daten>\pc.json      Einstellungen des Starters (Port, Zugriffsstufe, zuletzt gelaufene Fassung)
 *   <Daten>\updates      Installer neuer Fassungen und die Sicherung der Datenbank vor jedem Update (#1961)
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { PostgresOrte } from './postgres';

export interface PcOrte {
  programm: string;
  daten: string;
  postgres: PostgresOrte;
  ablago: string;
  eingang: string;
  werkzeuge: string;
  protokolle: string;
  updates: string;
  /** Ordner der mitgelieferten Dokumentwerkzeuge (poppler, qpdf), die es gibt. */
  werkzeugPfade: string[];
}

/** Zugriffsstufen (#1960): 1 nur mein Windows-Benutzer, 2 alle Benutzer dieses PCs, 3 offen im Netzwerk. */
export type Stufe = 1 | 2 | 3;

export interface PcEinstellungen {
  port: number | null;
  stufe: Stufe;
}

/** Datenordner: ABLAGO_PC_DATEN, sonst %LOCALAPPDATA%\Ablago (außerhalb von Windows ~/.local/share/ablago). */
function datenOrdner(env: Record<string, string | undefined>): string {
  if (env.ABLAGO_PC_DATEN) return env.ABLAGO_PC_DATEN;
  if (env.LOCALAPPDATA) return join(env.LOCALAPPDATA, 'Ablago');
  return join(env.XDG_DATA_HOME || join(homedir(), '.local', 'share'), 'ablago');
}

export function orteAus(env: Record<string, string | undefined>, programm: string): PcOrte {
  const daten = datenOrdner(env);
  const pg = env.ABLAGO_PC_PGBIN || join(programm, 'pgsql', 'bin');
  return {
    programm,
    daten,
    postgres: { bin: pg, ordner: join(daten, 'postgres') },
    ablago: join(daten, 'ablago'),
    eingang: join(daten, 'eingang'),
    werkzeuge: join(daten, 'werkzeuge'),
    protokolle: join(daten, 'protokolle'),
    updates: join(daten, 'updates'),
    werkzeugPfade: [join(programm, 'poppler', 'bin'), join(programm, 'qpdf', 'bin')].filter((p) => existsSync(p)),
  };
}

const VORGABE: PcEinstellungen = { port: null, stufe: 1 };

export async function liesEinstellungen(o: PcOrte): Promise<PcEinstellungen> {
  try {
    const x = JSON.parse(await readFile(join(o.daten, 'pc.json'), 'utf8')) as Partial<PcEinstellungen>;
    return {
      port: Number.isInteger(x.port) && x.port! > 0 && x.port! < 65_536 ? x.port! : null,
      stufe: x.stufe === 2 || x.stufe === 3 ? x.stufe : 1,
    };
  } catch {
    return { ...VORGABE };
  }
}

async function merke(o: PcOrte, eintrag: Record<string, unknown>): Promise<void> {
  const datei = join(o.daten, 'pc.json');
  const alt = await readFile(datei, 'utf8').then(
    (x) => JSON.parse(x) as Record<string, unknown>,
    () => ({ stufe: 1 }),
  );
  await writeFile(datei, JSON.stringify({ ...alt, ...eintrag }, null, 2));
}

/** Port merken, damit Lesezeichen auch nach einem Neustart passen; übrige Einträge (Stufe) bleiben. */
export const merkePort = (o: PcOrte, port: number) => merke(o, { port });

/** Fassung, mit der die Datenbank zuletzt lief (#1961): Wechselt sie, sichert der Starter vorher die Datenbank. */
export const merkeFassung = (o: PcOrte, fassung: string) => merke(o, { fassung });

export async function letzteFassung(o: PcOrte): Promise<string | null> {
  try {
    const f = (JSON.parse(await readFile(join(o.daten, 'pc.json'), 'utf8')) as { fassung?: unknown }).fassung;
    return typeof f === 'string' && /^\d+\.\d+\.\d+/.test(f) ? f : null;
  } catch {
    return null;
  }
}

/**
 * Datenordner nur für den Windows-Benutzer (#1960): Unter %LOCALAPPDATA% ist das schon so – liegt er woanders
 * (ABLAGO_PC_DATEN, später „Datenordner verlegen“), erbten die Dateien sonst die Rechte des Laufwerks, und andere
 * Benutzer könnten den Einmal-Link und die Datenbank lesen. Darum einmal ohne Vererbung: nur dieser Benutzer, SYSTEM
 * und Administratoren. Den AppContainer der Dokumentwerkzeuge trägt Ablago danach selbst ein (werkzeug-grenzen.exe).
 */
export function schuetzeDatenordner(o: Pick<PcOrte, 'daten'>, plattform = process.platform): void {
  mkdirSync(o.daten, { recursive: true });
  const merker = join(o.daten, '.geschuetzt');
  if (plattform !== 'win32' || existsSync(merker)) return;
  const [, sid] = execFileSync('whoami', ['/user', '/fo', 'csv', '/nh'], { encoding: 'utf8', windowsHide: true })
    .trim()
    .split(',')
    .map((x) => x.replace(/^"|"$/g, ''));
  if (!/^S-1-[\d-]+$/.test(sid ?? '')) throw new Error(`Windows-Benutzer nicht erkannt (whoami: ${sid})`);
  execFileSync(
    'icacls',
    [o.daten, '/inheritance:r', '/grant:r', `*${sid}:(OI)(CI)F`, '*S-1-5-18:(OI)(CI)F', '*S-1-5-32-544:(OI)(CI)F', '/T', '/Q'],
    { windowsHide: true },
  );
  writeFileSync(merker, '');
}
