/**
 * Dokumentwerkzeuge getrennt und begrenzt (#1354): Grenzen und Aufruf für `pdftoppm`, `pdftotext`, `qpdf` und die
 * anderen Programme, die Ablago für PDFs startet. Gemeinsam für den Werkzeugdienst (werkzeugdienst.ts, eigener Benutzer
 * im Image) und den Aufruf ohne ihn (Entwicklung, Container mit `--user`).
 *
 * - Jedes Programm startet über das Startprogramm `werkzeug-grenzen` (`ulimit …; exec "$@"`): Grenzen für
 *   Arbeitsspeicher (Adressraum), Rechenzeit und Größe einer geschriebenen Datei. `ulimit` setzt weiche und harte
 *   Grenze; das Programm kann sie nicht anheben. Das braucht keine Rechte und kein zusätzliches Paket (busybox, dash
 *   und bash kennen dieselben Schalter).
 * - Wird eine Grenze erreicht, endet nur dieses Programm (Speicher: die Anforderung scheitert; Rechenzeit: SIGXCPU,
 *   dann SIGKILL; Dateigröße: SIGXFSZ). Der Aufrufer bekommt einen gewöhnlichen Fehler wie bei einem kaputten PDF.
 * - Lässt sich eine Grenze nicht setzen, weil schon eine strengere gilt, bleibt die strengere.
 */
import { accessSync, constants } from 'node:fs';
import { delimiter, isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BLOECKE_JE_MB, KB_JE_MB, WERKZEUG_DATEI_MB, WERKZEUG_SPEICHER_MB_VORGABE } from '../grundlagen/grenzen';

/** Programme, die der Werkzeugdienst startet. Andere lehnt er ab. */
const WERKZEUG_NAMEN = [
  'pdftoppm',
  'pdftotext',
  'pdfinfo',
  'pdffonts',
  'pdfimages',
  'pdftocairo',
  'pdfseparate',
  'pdfunite',
  'pdfdetach',
  'pdfattach',
  'pdftohtml',
  'pdfsig',
  'qpdf',
  'gs',
  'tesseract',
] as const;
/** Name → derselbe Name: So stammt der Name, den der Dienst startet, aus dieser Liste, nie aus dem Auftrag. */
const WERKZEUGE: Readonly<Record<string, string>> = Object.fromEntries(WERKZEUG_NAMEN.map((n) => [n, n]));

const WERKZEUG_SPEICHER_MB_MIN = 128;
const WERKZEUG_SPEICHER_MB_MAX = 65_536;
/** Rechenzeit je Aufruf (s) – nur als Rückhalt; die Aufrufer setzen eigene, kürzere Zeitgrenzen (Wanduhr). */
const WERKZEUG_CPU_S = 900;
/** Längste Laufzeit eines Aufrufs ohne eigene Zeitgrenze (ms). */
export const WERKZEUG_ZEIT_MAX_MS = 15 * 60_000;

export interface WerkzeugGrenzen {
  /** Arbeitsspeicher in MB; null = ohne Grenze (`ABLAGO_WERKZEUG_SPEICHER_MB=0`). */
  speicherMb: number | null;
  cpuS: number;
  dateiMb: number;
  /** Ungültiger Wert in der Umgebung: Hinweis fürs Protokoll. */
  fehler?: string;
}

/** Grenzen aus der Umgebung. */
export function werkzeugGrenzenAus(env: Record<string, string | undefined>): WerkzeugGrenzen {
  const basis = { cpuS: WERKZEUG_CPU_S, dateiMb: WERKZEUG_DATEI_MB };
  const roh = env.ABLAGO_WERKZEUG_SPEICHER_MB?.trim();
  if (!roh) return { ...basis, speicherMb: WERKZEUG_SPEICHER_MB_VORGABE };
  const n = Number(roh);
  if (n === 0) return { ...basis, speicherMb: null };
  if (!Number.isInteger(n) || n < WERKZEUG_SPEICHER_MB_MIN || n > WERKZEUG_SPEICHER_MB_MAX)
    return {
      ...basis,
      speicherMb: WERKZEUG_SPEICHER_MB_VORGABE,
      fehler: `ABLAGO_WERKZEUG_SPEICHER_MB=${roh} ist ungültig (0 oder ${WERKZEUG_SPEICHER_MB_MIN}–${WERKZEUG_SPEICHER_MB_MAX}); es gilt ${WERKZEUG_SPEICHER_MB_VORGABE}.`,
    };
  return { ...basis, speicherMb: n };
}

