/**
 * Paket-Läufer (#338): Was ein Modul nach Paket-ABI 1 selbst mitbringen darf, gelesen aus dem Binärformat – die JS-API
 * verrät es nicht. Erlaubt ist, was C, C++ und Rust für `wasm32-wasi` erzeugen: Funktionstypen mit einfachen Werten,
 * Tabellen mit Obergrenze und C++-Ausnahmen; Speicher nur als Import.
 */
import { MB } from '../grundlagen/grenzen';

/** Höchstens so viele Tabellen, zusammen höchstens so viele Einträge (das größte Paket hat 971). */
const TABELLEN_MAX = 4;
const TABELLEN_EINTRAEGE_MAX = 100_000;
/** Werte je Ausnahme (C++ braucht einen). */
const AUSNAHME_WERTE_MAX = 8;

const EINFACHE_VERWEISE = [0x70, 0x6f];
/** Zahlen und Vektoren (0x7b–0x7f), Verweise auf Funktionen und Werte des Gastgebers, gefangene Ausnahmen (0x69, C++). */
const einfach = (w: number) => (w >= 0x7b && w <= 0x7f) || w === 0x69 || EINFACHE_VERWEISE.includes(w);

class Leser {
  p = 8;
  /** Zahl der Parameter je Funktionstyp. */
  private readonly parameter: number[] = [];
  constructor(private readonly bytes: Uint8Array) {}

  byte() {
    return this.bytes[this.p++];
  }
  zahl(): number {
    let r = 0;
    for (let s = 0; s < 35; s += 7) {
      const b = this.byte();
      r |= (b & 0x7f) << s;
      if (!(b & 0x80)) break;
    }
    return r >>> 0;
  }
  /** Liest eine Liste; false, sobald `lies` einen Eintrag ablehnt. */
  private liste(lies: () => boolean): boolean {
    for (let n = this.zahl(); n > 0; n--) if (!lies()) return false;
    return true;
  }
  private werte(): number | null {
    let n = 0;
    return this.liste(() => ++n > 0 && einfach(this.byte())) ? n : null;
  }
  typen(): boolean {
    return this.liste(() => {
      if (this.byte() !== 0x60) return false;
      const parameter = this.werte();
      if (parameter === null) return false;
      this.parameter.push(parameter);
      return this.werte() !== null;
    });
  }
  ausnahmen(): boolean {
    return this.liste(() => this.byte() === 0 && this.parameter[this.zahl()] <= AUSNAHME_WERTE_MAX);
  }
  tabellen(): boolean {
    let anzahl = 0;
    let eintraege = 0;
    return this.liste(() => {
      const art = this.byte();
      if (++anzahl > TABELLEN_MAX || !EINFACHE_VERWEISE.includes(art) || this.byte() !== 1) return false;
      this.zahl();
      eintraege += this.zahl();
      return eintraege <= TABELLEN_EINTRAEGE_MAX;
    });
  }
}

/** Listen von Funktionen für die Tabellen (Bytes, mindestens eins je Eintrag); das größte Paket braucht 2 kB. */
const LISTEN_MAX = MB;

const TYPEN = 1,
  TABELLEN = 4,
  SPEICHER = 5,
  LISTEN = 9,
  AUSNAHMEN = 13;

/** Wirft mit einer verständlichen Meldung, wenn das Modul mehr mitbringt. */
export function pruefeAbschnitte(bytes: Uint8Array) {
  const l = new Leser(bytes);
  while (l.p < bytes.length) {
    const id = l.byte();
    const groesse = l.zahl();
    const ende = l.p + groesse;
    if (id === SPEICHER && l.zahl() > 0)
      throw new Error('Das Modul bringt eigenen Speicher mit. Bitte mit -Wl,--import-memory bauen (der Läufer setzt die Obergrenze).');
    if (id === TABELLEN && !l.tabellen())
      throw new Error(`Das Modul braucht Tabellen mit Obergrenze, zusammen höchstens ${TABELLEN_EINTRAEGE_MAX} Einträge.`);
    if (id === LISTEN && groesse > LISTEN_MAX) throw new Error('Das Modul bringt zu lange Funktionslisten mit (höchstens 1 MB).');
    if ((id === TYPEN && !l.typen()) || (id === AUSNAHMEN && !l.ausnahmen()))
      throw new Error('Das Modul nutzt Erweiterungen von WebAssembly, die Ablago nicht unterstützt.');
    l.p = ende;
  }
}
