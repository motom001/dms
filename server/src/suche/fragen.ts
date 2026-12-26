/**
 * „Frag deine Ablage“ (#444), Seite des Servers. Ablauf je Frage:
 *  1. Das DMS sucht selbst passende Stellen – Volltext der Dokumente, Titel und Angaben der Mappen und, wenn ein
 *     Paket mit dms:vektoren da ist, ähnliche Dokumente –, immer nur mit den Rechten des Fragenden.
 *  2. Es schneidet wenige Ausschnitte heraus (Höchstmenge aus der Werkbank) – nie den ganzen Bestand.
 *  3. Frage, bisheriger Chat (vom Browser) und Ausschnitte gehen an das Paket mit dms:antworten im Paket-Läufer;
 *     nur dieses Paket darf ins Netz, und nur zu seiner bestätigten Dienst-Adresse.
 *  4. Die Antwort ist nur Text; genannte Quellen prüft das DMS (nur gegebene, lesbare Mappen).
 * Gespeichert wird nichts davon; im Protokoll steht nur, dass gefragt wurde (Anzahl, Dauer), nie der Inhalt.
 */
import { auswahlText, type Feld, inAllgemeinerSuche, type Mappe, type Mappentyp } from '../../../shared/src/model';
import { istZeitraum, prozentText, zeitraumText } from '../../../shared/src/feldarten';
import {
  ausschnittUm,
  ausschnitteAlsText,
  AUSSCHNITT_MAX,
  FRAGE_MAX,
  FRAGEN_STANDARD,
  frageWoerter,
  kiHinweisFuer,
  liesBereich,
  liesAntwort,
  liesVerlauf,
  pruefeGrenzen,
  saeubere,
  type FrageAusschnitt,
  type FrageBereich,
  type FrageBereichArt,
  type FragenGrenzen,
  type FrageZeile,
} from '../../../shared/src/fragen';
import type { ZugriffDienst } from '../zugriff';
import type { SucheDienst } from './suche.dienst';
import type { SichtenDienst } from '../sichten';
import type { KiTypen } from '../mappentypen';
import type { Zugriff } from '../kern';
import type { Einstellungen } from '../einstellungen/einstellungen';
import { Fachfehler } from '../grundlagen/fehler';
import { protokoll } from '../protokoll/protokoll';
import { extern, externDerAnfrage } from '../system/externmessung';
import type { Repo } from '../repo';
import { t } from '../sprache/sprache';
import { zahlformat } from '../../../shared/src/region';
import { gebietsschema } from '../../../shared/src/sprache';

const log = protokoll.modul('ablage');

/** Wer Fragen beantwortet: der Paket-Läufer (index.ts) mit dem Paket, das dms:antworten hat. */
export interface AntwortAnbieter {
  paket(): { id: string; name: string } | null;
  antworte(paket: string, eingang: Record<string, unknown>, teil: (text: string) => void): Promise<{ text: string; ms: number }>;
}

/** Gleichzeitig höchstens so viele Fragen (je Benutzer eine). */
const GLEICHZEITIG = 4;
/** So lange wartet die Suche höchstens auf den Vektor der Frage (ms); danach ohne Ähnlichkeit. */
const VEKTOR_MS = 3000;

/** Was die Fragen an die Ablage vom Dienst brauchen (#1278, Schritt 5b: schmaler Anschluss statt der ganzen Klasse `Dienst`). */
interface FragenDienst {
  readonly rechtepruefung: Pick<ZugriffDienst, 'lesbare'>;
  readonly suche: Pick<SucheDienst, 'aehnlicheZuText'>;
  readonly ki: Pick<KiTypen, 'kiSperreFuer'>;
  readonly sichten: Pick<SichtenDienst, 'trefferIds'>;
}

/**
 * Aufgelöster Bereich einer Frage (#1553): die Mappen, aus denen Ausschnitte kommen dürfen, bei einem Dokument nur
 * dieses. Rechte wie sonst: der Bereich engt nur ein, er erweitert nie.
 */
