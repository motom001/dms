/**
 * Archiv (#1074 aus dienst.ts): Archivnummern am Dokument (#345) mit Kreis und Aufkleberbogen, Archivmodus der Mappen
 * (#212: Frist, „darf weg“, Vorschau beim Einschalten) und „Alle Dateien prüfen“. Schicht 2.
 */
import { createHash } from 'node:crypto';
import {
  type Aufbewahrung,
  datumText,
  fristAngabe,
  fristBis,
  fristFeld,
  fristNachEinstellung,
  fristNeu,
  fristOffen,
  inFrist,
  JAHRE_MAX,
  laeuftNochNicht,
  mappeGesperrt,
} from '../../../shared/src/archiv';
import { archivStand, fristText, GRUND_TEXT_MAX } from '../../../shared/src/loeschprotokoll';
import type { Auftrag, Fortschritt, PhasenPlan } from '../../../shared/src/auftrag';
import type { Dokument } from '../../../shared/src/model';
import { nummernbereichFeld, ohneAblageort, schreibeNummernbereich } from '../../../shared/src/nummernbereich';
import { datumIn, naechste, naechsteNummern, type Nummernkreis } from '../../../shared/src/nummernkreis';
import { Fachfehler } from '../grundlagen/fehler';
import type { Kern, Zugriff } from '../kern';
import { ARCHIV_KREIS, bereinigeTyp } from '../mappentypen';
import { protokoll } from '../protokoll/protokoll';
import { istUuid, type Repo } from '../repo';
import { t } from '../sprache/sprache';
import type { ZugriffDienst } from '../zugriff';
import { orteMitBereich } from './ablageorte';
import type { MappenHistorie } from './historie';
import { nachweis } from '../protokoll/nachweisjournal';

/** Barcode-Präfix der Archivnummern (#345); der Kreis: ARCHIV_KREIS (mappentypen/nummernkreise.ts). */
export const ARCHIV_PRAEFIX = 'DMS-ASN:';
/** Eingabe → Archivnummer (Präfix aus dem Barcode weg, ohne Rand); leer → null. */
export function archivnummerAus(v: unknown): string | null {
  const t = String(v ?? '')
    .trim()
    .replace(/^DMS-ASN:/i, '')
    .trim();
  return t || null;
}

/** Stand eines (unterbrochenen) Laufs von „Alle Dateien prüfen“ (#1316): zuletzt geprüfter Prüfwert und Befunde. */
export interface DateienPruefstand {
  ab: string | null;
  abweichungen: Array<{ sha256: string; grund: string }>;
  fehlend: string[];
}
/** Zeitplan-Lauf (#1316): fortsetzen, drosseln, Stand merken, abbrechbar, nach dem Ende aufräumen. */
export interface DateienPruefOptionen {
  stand?: DateienPruefstand;
  drossel?: () => Promise<void>;
  merke?: (stand: DateienPruefstand, geprueft: number, dateien: number) => Promise<void>;
  /** Nach Zeitplan: abbrechbar, und so im letzten Ergebnis vermerkt. */
  zeitplan?: boolean;
  fertig?: () => Promise<void>;
}
/**
 * Letztes vollständiges Ergebnis (#1316, von Hand oder nach Zeitplan): mit Befund ein Hinweis auf der Startseite der
 * Werkbank und in der täglichen Zusammenfassung; ein Lauf ohne Befund nimmt ihn wieder weg.
 */
export interface DateienPruefergebnis {
  am: string;
  dateien: number;
  abweichungen: number;
  fehlend: number;
  zeitplan: boolean;
}
const ERGEBNIS = 'dateien_pruefen_ergebnis';
export async function liesDateienErgebnis(e: { lies(k: string): Promise<unknown> } | undefined): Promise<DateienPruefergebnis | null> {
  const v = e ? ((await e.lies(ERGEBNIS)) as DateienPruefergebnis | null) : null;
  return v && typeof v.am === 'string' ? v : null;
}
/** So oft (je so viele Dateien) hält ein Zeitplan-Lauf seinen Stand fest. */
const MERKEN_JE = 25;

/** Etikettenformat des Aufkleberbogens (Schlüssel von ETIKETTEN in aufkleber.ts). */
type Etikett = string;

