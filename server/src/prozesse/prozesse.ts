/**
 * Mehrere Prozesse für Anfragen (#745): `ABLAGO_PROZESSE` – eine feste Zahl gilt, wie sie ist; `auto` = 2 Prozesse, wenn
 * der Container mindestens 4 Kerne und 8 GB Arbeitsspeicher darf, sonst 1 (#1259, {@link empfohleneProzesse}). Ohne
 * `ABLAGO_PROZESSE` gilt `auto` – bei dms-komplett seit #1259 („dann kann es über den Container beschränkt werden, wie
 * viel man an Ressourcen freigibt“), beim Image `dms` mit eigener Datenbank seit #1309 nach derselben Regel. Weg zurück:
 * `ABLAGO_PROZESSE=1`.
 *
 * Aufbau mit `node:cluster`:
 * - Der **Hauptprozess** ist schlank (lädt nur diese Datei): Er startet die Prozesse, startet einen abgestürzten neu,
 *   reicht Nachrichten zwischen ihnen weiter und beendet beim Herunterfahren alle. Selbst beantwortet er keine Anfrage;
 *   den Port teilt er den Prozessen zu (Verteilung reihum).
 * - **Prozess 1 ist der Leiter.** Er startet zuerst – mit der Startseite „Ablago startet …“ (#802), den Migrationen
 *   und den einmaligen Arbeiten beim Start – und erledigt alle **Hintergrundarbeit**: Zeitpläne, Texterkennung,
 *   Vorschaubilder, Ereignisse und Automatisierungen, Paket-Läufer (genau einmal, er hält die API-Schlüssel der
 *   Pakete), Eingangsordner, Postfächer, Sicherung und Wiederherstellung. Daneben beantwortet er Anfragen wie alle.
 * - Erst wenn der Leiter bereit ist, starten die **weiteren Prozesse**: ohne Startseite und ohne Migrationen, nur für
 *   Anfragen. Was dabei Hintergrundarbeit anstößt, geht als Meldung oder Aufruf an den Leiter ({@link Verbund}).
 *
 * Zustand zwischen Anfragen steht seit #744 in der Datenbank; Anmeldungen überstehen den Neustart eines Prozesses.
 * Mit einem Prozess gibt es keinen Hauptprozess: {@link einzeln} erledigt alles im eigenen Prozess.
 */
import cluster, { type Worker } from 'node:cluster';
import { randomBytes } from 'node:crypto';
import { availableParallelism, totalmem } from 'node:os';
import { Fachfehler } from '../grundlagen/fehler';
import { protokoll } from '../protokoll/protokoll';
import { ausnahmeArt, Buendel, Protokollsammlung, rohAus, type Rohmeldung, type Sammelstand } from '../lasttest/protokollsammlung';
import { dateiLeser, liesCgroup, type Leser } from '../system/systemlast';
import { HALDE_MIN_MB, MB, SPEICHER_RESERVE, ZWEI_PROZESSE_SPEICHER_AB } from '../grundlagen/grenzen';

export const PROZESSE_MAX = 16;
/**
 * Höchstens so viele nimmt `auto` (#874). Vorher 4: Auf dem NAS (#576) wurde mit 4 Prozessen nur der Median schneller –
 * mit PostgreSQL im selben Container wie in einem eigenen sank die Grenze der Stufe groß, der Arbeitsspeicher stieg auf
 * 3,5 GB (mit Speichern 5,8 GB). Mit 2 Prozessen (#1259, NAS mit 6 Threads und 16 GB): klein 697 statt 497 Anfragen je
 * Sekunde, Belastungsgrenze 450 statt 250 gleichzeitig, zusammen knapp 3 GB. Ein dritter hülfe dort kaum.
 */
export const PROZESSE_EMPFOHLEN_MAX = 2;
/** Ab so vielen Kernen, die der Container darf, nimmt `auto` zwei Prozesse (#1259); Arbeitsspeicher: `ZWEI_PROZESSE_SPEICHER_AB`. */
export const ZWEI_PROZESSE_KERNE_AB = 4;
/** Reserve für PostgreSQL, Dateizwischenspeicher und System (#874) – Grundlage der Halde je Prozess. */
export { SPEICHER_RESERVE };

export interface ProzessEinstellung {
  anzahl: number;
  /** `auto`: ABLAGO_PROZESSE=auto oder – ohne ABLAGO_PROZESSE – die Vorgabe (dann `autoVorgabe`; #1259, im Image `dms` seit #1309). */
  quelle: 'vorgabe' | 'umgebung' | 'auto';
  autoVorgabe?: boolean;
  /** Nutzbare Kerne und Arbeitsspeicher (Grenze des Containers, sonst des Rechners) – Grundlage der Empfehlung. */
  kerne: number;
  speicher: number | null;
  /** Woher Kerne und Arbeitsspeicher stammen (#1259): Grenze des Containers (cgroup) oder der ganze Rechner. */
  herkunft?: { kerne: 'container' | 'rechner'; speicher: 'container' | 'rechner' };
  /** PostgreSQL im selben Container (dms-komplett)? */
  datenbankImContainer?: boolean;
  /** Was `auto` begrenzt hat (Protokoll, Systemzustand): Kerne, Speicher, Verbindungen oder die Höchstzahl. */
  begrenzt?: 'kerne' | 'speicher' | 'verbindungen' | 'hoechstens';
  /** Ungültiger Wert von ABLAGO_PROZESSE (dann gilt 1); den Hinweis schreibt der Leiter ins Protokoll. */
  ungueltig?: string;
}

