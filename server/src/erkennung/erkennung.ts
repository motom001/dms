/**
 * Erkennung im Kern (#336): Vorschläge beim Zuordnen von Post – Absender, Angaben und Zielmappe.
 *
 * Läuft auf das interne Ereignis „Volltext fertig“ (nicht auf das Ende der eingebauten Texterkennung),
 * damit es auch mit einer Texterkennung als Paket (#458) läuft. Gerechnet wird einmal je Post, das
 * Ergebnis liegt an der Post (Tabelle erkennungen). Gespeichert sind nur Ids und Begründungen; beim
 * Lesen sieht jeder nur die Mappen, die er lesen darf. Die Muster stehen in shared/src/erkennung/.
 *
 * #1278: aufgeteilt, die Tür bleibt hier – die Klasse ist eine Kette ErkennungBasis (erkennung-basis.ts) →
 * ErkennungPositionen (erkennung-positionen.ts) → ErkennungAbgleich (erkennung-abgleich.ts) → ErkennungPost
 * (erkennung-post.ts) → Erkennung; Typen und Hilfen in erkennung-hilfen.ts.
 */
import { dokumentabgleichVorschlaege } from './dokumentabgleich';
import { ErkennungPost } from './erkennung-post';
import type { ErkennungDienst } from './erkennung-basis';
import type { Repo } from '../repo';
import type { Einstellungen } from '../einstellungen/einstellungen';
import { Klassifizierung } from './klassifizierung';
import { Gelerntes } from './gelerntes';
import { Korrekturen } from './korrekturen';
import { Selbsttest } from './selbsttest';
import { PostDiagnose } from './postdiagnose';
import {
  type ErkennAnbieter,
  type PostErkennung,
  type ErkennungAntwort,
  type TypVorschlaege,
  TEXT_MAX,
  log,
  ohneFremdeFundstellen,
  ausstellerAus,
} from './erkennung-hilfen';
import { t } from '../sprache/sprache';
import type { Zugriff } from '../kern';
import { Fachfehler } from '../grundlagen/fehler';
import { leise } from '../protokoll/protokoll';
import { auswahlText, type Mappentyp, type Mappe, type MappenBezug, POST_RICHTUNG, POST_STAND, zieleVon } from '../../../shared/src/model';
import { mitSteckbrief, steckbriefFund } from '../../../shared/src/steckbriefe';
import {
  schemaFuer,
  findeAngaben,
  ENGINE_EINGEBAUT,
  pruefeAntwort,
  pruefeVorschlaege,
  vorschlaegeAus,
  type Vorschlag,
  eigenerAussteller,
  fuellfelder,
  wendeGutschriftAn,
  positionenAusText,
  ohnePatientenzeilen,
  type Stammdatenhinweis,
} from '../../../shared/src/erkennung';
import { type ERechnung, erechnungText, vorschlaegeAusERechnung, textRechnung } from '../../../shared/src/erechnung';
import { ohneErkennung } from '../../../shared/src/anlagen';
import { kenntAufbau } from '../mappentypen';
import { Vorberechnung } from './vorberechnung';
import { FehlendePakete } from './fehlendes-paket';
import { istXmlDatei } from './erechnung';
import { DokumentCodes, giroVorschlaege } from './codes';
import { Zugehoerigkeit } from './gehoert-zu';
import { Erledigen } from './erledigen';
import { ohneRueckfrageJeTyp, type OhneRueckfrage } from '../../../shared/src/ohne-rueckfrage';
import { liesSelbsttest, SELBSTTEST_EINSTELLUNG } from '../../../shared/src/selbsttest';
import { dokumentnamen } from './dokumentnamen';
import { stammdatenFuerZiel, stammdatenHinweise } from './stammdaten';
import { pruefeZaehlerstaende } from './zaehlerstand';
import { ablageortVorschlaege } from '../mappen';

export { sichereZuordnung, type PostErkennung } from './erkennung-hilfen';

export class Erkennung extends ErkennungPost {
  constructor(
    protected d: ErkennungDienst,
    protected repo: () => Repo,
    protected einst: () => Einstellungen | undefined = () => undefined,
  ) {
    super();
    this.gelerntes = new Gelerntes(einst, repo, d);
    this.fehlendePakete = new FehlendePakete(repo, einst);
    this.klassifizierung = new Klassifizierung(d, this, repo, this.gelerntes, this.fehlendePakete);
    this.vorberechnung = new Vorberechnung(
      {
        klassifiziere: (e, z, o) => this.klassifizierung.klassifiziere(e, z, o),
        fuerTyp: (typId, e, z, o) => this.fuerTyp(typId, e, z, o),
        abgleichDokumente: (e, z) => this.abgleichDokumente(e, z),
        kiKlassifiziert: () => this.klassifizierung.kiKlassifiziert(),
        kiFuerTyp: (typId) => this.kiFuerTyp(typId),
        kiWann: () => this.kiWann(),
        kiSchwelle: () => this.kiSchwelle(),
      },
      repo,
      einst,
    );
    // „Alles erledigen“ (#1568): nach der Vorberechnung bei sicherem Mappentyp eine Mappe anlegen.
    this.erledigen = new Erledigen(d, repo, (typId, e) => this.fuerTyp(typId, e), {
      // Ohne Rückfrage nur je Mappentyp (#1695): Selbsttest und Korrektur-Protokoll entscheiden.
      ohneRueckfrage: async (typId) => (await this.ohneRueckfrage([typId]))[typId],
      // Dienste im Netz von selbst (#2185): Angebote der Pakete, wenn „Was Ablago darf“ es erlaubt.
      abruf: async (typId, dokumente, mappe) => (await this.d.ausfuellAngebote?.vonSelbst(typId, dokumente, mappe)) ?? [],
      // Passende Namen statt „Scan_0001“ (#2608).
      namen: async (dokumente, ausPost) => (await this.dokumentnamen({ dokumente }, undefined, ausPost)).namen,
    });
    this.vorberechnung.danach = (postId, v) => this.erledigen.nachVorberechnung(postId, v);
    this.codes = new DokumentCodes(d, repo, () => this.standard());
    this.zugehoerigkeit = new Zugehoerigkeit(repo, (z, ids) => this.d.rechtepruefung.lesbare(z, ids));
    // Mappentyp am Code (#1728): Codes nach der Vorberechnung rechnen sie neu.
    this.codes.gelesen = (mappe) => void this.vorberechnung.nachCodes(mappe);
    this.korrekturen = new Korrekturen(einst, repo, () => this.schwelle());
    this.selbsttest = new Selbsttest(
      d,
      {
        klassifiziere: (e, z, o) => this.klassifizierung.klassifiziere(e, z, o),
        fuerTyp: (typId, e, z, zusatz) => this.fuerTyp(typId, e, z, zusatz),
        schwelle: () => this.schwelle(),
        standard: () => this.standard(),
      },
      repo,
      einst,
      () => d.auftraege,
    );
    this.postdiagnose = new PostDiagnose(
      d,
      {
        klassifiziere: (e, z, o) => this.klassifizierung.klassifiziere(e, z, o),
        fuerTyp: (typId, e, z, zusatz) => this.fuerTyp(typId, e, z, zusatz),
        schwelle: () => this.schwelle(),
        geburtstage: async () => (await this.eigeneLage()).geburtstage,
      },
      repo,
      einst,
      () => d.auftraege,
    );
  }