/**
 * Das Startprogramm vor dem Werkzeug (deploy/image/werkzeug-grenzen.sh, im Image unter /usr/local/lib/ablago, im Linux-Paket
 * unter /usr/lib/ablago/bin): setzt
 * die Grenzen und ersetzt sich dann durch das Werkzeug (`exec`, gleiche PID). Ein festes Programm statt `sh -c`: Die
 * Argumente des Werkzeugs gehen unverändert über "$@" weiter.
 */
const STARTER = [
  '/usr/local/lib/ablago/werkzeug-grenzen',
  // Linux-Paket (#1958): neben server/ im Installationsordner (/usr/lib/ablago/bin), von server/dist aus.
  fileURLToPath(new URL('../../bin/werkzeug-grenzen', import.meta.url)),
  // Entwicklung und Tests: im Repository, von server/src/prozesse bzw. server/dist aus.
  fileURLToPath(new URL('../../../deploy/image/werkzeug-grenzen.sh', import.meta.url)),
  fileURLToPath(new URL('../../deploy/image/werkzeug-grenzen.sh', import.meta.url)),
];
let starter: string | null | undefined;
/** Pfad des Startprogramms; null, wenn es fehlt (dann ohne Grenzen, einmal ein Hinweis vom Aufrufer). */
function grenzenStarter(): string | null {
  if (starter === undefined) starter = STARTER.find((p) => findeProgramm(p) !== null) ?? null;
  return starter;
}

/** Aufruf mit Grenzen: das Startprogramm, die drei Grenzen, dann das Werkzeug (mit vollem Pfad) und seine Argumente. */
export function mitGrenzen(programm: string, args: readonly string[], g: WerkzeugGrenzen): { befehl: string; args: string[] } {
  const s = grenzenStarter();
  if (!s) return { befehl: programm, args: [...args] };
  const kb = g.speicherMb === null ? '' : String(g.speicherMb * KB_JE_MB);
  return { befehl: s, args: [kb, String(g.cpuS), String(g.dateiMb * BLOECKE_JE_MB), programm, ...args] };
}

/** Programm im Suchpfad finden (wie `spawn`); null, wenn es fehlt. So bleibt „fehlt“ ein ENOENT wie ohne Grenzen. */
export function findeProgramm(name: string, pfad = process.env.PATH ?? ''): string | null {
  const ausfuehrbar = (p: string) => {
    try {
      accessSync(p, constants.X_OK);
      return true;
    } catch {
      return false;
    }
  };
  if (name.includes('/')) return isAbsolute(name) && ausfuehrbar(name) ? name : null;
  for (const d of pfad.split(delimiter)) {
    if (!d) continue;
    const p = join(d, name);
    if (ausfuehrbar(p)) return p;
  }
  return null;
}

/** Ein Werkzeug nach seinem Namen (auch mit Pfad, z. B. /usr/bin/qpdf). */
/** Name des Werkzeugs aus der Liste (auch für einen Aufruf mit Pfad, z. B. /usr/bin/qpdf); null, wenn es keins ist. */
export function werkzeugName(befehl: string): string | null {
  const name = befehl.slice(befehl.lastIndexOf('/') + 1);
  return Object.hasOwn(WERKZEUGE, name) ? WERKZEUGE[name] : null;
}
export const istWerkzeug = (befehl: string) => werkzeugName(befehl) !== null;

/**
 * poppler meldet eine gescheiterte Speicheranforderung nur auf der Fehlerausgabe („Out of memory“, „Bogus memory
 * allocation size“) und endet trotzdem mit 0 – das Ergebnis ist dann leer oder kaputt (etwa ein Rasterbild ohne
 * Bildpunkte). Mit der Speichergrenze passiert das bei riesigen Seiten; als Fehler gilt es darum immer.
 */
export function speicherFehlerVon(befehl: string, stderr: string): string | null {
  const name = befehl.slice(befehl.lastIndexOf('/') + 1);
  if (!name.startsWith('pdf') && name !== 'qpdf') return null;
  const m = /^.{0,40}(Out of memory|Bogus memory allocation size|std::bad_alloc|cannot allocate memory)\b.*$/im.exec(stderr);
  return m ? `${name}: ${m[0].slice(0, 200)} – ${SPEICHER_HINWEIS}` : null;
}

/** Hinweis, wenn ein Werkzeug an die Speichergrenze stößt (#1354): nennt den Schalter, der hilft. */
const SPEICHER_HINWEIS = `das PDF braucht mehr Arbeitsspeicher, als ein Dokumentwerkzeug haben darf. Abhilfe: ABLAGO_WERKZEUG_SPEICHER_MB in der Compose-Datei erhöhen (Vorgabe ${WERKZEUG_SPEICHER_MB_VORGABE} MB).`;