export interface FrageBereichAufgeloest {
  art: FrageBereichArt;
  mappen: string[];
  dokument?: string;
}

/** Ein möglicher Ausschnitt: woher er kommt und wie sein Text entsteht (erst, wenn er gebraucht wird). */
type Kandidat = { mappeId: string; quelle: FrageAusschnitt['quelle']; text: () => Promise<string>; schluessel?: string };

export class FragenAnDieAblage {
  /** Wird gesetzt, sobald der Paket-Läufer läuft (index.ts). */
  anbieter?: AntwortAnbieter;
  private laufend = new Set<string>();

  constructor(
    private d: FragenDienst,
    private repo: () => Repo,
    private einst: () => Einstellungen | undefined,
  ) {}

  async grenzen(): Promise<FragenGrenzen> {
    const v = await this.einst()?.lies('fragen');
    if (!v) return { ...FRAGEN_STANDARD };
    const r = pruefeGrenzen(v);
    return r.grenzen;
  }
  async setzeGrenzen(e: unknown): Promise<FragenGrenzen> {
    const s = this.einst();
    if (!s) throw new Fachfehler(404, t('meldungen.fragen.einstellungen-sind-nicht'));
    const r = pruefeGrenzen(e);
    if (Object.keys(r.fehler).length)
      throw new Fachfehler(422, t('meldungen.fragen.bitte-die-markierten-angaben'), {
        felderFehler: r.fehler,
        gruende: Object.values(r.fehler),
      });
    await s.schreibe(
      'fragen',
      r.grenzen.ausschnitte === FRAGEN_STANDARD.ausschnitte &&
        r.grenzen.zeichen === FRAGEN_STANDARD.zeichen &&
        r.grenzen.dokument === FRAGEN_STANDARD.dokument
        ? null
        : r.grenzen,
    );
    return this.grenzen();
  }

  /** Für die Oberfläche: Gibt es ein Antwort-Paket? (Sonst kein Eingabefeld.) */
  async stand(): Promise<{ verfuegbar: boolean; paket: string | null; grenzen: FragenGrenzen }> {
    const p = this.anbieter?.paket() ?? null;
    return { verfuegbar: !!p, paket: p?.name ?? null, grenzen: await this.grenzen() };
  }