  /** „Wohin gehört das?“ mehrstufig (#939): Pakete mit dms:klassifizieren, Kern-Erkennung und Abgleich. */
  readonly klassifizierung: Klassifizierung;
  /** Fehlendes Paket anbieten (#1920): gemerkte Mappentypen des Katalogs, Bitten an die Verwaltenden. */
  readonly fehlendePakete: FehlendePakete;
  /** Aus Korrekturen gelernt (#1681): Typ je Absender, Kennwort je Absender und Feld. */
  readonly gelerntes: Gelerntes;
  /** Erkennung im Hintergrund vorberechnen (#1567): Beim Öffnen der Post wird nur gelesen. */
  readonly vorberechnung: Vorberechnung;
  /** „Alles erledigen, ich prüfe danach“ (#1568): zuordnen, leere Felder füllen, Mappe anlegen – alles unter „Zum Nachsehen“. */
  readonly erledigen: Erledigen;
  /** Codes auf Dokumenten (#1723): von einem Paket mit dms:codes gelesen, für Felder mit der Erkennungsart „code“. */
  readonly codes: DokumentCodes;
  /** „Gehört zu“ über den Aussteller (#1902). */
  private readonly zugehoerigkeit: Zugehoerigkeit;
  /** Korrektur-Protokoll (#1676): „vorgeschlagen → gewählt“ beim Zuordnen, Trefferquote der letzten 30 Tage. */
  readonly korrekturen: Korrekturen;
  /** Selbsttest (#1675): Erkennung an der eigenen Ablage messen – nur lesen, nur Zahlen. */
  readonly selbsttest: Selbsttest;
  /** „Warum liegt das in Neue Post?“ (#1879): Gründe je Post – nur lesen, nur Kennungen und Zahlen. */
  readonly postdiagnose: PostDiagnose;

  /** Wird gesetzt, sobald der Paket-Läufer läuft (index.ts). */
  anbieter?: ErkennAnbieter;

  /**
   * Ohne Rückfrage ablegen je Mappentyp (#1695): aus dem letzten Selbsttest (#1675) und dem Korrektur-Protokoll (#1676) –
   * nur Kennungen und Zahlen, für die Erledigung und für die Werkbank.
   */
  async ohneRueckfrage(typIds: readonly string[]): Promise<Record<string, OhneRueckfrage>> {
    const selbsttest = liesSelbsttest(await this.einst()?.lies(SELBSTTEST_EINSTELLUNG));
    return ohneRueckfrageJeTyp(typIds, selbsttest, await this.korrekturen.alle(), new Date());
  }

  /**
   * Hörer auf „Volltext fertig“: Gehört das Dokument zu Post, die Erkennung dieser Post neu rechnen. Bei „Was Ablago darf“
   * → „Nichts von sich aus“ nicht (#1567); Texterkennung, Volltext und Codes laufen trotzdem.
   */
  async nachVolltext(e: { dokument: string; mappe: string }): Promise<PostErkennung | null> {
    const m = await this.repo().holeMappe(e.mappe);
    if (!m) return null;
    const t = await this.repo().holeTyp(m.typId);
    if (t?.system !== 'post') return null;
    // „Nichts von sich aus“ (#1567): Ablago erkennt nichts von selbst – erst, wenn jemand „Neu erkennen“ oder „Zuordnen …“ anstößt.
    if (!(await this.vorberechnung.an())) return null;
    const ergebnis = await this.fuerPost(m.id);
    // Automatisch zuordnen (#337): nur nach neuem Volltext, nie beim bloßen Lesen.
    if (ergebnis) {
      const auto = await this.d.post.automatischZuordnen(m.id, ergebnis);
      // „Zum Nachsehen“ (#1568): die Zuordnung, dann leere Felder der Zielmappe aus den Dokumenten der Post.
      if ('ziel' in auto) await this.erledigen.nachZuordnung(m.id, auto.ziel);
    }
    // Ereigniskatalog (#670): eigene Schritte lassen sich hinten an die Erkennung hängen.
    if (ergebnis) await this.d.kern.ereignis('erkennung.fertig', { mappe: m.id, typ: m.typId, dokument: e.dokument });
    // Vorberechnen (#1567): erst, wenn alle Dokumente der Post ihren Volltext haben und die Post noch nicht zugeordnet ist.
    if (ergebnis && !ergebnis.auto) this.vorberechnung.anstossen(m.id);
    return ergebnis;
  }

