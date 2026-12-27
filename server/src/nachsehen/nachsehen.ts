/**
 * „Zum Nachsehen“ (#1568): Liste dessen, was Ablago bei „Was Ablago darf“ → „Alles erledigen, ich prüfe danach“ von
 * sich aus übernommen hat, mit „Passt“, „Falsch“ und „Rückgängig“.
 *
 * - **Eintragen** (`notiere`): die Erkennung, sobald sie Post zugeordnet, eine Mappe angelegt, leere Felder gefüllt oder
 *   Dokumente benannt (#2608) hat. Die Änderung selbst steht schon in der Historie der Mappe; dazu ein Vermerk im Nachweis-Journal (je Tag mit Anzahl).
 * - **Lesen** (`liste`): nur Einträge, deren Mappe (und Post) die Person lesen darf; Mappen im Papierkorb fallen weg.
 * - **Rückgängig** geht über denselben Weg wie eine Änderung von Hand – mit den Rechten der Person, Archivmodus und
 *   Fristsperre. Felder, die seitdem jemand geändert hat, bleiben; eine angelegte Mappe, die seitdem jemand geändert hat,
 *   bleibt auch. Was nicht zurückgeht, steht in Worten im Hinweis bzw. in der Fehlermeldung.
 * - **Bewerten:** „passt“ hält fest, „falsch“ macht rückgängig und speichert die Rückmeldung (Thomas 24.11.2026: ob
 *   Ablago daraus lernt, wird ein eigenes Konzept). Beides erledigt die Aufgabe „Automatisch zugeordnet – bitte prüfen“.
 *
 * Schicht 3; was es vom Dienst braucht, bekommt es über den Anschluss.
 */
import { randomUUID } from 'node:crypto';
import type { KatalogEreignis } from '../../../shared/src/ereignisse';
import {
  NACHSEHEN_SEITE,
  NACHSEHEN_TAGE,
  istBewertung,
  nurAmBrief,
  offen,
  type NachsehenAnsicht,
  type NachsehenEintrag,
  type NachsehenFeld,
} from '../../../shared/src/nachsehen';
import type { Mappe, Mappentyp, MappenBezug, Wert } from '../../../shared/src/model';
import type { Zugriff } from '../kern';
import { Fachfehler } from '../grundlagen/fehler';
import { nachweisJeTag } from '../protokoll/nachweisjournal';
import { leise, protokoll } from '../protokoll/protokoll';
import { t } from '../sprache/sprache';
import { speicherNachsehen, type Nachsehspeicher } from './speicher';

const log = protokoll.modul('ablage');
/** So viele Seiten liest `liste` höchstens, bis genug sichtbare Einträge da sind (#1784). */
export const NACHSEHEN_SEITEN = 10;

/** Wer handelt: die Person (Id, Rolle) und ihr Zugriff. */
export interface NachsehenWer {
  ich: { id: string; rolle: string };
  z?: Zugriff;
}

/** Was „Zum Nachsehen“ vom Dienst braucht. */
export interface NachsehenAnschluss {
  holeMappe(id: string): Promise<Mappe | undefined>;
  holeTyp(id: string): Promise<Mappentyp | undefined>;
  bezuege(ids: string[]): Promise<Map<string, MappenBezug>>;
  lesbare(z: Zugriff | undefined, ids: string[]): Promise<Set<string>>;
  /** Wirft 403/404, wenn das Recht fehlt. */
  pruefeRecht(z: Zugriff | undefined, id: string, recht: 'U' | 'D'): Promise<Mappe>;
  /** Felder ändern wie von Hand (Archivmodus, Fristsperre, Rechte); `anlass` steht in der Historie. */
  aendereMappe(
    id: string,
    werte: Record<string, Wert>,
    von: string,
    z: Zugriff | undefined,
    anlass: Record<string, unknown>,
  ): Promise<unknown>;
  /** Zuordnung der Post zurücknehmen (Dokumente zurück, Verweis weg); gibt die Zahl der Dokumente zurück. */
  zuordnungZurueck(postId: string, ich: { id: string; rolle: string }, z: Zugriff | undefined): Promise<number>;
  /** Alten Dokumentnamen zurückgeben (#2608); false, wenn das Dokument anders heißt, woanders liegt oder weg ist. */
  nameZurueck(
    dokument: string,
    x: { neu: string; vorher: string; mappen: string[] },
    von: string,
    anlass: Record<string, unknown>,
  ): Promise<boolean>;
  /** Mappe in den Papierkorb, wie von Hand. */
  inPapierkorb(id: string, von: string, z: Zugriff | undefined): Promise<void>;
  /** Werte lesbar, wie in der Historie (Beträge, Daten, Titel verwiesener Mappen, soweit `z` sie lesen darf). */
  texte(typ: Mappentyp, werte: Record<string, Wert>, z: Zugriff | undefined): Promise<Record<string, string>>;
  /** Aufgabe „Automatisch zugeordnet – bitte prüfen“ erledigen (wenn noch offen). */
  erledigeAufgabe(id: string, von: string): Promise<void>;
  /** Welche dieser Mappen (oder Post) es noch gibt – in der Ablage oder im Papierkorb (#1854). */
  vorhanden(ids: string[]): Promise<Set<string>>;
}

