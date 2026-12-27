/**
 * Kennenlernen (#2518, #2520): das Gespräch beim Einstieg für die angemeldete Person. Die Fragen kommen aus einem
 * installierten Paket (`inhalt.kennenlernen`, #2519). Antworten und die Stelle, an der jemand aufgehört hat, stehen je
 * Paket in den Einstellungen der Person (`kennenlernen`) – so geht es an einem anderen Gerät weiter. Nichts geht nach
 * außen.
 *
 * Gefragt wird, wer die Ablage verwaltet: Aus den Antworten entstehen Pakete und Mappen für alle. Einzelne Fragen kann sie
 * weitergeben (#2523, kennenlernen-weiter.ts).
 */
import { folgenAus } from '../../../shared/src/kennenlernen-folgen';
import {
  bereinigeStand,
  type KennenlernenAntwort,
  type KennenlernenEingerichtet,
  type KennenlernenStand,
} from '../../../shared/src/kennenlernen-stand';
import type { Benutzer } from '../../../shared/src/model';
import { sprache } from '../../../shared/src/sprache';
import { Fachfehler } from '../grundlagen/fehler';
import { t } from '../sprache/sprache';
import { KennenlernenAnleger, type AnlegerOptionen } from './kennenlernen-anlegen';
import { Gemerktes, nachname, verwaltet, vorname, type GemerktesOptionen, type Quelle } from './kennenlernen-gemerktes';
import { KennenlernenWeiter, type WeiterOptionen } from './kennenlernen-weiter';

const EINSTELLUNG = 'kennenlernen';
/** Ein langes Gespräch mit allen Themen und Ergebnissen braucht mehr Platz als eine übliche Einstellung (#2584). */
export const KENNENLERNEN_ZEICHEN = 400_000;

export type KennenlernenOptionen = AnlegerOptionen & GemerktesOptionen & WeiterOptionen;

export class KennenlernenDienst {
  private readonly anleger: KennenlernenAnleger;
  private readonly gemerktes: Gemerktes;
  readonly weiter: KennenlernenWeiter;

  constructor(o: KennenlernenOptionen) {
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
    if (!verwaltet(b)) return { gespraech: null, liste: gefragtes, gefragt };
    const merker = await this.gemerktes.lies(b, EINSTELLUNG);
    const alle = (await this.gemerktes.quellen()).map((p) => ({ p, stand: bereinigeStand(merker[p.id], p.kennenlernen) }));
    const x = alle.find((y) => y.stand.zustand !== 'fertig') ?? alle.at(-1);
    const liste = alle.flatMap((y) => (y.stand.ergebnis?.liste ?? []).map((z) => ({ ...z, paket: y.p.id })));
    return {
      liste: [...liste, ...gefragtes],
      gespraech: x ? { paket: x.p.id, fragen: x.p.kennenlernen, stand: x.stand } : null,
      gefragt,
      ...(alle.length ? await this.weiter.von(b, alle) : {}),
    };
  }

  /** Antworten und Stelle merken; was nicht zu den Fragen passt, fällt weg. */
  async merke(b: Benutzer, paket: string, roh: unknown): Promise<KennenlernenStand> {
    const p = await this.paket(b, paket);
    // Was eingerichtet ist, weiß nur der Server.
    const { ergebnis: _fremd, ...neu } = bereinigeStand(roh, p.kennenlernen);
    const { ergebnis } = bereinigeStand((await this.gemerktes.lies(b, EINSTELLUNG))[paket], p.kennenlernen);
    return this.speichere(b, paket, { ...neu, ...(ergebnis ? { ergebnis } : {}) });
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

  private async richteEin(b: Benutzer, paket: string): Promise<KennenlernenEingerichtet> {
    const k = (await this.paket(b, paket)).kennenlernen;
    let stand = bereinigeStand((await this.gemerktes.lies(b, EINSTELLUNG))[paket], k);
    const { antworten, andere, mehr, weiter } = stand;
    const folgen = folgenAus(k, { ich: vorname(b), nachname: nachname(b), antworten, andere, mehr, weiter }, sprache());
    const aus = await this.anleger.lege(b, folgen, stand, async (ergebnis) => {
      stand = await this.speichere(b, paket, { ...stand, ergebnis });
    });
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