  /**
   * Post nachbearbeiten (#2186) – bei „Neu erkennen“ und für Post, die vor „Alles erledigen“ ankam: neu erkennen und
   * die Einstellung anwenden wie nach neuem Volltext (zuordnen, Felder füllen, anlegen). Bei „Erkennen und vorlegen“
   * bleibt es beim Vorschlag; die Vorberechnung läuft auch bei „Nichts von sich aus“ – die Person hat es verlangt.
   */
  async nachbearbeiten(postId: string): Promise<void> {
    const ergebnis = await this.fuerPost(postId);
    if (!ergebnis) return;
    const auto = await this.d.post.automatischZuordnen(postId, ergebnis);
    if ('ziel' in auto) return this.erledigen.nachZuordnung(postId, auto.ziel);
    await this.vorberechnung.rechne(postId, { auchWennAus: true });
  }

  /** Neue, eingehende Post, die sich nachbearbeiten lässt (#2186): noch nicht zugeordnet und nie automatisch. */
  async nachzubearbeiten(): Promise<string[]> {
    const typ = (await this.repo().listeTypen()).find((x) => x.system === 'post');
    if (!typ) return [];
    const neu = (await this.repo().listeMappen(typ.id)).filter(
      (m) => auswahlText(m.werte.stand) === POST_STAND.neu && auswahlText(m.werte.richtung) !== POST_RICHTUNG.ausgehend,
    );
    const ids: string[] = [];
    for (const m of neu) if (!((await this.repo().erkennungLies(m.id))?.ergebnis as PostErkennung | undefined)?.auto) ids.push(m.id);
    return ids;
  }

  /** Läuft gerade eine Nachbearbeitung aller neuen Post (#2186)? Dann startet keine zweite. */
  private nachbearbeitung: Promise<void> | null = null;

  /**
   * Alle neue Post nachbearbeiten (#2186), nach dem Wechsel auf „Alles erledigen“: im Hintergrund, eine nach der anderen.
   * Gibt die Zahl zurück; was dabei geschieht, steht unter „Zum Nachsehen“.
   */
  async alleNachbearbeiten(): Promise<{ anzahl: number; laeuft: boolean }> {
    if (this.nachbearbeitung) return { anzahl: 0, laeuft: true };
    const ids = await this.nachzubearbeiten();
    this.nachbearbeitung = (async () => {
      for (const id of ids)
        await this.nachbearbeiten(id).catch((x: unknown) =>
          log.warn('Post nicht nachbearbeitet', { post: id, fehler: (x as Error).message.slice(0, 300) }),
        );
      log.info('Neue Post nachbearbeitet', { anzahl: ids.length });
    })().finally(() => {
      this.nachbearbeitung = null;
    });
    return { anzahl: ids.length, laeuft: true };
  }

  /** Für die Oberfläche bzw. die API: nur, was der Benutzer lesen darf. */
  async fuerBenutzer(postId: string, z?: Zugriff): Promise<ErkennungAntwort> {
    const post = await this.d.rechtepruefung.pruefeRecht(z, postId, 'R');
    const typ = await this.repo().holeTyp(post.typId);
    if (typ?.system !== 'post') throw new Fachfehler(422, t('meldungen.erkennung.vorschlaege-beim-zuordnen-gibt'));
    const e = await this.ergebnis(postId);
    if (!e) throw new Fachfehler(404, t('meldungen.erkennung.diese-post-gibt-es'));
    const ids = [
      ...e.absender.map((x) => x.mappeId),
      ...e.ziele.map((x) => x.mappeId),
      ...(e.auto ? [e.auto.ziel] : []),
      ...(e.ausgehend ? [e.ausgehend.mappeId] : []),
    ];
    const lesbar = await this.d.rechtepruefung.lesbare(z, ids);
    const bezuege = await this.repo().bezuege(ids.filter((id) => lesbar.has(id)));
    const titel = (id: string) => bezuege.get(id)?.titel ?? '';
    const absender = e.absender
      .filter((x) => lesbar.has(x.mappeId) && bezuege.has(x.mappeId))
      .map((x) => ({ ...x, titel: titel(x.mappeId) }));
    const ziele = e.ziele.filter((x) => lesbar.has(x.mappeId) && bezuege.has(x.mappeId)).map((x) => ({ ...x, titel: titel(x.mappeId) }));
    return {
      zeit: e.zeit,
      dokumente: e.dokumente,
      absender,
      eindeutig: e.eindeutig && lesbar.has(e.eindeutig) ? e.eindeutig : null,
      angaben: e.angaben,
      neuerAbsender: e.briefkopf && (!absender.length || absender[0].widerspruch) ? await this.neuerAbsender(e.briefkopf, z) : null,
      ziele,
      bezuege: Object.fromEntries(bezuege),
      auto:
        e.auto && lesbar.has(e.auto.ziel) && (!e.eindeutig || lesbar.has(e.eindeutig))
          ? { ziel: e.auto.ziel, zeit: e.auto.zeit, grund: e.auto.grund, rueckgaengig: !!e.auto.rueckgaengig }
          : null,
      ausgehend: e.ausgehend
        ? { titel: lesbar.has(e.ausgehend.mappeId) ? titel(e.ausgehend.mappeId) : '', fundstelle: e.ausgehend.fundstelle }
        : null,
    };
  }

