import { randomBytes, randomInt } from 'node:crypto';
import {
  GERAETENAME_MAX,
  koppelArt,
  KOPPEL_LAENGE,
  KOPPEL_ZEICHEN,
  koppelcodeAus,
  zeigeKoppelcode,
  type GeraeteArt,
  type KoppelArt,
} from '../../../shared/src/geraete';
import type { Benutzer } from '../../../shared/src/model';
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
 *
 * Mit Einladung (#2467): Die angemeldete Person lässt sich einen QR-Code zeigen; darin steckt ein Geheimnis, das einmal und
 * {@link GUELTIG_MS} gilt. Das Gerät, das ihn scannt, meldet sich damit, und die Seite fragt „Ist das dein iPhone?“ –
 * niemand tippt etwas ab. Der Scan allein erlaubt nichts. War ein fremdes Gerät schneller, zeigt es eine andere Zahl als
 * das eigene, das nur eine Absage bekommt.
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
/** QR-Codes je Person in {@link GUELTIG_MS}. */
const EINLADUNGEN_MAX = 30;

const CODE = 'koppeln-code';
const ABHOLEN = 'koppeln-abholen';
const BEREICH = 'koppeln-bereich';
const FEHLER = 'koppeln-fehlversuch';
const EINLADUNG = 'koppeln-einladung';
/** Das Gerät, das eine Einladung eingelöst hat: eigener Eintrag, weil nur `belege` genau eines gewinnen lässt. */
const EINGELADEN = 'koppeln-eingeladen';
const EINLADUNGEN = 'koppeln-einladungen';
/** Ein weiteres Gerät wollte dieselbe Einladung einlösen und bekam eine Absage. */
const MEHRERE = 'koppeln-mehrere';

/** Was das Koppeln vom Schlüsseldienst braucht: einen Schlüssel für ein Gerät anlegen. */
interface GeraeteSchluessel {
  fuerGeraet(ich: Pick<Benutzer, 'id'>, art: GeraeteArt, name?: string): Promise<{ schluessel: string; name: string; recht: string }>;
}

interface CodeWert {
  art: string;
  abholen: string;
}
type AbholWert =
  { stand: 'wartet'; code: string } | { stand: 'erlaubt'; benutzerId: string; art: string; name?: string } | { stand: 'abgelehnt' };
interface EinladungWert {
  benutzerId: string;
  art: string;
}
interface EingeladenWert {
  geraet: string;
  vergleich: string;
  abholen: string;
}
/** Was die Seite mit dem QR-Code erfährt: noch niemand da, ein Gerät ist da, oder der QR-Code gilt nicht mehr. */
export type EinladungStand =
  { stand: 'offen' } | { stand: 'da'; geraet: string; vergleich: string; mehrere: boolean } | { stand: 'abgelaufen' };

export type Abholung =
  { stand: 'wartet'; intervall: number } | { stand: 'abgelehnt' } | { stand: 'erlaubt'; schluessel: string; name: string; recht: string };

/** Modelle, wie Apple sie nennt: „iPhone“, „iPhone 17 Pro“, „iPhone SE“, „iPad“. */
const MODELL = /^(iPhone|iPad)( (SE|Air|XR|XS|XS Max|\d{1,2}[a-z]?( (Pro|Pro Max|Plus|mini))?))?$/;

/** Das Gerät ist noch fremd, und sein Name steht in der Frage an die Person. Darum nur ein Modell, nie freier Text. */
const modell = (e: unknown, sonst: string) => (typeof e === 'string' && MODELL.test(e) ? e : sonst);

/** Name, den die Person dem Gerät gibt: eine Zeile ohne Steuerzeichen; leer = `sonst`. */
function geraetename(e: unknown, sonst: string): string {
  if (typeof e !== 'string') return sonst;
  const n = e.replace(/[\p{C}\p{Z}]+/gu, ' ').trim();
  return [...n].slice(0, GERAETENAME_MAX).join('').trim() || sonst;
}

const geheimnis = (e: unknown) => (typeof e === 'string' && e.length >= 20 && e.length <= 100 ? e : null);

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
  async anfrage(e: unknown, bereich: string) {
    const art = koppelArt((e as { art?: unknown } | null)?.art);
    if (!art) throw new Fachfehler(422, t('api.geraete.unbekannt'));
    const n = await this.zustand.zaehle(BEREICH, bereich, GUELTIG_MS);
    if (n.anzahl > ANFRAGEN_JE_BEREICH) throw new Fachfehler(429, t('api.geraete.zu-viele'));
    const abholen = randomBytes(32).toString('base64url');
    const { einladung, name } = e as { einladung?: unknown; name?: unknown };
    if (einladung !== undefined) return this.loeseEin(art, einladung, modell(name, art.name), abholen);
    if ((await this.zustand.anzahl(CODE)) >= OFFEN_MAX) throw new Fachfehler(429, t('api.geraete.zu-viele'));
    const bis = this.jetzt() + GUELTIG_MS;
    let code = neuerCode();
    for (let i = 0; i < 5 && !(await this.zustand.belege(CODE, code, GUELTIG_MS)); i++) code = neuerCode();
    const wert: CodeWert = { art: art.kennung, abholen: hashe(abholen) };
    await this.zustand.setze(CODE, code, wert, bis);
    await this.zustand.setze(ABHOLEN, hashe(abholen), { stand: 'wartet', code } satisfies AbholWert, bis);
    return { code: zeigeKoppelcode(code), abholen, gueltigBis: new Date(bis).toISOString(), intervall: ABHOLEN_ALLE_S };
  }

  /** Das Gerät hat den QR-Code gescannt. Genau eines gewinnt; die Zahl steht danach auf beiden Seiten. */
  private async loeseEin(art: KoppelArt, einladung: unknown, geraet: string, abholen: string) {
    const h = hashe(geheimnis(einladung) ?? '');
    const e = await this.zustand.lies(EINLADUNG, h);
    if (!e?.bis || (e.wert as EinladungWert).art !== art.kennung) throw new Fachfehler(410, t('api.geraete.einladung-abgelaufen'));
    const vergleich = String(randomInt(10, 100));
    // Erst der Abholplatz, dann das Belegen: Wer die Einladung bekommt, kann sofort erlaubt werden.
    await this.zustand.setze(ABHOLEN, hashe(abholen), { stand: 'wartet', code: '' } satisfies AbholWert, e.bis);
    const wert: EingeladenWert = { geraet, vergleich, abholen: hashe(abholen) };
    if (!(await this.zustand.belege(EINGELADEN, h, e.bis - this.jetzt(), wert))) {
      await this.zustand.loesche(ABHOLEN, hashe(abholen));
      await this.zustand.setze(MEHRERE, h, true, e.bis);
      throw new Fachfehler(409, t('api.geraete.einladung-benutzt'));
    }
    return { code: vergleich, vergleich, abholen, gueltigBis: new Date(e.bis).toISOString(), intervall: ABHOLEN_ALLE_S };
  }

  /** Die Person lässt sich einen QR-Code zeigen. Ob ihre Anmeldung frisch genug ist, prüft die Route. */
  async ladeEin(ich: Pick<Benutzer, 'id'>, art: KoppelArt) {
    if ((await this.zustand.zaehle(EINLADUNGEN, ich.id, GUELTIG_MS)).anzahl > EINLADUNGEN_MAX)
      throw new Fachfehler(429, t('api.geraete.zu-viele'));
    const bis = this.jetzt() + GUELTIG_MS;
    const einladung = randomBytes(24).toString('base64url');
    await this.zustand.setze(EINLADUNG, hashe(einladung), { benutzerId: ich.id, art: art.kennung } satisfies EinladungWert, bis);
    return { einladung, gueltigBis: new Date(bis).toISOString() };
  }

  /** Eigene Einladung samt Gerät; null, wenn sie abgelaufen, entschieden oder die einer anderen Person ist. */
  private async eigene(ich: Pick<Benutzer, 'id'>, einladung: unknown) {
    const h = hashe(geheimnis(einladung) ?? '');
    const e = await this.zustand.lies(EINLADUNG, h);
    const w = e?.wert as EinladungWert | undefined;
    const art = koppelArt(w?.art);
    if (!w || !art || w.benutzerId !== ich.id) return null;
    return { h, art, da: (await this.zustand.lies(EINGELADEN, h))?.wert as EingeladenWert | undefined };
  }

  /** Hat schon ein Gerät den QR-Code gescannt? */
  async standDerEinladung(ich: Pick<Benutzer, 'id'>, einladung: unknown): Promise<EinladungStand> {
    const e = await this.eigene(ich, einladung);
    if (!e) return { stand: 'abgelaufen' };
    if (!e.da) return { stand: 'offen' };
    return { stand: 'da', geraet: e.da.geraet, vergleich: e.da.vergleich, mehrere: !!(await this.zustand.lies(MEHRERE, e.h)) };
  }

  /** „Ist das dein iPhone?“ – ja, mit dem Namen der Person, oder nein. Die Einladung ist danach verbraucht. */
  async entscheideEinladung(ich: Pick<Benutzer, 'id'>, einladung: unknown, erlauben: boolean, name?: unknown) {
    const e = await this.eigene(ich, einladung);
    const offen = e?.da && (await this.zustand.lies(ABHOLEN, e.da.abholen));
    if (!e?.da || !offen || !(await this.zustand.nimm(EINLADUNG, e.h))) throw new Fachfehler(410, t('api.geraete.einladung-abgelaufen'));
    const nameDazu = geraetename(name, e.da.geraet);
    const wert: AbholWert = erlauben
      ? { stand: 'erlaubt', benutzerId: ich.id, art: e.art.kennung, name: nameDazu }
      : { stand: 'abgelehnt' };
    await this.zustand.setze(ABHOLEN, e.da.abholen, wert, offen.bis);
    return { art: e.art, name: nameDazu };
  }

  /** Was hinter einem Code steht – für die Frage „Thunderbird möchte Post einliefern. Erlauben?“. */
  async pruefe(ich: Pick<Benutzer, 'id'>, eingabe: unknown): Promise<{ code: string; art: KoppelArt }> {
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
    return { code, art };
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
    return { art: p.art };
  }

  /** Das Gerät holt ab: wartet noch, abgelehnt oder – genau einmal – der Schlüssel. 410, wenn abgelaufen. */
  async abholen(e: unknown): Promise<Abholung> {
    const geheim = geheimnis((e as { abholen?: unknown } | null)?.abholen);
    if (!geheim) throw new Fachfehler(422, t('api.geraete.abholen-fehlt'));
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
    const s = await this.schluessel().fuerGeraet({ id: genommen.benutzerId }, art, genommen.name);
    return { stand: 'erlaubt', schluessel: s.schluessel, name: s.name, recht: s.recht };
  }
}