/** So viele Mappen prüft das Aufräumen je Abfrage (#1854). */
const AUFRAEUMEN_STAPEL = 500;

const gleich = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const leer = (v: unknown) => v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length);

/** Ids aus der Anfrage: höchstens so viele, wie die Liste zeigt. */
const idListe = (x: unknown): string[] =>
  Array.isArray(x) ? [...new Set(x.filter((y): y is string => typeof y === 'string'))].slice(0, NACHSEHEN_SEITE) : [];

export class Nachsehen {
  constructor(
    private readonly a: NachsehenAnschluss,
    private speicher: Nachsehspeicher = speicherNachsehen(),
  ) {}

  /** Beim Start: die Tabelle in der Datenbank statt des Arbeitsspeichers. */
  verbindeSpeicher(s: Nachsehspeicher) {
    this.speicher = s;
  }

  /** Eine Änderung eintragen, die Ablago von sich aus übernommen hat. Fehler hier kosten nur den Eintrag. */
  async notiere(e: Omit<NachsehenEintrag, 'id' | 'zeit' | 'bewertung' | 'rueckgaengig' | 'aufgabe'> & { aufgabe?: string | null }) {
    const eintrag: NachsehenEintrag = {
      ...e,
      aufgabe: e.aufgabe ?? null,
      id: randomUUID(),
      zeit: new Date().toISOString(),
      bewertung: null,
      rueckgaengig: null,
    };
    try {
      await this.speicher.lege(eintrag);
      void nachweisJeTag('betrieb.automatisch', { art: e.art, aktion: 'uebernommen' });
      log.info('Zum Nachsehen eingetragen', { art: e.art, mappe: e.mappe, felder: e.felder.length });
      return eintrag;
    } catch (x) {
      log.warn('Zum Nachsehen nicht eingetragen', { art: e.art, mappe: e.mappe, fehler: (x as Error).message.slice(0, 300) });
      return null;
    }
  }

  /**
   * Einträge für die Person: neueste oben; nur, was sie lesen darf. Die Grenze (NACHSEHEN_SEITE) gilt nach dem
   * Rechtefilter (#1784): Wer wenig sehen darf, bekommt trotzdem seine Einträge, auch wenn viele andere neuer sind.
   * Gelesen wird seitenweise, höchstens NACHSEHEN_SEITEN Seiten. `aktuell` (#2392): nur, was zählt – offen,
   * höchstens NACHSEHEN_TAGE alt und nicht nur Von, Datum oder Betreff am Brief.
   */
  async liste(
    w: NachsehenWer,
    o: { offen?: boolean; mappe?: string; nurZahl?: boolean; aktuell?: boolean } = {},
  ): Promise<NachsehenAnsicht[]> {
    const seit = new Date(Date.now() - NACHSEHEN_TAGE * 86_400_000).toISOString();
    const filter = o.aktuell ? { offen: true, ohneBrief: true, seit } : { offen: o.offen };
    const typen = new Map<string, Mappentyp | undefined>();
    const aus: NachsehenAnsicht[] = [];
    let vor: NachsehenEintrag | undefined;
    for (let seite = 0; seite < NACHSEHEN_SEITEN && aus.length < NACHSEHEN_SEITE; seite++) {
      const roh = await this.speicher.liste({ ...filter, mappe: o.mappe, vor, grenze: NACHSEHEN_SEITE });
      for (const x of await this.sichtbare(w, roh, typen, o.nurZahl)) if (aus.length < NACHSEHEN_SEITE) aus.push(x);
      if (roh.length < NACHSEHEN_SEITE) break;
      vor = roh.at(-1);
    }
    return aus;
  }