  /**
   * Stammdatenabgleich beim schnellen Zuordnen (#2176): Post über „Wohin gehört das?“ in eine vorhandene Mappe – nennen
   * ihre Dokumente eine andere IBAN, Anschrift … als die gewählte Mappe oder eine mit ihr verknüpfte? Nur die eingebaute
   * Erkennung, nie ein Paket; geändert wird nichts.
   */
  async stammdatenFuerZiel(zielId: string, eingabe: unknown, z?: Zugriff): Promise<Stammdatenhinweis[]> {
    const ziel = await this.d.rechtepruefung.pruefeRecht(z, zielId, 'R');
    const e = (eingabe ?? {}) as { dokumente?: unknown };
    const ids = [...new Set((Array.isArray(e.dokumente) ? e.dokumente : []).filter((x): x is string => typeof x === 'string'))].slice(
      0,
      10,
    );
    const teile: string[] = [];
    for (const id of ids) {
      const d = await this.repo().holeDokument(id);
      if (!d) throw new Fachfehler(404, t('meldungen.erkennung.dieses-dokument-gibt-es'));
      await this.d.rechtepruefung.pruefeRecht(z, d.mappeId, 'R');
      if (ohneErkennung(d)) continue;
      const text = await this.repo().volltext(id);
      if (text?.trim()) teile.push(text);
    }
    const text = teile.join('\n\n').slice(0, TEXT_MAX);
    if (!text.trim()) return [];
    const eigen = await this.eigeneLage();
    const angaben = findeAngaben(text, { keineDaten: eigen.geburtstage });
    return stammdatenFuerZiel({ repo: this.repo(), rechte: this.d.rechtepruefung }, ziel, { angaben, eigen, z });
  }

  /** Passende Namen beim Zuordnen (#2598), je Dokument aus seinem Volltext. */
  async dokumentnamen(eingabe: unknown, z?: Zugriff, ausPost?: string) {
    return dokumentnamen({ d: this.d, repo: this.repo(), eigen: await this.eigeneLage(), z, ausPost }, eingabe);
  }

  /**
   * Würde „Aus Dokument ausfüllen“ für diesen Typ einen KI-Dienst fragen (#1933)? Name des Pakets mit Netz, das gewählt,
   * geladen und mit bestätigtem Datenabfluss ist; sonst null.
   */
  async kiFuerTyp(typId: string): Promise<string | null> {
    const wahl = await this.wahlFuer(typId);
    const p = this.anbieter?.pakete().find((x) => x.id === wahl.engine);
    return p?.netz && wahl.abfluss ? p.name : null;
  }

  /** Typ und Zugriff prüfen: bestehende Mappe braucht Bearbeiten, eine neue das Anlegen. */
  private async typFuer(typId: string, mappeId: string | undefined, z?: Zugriff): Promise<{ typ: Mappentyp; mappe?: Mappe }> {
    const typ = z ? z.typen.get(typId) : await this.repo().holeTyp(typId);
    if (!typ) throw new Fachfehler(404, t('meldungen.erkennung.diesen-mappentyp-gibt-es'));
    if (typ.system) throw new Fachfehler(422, t('meldungen.erkennung.ist-ein-systemmappentyp-dort', { name: typ.name }));
    if (mappeId) {
      const mappe = await this.d.rechtepruefung.pruefeRecht(z, mappeId, 'U');
      if (mappe.typId !== typ.id) throw new Fachfehler(422, t('meldungen.erkennung.die-mappe-hat-einen'));
      return { typ, mappe };
    }
    if (
      z &&
      !(
        await this.d.rechtepruefung.rechteAn(z, { id: '', typId: typ.id, werte: {}, titel: '', erstellt: '', geaendert: '' } as Mappe, true)
      ).C
    )
      throw new Fachfehler(403, t('meldungen.erkennung.mappen-dieses-typs-darfst'));
    return { typ };
  }

  /** JSON Schema der Felder, die die Erkennung füllen darf (#391; für Clients und künftige Engines aus Paketen). */
  async schema(typId: string, z?: Zugriff): Promise<Record<string, unknown>> {
    const typ = z ? z.typen.get(typId) : await this.repo().holeTyp(typId);
    if (!typ) throw new Fachfehler(404, t('meldungen.erkennung.diesen-mappentyp-gibt-es'));
    if (z && !kenntAufbau(typ, z)) throw new Fachfehler(403, t('meldungen.erkennung.mappen-dieses-typs-darfst'));
    return schemaFuer(typ, this.erlaubteFelder(typ));
  }

  /** Vorberechnete Vorschläge (#1567) mit frischem Ablageort (#2283) – das Gespeicherte bleibt, wie es ist. */
  async mitAblageort(typId: string, v: TypVorschlaege, eingabe: unknown, z?: Zugriff): Promise<TypVorschlaege> {
    const typ = z ? z.typen.get(typId) : await this.repo().holeTyp(typId);
    if (!typ) return v;
    const r = { ...v, vorschlaege: { ...v.vorschlaege }, bezuege: { ...v.bezuege }, neu: { ...v.neu } };
    await this.ergaenzeAblageort(typ, r, { dokumente: (eingabe as { dokumente?: unknown } | null)?.dokumente, z });
    return r;
  }

  /** Vorschlag für „Verbleib Original“ (#2283); ein Fehler kostet nur diesen Vorschlag. */
  private async ergaenzeAblageort(
    typ: Mappentyp,
    v: Pick<TypVorschlaege, 'vorschlaege' | 'bezuege' | 'neu' | 'ablageort'>,
    x: { dokumente: unknown; mappe?: Mappe; z?: Zugriff },
  ): Promise<void> {
    const dokumente = (Array.isArray(x.dokumente) ? x.dokumente : []).filter((y): y is string => typeof y === 'string').slice(0, 10);
    await ablageortVorschlaege({ repo: this.repo(), rechte: this.d.rechtepruefung, kern: this.d.kern }, typ, v, {
      ...x,
      dokumente,
      erlaubt: this.erlaubteFelder(typ, x.mappe),
    }).catch(leise('Ablageort vorschlagen', 'ablage'));
  }

