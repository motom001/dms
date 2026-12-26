/**
 * Kennenlernen (#2518, #2520): das Gespräch beim Einstieg für die angemeldete Person. Die Fragen kommen aus einem
 * installierten Paket (`inhalt.kennenlernen`, #2519). Antworten und die Stelle, an der jemand aufgehört hat, stehen je
 * Paket in den Einstellungen der Person (`kennenlernen`) – so geht es an einem anderen Gerät weiter. Nichts geht nach
 * außen.
 *
 * Gefragt wird, wer die Ablage verwaltet: Aus den Antworten entstehen Pakete und Mappen für alle.
 */
import { bereinigeStand, type KennenlernenAntwort, type KennenlernenStand } from '../../../shared/src/kennenlernen-stand';
import type { Benutzer } from '../../../shared/src/model';
import type { InstalliertesPaket } from '../../../shared/src/pakete';
import { darfVerwalten } from '../../../shared/src/verwaltungsrecht';
import { Fachfehler } from '../grundlagen/fehler';
import { t } from '../sprache/sprache';

const EINSTELLUNG = 'kennenlernen';

export interface KennenlernenOptionen {
  einstellungen(b: Benutzer): Promise<Record<string, unknown>>;
  setzeEinstellung(b: Benutzer, k: string, w: unknown): Promise<void>;
  pakete(): Promise<InstalliertesPaket[]>;
  jetzt?(): Date;
}

export class KennenlernenDienst {
  constructor(private readonly o: KennenlernenOptionen) {}

  /** Pakete mit Fragen: erst zu Hause, dann Betriebe. Angehaltene fragen nicht. */
  private async quellen() {
    const alle = (await this.o.pakete()).filter((p) => p.kennenlernen && !p.angehalten);
    return alle.sort((a, b) => Number(a.kennenlernen!.fuer === 'beruflich') - Number(b.kennenlernen!.fuer === 'beruflich'));
  }

  private async gemerkt(b: Benutzer): Promise<Record<string, unknown>> {
    const x = (await this.o.einstellungen(b))[EINSTELLUNG];
    return x && typeof x === 'object' && !Array.isArray(x) ? { ...(x as Record<string, unknown>) } : {};
  }

  /**
   * Das Gespräch, das dran ist: das erste, das noch nicht fertig ist, sonst das letzte fertige (zum Ergänzen). Ohne
   * Paket mit Fragen, ohne Verwaltung und in Vertretung keines.
   */
  async stand(b: Benutzer, o: { vertretung?: boolean } = {}): Promise<KennenlernenAntwort> {
    if (o.vertretung || !(b.rolle === 'admin' || darfVerwalten(b))) return { gespraech: null };
    const merker = await this.gemerkt(b);
    const alle = (await this.quellen()).map((p) => ({ p, stand: bereinigeStand(merker[p.id], p.kennenlernen!) }));
    const x = alle.find((y) => y.stand.zustand !== 'fertig') ?? alle.at(-1);
    return { gespraech: x ? { paket: x.p.id, fragen: x.p.kennenlernen!, stand: x.stand } : null };
  }

  /** Antworten und Stelle merken; was nicht zu den Fragen passt, fällt weg. */
  async merke(b: Benutzer, paket: string, roh: unknown): Promise<KennenlernenStand> {
    const p = (await this.quellen()).find((x) => x.id === paket);
    if (!p || !(b.rolle === 'admin' || darfVerwalten(b))) throw new Fachfehler(404, t('meldungen.entdecken.kennenlernen'));
    const stand = { ...bereinigeStand(roh, p.kennenlernen!), am: (this.o.jetzt?.() ?? new Date()).toISOString() };
    await this.o.setzeEinstellung(b, EINSTELLUNG, { ...(await this.gemerkt(b)), [paket]: stand });
    return stand;
  }
}
