/**
 * Paket-Läufer (#338): eigener Prozess, vom DMS gestartet und überwacht.
 *
 * - Hält die geprüften Module der installierten Pakete mit Code, ihre Daten nur, solange sie gebraucht werden (#2332).
 * - Führt Aufrufe (Ereignisse, Aktionen) je in einem frischen Worker-Thread aus – mit Grenzen für Speicher,
 *   Zeit und gleichzeitige Aufrufe.
 * - Anfragen der Module an die API gehen an das DMS (das sie mit dem Schlüssel des Dienstkontos ausführt);
 *   Netzanfragen führt der Läufer selbst aus, aber nur zu den Adressen aus dem Manifest und zur bestätigten
 *   Dienst-Adresse aus den Einstellungen (#444).
 *
 * Kommunikation mit dem DMS über IPC (process.send mit serialization „advanced“).
 */
import { MessageChannel, Worker } from 'node:worker_threads';
import type { ArbeiterDaten, ArbeiterMeldung, Hostanfrage, Hostantwort } from './arbeiter';
import { ladeArgumente, pruefeModul, SEITE, type Modulpruefung } from './modul';
import { t } from '../sprache/sprache';
import { MB, NETZ_LANG_AB, NETZ_MAX, NETZ_TOKEN_LESEN } from '../grundlagen/grenzen';
import { mitNetzUrsache } from '../grundlagen/fehler';
import { AddressBlocked } from '@basis-app/packages/addresses';
import { liesToken } from '../../../shared/src/extern';
import { benutzerZiel, type BenutzerNetz } from './benutzer-netz';
import { PaketDaten, raeumeSpeicher } from './paketdaten';
import { heimnetzNetz, manifestHostGesperrt, oeffentlichesNetz } from './netz-agent';

export interface Grenzen {
  speicherMB: number;
  sekunden: number;
  parallel: number;
}
/** adressen: bestätigte Dienst-Adressen aus den Einstellungen (#444) – auch http, z. B. ein Ollama im Heimnetz. */
export interface PaketImLaeufer {
  id: string;
  version: string;
  modul: Uint8Array;
  netz: string[];
  adressen?: string[];
}
/** Nachrichten DMS → Läufer. */
export type AnLaeufer =
  /** pakete: neue bzw. geänderte Pakete (werden neu geladen); behalten: unveränderte, schon geladene (#403). Alle anderen fallen weg. */
  | { art: 'pakete'; pakete: PaketImLaeufer[]; behalten?: string[]; grenzen: Grenzen; angehalten?: string[]; datenLeerlaufMs: number }
  /** vorrang: vor die wartenden Aufrufe (z. B. Vektor eines Suchbegriffs, #442 – jemand wartet darauf). */
  | {
      art: 'aufruf';
      nr: number;
      paket: string;
      eingang: { art: 'ereignis' | 'aktion'; json: string };
      vorrang?: boolean;
      benutzer?: BenutzerNetz;
    }
  | { art: 'antwort'; nr: number; antwort: Hostantwort };
/** Nachrichten Läufer → DMS. */
export type VomLaeufer =
  | { art: 'bereit' }
  | { art: 'geladen'; pakete: Array<{ id: string; fehler: string | null; speicherMinMB: number | null }> }
  /** aufruf: Nummer des Aufrufs, aus dem die Frage kommt (#1039: Paket-Aktionen fragen mit eigenem, eingeschränktem Zugriff). */
  | {
      art: 'frage';
      nr: number;
      paket: string;
      aufruf?: number;
      anfrage: Exclude<Hostanfrage, { art: 'netz' } | { art: 'netz_weiter' } | { art: 'datei' }>;
    }
  /** Datei aus `code/daten/` (#2332): erst laden, wenn ein Aufruf sie liest; das DMS antwortet mit `antwort`. */
  | { art: 'datei'; nr: number; paket: string; name: string }
  /** Teil einer Antwort (#444, dms.teil), gehört zum Aufruf nr. */
  | { art: 'teil'; nr: number; paket: string; text: string }
  | { art: 'log'; paket: string; stufe: number; text: string }
  | {
      art: 'ergebnis';
      nr: number;
      paket: string;
      ok: boolean;
      rc: number | null;
      text: string;
      ms: number;
      speicherMB: number;
      fehler: string | null;
      netz?: NetzEintrag[];
      messung?: NetzMessung;
    };

/**
 * Messung der Netzaufrufe eines Aufrufs (#565), im Läufer gestoppt und mit dem Ergebnis zurückgegeben: Anzahl, Dauer
 * bis zur ersten Antwort (Kopf) und gesamt (Summe), Bytes, Fehler, Zeitüberschreitungen und Token aus der Antwort
 * eines KI-Dienstes (`usage`). Nur Zahlen – keine Hosts, keine Inhalte. Abgelehnte Aufrufe zählen nicht (nichts ging hinaus).
 */
