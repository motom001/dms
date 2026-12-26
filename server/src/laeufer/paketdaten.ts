/**
 * Daten der Pakete im Läufer (#2332): Dateien aus `code/daten/` (bis 128 MB je Paket, z. B. Sprachen der Texterkennung)
 * liegen nur im Speicher, solange ihr Paket arbeitet – geladen beim ersten Lesen, verworfen einige Zeit nach dem letzten
 * Aufruf.
 */
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import type { Hostantwort } from './hostanfrage';

let sammler: (() => void) | undefined;

/**
 * Speicher gleich zurückgeben: In einem ruhenden Prozess läuft V8s Speicherbereinigung oft gar nicht mehr, und verworfene
 * Daten lägen bis zum nächsten Aufruf da. Große Puffer gibt V8 nebenher frei, manche erst beim nächsten Lauf – darum drei
 * Läufe (gemessen: 240 MB waren erst nach dem dritten ganz weg).
 */
export function raeumeSpeicher() {
  if (!sammler) {
    setFlagsFromString('--expose-gc');
    sammler = runInNewContext('gc') as () => void;
  }
  sammler();
  for (const ms of [500, 1500]) setTimeout(sammler, ms).unref();
}

/** Die gelesenen Dateien eines Pakets; `hole` lädt eine Datei (200 mit Inhalt, 404 = gibt es nicht, sonst Fehler). */
export class PaketDaten {
  /** So lange nach dem letzten Aufruf bleiben die Daten im Speicher; das DMS gibt es vor. */
  static leerlaufMs = 0;
  private readonly dateien = new Map<string, Promise<Hostantwort>>();
  private aufrufe = 0;
  private ruhe: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly hole: (name: string) => Promise<Hostantwort>) {}

  /** Beim ersten Mal geladen, dann aus dem Speicher – auch „gibt es nicht“; ein Fehler wird nicht gemerkt. */
  lies(name: string): Promise<Hostantwort> {
    const da = this.dateien.get(name);
    if (da) return da;
    const p = this.hole(name).then((r) => {
      if (r.status !== 200 && r.status !== 404) this.dateien.delete(name);
      return r;
    });
    this.dateien.set(name, p);
    return p;
  }

  aufrufBeginnt() {
    this.aufrufe++;
  }

  /** Ruht das Paket ab jetzt `leerlaufMs` lang, fallen seine Daten weg. */
  aufrufVorbei() {
    if (--this.aufrufe || !this.dateien.size) return;
    clearTimeout(this.ruhe);
    this.ruhe = setTimeout(() => {
      if (this.aufrufe) return;
      this.dateien.clear();
      raeumeSpeicher();
    }, PaketDaten.leerlaufMs);
  }
}
