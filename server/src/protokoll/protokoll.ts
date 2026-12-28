import { AsyncLocalStorage } from 'node:async_hooks';

/**
 * Protokoll des DMS.
 *
 * - Jede Meldung gehört zu einem Modul (system, http, konto, ablage, werkbank, dokumente, datenbank, mail).
 * - Ausgabe als lesbare Zeile auf stdout – das sind die Container-Logs.
 * - Zusätzlich ein Ringpuffer der letzten 24 Stunden (höchstens 10.000 Einträge)
 *   für die Ansicht in der Werkbank. Er lebt im Arbeitsspeicher und beginnt nach
 *   einem Neustart leer; dauerhaft bleiben die Container-Logs.
 * - Der Debug-Modus lässt sich im laufenden Betrieb einschalten und schaltet sich
 *   nach einer Stunde selbst wieder ab.
 * - Wer die Anfrage gestellt hat, kommt aus dem Anfragekontext (AsyncLocalStorage),
 *   ohne dass jede Funktion den Benutzer durchreichen muss.
 */

export const STUFEN = ['trace', 'debug', 'info', 'warn', 'error', 'fatal'] as const;
export type Stufe = (typeof STUFEN)[number];
const RANG: Record<Stufe, number> = { trace: 10, debug: 20, info: 30, warn: 40, error: 50, fatal: 60 };
import { MODULE, type Modul } from '../../../shared/src/protokollmodule';
import { ohneGeheimnisse } from '../geheimnisse/geheimnis-sperre';
import { tDe } from '../sprache/sprache';
export { MODULE, type Modul };

export const AUFBEWAHRUNG_MS = 24 * 60 * 60 * 1000;
export const MAX_EINTRAEGE = 10_000;
/** Wie lange der Debug-Modus läuft – vom Schalter der Werkbank wie aus `ABLAGO_LOG_LEVEL=debug` (#1528, vorher eine Stunde). */
export const DEBUG_DAUER_MS = 24 * 60 * 60 * 1000;

export interface Eintrag {
  nr: number;
  zeit: string;
  stufe: Stufe;
  modul: string;
  text: string;
  benutzer?: string;
  anfrage?: string;
  daten?: Record<string, unknown>;
}

/** Stand des Debug-Modus (#1490: für alle Prozesse zusammengefasst in alleprozesse.ts). */
export interface DebugStand {
  an: boolean;
  bis: string | null;
  grundstufe: Stufe;
  /** Woher (#1528): `ABLAGO_LOG_LEVEL=debug` (Variable) oder der Schalter der Werkbank; null = aus. */
  quelle?: 'variable' | 'werkbank' | null;
  /** `ABLAGO_LOG_LEVEL=debug` lief 24 Stunden und ist seit diesem Zeitpunkt aus – die Variable steht noch in der Compose-Datei. */
  variableBeendet?: string | null;
}