export interface NetzMessung {
  anzahl: number;
  ersteMs: number;
  ms: number;
  hin: number;
  zurueck: number;
  fehler: number;
  zeit: number;
  tokenEin: number;
  tokenAus: number;
}
/** Ein einzelner Netzaufruf, solange er läuft. */
interface NetzUhr {
  start: number;
  erste: number | null;
  zurueck: number;
  ein: number | null;
  aus: number | null;
  rest: string;
  fertig: boolean;
  json: boolean;
  status: number;
}
/** Messung eines einzelnen Netzaufrufs (#565): Kopf da, Stücke der Antwort, Ende. */
export interface NetzAufrufMessung {
  kopf(r: { status: number; headers: { get(n: string): string | null } }): void;
  stueck(b: Uint8Array): void;
  ende(x: 'ok' | 'fehler' | 'zeit'): void;
}
/** Messung der Netzaufrufe eines Aufrufs (#565). */
export function netzMesser() {
  const m: NetzMessung = { anzahl: 0, ersteMs: 0, ms: 0, hin: 0, zurueck: 0, fehler: 0, zeit: 0, tokenEin: 0, tokenAus: 0 };
  const offen = new Set<NetzUhr>();
  const ende = (u: NetzUhr, ergebnis: 'ok' | 'fehler' | 'zeit') => {
    if (u.fertig) return;
    u.fertig = true;
    offen.delete(u);
    const jetzt = performance.now();
    m.anzahl++;
    m.ms += jetzt - u.start;
    m.ersteMs += (u.erste ?? jetzt) - u.start;
    m.zurueck += u.zurueck;
    m.tokenEin += u.ein ?? 0;
    m.tokenAus += u.aus ?? 0;
    // Eine Antwort 5xx zählt als Fehler des Dienstes.
    const x = ergebnis === 'ok' && u.status >= 500 ? 'fehler' : ergebnis;
    if (x === 'fehler') m.fehler++;
    else if (x === 'zeit') m.zeit++;
  };
  /** Ein Stück der Antwort: Bytes zählen, Token lesen (das Ende des vorigen Stücks davor, falls ein Name geteilt wurde). */
  const stueck = (u: NetzUhr, b: Uint8Array) => {
    u.zurueck += b.length;
    if (!u.json) return;
    const text = u.rest + new TextDecoder().decode(b.length > NETZ_TOKEN_LESEN ? b.subarray(b.length - NETZ_TOKEN_LESEN) : b);
    const x = liesToken(text);
    if (x.ein !== null) u.ein = x.ein;
    if (x.aus !== null) u.aus = x.aus;
    u.rest = text.slice(-200);
  };
  return {
    /** Ab hier geht etwas hinaus (`hin` Bytes). */
    aufruf(hin: number): NetzAufrufMessung {
      m.hin += hin;
      const u: NetzUhr = {
        start: performance.now(),
        erste: null,
        zurueck: 0,
        ein: null,
        aus: null,
        rest: '',
        fertig: false,
        json: false,
        status: 0,
      };
      offen.add(u);
      return {
        kopf: (r) => {
          u.erste ??= performance.now();
          u.status = r.status;
          u.json = /json|event-stream|ndjson/i.test(r.headers.get('content-type') ?? '');
        },
        stueck: (b) => stueck(u, b),
        ende: (x) => ende(u, x),
      };
    },
    /** Am Ende des Aufrufs: offene (z. B. abgebrochene Ströme) schließen; null ohne Netzaufruf. */
    ergebnis(): NetzMessung | null {
      for (const u of [...offen]) ende(u, 'ok');
      return m.anzahl ? { ...m, ms: Math.round(m.ms), ersteMs: Math.round(m.ersteMs) } : null;
    },
  };
}
type NetzMesser = ReturnType<typeof netzMesser>;
const istZeit = (e: unknown) =>
  /zeitgrenze|timeout/i.test(
    `${(e as Error)?.name ?? ''} ${(e as Error)?.message ?? ''} ${String((e as Error & { cause?: unknown })?.cause ?? '')}`,
  );

/**
 * Netzaufrufe eines Aufrufs fürs Protokoll (#807): je Methode, Host, Status und ob abgelehnt zusammengefasst – mit
 * Anzahl und Bytes hin und zurück. Nur der Host (mit Port), nie Pfad, Query, Zugangsdaten, Köpfe oder Inhalte.
 * status null: keine Antwort (abgelehnt, Netzfehler, Zeitgrenze).
 */
