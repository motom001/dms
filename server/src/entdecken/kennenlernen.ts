/**
 * Kennenlernen (#2518, #2520): das Gespräch beim Einstieg für die angemeldete Person. Die Fragen kommen aus einem
 * installierten Paket (`inhalt.kennenlernen`, #2519). Antworten und die Stelle, an der jemand aufgehört hat, stehen je
 * Paket in den Einstellungen der Person (`kennenlernen`) – so geht es an einem anderen Gerät weiter. Nichts geht nach
 * außen.
 *
 * Gefragt wird, wer die Ablage verwaltet: Aus den Antworten entstehen Pakete und Mappen für alle. Einzelne Fragen kann sie
 * weitergeben (#2523, kennenlernen-weiter.ts).
 */
import type { Kennenlernen } from '../../../shared/src/kennenlernen';
import { werIch } from '../../../shared/src/kennenlernen-ablauf';
import { folgenAus, ICH_MAPPE, wohin, type Folgen } from '../../../shared/src/kennenlernen-folgen';
import type { Bekannt } from '../../../shared/src/kennenlernen-namen';
import {
  bereinigeStand,
  type KennenlernenAntwort,
  type KennenlernenEingerichtet,
  type KennenlernenErgebnis,
  type KennenlernenStand,
} from '../../../shared/src/kennenlernen-stand';
import type { Benutzer } from '../../../shared/src/model';
import { sprache } from '../../../shared/src/sprache';
import { Fachfehler } from '../grundlagen/fehler';
import { t } from '../sprache/sprache';
import { KennenlernenAnleger, type AnlegerOptionen } from './kennenlernen-anlegen';
import { Gemerktes, kontenSuche, kontoname, verwaltet, type GemerktesOptionen, type Quelle } from './kennenlernen-gemerktes';
import { KennenlernenWeiter, type WeiterOptionen } from './kennenlernen-weiter';

const EINSTELLUNG = 'kennenlernen';
/** Ein langes Gespräch mit allen Themen und Ergebnissen braucht mehr Platz als eine übliche Einstellung (#2584). */
export const KENNENLERNEN_ZEICHEN = 400_000;

export type KennenlernenOptionen = AnlegerOptionen &
  GemerktesOptionen &
  WeiterOptionen & {
    /** Trägt den bestätigten Namen am eigenen Konto ein. */
    benenne(b: Benutzer, name: string): Promise<unknown>;
    /** Trägt das Land einer Mappe ein (#2641). */
    setzeLand(b: Benutzer, mappe: string, land: string): Promise<unknown>;
  };

/** Bis #2625 hing die eigene Mappe „Person“ am Vornamen des Kontos; jetzt nicht mehr, damit er sich ändern darf. */
function eigeneMappe({ mappen, werte = {}, ...x }: KennenlernenErgebnis): KennenlernenErgebnis {
  const alt = Object.keys(mappen).find((k) => k.startsWith(`${ICH_MAPPE}@`) && werte[k] && !werte[k].beziehung);
  if (!alt || mappen[ICH_MAPPE]) return { ...x, mappen, werte };
  const { [alt]: id, ...andere } = mappen;
  const { [alt]: angaben, ...rest } = werte;
  return { ...x, mappen: { ...andere, [ICH_MAPPE]: id }, werte: { ...rest, [ICH_MAPPE]: angaben } };
}

export class KennenlernenDienst {
  private readonly anleger: KennenlernenAnleger;
  private readonly gemerktes: Gemerktes;
  readonly weiter: KennenlernenWeiter;

  constructor(private readonly o: KennenlernenOptionen) {
    this.anleger = new KennenlernenAnleger(o);
    this.gemerktes = new Gemerktes(o);
    this.weiter = new KennenlernenWeiter(o, this.anleger, this.gemerktes);
  }

