/**
 * Kennenlernen (#2520, #2523): Pakete mit Fragen und was je Person in ihren Einstellungen steht – eigene Antworten
 * (`kennenlernen`, je Paket) und Antworten auf weitergegebene Fragen (`kennenlernen_gefragt`, je `<Benutzer>/<Paket>`).
 */
import type { KennenlernenStand } from '../../../shared/src/kennenlernen-stand';
import type { Benutzer } from '../../../shared/src/model';
import type { InstalliertesPaket } from '../../../shared/src/pakete';
import { darfVerwalten } from '../../../shared/src/verwaltungsrecht';
import { Fachfehler } from '../grundlagen/fehler';
import { t } from '../sprache/sprache';

export type Merkort = 'kennenlernen' | 'kennenlernen_gefragt';
/** Ein installiertes Paket mit Fragen. */
export type Quelle = InstalliertesPaket & Required<Pick<InstalliertesPaket, 'kennenlernen'>>;

export interface GemerktesOptionen {
  einstellungen(b: Benutzer): Promise<Record<string, unknown>>;
  setzeEinstellung(b: Benutzer, k: string, w: unknown): Promise<void>;
  pakete(): Promise<InstalliertesPaket[]>;
  jetzt?(): Date;
}

/** Wie die Oberfläche die Person nennt. */
export const vorname = (b: Benutzer) => b.name?.split(/\s+/)[0] || b.email;
export const nachname = (b: Benutzer) => b.name?.trim().split(/\s+/).slice(1).join(' ') || undefined;
/** Wer die Ablage verwaltet, führt das Gespräch. */
export const verwaltet = (b: Benutzer) => b.rolle === 'admin' || darfVerwalten(b);

export class Gemerktes {
  constructor(private readonly o: GemerktesOptionen) {}

  /** Pakete mit Fragen: erst zu Hause, dann Betriebe. Angehaltene fragen nicht. */
  async quellen(): Promise<Quelle[]> {
    const alle = (await this.o.pakete()).filter((p): p is Quelle => !!p.kennenlernen && !p.angehalten);
    return alle.sort((a, b) => Number(a.kennenlernen.fuer === 'beruflich') - Number(b.kennenlernen.fuer === 'beruflich'));
  }

  async quelle(paket: string): Promise<Quelle> {
    const p = (await this.quellen()).find((x) => x.id === paket);
    if (!p) throw new Fachfehler(404, t('meldungen.entdecken.kennenlernen'));
    return p;
  }

  async lies(b: Benutzer, wo: Merkort): Promise<Record<string, unknown>> {
    const x = (await this.o.einstellungen(b))[wo];
    return x && typeof x === 'object' && !Array.isArray(x) ? { ...(x as Record<string, unknown>) } : {};
  }

  async schreibe<T extends KennenlernenStand>(b: Benutzer, wo: Merkort, schluessel: string, x: T): Promise<T> {
    const stand = { ...x, am: (this.o.jetzt?.() ?? new Date()).toISOString() };
    await this.o.setzeEinstellung(b, wo, { ...(await this.lies(b, wo)), [schluessel]: stand });
    return stand;
  }
}
