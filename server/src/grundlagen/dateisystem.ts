/**
 * Umbenennen und Löschen, die unter Windows Dateisperren abwarten (#1959). Dort hält ein Virenscanner, die Suche oder
 * ein Vorschauprogramm eine frisch geschriebene Datei oft kurz offen; `rename` und `rm` scheitern dann mit EPERM, EBUSY
 * oder EACCES, obwohl es eine Zehntelsekunde später ginge. Unter Linux und macOS gibt es diese Sperren nicht; dort
 * sind beide genau die Funktionen aus node:fs/promises.
 *
 * Wiederholt wird nur bei diesen Codes, höchstens {@link VERSUCHE}-mal mit wachsender Pause (zusammen gut 3 s); dann
 * kommt der letzte Fehler wie gewohnt beim Aufrufer an.
 */
import * as fsp from 'node:fs/promises';
import type { RmOptions } from 'node:fs';

const VERSUCHE = 8;
const GESPERRT = new Set(['EPERM', 'EBUSY', 'EACCES']);
const WINDOWS = process.platform === 'win32';

const warte = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

/** Wiederholt `f`, solange es mit einer Sperre scheitert (nur unter Windows oder mit `immer`). */
export async function trotzSperre<T>(f: () => Promise<T>, o: { immer?: boolean; versuche?: number; pauseMs?: number } = {}): Promise<T> {
  if (!WINDOWS && !o.immer) return f();
  const versuche = o.versuche ?? VERSUCHE;
  for (let i = 1; ; i++) {
    try {
      return await f();
    } catch (e) {
      const code = (e as NodeJS.ErrnoException).code;
      if (i >= versuche || !code || !GESPERRT.has(code)) throw e;
      await warte((o.pauseMs ?? 25) * 2 ** (i - 1));
    }
  }
}

/** `rename` aus node:fs/promises; unter Windows mit Wiederholungen bei Dateisperren. */
export const rename = (von: string, nach: string): Promise<void> => trotzSperre(() => fsp.rename(von, nach));

/** `rm` aus node:fs/promises; unter Windows mit Wiederholungen bei Dateisperren (eigene von Node: `maxRetries`). */
export const rm = (pfad: string, o?: RmOptions): Promise<void> =>
  fsp.rm(pfad, WINDOWS ? { maxRetries: VERSUCHE - 1, retryDelay: 50, ...o } : o);

/** `unlink` aus node:fs/promises; unter Windows mit Wiederholungen bei Dateisperren. */
export const unlink = (pfad: string): Promise<void> => trotzSperre(() => fsp.unlink(pfad));