/** Was zur laufenden Anfrage gehört (Benutzer, Anfrage-Id, Messwerte der Datenbank). */
export interface Kontext {
  anfrage: string;
  /** Methode und Pfad, z. B. „GET /api/mappen“. */
  pfad?: string;
  /** Methode und Routenmuster ohne Ids, z. B. „GET /api/mappen/:id“ (#909, für die Sammlung im Lasttest). */
  muster?: string;
  benutzer?: string;
  /** Womit die Anfrage angemeldet ist (#2316): Sitzung einer Person oder API-Schlüssel; fehlt ohne Anmeldung. */
  zugang?: 'person' | 'schluessel';
  /** Vertretung (#1357): E-Mail der vertretenen Person und wer vertritt – fachliche Zeilen mit `von` nennen beide. */
  vertretung?: { person: string; von: string };
  db: { anzahl: number; ms: number };
  /**
   * Rechte-Auswertung (#477): Wandzeit, in der mindestens eine Auswertung lief (überlappende zählen
   * einmal), und die Datenbankzeit darin (die zählt schon bei `db`).
   */
  rechte?: { ms: number; dbMs: number; offen: number; seit: number };
  /** Zahlen der Ansichten (#512): aus dem Zwischenspeicher („treffer“) oder neu gezählt, mit Dauer. */
  zwischenspeicher?: { art: 'treffer' | 'neu' | 'veraltet'; ms: number };
  /** Adresse, unter der die Anfrage kam, z. B. https://dms.example.org (für Links, solange keine Adresse gepflegt ist). */
  ursprung?: string;
  /**
   * Adresse der Anfrage, die Ablago selbst oder ein genannter Proxy gesehen hat (#2599); null, wenn sie nur gemeldet
   * ist. Fehlt außerhalb von Anfragen.
   */
  gesehen?: string | null;
  /** Wer anfragt (#742): Id der Person – eigene Änderungen zeigen die Zahlen sofort. */
  benutzerId?: string;
  /**
   * Haushaltsstand aus der Datenbank (#741), mit der Sitzung in derselben Abfrage gelesen (lesespeicher.ts). Gilt nur
   * für dieselbe Verbindung und denselben Haushalt, kurz und bis zur nächsten Änderung in dieser Anfrage.
   */
  staende?: {
    quelle: object;
    haushalt: string;
    werte: Partial<Record<'lesen' | 'zahlen' | 'mappen', number>>;
    aenderungen: number;
    zeit: number;
  };
  /** Änderungen über das Repo oder die Einstellungen in dieser Anfrage (#741): macht Gemerktes der Anfrage ungültig. */
  aenderungen?: number;
  /** Einmal je Anfrage gebildet (#741): Zugriff, Rollen. Gilt bis zur nächsten Änderung in dieser Anfrage. */
  jeAnfrage?: Map<string, { aenderungen: number; zeit: number; wert: Promise<unknown> }>;
  /**
   * Arbeit nach der Antwort (#928), angemeldet aus dem Dienst (`Dienst.nachDerAntwort`); http.ts gibt sie wie
   * `Antwort.danach` an den Nachlauf (#741). Fehlt das Feld (Tests, Hintergrund, nach dem Handler), läuft die Arbeit
   * sofort.
   */
  nachAntwort?: Array<() => Promise<unknown>>;
  /** Aufrufe externer Dienste in dieser Anfrage (#565, externmessung.ts): für Server-Timing `extern` – nur Metadaten. */
  extern?: import('../../../shared/src/extern').ExternAufruf[];
}
export const kontext = new AsyncLocalStorage<Kontext>();

export interface ProtokollFilter {
  seit?: number;
  stufe?: Stufe;
  modul?: string;
  benutzer?: string;
  anfrage?: string;
  suche?: string;
  /** Nur Einträge mit der Kennzeichnung „Sicherheit“ (#2317, `daten.sicherheit`). */
  sicherheit?: boolean;
  max?: number;
}

/** Modul, Person, Anfrage und die Kennzeichnung „Sicherheit“ (#2317) – was nicht gefragt ist, passt. */
const merkmalePassen = (e: Eintrag, f: ProtokollFilter): boolean =>
  (!f.modul || e.modul === f.modul) &&
  (!f.benutzer || e.benutzer === f.benutzer) &&
  (!f.anfrage || e.anfrage === f.anfrage) &&
  (!f.sicherheit || e.daten?.sicherheit === true);

export class Protokoll {
  private puffer: Eintrag[] = [];
  private nr = 0;
  private debugBis = 0;
  /** Aus der Datenbank (#1528, debugmodus.ts): bis wann `ABLAGO_LOG_LEVEL=debug` gilt, und ob er schon abgelaufen ist. */
  private variable: { bis: number; beendet: string | null } | null = null;
  private abschalten?: ReturnType<typeof setTimeout>;
  /** Wer Warnungen und Fehler mitbekommt (#895, Sammlung für den Lasttest). */
  private beobachter: Array<(e: Eintrag) => void> = [];

  constructor(
    private grund: Stufe = 'info',
    /** Ausgabe einer fertigen Zeile; in Tests abschaltbar. */
    private ausgabe: (zeile: string) => void = (z) => process.stdout.write(z + '\n'),
  ) {}

