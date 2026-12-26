/**
 * Paket-Läufer (#338): Prüft ein WebAssembly-Modul, bevor es läuft. Die Prüfung macht `@basis-app/packages` (#2499); hier
 * steht, was Ablago davon zulässt, mit welchen Meldungen, und mit welchen Rechten der Läufer-Prozess startet.
 *
 * Schnittstelle eines Pakets („DMS-Paket-ABI 1“):
 * - Speicher wird importiert (`env.memory`, mit wasi-sdk: `-Wl,--import-memory`). So setzt der Läufer die
 *   Obergrenze; ein Modul mit eigenem Speicher wird abgelehnt.
 * - Importe nur aus `env` (nur memory), `wasi_snapshot_preview1` (ohne Dateisystem und Netz) und `dms`.
 * - Exporte: `dms_puffer(laenge) → zeiger` (Platz für die Eingabe), `dms_ereignis(zeiger, laenge) → 0|Fehler`,
 *   optional `dms_aktion(zeiger, laenge) → 0|Fehler`, optional `_initialize` (Reaktor-Modell von wasi-sdk).
 */
import { loadModule, ModuleError, type ModuleCheck } from '@basis-app/packages/module';
import { basisText } from '../sprache/sprache';

/** netz_strom, netz_weiter und teil seit DMS 0.124.0 (#444): Antworten Stück für Stück lesen und weitergeben. */
export const DMS_FUNKTIONEN = [
  'api',
  'api_binaer',
  'netz',
  'netz_strom',
  'netz_weiter',
  'teil',
  'datei',
  'antwort_laenge',
  'antwort_lesen',
  'ergebnis',
  'log',
  'speicher_lesen',
  'speicher_schreiben',
] as const;

/** Übersetzt und prüft ein Modul; wirft mit einer verständlichen Meldung. */
export function ladeModul(bytes: Uint8Array): { modul: WebAssembly.Module; pruefung: ModuleCheck } {
  try {
    const { module, check } = loadModule(bytes, { abi: 'dms' });
    // Was die Basis-App darüber hinaus kennt, bietet der Läufer (noch) nicht an.
    const fremd = check.host.filter((h) => !(DMS_FUNKTIONEN as readonly string[]).includes(h.name));
    if (fremd.length) throw new ModuleError('module.unknownImports', { imports: fremd.map((h) => `dms.${h.name}`).join(', ') });
    return { modul: module, pruefung: check };
  } catch (e) {
    throw e instanceof ModuleError ? new Error(basisText(e.key, e.values), { cause: e }) : e;
  }
}

/**
 * Rechte des Läufers im Betrieb (Berechtigungsmodell von Node): nur Lesen im Programmordner, Worker erlaubt, sonst nichts
 * (kein Schreiben, keine Kindprozesse, kein Zugriff auf Schlüssel und Daten des DMS). Netz (#1588): Seit Node 25 sperrt
 * das Modell auch das Netz – jeder Abruf eines Pakets scheiterte dann mit „fetch failed“. Welche Adressen ein Paket
 * erreichen darf, prüft der Läufer selbst (Manifest und bestätigte Dienst-Adressen); `--allow-net` gibt nur zurück, was
 * vor Node 25 galt.
 */
export function laeuferRechte(ordner: string, flags: ReadonlySet<string> = process.allowedNodeEnvironmentFlags): string[] {
  const netz = flags.has('--allow-net') ? ['--allow-net', '--disable-warning=ExperimentalWarning'] : [];
  return ['--permission', '--allow-worker', `--allow-fs-read=${ordner}`, ...netz, '--disable-warning=SecurityWarning'];
}

/** Nur Lade-Argumente an den Läufer weitergeben (z. B. --import tsx in Tests, Source Maps) – keine Test-, Debug- oder Berechtigungsschalter. */
export function ladeArgumente(argv: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (/^--(import|require|loader|experimental-loader)$/.test(a) && i + 1 < argv.length) {
      out.push(a, argv[++i]);
      continue;
    }
    if (/^--(import|require|loader|experimental-loader)=/.test(a) || a === '-r' || a === '--enable-source-maps' || a === '--no-warnings') {
      if (a === '-r' && i + 1 < argv.length) out.push(a, argv[++i]);
      else out.push(a);
    }
  }
  return out;
}
