import { PAKETARCHIV_GEMERKT_MAX, PAKETARCHIVE_GEMERKT_MAX } from '../../grundlagen/grenzen';

/**
 * Geprüfte Paket-Archive für kurze Zeit im Arbeitsspeicher (#2622), nach ihrer Prüfsumme: Der Plan lädt jedes Archiv, und
 * die Installation gleich danach dasselbe noch einmal. Läuft ein Abruf schon, warten alle auf ihn. Gemerkt wird nur, was
 * `lade` ohne Fehler liefert – also nach der Prüfung.
 */
const FRIST_MS = 30 * 60_000;

export class Archivspeicher {
  private readonly fertig = new Map<string, { daten: Buffer; bis: number }>();
  private readonly unterwegs = new Map<string, Promise<Buffer>>();
  private aufraeumen: NodeJS.Timeout | null = null;

  constructor(
    private readonly max = PAKETARCHIVE_GEMERKT_MAX,
    private readonly jeArchiv = PAKETARCHIV_GEMERKT_MAX,
    private readonly jetzt: () => number = Date.now,
  ) {}

  hole(sha256: string, lade: () => Promise<Buffer>): Promise<Buffer> {
    this.raeumeAuf();
    const da = this.fertig.get(sha256);
    if (da) return Promise.resolve(da.daten);
    const laeuft = this.unterwegs.get(sha256);
    if (laeuft) return laeuft;
    const abruf = lade()
      .then((daten) => {
        this.merke(sha256, daten);
        return daten;
      })
      .finally(() => this.unterwegs.delete(sha256));
    this.unterwegs.set(sha256, abruf);
    return abruf;
  }

  private merke(sha256: string, daten: Buffer) {
    if (daten.length > this.jeArchiv) return;
    this.fertig.set(sha256, { daten, bis: this.jetzt() + FRIST_MS });
    let summe = [...this.fertig.values()].reduce((n, x) => n + x.daten.length, 0);
    // Zu viel: das am längsten Gemerkte zuerst weg.
    for (const [k, x] of this.fertig) {
      if (summe <= this.max) break;
      this.fertig.delete(k);
      summe -= x.daten.length;
    }
    // Auch ohne weiteren Abruf wird der Speicher wieder frei.
    if (this.aufraeumen) return;
    this.aufraeumen = setTimeout(() => {
      this.aufraeumen = null;
      this.raeumeAuf();
    }, FRIST_MS + 1000).unref();
  }

  private raeumeAuf() {
    for (const [k, x] of this.fertig) if (x.bis <= this.jetzt()) this.fertig.delete(k);
  }
}