/**
 * Obergrenze der Halde der weiteren Prozesse in MB (#874, `--max-old-space-size`): Node.js richtet die Halde nach dem
 * Speicher des ganzen Containers aus – jeder Prozess für sich. Mit mehreren Prozessen rechnet so jeder, er hätte den
 * Container allein; unter Last wächst die Halde (vor allem Abfall, den V8 spät einsammelt) in allen zugleich. Darum
 * bekommt jeder weitere Prozess 60 % seines Anteils (Speicher − Reserve, geteilt durch die Prozesse), mindestens 1024 MB,
 * höchstens 1536 MB. Gemessen (2 Kerne, 2 Prozesse, mittel + Speichern): mit 1024 MB je Prozess 650–770 MB statt
 * 990–1060 MB, die Halde höchstens 330 statt 690 MB; im Leerlauf belegt ein Prozess rund 190 MB Halde. Den Leiter
 * begrenzt `haldeLeiter` (#891). Der Hauptprozess (nur Leitung) bleibt ohne Grenze.
 * null: ein Prozess oder schon von Hand gesetzt (`NODE_OPTIONS` bzw. Argumente von Node.js) – dann bleibt es dabei.
 */
export { HALDE_MIN_MB };
export const HALDE_MAX_MB = 1536;
export function haldeJeProzess(
  e: Pick<ProzessEinstellung, 'anzahl' | 'speicher'>,
  gesetzt: string[] = [...process.execArgv, process.env.NODE_OPTIONS ?? ''],
): number | null {
  if (e.anzahl <= 1 || gesetzt.some((a) => a.includes('--max-old-space-size'))) return null;
  if (e.speicher === null) return HALDE_MAX_MB;
  const anteil = (e.speicher - SPEICHER_RESERVE) / e.anzahl / MB;
  return Math.max(HALDE_MIN_MB, Math.min(HALDE_MAX_MB, Math.floor(anteil * 0.6)));
}

/**
 * Obergrenze der Halde des Leiters (Prozess 1) in MB (#891): Er beantwortet Anfragen wie die anderen und erledigt dazu die
 * Arbeit im Hintergrund (Sicherung, Texterkennung, Pakete) – darum 512 MB mehr als die weiteren Prozesse. Ohne Grenze
 * wuchs er auf dem NAS (2 Prozesse, groß + Speichern) auf 2,6 GB (Halde 2,3 GB), Prozess 2 mit Grenze auf 1,3 GB.
 * null wie bei `haldeJeProzess`: ein Prozess oder von Hand gesetzt.
 */
export const HALDE_LEITER_MEHR_MB = 512;
export function haldeLeiter(halde: number | null): number | null {
  return halde === null ? null : halde + HALDE_LEITER_MEHR_MB;
}

/** So viele Prozesse tragen die Verbindungen (`ABLAGO_DB_VERBINDUNGEN` zusammen): Leiter 6, jeder weitere 2 (#874). */
export const prozesseFuerVerbindungen = (gesamt: number) => Math.max(1, 1 + Math.floor((gesamt - 6) / 2));

/**
 * Empfehlung (`auto`, #874, seit #1259): 2 Prozesse, wenn mindestens 4 Kerne und 8 GB Arbeitsspeicher da sind, sonst 1
 * (Raspberry Pi, kleine NAS) – mit oder ohne PostgreSQL im selben Container. Dazu müssen die Verbindungen reichen (wenn
 * `ABLAGO_DB_VERBINDUNGEN` gesetzt ist). Bis #1259: Kerne − 1 und je Prozess rund 1 GB, höchstens 2.
 */
export function empfohleneProzesse(
  kerne: number,
  speicher: number | null,
  o: { verbindungen?: number | null } = {},
): { anzahl: number; begrenzt: NonNullable<ProzessEinstellung['begrenzt']> } {
  const grenzen: Array<[number, NonNullable<ProzessEinstellung['begrenzt']>]> = [
    [PROZESSE_EMPFOHLEN_MAX, 'hoechstens'],
    [kerne >= ZWEI_PROZESSE_KERNE_AB ? PROZESSE_EMPFOHLEN_MAX : 1, 'kerne'],
    ...(speicher !== null
      ? [[speicher >= ZWEI_PROZESSE_SPEICHER_AB ? PROZESSE_EMPFOHLEN_MAX : 1, 'speicher'] as [number, 'speicher']]
      : []),
    ...(o.verbindungen ? [[prozesseFuerVerbindungen(o.verbindungen), 'verbindungen'] as [number, 'verbindungen']] : []),
  ];
  const [n, begrenzt] = grenzen.reduce((a, b) => (b[0] < a[0] ? b : a));
  return { anzahl: Math.max(1, n), begrenzt };
}

/** Kerne und Arbeitsspeicher des Rechners (Tests geben sie vor). */
export interface Rechner {
  kerne: number;
  speicher: number;
}
const DIESER_RECHNER = (): Rechner => ({ kerne: availableParallelism(), speicher: totalmem() });