export interface NetzEintrag {
  zeit: string;
  bis: string;
  methode: string;
  host: string;
  status: number | null;
  anzahl: number;
  hin: number;
  zurueck: number;
  abgelehnt?: true;
  /** Aufruf für diesen Benutzer (#2164): seine Id, nie Pfad oder Adresse. */
  benutzer?: string;
}
/** Erfasst einen Netzaufruf; liefert den Eintrag, damit eine Antwort Stück für Stück ihre Bytes nachtragen kann. */
type NetzLog = (x: {
  methode: string;
  url: string;
  status: number | null;
  hin: number;
  zurueck: number;
  abgelehnt?: boolean;
}) => NetzEintrag;

/** Host einer Adresse fürs Protokoll – ohne Pfad, Query und Zugangsdaten; bei ungültiger Adresse ein Platzhalter. */
export function netzHost(url: string): string {
  try {
    return new URL(url).host || '?';
  } catch {
    return '?';
  }
}

/** Methode eines Netzaufrufs (Standard GET): nur `^[A-Z]{1,10}$` nach Großschreibung, sonst null (abgelehnt). */
export function netzMethode(m: unknown): string | null {
  const x = m === undefined || m === null ? 'GET' : typeof m === 'string' ? m.toUpperCase() : '';
  return /^[A-Z]{1,10}$/.test(x) ? x : null;
}

/** Netzaufrufe eines Aufrufs sammeln (#807): gleiche (Methode, Host, Status, abgelehnt) zählen in einen Eintrag. */
export function netzSammler(): { log: NetzLog; liste(): NetzEintrag[] } {
  const m = new Map<string, NetzEintrag>();
  return {
    log: (x) => {
      const host = netzHost(x.url);
      const methode = /^[A-Z]{1,10}$/.test(x.methode) ? x.methode : '?';
      const k = `${methode}|${host}|${x.status}|${x.abgelehnt ? 1 : 0}`;
      const jetzt = new Date().toISOString();
      let e = m.get(k);
      if (!e) {
        e = {
          zeit: jetzt,
          bis: jetzt,
          methode,
          host,
          status: x.status,
          anzahl: 0,
          hin: 0,
          zurueck: 0,
          ...(x.abgelehnt ? { abgelehnt: true as const } : {}),
        };
        m.set(k, e);
      }
      e.anzahl++;
      e.hin += x.hin;
      e.zurueck += x.zurueck;
      e.bis = jetzt;
      return e;
    },
    liste: () => [...m.values()],
  };
}

const NETZ_MS = 30_000;

interface Geladen {
  /** Ohne `modul`: Die Bytes stecken im übersetzten Modul und lägen sonst doppelt im Speicher. */
  info: Omit<PaketImLaeufer, 'modul'>;
  modul: WebAssembly.Module | null;
  pruefung: Modulpruefung | null;
  fehler: string | null;
  /** Dateien aus `code/daten/`, nur solange das Paket arbeitet (#2332). */
  daten: PaketDaten;
}
let pakete = new Map<string, Geladen>();
/** Angehaltene Pakete (#1563): zweite Sicherung – kämen sie durch einen Fehler doch zum Laufen, kein Netz. */
let angehalten = new Set<string>();
let grenzen: Grenzen = { speicherMB: 256, sekunden: 120, parallel: 2 };
let laufend = 0;
const warteschlange: Array<Extract<AnLaeufer, { art: 'aufruf' }>> = [];
/** Offene Fragen an das DMS: nr → Rückgabe. */
const offen = new Map<number, (a: Hostantwort) => void>();
let naechsteNr = 1;

const sende = (m: VomLaeufer) => process.send?.(m);
const bytes = (t: string) => new TextEncoder().encode(t);
const fehlerAntwort = (status: number, t: string): Hostantwort => ({ status, body: bytes(t) });

function lade(liste: PaketImLaeufer[], behalten: string[] = []) {
  const neu = new Map<string, Geladen>();
  // Unveränderte Pakete behalten ihr übersetztes Modul – nur das geänderte wird neu geladen (#403).
  for (const id of behalten) {
    const g = pakete.get(id);
    if (g) neu.set(id, g);
  }
  for (const p of liste) {
    let modul: WebAssembly.Module | null = null,
      pruefung: Modulpruefung | null = null,
      fehler: string | null = null;
    try {
      modul = new WebAssembly.Module(p.modul);
      pruefung = pruefeModul(modul, p.modul);
    } catch (e) {
      fehler = (e as Error).message;
    }
    const { modul: _bytes, ...info } = p;
    neu.set(p.id, {
      info,
      modul,
      pruefung,
      fehler,
      daten: new PaketDaten((name) => frageDms((nr) => ({ art: 'datei', nr, paket: p.id, name }))),
    });
  }
  pakete = neu;
  sende({
    art: 'geladen',
    pakete: [...neu.values()].map((g) => ({
      id: g.info.id,
      fehler: g.fehler,
      speicherMinMB: g.pruefung ? Math.ceil((g.pruefung.speicherMin * SEITE) / MB) : null,
    })),
  });
  // Die Bytes der Module sind übersetzt und nicht mehr nötig.
  if (liste.length) setImmediate(raeumeSpeicher);
}