  /**
   * Ausschnitte zu einer Frage – nur aus Mappen, die der Fragende lesen darf. Reihenfolge: abwechselnd beste
   * Dokumente, passende Mappen (Angaben) und ähnliche Dokumente; je Dokument und je Mappe (Angaben) einmal.
   */
  async ausschnitte(
    z: Zugriff | undefined,
    frage: string,
    vorher: string[],
    g: FragenGrenzen,
    o: { kiGesperrt?: (typId: string) => boolean; bereich?: FrageBereichAufgeloest | null } = {},
  ): Promise<FrageAusschnitt[]> {
    const kiGesperrt = o.kiGesperrt ?? (() => false);
    const bereich = o.bereich ?? null;
    const woerter = frageWoerter([frage, ...vorher].join(' '));
    const typen = new Map((await this.repo().listeTypen()).map((t) => [t.id, t]));
    // Benutzer-Mappen gehen nie an ein Paket (wie bei Paketen allgemein); an ein KI-Paket nur zugelassene Mappentypen (#796).
    // Typen mit „In der allgemeinen Suche zeigen: nein“ (#1220, z. B. reine Auswahllisten) sind keine Quelle.
    const erlaubt = (typId: string) => {
      const t = typen.get(typId);
      return !!t && t.system !== 'benutzer' && inAllgemeinerSuche(t) && !kiGesperrt(typId);
    };
    // Bei einem einzelnen Dokument (#1553) dürfen mehr Ausschnitte desselben Dokuments mit (Grenze je Dokument).
    const anzahl = bereich?.dokument ? g.dokument : g.ausschnitte;
    const imBereich = bereich ? new Set(bereich.mappen) : null;
    const nur = bereich ? { nurMappen: bereich.mappen, ...(bereich.dokument ? { nurDokument: bereich.dokument } : {}) } : {};
    const f = await this.repo().fragenFundstellen({ woerter, lesen: z?.lesen ?? null, dokumente: anzahl * 2, mappen: anzahl, ...nur });
    const aehnlich = (await this.d.suche.aehnlicheZuText(z, frage, anzahl * 2, VEKTOR_MS).catch(() => [])).filter(
      (x) => !imBereich || (imBereich.has(x.mappeId) && (!bereich?.dokument || x.dokumentId === bereich.dokument)),
    );

    const je = Math.max(200, Math.min(AUSSCHNITT_MAX, Math.floor((g.zeichen / Math.max(1, anzahl)) * 1.5)));
    let dok: Kandidat[] = f.dokumente.map((x) => ({
      mappeId: x.mappeId,
      quelle: { art: 'dokument', id: x.id, name: x.name },
      text: async () => ausschnittUm(x.text, woerter, je),
    }));
    const mappenDaten = [...f.mappen];
    if (bereich && bereich.art !== 'sicht') dok = await this.ausDemBereich(bereich, mappenDaten, dok, { woerter, je, anzahl });
    const angaben: Kandidat[] = mappenDaten.map((m) => ({
      mappeId: m.id,
      quelle: { art: 'angaben' },
      text: () => this.angabenText(z, m, typen.get(m.typId), je, kiGesperrt),
    }));
    const volltexte = await this.repo().volltexte(aehnlich.map((x) => x.dokumentId).filter((id) => !f.dokumente.some((d) => d.id === id)));
    const namen = new Map<string, string>();
    for (const x of aehnlich)
      if (volltexte.has(x.dokumentId)) namen.set(x.dokumentId, (await this.repo().holeDokument(x.dokumentId))?.name ?? '');
    const aehnl: Kandidat[] = aehnlich
      .filter((x) => volltexte.has(x.dokumentId))
      .map((x) => ({
        mappeId: x.mappeId,
        quelle: { art: 'dokument', id: x.dokumentId, name: namen.get(x.dokumentId) ?? '' },
        text: async () => ausschnittUm(volltexte.get(x.dokumentId)!, woerter, je),
      }));

    // Mappen, die vorkommen, auf einmal laden (Titel, Typ) und noch einmal auf Lesbarkeit prüfen.
    const alle = [...dok, ...angaben, ...aehnl];
    const bezuege = await this.repo().bezuege([...new Set(alle.map((x) => x.mappeId))]);
    const lesbar = await this.d.rechtepruefung.lesbare(z, [...bezuege.keys()]);
    const erg: FrageAusschnitt[] = [];
    const gesehen = new Set<string>();
    let zeichen = 0;
    const listen = [dok, angaben, aehnl];
    for (let i = 0; erg.length < anzahl && zeichen < g.zeichen && listen.some((l) => i < l.length); i++) {
      for (const l of listen) {
        const k = l[i];
        if (!k || erg.length >= anzahl || zeichen >= g.zeichen) continue;
        const b = bezuege.get(k.mappeId);
        const schluessel = k.schluessel ?? (k.quelle.art === 'dokument' ? `d:${k.quelle.id}` : `m:${k.mappeId}`);
        if (imBereich && !imBereich.has(k.mappeId)) continue;
        if (!b || !lesbar.has(k.mappeId) || !erlaubt(b.typId) || gesehen.has(schluessel)) continue;
        gesehen.add(schluessel);
        let text = saeubere(await k.text());
        if (!text) continue;
        if (zeichen + text.length > g.zeichen) text = `${text.slice(0, Math.max(0, g.zeichen - zeichen)).trimEnd()} …`;
        zeichen += text.length;
        erg.push({
          nr: erg.length + 1,
          mappe: { id: k.mappeId, typId: b.typId, titel: b.titel },
          typ: typen.get(b.typId)?.name ?? '',
          quelle: k.quelle,
          text,
        });
      }
    }
    return erg;
  }

