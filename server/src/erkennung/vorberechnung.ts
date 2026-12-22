/**
 * Erkennung vorberechnen (#1567, „Erkennen und vorlegen“): Sobald der Volltext aller Dokumente einer Post da ist, rechnet
 * Ablago im Hintergrund „Wohin gehört das?“ und – für die drei wahrscheinlichsten Mappentypen – „Aus Dokument ausfüllen“
 * und den Abgleich. Das Ergebnis liegt an der Post (`erkennungen.ergebnis.vorberechnet`). Öffnet jemand die Post, liest die
 * Oberfläche es nur noch; die Wartezeit hängt damit nicht mehr an einem Paket oder der Größe eines KI-Modells.
 *
 * Gültig ist ein Ergebnis nur für dieselben Dokumente und solange sich nichts geändert hat, was die Rechnung bestimmt:
 * Mappentypen, installierte Pakete, Gelerntes und die Einstellungen der Erkennung (`schluessel`). Neue Stammdaten (z. B. eine
 * eben angelegte Organisation) zählen bewusst nicht – sonst wäre beim Abarbeiten eines Stapels jede Post veraltet.
 * Dafür gibt es „Erkennung neu starten“ (POST /api/mappen/:id/erkennung), das auch hier neu rechnet.
 *
 * Gerechnet wird ohne Person (volle Sicht). Deshalb bekommt das Ergebnis nur, wer ohnehin alles sieht: Verwaltung ohne
 * Lesefilter, kein Paket, kein Systemkonto. Alle anderen rechnen beim Öffnen wie bisher – kein Vorschlag nennt so eine
 * Mappe, die die Person nicht lesen darf.
 *
 * Bei „Was Ablago darf“ → „Nichts von sich aus“ rechnet Ablago nichts im Hintergrund.
 *
 * KI-Dienst als zweite Stufe (#1933): Ein Dienst im Netz kostet je Aufruf. Standard („KI fragen: nur bei unsicheren
 * Briefen“) rechnet Ablago erst ohne ihn; nur wenn der beste lokale Mappentyp unter der KI-Schwelle liegt (Vorgabe: unter
 * „sicher“), fragt es ihn für „Wohin gehört das?“ und „Aus Dokument ausfüllen“. Ausgefüllt per KI wird nur der beste Typ;
 * die übrigen rechnet die eingebaute Erkennung, und wählt jemand beim Öffnen einen davon, rechnet Ablago ihn dann live.
 */
import { createHash } from 'node:crypto';
import { liesDarf, DARF_EINSTELLUNG } from '../../../shared/src/darf';
import { GELERNTES_EINSTELLUNG } from '../../../shared/src/gelerntes';
import {
  KI_SCHWELLE_EINSTELLUNG,
  KI_WANN_EINSTELLUNG,
  type Klassifizierung as Ergebnis,
  type KiWann,
} from '../../../shared/src/klassifizierung';
import { t } from '../sprache/sprache';
import type { MappenBezug } from '../../../shared/src/model';
import { ohneErkennung } from '../../../shared/src/anlagen';
import type { Einstellungen } from '../einstellungen/einstellungen';
import type { Zugriff } from '../kern';
import { leise, protokoll } from '../protokoll/protokoll';
import type { Repo } from '../repo';
import { gemerkterAbsender } from '../../../shared/src/erkennung';
import type { TypVorschlaege } from './erkennung-hilfen';
import type { KlassOptionen } from './klassifizierung';

const log = protokoll.modul('ablage');

/** Für so viele der wahrscheinlichsten Typen werden Felder und Abgleich mitgerechnet. */
const VORBERECHNET_TYPEN = 3;
/** Einstellungen, die das Ergebnis bestimmen (Schwelle, Weg für „Aus Dokument ausfüllen“). */
const EINSTELLUNGEN = ['erkennung_engine', 'erkennung_schwelle', GELERNTES_EINSTELLUNG, KI_WANN_EINSTELLUNG, KI_SCHWELLE_EINSTELLUNG];

type Klass = Ergebnis & { bezuege: Record<string, MappenBezug> };

/** Was an der Post liegt. */
export interface Vorberechnet {
  schluessel: string;
  dokumente: string[];
  zeit: string;
  ms: number;
  klass: Klass;
  /**
   * Je Typ Felder und Abgleich. `live` (#1933): Für diesen Typ hätte „Aus Dokument ausfüllen“ einen KI-Dienst gefragt,
   * im Hintergrund rechnete aber nur die eingebaute Erkennung (nicht der beste Typ) – beim Öffnen rechnet Ablago ihn neu.
   */
  je: Record<string, { vorschlaege: TypVorschlaege | null; abgleich: unknown; live?: true }>;
  /**
   * KI-Dienst (#1933): `gefragt` – unsicherer Brief oder „bei jedem Brief“; `gespart` – lokal schon sicher genug;
   * fehlt – kein KI-Dienst gewählt.
   */
  ki?: 'gefragt' | 'gespart';
}

