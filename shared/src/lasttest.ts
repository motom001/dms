import { t } from './texte';
/**
 * Lasttest-Modus (#612): Stand der Seite im Browser und der Ergebnisblock mit Gerät und Speicher. Server
 * (server/src/lasttest/lasttestmodus.ts) und Oberfläche (web/src/lasttest.tsx) nutzen dieselben Typen und dieselbe Füllung,
 * damit die Datei unter /data/ergebnis genau das enthält, was man auf der Seite kopiert.
 */

export type LasttestStufe = 'klein' | 'mittel' | 'gross' | 'extrem';
export type LasttestWahl = LasttestStufe | 'alle';
/** „alle“ heißt weiter klein, mittel, gross; extrem (#739) nur, wenn man es ausdrücklich wählt. */
export const LASTTEST_WAHL: readonly LasttestWahl[] = ['klein', 'mittel', 'gross', 'extrem', 'alle'];
export type Speicherwahl = 'HDD' | 'SSD' | 'NVMe' | 'unbekannt';
/** Bestand der Stufe extrem (#739): ABLAGO_LASTTEST_MAPPEN, Vorgabe 500.000. */
export const EXTREM_MAPPEN: readonly number[] = [500_000, 1_000_000];

/**
 * Geschätzte Dauer je Stufe in Minuten (von–bis), wie im Administratorhandbuch – mit dem Durchgang „mit Speichern“
 * (#739, je Stufe gut 2 Minuten mehr) und den Durchgängen mit Paketen, Tabellen und Anmeldeschutz (#1254, je Stufe gut
 * 4 Minuten, dazu einmal das Füllen des Nachweis-Journals) und den Durchgängen mit Programmen, Ähnlichkeitssuche und
 * neuer Post (#2319, je Stufe gut 4 Minuten). extrem: 500.000 Mappen; mit 1 Mio. etwa doppelt so lange
 * (`dauerVon`).
 */
export const LASTTEST_DAUER: Record<LasttestStufe, [number, number]> = {
  klein: [14, 20],
  mittel: [27, 47],
  gross: [44, 82],
  extrem: [69, 162],
};

/** Dauer einer Stufe; extrem mit 1 Mio. Mappen etwa doppelt so lang wie mit 500.000. */
export const dauerVon = (stufe: LasttestStufe, mappen: number | null = null): [number, number] => {
  const [a, b] = LASTTEST_DAUER[stufe];
  return stufe === 'extrem' && mappen && mappen > EXTREM_MAPPEN[0]
    ? [Math.round((a * mappen) / EXTREM_MAPPEN[0]), Math.round((b * mappen) / EXTREM_MAPPEN[0])]
    : [a, b];
};

export const stufenVon = (w: LasttestWahl): LasttestStufe[] => (w === 'alle' ? ['klein', 'mittel', 'gross'] : [w]);

/** Was das Skript gerade tut (Meldungen von server/test/lasttest.mjs). */
export type LasttestSchritt =
  'start' | 'pruefen' | 'einrichten' | 'demo' | 'hintergrund' | 'vorbereiten' | 'messen' | 'aufraeumen' | 'auswerten';

export interface LasttestStand {
  /** Version des laufenden Containers (#1117), z. B. „0.244.0“ – im Kopf der Seite, von Anfang an. */
  version?: string;
  wahl: LasttestWahl;
  /** Nur extrem (#739): gewählter Bestand (500.000 oder 1.000.000), sonst null. */
  mappen?: number | null;
  /** Durchgang „mit Speichern“ (#739) je Stufe; aus mit ABLAGO_LASTTEST_SPEICHERN=nein. */
  speichern?: boolean;
  /** laeuft → fertig; abbruch: Schutz der echten Ablage; fehler: Skript unerwartet beendet; beendet: Knopf gedrückt. */
  zustand: 'laeuft' | 'fertig' | 'abbruch' | 'fehler' | 'beendet';
  stufe: LasttestStufe | null;
  nr: number;
  von: number;
  schritt: LasttestSchritt;
  /** Demo-Mappen anlegen: Stand des Auftrags. */
  demo: { fertig: number; gesamt: number } | null;
  /** Laufender Durchgang; `ende` in Millisekunden (Uhr des Servers). */
  durchgang: { name: string; n: number; ende: number } | null;
  /** Fertige Durchgänge mit p95 und Fehlerquote. */
  durchgaenge: Array<{ name: string; n: number; p95: number | null; fehlerquote: number }>;
  begonnen: number;
  /** Beginn der laufenden Stufe (Uhr des Servers). */
  stufeBegonnen: number;
  /** Uhr des Servers – die Seite rechnet die Restdauer damit, nicht mit der Uhr des Browsers. */
  jetzt: number;
  /** Fertige Stufen (für die Restdauer bei „alle“). */
  fertigeStufen: LasttestStufe[];
  ergebnis: { bericht: string; vorlage: string; verfehlt: boolean } | null;
  /** Grund für Abbruch oder Fehler (ohne Zugangsdaten). */
  meldung: string | null;
  /** #877: Dokumente des Bestands ohne Datei (z. B. `/data` ohne Volume, die Datenbank blieb) – Warnung auf der Seite. */
  ohneDatei?: number;
  angaben: { geraet: string; speicher: Speicherwahl | null };
  speicherErkannt: 'HDD' | 'SSD' | 'NVMe' | null;
  /** Wo das Ergebnis im Container liegt (z. B. /data/ergebnis/lasttest-klein.md). */
  datei: string | null;
  /**
   * #895: Werte der laufenden Messung (das Skript schickt sie bei jeder Abfrage, alle 2 s); seit #1117 schon ab dem
   * Einrichten (ohne Durchgang). null vor der ersten Messung und nach dem Ende.
   */
  live?: LasttestLiveStand | null;
}

