/**
 * Datei `aktualisierungen.log` im Ordner der Sicherungen (#2384): wann Ablago von welcher auf welche Version kam und was
 * sich an den Paketen geändert hat – lesbar über die Dateifreigabe, auch wenn Ablago nicht startet. Eine Hilfe zur
 * Fehlersuche, kein Nachweis: Der steht im Nachweis-Journal (#1053).
 *
 * Ein Update steht mit „begonnen“ vor den Migrationen darin, danach mit „fertig“ oder „gescheitert“ und dem Grund. Weil der
 * Container nach einem Fehler immer wieder startet, steht jede Zeile bis zum nächsten „fertig“ nur einmal da. Nie Namen
 * oder Werte aus der Ablage: Personen fehlen, von Datenbankfehlern steht nur die Kennung da. Lässt sich die Datei nicht
 * schreiben, geht der Start trotzdem weiter.
 */
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PAKET_AKTIONEN } from '../../../shared/src/neuigkeiten';
import { protokoll } from '../protokoll/protokoll';

export const AKTUALISIERUNGSLOG = 'aktualisierungen.log';
const KOPF = '# Aktualisierungen von Ablago und seinen Paketen · Updates of Ablago and its packages\n';
const ZEILE = /^\S+ \S+ \S+ {2}(.*)$/;
const UPDATE = /^Ablago (\S+) → (\S+): (begonnen|gescheitert|fertig)/;

/** Ortszeit mit Abstand zu UTC, z. B. „2026-12-22 23:39:02 +01:00“. */
export function zeitstempel(d: Date): string {
  const z = (n: number) => String(n).padStart(2, '0');
  const abstand = -d.getTimezoneOffset();
  const a = Math.abs(abstand);
  return (
    `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())} ` +
    `${abstand < 0 ? '-' : '+'}${z(Math.floor(a / 60))}:${z(a % 60)}`
  );
}

/** Grund in einer Zeile. Meldungen der Datenbank können Werte enthalten – von ihnen nur die Kennung (SQLSTATE). */
export function kurzerGrund(e: unknown): string {
  const code = (e as { code?: unknown } | null)?.code;
  if (typeof code === 'string' && /^[0-9A-Z]{5}$/.test(code)) return `Datenbankfehler ${code}`;
  const m = e instanceof Error ? e.message : String(e);
  return m.split('\n')[0].slice(0, 300);
}

export class Aktualisierungslog {
  readonly datei: string;
  private lauf: { von: string; nach: string } | null = null;
  private neu = false;
  private migrationen = 0;
  private migration: string | null = null;

  constructor(
    ordner: string,
    private readonly jetzt: () => Date = () => new Date(),
  ) {
    this.datei = join(ordner, AKTUALISIERUNGSLOG);
  }

  get vorhanden(): boolean {
    return existsSync(this.datei);
  }

  /** Vor den Migrationen: `vorher` ist die Version vom letzten Start, `null` bei einer neuen Installation. */
  beginne(vorher: string | null, version: string): void {
    const offen = this.offenesUpdate();
    if (vorher && vorher !== version) this.lauf = { von: vorher, nach: version };
    // Beim vorigen Versuch war die Version schon gemerkt, der Start aber noch nicht fertig.
    else if (offen?.nach === version) this.lauf = offen;
    else if (!vorher && !this.vorhanden) this.neu = true;
    if (this.lauf) this.einmal(`Ablago ${this.lauf.von} → ${this.lauf.nach}: begonnen`);
  }

  /** Fortschritt der Migrationen, für den Grund und die Anzahl. */
  schritt(nr: number, datei: string): void {
    this.migrationen = nr;
    this.migration = datei;
  }
  /** Migrationen sind durch: Ein späterer Fehler gehört nicht mehr zur letzten. */
  migriert(): void {
    this.migration = null;
  }

  gescheitert(e: unknown): void {
    if (!this.lauf) return;
    const wo = this.migration ? ` (Migration ${this.migration})` : '';
    this.einmal(`Ablago ${this.lauf.von} → ${this.lauf.nach}: gescheitert${wo} – ${kurzerGrund(e)}`);
  }

  /** Ablago ist bereit. */
  fertig(version: string): void {
    if (this.lauf) {
      const m = this.migrationen;
      this.schreibe(`Ablago ${this.lauf.von} → ${this.lauf.nach}: fertig${m ? ` (${m} ${m === 1 ? 'Migration' : 'Migrationen'})` : ''}`);
    } else if (this.neu) this.schreibe(`Ablago ${version}: eingerichtet`);
    this.lauf = null;
    this.neu = false;
  }

  /** Änderung an einem Paket, aus dem Eintrag `betrieb.paket` des Nachweis-Journals. */
  paket(daten: Record<string, unknown>): void {
    const w = (k: string) => (typeof daten[k] === 'string' ? (daten[k] as string) : null);
    const [id, aktion, version, vorher] = [w('paket'), w('aktion'), w('version'), w('vorher')];
    if (!id || !aktion || !PAKET_AKTIONEN.includes(aktion)) return;
    const stand = vorher && version && vorher !== version ? `${vorher} → ${version}` : (version ?? '');
    this.schreibe(`Paket ${id}${stand ? ` ${stand}` : ''}: ${aktion}`);
  }

  private zeilen(): string[] {
    try {
      return readFileSync(this.datei, 'utf8')
        .split('\n')
        .map((z) => ZEILE.exec(z)?.[1])
        .filter((z): z is string => !!z);
    } catch {
      return [];
    }
  }

  /** Letztes Update ohne „fertig“. */
  private offenesUpdate(): { von: string; nach: string } | null {
    const m = this.zeilen()
      .map((z) => UPDATE.exec(z))
      .filter((x) => !!x)
      .at(-1);
    return m && m[3] !== 'fertig' ? { von: m[1], nach: m[2] } : null;
  }

  private einmal(text: string): void {
    const zeilen = this.zeilen();
    const seitFertig = zeilen.slice(zeilen.map((z) => UPDATE.exec(z)?.[3]).lastIndexOf('fertig') + 1);
    if (!seitFertig.includes(text)) this.schreibe(text);
  }

  private schreibe(text: string): void {
    try {
      // Nur für Ablago und den Besitzer des Ordners lesbar, wie die Sicherungen daneben.
      appendFileSync(this.datei, `${this.vorhanden ? '' : KOPF}${zeitstempel(this.jetzt())}  ${text}\n`, { mode: 0o640 });
    } catch (e) {
      protokoll.modul('system').warn('Verlauf der Updates nicht geschrieben', { datei: this.datei, fehler: (e as Error).message });
    }
  }
}