  /**
   * „Aus Dokument ausfüllen“ (#391, Stufe 1): eingebaute Erkennung gegen die Felder des Typs. Text aus `text`
   * (z. B. von Fotos, die gerade gelesen wurden) und den Volltexten der Dokumente `dokumente` (muss man lesen
   * dürfen). Verweisfelder: vorhandene Mappe des Zieltyps, die sich im Text wiederfindet – sonst ein Vorschlag
   * „neu anlegen“. Jede Antwort geht durch die Prüfung gegen die Feldtypen; nichts wird gespeichert.
   */
  async fuerTyp(
    typId: string,
    eingabe: unknown,
    z?: Zugriff,
    /**
     * `ohne` und `eingebaut` für den Selbsttest (#1675): Gelerntes aus dieser Mappe zählt nicht; nur die eingebaute
     * Erkennung, auch wenn ein Paket gewählt ist.
     */
    zusatz?: {
      erechnung?: ERechnung | null;
      ohne?: string;
      eingebaut?: boolean;
      /** Vorberechnung (#1933): ein Paket mit Netz (KI-Dienst) nicht fragen, die eingebaute Erkennung rechnet. */
      ohneNetz?: boolean;
    },
  ): Promise<TypVorschlaege> {
    const e = (eingabe ?? {}) as { text?: unknown; dokumente?: unknown; mappe?: unknown; positionen?: unknown };
    const { typ: gewaehlt, mappe } = await this.typFuer(typId, typeof e.mappe === 'string' && e.mappe ? e.mappe : undefined, z);
    const teile: string[] = [];
    if (typeof e.text === 'string' && e.text.trim()) teile.push(e.text.slice(0, TEXT_MAX));
    // Mappentypen, aus denen der Text stammt (#796): Gesperrte gehen an kein KI-Paket.
    const quellTypen = new Set<string>([gewaehlt.id]);
    const quellMappen = new Set<string>();
    // E-Rechnung (#1043): aus der Datei (Route) oder aus einem der Dokumente – XML direkt, PDF über den Anhang.
    let er = zusatz?.erechnung ?? null;
    for (const id of (Array.isArray(e.dokumente) ? e.dokumente : []).filter((x): x is string => typeof x === 'string').slice(0, 10)) {
      const d = await this.repo().holeDokument(id);
      if (!d) throw new Fachfehler(404, t('meldungen.erkennung.dieses-dokument-gibt-es'));
      quellTypen.add((await this.d.rechtepruefung.pruefeRecht(z, d.mappeId, 'R')).typId);
      quellMappen.add(d.mappeId);
      // Anlagen (#998) und Original-E-Mail (#999): Erkennung und KI nutzen nur Hauptdokumente.
      if (ohneErkennung(d)) continue;
      if (!er && (istXmlDatei(d.name, d.mime) || d.mime === 'application/pdf'))
        er = await this.erechnungAus(() => this.d.kern.liesGanz(d.sha256), d.name, d.mime, d.groesse);
      const eintrag = await this.repo().volltext(id);
      // Eine E-Rechnung als XML ohne Volltext (etwa von vor #1746): dann ist ihr Text der lesbare Auszug.
      if (!eintrag?.trim() && er && istXmlDatei(d.name, d.mime)) {
        teile.push(erechnungText(er));
        continue;
      }
      if (!eintrag?.trim()) throw new Fachfehler(409, t('meldungen.erkennung.hat-noch-keinen-volltext', { name: d.name }));
      teile.push(eintrag);
    }
    if (er && !teile.length) teile.push(erechnungText(er));
    const text = teile.join('\n\n').slice(0, TEXT_MAX);
    // Steckbrief (#2331): Passt ein Standardbrief zu diesem Typ, kennt er die Wörter vor den Werten und feste Werte.
    const brief = steckbriefFund(text, await this.repo().listePakete());
    const steckbrief = brief?.typId === gewaehlt.id ? brief : null;
    const typ = steckbrief ? mitSteckbrief(gewaehlt, steckbrief.steckbrief) : gewaehlt;
    const erlaubt = this.erlaubteFelder(typ, mappe);
    // Eigene Organisation und Haushalt (#995, #1043), dazu die Geburtstage angelegter Personen (#1890).
    const eigen = await this.eigeneLage();
    const angaben = findeAngaben(text, { keineDaten: eigen.geburtstage });
    // Erkennung per Paket (#511), wenn gewählt; sonst bzw. wenn das Paket nicht antwortet: eingebaut.
    const dokIds = await this.ohneAnlagen(
      (Array.isArray(e.dokumente) ? e.dokumente : []).filter((x): x is string => typeof x === 'string').slice(0, 10),
    );
    // GiroCode (#1900): Empfänger und IBAN stehen exakt im Code – für den Abgleich (Aussteller über die IBAN) wie Text.
    const giro = await this.codes.giroCode(typ, dokIds).catch((x: unknown) => (leise('GiroCode', 'ablage')(x), null));
    const mitCode = giro ? `${text}\n\n${t('meldungen.erkennung.girocode-empfaenger')}: ${giro.giro.name}, IBAN ${giro.giro.iban}` : text;
    let engine: TypVorschlaege['engine'] = { art: 'eingebaut' };
    let hinweis: string | undefined;
    let hinweisPaket: TypVorschlaege['hinweisPaket'];
    let ausPaket: Record<string, unknown> | null = null;
    let gekuerzt = false;
    let verworfenPaket: ReturnType<typeof pruefeVorschlaege>['verworfen'] = [];
    // Gleichbedeutende Wörter (#1657): „Rechnung“ und „Beleg“ – weitere Wörter, hinter denen eine Nummer steht.
    const gruppen = await this.d.suche.gleichbedeutendeWoerter().catch(() => []);
    const wahl = text.trim() && !zusatz?.eingebaut ? await this.wahlFuer(typ.id) : { engine: ENGINE_EINGEBAUT, abfluss: false };
    const netzSparen = (id: string) => !!zusatz?.ohneNetz && !!this.anbieter?.pakete().find((x) => x.id === id)?.netz;
    if (wahl.engine !== ENGINE_EINGEBAUT && !netzSparen(wahl.engine)) {
      const p = this.anbieter?.pakete().find((x) => x.id === wahl.engine);
      const gesperrt = p ? await this.d.ki.kiSperreFuer(p.id) : () => false;
      const kiTyp = [...quellTypen].find((x) => gesperrt(x));
      if (!p) hinweis = t('meldungen.erkennung.das-paket-fuer-die', { engine: wahl.engine });
      else if (p.netz && !wahl.abfluss) hinweis = t('meldungen.erkennung.fuer-ist-der-datenabfluss', { name: p.name });
      else if (kiTyp) {
        // KI-Dienste (#796): Ziel- oder Quell-Mappentyp nicht zugelassen – nichts an das Paket, die eingebaute Erkennung übernimmt.
        hinweis = t('meldungen.erkennung.ki-nicht-zugelassen', { name: p.name, typ: (await this.repo().holeTyp(kiTyp))?.name ?? '' });
        log.info('Erkennung nicht an Paket gegeben (Mappentyp nicht für KI-Dienste zugelassen)', { typ: typ.name, paket: p.id });
      } else {
        try {
          const r = await this.perPaket(p, typ, text, dokIds, erlaubt);
          // Geantwortet, aber nichts, was die Prüfung übersteht (#564): wie bei einem Fehler die eingebaute Erkennung.
          if (r.ohneFelder || Object.keys(pruefeVorschlaege(typ, r.vorschlaege, erlaubt).vorschlaege).length) {
            // Dieselbe Plausibilität wie in der eingebauten Erkennung (#1693): Prüfziffer, Datum, netto + Steuer = brutto …
            const antwort = pruefeVorschlaege(typ, ohneFremdeFundstellen(r.vorschlaege, text, typ.name, p.id), erlaubt);
            verworfenPaket = antwort.verworfen;
            pruefeAntwort(typ, antwort.vorschlaege, text, angaben, { gruppen });
            ausPaket = { ...antwort.vorschlaege };
            gekuerzt = r.gekuerzt;
            engine = { art: 'paket', id: p.id, name: p.name, ...(p.netz ? { netz: true as const } : {}) };
          } else {
            hinweis = t('meldungen.erkennung.hat-nichts-brauchbares-geliefert', { name: p.name });
            log.info('Erkennung per Paket ohne brauchbare Vorschläge', {
              typ: typ.name,
              paket: p.id,
              felder: Object.keys(r.vorschlaege).length,
            });
          }
        } catch (x) {
          hinweis = t('meldungen.erkennung.hat-nicht-geantwortet-die', { name: p.name, message: (x as Error).message });
          hinweisPaket = { id: p.id, name: p.name };
          log.warn('Erkennung per Paket fehlgeschlagen', { typ: typ.name, paket: p.id, fehler: (x as Error).message.slice(0, 300) });
        }
      }
    }
    // Beiblätter (#2188): ohne sie gerechnet mit denselben Angaben-Optionen (Geburtstage, #1890).
    const roh: Record<string, unknown> =
      ausPaket ?? vorschlaegeAus(typ, text, angaben, { gruppen, angaben: (x) => findeAngaben(x, { keineDaten: eigen.geburtstage }) });
    // Hinweise am Vorschlag kommen nur aus dem Kern (eingebaute Erkennung, Plausibilität, E-Rechnung, Verweise) – nie aus einem Paket.
    const hinweise = new Map<string, string>();
    for (const [k, v] of Object.entries(roh)) if ((v as Vorschlag).hinweis) hinweise.set(k, (v as Vorschlag).hinweis!);
    // Steckbrief (#2331): Felder mit mehreren möglichen Werten bleiben leer; dazu feste Werte, etwa Art = Rente.
    for (const k of steckbrief?.steckbrief.offen ?? []) delete roh[k];
    for (const [k, wert] of Object.entries(steckbrief?.steckbrief.werte ?? {})) {
      roh[k] = { wert, sicherheit: 'hoch', fundstelle: steckbrief!.fundstelle } satisfies Vorschlag;
      hinweise.delete(k);
    }
    // E-Rechnung (#1043): Ihre Werte stehen exakt in den Daten und gehen vor – geprüft wird danach wie bei allen.
    const ausER = er ? vorschlaegeAusERechnung(typ, er) : {};
    for (const [k, v] of Object.entries(ausER)) {
      roh[k] = v;
      if (v.hinweis) hinweise.set(k, v.hinweis);
      else hinweise.delete(k);
    }
    const bezuege: Record<string, MappenBezug> = {};
    const neu: TypVorschlaege['neu'] = {};
    const strittig = new Set<string>();
    // Eigene Organisation und Haushalt (#995, #1043): nie „von“; stehen sie als Aussteller drin, ist der Beleg wohl ausgehend.
    const aussteller = eigenerAussteller(ausstellerAus(angaben, er), eigen.angaben);
    const felder = fuellfelder(typ).map((x) => x.feld);
    // Ausgehend: „an“ bekommt die Gegenseite, auch wenn das Feld nicht für die Erkennung markiert ist.
    const an = aussteller ? typ.felder.find((f) => f.key === 'an' && f.typ === 'referenz' && !felder.includes(f)) : undefined;
    for (const f of an ? [...felder, an] : felder) {
      if (f.typ !== 'referenz' || !zieleVon(f).length || !erlaubt(f)) continue;
      // Der Patient (#1902, „Patient: …“) ist nie der Aussteller.
      const v = await this.verweisFuer(f, f.key === 'von' ? ohnePatientenzeilen(mitCode) : mitCode, angaben, z, { eigen, aussteller });
      if (v?.mappe) {
        roh[f.key] = { wert: f.mehrfach ? [v.mappe.id] : v.mappe.id, sicherheit: v.sicherheit, fundstelle: v.fundstelle };
        if (v.hinweis) hinweise.set(f.key, v.hinweis);
        else hinweise.delete(f.key);
        if (v.strittig) strittig.add(f.key);
        bezuege[v.mappe.id] = { titel: v.mappe.titel ?? '', typId: v.mappe.typId };
      }
      // Widerspricht der Briefkopf (#2472), stehen der unsichere Treffer und „neu anlegen“ nebeneinander.
      if (v?.neu) neu[f.key] = v.neu;
    }
    // „an“ nie dieselbe Mappe wie „von“ (#1485) – auch nicht aus einem Paket: Der Empfänger ist nie der Aussteller.
    const gleich = (x: unknown) => JSON.stringify([(x as Vorschlag | undefined)?.wert].flat());
    if (roh.an && roh.von && gleich(roh.an) === gleich(roh.von)) {
      delete roh.an;
      hinweise.delete('an');
    }
    // Verweise aus dem Abgleich (#1904) für Felder mit „Beim Auswählen übernehmen“: etwa „Gehört zu“ = Vertrag über die
    // Mandatsreferenz. Hier statt erst in der Oberfläche, damit unten seine Werte dazukommen – das Konto, von dem der
    // Vertrag abbucht. Nie „an“ (#1485), nur der beste sichere Treffer, nur in Felder ohne eigenen Vorschlag.
    const abgl = text.trim()
      ? await this.abgleich(mitCode, typ.id, z).catch((x: unknown) => (leise('Abgleich beim Ausfüllen', 'ablage')(x), null))
      : null;
    for (const f of typ.felder) {
      if (f.typ !== 'referenz' || !f.vorbelegen?.length || f.key === 'an' || roh[f.key] || !erlaubt(f)) continue;
      const best = abgl?.verweise[f.key]?.[0];
      if (!best || best.unsicher) continue;
      roh[f.key] = {
        wert: f.mehrfach ? [best.mappeId] : best.mappeId,
        sicherheit: best.sicherheit,
        fundstelle: best.belege.map((b) => `${b.feld} ${b.wert}`).join(', '),
      } satisfies Vorschlag;
      hinweise.delete(f.key);
      delete neu[f.key];
      const bz = abgl!.bezuege[best.mappeId];
      if (bz) bezuege[best.mappeId] = bz;
    }
    if (aussteller && !roh.von) hinweis = [hinweis, t('meldungen.erkennung.ausgehend-allgemein')].filter(Boolean).join(' ');
    // Gelernt aus Korrekturen (#1681): der Wert hinter dem Kennwort dieses Absenders geht vor – mit Hinweis.
    for (const [k, v] of Object.entries(await this.gelerntes.feldVorschlaege([...quellMappen], typ, text, zusatz?.ohne)))
      if (!ausER[k]) {
        roh[k] = { wert: v.wert, sicherheit: 'hoch', fundstelle: v.fundstelle };
        hinweise.set(k, v.hinweis);
      }
    // GiroCode (#1900): Betrag und „Überweisung“ exakt gelesen, vor Text, Paket und Gelerntem.
    const ausGiro = giro ? giroVorschlaege(typ, giro, erlaubt, roh) : [];
    for (const k of ausGiro) hinweise.delete(k);
    // Codes auf dem Dokument (#1723): exakt gelesen – gehen in Feldern mit der Erkennungsart „code“ vor Text, Paket und Gelerntem.
    const vorCodes = { ...roh };
    await this.codes.trageEin(typ, dokIds, erlaubt, roh, hinweise);
    // Exakt gelesen (#1567): E-Rechnung und Codes – keine Deutung. Alles andere ist ein Vorschlag.
    const exakt = new Set([...Object.keys(ausER), ...ausGiro, ...Object.keys(roh).filter((k) => roh[k] !== vorCodes[k])]);
    // Jede Antwort – eingebaut oder vom Paket – geht durch die Prüfung gegen die Feldtypen; verworfen wird mit Grund protokolliert (ohne Werte).
    const { vorschlaege, verworfen: verworfenZuletzt } = pruefeVorschlaege(typ, roh, erlaubt);
    const verworfen = [...verworfenPaket, ...verworfenZuletzt];
    for (const [k, v] of Object.entries(vorschlaege)) {
      const h = hinweise.get(k);
      if (h) v.hinweis = h;
      if (exakt.has(k)) v.exakt = true;
      else if (strittig.has(k) && v.hinweis && v.sicherheit === 'niedrig') v.strittig = true;
    }
    // Gutschrift (#1043): positive Beträge negativ, wo das Feld es erlaubt – auch bei Antworten aus Paketen.
    wendeGutschriftAn(typ, vorschlaege, angaben.gutschrift, new Set(Object.keys(ausER)));
    // Lieferschein und Rechnung (#1043): Eine Mappe des Zieltyps, in deren Dokumenten die Nummer dieses Belegs steht.
    await this.nenntNummer(typ, vorschlaege, bezuege, erlaubt, z);
    // Gehört zu (#1902): der offene Behandlungsfall bei dieser Praxis – nur ein Vorschlag, nie bei „an“ oder „von“.
    await this.zugehoerigkeit.vorschlaege(typ, { vorschlaege, bezuege }, { text, a: angaben, eigen, abgleich: abgl, erlaubt, mappe, z });
    // Folgt aus (#886): Felder, die aus einem vorgeschlagenen Verweis folgen, bekommen ihren Vorschlag dazu.
    await this.d.mappenEingaben.folgeVorschlaege(typ, { vorschlaege, bezuege, neu }, z);
    // Aus Datum ableiten (#1648): z. B. Steuerjahr aus „Bis“ – die passende Mappe oder „… anlegen“.
    await this.d.mappenEingaben.ausDatumVorschlaege(typ, { vorschlaege, bezuege, neu }, erlaubt, z);
    // Beim Auswählen übernehmen (#1037): Werte aus vorgeschlagenen Mappen, mit den Rechten der Person – erst hier, nach
    // einer Erkennung per Paket, damit sie nie an ein KI-Paket gehen (#796).
    await this.d.mappenEingaben.vorbelegenVorschlaege(typ, { vorschlaege, bezuege, neu }, erlaubt, mappe, z);
    // Zählerstände (#2187): ein Kilometerstand kleiner als ein früherer zum selben Fahrzeug ist nicht sicher.
    await pruefeZaehlerstaende({ repo: this.repo(), rechte: this.d.rechtepruefung }, typ, { vorschlaege, mappe, z }).catch(
      leise('Zählerstände prüfen', 'ablage'),
    );
    // Stammdatenabgleich (#1555): Nennt das Dokument eine andere IBAN, Anschrift … als die verknüpfte Mappe?
    const stammdaten = text.trim()
      ? await stammdatenHinweise({ repo: this.repo(), rechte: this.d.rechtepruefung }, typ, {
          vorschlaege,
          mappe,
          angaben,
          eigen,
          giroIban: giro?.giro.iban,
          z,
        }).catch((x: unknown) => (leise('Stammdatenabgleich', 'ablage')(x), []))
      : [];
    // Abgleich „steht im Dokument“ (#1717): Werte der verknüpften Mappe im Text – nach den Verweisen, nie an ein KI-Paket.
    await dokumentabgleichVorschlaege(typ, vorschlaege, {
      text,
      erlaubt,
      mappe,
      quelle: (f, id, zz) => this.d.mappenEingaben.lesbareQuelle(f, id, zz),
      z,
    });
    // Standard (#1903): etwa das Standardkonto für Überweisungen – nur, wenn sonst nichts dasteht.
    await this.standardVorschlaege(typ, { vorschlaege, bezuege }, { text, a: angaben, eigen, abgleich: abgl, erlaubt, mappe, z });
    // Verbleib Original (#2283): der Ablageort zur Archivnummer, sonst wo Unterlagen dieses Absenders oder Typs zuletzt lagen.
    const ort: Pick<TypVorschlaege, 'vorschlaege' | 'bezuege' | 'neu' | 'ablageort'> = { vorschlaege, bezuege, neu };
    await this.ergaenzeAblageort(typ, ort, { dokumente: e.dokumente, mappe, z });
    if (verworfen.length)
      log.warn('Vorschläge der Erkennung verworfen', {
        typ: typ.name,
        engine: engine.art === 'paket' ? engine.id : ENGINE_EINGEBAUT,
        felder: verworfen.map((x) => `${x.feld}: ${x.grund}`).join('; '),
      });
    // Fundstellen (#939): Seite und Rahmen aus der Textebene bzw. Texterkennung; nicht gefunden = Wert ohne Rahmen.
    if (dokIds.length && Object.keys(vorschlaege).length) await this.stellen(typ, vorschlaege, dokIds);
    // Positionen aus der E-Rechnung, sonst aus einer GOÄ/GOZ-Tabelle im Text (#1899).
    const ausText = er ? null : positionenAusText(text);
    const quelle = er ?? (ausText ? textRechnung(ausText) : null);
    const positionen = quelle ? await this.positionen(typ, quelle, z, mappe, e.positionen === true || e.positionen === '1') : undefined;
    const dazu = abgl ? this.dazu(abgl, mappe) : [];
    log.info('Aus Dokument ausfüllen', {
      typ: typ.name,
      engine: engine.art === 'paket' ? engine.id : ENGINE_EINGEBAUT,
      zeichen: text.length,
      vorschlaege: Object.keys(vorschlaege).length,
      neu: Object.keys(neu).length,
      erechnung: er?.syntax ?? null,
      positionen: positionen?.zeilen.length ?? 0,
      dazu: dazu.length,
      ausgehend: !!aussteller,
    });
    return {
      vorschlaege,
      bezuege,
      neu,
      verworfen: verworfen.length,
      zeichen: text.length,
      engine,
      ...(hinweis ? { hinweis } : {}),
      ...(hinweisPaket ? { hinweisPaket } : {}),
      ...(ort.ablageort ? { ablageort: ort.ablageort } : {}),
      ...(gekuerzt ? { gekuerzt: true as const } : {}),
      ...(er
        ? {
            erechnung: {
              syntax: er.syntax,
              gutschrift: er.gutschrift,
              ...(er.profil ? { profil: er.profil } : {}),
              ...(er.nummer ? { nummer: er.nummer } : {}),
            },
          }
        : {}),
      ...(positionen?.zeilen.length || positionen?.zurueckgehalten ? { positionen } : {}),
      ...(dazu.length ? { dazu } : {}),
      ...(stammdaten.length ? { stammdaten } : {}),
    };
  }
}
