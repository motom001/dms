/**
 * Kennenlernen (#2518, #2520): das Gespräch beim Einstieg für die angemeldete Person. Die Fragen kommen aus einem
 * installierten Paket (`inhalt.kennenlernen`, #2519). Antworten und die Stelle, an der jemand aufgehört hat, stehen je
 * Paket in den Einstellungen der Person (`kennenlernen`) – so geht es an einem anderen Gerät weiter. Nichts geht nach
 * außen.
 *
 * Gefragt wird, wer die Ablage verwaltet: Aus den Antworten entstehen Pakete und Mappen für alle.
 */
import { folgenAus, verweise, type Folgen, type FolgeMappe, type FolgeWert } from '../../../shared/src/kennenlernen-folgen';
import {
  bereinigeStand,
  vorschlaege,
  type KennenlernenAntwort,
  type KennenlernenEingerichtet,
  type KennenlernenStand,
} from '../../../shared/src/kennenlernen-stand';
import type { Benutzer, Mappe } from '../../../shared/src/model';
import type { InstalliertesPaket } from '../../../shared/src/pakete';
import { sprache } from '../../../shared/src/sprache';
import { darfVerwalten } from '../../../shared/src/verwaltungsrecht';
import { Fachfehler } from '../grundlagen/fehler';
import { t } from '../sprache/sprache';

const EINSTELLUNG = 'kennenlernen';
/** Ein langes Gespräch mit allen Themen und Ergebnissen braucht mehr Platz als eine übliche Einstellung (#2584). */
export const KENNENLERNEN_ZEICHEN = 400_000;

export interface KennenlernenOptionen {
  einstellungen(b: Benutzer): Promise<Record<string, unknown>>;
  setzeEinstellung(b: Benutzer, k: string, w: unknown): Promise<void>;
  pakete(): Promise<InstalliertesPaket[]>;
  /** Mappen eines Mappentyps ohne die Beispiele aus Paketen. */
  mappen(typId: string): Promise<Mappe[]>;
  /** Felder eines Mappentyps, die mehrere Werte aufnehmen. */
  mehrfach(typId: string): Promise<string[]>;
  /** Legt eine Mappe mit den Rechten der Person an, wie die Oberfläche. */
  legeAn(b: Benutzer, typId: string, werte: Record<string, unknown>): Promise<Mappe>;
  /** Ändert einzelne Felder einer Mappe mit den Rechten der Person. */
  aendere(b: Benutzer, id: string, werte: Record<string, unknown>): Promise<unknown>;
  jetzt?(): Date;
}

/** Wie die Oberfläche die Person nennt. */
const vorname = (b: Benutzer) => b.name?.split(/\s+/)[0] || b.email;
const nachname = (b: Benutzer) => b.name?.trim().split(/\s+/).slice(1).join(' ') || undefined;
const leer = (x: unknown) => x === undefined || x === null || x === '' || (Array.isArray(x) && !x.length);
const gleich = (a: unknown, b: unknown) =>
  typeof a === 'string' && typeof b === 'string'
    ? a.trim().toLowerCase() === b.trim().toLowerCase()
    : JSON.stringify(a) === JSON.stringify(b);

type Gesetzt = Record<string, Record<string, unknown>>;

/** Die gewählten Mappen, jede nach denen, auf die sie verweist. */
function verweiseZuerst({ mappen }: Folgen, gewaehlt: Set<string>): FolgeMappe[] {
  const aus = new Set<FolgeMappe>();
  const nimm = (m: FolgeMappe | undefined) => {
    if (!m || aus.has(m) || !gewaehlt.has(m.schluessel)) return;
    for (const w of Object.values(m.werte)) for (const k of verweise(w)) nimm(mappen.find((x) => x.schluessel === k));
    aus.add(m);
  };
  mappen.forEach(nimm);
  return [...aus];
}

export class KennenlernenDienst {
  constructor(private readonly o: KennenlernenOptionen) {}