  get stufe(): Stufe {
    return this.debugAn ? 'debug' : this.grund;
  }
  get debugAn() {
    return this.debugBis > Date.now();
  }
  get debugStand(): DebugStand {
    const variable = !!this.variable && this.grund === 'debug' && this.variable.bis > Date.now();
    const bis = Math.max(this.debugAn ? this.debugBis : 0, variable ? this.variable!.bis : 0);
    return {
      an: this.debugAn || variable,
      bis: bis ? new Date(bis).toISOString() : null,
      grundstufe: this.grund,
      quelle: variable ? 'variable' : this.debugAn ? 'werkbank' : null,
      variableBeendet: this.variable?.beendet ?? null,
    };
  }
  /**
   * Stand aus der Datenbank anwenden (#1528, jede Minute in jedem Prozess): Grundstufe (nach Ablauf von
   * `ABLAGO_LOG_LEVEL=debug` wieder „info“), Ende des Schalters der Werkbank und die Angaben zur Variable.
   */
  wendeDebugAn(z: { grund: Stufe; werkbankBis: number; variable: { bis: number; beendet: string | null } | null }) {
    this.grund = z.grund;
    this.variable = z.variable;
    if (z.werkbankBis !== this.debugBis) {
      clearTimeout(this.abschalten);
      this.debugBis = z.werkbankBis;
    }
  }
  setzeGrundstufe(s: string | undefined) {
    if (s && (STUFEN as readonly string[]).includes(s)) this.grund = s as Stufe;
  }
  aktiv(s: Stufe) {
    return RANG[s] >= RANG[this.stufe];
  }

  /** Debug-Modus ein (für eine Stunde) oder aus. */
  setzeDebug(an: boolean) {
    clearTimeout(this.abschalten);
    this.debugBis = an ? Date.now() + DEBUG_DAUER_MS : 0;
    if (an) {
      this.abschalten = setTimeout(
        () => this.schreibe('info', 'system', tDe('meldungen.protokoll.debug-modus-nach-einer')),
        DEBUG_DAUER_MS,
      );
      this.abschalten.unref?.();
    }
    return this.debugStand;
  }

  schreibe(stufe: Stufe, modul: string, text: string, daten?: Record<string, unknown>) {
    if (!this.aktiv(stufe)) return;
    const k = kontext.getStore();
    const e: Eintrag = { nr: ++this.nr, zeit: new Date().toISOString(), stufe, modul, text };
    if (k?.benutzer) e.benutzer = k.benutzer;
    if (k?.anfrage) e.anfrage = k.anfrage;
    // Geheimnisse nie ins Protokoll (#1055): nur „eingerichtet: ja/nein“.
    if (daten && Object.keys(daten).length)
      e.daten = ohneGeheimnisse(
        k?.vertretung && daten.von === k.vertretung.person
          ? { ...daten, von: `${k.vertretung.person}${tDe('meldungen.http.vertreten-von', { wer: k.vertretung.von })}` }
          : daten,
      );
    this.puffer.push(e);
    this.aufraeumen();
    try {
      this.ausgabe(zeile(e));
    } catch {
      /* Ausgabe darf nie die Anwendung stören */
    }
    if (RANG[stufe] >= RANG.warn)
      for (const f of this.beobachter) {
        try {
          f(e);
        } catch {
          /* s. o. */
        }
      }
  }

  /** Warnungen und Fehler mitbekommen (#895); gibt eine Funktion zum Abmelden zurück. */
  beobachte(f: (e: Eintrag) => void): () => void {
    this.beobachter.push(f);
    return () => {
      this.beobachter = this.beobachter.filter((x) => x !== f);
    };
  }

  private aufraeumen() {
    const grenze = Date.now() - AUFBEWAHRUNG_MS;
    let weg = Math.max(0, this.puffer.length - MAX_EINTRAEGE);
    while (weg < this.puffer.length && Date.parse(this.puffer[weg].zeit) < grenze) weg++;
    if (weg) this.puffer.splice(0, weg);
  }

  /** Einträge nach Filter, neueste zuerst. */
  eintraege(f: ProtokollFilter = {}): Eintrag[] {
    this.aufraeumen();
    const q = f.suche?.toLowerCase();
    const r: Eintrag[] = [];
    for (let i = this.puffer.length - 1; i >= 0 && r.length < (f.max ?? 500); i--) {
      const e = this.puffer[i];
      if (f.seit && e.nr <= f.seit) break;
      if (f.stufe && RANG[e.stufe] < RANG[f.stufe]) continue;
      if (!merkmalePassen(e, f)) continue;
      if (q && !`${e.text} ${e.daten ? JSON.stringify(e.daten) : ''}`.toLowerCase().includes(q)) continue;
      r.push(e);
    }
    return r;
  }