  /** Angaben einer Mappe als Text: Feld: Wert – ohne Passwortfelder; Verweise mit dem Titel, wenn lesbar. */
  private async angabenText(
    z: Zugriff | undefined,
    m: Mappe,
    t: Mappentyp | undefined,
    max: number,
    kiGesperrt: (typId: string) => boolean = () => false,
  ): Promise<string> {
    if (!t) return '';
    const zeilen: string[] = [];
    const ziele = t.felder
      .filter((f) => f.typ === 'referenz')
      .flatMap((f) =>
        Array.isArray(m.werte[f.key]) ? (m.werte[f.key] as string[]) : typeof m.werte[f.key] === 'string' ? [m.werte[f.key] as string] : [],
      );
    const lesbar = ziele.length ? await this.d.rechtepruefung.lesbare(z, ziele) : new Set<string>();
    // Titel verknüpfter Mappen auch nur aus Mappentypen, die an das (KI-)Paket dürfen (#796).
    if (lesbar.size) {
      const zt = await this.repo().typenVon([...lesbar]);
      for (const id of [...lesbar]) {
        const x = zt.get(id);
        if (!x || kiGesperrt(x)) lesbar.delete(id);
      }
    }
    const titel = ziele.length ? await this.repo().titelVon([...lesbar]) : new Map<string, string>();
    for (const f of t.felder) {
      const w = this.wertText(f, m.werte[f.key], (id) => (lesbar.has(id) ? (titel.get(id) ?? null) : null));
      if (w) zeilen.push(`${f.label}: ${w}`);
    }
    return ausschnittUm(zeilen.join('\n'), [], max);
  }

  private wertText(f: Feld, v: unknown, titel: (id: string) => string | null): string {
    if (v === null || v === undefined || v === '' || OHNE_TEXT.has(f.typ)) return '';
    if (NEUE_ARTEN.has(f.typ)) return neueArtText(f, v);
    if (typeof v === 'string' && v.startsWith('dms1$')) return '';
    switch (f.typ) {
      case 'referenz':
        return (Array.isArray(v) ? v : [v])
          .map((id) => titel(String(id)))
          .filter(Boolean)
          .join(', ');
      case 'janein':
        return v === true ? 'ja' : v === false ? 'nein' : '';
      case 'betrag': {
        const b = v as { betrag?: unknown; waehrung?: unknown };
        return typeof b?.betrag === 'number'
          ? `${zahlformat(gebietsschema(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(b.betrag)} ${String(b.waehrung ?? 'EUR')}`
          : '';
      }
      case 'auswahl':
        return Array.isArray(v) ? v.map(String).join(', ') : auswahlText(v);
      default:
        return typeof v === 'object' ? '' : String(v).slice(0, 2000);
    }
  }

  /**
   * In einer Mappe oder an einem Dokument (#1553) gehören ihre Angaben und Dokumente dazu, auch wenn kein Wort der Frage
   * darin vorkommt („Worum geht es hier?“) – dann der Anfang des Texts. Bei einem Dokument mehrere Stellen daraus.
   * Ergänzt `mappenDaten` und liefert die Dokument-Kandidaten.
   */
  private async ausDemBereich(
    bereich: FrageBereichAufgeloest,
    mappenDaten: Awaited<ReturnType<Repo['fragenFundstellen']>>['mappen'],
    dok: Kandidat[],
    o: { woerter: string[]; je: number; anzahl: number },
  ): Promise<Kandidat[]> {
    const [mappeId] = bereich.mappen;
    if (!mappenDaten.some((m) => m.id === mappeId)) {
      const m = await this.repo().holeMappe(mappeId);
      if (m) mappenDaten.push(m);
    }
    const dokumente = (await this.repo().dokumenteVon([mappeId])).filter((x) => !bereich.dokument || x.id === bereich.dokument);
    const texte = await this.repo().volltexte(dokumente.map((x) => x.id));
    if (bereich.dokument) {
      const x = dokumente[0];
      const text = x && texte.get(x.id);
      return text
        ? stellenIn(text, o.woerter, o.je, o.anzahl).map((s, i) => ({
            mappeId,
            quelle: { art: 'dokument', id: x.id, name: x.name },
            text: async () => s,
            schluessel: `d:${x.id}:${i}`,
          }))
        : [];
    }
    const neu = [...dok];
    for (const x of dokumente) {
      const text = texte.get(x.id);
      if (text && !neu.some((y) => y.quelle.art === 'dokument' && y.quelle.id === x.id))
        neu.push({ mappeId, quelle: { art: 'dokument', id: x.id, name: x.name }, text: async () => ausschnittUm(text, o.woerter, o.je) });
    }
    return neu;
  }