/** Was das Archiv außer Kern und Rechteprüfung braucht – vom Dienst hereingereicht. */
export interface MappenArchivAnschluss {
  /** Aufkleberbogen (#345; aufkleber.ts, gezeichnet in der PDF-Stelle). */
  aufkleber: {
    ETIKETTEN: Record<Etikett, { spalten: number; zeilen: number }>;
    aufkleberPdf(nummern: string[], etikett: Etikett, start: number, praefix: string): Promise<Buffer>;
  };
  /** Aufträge im Hintergrund (auftrag.ts). */
  auftraege: {
    starte(
      art: string,
      titel: string,
      arbeit: (fortschritt: Fortschritt, signal?: AbortSignal) => Promise<unknown>,
      phasen?: PhasenPlan[],
      opt?: { abbrechbar?: boolean },
    ): Auftrag;
  };
  /** Fehlende Dateien für den Hinweis der Übersicht merken (#877; Dokumente, noch im Dienst). */
  schreibeFehlendeDateien(shas: string[]): Promise<unknown>;
}

export class MappenArchiv {
  constructor(
    private readonly kern: Kern,
    private readonly rechtepruefung: ZugriffDienst,
    private readonly historie: MappenHistorie,
    private readonly anschluss: MappenArchivAnschluss,
  ) {}

  private get repo(): Repo {
    return this.kern.repo;
  }
  private get dateien() {
    return this.kern.dateien;
  }
  private get auftraege() {
    return this.anschluss.auftraege;
  }
  private lesbare(...a: Parameters<ZugriffDienst['lesbare']>) {
    return this.rechtepruefung.lesbare(...a);
  }
  private notiere(...a: Parameters<MappenHistorie['notiere']>) {
    return this.historie.notiere(...a);
  }
  private schreibeFehlendeDateien(shas: string[]) {
    return this.anschluss.schreibeFehlendeDateien(shas);
  }

  /* ---------- Archivnummer (#345) ---------- */

  /** Der Nummernkreis der Archivnummern; entsteht beim ersten Gebrauch („A-000001“), Muster in der Werkbank änderbar. */
  async archivKreis(): Promise<Nummernkreis> {
    const da = (await this.repo.listeNummernkreise()).find((k) => k.schluessel === ARCHIV_KREIS);
    return da ?? this.repo.speichereNummernkreis({ schluessel: ARCHIV_KREIS, name: 'Archivnummer', muster: 'A-{zaehler:6}', start: 1 });
  }

  /** Archivnummer am Dokument setzen oder entfernen (leer); eindeutig je Haushalt. */
  async setzeArchivnummer(id: string, eingabe: unknown, von: string | null): Promise<Dokument> {
    const d = await this.repo.holeDokument(id);
    if (!d) throw new Fachfehler(404, t('meldungen.dienst.dieses-dokument-gibt-es'));
    const nr = archivnummerAus(eingabe);
    if (nr && nr.length > 40) throw new Fachfehler(422, t('meldungen.dienst.die-archivnummer-ist-zu'));
    if (nr && /\s/.test(nr)) throw new Fachfehler(422, t('meldungen.dienst.die-archivnummer-darf-keine'));
    if ((d.archivnummer ?? null) === nr) return d;
    if (!(await this.repo.setzeArchivnummer(id, nr))) {
      throw new Fachfehler(409, t('meldungen.dienst.die-archivnummer-hat-schon', { nr: String(nr) }));
    }
    await this.notiere(d.mappeId, von, 'archivnummer', {
      dokument: d.name,
      text: nr ? `${d.name}: ${nr}` : `${d.name}: entfernt`,
      alt: d.archivnummer ?? null,
      neu: nr,
    });
    protokoll
      .modul('dokumente')
      .info(nr ? 'Archivnummer gesetzt' : 'Archivnummer entfernt', { id, nr, vorher: d.archivnummer ?? undefined });
    return (await this.repo.holeDokument(id))!;
  }