  get anzahl() {
    return this.puffer.length;
  }
  /** Einträge je Modul (#682), für die Gruppen im Filter (#2318). */
  jeModul(): Record<string, number> {
    const z: Record<string, number> = {};
    for (const e of this.puffer) z[e.modul] = (z[e.modul] ?? 0) + 1;
    return z;
  }
  get letzteNr() {
    return this.nr;
  }

  /** Logger für ein Modul. */
  modul(name: Modul): Log {
    return {
      trace: (t, d) => this.schreibe('trace', name, t, d),
      debug: (t, d) => this.schreibe('debug', name, t, d),
      info: (t, d) => this.schreibe('info', name, t, d),
      warn: (t, d) => this.schreibe('warn', name, t, d),
      error: (t, d) => this.schreibe('error', name, t, d),
    };
  }

  /**
   * Wie {@link modul}, jeder Eintrag aber mit der Kennzeichnung „Sicherheit“ (#2317): Anmeldung, Anmeldeschutz,
   * Verwaltungsmodus und -recht. Danach filtert die Werkbank – die Stufe sagt nur noch, ob etwas auffällig ist.
   */
  sicherheit(name: Modul): Log {
    const an = (stufe: Stufe) => (t: string, d?: Record<string, unknown>) => this.schreibe(stufe, name, t, { ...d, sicherheit: true });
    return { trace: an('trace'), debug: an('debug'), info: an('info'), warn: an('warn'), error: an('error') };
  }

  /**
   * Pino-kompatibler Logger für Fastify (loggerInstance). Fastify-eigene Meldungen
   * landen im Modul „http“ bzw. „system“.
   */
  fuerFastify(bindungen: Record<string, unknown> = {}): FastifyLog {
    const self = this;
    const melde =
      (stufe: Stufe) =>
      (a?: unknown, b?: unknown, ...rest: unknown[]) => {
        if (!self.aktiv(stufe)) return;
        let text = '';
        let daten: Record<string, unknown> = {};
        if (typeof a === 'string')
          text = [a, b, ...rest]
            .filter((x) => x !== undefined)
            .map(String)
            .join(' ');
        else {
          if (a instanceof Error) daten = { fehler: fehlerText(a) };
          else if (a && typeof a === 'object') daten = serialisiere(a as Record<string, unknown>);
          text = typeof b === 'string' ? b : a instanceof Error ? a.message : '';
        }
        const modul = (daten.modul as string) ?? (bindungen.reqId ? 'http' : 'system');
        delete daten.modul;
        self.schreibe(stufe, modul, text || tDe('meldungen.protokoll.ohne-text'), daten);
      };
    const log: FastifyLog = {
      level: this.stufe,
      trace: melde('trace'),
      debug: melde('debug'),
      info: melde('info'),
      warn: melde('warn'),
      error: melde('error'),
      fatal: melde('fatal'),
      silent: () => {},
      child: (b: Record<string, unknown>) => self.fuerFastify({ ...bindungen, ...b }),
      isLevelEnabled: (s: string) => self.aktiv(s as Stufe),
    };
    return log;
  }
}

export interface Log {
  trace(text: string, daten?: Record<string, unknown>): void;
  debug(text: string, daten?: Record<string, unknown>): void;
  info(text: string, daten?: Record<string, unknown>): void;
  warn(text: string, daten?: Record<string, unknown>): void;
  error(text: string, daten?: Record<string, unknown>): void;
}

type Melde = (a?: unknown, b?: unknown, ...rest: unknown[]) => void;
export interface FastifyLog {
  level: string;
  trace: Melde;
  debug: Melde;
  info: Melde;
  warn: Melde;
  error: Melde;
  fatal: Melde;
  silent: () => void;
  child(b: Record<string, unknown>): FastifyLog;
  isLevelEnabled(s: string): boolean;
}

