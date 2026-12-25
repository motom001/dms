/**
 * Erkennung vorberechnen (#1567, „Erkennen und vorlegen“): Sobald der Volltext aller Dokumente einer Post da ist, rechnet
 * Ablago im Hintergrund „Wohin gehört das?“ und – für die drei wahrscheinlichsten Mappentypen – „Aus Dokument ausfüllen“
 * und den Abgleich. Das Ergebnis liegt an der Post (`erkennungen.ergebnis.vorberechnet`). Öffnet jemand die Post, liest die
 * Oberfläche es nur noch; die Wartezeit hängt damit nicht mehr an einem Paket oder der Größe eines KI-Modells.
 *
 * Gültig ist ein Ergebnis nur für dieselben Dokumente und solange sich nichts geändert hat, was die Rechnung bestimmt:
 * Mappentypen, installierte Pakete, Gelerntes, die Einstellungen der Erkennung und die Version von Ablago (`schluessel`).
 * Neue Stammdaten (z. B. eine eben angelegte Organisation) machen „Wohin gehört das?“ bewusst nicht ungültig – sonst wäre
 * beim Abarbeiten eines Stapels jede Post veraltet. Felder und Abgleich (#2348) sehen dagegen nach, ob es seitdem neue oder
 * geänderte Mappen in den Typen gibt, auf die sie verweisen: Dann rechnet Ablago sie ohne KI-Dienst neu, und was die KI
 * im Text gelesen hat, bleibt. So wird die eben angelegte Organisation im nächsten Brief gefunden, statt noch einmal
 * angeboten.
 *
 * Veraltetes erneuert Ablago im Hintergrund (`frischeAuf`, #2348), Brief für Brief mit Pausen und ohne KI-Dienst; Briefe,
 * die ihn brauchen, rechnet es erst, wenn sie an der Reihe sind (`bereiteVor`: die Oberfläche meldet die nächsten Briefe).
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
import type { MappenBezug, Mappentyp } from '../../../shared/src/model';
import { zieleVon } from '../../../shared/src/verweisziele';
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
  /** Beginn der Rechnung (#2348): Mappen, die danach entstanden, kennt sie vielleicht nicht. Fehlt bei älteren Ergebnissen. */
  von?: string;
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

/** Auffrischen (#2348): so viele Briefe je Lauf; nach jedem eine Pause, mindestens so lang wie die Rechnung selbst. */
const FRISCH_JE_LAUF = 15;
const FRISCH_PAUSE_MS = 500;

interface RechneOptionen {
  auchWennAus?: boolean;
  /** Nur rechnen und speichern, nichts von selbst ablegen (`danach`): Der Brief wartet schon, eine Person kommt gleich zu ihm. */
  nurRechnen?: boolean;
  /** Bräuchte der Brief einen KI-Dienst, nicht rechnen – sonst fragte jede geänderte Einstellung ihn für alle wartenden Briefe. */
  ohneKi?: boolean;
  /** So oft kamen für diesen Brief eben schon Pakete dazu (#2389): erst das fehlende, dann seine Ergänzung. */
  geholt?: number;
}

const prozent = (x: number) => Math.round(x * 100);