  /** Eine Seite roher Einträge: was die Person lesen darf, mit Titel, Feldnamen und lesbaren Werten. */
  private async sichtbare(
    w: NachsehenWer,
    roh: NachsehenEintrag[],
    typen: Map<string, Mappentyp | undefined>,
    nurZahl?: boolean,
  ): Promise<NachsehenAnsicht[]> {
    const ids = [...new Set(roh.flatMap((e) => [e.mappe, ...(e.post ? [e.post] : [])]))];
    const lesbar = await this.a.lesbare(w.z, ids);
    const bezuege = await this.a.bezuege(ids.filter((id) => lesbar.has(id)));
    const aus: NachsehenAnsicht[] = [];
    for (const e of roh) {
      const b = bezuege.get(e.mappe);
      // Mappe weg (Papierkorb) oder nicht lesbar: Eintrag ausblenden. Die Post muss nur lesbar sein, wenn es sie noch gibt.
      if (!b || !lesbar.has(e.mappe) || (e.post && !lesbar.has(e.post))) continue;
      if (!typen.has(b.typId)) typen.set(b.typId, await this.a.holeTyp(b.typId));
      const { labels, texte } = await this.lesbar(e, typen.get(b.typId), w, nurZahl);
      aus.push({
        ...e,
        // Vor #2392 stand hier der Name der Einstellung statt der Quelle.
        ...(nurAmBrief(e) ? { grund: t('meldungen.nachsehen.grund-post-ausgefuellt') } : {}),
        titel: b.titel ?? '',
        typId: b.typId,
        ...(e.post && bezuege.get(e.post) ? { postTitel: bezuege.get(e.post)!.titel ?? '' } : {}),
        labels,
        texte,
        darf: nurZahl ? false : await this.darf(w, e.mappe),
      });
    }
    return aus;
  }

  /** Feldnamen und Werte in Worten; bei Dokumentnamen (#2608) der alte und der neue Name. */
  private async lesbar(e: NachsehenEintrag, typ: Mappentyp | undefined, w: NachsehenWer, nurZahl?: boolean) {
    const je = (wert: (f: NachsehenFeld) => string) => Object.fromEntries(e.felder.map((f) => [f.key, wert(f)]));
    if (e.art === 'benannt') return { labels: je((f) => String(f.vorher ?? '')), texte: je((f) => String(f.neu)) };
    return {
      labels: je((f) => typ?.felder.find((x) => x.key === f.key)?.label ?? f.key),
      texte:
        nurZahl || !typ || !e.felder.length ? {} : await this.a.texte(typ, Object.fromEntries(e.felder.map((f) => [f.key, f.neu])), w.z),
    };
  }

  /** Wie viele offene Einträge die Person sehen kann (Hinweis auf der Startseite) – ohne Angaben nur am Brief (#2392). */
  async offene(w: NachsehenWer): Promise<number> {
    return (await this.liste(w, { aktuell: true, nurZahl: true })).length;
  }

  private async darf(w: NachsehenWer, mappe: string) {
    try {
      await this.a.pruefeRecht(w.z, mappe, 'U');
      return true;
    } catch {
      return false;
    }
  }

  /** Eintrag holen, den die Person lesen darf; sonst 404. */
  private async eintrag(id: string, w: NachsehenWer): Promise<NachsehenEintrag> {
    const e = await this.speicher.hole(id);
    if (!e || !(await this.a.lesbare(w.z, [e.mappe])).has(e.mappe)) throw new Fachfehler(404, t('meldungen.nachsehen.gibt-es-nicht'));
    return e;
  }

  /**
   * Rückgängig je Eintrag über den normalen Änderungsweg. Gibt einen Hinweis in Worten zurück, wenn nur ein Teil
   * zurückging; wirft mit Grund, wenn gar nichts zurückgeht.
   */
  async rueckgaengig(id: string, w: NachsehenWer): Promise<{ eintrag: NachsehenEintrag; hinweis?: string }> {
    const e = await this.eintrag(id, w);
    if (e.rueckgaengig) throw new Fachfehler(409, t('meldungen.nachsehen.schon-rueckgaengig'));
    const hinweis = await this.macheRueckgaengig(e, w);
    const rueckgaengig = { von: w.ich.id, zeit: new Date().toISOString(), ...(hinweis ? { hinweis } : {}) };
    await this.speicher.setze(e.id, { rueckgaengig });
    if (e.aufgabe) await this.a.erledigeAufgabe(e.aufgabe, w.ich.id).catch(leise('Aufgabe zum Nachsehen erledigen', 'ablage'));
    void nachweisJeTag('betrieb.automatisch', { art: e.art, aktion: 'rueckgaengig' });
    log.info('Zum Nachsehen: rückgängig gemacht', { art: e.art, mappe: e.mappe, teilweise: hinweis ? true : undefined });
    return { eintrag: { ...e, rueckgaengig }, ...(hinweis ? { hinweis } : {}) };
  }