/** Netz gesperrt: angehaltenes Paket (#1563, zweite Sicherung) oder Adresse nicht erlaubt (#807). */
const netzGesperrt = (g: Pick<Geladen, 'info'>, url: string) =>
  angehalten.has(g.info.id) || !netzErlaubt(url, g.info.netz, g.info.adressen);

/** Liegt url unter der Adresse e (gleicher Ursprung, gleicher Pfad oder darunter)? */
function unter(u: URL, e: string): boolean {
  let x: URL;
  try {
    x = new URL(e);
  } catch {
    return false;
  }
  return (
    x.origin === u.origin &&
    (u.pathname === x.pathname || u.pathname.startsWith(x.pathname.endsWith('/') ? x.pathname : `${x.pathname}/`) || x.pathname === '/')
  );
}

/**
 * Netz nur zu Adressen aus dem Manifest (https) und zu bestätigten Dienst-Adressen aus den Einstellungen
 * (#444, http oder https): gleicher Ursprung und Pfad darunter; keine Zugangsdaten, keine Weiterleitungen.
 */
export function netzErlaubt(url: string, erlaubt: string[], adressen: string[] = []): boolean {
  return netzZiel(url, erlaubt, adressen) !== null;
}

/**
 * Wofür ist die Adresse erlaubt (#1628)? `dienst`: bestätigte Dienst-Adresse – der Admin hat sie eingetragen, sie darf
 * ins Heimnetz (Ollama, NAS). `manifest`: nur aus dem Manifest des Pakets – dann nur öffentliche Adressen, geprüft beim
 * Verbinden (`oeffentlichesNetz`). Passt beides, gilt die Dienst-Adresse. null: nicht erlaubt.
 */
export function netzZiel(url: string, erlaubt: string[], adressen: string[] = []): 'dienst' | 'manifest' | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.username || u.password) return null;
  // Kodierte Schrägstriche (#613): `/v1/..%2Fadmin` läge für die Prüfung unter `/v1/`, ein Dienst, der `%2F` vor dem
  // Auflösen der Pfadteile entschlüsselt, landet aber bei `/admin`. Solche Pfade braucht kein Paket.
  if (/%2f|%5c/i.test(u.pathname)) return null;
  if ((u.protocol === 'https:' || u.protocol === 'http:') && adressen.some((e) => unter(u, e))) return 'dienst';
  if (u.protocol === 'https:' && erlaubt.some((e) => unter(u, e))) return 'manifest';
  return null;
}

/**
 * Antwort höchstens bis `max` Bytes lesen (#613): Stück für Stück statt `arrayBuffer()`, damit eine zu große Antwort
 * nicht erst ganz im Speicher des Läufers landet. Zu groß (laut Content-Length oder beim Lesen) → null, die Verbindung
 * wird abgebrochen.
 */
export async function liesBegrenzt(
  r: Response,
  max: number,
  abbrechen: () => void,
  stueck?: (b: Uint8Array) => void,
): Promise<Uint8Array | null> {
  const laenge = Number(r.headers.get('content-length'));
  if (Number.isFinite(laenge) && laenge > max) {
    abbrechen();
    return null;
  }
  if (!r.body) return new Uint8Array(0);
  const leser = r.body.getReader();
  const teile: Uint8Array[] = [];
  let gelesen = 0;
  for (;;) {
    const { done, value } = await leser.read();
    if (done) break;
    gelesen += value.length;
    if (gelesen > max) {
      abbrechen();
      await leser.cancel().catch(() => {});
      return null;
    }
    stueck?.(value);
    teile.push(value);
  }
  const buf = new Uint8Array(gelesen);
  let pos = 0;
  for (const t of teile) {
    buf.set(t, pos);
    pos += t.length;
  }
  return buf;
}

/**
 * Weg für einen Abruf (#807, #1628): gesperrt (nicht erlaubt oder Paket angehalten), Standard für Dienst-Adressen
 * (`dispatcher` undefined) oder für Manifest-Adressen ein Dispatcher mit geprüftem `lookup` – steht dort eine IP im Host,
 * die nicht öffentlich ist, oder gibt es keinen geprüften Weg, ist der Abruf gesperrt.
 */
