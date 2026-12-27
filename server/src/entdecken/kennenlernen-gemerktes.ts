/**
 * Kennenlernen (#2520, #2523): Pakete mit Fragen und was je Person in ihren Einstellungen steht – eigene Antworten
 * (`kennenlernen`, je Paket) und Antworten auf weitergegebene Fragen (`kennenlernen_gefragt`, je `<Benutzer>/<Paket>`).
 */
import type { KennenlernenStand } from '../../../shared/src/kennenlernen-stand';
import { erlaubteSprachen } from '../../../shared/src/beschriftung';
import type { Kontoname } from '../../../shared/src/kennenlernen';
import type { Benutzer } from '../../../shared/src/model';
import type { KontoVon } from './kennenlernen-anlegen';
import type { InstalliertesPaket } from '../../../shared/src/pakete';
import { darfVerwalten } from '../../../shared/src/verwaltungsrecht';
import { Fachfehler } from '../grundlagen/fehler';
import { mitSprache, t } from '../sprache/sprache';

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
export const vorname = (b: Benutzer) => b.name?.trim().split(/\s+/)[0] || b.email;

/** Namen, die Ablago beim Einrichten selbst vergibt („Mein Konto“), in allen Sprachen. */
const vorgabenamen = () =>
  new Set(['de', 'en', ...erlaubteSprachen()].map((s) => mitSprache(s, () => t('anmeldung.schutzart.name-standard'))));

/** Vor- und Nachname des Kontos. Was kein Name ist, wird nicht zerlegt (#2625): Aus „Mein Konto“ würde sonst Herr Konto. */
export function kontoname(b: Benutzer): Kontoname {
  const name = b.name?.trim() ?? '';
  if (!name || name.includes('@') || vorgabenamen().has(name)) return { vorname: name || b.email, offen: true };
  const [erster, ...rest] = name.split(/\s+/);
  return { vorname: erster, ...(rest.length ? { nachname: rest.join(' ') } : {}) };
}
/**
 * Findet den Benutzer eines Menschen aus dem Gespräch (#2629): wer selbst antwortet, wer beim Weitergeben zugeordnet wurde
 * (leer: hat keinen Zugang), sonst der eine mit demselben Namen. Bei zweien bleibt es offen.
 */
export function kontenSuche(ich: Benutzer, nenntSich: string, konten: Record<string, string> | undefined, nutzer: Benutzer[]): KontoVon {
  const klein = (x: string) => x.trim().toLowerCase();
  return ({ konto: name, nachname }) => {
    if (name === nenntSich) return ich.id;
    if (konten?.[name] !== undefined) return nutzer.find((n) => n.id === konten[name])?.id;
    const passt = nutzer.filter((n) => {
      const k = kontoname(n);
      if (n.id === ich.id || k.offen) return false;
      if (klein(n.name) === klein(name)) return true;
      return klein(k.vorname) === klein(name) && (!k.nachname || !nachname || klein(k.nachname) === klein(nachname));
    });
    return passt.length === 1 ? passt[0].id : undefined;
  };
}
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
