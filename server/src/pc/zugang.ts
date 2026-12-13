/**
 * Ablago als Programm auf dem PC (#1960), die Seite von Ablago: Zugriffsstufe, Prüfung von `Host` und Gegenstelle,
 * Einlösen des Einmal-Links vom Starter. Der Starter (starter.ts) setzt `ABLAGO_VARIANTE=pc` und `ABLAGO_PC_STUFE`.
 *
 * Zugriffsstufen:
 *   1  Nur mein Windows-Benutzer (Vorgabe): Ablago hört nur auf 127.0.0.1. Anmelden geht nur über den Einmal-Link, den
 *      der Starter in den Datenordner des Windows-Benutzers schreibt – kein Passwort, auch keines anderer Konten. Ein
 *      anderer Benutzer am selben PC erreicht 127.0.0.1 zwar, kann den Link aber nicht lesen.
 *   2  Alle Benutzer dieses PCs: weiter nur 127.0.0.1, dazu Anmelden mit Passwort.
 *   3  Offen im Netzwerk: Ablago hört auf allen Adressen, Anmelden mit Passwort.
 *
 * Immer an (DNS-Rebinding): Ablago antwortet nur, wenn `Host` eine IP-Adresse, `localhost` oder – in Stufe 3 – der Name
 * dieses Rechners ist. Gegen untergeschobene Anfragen fremder Seiten (CSRF) schützt wie überall der Kopf `x-dms`.
 */
import { timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { isIP } from 'node:net';
import { join } from 'node:path';
import { rename, rm } from '../grundlagen/dateisystem';
import { EINMAL_DATEI, pruefwert, type EinmalEintrag } from './einmal';
import type { Stufe } from './orte';

export type { Stufe } from './orte';

/** Zugriffsstufe aus der Umgebung; `null`, wenn Ablago nicht als Programm auf dem PC läuft. */
export function pcStufeAus(env: Record<string, string | undefined>): Stufe | null {
  if (env.ABLAGO_VARIANTE !== 'pc') return null;
  const s = Number(env.ABLAGO_PC_STUFE);
  return s === 2 || s === 3 ? s : 1;
}

/** Namen, unter denen der Rechner in Stufe 3 erreichbar ist: Rechnername, mit `.local`, dazu ABLAGO_PC_NAMEN. */
export function rechnerNamen(env: Record<string, string | undefined>, rechner: string): string[] {
  const eigene = (env.ABLAGO_PC_NAMEN ?? '')
    .split(',')
    .map((n) => n.trim())
    .filter(Boolean);
  const r = rechner.trim();
  return [...new Set([...(r ? [r, `${r}.local`] : []), ...eigene].map((n) => n.toLowerCase()))];
}

/** Name aus `Host` ohne Port und Klammern; `null`, wenn er fehlt oder unlesbar ist. */
export function hostName(host: string | undefined): string | null {
  const h = (host ?? '').trim().toLowerCase();
  if (!h) return null;
  if (h.startsWith('[')) {
    const ende = h.indexOf(']');
    return ende > 1 ? h.slice(1, ende) : null;
  }
  // Ein IPv6-Literal ohne Klammern (mehrere „:“) gibt es in `Host` nicht – lieber ablehnen als raten.
  if ((h.match(/:/g) ?? []).length > 1) return null;
  return h.split(':')[0] || null;
}

const LOOPBACK = (n: string) => n === 'localhost' || n.endsWith('.localhost') || n === '::1' || /^127\.\d+\.\d+\.\d+$/.test(n);

/**
 * Darf eine Anfrage mit diesem `Host` beantwortet werden? Stufe 1 und 2 nur `localhost` und Loopback-Adressen, Stufe 3
 * zusätzlich jede IP-Adresse und die Namen des Rechners. Ein fremder Name heißt: Eine Webseite hat ihren Namen auf
 * diesen Rechner zeigen lassen (DNS-Rebinding) – dann nicht.
 */
export function hostErlaubt(host: string | undefined, stufe: Stufe, namen: readonly string[]): boolean {
  const n = hostName(host);
  if (!n) return false;
  if (LOOPBACK(n)) return true;
  if (stufe < 3) return false;
  return isIP(n) !== 0 || namen.includes(n);
}

/** Kommt die Anfrage von diesem Rechner? In Stufe 1 und 2 muss sie das (Ablago hört dort ohnehin nur auf 127.0.0.1). */
export function vonDiesemRechner(adresse: string | undefined): boolean {
  const a = (adresse ?? '').toLowerCase();
  return a === '::1' || /^(::ffff:)?127\.\d+\.\d+\.\d+$/.test(a);
}

/**
 * Wege, sich ohne Einmal-Link anzumelden: In Stufe 1 gesperrt – Passwort, Passkey, Anbieter, Passwort-Links, das
 * WebDAV-Laufwerk (Passwort im Kopf jeder Anfrage) und die Einrichtung (die macht Ablago am PC beim ersten Start selbst).
 */
const ANMELDEWEGE = [
  /^\/api\/konto\/anmelden(\/|$)/,
  /^\/api\/konto\/passkey\/(anmelden|optionen)$/,
  /^\/api\/konto\/anbieter\//,
  /^\/api\/konto\/passwort-(vergessen|setzen)$/,
  /^\/api\/konto\/link\//,
  /^\/api\/konto\/einrichten$/,
  /^\/webdav(\/|$)/,
];

export type Schranke = 'host' | 'gegenstelle' | 'anmeldeweg';

/** Was eine Anfrage am PC aufhält; `null`, wenn sie weiter darf. */
export function pcSchranke(
  a: { host: string | undefined; gegenstelle: string | undefined; pfad: string },
  stufe: Stufe,
  namen: readonly string[],
): Schranke | null {
  if (!hostErlaubt(a.host, stufe, namen)) return 'host';
  if (stufe < 3 && !vonDiesemRechner(a.gegenstelle)) return 'gegenstelle';
  const pfad = a.pfad.split('?')[0];
  if (stufe === 1 && ANMELDEWEGE.some((m) => m.test(pfad))) return 'anmeldeweg';
  return null;
}

/** Passt der Wert zum Prüfwert? Vergleich in fester Zeit. */
function passt(wert: string, erwartet: string) {
  const a = Buffer.from(pruefwert(wert), 'hex');
  const b = Buffer.from(erwartet, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Einmal-Link einlösen: Die Datei wird zuerst umbenannt – so gewinnt bei zwei gleichzeitigen Versuchen nur einer –,
 * dann gelesen und gelöscht. `true` nur, wenn der Wert passt und der Link noch gilt.
 */
export async function loeseEinmalLinkEin(geheim: string, wert: unknown, jetzt = Date.now()): Promise<boolean> {
  if (typeof wert !== 'string' || !/^[\w-]{20,100}$/.test(wert)) return false;
  const datei = join(geheim, EINMAL_DATEI);
  const genommen = `${datei}.${process.pid}.${jetzt}`;
  try {
    await rename(datei, genommen);
  } catch {
    return false;
  }
  try {
    const e = JSON.parse(await readFile(genommen, 'utf8')) as Partial<EinmalEintrag>;
    return typeof e.pruefwert === 'string' && typeof e.bis === 'number' && e.bis >= jetzt && passt(wert, e.pruefwert);
  } catch {
    return false;
  } finally {
    await rm(genommen, { force: true });
  }
}