export async function netzWeg(
  g: Pick<Geladen, 'info'>,
  url: string,
  log: NetzLog,
  methode: string,
  benutzer?: BenutzerNetz,
): Promise<{ antwort: Hostantwort } | { dispatcher: unknown }> {
  const abgelehnt = (schluessel: 'meldungen.prozess.netz-gesperrt-steht-weder' | 'meldungen.prozess.netz-privat') => {
    log({ methode, url, status: null, hin: 0, zurueck: 0, abgelehnt: true });
    return { antwort: fehlerAntwort(-2, t(schluessel, { url })) };
  };
  if (benutzer) return benutzerWeg(g, url, benutzer, abgelehnt);
  if (netzGesperrt(g, url)) return abgelehnt('meldungen.prozess.netz-gesperrt-steht-weder');
  if (netzZiel(url, g.info.netz, g.info.adressen) !== 'manifest') return { dispatcher: undefined };
  const d = manifestHostGesperrt(url) ? null : await oeffentlichesNetz();
  return d ? { dispatcher: d } : abgelehnt('meldungen.prozess.netz-privat');
}

/**
 * Weg für einen Aufruf für einen Benutzer (#2164): Manifest-Adressen wie sonst, dazu die Adresse des Benutzers – beide nur
 * öffentlich, geprüft beim Verbinden. Ins Heimnetz nur der Host, den der Admin freigegeben hat, und nur genau er.
 */
async function benutzerWeg(
  g: Pick<Geladen, 'info'>,
  url: string,
  b: BenutzerNetz,
  abgelehnt: (s: 'meldungen.prozess.netz-gesperrt-steht-weder' | 'meldungen.prozess.netz-privat') => { antwort: Hostantwort },
): Promise<{ antwort: Hostantwort } | { dispatcher: unknown }> {
  const ziel = netzZiel(url, g.info.netz) === 'manifest' ? 'manifest' : benutzerZiel(url, b.adresse);
  if (angehalten.has(g.info.id) || !ziel) return abgelehnt('meldungen.prozess.netz-gesperrt-steht-weder');
  if (ziel === 'genau' && b.heimnetz) {
    const d = await heimnetzNetz();
    return d ? { dispatcher: d } : abgelehnt('meldungen.prozess.netz-privat');
  }
  const d = manifestHostGesperrt(url) ? null : await oeffentlichesNetz();
  return d ? { dispatcher: d } : abgelehnt('meldungen.prozess.netz-privat');
}

/** Fehler beim Abruf; gesperrt beim Verbinden (#1628) gilt wie eine abgelehnte Adresse – nichts ist hinausgegangen. */
function netzFehler(e: unknown, log: NetzLog, methode: string, url: string, hin: number): Hostantwort {
  if ((e as { cause?: unknown }).cause instanceof AddressBlocked) {
    log({ methode, url, status: null, hin: 0, zurueck: 0, abgelehnt: true });
    return fehlerAntwort(-2, t('meldungen.prozess.netz-privat', { url }));
  }
  log({ methode, url, status: null, hin, zurueck: 0 });
  return fehlerAntwort(-4, `Netzfehler: ${mitNetzUrsache(e)}`);
}

/** Eine mit netz_strom geöffnete Antwort (#444): wird Stück für Stück gelesen, je Aufruf höchstens eine. */
interface Strom {
  leser: ReadableStreamDefaultReader<Uint8Array>;
  gelesen: number;
  ende: AbortController;
  eintrag?: NetzEintrag;
  messung?: NetzAufrufMessung;
}