  /** Einrichten je Person nacheinander: Zweimal bestätigen legt nichts doppelt an. */
  private readonly laeuft = new Map<string, Promise<unknown>>();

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
    if (o.vertretung || !(b.rolle === 'admin' || darfVerwalten(b))) return { gespraech: null, liste: [] };
    const merker = await this.gemerkt(b);
    const alle = (await this.quellen()).map((p) => ({ p, stand: bereinigeStand(merker[p.id], p.kennenlernen!) }));
    const x = alle.find((y) => y.stand.zustand !== 'fertig') ?? alle.at(-1);
    const liste = alle.flatMap((y) => (y.stand.ergebnis?.liste ?? []).map((z) => ({ ...z, paket: y.p.id })));
    return { liste, gespraech: x ? { paket: x.p.id, fragen: x.p.kennenlernen!, stand: x.stand } : null };
  }

  /** Antworten und Stelle merken; was nicht zu den Fragen passt, fällt weg. */
  async merke(b: Benutzer, paket: string, roh: unknown): Promise<KennenlernenStand> {
    const p = await this.paket(b, paket);
    // Was eingerichtet ist, weiß nur der Server.
    const { ergebnis: _fremd, ...neu } = bereinigeStand(roh, p.kennenlernen!);
    const { ergebnis } = bereinigeStand((await this.gemerkt(b))[paket], p.kennenlernen!);
    return this.speichere(b, paket, { ...neu, ...(ergebnis ? { ergebnis } : {}) });
  }

  private async paket(b: Benutzer, paket: string): Promise<InstalliertesPaket> {
    const p = (await this.quellen()).find((x) => x.id === paket);
    if (!p || !(b.rolle === 'admin' || darfVerwalten(b))) throw new Fachfehler(404, t('meldungen.entdecken.kennenlernen'));
    return p;
  }

  private async speichere(b: Benutzer, paket: string, x: KennenlernenStand): Promise<KennenlernenStand> {
    const stand = { ...x, am: (this.o.jetzt?.() ?? new Date()).toISOString() };
    await this.o.setzeEinstellung(b, EINSTELLUNG, { ...(await this.gemerkt(b)), [paket]: stand });
    return stand;
  }

  /**
   * Einrichten (#2521): rechnet die Folgen selbst aus den gemerkten Antworten, legt die nicht abgewählten Mappen an und
   * merkt den Rest für die Startseite. Jede Mappe wird sofort gemerkt – bricht es ab, geht es beim Fehlenden weiter.
   */
  einrichten(b: Benutzer, paket: string): Promise<KennenlernenEingerichtet> {
    const lauf = (this.laeuft.get(b.id) ?? Promise.resolve())
      .catch(() => {
        /* Der vorige Lauf hat seinen Fehler schon gemeldet. */
      })
      .then(() => this.richteEin(b, paket));
    this.laeuft.set(b.id, lauf);
    const weg = () => void (this.laeuft.get(b.id) === lauf && this.laeuft.delete(b.id));
    lauf.then(weg, weg);
    return lauf;
  }

  private async richteEin(b: Benutzer, paket: string): Promise<KennenlernenEingerichtet> {
    const k = (await this.paket(b, paket)).kennenlernen!;
    let stand = bereinigeStand((await this.gemerkt(b))[paket], k);
    const wer = { ich: vorname(b), nachname: nachname(b) };
    const folgen = folgenAus(k, { ...wer, antworten: stand.antworten, andere: stand.andere, mehr: stand.mehr }, sprache());
    const alle = vorschlaege(folgen).filter((v) => !stand.ohne?.includes(v.schluessel));
    const mappen: Record<string, string> = { ...stand.ergebnis?.mappen };
    const werte: Gesetzt = { ...stand.ergebnis?.werte };
    const aus: KennenlernenEingerichtet = {
      mappen: [],
      offen: [],
      ergebnis: { mappen, werte, liste: alle.filter((v) => v.art !== 'mappe') },
    };
    for (const v of verweiseZuerst(folgen, new Set(alle.map((x) => x.schluessel)))) {
      try {
        const neu = this.aufgeloest(v.werte, mappen, await this.o.pakete());
        mappen[v.schluessel] = await this.mappe(b, v, neu, mappen[v.schluessel], werte[v.schluessel]);
        werte[v.schluessel] = neu;
        aus.mappen.push({ id: mappen[v.schluessel], text: v.name });
        stand = await this.speichere(b, paket, { ...stand, ergebnis: { mappen, werte, liste: stand.ergebnis?.liste ?? [] } });
      } catch (f) {
        if (!(f instanceof Fachfehler)) throw f;
        aus.offen.push({ text: v.name, grund: f.message });
        // Bleibt auf der Startseite stehen, damit nichts verloren geht.
        aus.ergebnis.liste.splice(aus.offen.length - 1, 0, { schluessel: v.schluessel, art: 'fehlt', text: v.name });
      }
    }
    await this.speichere(b, paket, { ...stand, zustand: 'fertig', ergebnis: aus.ergebnis });
    return aus;
  }

  /** Verweise einsetzen: auf Mappen, die es jetzt gibt, und auf Vorgaben aus Paketen. Was fehlt, bleibt offen. */
  private aufgeloest(werte: FolgeMappe['werte'], mappen: Record<string, string>, pakete: InstalliertesPaket[]): Record<string, unknown> {
    const wert = (w: FolgeWert): unknown => {
      if (typeof w !== 'object') return w;
      if ('auf' in w) return Array.isArray(w.auf) ? w.auf.map((x) => mappen[x]).filter(Boolean) : mappen[w.auf];
      const [paket, schluessel] = w.vorgabe.split(':');
      return pakete.find((p) => p.id === paket)?.vorgaben?.[schluessel]?.mappe;
    };
    return Object.fromEntries(
      Object.entries(werte)
        .map(([feld, w]) => [feld, wert(w)] as const)
        .filter(([, w]) => !leer(w)),
    );
  }

  /**
   * Eine Mappe anlegen oder die nehmen, die es schon gibt: die von einem früheren Einrichten, sonst eine mit denselben
   * Angaben (`gleich`). Offene Felder füllt Ablago; Eingetragenes ändert es nur, wenn es selbst es eingetragen hat.
   */
  private async mappe(
    b: Benutzer,
    m: FolgeMappe,
    angaben: Record<string, unknown>,
    id: string | undefined,
    gesetzt: Record<string, unknown> = {},
  ): Promise<string> {
    const [paket, typ] = m.typ.split(':');
    const typId = (await this.o.pakete()).find((p) => p.id === paket)?.typen[typ];
    if (!typId) throw new Fachfehler(422, t('meldungen.entdecken.kennenlernen-paket-fehlt'));
    const mehrfach = await this.o.mehrfach(typId);
    const werte = Object.fromEntries(Object.entries(angaben).map(([k, w]) => [k, mehrfach.includes(k) ? [w].flat() : w]));
    const alle = await this.o.mappen(typId);
    const woran = (m.gleich ?? Object.keys(werte)).filter((feld) => feld in werte);
    const da =
      (id && alle.find((x) => x.id === id)) ||
      (woran.length > 0 && alle.find((x) => woran.every((feld) => gleich(x.werte[feld], werte[feld]))));
    // Gelöscht bleibt gelöscht.
    if (!da) return id ?? (await this.o.legeAn(b, typId, werte)).id;
    const neu = Object.entries(werte).filter(
      ([feld, w]) =>
        !gleich(da.werte[feld], w) &&
        (leer(da.werte[feld]) || (feld in gesetzt && gleich([da.werte[feld]].flat(), [gesetzt[feld]].flat()))),
    );
    if (neu.length) await this.o.aendere(b, da.id, Object.fromEntries(neu));
    return da.id;
  }

  /** „Habe ich nicht“ oder erledigt: Der Punkt verschwindet und kommt nicht wieder. */
  async entferne(b: Benutzer, paket: string, schluessel: unknown): Promise<void> {
    const k = (await this.paket(b, paket)).kennenlernen!;
    const stand = bereinigeStand((await this.gemerkt(b))[paket], k);
    if (typeof schluessel !== 'string' || !stand.ergebnis?.liste.some((x) => x.schluessel === schluessel)) return;
    const ergebnis = { ...stand.ergebnis, liste: stand.ergebnis.liste.filter((x) => x.schluessel !== schluessel) };
    await this.speichere(b, paket, { ...stand, ergebnis, ohne: [...(stand.ohne ?? []), schluessel] });
  }
}