/**
 * Was der Container darf (#1259): cgroup v2 (`cpu.max`, `memory.max`), sonst v1 – höchstens so viel, wie der Rechner
 * hat. `availableParallelism` kennt schon die zugeteilten Kerne (`--cpuset-cpus`), nicht aber eine Quote (`--cpus`).
 */
export function nutzbar(
  lies: Leser = dateiLeser,
  r: Rechner = DIESER_RECHNER(),
): Pick<ProzessEinstellung, 'kerne' | 'speicher'> & { herkunft: NonNullable<ProzessEinstellung['herkunft']> } {
  const c = liesCgroup(lies);
  const kerneC = c.kerne !== null && c.kerne < r.kerne;
  const speicherC = c.grenze !== null && c.grenze < r.speicher;
  return {
    kerne: Math.max(1, Math.round((kerneC ? c.kerne! : r.kerne) * 100) / 100),
    speicher: speicherC ? c.grenze : r.speicher,
    herkunft: { kerne: kerneC ? 'container' : 'rechner', speicher: speicherC ? 'container' : 'rechner' },
  };
}

export function prozesseAus(env: Record<string, string | undefined>, lies: Leser = dateiLeser, rechner?: Rechner): ProzessEinstellung {
  const { kerne, speicher, herkunft } = nutzbar(lies, rechner);
  const datenbankImContainer = env.ABLAGO_VARIANTE === 'komplett';
  const roh = env.ABLAGO_PROZESSE?.trim();
  const auto = (autoVorgabe: boolean): ProzessEinstellung => {
    const v = Number(env.ABLAGO_DB_VERBINDUNGEN?.trim());
    const verbindungen = Number.isInteger(v) && v >= 2 && v <= 100 ? v : null;
    return {
      ...empfohleneProzesse(kerne, speicher, { verbindungen }),
      quelle: 'auto',
      ...(autoVorgabe ? { autoVorgabe } : {}),
      kerne,
      speicher,
      herkunft,
      datenbankImContainer,
    };
  };
  // Ohne ABLAGO_PROZESSE: automatisch – dms-komplett seit #1259, das Image `dms` (eigene Datenbank) seit #1309.
  if (!roh) return auto(true);
  if (roh.toLowerCase() === 'auto') return auto(false);
  const n = Number(roh);
  if (!Number.isInteger(n) || n < 1 || n > PROZESSE_MAX) {
    return { anzahl: 1, quelle: 'vorgabe', kerne, speicher, herkunft, datenbankImContainer, ungueltig: roh };
  }
  return { anzahl: n, quelle: 'umgebung', kerne, speicher, herkunft, datenbankImContainer };
}

/** Ein Prozess von Ablago, wie der Hauptprozess ihn kennt. */
export interface ProzessInfo {
  nr: number;
  pid: number;
  leiter: boolean;
}

/**
 * Abgestürzte und neu gestartete Prozesse seit dem Start (#874), für Lasttest und Systemzustand: Anzahl und die letzten
 * zehn mit Nummer, Code bzw. Signal (z. B. SIGKILL vom Kernel bei zu wenig Arbeitsspeicher, SIGABRT bei voller Halde).
 */
export interface Neustarts {
  anzahl: number;
  letzte: Array<{ nr: number; code: number | null; signal: string | null; zeit: string; ausnahme?: string | null }>;
}
const KEINE_NEUSTARTS: Neustarts = { anzahl: 0, letzte: [] };

/** Bearbeitet einen Aufruf; `teil` schickt Zwischenstände (z. B. Teile einer Antwort) an den Aufrufer. */
export type Bediener = (args: unknown[], teil: (wert: unknown) => void) => unknown;

/**
 * Verbindung zu den anderen Prozessen. Mit einem Prozess ({@link einzeln}) bleibt alles im eigenen.
 * - `rufe`: Aufruf beim Leiter mit Ergebnis (Fehler kommen als Fachfehler mit Status zurück).
 * - `melde`: Meldung ohne Antwort an den Leiter, an alle (auch an sich selbst) oder an alle anderen.
 * - `frageAlle`: denselben Aufruf in jedem Prozess (z. B. Arbeitsspeicher und Wartezeit für den Systemzustand), auf
 *   Wunsch mit Argumenten (z. B. Filter des Protokolls, #1490).
 */
export interface Verbund {
  /** Mehr als ein Prozess (mit Hauptprozess)? */
  readonly mehrere: boolean;
  readonly anzahl: number;
  readonly nr: number;
  readonly leiter: boolean;
  /** Erster Start des Leiters: Startseite, Migrationen und Arbeiten beim Start (nach einem Neustart nur ohne Startseite). */
  readonly erster: boolean;
  /** Gemeinsamer Zugangsschlüssel für den Befehl `dms` (#244); null = jeder Prozess erzeugt seinen eigenen. */
  readonly konsole: string | null;
  /** Prozess-Id des Hauptprozesses (null mit einem Prozess). */
  readonly primaer: number | null;
  bediene(name: string, f: Bediener): void;
  rufe<T>(name: string, args?: unknown[], o?: { teil?: (wert: unknown) => void; ms?: number }): Promise<T>;
  melde(name: string, daten?: unknown, an?: 'leiter' | 'alle' | 'andere'): void;
  hoere(name: string, f: (daten: unknown) => void): void;
  frageAlle<T>(name: string, ms?: number, args?: unknown[]): Promise<Array<ProzessInfo & { wert: T | null }>>;
  prozesse(): ProzessInfo[];
  /** Neustarts abgestürzter Prozesse seit dem Start (#874); mit der Art der Ausnahme, wenn der Prozess sie meldete (#895). */
  neustarts(): Neustarts;
  /** Warnungen und Fehler aller Prozesse, zusammengefasst (#895); null, wenn der Hauptprozess nicht antwortet. */
  meldungen(): Promise<Sammelstand | null>;
  /** Vor dem Beenden nach einem unerwarteten Fehler (#895): Art der Ausnahme an den Hauptprozess (für die Neustarts). */
  absturz(e: unknown): void;
  /** Dieser Prozess lauscht am Port. */
  bereit(): void;
  /** Ganz Ablago beenden (z. B. Neustart nach einer Wiederherstellung). false: nur ein Prozess – der Aufrufer beendet sich selbst. */
  beendeAlle(grund: string): boolean;
}

