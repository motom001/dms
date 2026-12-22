/**
 * Arbeitsplätze unter Volllast (#2321): So viele Anfragen bearbeitet ein Prozess wirklich gleichzeitig; die übrigen warten
 * vor der Route, bis eine fertig ist – Angemeldete vor Anfragen ohne Anmeldung.
 *
 * Warum: Ohne diese Grenze laufen bei Volllast alle angenommenen Anfragen zugleich und stellen sich mit **jedem**
 * Datenbankzugriff neu hinten an der Warteschlange der wenigen Verbindungen an. Wer viele Zugriffe nacheinander braucht –
 * vor allem Speichern – wartet dann ein Vielfaches (Lasttest groß + Speichern, 0.355.1: p95 beim Speichern 5,9 s, beim
 * Lesen 3,3 s, bis zu 580 wartende Abfragen). Mit der Grenze wartet jede Anfrage einmal und läuft danach zügig durch;
 * die Menge je Sekunde bleibt gleich.
 *
 * Im Alltag greift sie nie: Ein Haushalt hat selten mehr als eine Handvoll Anfragen zugleich. Lange Anfragen (Export,
 * Warten auf einen Dienst im Netz, ein Paket, das selbst Ablago fragt) geben ihren Platz nach `HALTEN_MS` frei und laufen
 * weiter – sie halten also niemanden auf, und eine Anfrage, die auf eine andere wartet, blockiert sich nicht selbst.
 */

/** Plätze je Verbindung zur Datenbank: Zwischen zwei Zugriffen rechnet eine Anfrage, die Verbindung ist dann frei. */
const JE_VERBINDUNG = 3;
export const PLAETZE_MIN = 16;
/** So lange hält eine Anfrage ihren Platz höchstens. */
const HALTEN_MS = 1000;
/** Warten beide, geht jeder zwanzigste Platz an eine Anfrage ohne Anmeldung – sonst käme unter Dauerlast niemand mehr zur Anmeldung. */
const OHNE_ANMELDUNG_JEDER = 20;

export const plaetzeFuer = (verbindungen: number) => Math.max(PLAETZE_MIN, verbindungen * JE_VERBINDUNG);

type Frei = () => void;
interface Wartende {
  los: (frei: Frei) => void;
}

export class Arbeitsplaetze {
  belegt = 0;
  private angemeldet = new Set<Wartende>();
  private ohne = new Set<Wartende>();
  private vergeben = 0;

  constructor(
    readonly max: number,
    private readonly haltenMs = HALTEN_MS,
  ) {}

  get wartend(): number {
    return this.angemeldet.size + this.ohne.size;
  }

  /**
   * Auf einen Platz warten; `los` bekommt die Funktion zum Freigeben (einmal wirksam). Liefert eine Funktion, die das
   * Warten abbricht (Verbindung zu), sonst nichts bewirkt.
   */
  warte(istAngemeldet: boolean, los: (frei: Frei) => void): () => void {
    if (this.belegt < this.max) {
      los(this.belege());
      return () => {};
    }
    const w: Wartende = { los };
    const schlange = istAngemeldet ? this.angemeldet : this.ohne;
    schlange.add(w);
    return () => schlange.delete(w);
  }

  private belege(): Frei {
    this.belegt++;
    let frei = false;
    const gib = () => {
      if (frei) return;
      frei = true;
      clearTimeout(uhr);
      this.belegt--;
      this.naechste();
    };
    const uhr = setTimeout(gib, this.haltenMs);
    uhr.unref?.();
    return gib;
  }

  private naechste() {
    while (this.belegt < this.max && this.wartend) {
      const ohneDran = this.ohne.size > 0 && (!this.angemeldet.size || ++this.vergeben % OHNE_ANMELDUNG_JEDER === 0);
      const schlange = ohneDran ? this.ohne : this.angemeldet;
      const w = schlange.values().next().value!;
      schlange.delete(w);
      w.los(this.belege());
    }
  }
}