const gleich = (a: readonly string[], b: readonly string[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();
const ids = (x: unknown): string[] => (Array.isArray(x) ? [...new Set(x.filter((y): y is string => typeof y === 'string'))] : []);

/** Darf diese Person das ohne Person gerechnete Ergebnis bekommen? Nur, wer ohnehin alles sieht. */
export const volleSicht = (z?: Zugriff): boolean => !z || (z.admin && !z.lesen && !z.paket && !z.systemkonto);

/** Sicher genug ohne KI-Dienst (#1933): In „Wohin gehört das?“ steht bei ihm, warum er nicht gefragt wurde. */
function kiGespart(klass: Klass, schwelle: number): Klass {
  const sicher = prozent(klass.typen[0]?.sicherheit ?? 0);
  const wege = klass.wege.map((w) =>
    w.weg === 'ki' && w.stand === 'aus' && w.paket
      ? { ...w, hinweis: t('meldungen.erkennung.ki-gespart', { name: w.paket.name, prozent: sicher, schwelle: prozent(schwelle) }) }
      : w,
  );
  return { ...klass, wege };
}

export class Vorberechnung {
  constructor(
    private rechner: Rechner,
    private repo: () => Repo,
    private einst: () => Einstellungen | undefined,
  ) {}

  /** Danach (#1568, „Alles erledigen“): die Erkennung legt bei sicherem Mappentyp eine Mappe an. Fehler hier kosten nichts. */
  danach?: (postId: string, v: Vorberechnet) => Promise<void>;

  /**
   * Braucht der Brief ein Paket (#2389, „Alles erledigen“)? Die Paketverwaltung holt es, wenn sie darf. true = es kam etwas
   * dazu, der Brief wird neu erkannt. Nie beim bloßen Auffrischen (`nurRechnen`).
   */
  holePakete?: (postId: string, klass: Klass) => Promise<boolean>;

  /** Version von Ablago: Eine neue erkennt vielleicht besser, Vorberechnetes gilt dann nicht mehr (gesetzt beim Start). */
  fassung = '';

  /** Laufende Rechnungen je Post – im Hintergrund, damit Texterkennung und Volltext nicht auf ein KI-Paket warten. */
  private laeuft = new Map<string, Promise<boolean>>();

  /** Im Hintergrund anstoßen (nach dem Volltext); läuft für diese Post schon eine, rechnet die danach noch einmal. */
  anstossen(postId: string): void {
    void this.reiheEin(postId, () => this.rechne(postId));
  }

  /** Je Post nur eine Rechnung zugleich; die nächste wartet auf die laufende. */
  private reiheEin(postId: string, tu: () => Promise<boolean>): Promise<boolean> {
    const vorher = this.laeuft.get(postId) ?? Promise.resolve(false);
    const p = vorher.then(tu);
    this.laeuft.set(postId, p);
    void p.finally(() => {
      if (this.laeuft.get(postId) === p) this.laeuft.delete(postId);
    });
    return p;
  }

  /** Liegt an der Post ein Ergebnis, das noch gilt? */
  private async istGueltig(postId: string, schluessel: string): Promise<boolean> {
    const v = await this.gespeichert(postId);
    return !!v && v.schluessel === schluessel && gleich(v.dokumente, (await this.dokumenteVon(postId)) ?? []);
  }

  private async gespeichert(postId: string): Promise<Vorberechnet | undefined> {
    return ((await this.repo().erkennungLies(postId))?.ergebnis as { vorberechnet?: Vorberechnet } | undefined)?.vorberechnet;
  }

  /**
   * Diese Post kommt gleich an die Reihe (#2348): Fehlt ein gültiges Ergebnis, jetzt rechnen – auch mit KI-Dienst, wie beim
   * Öffnen, aber bevor jemand wartet. Nichts wird abgelegt. false: Ablago soll nichts von selbst tun; die Oberfläche fragt
   * dann auch die Erkennung nicht im Voraus.
   */
  async bereiteVor(postId: string, z?: Zugriff): Promise<boolean> {
    if (!(await this.an())) return false;
    if (!volleSicht(z)) return true;
    await this.reiheEin(postId, async () =>
      (await this.istGueltig(postId, await this.schluessel())) ? true : this.rechne(postId, { nurRechnen: true }),
    );
    return true;
  }

  /** Stand beim letzten Lauf und der Stand, für den schon alles nachgesehen ist. */
  private zuletzt = '';
  private aufgefrischt = '';
  private nachgesehen = new Set<string>();

  /**
   * Veraltete Ergebnisse wartender Post erneuern (#2348), wiederkehrend im Leiter: erst, wenn sich seit dem vorigen Lauf
   * nichts mehr geändert hat (mehrere Pakete nacheinander), dann je Lauf ein kleiner Stapel mit Pausen. Gibt zurück, wie
   * viele Briefe neu gerechnet sind.
   */
  async frischeAuf(
    wartende: () => Promise<string[]>,
    opt: { abbrechen?: () => boolean; pause?: (ms: number) => Promise<void> } = {},
  ): Promise<number> {
    if (!(await this.an())) return 0;
    const schluessel = await this.schluessel();
    if (schluessel !== this.zuletzt) {
      this.zuletzt = schluessel;
      this.nachgesehen.clear();
      return 0;
    }
    if (schluessel === this.aufgefrischt) return 0;
    const pause = opt.pause ?? ((ms: number) => new Promise<void>((ok) => setTimeout(ok, ms)));
    let neu = 0;
    for (const id of await wartende()) {
      if (this.nachgesehen.has(id)) continue;
      if (neu >= FRISCH_JE_LAUF || opt.abbrechen?.()) return neu;
      this.nachgesehen.add(id);
      if (this.laeuft.has(id) || (await this.istGueltig(id, schluessel))) continue;
      const start = Date.now();
      if (await this.reiheEin(id, () => this.rechne(id, { nurRechnen: true, ohneKi: true }))) neu++;
      await pause(Math.max(FRISCH_PAUSE_MS, Date.now() - start));
    }
    this.aufgefrischt = schluessel;
    return neu;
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
    h.update(`v:${this.fassung}\n`);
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
  async rechne(postId: string, opt: RechneOptionen = {}): Promise<boolean> {
    try {
      if (!opt.auchWennAus && !(await this.an())) return false;
      const dokumente = await this.dokumenteVon(postId);
      if (!dokumente) return false;
      const start = Date.now();
      const schluessel = await this.schluessel();
      const stufen = await this.klassMitStufen(dokumente, opt.ohneKi);
      if (!stufen) return false;
      const { klass, ki, kiFelder } = stufen;
      const je: Vorberechnet['je'] = {};
      for (const [i, x] of klass.typen.slice(0, VORBERECHNET_TYPEN).entries()) je[x.typId] = await this.jeTyp(dokumente, x, i, kiFelder);
      const da = await this.repo().erkennungLies(postId);
      if (!da) return false;
      const ergebnis = da.ergebnis as Record<string, unknown>;
      const vorberechnet: Vorberechnet = {
        schluessel,
        dokumente,
        zeit: new Date().toISOString(),
        von: new Date(start).toISOString(),
        ms: Date.now() - start,
        klass,
        je,
        ...(ki ? { ki } : {}),
      };
      await this.repo().erkennungSchreibe(postId, { ...ergebnis, vorberechnet }, gemerkterAbsender(ergebnis));
      log.info('Erkennung vorberechnet', { post: postId, typen: Object.keys(je).length, ki: ki ?? '', ms: vorberechnet.ms });
      if (opt.nurRechnen) return true;
      const geholt = opt.geholt ?? 0;
      if (geholt < 2 && (await this.holePakete?.(postId, klass))) return this.rechne(postId, { ...opt, geholt: geholt + 1 });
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
   * `kiFelder`: Darf „Aus Dokument ausfüllen“ für den besten Typ einen KI-Dienst fragen? Mit `ohneKi` null, sobald einer
   * zu fragen wäre.
   */
  private async klassMitStufen(
    dokumente: string[],
    ohneKi = false,
  ): Promise<{ klass: Klass; ki?: 'gefragt' | 'gespart'; kiFelder: boolean } | null> {
    const [wann, kiKlass] = await Promise.all([
      this.rechner.kiWann(),
      this.rechner.kiKlassifiziert().catch((x: unknown) => (leise('KI-Dienst für „Wohin gehört das?“', 'ablage')(x), false)),
    ]);
    if (wann === 'immer') return ohneKi && kiKlass ? null : this.klassMitKi(dokumente, ohneKi, kiKlass);
    const lokal = await this.rechner.klassifiziere({ dokumente }, undefined, { ohneNetz: true });
    const beste = lokal.typen[0];
    const unsicher = (beste?.sicherheit ?? 0) < (await this.rechner.kiSchwelle());
    if (ohneKi && unsicher && kiKlass) return null;
    const klass = unsicher && kiKlass ? await this.rechner.klassifiziere({ dokumente }) : lokal;
    const kiTyp = await this.kiName(klass.typen[0]?.typId);
    if (!kiKlass && !kiTyp) return { klass, kiFelder: false };
    if (unsicher) return ohneKi ? null : { klass, ki: 'gefragt', kiFelder: true };
    return { klass: kiGespart(klass, await this.rechner.kiSchwelle()), ki: 'gespart', kiFelder: false };
  }

  /** KI-Dienst „immer“ (#1933): ohne Stufen, für „Wohin gehört das?“ und die Felder. */
  private async klassMitKi(dokumente: string[], ohneKi: boolean, kiKlass: boolean) {
    const klass = await this.rechner.klassifiziere({ dokumente });
    const kiTyp = await this.kiName(klass.typen[0]?.typId);
    if (ohneKi && kiTyp) return null;
    return { klass, kiFelder: true, ...(kiKlass || kiTyp ? { ki: 'gefragt' as const } : {}) };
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
    // Rechnet Ablago diese Post gerade (#2348), darauf warten – sonst rechnete es sie zweimal zugleich.
    await this.laeuft.get(d.mappeId);
    const v = await this.gespeichert(d.mappeId);
    if (!v || !gleich(v.dokumente, dokumente)) return null;
    return v.schluessel === (await this.schluessel()) ? v : null;
  }

  /** „Wohin gehört das?“ aus der Vorberechnung. */
  async klass(eingabe: unknown, z?: Zugriff): Promise<Klass | null> {
    return (await this.gueltig(ids((eingabe as { dokumente?: unknown } | null)?.dokumente), z))?.klass ?? null;
  }

  /** Gibt es seit der Rechnung neue oder geänderte Mappen dieses Typs oder der Typen, auf die er verweist (#2348)? */
  private async neueMappen(v: Vorberechnet, typId: string): Promise<boolean> {
    const typ: Mappentyp | undefined = await this.repo().holeTyp(typId);
    if (!typ) return true;
    const typen = new Set([typId, ...typ.felder.filter((f) => f.typ === 'referenz').flatMap(zieleVon)]);
    return this.repo().mappenGeaendertSeit([...typen], v.von ?? v.zeit);
  }

  /**
   * „Aus Dokument ausfüllen“ für einen Typ aus der Vorberechnung – nur für Dokumente, ohne Text und ohne Mappe. Positionen
   * einer E-Rechnung stehen mit im Ergebnis; ob sie ausdrücklich verlangt sind (`positionen`), zählt nur an einer Mappe,
   * die schon welche hat.
   */
  async felder(typId: string, eingabe: unknown, z?: Zugriff): Promise<TypVorschlaege | null> {
    const e = (eingabe ?? {}) as Record<string, unknown>;
    if (e.text || e.mappe) return null;
    const v = await this.gueltig(ids(e.dokumente), z);
    const je = v?.je[typId];
    // Im Hintergrund ohne KI-Dienst gerechnet, obwohl er für diesen Typ gewählt ist (#1933): jetzt live, mit ihm.
    if (!v || !je?.vorschlaege || je.live) return null;
    if (!(await this.neueMappen(v, typId))) return je.vorschlaege;
    return mitNeuenMappen(je.vorschlaege, await this.rechner.fuerTyp(typId, { dokumente: v.dokumente }, z, { ohneNetz: true }));
  }

  /** Abgleich für einen Typ aus der Vorberechnung; mit neuen Mappen seitdem (#2348) nicht mehr – sonst fehlte eine Dublette. */
  async abgleich(eingabe: unknown, z?: Zugriff): Promise<unknown> {
    const e = (eingabe ?? {}) as Record<string, unknown>;
    if (typeof e.typ !== 'string') return null;
    const v = await this.gueltig(ids(e.dokumente), z);
    const abgleich = v?.je[e.typ]?.abgleich;
    return v && abgleich && !(await this.neueMappen(v, e.typ)) ? abgleich : null;
  }
}

/**
 * Felder mit den Mappen von jetzt (#2348): Hat ein Paket den Text gelesen, bleiben seine Werte, und nur, was die neue Rechnung
 * zusätzlich weiß (Verweise, „neu anlegen“), kommt von ihr. Sonst gilt die neue Rechnung ganz.
 */
function mitNeuenMappen(alt: TypVorschlaege, neu: TypVorschlaege): TypVorschlaege {
  if (alt.engine?.art !== 'paket') return { ...neu, ...(alt.hinweis && !neu.hinweis ? { hinweis: alt.hinweis } : {}) };
  const vorschlaege = { ...neu.vorschlaege, ...alt.vorschlaege };
  return {
    ...alt,
    vorschlaege,
    bezuege: { ...alt.bezuege, ...neu.bezuege },
    neu: Object.fromEntries(
      Object.entries({ ...alt.neu, ...neu.neu }).filter(
        // Neben einem unsicheren Treffer (#2472) bleibt „neu anlegen“ stehen.
        ([k]) => !(k in vorschlaege) || (k in neu.neu && vorschlaege[k] === neu.vorschlaege[k]),
      ),
    ),
  };
}