async function netz(
  g: Geladen,
  json: string,
  body: Uint8Array | undefined,
  strom: { setze(s: Strom | null): void; ms: number } | null,
  z: { log: NetzLog; messer: NetzMesser; benutzer?: BenutzerNetz },
): Promise<Hostantwort> {
  const { log } = z;
  let a: { methode?: string; url?: string; kopf?: Record<string, string> };
  try {
    a = JSON.parse(json);
  } catch {
    return fehlerAntwort(-1, t('meldungen.prozess.ungueltige-anfrage-json'));
  }
  const url = String(a.url ?? '');
  // Methode nur als schlichtes Wort aus Großbuchstaben (#807, Sicherheit): sonst abgelehnt, im Protokoll als „?“.
  const methode = netzMethode(a.methode);
  const hin = body?.length ?? 0;
  if (!methode) {
    log({ methode: '?', url, status: null, hin: 0, zurueck: 0, abgelehnt: true });
    return fehlerAntwort(-1, t('meldungen.prozess.ungueltige-methode'));
  }
  // Abgelehnt (#807, #1628): steht als Warnung im Protokoll des Pakets – nur der Host, nichts hinausgegangen.
  const weg = await netzWeg(g, url, log, methode, z.benutzer);
  if ('antwort' in weg) return weg.antwort;
  const kopf = Object.fromEntries(
    Object.entries(a.kopf ?? {})
      .filter(([k]) => !/^(host|cookie|authorization-dms)$/i.test(k))
      .map(([k, v]) => [k, String(v)]),
  );
  // Stück für Stück: Die ganze Antwort darf so lange dauern wie der Aufruf; jedes Stück höchstens NETZ_MS.
  const ende = new AbortController();
  // Hochladen in Teilen (#585, z. B. ein Stück einer Sicherung): ab 1 MB Körper darf die Anfrage so lange dauern wie der Aufruf.
  const lang = (body?.length ?? 0) > NETZ_LANG_AB;
  const uhr = setTimeout(() => ende.abort(new Error('Zeitgrenze erreicht')), strom ? strom.ms : lang ? grenzen.sekunden * 1000 : NETZ_MS);
  uhr.unref?.();
  let r: Response;
  // Messung (#565): ab hier geht etwas hinaus.
  const mu = z.messer.aufruf(hin);
  const fehlerArt = (e: unknown) => (istZeit(e) || ende.signal.aborted ? 'zeit' : 'fehler');
  try {
    r = await fetch(url, {
      method: methode,
      headers: kopf,
      body: body && body.length ? body : undefined,
      redirect: 'manual',
      signal: ende.signal,
      dispatcher: weg.dispatcher,
    } as RequestInit);
  } catch (e) {
    clearTimeout(uhr);
    mu.ende(fehlerArt(e));
    return netzFehler(e, log, methode, url, hin);
  }
  mu.kopf(r);
  // Ins Protokoll (#807): Bytes hin und zurück; bei einer Antwort Stück für Stück zählt netzWeiter nach.
  const eintrag = log({ methode, url, status: r.status, hin, zurueck: 0 });
  try {
    if (strom && r.body) {
      strom.setze({ leser: r.body.getReader(), gelesen: 0, ende, eintrag, messung: mu });
      return { status: r.status, body: new Uint8Array(0) };
    }
    const buf = await liesBegrenzt(
      r,
      NETZ_MAX,
      () => ende.abort(),
      (b) => {
        eintrag.zurueck += b.length;
        mu.stueck(b);
      },
    );
    clearTimeout(uhr);
    if (!buf) {
      mu.ende('fehler');
      return fehlerAntwort(-3, t('meldungen.prozess.antwort-zu-gross'));
    }
    mu.ende('ok');
    return { status: r.status, body: buf };
  } catch (e) {
    clearTimeout(uhr);
    mu.ende(fehlerArt(e));
    return fehlerAntwort(-4, `Netzfehler: ${mitNetzUrsache(e)}`);
  }
}

/** Nächstes Stück einer geöffneten Antwort: 200 mit Bytes, 0 am Ende, < 0 bei Fehler. */
async function netzWeiter(s: Strom | null): Promise<Hostantwort> {
  if (!s) return fehlerAntwort(-1, t('meldungen.prozess.keine-antwort-geoeffnet-erst'));
  let uhr: ReturnType<typeof setTimeout> | undefined;
  try {
    const r = await Promise.race([
      s.leser.read(),
      new Promise<never>((_, nein) => {
        uhr = setTimeout(() => nein(new Error(`kein Stück innerhalb von ${NETZ_MS / 1000} s`)), NETZ_MS);
      }),
    ]);
    if (r.done) {
      s.messung?.ende('ok');
      return { status: 0, body: new Uint8Array(0) };
    }
    s.gelesen += r.value.length;
    if (s.eintrag) s.eintrag.zurueck += r.value.length;
    s.messung?.stueck(r.value);
    if (s.gelesen > NETZ_MAX) {
      s.ende.abort();
      s.messung?.ende('fehler');
      return fehlerAntwort(-3, t('meldungen.prozess.antwort-zu-gross'));
    }
    return { status: 200, body: r.value };
  } catch (e) {
    s.ende.abort();
    s.messung?.ende(istZeit(e) ? 'zeit' : 'fehler');
    return fehlerAntwort(-4, `Netzfehler: ${mitNetzUrsache(e)}`);
  } finally {
    clearTimeout(uhr);
  }
}

/** Nachricht mit Nummer ans DMS; die Antwort kommt als `antwort` mit derselben Nummer. */
function frageDms(baue: (nr: number) => VomLaeufer): Promise<Hostantwort> {
  const nr = naechsteNr++;
  return new Promise((ok) => {
    offen.set(nr, ok);
    sende(baue(nr));
  });
}

function weiter() {
  while (laufend < grenzen.parallel && warteschlange.length) void fuehreAus(warteschlange.shift()!);
}

type Aufrufnachricht = Extract<AnLaeufer, { art: 'aufruf' }>;
/** Ergebnis eines Aufrufs ohne Kopf (art, nr, paket, ms). */
type Ergebnis = Omit<Extract<VomLaeufer, { art: 'ergebnis' }>, 'art' | 'nr' | 'paket' | 'ms'>;
const fehlschlag = (fehler: string): Ergebnis => ({ ok: false, rc: null, text: '', speicherMB: 0, fehler });