  private async macheRueckgaengig(e: NachsehenEintrag, w: NachsehenWer): Promise<string | undefined> {
    const anlass = { automatisch: true, rueckgaengig: true, system: 'Zum Nachsehen', text: t('meldungen.nachsehen.historie-rueckgaengig') };
    if (e.art === 'paket') throw new Fachfehler(409, t('meldungen.nachsehen.paket-entfernen'));
    if (e.art === 'ausgefuellt') return this.felderZurueck(e, w, anlass);
    if (e.art === 'benannt') return this.namenZurueck(e, w, anlass);
    if (e.art === 'zugeordnet') {
      if (!e.post) throw new Fachfehler(409, t('meldungen.nachsehen.post-fehlt'));
      await this.a.pruefeRecht(w.z, e.mappe, 'U');
      await this.a.zuordnungZurueck(e.post, w.ich, w.z);
      return this.mitZurueck(e, w);
    }
    // Angelegt: erst die Zuordnung zurück, dann die Mappe in den Papierkorb – wenn sie seitdem niemand geändert hat.
    const m = await this.a.pruefeRecht(w.z, e.mappe, 'U');
    if (e.post && (await this.a.holeMappe(e.post))) {
      await this.a.zuordnungZurueck(e.post, w.ich, w.z);
      // Die Felder gehen mit der Mappe; nur die Namen hängen an den Dokumenten, die jetzt wieder in der Post liegen.
      await this.mitZurueck(e, w, ['benannt']);
    }
    const geaendert = m.geaendertVon !== null && m.geaendertVon !== undefined && m.geaendert > e.zeit;
    if (geaendert) return t('meldungen.nachsehen.mappe-bleibt-geaendert', { titel: m.titel ?? '' });
    try {
      await this.a.inPapierkorb(e.mappe, w.ich.id, w.z);
      return undefined;
    } catch (x) {
      return t('meldungen.nachsehen.mappe-bleibt', { titel: m.titel ?? '', grund: (x as Error).message });
    }
  }

  /**
   * Zur zurückgenommenen Zuordnung gehören die Felder, die Ablago aus derselben Post in dieselbe Mappe gefüllt hat, und die
   * Namen ihrer Dokumente (#2608): Sie gehen mit zurück (gleiche Regel – nur, was noch den Wert von Ablago hat), sonst
   * blieben Werte aus dem falschen Dokument stehen. Gibt einen Hinweis zurück, wenn etwas bleibt.
   */
  private async mitZurueck(
    e: NachsehenEintrag,
    w: NachsehenWer,
    arten: ReadonlyArray<NachsehenEintrag['art']> = ['ausgefuellt', 'benannt'],
  ): Promise<string | undefined> {
    if (!e.post) return undefined;
    const anlass = { automatisch: true, rueckgaengig: true, system: 'Zum Nachsehen', text: t('meldungen.nachsehen.historie-rueckgaengig') };
    const hinweise: string[] = [];
    for (const f of await this.speicher.liste({ mappe: e.mappe, grenze: NACHSEHEN_SEITE })) {
      // Auch schon bestätigte (#2392): Nach „Alles passt“ gehören sie genauso zur falschen Zuordnung.
      if (f.rueckgaengig || !arten.includes(f.art) || f.post !== e.post || f.mappe !== e.mappe) continue;
      let hinweis: string | undefined;
      try {
        hinweis = await (f.art === 'benannt' ? this.namenZurueck(f, w, anlass) : this.felderZurueck(f, w, anlass));
      } catch (x) {
        if (!(x instanceof Fachfehler) || x.status !== 409) throw x;
        hinweis = x.message;
      }
      await this.speicher.setze(f.id, { rueckgaengig: { von: w.ich.id, zeit: new Date().toISOString(), ...(hinweis ? { hinweis } : {}) } });
      if (hinweis) hinweise.push(hinweis);
    }
    return hinweise.join(' ') || undefined;
  }