/** Gruppen der Rechenzeit (#895), in dieser Reihenfolge. */
export type LiveGruppenArt = 'ablago' | 'lastgenerator' | 'postgres' | 'texterkennung' | 'bilder' | 'rest';

/** Ein Wert der laufenden Messung (#895), wie ihn das Skript meldet. */
export interface LasttestLive {
  /** Durchgang und Gleichzeitigkeit; null vor den Durchgängen (#1117: Einrichten, Demo-Mappen, Volltext). */
  name: string | null;
  n: number | null;
  /** p95 der Antworten der letzten Sekunden (ms) und wie viele es waren. */
  p95: number | null;
  anfragen: number;
  /** Container: CPU in % der erlaubten Kerne, Arbeitsspeicher in % der Grenze (wie Werkbank → Systemzustand → Auslastung). */
  cpu: number | null;
  speicher: number | null;
  speicherMb: number | null;
  grenzeMb: number | null;
  ohneGrenze: boolean;
  kerne: number | null;
  kerneBegrenzt: boolean;
  /** Warteschlange an der Datenbank: wartende Abfragen, belegte und erlaubte Verbindungen. */
  warteschlange: number | null;
  belegt: number | null;
  verbindungen: number | null;
  /** CPU in % eines Kerns und Speicher (RSS, MB) je Gruppe; null: nicht messbar (nicht Linux). */
  gruppen: Array<{
    art: LiveGruppenArt;
    nr?: number;
    rolle?: 'haupt' | 'leiter' | 'anfragen';
    anzahl: number;
    cpu: number | null;
    mb: number;
  }> | null;
  /** PostgreSQL in einem eigenen Container: von hier aus nicht messbar. */
  postgresExtern: boolean;
  /** Neueste Warnungen und Fehler aus dem Protokoll (ohne Einzelheiten). */
  meldungen: Array<{
    stufe: 'warn' | 'error' | 'fatal';
    modul: string;
    text: string;
    ausnahme: string | null;
    anzahl: number;
    letzte: string;
    /** Höchste und mittlere Dauer in ms (#909), wenn der Text `<Dauer>` enthält. */
    dauer?: { max: number; mittel: number };
  }>;
}

export interface LasttestLiveStand {
  jetzt: LasttestLive & { zeit: string };
  /**
   * CPU, Speicher und (#1452) belegte Datenbank-Verbindungen in % der erlaubten der letzten Minuten (für die Kurven) –
   * alles aus derselben 2-s-Messung. `db` fehlt in Ständen älterer Versionen.
   */
  verlauf: Array<{ zeit: string; cpu: number | null; speicher: number | null; db?: number | null }>;
}
/** So viele Werte behält die Lasttest-Seite für die Kurven (alle 2 s: 3 Minuten). */
export const LIVE_VERLAUF = 90;

/** Platzhalter im Ergebnisblock – wie PLATZHALTER in server/test/lasttest.mjs. */
export const PLATZHALTER = { geraet: '{{geraet}}', speicher: '{{speicher}}' } as const;
export const GERAET_MAX = 120;

