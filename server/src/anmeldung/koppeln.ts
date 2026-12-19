import { randomBytes, randomInt } from 'node:crypto';
import {
  koppelArt,
  KOPPEL_LAENGE,
  KOPPEL_ZEICHEN,
  koppelcodeAus,
  zeigeKoppelcode,
  type GeraeteArt,
  type Herkunft,
  type KoppelArt,
} from '../../../shared/src/geraete';
import type { Benutzer } from '../../../shared/src/model';
import { istPrivat } from '../datenschutz/abruf';
import { Fachfehler } from '../grundlagen/fehler';
import { t } from '../sprache/sprache';
import { hashe, type Kurzzustand } from '../zwischenspeicher/kurzzustand';

/**
 * Koppeln per Code (#1921): Ein Gerät (zuerst die Thunderbird-Erweiterung) kennt nur die Adresse von Ablago. Es fragt
 * einen kurzen Code an (`K7PX-3MNA`) und zeigt ihn. Die angemeldete Person gibt ihn in Ablago ein und erlaubt
 * („Thunderbird möchte Post einliefern“). Danach holt das Gerät mit seinem Abholgeheimnis seinen Schlüssel ab – den
 * sieht niemand, und abgetippt wird nur der Code.
 *
 * - Der Code gilt {@link GUELTIG_MS}, die Bestätigung nimmt ihn genau einmal (`nimm`).
 * - Den Schlüssel gibt es erst beim Abholen, genau einmal; bis dahin liegt kein Geheimnis im Kurzzustand.
 * - Versuche begrenzt: falsche Codes je Person, Anfragen je IP-Bereich und offene Kopplungen insgesamt.
 * - Die Stufe kommt aus der Geräte-Tabelle (`shared/src/geraete.ts`), nie aus der Anfrage.
 */

const GUELTIG_MS = 10 * 60_000;
/** So oft fragt das Gerät höchstens nach, ob die Person schon erlaubt hat (Angabe für den Client). */
const ABHOLEN_ALLE_S = 3;
/** Falsche Codes je Person in {@link GUELTIG_MS}. */
export const FEHLVERSUCHE_MAX = 5;
/** Neue Kopplungen je IP-Bereich in {@link GUELTIG_MS}. */
const ANFRAGEN_JE_BEREICH = 10;
/** Offene Kopplungen insgesamt (Schutz gegen Fluten). */
const OFFEN_MAX = 200;

const CODE = 'koppeln-code';
const ABHOLEN = 'koppeln-abholen';
const BEREICH = 'koppeln-bereich';
const FEHLER = 'koppeln-fehlversuch';

/** Was das Koppeln vom Schlüsseldienst braucht: einen Schlüssel für ein Gerät anlegen. */
interface GeraeteSchluessel {
  fuerGeraet(ich: Pick<Benutzer, 'id'>, art: GeraeteArt, herkunft: Herkunft): Promise<{ schluessel: string; name: string; recht: string }>;
}

/** Grobe Herkunft einer Anfrage (#1922): private Adresse = Heimnetz, sonst von außen. */
export const herkunftVon = (ip: string | undefined): Herkunft => (istPrivat(ip) ? 'heimnetz' : 'aussen');

interface CodeWert {
  art: string;
  abholen: string;
  herkunft: Herkunft;
}
type AbholWert = { stand: 'wartet'; code: string } | { stand: 'erlaubt'; benutzerId: string; art: string } | { stand: 'abgelehnt' };

export type Abholung =
  { stand: 'wartet'; intervall: number } | { stand: 'abgelehnt' } | { stand: 'erlaubt'; schluessel: string; name: string; recht: string };

function neuerCode(): string {
  let c = '';
  for (let i = 0; i < KOPPEL_LAENGE; i++) c += KOPPEL_ZEICHEN[randomInt(KOPPEL_ZEICHEN.length)];
  return c;
}

export class Koppeln {
  constructor(
    private zustand: Kurzzustand,
    private schluessel: () => GeraeteSchluessel,
    private jetzt: () => number = Date.now,
  ) {}