  /** Dokument zu einer Archivnummer (auch mit Präfix aus dem Barcode); nur, wenn die Mappe lesbar ist. */
  async findeArchivnummer(eingabe: unknown, z?: Zugriff) {
    const nr = archivnummerAus(eingabe);
    const d = nr ? await this.repo.findeArchivnummer(nr) : undefined;
    const m = d ? await this.repo.holeMappe(d.mappeId) : undefined;
    if (!d || !m || !(await this.lesbare(z, [m.id])).has(m.id))
      throw new Fachfehler(404, t('meldungen.dienst.zur-archivnummer-gibt-es', { wert: nr ?? '' }));
    return { dokument: d, mappeId: m.id, typId: m.typId, titel: m.titel ?? '' };
  }

  /** Kreis und Anzahl eines Aufkleberbogens (#345, #2283); ohne `kreis` der Kreis der Archivnummern. */
  private async aufkleberKreis(e: Record<string, unknown>): Promise<{ kreis: Nummernkreis; anzahl: number }> {
    const anzahl = Number(e.anzahl ?? 0);
    if (!Number.isInteger(anzahl) || anzahl < 1 || anzahl > 500) throw new Fachfehler(422, t('meldungen.dienst.bitte-1-bis-500'));
    const archiv = await this.archivKreis();
    const schluessel = typeof e.kreis === 'string' && e.kreis ? e.kreis : ARCHIV_KREIS;
    const kreis = schluessel === ARCHIV_KREIS ? archiv : (await this.repo.listeNummernkreise()).find((k) => k.schluessel === schluessel);
    if (!kreis) throw new Fachfehler(404, t('meldungen.dienst.diesen-nummernkreis-gibt-es'));
    // Nur Nummern, die als Archivnummer gelten (setzeArchivnummer) und die der Barcode kann.
    if (!/^[!-~]{1,40}$/.test(naechste(kreis, datumIn(new Date())).nummer))
      throw new Fachfehler(422, t('meldungen.dienst.aufkleber-nummer-ungeeignet', { name: kreis.name }));
    return { kreis, anzahl };
  }

  /**
   * Was der nächste Aufkleberbogen enthält (#2283), ohne Nummern zu verbrauchen – und ob sie über das Ende eines
   * Ablageorts hinausgehen: dann mit dem, was ein neuer Ablageort dafür braucht.
   */
  async aufkleberVorschau(eingabe: unknown, z?: Zugriff) {
    const { kreis, anzahl } = await this.aufkleberKreis((eingabe ?? {}) as Record<string, unknown>);
    const nummern = naechsteNummern(kreis, anzahl, datumIn(new Date()));
    const letzte = nummern[nummern.length - 1];
    const offen = ohneAblageort(nummern, await orteMitBereich(this.repo), kreis);
    if (!offen) return { erste: nummern[0], letzte, ohneAblageort: null };
    const typ = (await this.repo.holeMappe(offen.ort.mappeId))?.typId;
    const feld = nummernbereichFeld(typ ? await this.repo.holeTyp(typ) : undefined);
    const lesbar = (await this.lesbare(z, [offen.ort.mappeId])).has(offen.ort.mappeId);
    return {
      erste: nummern[0],
      letzte,
      ohneAblageort: {
        ab: offen.ab,
        anzahl: offen.anzahl,
        bis: offen.ort.bereich.bis!,
        ...(lesbar ? { ort: { mappeId: offen.ort.mappeId, titel: offen.ort.titel } } : {}),
        ...(typ && feld
          ? { neu: { typId: typ, werte: { [feld.key]: schreibeNummernbereich({ kreis: kreis.schluessel, von: offen.ab, bis: letzte }) } } }
          : {}),
      },
    };
  }

  /**
   * Aufkleberbogen (#345): `anzahl` neue Nummern aus dem Kreis „Archivnummer“ (oder dem gewählten, #2283) ziehen –
   * gedruckte Nummern gelten als vergeben – und als PDF für das gewählte Etikettenformat ab Feld `start`.
   */
  async archivAufkleber(eingabe: unknown, von: string) {
    const { ETIKETTEN, aufkleberPdf } = this.anschluss.aufkleber;
    const e = (eingabe ?? {}) as Record<string, unknown>;
    const etikett = String(e.etikett ?? '48x25') as Etikett;
    const start = Number(e.start ?? 1);
    if (!(etikett in ETIKETTEN)) throw new Fachfehler(422, t('meldungen.dienst.unbekanntes-etikettenformat'));
    const f = ETIKETTEN[etikett];
    const { kreis, anzahl } = await this.aufkleberKreis(e);
    if (!Number.isInteger(start) || start < 1 || start > f.spalten * f.zeilen)
      throw new Fachfehler(422, t('meldungen.dienst.das-startfeld-muss-zwischen', { wert: f.spalten * f.zeilen }));
    const nummern = await this.repo.zieheNummern(kreis.schluessel, anzahl, new Date());
    const pdf = await aufkleberPdf(nummern, etikett, start, ARCHIV_PRAEFIX);
    protokoll
      .modul('werkbank')
      .info('Aufkleber mit Archivnummern erzeugt', { von, anzahl, erste: nummern[0], letzte: nummern[nummern.length - 1], etikett });
    return { pdf, erste: nummern[0], letzte: nummern[nummern.length - 1] };
  }