  /**
   * Bereich einer Frage auflösen (#1553) – vor dem ersten Schreiben, damit ein Fehler als normale Antwort kommt. Eine
   * Mappe oder ein Dokument nur, wenn der Fragende die Mappe lesen darf; eine Ansicht mit ihren Treffern wie in der
   * Liste (höchstens so viele wie bei der Auswahl, nur lesbare).
   */
  private async bereichAus(z: Zugriff, b: FrageBereich | null): Promise<FrageBereichAufgeloest | null> {
    if (!b) return null;
    const fehlt = () => new Fachfehler(404, t('meldungen.fragen.bereich-fehlt'));
    if (b.art === 'sicht') {
      const r = await this.d.sichten.trefferIds(z.ich, { sicht: b.id }, z).catch(() => {
        // Unbekannte oder nicht sichtbare Ansicht: wie „gibt es nicht“ (darunter), ohne zu verraten, welches von beiden.
        return null;
      });
      if (!r) throw fehlt();
      return { art: 'sicht', mappen: r.ids };
    }
    const mappeId = b.art === 'dokument' ? (await this.repo().holeDokument(b.id))?.mappeId : b.id;
    if (!mappeId || !(await this.d.rechtepruefung.lesbare(z, [mappeId])).has(mappeId)) throw fehlt();
    return b.art === 'dokument' ? { art: 'dokument', mappen: [mappeId], dokument: b.id } : { art: 'mappe', mappen: [mappeId] };
  }

  /**
   * Gefragt nur in einer Mappe oder einem Dokument, deren Mappentyp nicht an Dienste im Netz darf (#2404): nichts
   * hinausgeben und den Grund sagen – sonst ginge nur die Frage hinaus, und die Antwort klänge, als stünde dort nichts.
   */
  private async pruefeSperre(b: FrageBereichAufgeloest | null, gesperrt: (typId: string) => boolean, name: string): Promise<void> {
    if (!b || b.art === 'sicht') return;
    const typId = (await this.repo().typenVon(b.mappen)).get(b.mappen[0]);
    if (!typId || !gesperrt(typId)) return;
    const typ = (await this.repo().holeTyp(typId))?.name ?? '';
    throw new Fachfehler(409, t('meldungen.fragen.bereich-gesperrt', { typ, name }));
  }

  /**
   * Eine Frage beantworten: Zeilen (NDJSON) an `schreibe` – zuerst die Ausschnitte, dann Teile der Antwort, zum
   * Schluss die Antwort mit geprüften Quellen oder ein Fehler. Wirft nur vor dem ersten Schreiben (Fachfehler).
   */
  async frage(z: Zugriff, eingabe: unknown, schreibe: (z: FrageZeile) => void): Promise<void> {
    const e = (eingabe ?? {}) as { frage?: unknown; verlauf?: unknown; bereich?: unknown };
    const frage = typeof e.frage === 'string' ? saeubere(e.frage).slice(0, FRAGE_MAX) : '';
    if (!frage) throw new Fachfehler(422, t('meldungen.fragen.bitte-eine-frage-eingeben'));
    const paket = this.anbieter?.paket();
    if (!paket || !this.anbieter) throw new Fachfehler(409, t('meldungen.fragen.es-ist-kein-paket'));
    if (this.laufend.has(z.ich.id)) throw new Fachfehler(429, t('meldungen.fragen.deine-vorige-frage-laeuft'));
    if (this.laufend.size >= GLEICHZEITIG) throw new Fachfehler(429, t('meldungen.fragen.gerade-werden-schon-mehrere'));
    // Gleich nach der Prüfung eintragen, ohne dazwischen zu warten: Sonst kämen zwei fast gleichzeitige Fragen durch (#2460).
    this.laufend.add(z.ich.id);
    try {
      await this.beantworte(z, { frage, verlauf: e.verlauf, bereich: e.bereich }, { anbieter: this.anbieter, paket }, schreibe);
    } finally {
      this.laufend.delete(z.ich.id);
    }
  }