const KANAL = 'dms-prozesse';
/** Wartezeit eines Aufrufs beim Leiter, wenn der Aufrufer keine nennt. */
export const RUF_MS = 10 * 60_000;

/**
 * Fehler über Prozessgrenzen. `schluessel`: Text aus den Sprachdateien (`meldungen.prozesse.*`) – der Hauptprozess lädt
 * keine Sprachdateien, er schickt nur den Schlüssel; übersetzt wird beim Empfänger.
 */
interface Fehlerbild {
  status?: number;
  message: string;
  details?: unknown;
  schluessel?: string;
}
type Uebersetzer = (schluessel: string) => string;
const alsFehlerbild = (e: unknown): Fehlerbild =>
  e instanceof Fachfehler
    ? { status: e.status, message: e.message, details: e.details }
    : { message: e instanceof Error ? e.message : String(e) };
const ausFehlerbild = (f: Fehlerbild, t: Uebersetzer) => {
  const text = f.schluessel ? t(f.schluessel) : f.message;
  return f.status ? new Fachfehler(f.status, text, f.details) : new Error(text);
};

/** Gemeinsam für beide Arten: Bediener und Hörer im eigenen Prozess. */
abstract class Grund {
  protected bediener = new Map<string, Bediener>();
  protected hoerer = new Map<string, Array<(d: unknown) => void>>();
  bediene(name: string, f: Bediener) {
    this.bediener.set(name, f);
  }
  hoere(name: string, f: (d: unknown) => void) {
    this.hoerer.set(name, [...(this.hoerer.get(name) ?? []), f]);
  }
  protected verteile(name: string, daten: unknown) {
    for (const f of this.hoerer.get(name) ?? []) {
      try {
        f(daten);
      } catch (e) {
        protokoll.modul('system').warn('Meldung zwischen Prozessen nicht verarbeitet', { meldung: name, fehler: (e as Error).message });
      }
    }
  }
  protected async lokal(name: string, args: unknown[], teil: (w: unknown) => void): Promise<unknown> {
    const f = this.bediener.get(name);
    if (!f) throw new Error(`Unbekannter Aufruf zwischen Prozessen: ${name}`);
    return f(args, teil);
  }
}

/** Sammlung im eigenen Prozess (ein Prozess oder Hauptprozess): einmal angelegt, meldet sich beim Protokoll an. */
let eigeneSammlung: Protokollsammlung | null = null;
function sammlungHier(nr: number): Protokollsammlung {
  if (!eigeneSammlung) {
    const s = new Protokollsammlung();
    eigeneSammlung = s;
    protokoll.beobachte((e) => {
      const m = rohAus(e);
      if (m) s.nimm(m, nr);
    });
  }
  return eigeneSammlung;
}

/** Ein Prozess (Vorgabe): Aufrufe und Meldungen bleiben im eigenen Prozess. */
class Einzeln extends Grund implements Verbund {
  readonly mehrere = false;
  readonly anzahl = 1;
  readonly nr = 1;
  readonly leiter = true;
  readonly erster = true;
  readonly konsole = null;
  readonly primaer = null;
  async rufe<T>(name: string, args: unknown[] = [], o: { teil?: (w: unknown) => void } = {}): Promise<T> {
    return (await this.lokal(name, args, o.teil ?? (() => {}))) as T;
  }
  melde(name: string, daten?: unknown, an: 'leiter' | 'alle' | 'andere' = 'leiter') {
    if (an !== 'andere') queueMicrotask(() => this.verteile(name, daten));
  }
  async frageAlle<T>(name: string, _ms?: number, args: unknown[] = []): Promise<Array<ProzessInfo & { wert: T | null }>> {
    const wert = this.bediener.has(name) ? ((await this.lokal(name, args, () => {}).catch(() => null)) as T) : null;
    return [{ nr: 1, pid: process.pid, leiter: true, wert }];
  }
  prozesse(): ProzessInfo[] {
    return [{ nr: 1, pid: process.pid, leiter: true }];
  }
  neustarts(): Neustarts {
    return KEINE_NEUSTARTS;
  }
  constructor() {
    super();
    sammlungHier(1);
  }
  async meldungen() {
    return sammlungHier(1).stand();
  }
  absturz() {}
  bereit() {}
  beendeAlle() {
    return false;
  }
}

