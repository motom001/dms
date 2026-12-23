/**
 * Fehlendes Paket anbieten (#1920): Passt ein Brief sicher zu einem Mappentyp aus einem Paket, das nicht installiert ist,
 * sagt „Wohin gehört das?“ es allen, die die Post sehen – so weiß jeder, warum der Brief in „Neue Post“ liegt.
 * Installieren dürfen nur, wer die Pakete verwaltet; alle anderen bitten sie darum (Hinweis in der Werkbank).
 *
 * - **Nichts geht hinaus:** Ablago ruft dafür den Katalog nicht ab. Es merkt sich die Mappentypen (Name, „Woran man ihn
 *   erkennt“) des offiziellen Katalogs, wann immer er ohnehin abgerufen wird (Pakete, Einrichtung), und gleicht nur damit ab.
 * - **Von selbst holen (#2389):** Bei „Alles erledigen, ich prüfe danach“ installiert die Paketverwaltung es danach selbst
 *   (`pakete/verwaltung/bedarfspakete.ts`); erst dafür geht eine Anfrage an den Katalog.
 * - **Nur sicher:** Überschrift (Name oder eine der Dokumentarten) **und** „Woran man ihn erkennt“ zusammen müssen „sicher“ ergeben (ab 75 %, wie bei den
 *   installierten Typen), und der Treffer muss sicherer sein als jeder installierte Typ – sonst nervt der Hinweis.
 * - **Abschaltbar:** Werkbank → Texterkennung („Ablago schlägt keine weiteren Pakete vor“); bei „Was Ablago darf: nichts
 *   von sich aus“ ganz aus.
 */
import { liesDarf, DARF_EINSTELLUNG } from '../../../shared/src/darf';
import { typAusText } from '../../../shared/src/erkennung';
import { erkennbarImText, erkennbarSicherheit, SICHER_AB, type FehlendesPaket } from '../../../shared/src/klassifizierung';
import type { Katalog, KatalogHelfer } from '../../../shared/src/pakete';
import { katalogTypen, type KatalogTyp } from '../../../shared/src/postdiagnose';
import type { Einstellungen } from '../einstellungen/einstellungen';
import { Fachfehler } from '../grundlagen/fehler';
import { protokoll } from '../protokoll/protokoll';
import type { Repo } from '../repo';
import { t } from '../sprache/sprache';
import { PAKETVORSCHLAG_EINSTELLUNG } from './erkennung-basis';
import { nenntSichPruefer } from './klassifizierung-wege';

const log = protokoll.modul('ablage');

/** Gemerkte Mappentypen des offiziellen Katalogs (aller Pakete, installiert oder nicht). */
const KATALOG_TYPEN_EINSTELLUNG = 'katalog_mappentypen';
/** Bitten um ein Paket (Familienmitglieder an die Verwaltenden). */
const PAKETBITTEN_EINSTELLUNG = 'paket_bitten';
/** Gewicht des Namens als Überschrift (wie die Kern-Erkennung und die Diagnose). */
const KOPF = 0.6;
/** Höchstens so viele offene Bitten. */
const BITTEN_MAX = 50;

/** Eine Bitte um ein Paket. Nur Kennungen und Namen aus dem Katalog. */
export interface PaketBitte {
  paket: string;
  paketName: string;
  /** Mappentyp, nach dem der Brief aussieht; fehlt bei einer Ergänzung, die an ihrer Stelle angeboten wurde (#2403). */
  typName?: string;
  post?: string;
  von: { id: string; name: string };
  am: string;
}

/**
 * Bester sicherer Treffer im Katalog: Überschrift und „Woran man ihn erkennt“ verbunden (1 − (1 − a)(1 − b)), ab
 * „sicher“ und über `ueber` (der beste installierte Typ). Sonst null.
 */
export function katalogSicher(text: string, typen: readonly KatalogTyp[], ueber = 0): FehlendesPaket | null {
  if (!typen.length || !text.trim()) return null;
  const id = (k: KatalogTyp) => `${k.paket}\u0000${k.schluessel}`;
  const kopf = typAusText(
    text,
    typen.map((k) => ({ id: id(k), name: k.name })),
  );
  const nennt = nenntSichPruefer(text);
  const klein = text.toLocaleLowerCase('de-DE');
  let beste: FehlendesPaket | null = null;
  for (const k of typen) {
    const er = k.erkennbarAn ? erkennbarImText(k.erkennbarAn, klein, nennt) : null;
    // Überschrift: der Name des Typs oder eine der Dokumentarten vom Anfang von „Woran man ihn erkennt“ (#1793, #2012).
    const a = (kopf?.typId === id(k) && !kopf.schwach) || er?.dokumentart ? KOPF : 0;
    const b = er ? erkennbarSicherheit(er.gefunden, er.von, er.dokumentart) : 0;
    const s = Math.round((1 - (1 - a) * (1 - b)) * 100) / 100;
    if (s >= SICHER_AB && s > ueber && s > (beste?.sicherheit ?? 0))
      beste = { paket: k.paket, paketName: k.paketName ?? k.paket, typ: k.schluessel, name: k.name, sicherheit: s };
  }
  return beste;
}

const liesTypen = (v: unknown): KatalogTyp[] =>
  Array.isArray((v as { typen?: unknown } | null)?.typen) ? ((v as { typen: KatalogTyp[] }).typen ?? []) : [];

export class FehlendePakete {
  constructor(
    private repo: () => Repo,
    private einst: () => Einstellungen | undefined,
  ) {}