  /**
   * Das Gespräch, das dran ist: das erste, das noch nicht fertig ist, sonst das letzte fertige (zum Ergänzen). Ohne
   * Paket mit Fragen, ohne Verwaltung und in Vertretung keines.
   */
  async stand(b: Benutzer, o: { vertretung?: boolean } = {}): Promise<KennenlernenAntwort> {
    if (o.vertretung) return { gespraech: null, liste: [] };
    const { gefragt, liste: gefragtes } = await this.weiter.fuer(b);
    const konto = kontoname(b);
    if (!verwaltet(b)) return { konto, gespraech: null, liste: gefragtes, gefragt };
    const merker = await this.gemerktes.lies(b, EINSTELLUNG);
    const alle = (await this.gemerktes.quellen()).map((p) => ({ p, stand: bereinigeStand(merker[p.id], p.kennenlernen) }));
    const x = alle.find((y) => y.stand.zustand !== 'fertig') ?? alle.at(-1);
    const liste = alle.flatMap(({ p, stand }) =>
      (stand.ergebnis?.liste ?? []).map((z) => ({
        ...z,
        paket: p.id,
        wohin: z.art === 'naechstes' ? wohin(p.kennenlernen, z.text) : undefined,
      })),
    );
    return {
      konto,
      liste: [...liste, ...gefragtes],
      gespraech: x ? { paket: x.p.id, fragen: x.p.kennenlernen, stand: x.stand } : null,
      gefragt,
      ...(alle.length ? await this.weiter.von(b, alle) : {}),
    };
  }

  /** Wen das Gespräch vorschlagen kann (#2658); in Vertretung niemanden. */
  bekannte(b: Benutzer, o: { vertretung?: boolean } = {}): Promise<Bekannt[]> {
    return o.vertretung ? Promise.resolve([]) : this.anleger.bekannte(b);
  }

  /** Antworten und Stelle merken; was nicht zu den Fragen passt, fällt weg. */
  async merke(b: Benutzer, paket: string, roh: unknown): Promise<KennenlernenStand> {
    const fragen = await this.fragen(b, paket);
    // Was eingerichtet ist, weiß nur der Server. Entstehen gerade Mappen (#2656), wartet das Merken so lange.
    return this.anleger.nacheinander(b.id, async () => {
      const { ergebnis: _fremd, ...neu } = bereinigeStand(roh, fragen);
      const { ergebnis } = bereinigeStand((await this.gemerktes.lies(b, EINSTELLUNG))[paket], fragen);
      return this.speichere(b, paket, { ...neu, ...(ergebnis ? { ergebnis } : {}) });
    });
  }

  private async paket(b: Benutzer, paket: string): Promise<Quelle> {
    if (!verwaltet(b)) throw new Fachfehler(404, t('meldungen.entdecken.kennenlernen'));
    return this.gemerktes.quelle(paket);
  }

  private speichere(b: Benutzer, paket: string, x: KennenlernenStand): Promise<KennenlernenStand> {
    return this.gemerktes.schreibe(b, EINSTELLUNG, paket, x);
  }

  /**
   * Einrichten (#2521): rechnet die Folgen selbst aus den gemerkten Antworten, legt die nicht abgewählten Mappen an und
   * merkt den Rest für die Startseite. Jede Mappe wird sofort gemerkt – bricht es ab, geht es beim Fehlenden weiter.
   */
  einrichten(b: Benutzer, paket: string): Promise<KennenlernenEingerichtet> {
    return this.anleger.nacheinander(b.id, () => this.richteEin(b, paket));
  }

  /** Die Fragen eines Pakets. */
  async fragen(b: Benutzer, paket: string): Promise<Kennenlernen> {
    return (await this.paket(b, paket)).kennenlernen;
  }

  /** Was aus den gemerkten Antworten folgt und was davon abgewählt ist (#2656). */
  async folgen(b: Benutzer, paket: string): Promise<{ folgen: Folgen } & Pick<KennenlernenStand, 'ohne' | 'laender'>> {
    const { folgen, stand } = await this.gerechnet(b, paket);
    return { folgen, ohne: stand.ohne, laender: stand.laender };
  }