  /* ---------- Archivmodus (#212) ---------- */

  async pruefeArchivDokument(mappeId: string, was: string) {
    const m = await this.repo.holeMappe(mappeId);
    const typ = m ? await this.repo.holeTyp(m.typId) : undefined;
    if (m && fristOffen(m))
      throw new Fachfehler(409, t('meldungen.dienst.aufbewahrungspflicht-offen-dokumente', { feld: fristFeld(m, typ), was }), {
        aufbewahrenBis: null,
      });
    const bis = m ? fristBis(m) : null;
    if (inFrist(bis))
      throw new Fachfehler(409, t('meldungen.dienst.aufbewahrungspflicht-bis-dokumente', { datumText: datumText(bis!), was }), {
        aufbewahrenBis: bis,
      });
  }

  /**
   * Vorschau beim Einschalten: wie viele Mappen betroffen, wie viele schon „darf weg“ – und bei wie vielen das Stichtag-Feld
   * leer ist (#1051: ab Anlagedatum oder „läuft noch nicht ab“).
   */
  async archivVorschau(typId: string, e: unknown) {
    const typ = istUuid(typId) ? await this.repo.holeTyp(typId) : undefined;
    const archiv = bereinigeTyp({ felder: typ?.felder ?? [], archiv: e }).archiv;
    if (!archiv) throw new Fachfehler(422, t('meldungen.dienst.bitte-eine-frist-von', { JAHRE_MAX }));
    const mappen = typ ? await this.repo.listeMappen(typ.id) : [];
    const stichtagLeer = archiv.stichtag
      ? mappen.filter((m) => laeuftNochNicht({ ...archiv, leererStichtag: 'laeuftNicht' }, m)).length
      : 0;
    return {
      mappen: mappen.length,
      darfWeg: mappen.filter((m) => !mappeGesperrt({ aufbewahrung: fristNachEinstellung(archiv, m) })).length,
      stichtagLeer,
    };
  }

  /** „Darf weg“: Mappen, deren Frist abgelaufen ist. Gelöscht wird nichts automatisch. */
  async darfWeg() {
    const erg: Array<{ id: string; typId: string; typ: string; titel: string; aufbewahrenBis: string }> = [];
    for (const t of await this.repo.listeTypen()) {
      for (const m of await this.repo.listeMappen(t.id)) {
        const bis = fristBis(m);
        if (bis && !inFrist(bis)) erg.push({ id: m.id, typId: t.id, typ: t.name, titel: m.titel ?? '', aufbewahrenBis: bis });
      }
    }
    return erg.sort((a, b) => a.aufbewahrenBis.localeCompare(b.aufbewahrenBis) || a.titel.localeCompare(b.titel, 'de'));
  }

  /* ---------- Frist aufheben (#2594) ---------- */

  /** Vor dem Aufheben: die Frist dieser Mappe und die, die sie nach der heutigen Einstellung des Mappentyps bekäme. */
  async fristVorschau(z: Zugriff, id: string) {
    const m = await this.rechtepruefung.pruefeRecht(z, id, 'R');
    const typ = await this.repo.holeTyp(m.typId);
    return { frist: fristAngabe(m), neu: fristAngabe({ aufbewahrung: fristNeu(typ?.archiv, m) }) };
  }