/** Gerät für den Block: eine Zeile, ohne Backticks (der Block steht in ```text), höchstens GERAET_MAX Zeichen. */
export function bereinigeGeraet(s: unknown): string {
  return String(s ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/`/g, "'")
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, GERAET_MAX);
}

/**
 * Block mit Gerät und Speicher. Die Wörter gehören zum festen Format des Blocks (wie „bitte ergänzen“ im Skript),
 * nicht zur Oberfläche: Das Formular „Messergebnis Lasttest“ erwartet sie so.
 */
export function fuelleErgebnis(vorlage: string, a: LasttestStand['angaben'], erkannt: LasttestStand['speicherErkannt']): string {
  const geraet = bereinigeGeraet(a.geraet) || t('gemeinsam.lasttest.bitte-ergaenzen');
  const speicher = !a.speicher
    ? t('gemeinsam.lasttest.bitte-ergaenzen-hdd-ssd')
    : a.speicher === 'unbekannt'
      ? t('gemeinsam.lasttest.weiss-nicht')
      : a.speicher === erkannt
        ? `${a.speicher} (erkannt)`
        : a.speicher;
  return vorlage.split(PLATZHALTER.geraet).join(geraet).split(PLATZHALTER.speicher).join(speicher);
}

/** Belegte Datenbank-Verbindungen in % der erlaubten (#1452); null, wenn es keine Werte gibt. */
export const verbindungenProzent = (belegt: number | null, verbindungen: number | null): number | null =>
  belegt === null || !verbindungen ? null : Math.min(100, Math.round((belegt / verbindungen) * 1000) / 10);

/**
 * Das eine Ergebnis (#1452): oben der kurze Block für die Gerätemeldung, darunter der ganze Bericht. So steht es auf
 * der Seite, so wird es kopiert und heruntergeladen und so liegt es unter /data/ergebnis – Block und Bericht selbst
 * bleiben im bisherigen Format, damit alte und neue Ergebnisse vergleichbar sind.
 */
export const ganzesErgebnis = (block: string, bericht: string): string => `${block}\n\n${bericht}\n`;

/**
 * Zeilen des Ergebnisses, die zuerst zu sehen sind (#1452): bis einschließlich „RAM …“ (Überschrift, Version und
 * Image, Gerät, CPU, RAM). Fehlt die Zeile, die ersten sechs. Der Rest steht unter „Ganzes Ergebnis zeigen“.
 */
export function teileErgebnis(text: string): { kurz: string; rest: string } {
  const zeilen = text.split('\n');
  const ram = zeilen.findIndex((z) => z.startsWith('RAM:'));
  const n = ram >= 0 ? ram + 1 : Math.min(6, zeilen.length);
  return { kurz: zeilen.slice(0, n).join('\n'), rest: zeilen.slice(n).join('\n') };
}

/**
 * Der kurze Block fürs Formular „Messergebnis Lasttest“ (#1452): vom Anfang bis einschließlich der schließenden
 * ```-Zeile, ohne den Bericht darunter. Ein Formularfeld bei GitHub fasst höchstens 65.536 Zeichen, ein ganzer Lauf
 * mit `alle` hat etwa 121.000. Fehlt die schließende Zeile, das ganze Ergebnis.
 */
export function formularBlock(text: string): string {
  const zeilen = text.split('\n');
  const ende = zeilen.findIndex((z, i) => i > 0 && z.trim() === '```');
  return ende < 0 ? text : zeilen.slice(0, ende + 1).join('\n');
}

/** Restdauer in Minuten (von–bis); null: gleich fertig. */
export function restMinuten(
  s: Pick<LasttestStand, 'wahl' | 'stufe' | 'fertigeStufen' | 'stufeBegonnen' | 'jetzt' | 'durchgang' | 'zustand'> & {
    mappen?: number | null;
  },
): [number, number] | null {
  if (s.zustand !== 'laeuft') return null;
  const offen = stufenVon(s.wahl).filter((x) => !s.fertigeStufen.includes(x) && x !== s.stufe);
  const spaeter = offen.reduce(
    ([a, b], x) => {
      const [c, d] = dauerVon(x, s.mappen);
      return [a + c, b + d];
    },
    [0, 0],
  );
  const vergangen = (s.jetzt - s.stufeBegonnen) / 60_000;
  const [lo, hi] = s.stufe ? dauerVon(s.stufe, s.mappen) : [0, 0];
  const von = Math.max(0, lo - vergangen) + spaeter[0];
  const bis = Math.max(0, hi - vergangen) + spaeter[1];
  const rest = s.durchgang ? Math.max(0, (s.durchgang.ende - s.jetzt) / 60_000) : 0;
  const a = Math.ceil(Math.max(von, rest));
  const b = Math.ceil(Math.max(bis, rest));
  return b < 1 ? null : [Math.max(1, a), b];
}