/** Ein Prozess für alle Fälle ohne Hauptprozess (Tests, `ABLAGO_PROZESSE=1`). */
export const einzeln = (): Verbund => new Einzeln();

interface Rolle {
  nr: number;
  leiter: boolean;
  erster: boolean;
  konsole: string;
  anzahl: number;
  primaer: number;
}
type Nachricht = { dms: typeof KANAL; art: string; [k: string]: unknown };

/** Ein Prozess unter dem Hauptprozess (`cluster.isWorker`). */
class Teil extends Grund implements Verbund {
  readonly mehrere = true;
  readonly anzahl: number;
  readonly nr: number;
  readonly leiter: boolean;
  readonly erster: boolean;
  readonly konsole: string;
  readonly primaer: number;
  private liste: ProzessInfo[] = [];
  private abstuerze: Neustarts = KEINE_NEUSTARTS;
  private offen = new Map<
    number,
    { ok: (w: unknown) => void; nein: (e: Error) => void; teil?: (w: unknown) => void; uhr: NodeJS.Timeout }
  >();
  private naechste = 1;

  constructor(
    r: Rolle,
    private t: Uebersetzer,
  ) {
    super();
    this.nr = r.nr;
    this.leiter = r.leiter;
    this.erster = r.erster;
    this.konsole = r.konsole;
    this.anzahl = r.anzahl;
    this.primaer = r.primaer;
    this.liste = [{ nr: r.nr, pid: process.pid, leiter: r.leiter }];
    process.on('message', (m: Nachricht) => {
      if (m?.dms === KANAL) void this.empfange(m);
    });
    // Warnungen und Fehler (#895) gebündelt an den Hauptprozess – er sammelt für alle, auch über einen Absturz hinaus.
    const b = new Buendel((eintraege: Rohmeldung[]) => this.sende({ art: 'protokoll', eintraege }));
    protokoll.beobachte((e) => {
      const m = rohAus(e);
      if (m) b.nimm(m);
    });
    // Ohne Hauptprozess (abgestürzt, beendet) gibt es keine Anfragen mehr: geordnet beenden.
    process.on('disconnect', () => process.kill(process.pid, 'SIGTERM'));
  }

  private sende(m: Record<string, unknown>) {
    if (process.connected) process.send!({ dms: KANAL, ...m });
  }

  private async empfange(m: Nachricht) {
    switch (m.art) {
      case 'rufe': {
        const id = m.id;
        try {
          const wert = await this.lokal(String(m.name), (m.args as unknown[]) ?? [], (w) => this.sende({ art: 'teil', id, wert: w }));
          this.sende({ art: 'antwort', id, ok: true, wert });
        } catch (e) {
          this.sende({ art: 'antwort', id, ok: false, fehler: alsFehlerbild(e) });
        }
        return;
      }
      case 'antwort': {
        const p = this.offen.get(Number(m.id));
        if (!p) return;
        this.offen.delete(Number(m.id));
        clearTimeout(p.uhr);
        if (m.ok) p.ok(m.wert);
        else p.nein(ausFehlerbild(m.fehler as Fehlerbild, this.t));
        return;
      }
      case 'teil':
        this.offen.get(Number(m.id))?.teil?.(m.wert);
        return;
      case 'meldung':
        this.verteile(String(m.name), m.daten);
        return;
      case 'prozesse':
        this.liste = m.liste as ProzessInfo[];
        if (m.neustarts) this.abstuerze = m.neustarts as Neustarts;
        return;
    }
  }

  private warte<T>(m: Record<string, unknown>, ms: number, teil?: (w: unknown) => void): Promise<T> {
    const id = this.naechste++;
    return new Promise<T>((ok, nein) => {
      const uhr = setTimeout(() => {
        if (this.offen.delete(id)) nein(new Fachfehler(504, this.t('meldungen.prozesse.keine-antwort')));
      }, ms);
      uhr.unref?.();
      this.offen.set(id, { ok: ok as (w: unknown) => void, nein, teil, uhr });
      this.sende({ ...m, id });
    });
  }

  async rufe<T>(name: string, args: unknown[] = [], o: { teil?: (w: unknown) => void; ms?: number } = {}): Promise<T> {
    if (this.leiter) return (await this.lokal(name, args, o.teil ?? (() => {}))) as T;
    return this.warte<T>({ art: 'rufe', name, args }, o.ms ?? RUF_MS, o.teil);
  }

  melde(name: string, daten?: unknown, an: 'leiter' | 'alle' | 'andere' = 'leiter') {
    if (an === 'leiter' && this.leiter) {
      queueMicrotask(() => this.verteile(name, daten));
      return;
    }
    this.sende({ art: 'melde', an, name, daten });
  }

  frageAlle<T>(name: string, ms = 2000, args: unknown[] = []): Promise<Array<ProzessInfo & { wert: T | null }>> {
    return this.warte({ art: 'frageAlle', name, ms, args }, ms + 1000);
  }

  prozesse() {
    return this.liste;
  }
  neustarts() {
    return this.abstuerze;
  }
  meldungen(): Promise<Sammelstand | null> {
    return this.warte<Sammelstand>({ art: 'meldungen' }, 3000).catch(() => null);
  }
  absturz(e: unknown) {
    this.sende({ art: 'absturz', ausnahme: ausnahmeArt(e) });
  }
  bereit() {
    this.sende({ art: 'bereit' });
  }
  beendeAlle(grund: string) {
    this.sende({ art: 'beenden', grund });
    return true;
  }
}