  /**
   * Frist einer Mappe aufheben – oder (`neu`) so setzen, wie sie nach der heutigen Einstellung wäre. Nur „Gesamte
   * Verwaltung“ mit frischer Anmeldung (verwaltungsbereiche.ts), mit Begründung und dauerhaftem Eintrag im Löschprotokoll.
   */
  async fristAufheben(z: Zugriff, e: Record<string, unknown>, von: string) {
    const anlass = this.begruendung(e.grund);
    const neuRechnen = e.art === 'neu';
    if (!neuRechnen && e.art !== 'aufheben') throw new Fachfehler(422, t('meldungen.dienst.frist-art-unbekannt'));
    return this.kern.inEinemZug(async () => {
      const m = await this.rechtepruefung.pruefeRecht(z, String(e.mappeId ?? ''), 'R');
      const typ = await this.repo.holeTyp(m.typId);
      const vorher = fristAngabe(m);
      if (vorher === null) throw new Fachfehler(409, t('meldungen.dienst.frist-keine-da'));
      const neu: Aufbewahrung | null = neuRechnen ? fristNeu(typ?.archiv, m) : { ...m.aufbewahrung!, aufgehoben: new Date().toISOString() };
      const nachher = fristAngabe({ aufbewahrung: neu });
      if (nachher === vorher) throw new Fachfehler(409, t('meldungen.dienst.frist-schon-richtig'));
      await this.repo.setzeAufbewahrung([{ id: m.id, aufbewahrung: neu }]);
      const lp = this.kern.loeschprotokoll;
      await lp.schreibe([lp.fristEintrag(m, typ, neuRechnen ? 'neuberechnet' : 'aufgehoben', neu)], await lp.kontext(von, anlass));
      await this.notiere(m.id, von, 'geaendert', {
        aenderungen: [
          { feld: '_aufbewahrenBis', label: t('meldungen.dienst.aufbewahren-bis'), alt: fristText(vorher), neu: fristText(nachher) },
        ],
        text: t('meldungen.dienst.frist-geaendert-weil', { grund: anlass.text }),
      });
      return { frist: nachher };
    });
  }

  /** Mappen eines Typs, deren Frist anders endet als nach der heutigen Einstellung – auch im Papierkorb, ohne die aufgehobenen. */
  private async abweichende(typId: string) {
    const typ = istUuid(typId) ? await this.repo.holeTyp(typId) : undefined;
    if (!typ) throw new Fachfehler(404, t('meldungen.dienst.diesen-mappentyp-gibt-es'));
    const alle = [...(await this.repo.listeMappen(typ.id)), ...(await this.repo.papierkorb()).filter((x) => x.typId === typ.id)];
    const liste = alle
      .filter((m) => !m.aufbewahrung?.aufgehoben)
      .map((m) => ({ id: m.id, vorher: fristAngabe(m), aufbewahrung: fristNeu(typ.archiv, m) }))
      .filter((x) => x.vorher !== fristAngabe(x));
    return { typ, liste };
  }

  /** Bei wie vielen Mappen dieses Typs die Frist von der heutigen Einstellung abweicht. */
  async fristenAbweichend(typId: string) {
    return { mappen: (await this.abweichende(typId)).liste.length };
  }

  /** Fristen aller Mappen eines Typs nach der heutigen Einstellung neu berechnen – etwa, wenn sie versehentlich galt. */
  async fristenAngleichen(e: Record<string, unknown>, von: string) {
    const anlass = this.begruendung(e.grund);
    return this.kern.inEinemZug(async () => {
      const { typ, liste } = await this.abweichende(String(e.typId ?? ''));
      if (!liste.length) throw new Fachfehler(409, t('meldungen.dienst.fristen-schon-richtig'));
      await this.repo.setzeAufbewahrung(liste);
      const lp = this.kern.loeschprotokoll;
      await lp.schreibe([lp.typEintrag(typ, 'frist', { nachher: archivStand(typ), mappen: liste.length })], await lp.kontext(von, anlass));
      protokoll.modul('werkbank').warn('Aufbewahrungsfristen neu berechnet', { typ: typ.name, mappen: liste.length, von });
      return { mappen: liste.length };
    });
  }

  /** Warum eine Frist geändert wird – Pflicht, steht im Löschprotokoll. */
  private begruendung(v: unknown) {
    const text = typeof v === 'string' ? v.trim() : '';
    if (!text) throw new Fachfehler(422, t('meldungen.dienst.frist-begruendung-fehlt'));
    if (text.length > GRUND_TEXT_MAX) throw new Fachfehler(422, t('meldungen.dienst.frist-begruendung-lang', { max: GRUND_TEXT_MAX }));
    return { grund: 'sonstiges' as const, text };
  }