  private async gerechnet(b: Benutzer, paket: string) {
    const k = await this.fragen(b, paket);
    const stand = bereinigeStand((await this.gemerktes.lies(b, EINSTELLUNG))[paket], k);
    const { antworten, andere, mehr, weiter } = stand;
    const wer = werIch(k, antworten, kontoname(b));
    return { stand, wer, folgen: folgenAus(k, { ...wer, antworten, andere, mehr, weiter }, sprache()) };
  }

  private async richteEin(b: Benutzer, paket: string): Promise<KennenlernenEingerichtet> {
    const { folgen, wer, stand: gemerkt } = await this.gerechnet(b, paket);
    let stand = gemerkt;
    const { weiter } = stand;
    const konto = kontoname(b);
    if (konto.offen && wer.ich !== konto.vorname) await this.o.benenne(b, [wer.ich, wer.nachname].filter(Boolean).join(' '));
    if (stand.ergebnis) stand = { ...stand, ergebnis: eigeneMappe(stand.ergebnis) };
    const aus = await this.anleger.lege(
      b,
      folgen,
      stand,
      async (ergebnis) => {
        stand = await this.speichere(b, paket, { ...stand, ergebnis });
      },
      { paket, antwortet: b.id, kontoVon: kontenSuche(b, wer.ich, stand.konten, await this.o.nutzer()) },
    );
    // Nur an neuen Mappen (#2641): Später zählt, was an der Mappe steht.
    for (const [schluessel, land] of Object.entries(gemerkt.laender ?? {})) {
      const id = aus.ergebnis.mappen[schluessel];
      if (id && !gemerkt.ergebnis?.mappen[schluessel]) await this.o.setzeLand(b, id, land);
    }
    // Erst jetzt wird gefragt, wer mehr weiß (#2523).
    aus.ergebnis.weiter = weiter;
    await this.speichere(b, paket, { ...stand, zustand: 'fertig', ergebnis: aus.ergebnis });
    return aus;
  }

  /** „Habe ich nicht“ oder erledigt: Der Punkt verschwindet und kommt nicht wieder. */
  async entferne(b: Benutzer, paket: string, schluessel: unknown, von?: unknown): Promise<void> {
    if (typeof von === 'string' && typeof schluessel === 'string') return this.weiter.entferne(b, paket, von, schluessel);
    const stand = await this.eigener(b, paket);
    // Weitergegebenes, das erzählt ist, verschwindet nur aus der Liste.
    if (typeof schluessel === 'string' && stand.weiter?.[schluessel.replace(/^weiter:/, '')]) {
      await this.speichere(b, paket, { ...stand, ohne: [...(stand.ohne ?? []), schluessel] });
      return;
    }
    if (typeof schluessel !== 'string' || !stand.ergebnis?.liste.some((x) => x.schluessel === schluessel)) return;
    const ergebnis = { ...stand.ergebnis, liste: stand.ergebnis.liste.filter((x) => x.schluessel !== schluessel) };
    await this.speichere(b, paket, { ...stand, ergebnis, ohne: [...(stand.ohne ?? []), schluessel] });
  }

  /** Eine weitergegebene Frage zurücknehmen (#2523): Der Hinweis bei der anderen Person ist damit weg. */
  async nimmZurueck(b: Benutzer, paket: string, ort: unknown): Promise<void> {
    const stand = await this.eigener(b, paket);
    const weiter = Object.fromEntries(Object.entries(stand.weiter ?? {}).filter(([k]) => k !== ort));
    await this.speichere(b, paket, { ...stand, weiter });
  }

  /** „Ist das Jonas?“: verbindet einen Namen aus dem Gespräch mit einem Benutzer. */
  async ordneZu(b: Benutzer, paket: string, name: unknown, id: unknown): Promise<void> {
    if (typeof name !== 'string' || typeof id !== 'string') return;
    const stand = await this.eigener(b, paket);
    await this.speichere(b, paket, { ...stand, konten: { ...stand.konten, [name]: id } });
  }

  private async eigener(b: Benutzer, paket: string): Promise<KennenlernenStand> {
    return bereinigeStand((await this.gemerktes.lies(b, EINSTELLUNG))[paket], (await this.paket(b, paket)).kennenlernen);
  }
}