/** Verbund für diesen Prozess: unter einem Hauptprozess erst die Rolle erfragen, sonst {@link einzeln}. */
export async function verbundFuerProzess(): Promise<Verbund> {
  if (!cluster.isWorker) return einzeln();
  // Sprachdateien erst hier: Der Hauptprozess lädt sie nie.
  const { t } = await import('../sprache/sprache');
  const uebersetze: Uebersetzer = (k) => t(k as never);
  return new Promise((ok) => {
    const f = (m: Nachricht) => {
      if (m?.dms !== KANAL || m.art !== 'rolle') return;
      process.off('message', f);
      ok(new Teil(m as unknown as Rolle, uebersetze));
    };
    process.on('message', f);
    process.send!({ dms: KANAL, art: 'hallo' });
  });
}

/* ---------- Hauptprozess ---------- */

/** Neustart eines abgestürzten Prozesses: 1 s, dann doppelt so lange bis höchstens 60 s; nach 5 Minuten Laufzeit wieder 1 s. */
export const neustartWarten = (folge: number) => Math.min(60_000, 1000 * 2 ** folge);
const STABIL_MS = 5 * 60_000;
/**
 * So lange warten die Prozesse beim Beenden, bevor der Hauptprozess sie hart beendet (#1328): unter den 10 Sekunden, nach
 * denen `docker stop` (Vorgabe) den Container mit SIGKILL beendet – so beendet der Hauptprozess Säumige selbst, schreibt
 * es ins Protokoll und endet mit seinem Code. Früher 20 Sekunden, die Docker nie abwartete.
 */
export const BEENDEN_MS = 8_000;

/** Sammelfrage an alle Prozesse (`frageAlle`), im Hauptprozess. */
interface Sammlung {
  w: Worker;
  id: unknown;
  offen: Set<number>;
  werte: Array<ProzessInfo & { wert: unknown }>;
  uhr: NodeJS.Timeout;
}

/**
 * Stand und Abläufe des Hauptprozesses (#1278, Schritt 6b-2; vorher Teil von `leite`): Plätze der Prozesse,
 * weitergereichte Aufrufe, Sammelfragen, Neustarts und Beenden.
 */
class Leitung {
  private readonly log = protokoll.modul('system');
  private readonly halde: number | null;
  private readonly leiterHalde: number | null;
  private readonly konsole: string;
  private readonly plaetze = new Map<number, { w: Worker; bereit: boolean; seit: number }>();
  private readonly folgen = new Map<number, number>();
  /** Weitergereichte Aufrufe: Nummer beim Ziel → Absender und seine Nummer. */
  private readonly weiter = new Map<number, { w: Worker; id: unknown }>();
  /** Sammelfragen an alle: Nummer beim Ziel → Sammlung und Prozess. */
  private readonly fragen = new Map<number, { s: Sammlung; info: ProzessInfo }>();
  private naechste = 1;
  private readonly neustarts: Neustarts = { anzahl: 0, letzte: [] };
  private leiterWarBereit = false;
  private ende: number | null = null;
  /** Warnungen und Fehler aller Prozesse (#895): die eigenen direkt, die der anderen gebündelt per Nachricht. */
  private readonly sammlung: Protokollsammlung;
  /** Art der Ausnahme, die ein Prozess vor seinem Absturz meldete (#895) – für den Eintrag unter den Neustarts. */
  private readonly ausnahmen = new Map<number, string | null>();

  constructor(private readonly e: ProzessEinstellung) {
    this.halde = haldeJeProzess(e);
    this.leiterHalde = haldeLeiter(this.halde);
    cluster.setupPrimary({ serialization: 'advanced' });
    this.konsole = randomBytes(32).toString('base64url');
    this.sammlung = sammlungHier(0);
  }

  /**
   * Nachricht an einen Prozess. Ist er eben gestorben (z. B. SIGKILL), meldet `isConnected()` das erst etwas später;
   * das Schreiben scheitert dann mit EPIPE. Ohne Rückruf käme das als 'error' am Worker an und brächte den
   * Hauptprozess zu Fall (#1409). Die Nachricht ist ohnehin hinfällig – den Neustart übernimmt `beendet`.
   */
  private sende(w: Worker, m: Record<string, unknown>) {
    if (w.isConnected()) w.send({ dms: KANAL, ...m }, () => undefined);
  }
  private liste(): ProzessInfo[] {
    return [...this.plaetze].filter(([, p]) => p.w.process.pid).map(([nr, p]) => ({ nr, pid: p.w.process.pid!, leiter: nr === 1 }));
  }
  private verteileListe() {
    const l = this.liste();
    for (const p of this.plaetze.values()) this.sende(p.w, { art: 'prozesse', liste: l, neustarts: this.neustarts });
  }
  private sammlungFertig(s: Sammlung, k?: number) {
    if (k !== undefined) s.offen.delete(k);
    if (s.offen.size) return;
    clearTimeout(s.uhr);
    s.werte.sort((a, b) => a.nr - b.nr);
    this.sende(s.w, { art: 'antwort', id: s.id, ok: true, wert: s.werte });
  }