  /** Eine zugelassene Frage: Bereich und Sperren prüfen, Ausschnitte suchen, das Paket fragen. */
  private async beantworte(
    z: Zugriff,
    e: { frage: string; verlauf: unknown; bereich: unknown },
    { anbieter, paket }: { anbieter: AntwortAnbieter; paket: { id: string; name: string } },
    schreibe: (z: FrageZeile) => void,
  ): Promise<void> {
    const { frage } = e;
    const bereich = await this.bereichAus(z, liesBereich(e.bereich));
    const kiGesperrt = await this.d.ki.kiSperreFuer(paket.id);
    await this.pruefeSperre(bereich, kiGesperrt, paket.name);
    const imBereich = bereichFeld(bereich);
    // Monatsbudget mit harter Grenze (#565): gleich sagen, bis wann die KI-Funktionen pausieren – vor den Ausschnitten.
    await extern.pruefePause(paket.id);
    const start = Date.now();
    let ausschnitte: FrageAusschnitt[] = [];
    let geschrieben = false;
    try {
      const verlauf = liesVerlauf(e.verlauf);
      const g = await this.grenzen();
      const vorige = verlauf
        .filter((v) => v.rolle === 'frage')
        .slice(-1)
        .map((v) => v.text);
      ausschnitte = await this.ausschnitte(z, frage, vorige, g, { kiGesperrt, bereich });
      const mappen = new Set(ausschnitte.map((a) => a.mappe.id)).size;
      schreibe({ art: 'ausschnitte', ausschnitte, mappen, ...imBereich });
      geschrieben = true;
      const r = await anbieter.antworte(
        paket.id,
        {
          frage,
          verlauf,
          hinweis: kiHinweisFuer(imBereich.bereich ?? null),
          sprache: 'de',
          // Gefragt nur in einer Mappe, einem Dokument oder einer Ansicht (#1553); fehlt es, die ganze Ablage.
          ...imBereich,
          // Für das Paket: die Ausschnitte einzeln und – als Daten gekennzeichnet – fertig als Text.
          ausschnitte: ausschnitte.map((a) => ({
            nr: a.nr,
            mappe: a.mappe.titel,
            typ: a.typ,
            quelle: a.quelle.art === 'dokument' ? a.quelle.name : t('meldungen.fragen.angaben-der-mappe'),
            text: a.text,
          })),
          ausschnitte_text: ausschnitteAlsText(ausschnitte),
        },
        (t) => schreibe({ art: 'teil', text: t }),
      );
      const a = liesAntwort(
        r.text,
        ausschnitte.map((x) => x.nr),
      );
      if (a.fehler) throw new Error(a.fehler);
      // Quellen: nur gegebene Ausschnitte, noch einmal auf Lesbarkeit geprüft (die Rechte können sich geändert haben).
      const jeMappe = new Map<string, number[]>();
      for (const n of a.quellen) {
        const x = ausschnitte.find((y) => y.nr === n)!;
        jeMappe.set(x.mappe.id, [...(jeMappe.get(x.mappe.id) ?? []), n]);
      }
      const ok = await this.d.rechtepruefung.lesbare(z, [...jeMappe.keys()]);
      const quellen = [...jeMappe]
        .filter(([id]) => ok.has(id))
        .map(([id, nr]) => {
          const m = ausschnitte.find((y) => y.mappe.id === id)!.mappe;
          return { id, typId: m.typId, titel: m.titel, nr };
        });
      // Hat das Paket für den Dienst gekürzt (#564), sieht der Fragende das: welche Ausschnitte hingingen, ob Chat wegfiel.
      // Messpanel (#565): Der Kopf mit Server-Timing ging vor der Antwort – die Zeiten des KI-Dienstes stehen hier.
      const ext = externDerAnfrage();
      schreibe({
        art: 'fertig',
        text: a.text || t('meldungen.fragen.das-paket-hat-keine'),
        quellen,
        ms: Date.now() - start,
        ...(a.gekuerzt ? { gekuerzt: a.gekuerzt } : {}),
        ...(ext ? { extern: ext } : {}),
      });
      log.info('Frage an die Ablage gestellt', {
        von: z.ich.id,
        paket: paket.id,
        ausschnitte: ausschnitte.length,
        mappen,
        ...imBereich,
        quellen: quellen.length,
        ms: Date.now() - start,
        ...(a.gekuerzt ? { geschickt: a.gekuerzt.geschickt.length, verlaufWeg: a.gekuerzt.verlauf } : {}),
      });
    } catch (x) {
      if (!geschrieben) throw x;
      log.warn('Frage an die Ablage nicht beantwortet', {
        von: z.ich.id,
        paket: paket.id,
        ausschnitte: ausschnitte.length,
        ms: Date.now() - start,
        fehler: (x as Error).message.slice(0, 300),
      });
      const ext = externDerAnfrage();
      schreibe({
        art: 'fehler',
        text: t('meldungen.fragen.keine-antwort', { message: (x as Error).message }),
        ...(ext ? { extern: ext } : {}),
      });
    }
  }
}

