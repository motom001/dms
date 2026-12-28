/**
 * Fehlendes Paket anbieten (#1920): Passt ein Brief sicher zu einem Mappentyp aus einem Paket, das nicht installiert ist,
 * sagt „Wohin gehört das?“ es allen, die die Post sehen – so weiß jeder, warum der Brief in „Neue Post“ liegt.
 * Installieren dürfen nur, wer die Pakete verwaltet; alle anderen bitten sie darum (`system/fehlermeldungen.ts`, #2494).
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
import { paketAusText, type MeldePaket, type PaketVerweis, type PaketWorte } from '../../../shared/src/anliegen';
import { liesDarf, DARF_EINSTELLUNG } from '../../../shared/src/darf';
import { typAusText } from '../../../shared/src/erkennung';
import { erkennbarImText, erkennbarSicherheit, SICHER_AB, type FehlendesPaket } from '../../../shared/src/klassifizierung';
import type { Katalog, KatalogHelfer } from '../../../shared/src/pakete';
import { gebietsschema } from '../../../shared/src/sprache';
import { katalogTypen, type GemerktesPaket, type KatalogTyp } from '../../../shared/src/postdiagnose';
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
/** Gewicht des Namens als Überschrift (wie die Kern-Erkennung und die Diagnose). */
const KOPF = 0.6;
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

/** So viel eines Texts vergleicht Ablago mit dem Katalog. */
const WORTE_MAX = 5000;

const alsMeldePaket = ({ id, name, beschreibung, da }: MeldePaket): MeldePaket => ({
  id,
  name,
  ...(beschreibung ? { beschreibung } : {}),
  ...(da ? { da } : {}),
});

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
    // Zum Melden (#2494): alle Pakete mit ihrer Beschreibung; frühere Kennungen, damit ein alter Verweis gilt.
    // Fürs Kennenlernen (#2656): ob Code dabei ist, was er darf und was das Paket braucht.
    const pakete = k.pakete.map((p): GemerktesPaket => {
      const { code, darf, ergaenzt, abhaengigkeiten = {} } = p.versionen[0] ?? {};
      const braucht = Object.keys(abhaengigkeiten);
      return {
        ...alsMeldePaket(p),
        ...(p.ersetzt?.length ? { ersetzt: p.ersetzt } : {}),
        code: !!code,
        ...(p.symbol ? { symbol: p.symbol } : {}),
        ...(p.kuerzel ? { kuerzel: p.kuerzel } : {}),
        ...(darf ? { darf } : {}),
        ...(braucht.length ? { braucht } : {}),
        ...(ergaenzt && p.laender?.length && !code ? { laenderteil: { zu: ergaenzt.paket, laender: p.laender } } : {}),
      };
    });
    const zeit = new Date().toISOString();
    await this.einst()?.schreibe(KATALOG_TYPEN_EINSTELLUNG, { zeit, typen, ergaenzungen, codeLeser, helfer, pakete });
  }

  /** Was der zuletzt abgerufene offizielle Katalog über Ergänzungen und Code-Leser sagt (#2389), ohne Abruf. */
  async katalogWissen(): Promise<{ ergaenzungen: Array<{ id: string; paket: string }>; codeLeser: string[]; helfer: KatalogHelfer[] }> {
    const v = (await this.einst()?.lies(KATALOG_TYPEN_EINSTELLUNG)) as Partial<Awaited<ReturnType<FehlendePakete['katalogWissen']>>> | null;
    return { ergaenzungen: v?.ergaenzungen ?? [], codeLeser: v?.codeLeser ?? [], helfer: v?.helfer ?? [] };
  }

  /** Pakete und Mappentypen des zuletzt abgerufenen offiziellen Katalogs (#2656), ohne Abruf. */
  async katalogPakete(): Promise<{ pakete: GemerktesPaket[]; typen: KatalogTyp[] }> {
    const v = (await this.einst()?.lies(KATALOG_TYPEN_EINSTELLUNG)) as { pakete?: GemerktesPaket[] } | null;
    return { pakete: v?.pakete ?? [], typen: liesTypen(v) };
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

  /** Alle Pakete des zuletzt abgerufenen offiziellen Katalogs mit den Texten, an denen man sie erkennt (#2494). */
  private async worte(): Promise<Array<PaketWorte & { ersetzt?: string[] }>> {
    const v = (await this.einst()?.lies(KATALOG_TYPEN_EINSTELLUNG)) as { pakete?: Array<MeldePaket & { ersetzt?: string[] }> } | null;
    const typen = liesTypen(v);
    // Vor dem ersten Abruf nach dem Update sind nur die Mappentypen gemerkt: dann die Namen ihrer Pakete.
    const pakete = v?.pakete ?? [...new Map(typen.map((x) => [x.paket, { id: x.paket, name: x.paketName ?? x.paket }])).values()];
    const da = await this.installiertSeit();
    return pakete.map((p) => ({
      ...p,
      ...(da.has(p.id) ? { da: true } : {}),
      typen: typen.filter((x) => x.paket === p.id).map((x) => ({ name: x.name, erkennbarAn: x.erkennbarAn })),
    }));
  }

  /** Pakete zum Auswählen beim Melden (#2494), nach Namen; ohne Abruf des Katalogs. */
  async meldePakete(): Promise<MeldePaket[]> {
    return (await this.worte()).map(alsMeldePaket).sort((a, b) => a.name.localeCompare(b.name, gebietsschema()));
  }

  async meldePaket(id: string): Promise<MeldePaket | undefined> {
    const p = (await this.worte()).find((x) => x.id === id || x.ersetzt?.includes(id));
    return p && alsMeldePaket(p);
  }

  /** Welches Paket meint dieser Text (#2494)? `null`, wenn keines eindeutig passt. */
  async ausWorten(text: string): Promise<MeldePaket | null> {
    const p = paketAusText(text.slice(0, WORTE_MAX), await this.worte());
    return p && alsMeldePaket(p);
  }

  /** Installierte Pakete: Kennung → seit wann. */
  async installiertSeit(): Promise<Map<string, string>> {
    return new Map((await this.repo().listePakete()).map((p) => [p.id, p.installiert]));
  }

  /**
   * Verweis für die Bitte vom Brief (#1920). Nur ein Paket, das Ablago aus dem Katalog kennt und das nicht installiert
   * ist; Namen kommen aus dem Katalog, nie aus der Anfrage.
   */
  async verweisZumBrief(paket: unknown, typ: unknown): Promise<PaketVerweis> {
    const k = liesTypen(await this.einst()?.lies(KATALOG_TYPEN_EINSTELLUNG)).find((x) => x.paket === paket && x.schluessel === typ);
    if (!k || (await this.installiertSeit()).has(k.paket)) throw new Fachfehler(422, t('meldungen.erkennung.paket-unbekannt'));
    return { id: k.paket, name: k.paketName ?? k.paket, typName: k.name };
  }

  /** Verweis auf eine Ergänzung, die Ablago an ihrer Stelle anbietet (#2403); `angebote` ist, was gerade angeboten wird. */
  verweisZumAngebot(paket: unknown, angebote: ReadonlyArray<{ paket: string; name: string }>): PaketVerweis {
    const a = angebote.find((x) => x.paket === paket);
    if (!a) throw new Fachfehler(422, t('meldungen.erkennung.paket-unbekannt'));
    return { id: a.paket, name: a.name };
  }
}