  /**
   * Integrität (#212): jede Datei gegen ihren Prüfwert; als Auftrag im Hintergrund. Mit Zeitplan (#1316) zusätzlich:
   * `stand` setzt einen unterbrochenen Lauf fort (Prüfwerte sortiert, weiter nach `ab`), `drossel` bremst vor jeder
   * Datei, `merke` hält den Stand fest, und der Auftrag ist abbrechbar.
   */
  pruefeDateien(von: string, opt: DateienPruefOptionen = {}) {
    return this.auftraege.starte(
      'dateien-pruefen',
      'Alle Dateien prüfen',
      async (fortschritt, signal) => {
        const alle = await this.repo.alleDateien();
        const shas = [...new Set(alle.map((x) => x.sha256))].sort();
        const st: DateienPruefstand = opt.stand ?? { ab: null, abweichungen: [], fehlend: [] };
        let i = st.ab ? shas.findIndex((x) => x > st.ab!) : 0;
        if (i < 0) i = shas.length;
        let abgebrochen = false;
        for (; i < shas.length; i++) {
          if (signal?.aborted) {
            abgebrochen = true;
            break;
          }
          await opt.drossel?.();
          const sha = shas[i];
          const grund = await this.pruefeDatei(sha);
          if (grund) st.abweichungen.push({ sha256: sha, grund });
          if (grund === t('meldungen.dienst.datei-fehlt')) st.fehlend.push(sha);
          st.ab = sha;
          fortschritt(i + 1, shas.length);
          if (opt.merke && (i + 1) % MERKEN_JE === 0) await opt.merke(st, i + 1, shas.length);
        }
        const abweichungen = st.abweichungen.map((a) => ({ ...a, dokumente: alle.filter((x) => x.sha256 === a.sha256) }));
        if (abgebrochen) {
          protokoll.modul('werkbank').info('Dateien prüfen: abgebrochen', { von, geprueft: i, dateien: shas.length });
          return { dateien: shas.length, geprueft: i, abweichungen, abgebrochen: true };
        }
        // Hinweis der Übersicht (#877): Die Prüfung kennt jetzt alle fehlenden Dateien.
        await this.schreibeFehlendeDateien(st.fehlend).catch(() => {});
        const log = protokoll.modul('werkbank');
        if (abweichungen.length)
          log.error('Dateien prüfen: Abweichungen gefunden', {
            von,
            dateien: shas.length,
            abweichungen: abweichungen.length,
            erste: abweichungen[0].dokumente[0]?.name,
          });
        else log.info('Dateien prüfen: alle in Ordnung', { von, dateien: shas.length });
        // Nachweise (#1053): Lauf mit Befund (Anzahl), ohne Dateinamen.
        void nachweis('unveraenderbarkeit.pruefung', {
          dateien: shas.length,
          abweichungen: abweichungen.length,
          fehlend: st.fehlend.length,
          von,
        });
        const ergebnis: DateienPruefergebnis = {
          am: new Date().toISOString(),
          dateien: shas.length,
          abweichungen: abweichungen.length,
          fehlend: st.fehlend.length,
          zeitplan: !!opt.zeitplan,
        };
        await this.kern.einstellungen?.schreibe(ERGEBNIS, ergebnis);
        await opt.fertig?.();
        return { dateien: shas.length, abweichungen };
      },
      [{ key: 'dateien', name: 'Dateien prüfen', einheit: 'Dateien' }],
      { abbrechbar: !!opt.zeitplan },
    );
  }

  /** Eine Datei gegen ihren Prüfwert: null = in Ordnung, sonst der Grund. */
  private async pruefeDatei(sha: string): Promise<string | null> {
    try {
      const s = await this.dateien.lies(sha);
      const h = createHash('sha256');
      if (Buffer.isBuffer(s)) h.update(s);
      else for await (const teil of s) h.update(teil as Buffer);
      return h.digest('hex') !== sha ? t('meldungen.dienst.inhalt-veraendert') : null;
    } catch {
      return t('meldungen.dienst.datei-fehlt');
    }
  }
}