  /**
   * Nur Felder, die noch den Wert von Ablago haben, werden wieder leer (bzw. bekommen den gelesenen Wert zurück, #2185);
   * geänderte bleiben – mit Namen im Hinweis.
   */
  private async felderZurueck(e: NachsehenEintrag, w: NachsehenWer, anlass: Record<string, unknown>) {
    const m = await this.a.pruefeRecht(w.z, e.mappe, 'U');
    const typ = await this.a.holeTyp(m.typId);
    const label = (k: string) => typ?.felder.find((f) => f.key === k)?.label ?? k;
    const zurueck: Record<string, Wert> = {};
    const geblieben: NachsehenFeld[] = [];
    for (const f of e.felder) {
      if (gleich(m.werte[f.key], f.neu)) zurueck[f.key] = f.vorher ?? null;
      else if (!leer(m.werte[f.key])) geblieben.push(f);
    }
    const namen = geblieben.map((f) => `„${label(f.key)}“`).join(', ');
    if (!Object.keys(zurueck).length) throw new Fachfehler(409, t('meldungen.nachsehen.felder-geaendert', { felder: namen || '–' }));
    await this.a.aendereMappe(e.mappe, zurueck, w.ich.id, w.z, anlass);
    return geblieben.length ? t('meldungen.nachsehen.felder-teilweise', { felder: namen }) : undefined;
  }

  /** Dokumente (#2608) bekommen ihren alten Namen zurück; wer seitdem anders heißt oder woanders liegt, bleibt. */
  private async namenZurueck(e: NachsehenEintrag, w: NachsehenWer, anlass: Record<string, unknown>) {
    await this.a.pruefeRecht(w.z, e.mappe, 'U');
    const mappen = [e.mappe, ...(e.post ? [e.post] : [])];
    const geblieben: string[] = [];
    for (const f of e.felder) {
      const neu = String(f.neu);
      if (!(await this.a.nameZurueck(f.key, { neu, vorher: String(f.vorher ?? ''), mappen }, w.ich.id, anlass))) geblieben.push(`„${neu}“`);
    }
    const dokumente = geblieben.join(', ');
    if (geblieben.length === e.felder.length) throw new Fachfehler(409, t('meldungen.nachsehen.namen-geaendert', { dokumente }));
    return geblieben.length ? t('meldungen.nachsehen.namen-teilweise', { dokumente }) : undefined;
  }

  /** „Passt“ hält fest; „Falsch“ macht rückgängig und speichert die Rückmeldung. */
  async bewerte(id: string, wert: unknown, w: NachsehenWer): Promise<{ eintrag: NachsehenEintrag; hinweis?: string }> {
    if (!istBewertung(wert)) throw new Fachfehler(422, t('meldungen.nachsehen.bewertung-ungueltig'));
    let e = await this.eintrag(id, w);
    // Bewerten schließt den Eintrag für alle (und die Aufgabe dazu): nur, wer die Mappe bearbeiten darf.
    await this.a.pruefeRecht(w.z, e.mappe, 'U');
    let hinweis: string | undefined;
    if (wert === 'falsch' && !e.rueckgaengig) ({ eintrag: e, hinweis } = await this.rueckgaengig(id, w));
    const bewertung = { wert, von: w.ich.id, zeit: new Date().toISOString() };
    await this.speicher.setze(e.id, { bewertung });
    if (e.aufgabe) await this.a.erledigeAufgabe(e.aufgabe, w.ich.id).catch(leise('Aufgabe zum Nachsehen erledigen', 'ablage'));
    log.info('Zum Nachsehen bewertet', { art: e.art, bewertung: wert });
    return { eintrag: { ...e, bewertung }, ...(hinweis ? { hinweis } : {}) };
  }

  /**
   * „Alles passt“ (#2392): genau diese Einträge auf einmal bestätigen – die, die die Person vor sich hatte. Was nicht mehr
   * offen ist oder sie nicht bearbeiten darf, bleibt unberührt. Gibt die bestätigten Ids zurück (für den Rückweg).
   */
  async allesPasst(ids: unknown, w: NachsehenWer): Promise<{ ids: string[] }> {
    const fertig: string[] = [];
    for (const id of idListe(ids)) {
      const e = await this.speicher.hole(id);
      if (!e || !offen(e) || !(await this.darf(w, e.mappe))) continue;
      await this.bewerte(id, 'passt', w);
      fertig.push(id);
    }
    return { ids: fertig };
  }