  /** Nachricht eines Prozesses. */
  private nachricht(nr: number, w: Worker, m: Nachricht) {
    if (m?.dms !== KANAL) return;
    switch (m.art) {
      case 'hallo':
        this.sende(w, {
          art: 'rolle',
          nr,
          leiter: nr === 1,
          erster: nr === 1 && !this.leiterWarBereit,
          konsole: this.konsole,
          anzahl: this.e.anzahl,
          primaer: process.pid,
        });
        this.verteileListe();
        return;
      case 'bereit':
        this.bereit(nr, w);
        return;
      case 'rufe':
        this.rufe(w, m);
        return;
      case 'antwort':
      case 'teil':
        this.antwort(m);
        return;
      case 'melde': {
        const an = m.an === 'alle' || m.an === 'andere' ? m.an : 'leiter';
        for (const [n, x] of this.plaetze) {
          if ((an === 'leiter' && n !== 1) || (an === 'andere' && x.w === w)) continue;
          this.sende(x.w, { art: 'meldung', name: m.name, daten: m.daten });
        }
        return;
      }
      case 'frageAlle':
        this.frageAlle(w, m);
        return;
      default:
        this.sonstige(nr, w, m);
    }
  }

  /** Protokoll, Meldungen, Absturz und Beenden. */
  private sonstige(nr: number, w: Worker, m: Nachricht) {
    switch (m.art) {
      case 'protokoll':
        for (const x of Array.isArray(m.eintraege) ? (m.eintraege as Rohmeldung[]) : []) this.sammlung.nimm(x, nr);
        return;
      case 'meldungen':
        this.sende(w, { art: 'antwort', id: m.id, ok: true, wert: this.sammlung.stand() });
        return;
      case 'absturz':
        this.ausnahmen.set(nr, typeof m.ausnahme === 'string' ? m.ausnahme : null);
        return;
      case 'beenden':
        this.log.warn(`Ablago wird ganz beendet: ${String(m.grund ?? '')}`);
        this.beendeAlle(0);
        return;
    }
  }

  /** Ein Prozess ist bereit; nach dem ersten „bereit“ des Leiters starten die übrigen. */
  private bereit(nr: number, w: Worker) {
    const p = this.plaetze.get(nr);
    if (p) p.bereit = true;
    this.log.info(`Prozess ${nr}${nr === 1 ? ' (Leiter)' : ''} ist bereit`, { pid: w.process.pid });
    if (nr === 1 && !this.leiterWarBereit) {
      this.leiterWarBereit = true;
      for (let i = 2; i <= this.e.anzahl; i++) this.starte(i);
    }
    this.verteileListe();
  }

  /** Aufruf an den Leiter weiterreichen; startet er noch, gleich mit 503 antworten. */
  private rufe(w: Worker, m: Nachricht) {
    const l = this.plaetze.get(1);
    if (!l?.bereit) {
      this.sende(w, {
        art: 'antwort',
        id: m.id,
        ok: false,
        fehler: { status: 503, message: '', schluessel: 'meldungen.prozesse.leiter-startet' },
      });
      return;
    }
    const k = this.naechste++;
    this.weiter.set(k, { w, id: m.id });
    this.sende(l.w, { art: 'rufe', id: k, name: m.name, args: m.args });
  }

  /** Antwort oder Teil: zur Sammelfrage oder zurück an den Absender des Aufrufs. */
  private antwort(m: Nachricht) {
    const k = Number(m.id);
    const f = this.fragen.get(k);
    if (f) {
      if (m.art === 'teil') return;
      this.fragen.delete(k);
      f.s.werte.push({ ...f.info, wert: m.ok ? m.wert : null });
      this.sammlungFertig(f.s, k);
      return;
    }
    const z = this.weiter.get(k);
    if (!z) return;
    if (m.art === 'antwort') this.weiter.delete(k);
    this.sende(z.w, { ...m, id: z.id });
  }

  /** Frage an alle Prozesse; wer nicht bereit ist oder bis zur Frist nicht antwortet, zählt mit null. */
  private frageAlle(w: Worker, m: Nachricht) {
    const s: Sammlung = {
      w,
      id: m.id,
      offen: new Set(),
      werte: [],
      uhr: setTimeout(
        () => {
          for (const k of s.offen) {
            const f = this.fragen.get(k);
            if (f) {
              this.fragen.delete(k);
              s.werte.push({ ...f.info, wert: null });
            }
          }
          s.offen.clear();
          this.sammlungFertig(s);
        },
        Number(m.ms) || 2000,
      ),
    };
    for (const i of this.liste()) {
      const x = this.plaetze.get(i.nr)!;
      if (!x.bereit && x.w !== w) {
        s.werte.push({ ...i, wert: null });
        continue;
      }
      const k = this.naechste++;
      this.fragen.set(k, { s, info: i });
      s.offen.add(k);
      this.sende(x.w, { art: 'rufe', id: k, name: m.name, args: Array.isArray(m.args) ? m.args : [] });
    }
    this.sammlungFertig(s);
  }

