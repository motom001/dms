/**
 * Entfernte Sicherungen (#976): Sicherungen, die ein Sicherungsziel-Paket außer Haus führt – auch solche, die es lokal
 * nicht mehr gibt (Aufbewahrung, Plattenschaden, neu aufgesetzt). Merken, abgleichen, zurückholen und prüfen macht der
 * Baustein aus basis-app (sicherung-ausserhaus.ts, #2558); hier stehen die Aufrufe der Werkbank und der Pakete.
 *
 * - **Eigene Merkliste**: Räumt Ablago eine Sicherung lokal weg, deren Kopie außer Haus angekommen ist, bleibt sie in der
 *   Liste – bei älteren Paketen mit Ort und Dateiname statt eines Knopfs.
 * - **Liste des Ziels**: Pakete mit `dms:sicherung-holen` beantworten den Auftrag `auflisten` und liefern eine Sicherung mit
 *   dem Auftrag `holen` in Stücken zurück (`PUT /sicherungen/{name}/holen`). Erst wenn Größe und SHA-256 stimmen, liegt
 *   sie wieder lokal; danach gehen Herunterladen, Prüfen und Wiederherstellen wie bei jeder lokalen Sicherung.
 *
 * Pakete bekommen dabei nie den Schlüssel und nie andere Dateien; ein Paket liefert nur, was Ablago bei ihm angefordert
 * hat, und nur so viele Bytes, wie die Sicherung groß ist.
 */
import { Fachfehler } from '../grundlagen/fehler';
import { t } from '../sprache/sprache';
import { alsEntfernt, alsFachfehlerAusserHaus, meldungAusserHaus, type AusserHaus, type EntfernteSicherung } from './sicherung-ausserhaus';
import { wer } from './sicherung-baustein';
import type { Lauf } from './sicherung-hilfen';

/** Aus der Liste genommen (#1320): wer und wann; die Datei am Ziel bleibt. */
interface AusgeblendeteSicherung extends EntfernteSicherung {
  von: string;
  am: string;
}
export interface EntferntStand {
  /** Sicherungen, die es nur noch außer Haus gibt. */
  nur: EntfernteSicherung[];
  /** Aus der Liste genommen (#1320) – unter „Ausgeblendete (n)“ mit „Wieder zeigen“. */
  ausgeblendet: AusgeblendeteSicherung[];
  /** Lokale Sicherungen, die ein Ziel ebenfalls führt: Name → Pakete. */
  auchAmZiel: Record<string, string[]>;
  /** Ziele, deren Liste nicht kam. */
  fehler: Array<{ paket: string; paketName: string; grund: string }>;
}

const wirf = (e: unknown): never => {
  throw alsFachfehlerAusserHaus(e);
};

export class EntfernteSicherungen {
  constructor(private b: () => AusserHaus) {}

  /** Entfernte Sicherungen und wo die lokalen außerdem liegen; `lokal`: Namen der lokalen Sicherungen. */
  async stand(lokal: string[], frisch = false): Promise<EntferntStand | null> {
    const s = await this.b().remote(lokal, frisch);
    return (
      s && {
        nur: s.only.map(alsEntfernt),
        ausgeblendet: s.hidden.map((x) => ({ ...alsEntfernt(x), von: x.by, am: x.at })),
        auchAmZiel: s.alsoAtTarget,
        fehler: s.errors.map((f) => ({ paket: f.package, paketName: f.packageName, grund: meldungAusserHaus(f.reason) })),
      }
    );
  }

  /**
   * „Aus der Liste nehmen“ (#1320): nur Sicherungen, die es lokal nicht gibt. Am Ziel wird nichts gelöscht. Meldet das Ziel
   * sie wieder, bleibt sie draußen; eine andere Datei gleichen Namens (andere Prüfsumme) erscheint. Liefert die Namen.
   */
  ausblenden(namen: unknown, lokal: string[], von: string): Promise<string[]> {
    return this.b()
      .hide(namen, lokal, wer(von))
      .catch((e: { key?: string }) =>
        wirf(e.key === 'error.invalidName' ? new Fachfehler(422, t('meldungen.sicherung.entfernt.ausblenden-ungueltig')) : e),
      );
  }

  /** „Wieder zeigen“ (#1320). */
  einblenden(name: string, von: string): Promise<void> {
    return this.b().show(name, wer(von)).catch(wirf);
  }

  /** Zurückholen (#976) als Lauf im Hintergrund – einer zur Zeit, wie Sichern und Prüfen. */
  async hole(name: string, paketWunsch: unknown, von: string): Promise<Lauf> {
    await this.b()
      .fetchBack(name, wer(von), typeof paketWunsch === 'string' ? paketWunsch : undefined)
      .catch(wirf);
    return this.b().lauf()!;
  }

  /**
   * Ein Stück vom Paket (PUT /sicherungen/{name}/holen?versatz=…): nur, solange Ablago diese Sicherung bei genau diesem
   * Paket angefordert hat, lückenlos ab dem bisherigen Ende und nie über die Größe hinaus.
   */
  async nimmStueck(paket: string, name: string, versatz: unknown, inhalt: unknown): Promise<{ versatz: number; groesse: number }> {
    const ab = versatz === undefined || versatz === '' ? NaN : Number(versatz);
    const stueck = Buffer.isBuffer(inhalt) ? inhalt : Buffer.alloc(0);
    const r = await this.b().receive(paket, name, ab, stueck).catch(wirf);
    return { versatz: r.offset, groesse: r.size };
  }
}