/** Was die Vorberechnung von der Erkennung braucht. */
export interface Rechner {
  klassifiziere(eingabe: unknown, z?: Zugriff, opt?: KlassOptionen): Promise<Klass>;
  fuerTyp(typId: string, eingabe: unknown, z?: Zugriff, opt?: { ohneNetz?: boolean }): Promise<TypVorschlaege>;
  abgleichDokumente(eingabe: unknown, z?: Zugriff): Promise<unknown>;
  /** Fragt „Wohin gehört das?“ einen KI-Dienst (#1933)? */
  kiKlassifiziert(): Promise<boolean>;
  /** Name des KI-Diensts, den „Aus Dokument ausfüllen“ für diesen Typ fragen würde, sonst null. */
  kiFuerTyp(typId: string): Promise<string | null>;
  kiWann(): Promise<KiWann>;
  kiSchwelle(): Promise<number>;
}

const prozent = (x: number) => Math.round(x * 100);

const gleich = (a: readonly string[], b: readonly string[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();
const ids = (x: unknown): string[] => (Array.isArray(x) ? [...new Set(x.filter((y): y is string => typeof y === 'string'))] : []);

/** Darf diese Person das ohne Person gerechnete Ergebnis bekommen? Nur, wer ohnehin alles sieht. */
export const volleSicht = (z?: Zugriff): boolean => !z || (z.admin && !z.lesen && !z.paket && !z.systemkonto);

export class Vorberechnung {
  constructor(
    private rechner: Rechner,
    private repo: () => Repo,
    private einst: () => Einstellungen | undefined,
  ) {}

  /** Danach (#1568, „Alles erledigen“): die Erkennung legt bei sicherem Mappentyp eine Mappe an. Fehler hier kosten nichts. */
  danach?: (postId: string, v: Vorberechnet) => Promise<void>;

  /** Laufende Rechnungen je Post – im Hintergrund, damit Texterkennung und Volltext nicht auf ein KI-Paket warten. */
  private laeuft = new Map<string, Promise<boolean>>();

  /** Im Hintergrund anstoßen (nach dem Volltext); läuft für diese Post schon eine, rechnet die danach noch einmal. */
  anstossen(postId: string): void {
    const vorher = this.laeuft.get(postId) ?? Promise.resolve(false);
    const p = vorher.then(() => this.rechne(postId));
    this.laeuft.set(postId, p);
    void p.finally(() => {
      if (this.laeuft.get(postId) === p) this.laeuft.delete(postId);
    });
  }

  /**
   * Codes eines Dokuments kamen erst nach der Vorberechnung (#1728): neu rechnen – ein Code kann den Mappentyp und die
   * Felder ändern. Ohne Vorberechnung an der Post nichts; die erste Rechnung sieht die Codes dann schon.
   */
  async nachCodes(postId: string): Promise<void> {
    const e = (
      await this.repo()
        .erkennungLies(postId)
        .catch(() => null)
    )?.ergebnis as { vorberechnet?: unknown } | undefined;
    if (e?.vorberechnet) this.anstossen(postId);
  }

  /** Wartet, bis alle angestoßenen Rechnungen fertig sind (Tests, Herunterfahren). */
  async fertig(): Promise<void> {
    while (this.laeuft.size) await Promise.allSettled([...this.laeuft.values()]);
  }

  /** Fingerabdruck von allem, was das Ergebnis bestimmt (außer den Mappen selbst). */
  async schluessel(): Promise<string> {
    const [typen, pakete, werte] = await Promise.all([
      this.repo().listeTypen(),
      this.repo().listePakete(),
      Promise.all(EINSTELLUNGEN.map(async (k) => (await this.einst()?.lies(k)) ?? null)),
    ]);
    const h = createHash('sha256');
    for (const t of [...typen].sort((a, b) => a.id.localeCompare(b.id))) h.update(`t:${t.id}:${t.geaendert}\n`);
    for (const p of [...pakete].sort((a, b) => a.id.localeCompare(b.id)))
      h.update(`p:${p.id}:${p.version}:${p.aktualisiert ?? ''}:${p.angehalten ? 1 : 0}\n`);
    h.update(JSON.stringify(werte));
    return h.digest('hex').slice(0, 32);
  }

  /** Rechnet Ablago von sich aus? Nicht bei „Nichts von sich aus“ (#1562, Frage 2). */
  async an(): Promise<boolean> {
    return (liesDarf(await this.einst()?.lies(DARF_EINSTELLUNG))?.selbst ?? 'vorschlag') !== 'nichts';
  }

  /** Hauptdokumente der Post mit Volltext; null, solange einem davon der Volltext fehlt. */
  private async dokumenteVon(postId: string): Promise<string[] | null> {
    const doks = (await this.repo().listeDokumente(postId)).filter((d) => !ohneErkennung(d));
    if (!doks.length) return null;
    for (const d of doks) if (!(await this.repo().volltext(d.id))?.trim()) return null;
    return doks.map((d) => d.id);
  }

  /**
   * Für eine Post rechnen und speichern (nach dem Volltext bzw. bei „Erkennung neu starten“). Leise: Ein Fehler kostet nur
   * die Vorberechnung, beim Öffnen rechnet Ablago dann wie bisher.
   */
  async rechne(postId: string, opt: { auchWennAus?: boolean } = {}): Promise<boolean> {
    try {
      if (!opt.auchWennAus && !(await this.an())) return false;
      const dokumente = await this.dokumenteVon(postId);
      if (!dokumente) return false;
      const start = Date.now();
      const schluessel = await this.schluessel();
      const { klass, ki, kiFelder } = await this.klassMitStufen(dokumente);
      const je: Vorberechnet['je'] = {};
      for (const [i, x] of klass.typen.slice(0, VORBERECHNET_TYPEN).entries()) je[x.typId] = await this.jeTyp(dokumente, x, i, kiFelder);
      const da = await this.repo().erkennungLies(postId);
      if (!da) return false;
      const ergebnis = da.ergebnis as Record<string, unknown>;
      const vorberechnet: Vorberechnet = {
        schluessel,
        dokumente,
        zeit: new Date().toISOString(),
        ms: Date.now() - start,
        klass,
        je,
        ...(ki ? { ki } : {}),
      };
      await this.repo().erkennungSchreibe(postId, { ...ergebnis, vorberechnet }, gemerkterAbsender(ergebnis));
      log.info('Erkennung vorberechnet', { post: postId, typen: Object.keys(je).length, ki: ki ?? '', ms: vorberechnet.ms });
      await this.danach?.(postId, vorberechnet).catch((x: Error) =>
        log.warn('Nach der Vorberechnung nichts erledigt', { post: postId, fehler: x.message.slice(0, 300) }),
      );
      return true;
    } catch (x) {
      log.warn('Erkennung nicht vorberechnet', { post: postId, fehler: (x as Error).message.slice(0, 300) });
      return false;
    }
  }

  /**
   * Felder und Abgleich für einen der wahrscheinlichsten Typen (Platz `i`). KI für „Aus Dokument ausfüllen“ nur beim
   * besten Typ und nur, wenn die KI gefragt werden soll (#1933).
   */
  private async jeTyp(dokumente: string[], x: Klass['typen'][number], i: number, kiFelder: boolean): Promise<Vorberechnet['je'][string]> {
    const mitKi = i === 0 && kiFelder;
    const kiName = mitKi ? null : await this.kiName(x.typId);
    const [v, a] = await Promise.allSettled([
      this.rechner.fuerTyp(x.typId, { dokumente }, undefined, { ohneNetz: !mitKi }),
      this.rechner.abgleichDokumente({ dokumente, typ: x.typId }),
    ]);
    const vorschlaege = v.status === 'fulfilled' ? v.value : null;
    // Bester Typ, aber sicher genug: sagen, warum die KI nicht gefragt wurde.
    if (vorschlaege && kiName && i === 0 && !vorschlaege.hinweis)
      vorschlaege.hinweis = t('meldungen.erkennung.ki-gespart', {
        name: kiName,
        prozent: prozent(x.sicherheit),
        schwelle: prozent(await this.rechner.kiSchwelle()),
      });
    return {
      vorschlaege,
      abgleich: a.status === 'fulfilled' ? a.value : null,
      ...(kiName && i > 0 ? { live: true as const } : {}),
    };
  }

  /** Name des KI-Diensts für „Aus Dokument ausfüllen“ dieses Typs; ein Fehler heißt: keiner. */
  private kiName(typId: string | undefined): Promise<string | null> {
    if (!typId) return Promise.resolve(null);
    return this.rechner.kiFuerTyp(typId).catch((x: unknown) => (leise('KI-Dienst des Mappentyps', 'ablage')(x), null));
  }

  /**
   * „Wohin gehört das?“ in Stufen (#1933). Standard: erst ohne KI-Dienst; nur unter der KI-Schwelle noch einmal mit ihm.
   * `kiFelder`: Darf „Aus Dokument ausfüllen“ für den besten Typ einen KI-Dienst fragen?
   */
  private async klassMitStufen(dokumente: string[]): Promise<{ klass: Klass; ki?: 'gefragt' | 'gespart'; kiFelder: boolean }> {
    const [wann, kiKlass] = await Promise.all([
      this.rechner.kiWann(),
      this.rechner.kiKlassifiziert().catch((x: unknown) => (leise('KI-Dienst für „Wohin gehört das?“', 'ablage')(x), false)),
    ]);
    if (wann === 'immer') {
      const klass = await this.rechner.klassifiziere({ dokumente });
      const kiTyp = await this.kiName(klass.typen[0]?.typId);
      return { klass, kiFelder: true, ...(kiKlass || kiTyp ? { ki: 'gefragt' as const } : {}) };
    }
    const lokal = await this.rechner.klassifiziere({ dokumente }, undefined, { ohneNetz: true });
    const beste = lokal.typen[0];
    const unsicher = (beste?.sicherheit ?? 0) < (await this.rechner.kiSchwelle());
    const klass = unsicher && kiKlass ? await this.rechner.klassifiziere({ dokumente }) : lokal;
    const kiTyp = await this.kiName(klass.typen[0]?.typId);
    if (!kiKlass && !kiTyp) return { klass, kiFelder: false };
    if (unsicher) return { klass, ki: 'gefragt', kiFelder: true };
    // Sicher genug: In „Wohin gehört das?“ steht beim KI-Dienst, warum er nicht gefragt wurde.
    const schwelle = prozent(await this.rechner.kiSchwelle());
    const wege = klass.wege.map((w) =>
      w.weg === 'ki' && w.stand === 'aus' && w.paket
        ? { ...w, hinweis: t('meldungen.erkennung.ki-gespart', { name: w.paket.name, prozent: prozent(beste!.sicherheit), schwelle }) }
        : w,
    );
    return { klass: { ...klass, wege }, ki: 'gespart', kiFelder: false };
  }

  /**
   * Stand der Vorberechnung einer Post (#1933), nur Zahlen und Kennungen – damit der Prüfstand liest, was im Alltag im
   * Hintergrund entsteht, statt es mit „Erkennung neu starten“ noch einmal zu rechnen.
   */
  async stand(postId: string): Promise<{ stand: 'laeuft' | 'fertig' | 'keine'; zeit?: string; ki?: Vorberechnet['ki'] }> {
    if (this.laeuft.has(postId)) return { stand: 'laeuft' };
    const v = ((await this.repo().erkennungLies(postId))?.ergebnis as { vorberechnet?: Vorberechnet } | undefined)?.vorberechnet;
    return v ? { stand: 'fertig', zeit: v.zeit, ...(v.ki ? { ki: v.ki } : {}) } : { stand: 'keine' };
  }

  /** Gültiges Ergebnis für diese Dokumente, wenn die Person es bekommen darf; sonst null (dann wird live gerechnet). */
  private async gueltig(dokumente: string[], z?: Zugriff): Promise<Vorberechnet | null> {
    if (!dokumente.length || !volleSicht(z)) return null;
    const d = await this.repo().holeDokument(dokumente[0]);
    if (!d) return null;
    const v = ((await this.repo().erkennungLies(d.mappeId))?.ergebnis as { vorberechnet?: Vorberechnet } | undefined)?.vorberechnet;
    if (!v || !gleich(v.dokumente, dokumente)) return null;
    return v.schluessel === (await this.schluessel()) ? v : null;
  }

  /** „Wohin gehört das?“ aus der Vorberechnung. */
  async klass(eingabe: unknown, z?: Zugriff): Promise<Klass | null> {
    return (await this.gueltig(ids((eingabe as { dokumente?: unknown } | null)?.dokumente), z))?.klass ?? null;
  }

  /** „Aus Dokument ausfüllen“ für einen Typ aus der Vorberechnung – nur für Dokumente, ohne Text, Mappe oder Positionen. */
  async felder(typId: string, eingabe: unknown, z?: Zugriff): Promise<TypVorschlaege | null> {
    const e = (eingabe ?? {}) as Record<string, unknown>;
    if (e.text || e.mappe || e.positionen) return null;
    const je = (await this.gueltig(ids(e.dokumente), z))?.je[typId];
    // Im Hintergrund ohne KI-Dienst gerechnet, obwohl er für diesen Typ gewählt ist (#1933): jetzt live, mit ihm.
    return je && !je.live ? je.vorschlaege : null;
  }

  /** Abgleich für einen Typ aus der Vorberechnung. */
  async abgleich(eingabe: unknown, z?: Zugriff): Promise<unknown> {
    const e = (eingabe ?? {}) as Record<string, unknown>;
    if (typeof e.typ !== 'string') return null;
    return (await this.gueltig(ids(e.dokumente), z))?.je[e.typ]?.abgleich ?? null;
  }
}