  /** Ein Prozess ist beendet: Wartende bekommen eine Antwort, Fragen verfallen; dann neu starten oder ganz enden. */
  private beendet(nr: number, w: Worker, code: number | null, signal: string | null) {
    const p = this.plaetze.get(nr);
    if (p?.w !== w) return;
    this.plaetze.delete(nr);
    this.raeumeAuf(nr, w);
    if (this.ende !== null) {
      if (!this.plaetze.size) process.exit(this.ende);
      return;
    }
    // Für Lasttest und Systemzustand (#874): Wer stürzt ab, mit welchem Code bzw. Signal?
    this.neustarts.anzahl++;
    this.neustarts.letzte = [
      ...this.neustarts.letzte,
      { nr, code, signal, zeit: new Date().toISOString(), ausnahme: this.ausnahmen.get(nr) ?? null },
    ].slice(-10);
    this.ausnahmen.delete(nr);
    this.verteileListe();
    if (nr === 1 && !this.leiterWarBereit) {
      // Start gescheitert: wie mit einem Prozess beenden – Docker startet den Container neu.
      this.log.error(`Ablago startet nicht (Prozess 1 beendet: ${signal ?? `Code ${code}`})`);
      process.exit(code ?? 1);
    }
    const folge = Date.now() - p.seit > STABIL_MS ? 0 : (this.folgen.get(nr) ?? 0);
    this.folgen.set(nr, folge + 1);
    const ms = neustartWarten(folge);
    // Nur Nummer, Code und Signal – der Grund steht im Protokoll des Prozesses selbst (ohne Geheimnisse).
    this.log.warn(`Prozess ${nr}${nr === 1 ? ' (Leiter)' : ''} beendet (${signal ?? `Code ${code}`}) – startet in ${ms / 1000} s neu`);
    setTimeout(() => {
      if (this.ende === null) this.starte(nr);
    }, ms);
  }

  /** Was noch auf den beendeten Prozess wartet, bekommt eine Antwort; Fragen von ihm verfallen. */
  private raeumeAuf(nr: number, w: Worker) {
    for (const [k, z] of this.weiter) {
      if (z.w === w) this.weiter.delete(k);
      else if (nr === 1) {
        this.weiter.delete(k);
        this.sende(z.w, {
          art: 'antwort',
          id: z.id,
          ok: false,
          fehler: { status: 503, message: '', schluessel: 'meldungen.prozesse.leiter-neu' },
        });
      }
    }
    for (const [k, f] of this.fragen)
      if (f.info.nr === nr) {
        this.fragen.delete(k);
        f.s.werte.push({ ...f.info, wert: null });
        this.sammlungFertig(f.s, k);
      }
  }

  private starte(nr: number) {
    // Halde (#874, #891): jeder Prozess begrenzt, der Leiter mit 512 MB mehr; null (ein Prozess, von Hand gesetzt): wie bisher.
    const grenze = nr === 1 ? this.leiterHalde : this.halde;
    cluster.setupPrimary({ execArgv: grenze ? [...process.execArgv, `--max-old-space-size=${grenze}`] : process.execArgv });
    const w = cluster.fork();
    this.plaetze.set(nr, { w, bereit: false, seit: Date.now() });
    w.on('message', (m: Nachricht) => this.nachricht(nr, w, m));
    w.on('exit', (code, signal) => this.beendet(nr, w, code, signal));
  }

  private beendeAlle(code: number) {
    if (this.ende !== null) return;
    this.ende = code;
    if (!this.plaetze.size) process.exit(code);
    for (const p of this.plaetze.values()) p.w.process.kill('SIGTERM');
    // Säumige (#1328): ins Protokoll, dann hart beenden.
    setTimeout(() => {
      if (this.plaetze.size)
        this.log.warn(
          `Beenden: Prozess ${[...this.plaetze.keys()].join(', ')} nach ${BEENDEN_MS / 1000} s noch nicht beendet – hart beendet`,
        );
      for (const p of this.plaetze.values()) p.w.process.kill('SIGKILL');
      process.exit(code);
    }, BEENDEN_MS).unref();
  }

  /** Signale anmelden, den Start ins Protokoll, den Leiter starten. */
  los() {
    const { e, halde } = this;
    process.on('SIGTERM', () => this.beendeAlle(0));
    process.on('SIGINT', () => this.beendeAlle(0));
    this.log.info(
      `Ablago startet mit ${e.anzahl} Prozessen (${e.autoVorgabe ? 'automatisch, Vorgabe' : `ABLAGO_PROZESSE${e.quelle === 'auto' ? '=auto' : ''}`}): Prozess 1 leitet und erledigt die Arbeit im Hintergrund, alle beantworten Anfragen`,
      {
        kerne: e.kerne,
        speicherMb: e.speicher === null ? null : Math.round(e.speicher / MB),
        herkunft: e.herkunft,
        ...(e.quelle === 'auto' ? { begrenzt: e.begrenzt } : {}),
        ...(halde ? { haldeLeiterMb: this.leiterHalde, haldeMb: halde } : {}),
      },
    );
    this.starte(1);
  }
}

/**
 * Der Hauptprozess: startet den Leiter, nach dessen „bereit“ die übrigen; reicht Aufrufe und Meldungen weiter, startet
 * Abgestürzte neu (der Leiter vor seinem ersten „bereit“ nicht – dann endet Ablago wie bisher mit seinem Code, und
 * Docker startet den Container neu). Kehrt nicht zurück.
 */
export function leite(e: ProzessEinstellung): Promise<never> {
  new Leitung(e).los();
  return new Promise<never>(() => {});
}