/** Worker für einen Aufruf starten; null, wenn das nicht geht (dann ist das Ergebnis schon gemeldet). */
function starteWorker(a: Aufrufnachricht, g: Geladen, kanal: MessageChannel, signal: SharedArrayBuffer, ende: (x: Ergebnis) => void) {
  const daten: ArbeiterDaten = {
    modul: g.modul!,
    pruefung: g.pruefung!,
    speicherSeiten: Math.floor((grenzen.speicherMB * MB) / SEITE),
    eingang: a.eingang,
    signal,
    port: kanal.port2,
    warten: grenzen.sekunden * 1000,
  };
  const url = new URL(import.meta.url.endsWith('.ts') ? './arbeiter.ts' : './arbeiter.mjs', import.meta.url);
  // Worker-Heap klein (die Daten liegen im WebAssembly-Speicher), Stapel groß (Tesseract rekursiert tief). Schalter im Betrieb wie der Läufer.
  try {
    return new Worker(url, {
      workerData: daten,
      transferList: [kanal.port2],
      resourceLimits: { maxOldGenerationSizeMb: 64, maxYoungGenerationSizeMb: 16, stackSizeMb: 32 },
      ...(url.pathname.endsWith('.ts') ? { execArgv: ladeArgumente(process.execArgv) } : {}),
    });
  } catch (e) {
    laufend--;
    kanal.port1.close();
    ende(fehlschlag(t('meldungen.prozess.der-aufruf-liess-sich', { message: (e as Error).message })));
    weiter();
    return null;
  }
}

/** Ein laufender Aufruf (#1278, Schritt 6b-2; vorher Teil von `fuehreAus`): Meldungen und Fragen des Workers, Ende. */
class Aufruf {
  private fertig = false;
  private strom: Strom | null = null;
  private readonly netzLog = netzSammler();
  private readonly messer = netzMesser();
  private readonly sig: Int32Array;
  private readonly uhr: ReturnType<typeof setTimeout>;

  private readonly a: Aufrufnachricht;
  private readonly g: Geladen;
  private readonly kanal: MessageChannel;
  private readonly w: Worker;

  constructor(
    x: { a: Aufrufnachricht; g: Geladen; kanal: MessageChannel; signal: SharedArrayBuffer; w: Worker },
    private readonly ende: (x: Ergebnis) => void,
  ) {
    ({ a: this.a, g: this.g, kanal: this.kanal, w: this.w } = x);
    this.sig = new Int32Array(x.signal);
    this.uhr = setTimeout(
      () => this.schluss(fehlschlag(t('meldungen.prozess.zeitgrenze-erreicht-s-abgebrochen', { sekunden: grenzen.sekunden }))),
      grenzen.sekunden * 1000,
    );
  }

  /** Genau einmal: Worker und offene Antwort beenden, Netz und Messung ans Ergebnis, den Nächsten starten. */
  schluss(x: Ergebnis) {
    if (this.fertig) return;
    this.fertig = true;
    clearTimeout(this.uhr);
    this.kanal.port1.close();
    this.strom?.ende.abort();
    this.strom = null;
    void this.w.terminate();
    const b = this.a.benutzer?.id;
    const n = this.netzLog.liste().map((e) => (b ? { ...e, benutzer: b } : e));
    const m = this.messer.ergebnis();
    laufend--;
    this.g.daten.aufrufVorbei();
    this.ende({ ...x, ...(n.length ? { netz: n } : {}), ...(m ? { messung: m } : {}) });
    weiter();
  }

  private antworte(r: Hostantwort) {
    if (this.fertig) return;
    this.kanal.port1.postMessage(r);
    Atomics.store(this.sig, 0, 1);
    Atomics.notify(this.sig, 0);
  }

  /** Meldung des Workers: Protokoll, Teil einer Antwort, Ende oder eine Frage. */
  meldung(m: ArbeiterMeldung | { art: 'frage'; anfrage: Hostanfrage }) {
    const { a } = this;
    if (m.art === 'log') {
      sende({ art: 'log', paket: a.paket, stufe: m.stufe, text: m.text });
      return;
    }
    if (m.art === 'teil') {
      if (!this.fertig) sende({ art: 'teil', nr: a.nr, paket: a.paket, text: m.text });
      return;
    }
    // Fehlercode mit Text in ergebnis (#444): Der Text ist die Meldung (z. B. „KI-Dienst nicht erreichbar“).
    if (m.art === 'ende') {
      this.schluss({
        ok: !m.fehler && m.rc === 0,
        rc: m.rc,
        text: m.ergebnis,
        speicherMB: Math.round(m.speicher / MB),
        fehler:
          m.fehler ??
          (m.rc === 0
            ? null
            : m.ergebnis.trim()
              ? m.ergebnis.trim().slice(0, 500)
              : t('meldungen.prozess.das-paket-meldet-fehler', { rc: String(m.rc) })),
      });
      return;
    }
    this.frage(m.anfrage);
  }

