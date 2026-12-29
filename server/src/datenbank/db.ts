import {
  connect,
  connectionCount,
  CONNECTIONS_DEFAULT,
  CONNECTIONS_MAX,
  CONNECTIONS_MIN,
  migrate,
  NewerDatabaseError,
  WaitProbe,
  type ConnectionShare,
  type DatabaseHealth,
  type DatabaseState,
  type PoolUsage,
} from '@basis-app/postgres';
import type postgres from 'postgres';
import { protokoll } from '../protokoll/protokoll';
import { t } from '../sprache/sprache';

/**
 * Datenbank von Ablago auf `@basis-app/postgres`: Verbinden, Warten, Gesundheitsprüfung, Sperren und Migrationen kommen
 * von dort (ADR 0007 in basis-app). Hier steht, was nur Ablago angeht: seine Migrationstabelle, seine Meldungen und die
 * deutschen Namen in seiner Schnittstelle.
 */
const log = () => protokoll.modul('datenbank');

/** Pool für Anfragen und Arbeit; nach `wartenS` Sekunden ohne freie Verbindung bricht eine Abfrage ab (#1198). */
export function verbinde(url: string, max = CONNECTIONS_DEFAULT, o: { wartenS?: number } = {}) {
  return connect(url, { max, ...(o.wartenS ? { waitSeconds: o.wartenS } : {}) });
}

/** Zustand der Datenbank in der Antwort von `/api/gesundheit` (#1199); die Oberfläche kennt diese Wörter. */
type DatenbankZustand = 'ok' | 'antwortet-nicht' | 'abgewiesen';
export interface DatenbankBefund {
  datenbank: DatenbankZustand;
  seit: string | null;
  dauerS: number | null;
}
const ZUSTAND: Record<DatabaseState, DatenbankZustand> = { ok: 'ok', hanging: 'antwortet-nicht', refused: 'abgewiesen' };

export const befundAus = (h: DatabaseHealth): DatenbankBefund => ({ datenbank: ZUSTAND[h.state], seit: h.since, dauerS: h.forSeconds });

/** Stand des Pools für Systemzustand und Protokoll. */
export interface Poolbelegung {
  verbindungen: number;
  frei: number;
  belegt: number;
  reserviert: number;
  wartend: number;
}
const belegungAus = (u: PoolUsage): Poolbelegung => ({
  verbindungen: u.open,
  frei: u.idle,
  belegt: u.busy,
  reserviert: u.reserved,
  wartend: u.waiting,
});

/** Woher die Zahl der Verbindungen kommt: Vorgabe oder `ABLAGO_DB_VERBINDUNGEN`. */
export type VerbindungsQuelle = 'vorgabe' | 'umgebung';

/** `ABLAGO_DB_VERBINDUNGEN`: Zahl für alle Prozesse zusammen (#874); ohne oder mit einer unsinnigen gilt die Vorgabe. */
export function verbindungenAus(env: NodeJS.ProcessEnv, prozesse = 1): { max: number; quelle: VerbindungsQuelle; fehler?: string } {
  const { max, from, invalid: roh } = connectionCount(env.ABLAGO_DB_VERBINDUNGEN, prozesse);
  if (from === 'setting') return { max, quelle: 'umgebung' };
  if (roh === undefined) return { max, quelle: 'vorgabe' };
  const werte = { roh, VERBINDUNGEN_MIN: CONNECTIONS_MIN, VERBINDUNGEN_MAX: CONNECTIONS_MAX };
  return { max, quelle: 'vorgabe', fehler: t('meldungen.db.dms-db-verbindungen-ist', werte) };
}

/**
 * Warten auf eine freie Verbindung (#544), für Systemzustand und Lasttest. `max` ist der Anteil dieses Prozesses,
 * `aufteilung` (#874) die Zahl aller Prozesse zusammen; `o.sperren` nennt in der Warnung, wer Sperren hält (#1198), und
 * `o.pool` ist die Größe des Pools ohne die Verbindung für Sperren (Leiter).
 */
export class Verbindungswarten {
  private readonly probe_: WaitProbe;

  constructor(
    sql: postgres.Sql,
    readonly max: number,
    readonly quelle: VerbindungsQuelle = 'vorgabe',
    readonly aufteilung: ConnectionShare | null = null,
    private o: { sperren?: { labels(): string[] }; warnungMs?: number; pool?: number } = {},
  ) {
    this.probe_ = new WaitProbe(sql, {
      ...(o.warnungMs === undefined ? {} : { slowMs: o.warnungMs }),
      onSlow: (sekunden) => {
        const b = this.belegung();
        log().warn('Anfragen warten lange auf eine freie Verbindung zur Datenbank', {
          sekunden,
          ...(b
            ? { pool: b.max, belegt: b.belegt, reserviert: b.reserviert, wartend: b.wartend, sperren: b.sperren.join(', ') || '–' }
            : {}),
        });
      },
      onFreed: (sekunden) => log().info('Verbindungen zur Datenbank wieder frei', { sekunden }),
    });
  }

  start(intervallMs?: number) {
    this.probe_.start(intervallMs);
  }
  stop() {
    this.probe_.stop();
  }
  probe() {
    return this.probe_.probe();
  }

  /** Belegung des Pools und gehaltene Sperren (#1198). */
  belegung(): (Poolbelegung & { max: number; sperren: string[] }) | null {
    const u = this.probe_.usage();
    return u ? { ...belegungAus(u), max: this.o.pool ?? this.max, sperren: this.o.sperren?.labels() ?? [] } : null;
  }

  stand() {
    const w = this.probe_.times();
    return { max: this.max, quelle: this.quelle, messungen: w.count, median: w.median, p95: w.p95, hoechstens: w.max };
  }
}

/** Die Datenbank wurde schon von einer neueren Version von Ablago migriert (Sperre gegen Downgrade, #714). */
export class NeuereDatenbankFehler extends Error {
  constructor(readonly unbekannt: readonly string[]) {
    super(
      t('meldungen.db.bitte-diese-oder-eine', {
        wert: t('meldungen.db.diese-datenbank-stammt-von', { unbekannt: unbekannt[unbekannt.length - 1] }),
      }),
    );
    this.name = 'NeuereDatenbankFehler';
  }
}

/** Seit der ersten Version so in jeder Installation – nie umbenennen. */
export const MIGRATIONSTABELLE = { name: 'schema_migrationen', file: 'name', ranAt: 'ausgefuehrt' };

/**
 * Alle noch nicht ausgeführten SQL-Dateien aus `verzeichnis`, zusammen in einer Transaktion. `fortschritt` (#802) bekommt
 * vor jeder Migration Schritt, Anzahl und Datei für die Startseite; `wartet` (#1250), wenn eine andere Instanz gerade
 * migriert. Stammt die Datenbank von einer neueren Version, kommt {@link NeuereDatenbankFehler}.
 */
export async function migriere(
  sql: postgres.Sql,
  verzeichnis: string,
  log: (m: string) => void = console.log,
  fortschritt: (nr: number, von: number, datei: string) => void = () => {},
  wartet: () => void = () => {},
) {
  try {
    await migrate(sql, {
      folder: verzeichnis,
      table: MIGRATIONSTABELLE,
      onStep: fortschritt,
      onDone: (datei) => log(`Migration ausgeführt: ${datei}`),
      onWait: wartet,
    });
  } catch (e) {
    throw e instanceof NewerDatabaseError ? new NeuereDatenbankFehler(e.unknown) : e;
  }
}