export function fehlerText(e: unknown): string {
  if (e instanceof Error) return e.stack ?? `${e.name}: ${e.message}`;
  return String(e);
}

/** Fastify übergibt Anfrage, Antwort und Fehler als Objekte; nur das Wesentliche übernehmen. */
function serialisiere(o: Record<string, unknown>): Record<string, unknown> {
  const r: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) {
    if (k === 'req' && v && typeof v === 'object') {
      const q = v as { method?: string; url?: string };
      r.anfrage = `${q.method} ${q.url}`;
    } else if (k === 'res' && v && typeof v === 'object') r.status = (v as { statusCode?: number }).statusCode;
    else if (k === 'err' || v instanceof Error) r.fehler = fehlerText(v);
    else if (v === undefined || typeof v === 'function') continue;
    else r[k] = v;
  }
  return r;
}

// Steuerzeichen außer dem Zeilenumbruch (auch CR, Tab, Escape, U+2028/2029) – im Container-Protokoll als \uXXXX.
// eslint-disable-next-line no-control-regex -- genau diese Zeichen sollen ersetzt werden
const STEUERZEICHEN = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u2028\u2029]/g;
// Datenwerte, die in Anführungszeichen und durch sicher() müssen: Leerraum oder irgendein Steuerzeichen (ohne g: kein lastIndex).
// eslint-disable-next-line no-control-regex -- genau diese Zeichen sollen erkannt werden
const UNRUHIG = /[\s\u0000-\u001f\u007f-\u009f\u2028\u2029]/;
/**
 * Text für das Container-Protokoll (#1353): Steuerzeichen sichtbar ersetzt, Folgezeilen eingerückt und mit „|“
 * gekennzeichnet – so kann ein Text mit Zeilenumbrüchen aus einer Eingabe keine eigene Protokollzeile vortäuschen.
 */
const sicher = (s: string) =>
  s.replace(STEUERZEICHEN, (z) => `\\u${z.charCodeAt(0).toString(16).padStart(4, '0')}`).replace(/\n/g, '\n  | ');

/** Lesbare Zeile für die Container-Logs. */
export function zeile(e: Eintrag): string {
  const teile = [e.zeit, e.stufe.toUpperCase().padEnd(5), `[${e.modul}]`, sicher(e.text)];
  if (e.benutzer) teile.push(`benutzer=${sicher(e.benutzer)}`);
  if (e.daten) {
    for (const [k, v] of Object.entries(e.daten)) {
      if (k === 'fehler') continue;
      const roh = typeof v === 'string' && !UNRUHIG.test(v);
      teile.push(`${k}=${roh ? v : sicher(String(JSON.stringify(v)))}`);
    }
  }
  const text = teile.join(' ');
  return e.daten?.fehler ? `${text}\n  | ${sicher(String(e.daten.fehler))}` : text;
}

/** Das Protokoll der laufenden Anwendung. Stufe aus ABLAGO_LOG_LEVEL (Standard: info). */
export const protokoll = new Protokoll(
  (STUFEN as readonly string[]).includes(process.env.ABLAGO_LOG_LEVEL ?? '') ? (process.env.ABLAGO_LOG_LEVEL as Stufe) : 'info',
  // Unter dem Test-Runner von Node nichts ausgeben (NODE_TEST_CONTEXT setzt node --test).
  process.env.NODE_ENV === 'test' || process.env.NODE_TEST_CONTEXT ? () => {} : undefined,
);

/**
 * Bewusst ignorierter Fehler (#1782): statt `.catch(() => {})` schreibt `.catch(leise('Postfach abrufen', 'post'))` den
 * Fehler auf Stufe debug ins Protokoll – mit Grund, warum er den Ablauf nicht aufhält. Im Betrieb bleibt das Protokoll
 * ruhig; im Debug-Modus sieht man, was passiert ist. Wer einen Fehler ganz bewusst nicht protokolliert (Aufräumen nach
 * einem anderen Fehler), schreibt einen Kommentar mit dem Grund in den sonst leeren Block.
 */
export function leise(grund: string, modul: Modul = 'system'): (e: unknown) => void {
  return (e) => protokoll.schreibe('debug', modul, `Fehler ignoriert: ${grund}`, { fehler: fehlerText(e) });
}