  /** Nach jedem Abruf des offiziellen Katalogs: seine Mappentypen merken (alle Pakete; installierte zählen später nicht). */
  async merkeKatalog(k: Pick<Katalog, 'pakete'>): Promise<void> {
    const typen = katalogTypen(k, new Set());
    // Für „Alles erledigen“ (#2389): welche Pakete andere ergänzen und welche Codes auf Dokumenten lesen.
    const ergaenzungen = k.pakete.flatMap((p) => (p.versionen[0]?.ergaenzt ? [{ id: p.id, paket: p.versionen[0].ergaenzt.paket }] : []));
    const codeLeser = k.pakete.filter((p) => p.versionen[0]?.darf?.schnittstellen.includes('dms:codes')).map((p) => p.id);
    // Für das Angebot an der passenden Stelle (#2403): Pakete, die laut Katalog irgendwo helfen, und Code-Leser.
    const helfer = k.pakete.flatMap((p): KatalogHelfer[] => {
      const { bedarf, darf, code } = p.versionen[0] ?? {};
      return bedarf || codeLeser.includes(p.id) ? [{ id: p.id, name: p.name, code: !!code, darf, bedarf }] : [];
    });
    const zeit = new Date().toISOString();
    await this.einst()?.schreibe(KATALOG_TYPEN_EINSTELLUNG, { zeit, typen, ergaenzungen, codeLeser, helfer });
  }

  /** Was der zuletzt abgerufene offizielle Katalog über Ergänzungen und Code-Leser sagt (#2389), ohne Abruf. */
  async katalogWissen(): Promise<{ ergaenzungen: Array<{ id: string; paket: string }>; codeLeser: string[]; helfer: KatalogHelfer[] }> {
    const v = (await this.einst()?.lies(KATALOG_TYPEN_EINSTELLUNG)) as Partial<Awaited<ReturnType<FehlendePakete['katalogWissen']>>> | null;
    return { ergaenzungen: v?.ergaenzungen ?? [], codeLeser: v?.codeLeser ?? [], helfer: v?.helfer ?? [] };
  }

  /** Ist der Hinweis an? Nicht, wenn abgeschaltet oder bei „Nichts von sich aus“. */
  async an(): Promise<boolean> {
    const e = this.einst();
    if (!e) return false;
    if ((await e.lies(PAKETVORSCHLAG_EINSTELLUNG)) === false) return false;
    return (liesDarf(await e.lies(DARF_EINSTELLUNG))?.selbst ?? 'vorschlag') !== 'nichts';
  }

  /** Sicherer Treffer in einem nicht installierten Paket, sicherer als `ueber`; sonst null. Fehler kosten nur den Hinweis. */
  async fuer(text: string, ueber: number): Promise<FehlendesPaket | null> {
    try {
      if (!(await this.an())) return null;
      const alle = liesTypen(await this.einst()?.lies(KATALOG_TYPEN_EINSTELLUNG));
      if (!alle.length) return null;
      const installiert = new Set((await this.repo().listePakete()).map((p) => p.id));
      return katalogSicher(
        text,
        alle.filter((x) => !installiert.has(x.paket)),
        ueber,
      );
    } catch (x) {
      log.info('Fehlendes Paket nicht geprüft', { grund: (x as Error).message.slice(0, 200) });
      return null;
    }
  }

  /** Bitten, die noch offen sind (Paket noch nicht installiert). */
  async bitten(): Promise<PaketBitte[]> {
    const liste = ((await this.einst()?.lies(PAKETBITTEN_EINSTELLUNG)) as PaketBitte[] | null) ?? [];
    if (!liste.length) return [];
    const installiert = new Set((await this.repo().listePakete()).map((p) => p.id));
    return liste.filter((b) => !installiert.has(b.paket));
  }

  /**
   * Um ein Paket bitten (je Paket und Person einmal; die neueste Bitte zählt). Nur ein Paket, das Ablago aus dem Katalog
   * kennt und das nicht installiert ist; Namen kommen aus dem Katalog, nie aus der Anfrage.
   */
  async bitteUm(paket: unknown, typ: unknown, post: string, von: { id: string; name: string }): Promise<PaketBitte> {
    const k = liesTypen(await this.einst()?.lies(KATALOG_TYPEN_EINSTELLUNG)).find((x) => x.paket === paket && x.schluessel === typ);
    const installiert = new Set((await this.repo().listePakete()).map((p) => p.id));
    if (!k || installiert.has(k.paket)) throw new Fachfehler(422, t('meldungen.erkennung.paket-unbekannt'));
    const b = { paket: k.paket, paketName: k.paketName ?? k.paket, typName: k.name, post, von };
    await this.bitte(b);
    return (await this.bitten()).find((x) => x.paket === b.paket && x.von.id === von.id)!;
  }

  /** Um eine Ergänzung bitten, die Ablago an ihrer Stelle anbietet (#2403); `angebote` ist, was gerade angeboten wird. */
  async bitteUmErgaenzung(
    paket: unknown,
    angebote: ReadonlyArray<{ paket: string; name: string }>,
    von: PaketBitte['von'],
  ): Promise<PaketBitte> {
    const a = angebote.find((x) => x.paket === paket);
    if (!a) throw new Fachfehler(422, t('meldungen.erkennung.paket-unbekannt'));
    return (await this.bitte({ paket: a.paket, paketName: a.name, von }))[0];
  }

  private async bitte(b: Omit<PaketBitte, 'am'>): Promise<PaketBitte[]> {
    const alt = await this.bitten();
    const neu = [{ ...b, am: new Date().toISOString() }, ...alt.filter((x) => !(x.paket === b.paket && x.von.id === b.von.id))].slice(
      0,
      BITTEN_MAX,
    );
    await this.einst()?.schreibe(PAKETBITTEN_EINSTELLUNG, neu);
    log.info('Um ein Paket gebeten', { paket: b.paket, von: b.von.id });
    return neu;
  }
}