/** Feld `bereich` für Zeile, Paket und Protokoll (#1553): leer, wenn in der ganzen Ablage gefragt wird. */
const bereichFeld = (b: FrageBereichAufgeloest | null): { bereich?: FrageBereichArt } => (b ? { bereich: b.art } : {});

/**
 * Mehrere Stellen aus einem Dokument (#1553): der Text in Stücke von `laenge` Zeichen; die mit den meisten Wörtern der
 * Frage, höchstens `anzahl`, in der Reihenfolge des Dokuments. Ohne Treffer der Anfang.
 */
export function stellenIn(text: string, woerter: string[], laenge: number, anzahl: number): string[] {
  const t = saeubere(text);
  if (t.length <= laenge) return t ? [t] : [];
  const stuecke: Array<{ i: number; s: string; n: number }> = [];
  for (let i = 0, nr = 0; i < t.length; i += laenge, nr++) {
    const s = t.slice(i, i + laenge);
    const klein = s.toLowerCase();
    stuecke.push({ i: nr, s, n: woerter.reduce((a, w) => a + klein.split(w).length - 1, 0) });
  }
  return [...stuecke]
    .sort((a, b) => b.n - a.n || a.i - b.i)
    .slice(0, anzahl)
    .sort((a, b) => a.i - b.i)
    .map((x) => `${x.i > 0 ? '… ' : ''}${x.s.trim()}${x.i < stuecke.length - 1 ? ' …' : ''}`);
}

const NEUE_ARTEN = new Set<Feld['typ']>(['zeitraum', 'prozent']);
/** Nie als Text an die Frage: Passwörter; zusammengesetzte Felder (#1050) stehen schon in ihren Teilen – und ihr Schlüssel enthält Kennungen statt Titel. */
const OHNE_TEXT = new Set<Feld['typ']>(['passwort', 'zusammengesetzt']);
/** Zeitraum und Prozent (#1035) lesbar: „3 Monate“, „19 %“. */
function neueArtText(f: Feld, v: unknown): string {
  if (f.typ === 'zeitraum') return istZeitraum(v) ? zeitraumText(v) : '';
  return typeof v === 'number' ? prozentText(v, f.nachkomma) : '';
}