  /** Rückweg zu „Alles passt“ (#2392): die eigene Bestätigung zurücknehmen. Eine erledigte Aufgabe dazu bleibt erledigt. */
  async wiederOffen(ids: unknown, w: NachsehenWer): Promise<{ ids: string[] }> {
    const fertig: string[] = [];
    for (const id of idListe(ids)) {
      const e = await this.speicher.hole(id);
      if (e?.bewertung?.wert !== 'passt' || e.bewertung.von !== w.ich.id || e.rueckgaengig || !(await this.darf(w, e.mappe))) continue;
      await this.speicher.setze(id, { bewertung: null });
      fertig.push(id);
    }
    return { ids: fertig };
  }

  /** „Passt“ aus der Aufgabe „Automatisch zugeordnet – bitte prüfen“: den passenden Eintrag mit bewerten. */
  async passtAusAufgabe(aufgabe: string, von: string) {
    // Direkt nach der Aufgabe suchen (#1784), nicht nur unter den neuesten Einträgen.
    for (const e of await this.speicher.liste({ offen: true, aufgabe, grenze: NACHSEHEN_SEITE }))
      await this.speicher.setze(e.id, { bewertung: { wert: 'passt', von, zeit: new Date().toISOString() } });
  }

  /**
   * Rückgängig aus der Aufgabe (die Zuordnung hat die Aufgabe schon zurückgenommen): Eintrag mitziehen, damit „Zum
   * Nachsehen“ es nicht noch einmal anbietet, und die aus dieser Post gefüllten Felder zurücknehmen.
   */
  async rueckgaengigAusAufgabe(aufgabe: string, w: NachsehenWer): Promise<string | undefined> {
    const hinweise: string[] = [];
    for (const e of await this.speicher.liste({ offen: true, aufgabe, grenze: NACHSEHEN_SEITE })) {
      const hinweis = await this.mitZurueck(e, w).catch((x: Error) => {
        log.info('Felder nach Rückgängig aus der Aufgabe nicht zurückgenommen', { mappe: e.mappe, grund: x.message.slice(0, 300) });
        return x.message;
      });
      await this.speicher.setze(e.id, { rueckgaengig: { von: w.ich.id, zeit: new Date().toISOString(), ...(hinweis ? { hinweis } : {}) } });
      if (hinweis) hinweise.push(hinweis);
    }
    return hinweise.join(' ') || undefined;
  }

  /**
   * Abnehmer im Ereigniskatalog (#1784): Ist eine Mappe oder Post endgültig gelöscht, gehen ihre Einträge mit – darin
   * stehen übernommene Werte (etwa eine IBAN). Im Papierkorb bleiben sie (die Liste blendet sie aus), damit
   * Wiederherstellen alles zurückbringt.
   */
  async nachEreignis(e: KatalogEreignis) {
    if (e.art !== 'mappe.endgueltig_geloescht' || typeof e.daten.mappe !== 'string') return;
    const n = await this.speicher.loescheZu(e.daten.mappe);
    if (n) log.info('Zum Nachsehen: Einträge zur endgültig gelöschten Mappe entfernt', { mappe: e.daten.mappe, anzahl: n });
  }

  /**
   * Verwaiste Einträge aufräumen (#1854, nächtlich): Einträge, deren Mappe oder Post es weder in der Ablage noch im
   * Papierkorb gibt – endgültig gelöscht vor #1784 oder ein Löschereignis, das der Verteiler aufgegeben hat. Einträge zu
   * Dingen im Papierkorb bleiben (Wiederherstellen). Gibt die Zahl der entfernten Einträge zurück.
   */
  async raeumeVerwaisteAuf(): Promise<number> {
    const ids = await this.speicher.bezogene();
    let n = 0;
    for (let i = 0; i < ids.length; i += AUFRAEUMEN_STAPEL) {
      const stapel = ids.slice(i, i + AUFRAEUMEN_STAPEL);
      const da = await this.a.vorhanden(stapel);
      for (const id of stapel) if (!da.has(id)) n += await this.speicher.loescheZu(id);
    }
    if (n) log.info('Zum Nachsehen: verwaiste Einträge entfernt', { anzahl: n });
    return n;
  }
}