  /** Das Gerät fragt einen Code an (ohne Anmeldung). `bereich`: IP-Bereich wie beim Überlastschutz (/24, /64). */
  async anfrage(e: unknown, ip: string | undefined, bereich = ip ?? '–') {
    const art = koppelArt((e as { art?: unknown } | null)?.art);
    if (!art) throw new Fachfehler(422, t('api.geraete.unbekannt'));
    const n = await this.zustand.zaehle(BEREICH, bereich, GUELTIG_MS);
    if (n.anzahl > ANFRAGEN_JE_BEREICH || (await this.zustand.anzahl(CODE)) >= OFFEN_MAX)
      throw new Fachfehler(429, t('api.geraete.zu-viele'));
    const bis = this.jetzt() + GUELTIG_MS;
    const abholen = randomBytes(32).toString('base64url');
    let code = neuerCode();
    for (let i = 0; i < 5 && !(await this.zustand.belege(CODE, code, GUELTIG_MS)); i++) code = neuerCode();
    const wert: CodeWert = { art: art.kennung, abholen: hashe(abholen), herkunft: herkunftVon(ip) };
    await this.zustand.setze(CODE, code, wert, bis);
    await this.zustand.setze(ABHOLEN, hashe(abholen), { stand: 'wartet', code } satisfies AbholWert, bis);
    return { code: zeigeKoppelcode(code), abholen, gueltigBis: new Date(bis).toISOString(), intervall: ABHOLEN_ALLE_S };
  }

  /** Was hinter einem Code steht – für die Frage „Thunderbird möchte Post einliefern. Erlauben?“. */
  async pruefe(ich: Pick<Benutzer, 'id'>, eingabe: unknown): Promise<{ code: string; art: KoppelArt; herkunft: Herkunft }> {
    const versuche = await this.zustand.lies(FEHLER, ich.id);
    if (versuche && versuche.anzahl >= FEHLVERSUCHE_MAX) throw new Fachfehler(429, t('api.geraete.zu-viele-versuche'));
    const code = koppelcodeAus(eingabe);
    const e = code ? await this.zustand.lies(CODE, code) : null;
    const w = e?.wert as CodeWert | undefined;
    const art = w && koppelArt(w.art);
    if (!code || !w || !art) {
      await this.zustand.zaehle(FEHLER, ich.id, GUELTIG_MS);
      throw new Fachfehler(404, t('api.geraete.code-unbekannt'));
    }
    return { code, art, herkunft: w.herkunft };
  }

  /** Die Person erlaubt oder lehnt ab. Der Code ist danach verbraucht. */
  async entscheide(ich: Pick<Benutzer, 'id'>, eingabe: unknown, erlauben: boolean) {
    const p = await this.pruefe(ich, eingabe);
    const e = await this.zustand.nimm(CODE, p.code);
    const w = e?.wert as CodeWert | undefined;
    if (!w) throw new Fachfehler(404, t('api.geraete.code-unbekannt'));
    const offen = await this.zustand.lies(ABHOLEN, w.abholen);
    if (!offen) throw new Fachfehler(404, t('api.geraete.code-unbekannt'));
    const wert: AbholWert = erlauben ? { stand: 'erlaubt', benutzerId: ich.id, art: w.art } : { stand: 'abgelehnt' };
    await this.zustand.setze(ABHOLEN, w.abholen, wert, offen.bis);
    return { art: p.art, herkunft: p.herkunft };
  }

  /** Das Gerät holt ab: wartet noch, abgelehnt oder – genau einmal – der Schlüssel. 410, wenn abgelaufen. */
  async abholen(e: unknown, ip: string | undefined): Promise<Abholung> {
    const geheim = (e as { abholen?: unknown } | null)?.abholen;
    if (typeof geheim !== 'string' || geheim.length < 20 || geheim.length > 100) throw new Fachfehler(422, t('api.geraete.abholen-fehlt'));
    const h = hashe(geheim);
    const offen = await this.zustand.lies(ABHOLEN, h);
    const w = offen?.wert as AbholWert | undefined;
    if (!w) throw new Fachfehler(410, t('api.geraete.abgelaufen'));
    if (w.stand === 'wartet') return { stand: 'wartet', intervall: ABHOLEN_ALLE_S };
    // Von zwei gleichzeitigen Abholungen gewinnt genau eine.
    const genommen = (await this.zustand.nimm(ABHOLEN, h))?.wert as AbholWert | undefined;
    if (!genommen || genommen.stand === 'wartet') throw new Fachfehler(410, t('api.geraete.abgelaufen'));
    if (genommen.stand === 'abgelehnt') return { stand: 'abgelehnt' };
    const art = koppelArt(genommen.art);
    if (!art) throw new Fachfehler(410, t('api.geraete.abgelaufen'));
    const s = await this.schluessel().fuerGeraet({ id: genommen.benutzerId }, art, herkunftVon(ip));
    return { stand: 'erlaubt', schluessel: s.schluessel, name: s.name, recht: s.recht };
  }
}
