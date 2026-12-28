/**
 * Stand einer laufenden Installation (#2622) für die Anzeige: Ihn melden Ablauf und Demo-Daten bei jedem Paket, lesen kann
 * ihn jeder Prozess (`Kurzzustand`). Es läuft höchstens eine Installation zugleich (`PaketOptionen.sperre`), also gibt es
 * auch nur einen Stand. Bricht der Prozess ab, verfällt er nach `LEBT_MS` von selbst.
 */
import { LAUF_KENNUNG, type LaufFehler, type PaketFortschritt } from '../../../../shared/src/pakete';
import { leise } from '../../protokoll/protokoll';
import type { Kurzzustand } from '../../zwischenspeicher/kurzzustand';

const ART = 'paketfortschritt';
const SCHLUESSEL = 'stand';
/** So lange gilt ein Stand ohne Lebenszeichen; das Lebenszeichen kommt dreimal so oft. */
const LEBT_MS = 30_000;
/** So lange liegt das Ergebnis bereit, falls die Antwort verloren ging. */
const ERGEBNIS_MS = 10 * 60_000;

/** Wie gespeichert: `seit` statt der Dauer, die rechnet erst das Lesen aus. */
type Stand = Omit<PaketFortschritt, 'sekunden'> & { seit: number };

export class Fortschritt {
  private stand: Stand;
  private readonly laedt = new Map<string, { name: string; seit: number }>();
  private schreibt: Promise<void> | null = null;
  private offen = false;
  private readonly takt: NodeJS.Timeout;

  constructor(
    private readonly kurz: Kurzzustand,
    art: PaketFortschritt['art'],
    lauf: string,
    private readonly ergebnisMs = ERGEBNIS_MS,
  ) {
    this.stand = { lauf, art, laeuft: true, phase: 'pruefen', nr: 0, anzahl: 0, name: null, fertig: 0, von: 0, seit: Date.now() };
    this.melde();
    this.takt = setInterval(() => this.melde(), LEBT_MS / 3);
    this.takt.unref();
  }

  /** Schreiben hält die Installation nie auf: Läuft gerade ein Schreiben, geht danach nur der neueste Stand hinaus. */
  private melde() {
    this.offen = true;
    this.schreibt ??= (async () => {
      while (this.offen) {
        this.offen = false;
        const bis = Date.now() + (this.stand.laeuft ? LEBT_MS : this.ergebnisMs);
        await this.kurz.setze(ART, SCHLUESSEL, this.stand, bis).catch(leise('Fortschritt der Pakete'));
      }
      this.schreibt = null;
    })();
  }

  /** Wartet, bis der neueste Stand zu lesen ist. */
  async geschrieben() {
    await this.schreibt;
  }

  private setze(x: Partial<Stand>) {
    this.stand = { ...this.stand, seit: Date.now(), ...x };
    this.melde();
  }

  /** So viele Pakete lädt der Ablauf gleich. */
  ladeAlle(anzahl: number) {
    this.laedt.clear();
    this.setze({ phase: 'laden', nr: 0, anzahl, name: null, fertig: 0, von: anzahl * 2 });
  }

  ladeBeginnt(id: string, name: string) {
    this.laedt.set(id, { name, seit: Date.now() });
    this.zeigeLaden();
  }

  ladeFertig(id: string) {
    this.laedt.delete(id);
    this.stand.fertig++;
    this.zeigeLaden();
  }

  /** Mehrere laden zugleich: Genannt wird das, auf das man am längsten wartet. */
  private zeigeLaden() {
    const [erstes] = this.laedt.values();
    this.setze({
      nr: Math.min(this.stand.fertig + 1, this.stand.anzahl),
      ...(erstes ? { name: erstes.name, seit: erstes.seit } : { name: null }),
    });
  }

  installiert(nr: number, anzahl: number, name: string) {
    // Was sich nicht laden ließ, fehlt hier: Der Balken rechnet mit den Paketen, die wirklich drankommen.
    this.setze({ phase: 'installieren', nr, anzahl, name, fertig: anzahl + nr - 1, von: anzahl * 2 });
  }

  unterlage(nr: number, anzahl: number) {
    this.setze({ phase: 'unterlagen', nr, anzahl, name: null, fertig: nr - 1, von: anzahl });
  }

  /** Zu Ende: mit `ergebnis` liegt es noch eine Weile bereit, ohne (Fehler) ist der Stand weg. */
  async ende(ergebnis?: unknown) {
    clearInterval(this.takt);
    this.setze({ laeuft: false, name: null, fertig: this.stand.von, ergebnis });
    await this.schreibt;
    if (ergebnis === undefined) await this.kurz.loesche(ART, SCHLUESSEL).catch(leise('Fortschritt der Pakete'));
  }

  /** Im Hintergrund gescheitert (#2646): Der Grund liegt so lange bereit wie sonst das Ergebnis. */
  async gescheitert(fehler: LaufFehler) {
    clearInterval(this.takt);
    this.setze({ laeuft: false, name: null, fehler });
    await this.schreibt;
  }
}

/** Das Ergebnis dieses Laufs ist gesehen (#2646): weg damit, damit es niemand noch einmal gezeigt bekommt. */
export async function vergissErgebnis(kurz: Kurzzustand, lauf: unknown): Promise<void> {
  const stand = await liesFortschritt(kurz);
  if (stand && !stand.laeuft && stand.lauf === lauf) await kurz.loesche(ART, SCHLUESSEL);
}

/** `f` mit einem Fortschritt ausführen, den `liesFortschritt` zeigt; ohne gültige Kennung aus der Oberfläche ohne Anzeige. */
export async function mitFortschritt<T>(
  kurz: Kurzzustand,
  art: PaketFortschritt['art'],
  lauf: unknown,
  f: (fortschritt?: Fortschritt) => Promise<T>,
): Promise<T> {
  if (typeof lauf !== 'string' || !LAUF_KENNUNG.test(lauf)) return f();
  const fortschritt = new Fortschritt(kurz, art, lauf);
  let ergebnis: T | undefined;
  try {
    return (ergebnis = await f(fortschritt));
  } finally {
    await fortschritt.ende(ergebnis);
  }
}

export async function liesFortschritt(kurz: Kurzzustand): Promise<PaketFortschritt | null> {
  const e = await kurz.lies(ART, SCHLUESSEL);
  if (!e) return null;
  const { seit, ...stand } = e.wert as Stand;
  return { ...stand, sekunden: Math.max(0, Math.round((Date.now() - seit) / 1000)) };
}