  /** Frage des Workers: Netz, nächstes Stück, Datei des Pakets oder an das DMS. */
  private frage(q: Hostanfrage) {
    const { a, g } = this;
    if (q.art === 'netz') {
      // Eine neue Anfrage schließt eine noch offene Antwort.
      if (q.strom) {
        this.strom?.ende.abort();
        this.strom = null;
      }
      void netz(
        g,
        q.json,
        q.body,
        q.strom
          ? {
              setze: (x) => {
                if (this.fertig) x?.ende.abort();
                else this.strom = x;
              },
              ms: grenzen.sekunden * 1000,
            }
          : null,
        { log: this.netzLog.log, messer: this.messer, benutzer: a.benutzer },
      ).then((r) => this.antworte(r));
      return;
    }
    if (q.art === 'netz_weiter') {
      void netzWeiter(this.strom).then((r) => {
        if (r.status !== 200) this.strom = null;
        this.antworte(r);
      });
      return;
    }
    if (q.art === 'datei') {
      void g.daten.lies(q.name).then((r) => {
        if (r.status === 200 || r.status === 404) this.antworte(r);
        // Nicht gelesen ist nicht „gibt es nicht“: Sonst liefe etwa die Texterkennung ohne eine Sprache weiter.
        else this.schluss(fehlschlag(new TextDecoder().decode(r.body)));
      });
      return;
    }
    void frageDms((nr) => ({ art: 'frage', nr, paket: a.paket, aufruf: a.nr, anfrage: q })).then((r) => this.antworte(r));
  }
}

async function fuehreAus(a: Aufrufnachricht) {
  const g = pakete.get(a.paket);
  const start = Date.now();
  const ende = (x: Ergebnis) => sende({ art: 'ergebnis', nr: a.nr, paket: a.paket, ms: Date.now() - start, ...x });
  if (!g?.modul || !g.pruefung) {
    ende({ ok: false, rc: null, text: '', speicherMB: 0, fehler: g?.fehler ?? t('meldungen.prozess.das-paket-ist-nicht') });
    return;
  }
  laufend++;
  const kanal = new MessageChannel();
  const signal = new SharedArrayBuffer(4);
  const w = starteWorker(a, g, kanal, signal, ende);
  if (!w) return;
  g.daten.aufrufBeginnt();
  const x = new Aufruf({ a, g, kanal, signal, w }, ende);
  kanal.port1.on('message', (m: ArbeiterMeldung | { art: 'frage'; anfrage: Hostanfrage }) => x.meldung(m));
  w.on('error', (e: Error) =>
    x.schluss(
      fehlschlag(
        /ERR_WORKER_OUT_OF_MEMORY|heap/i.test(`${(e as NodeJS.ErrnoException).code} ${e.message}`)
          ? t('meldungen.prozess.speichergrenze-erreicht', { message: e.message })
          : e.message,
      ),
    ),
  );
  // Die Meldung „ende“ kommt über einen eigenen Kanal und kann nach dem Ende des Workers eintreffen: kurz warten.
  w.on('exit', (c) => setTimeout(() => x.schluss(fehlschlag(t('meldungen.prozess.der-aufruf-endete-unerwartet', { c }))), 250));
}

process.on('message', (m: AnLaeufer) => {
  if (m.art === 'pakete') {
    grenzen = m.grenzen;
    angehalten = new Set(m.angehalten ?? []);
    PaketDaten.leerlaufMs = m.datenLeerlaufMs;
    lade(
      m.pakete.filter((p) => !angehalten.has(p.id)),
      (m.behalten ?? []).filter((id) => !angehalten.has(id)),
    );
    return;
  }
  if (m.art === 'aufruf') {
    if (m.vorrang) warteschlange.unshift(m);
    else warteschlange.push(m);
    weiter();
    return;
  }
  if (m.art === 'antwort') {
    const f = offen.get(m.nr);
    offen.delete(m.nr);
    f?.(m.antwort);
  }
});
// Fehler im Läufer selbst beenden ihn nicht still: melden, das DMS startet ihn neu.
process.on('uncaughtException', (e) => {
  process.stderr.write(t('meldungen.prozess.paket-laeufer', { wert: e.stack ?? e.message }));
  process.exit(1);
});
process.on('unhandledRejection', (e) => {
  process.stderr.write(t('meldungen.prozess.paket-laeufer', { wert: (e as Error)?.stack ?? String(e) }));
  process.exit(1);
});
// Ohne DMS kein Läufer: endet die Verbindung, endet der Prozess.
process.on('disconnect', () => process.exit(0));
if (process.send) sende({ art: 'bereit' });
