/**
 * Post (#192, #337, #1077 aus dienst.ts): Post anlegen, einer Mappe zuordnen, automatisch zuordnen und rückgängig
 * machen, die Aufgabe „Post für dich“ erledigen (anlegen tut sie seit #1001 eine Automatisierung). Schicht 3 – über
 * Mappen und Dokumenten; bekommt den Kern, die Rechteprüfung, Mappentypen, Mappen, Dokumente und die übrigen Teile dieses Ordners. Aufgaben, Ereignis und Verknüpfungen kommen
 * über den Anschluss (noch im Dienst).
 */
import { randomUUID } from 'node:crypto';
import type { DokumenteDienst, DokumentVersionen } from '../dokumente';
import { Fachfehler } from '../grundlagen/fehler';
import type { Kern, Zugriff } from '../kern';
import { bereinigeWerte, type MappenEingaben, type MappenHistorie, type MappenTitel } from '../mappen';
import { briefartVon, gemerkterAbsender } from '../../../shared/src/erkennung';
import type { MappentypenDienst } from '../mappentypen';
import { protokoll } from '../protokoll/protokoll';
import { istUuid, type Repo } from '../repo';
import { t } from '../sprache/sprache';
import { VolltextDienst } from '../volltext';
import type { ZugriffDienst } from '../zugriff';
import { anlagenVon, mitAnlagen, zumVerschieben } from '../../../shared/src/anlagen';
import { istDatum } from '../../../shared/src/fristen';
import type { Ausloeser } from '../../../shared/src/loeschprotokoll';
import {
  type Aufgabe,
  type AufgabenAnlass,
  auswahlText,
  darfPostAnlegen,
  type Dokument,
  type Historieneintrag,
  istVersendet,
  type Mappe,
  type Mappentyp,
  NOTIZ_MAX,
  POST_KANAL,
  POST_RICHTUNG,
  POST_STAND,
  type Register,
  verweiseVon,
  type Werte,
} from '../../../shared/src/model';
import { heuteIn } from '../../../shared/src/sichten';
import { postWerteNeu } from '../../../shared/src/postfelder';
import { DARF_EINSTELLUNG, liesDarf } from '../../../shared/src/darf';
import type { PostAufloesen } from './aufloesen';
import { entfernteSeiten, type LeerseitenPlan, type PostLeerseiten } from './leerseiten';
import type { KontenAnschluss, PostSystemmappen } from './systemmappen';

const text = (v: unknown) => (v == null ? '' : String(v)).trim();
/** Wert eines Mehrfachverweises als Liste. */
const alsListe = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : typeof v === 'string' && v ? [v] : []);
/**
 * Was die Post von der Erkennung einer Post liest (#337; Auszug aus `PostErkennung` in erkennung.ts – die Erkennung
 * bekommt noch den ganzen Dienst und liegt darum nicht unter dieser Schicht). Ob sie sicher ist, sagt der Anschluss.
 */
interface PostErkennung {
  eindeutig: string | null;
  auto?: {
    ziel: string;
    zeit: string;
    grund: string;
    dokumente: Array<{ id: string; register: string }>;
    aufgabe: string | null;
    rueckgaengig?: { zeit: string; von: string | null };
  };
}

/** Die Teile, die die Post ruft: Rechteprüfung, Mappentypen, Mappen, Dokumente und die Teile dieses Ordners. */
export interface PostTeile {
  rechte: ZugriffDienst;
  mappentypen: MappentypenDienst;
  historie: MappenHistorie;
  titel: MappenTitel;
  eingaben: MappenEingaben;
  dokumente: DokumenteDienst;
  versionen: DokumentVersionen;
  aufloesen: PostAufloesen;
  systemmappen: PostSystemmappen;
  leerseiten: PostLeerseiten;
}

/** Was die Post außer dem Kern braucht – vom Dienst hereingereicht, bis es eigene Module dafür gibt. */
export interface PostAnschluss {
  /** Ereignis auslösen – über den Anschluss (`kern.ereignis`; Tests ersetzen `dienst.kern.ereignis`). */
  ereignis(...a: Parameters<Kern['ereignis']>): Promise<void>;
  /** Verknüpfte Mappen melden (#670; noch im Dienst). */
  meldeVerknuepft(typ: Mappentyp, mappeId: string, alt: Werte, neu: Werte, von: string | null): Promise<void>;
  /** Passwortfelder verschlüsseln (#46; Tresor am Dienst). */
  verschluessele(klartext: string): string;
  /** Aufgaben (noch im Dienst): anlegen, umleiten (#78), eigene holen, nach Anlass erledigen (#724). */
  neueAufgabe(a: Aufgabe, typ?: string): Promise<Aufgabe>;
  leiteUm(a: Aufgabe): Promise<Aufgabe>;
  /** Rollen als „An“ (#2244): Ist diese Id eine Rolle, und wer gehört dazu (nur Aktive)? */
  istRolle(id: string): Promise<boolean>;
  mitglieder(rolleId: string): Promise<string[]>;
  eigeneAufgabe(id: string, ich: { id: string; rolle: string }): Promise<Aufgabe>;
  erledigeNachAnlass(mappeId: string, passt: (x: AufgabenAnlass, a: Aufgabe) => boolean, grund: string): Promise<number>;
  /** Konten (#43), vom Start angebunden. */
  konten(): KontenAnschluss | undefined;
  /** Ist die Erkennung sicher (#337; `sichereZuordnung` in erkennung.ts)? */
  sichereZuordnung(e: PostErkennung, autoTypen: Set<string>): { ziel: { mappeId: string } | null; grund: string };
}

/** Eine neue Post, wie sie das Anlegen prüft – noch ohne Id. */
const entwurfVon = (typ: Mappentyp, werte: Werte, von: string | null): Mappe => ({
  id: '00000000-0000-4000-8000-000000000000',
  typId: typ.id,
  werte,
  erstellt: new Date().toISOString(),
  erstelltVon: von,
  geaendert: new Date().toISOString(),
  geaendertVon: von,
});

/** Beim Zuordnen gewählte Namen (#2598): Dokument-Id → Name; Leeres und Unbekanntes zählt nicht. */
const gewaehlteNamen = (v: unknown): Map<string, string> =>
  new Map(Object.entries(v && typeof v === 'object' ? v : {}).filter((x): x is [string, string] => !!text(x[1])));

export class PostDienst {
  constructor(
    private readonly kern: Kern,
    private readonly teile: PostTeile,
    private readonly anschluss: PostAnschluss,
  ) {}

  private get repo(): Repo {
    return this.kern.repo;
  }
  private get ocr() {
    return this.teile.dokumente.ocr;
  }
  private inTransaktion<T>(f: () => Promise<T>): Promise<T> {
    return this.kern.inTransaktion(f);
  }
  private verschluessele = (klartext: string) => this.anschluss.verschluessele(klartext);
  private ereignis(...a: Parameters<Kern['ereignis']>) {
    return this.anschluss.ereignis(...a);
  }
  private meldeVerknuepft(...a: Parameters<PostAnschluss['meldeVerknuepft']>) {
    return this.anschluss.meldeVerknuepft(...a);
  }
  private neueAufgabe(a: Aufgabe, typ?: string) {
    return this.anschluss.neueAufgabe(a, typ);
  }
  private leiteUm(a: Aufgabe) {
    return this.anschluss.leiteUm(a);
  }
  private eigeneAufgabe(id: string, ich: { id: string; rolle: string }) {
    return this.anschluss.eigeneAufgabe(id, ich);
  }
  private sichereZuordnung(e: PostErkennung, autoTypen: Set<string>) {
    return this.anschluss.sichereZuordnung(e, autoTypen);
  }
  private erledigeNachAnlass(...a: Parameters<PostAnschluss['erledigeNachAnlass']>) {
    return this.anschluss.erledigeNachAnlass(...a);
  }
  private pruefeRecht(...a: Parameters<ZugriffDienst['pruefeRecht']>) {
    return this.teile.rechte.pruefeRecht(...a);
  }
  private rechteAn(...a: Parameters<ZugriffDienst['rechteAn']>) {
    return this.teile.rechte.rechteAn(...a);
  }
  private sichtbarFuer(benutzerId: string, ids: string[]) {
    return this.teile.rechte.sichtbarFuer(benutzerId, ids);
  }
  private notiere(...a: Parameters<MappenHistorie['notiere']>) {
    return this.teile.historie.notiere(...a);
  }
  private aenderungen(typ: Mappentyp, alt: Werte, neu: Werte) {
    return this.teile.historie.aenderungen(typ, alt, neu);
  }
  private titel(m: Mappe) {
    return this.teile.titel.titel(m);
  }
  private aktualisiereTitel(ids: string[]) {
    return this.teile.titel.aktualisiereTitel(ids);
  }
  private pruefeVerweisziele(...a: Parameters<MappenEingaben['pruefeVerweisziele']>) {
    return this.teile.eingaben.pruefeVerweisziele(...a);
  }
  private pruefeWerte(...a: Parameters<MappenEingaben['pruefeWerte']>) {
    return this.teile.eingaben.pruefeWerte(...a);
  }
  private beruehre(mappeId: string, typ: Mappentyp | undefined, benutzerId: string | null) {
    return this.teile.versionen.beruehre(mappeId, typ, benutzerId);
  }
  private verschiebeInRegister(...a: Parameters<PostAufloesen['verschiebeInRegister']>) {
    return this.teile.aufloesen.verschiebeInRegister(...a);
  }
  private ebenAngelegt(ziel: Mappe, von: string | null) {
    return this.teile.aufloesen.ebenAngelegt(ziel, von);
  }
  private aufloesenSperre(...a: Parameters<PostAufloesen['aufloesenSperre']>) {
    return this.teile.aufloesen.aufloesenSperre(...a);
  }
  private loesePostAuf(...a: Parameters<PostAufloesen['loesePostAuf']>) {
    return this.teile.aufloesen.loesePostAuf(...a);
  }
  private schreibeSystemMappe(...a: Parameters<PostSystemmappen['schreibeSystemMappe']>) {
    return this.teile.systemmappen.schreibeSystemMappe(...a);
  }

  /**
   * Neue Post anlegen (Oberfläche „+ Post“, API): Stand Neu, eingehend, heute. Die Dokumente kommen
   * danach über das Hochladen ins Dokumentenregister. Ob man Post anlegen darf, regeln die Berechtigungen.
   */
  /**
   * Post anlegen. `ich.id` null: kein echter Benutzer, sondern ein Eingangskanal (#195: „Eingangsordner“);
   * `herkunft` steht dann als eigener Eintrag in der Historie.
   * `alt` (Teilen, #445): Werte der Ausgangspost – Verweise, die dort schon stehen (z. B. „An“), gelten nicht als neu.
   * „von“ und „an“ (#1042): bis 1.0.0 auch unter den alten Namen `absender` und `fuer` (Schnittstelle v1, uebergaenge.ts).
   */
  async legePostAn(
    eingabe: unknown,
    ich: { id: string | null; name: string },
    z?: Zugriff,
    kanal: string = POST_KANAL.hochgeladen,
    herkunft?: Historieneintrag['daten'],
    id: string = randomUUID(),
    alt: Werte = {},
  ): Promise<Mappe> {
    const { post: typ } = await this.kern.system();
    if (!darfPostAnlegen(typ)) throw new Fachfehler(403, t('meldungen.dienst.post-laesst-sich-nicht'));
    const e = postWerteNeu((eingabe ?? {}) as Record<string, unknown>);
    const betreff =
      text(e.betreff)
        .replace(/[\r\n]+/g, ' ')
        .trim()
        .slice(0, 250) || t('meldungen.dienst.neue-post');
    const datum = istDatum(text(e.datum)) ? text(e.datum) : heuteIn();
    const werte = bereinigeWerte(
      typ,
      {
        ...(e.werte && typeof e.werte === 'object' ? (e.werte as Record<string, unknown>) : {}),
        betreff,
        datum,
        kanal: Object.values(POST_KANAL).includes(text(e.kanal) as never) ? text(e.kanal) : kanal,
        richtung: POST_RICHTUNG.eingehend,
        stand: POST_STAND.neu,
        // Kein Rückgriff auf den Namen des Anlegenden (#494): „von“ ist, wer den Brief geschickt hat.
        von: text(e.von).trim().slice(0, 250) || null,
        bezug: null,
        ...(e.an !== undefined ? { an: e.an || null } : {}),
        ...(typeof e.nachricht === 'string' ? { nachricht: e.nachricht.slice(0, NOTIZ_MAX) } : {}),
      },
      {},
      this.verschluessele,
    );
    if (z && !z.admin && !(await this.rechteAn(z, entwurfVon(typ, werte, ich.id), true)).C)
      throw new Fachfehler(403, t('meldungen.dienst.post-anlegen-darfst-du'));
    await this.pruefeVerweisziele(z, typ, werte, alt);
    await this.pruefeWerte(typ, werte);
    // Vorgegebene Id (#196): Eingangskanäle merken sie sich vorher und erkennen nach einem Absturz, dass es die Post schon gibt.
    // Post samt Historie, Aufgabe und Ereignis in einer Transaktion (#404).
    const { m, titel } = await this.inTransaktion(async () => {
      const m = await this.repo.legeMappeAn(id, typ.id, werte, verweiseVon(typ, werte), ich.id);
      await this.notiere(m.id, ich.id, 'angelegt', {
        aenderungen: await this.aenderungen(typ, {}, werte),
        ...(ich.id ? {} : { system: ich.name }),
      });
      if (herkunft) await this.notiere(m.id, null, 'uebernommen', { system: ich.name, ...herkunft });
      const titel = (await this.aktualisiereTitel([m.id])).get(m.id);
      await this.postAufgaben(m.id, ich.id);
      // „an“ (#1042); „fuer“ mit demselben Wert bis 1.0.0 (uebergaenge.ts). An eine Rolle (#2244): `rolle` statt `an`.
      const ziel = typeof werte.an === 'string' ? werte.an : null;
      const rolle = ziel && (await this.anschluss.istRolle(ziel)) ? ziel : null;
      const an = rolle ? null : ziel;
      const daten = { mappe: m.id, kanal: werte.kanal, an, fuer: an, ...(rolle ? { rolle } : {}) };
      await this.ereignis('post.angelegt', daten, ich.id);
      await this.meldeVerknuepft(typ, m.id, alt, werte, ich.id);
      return { m, titel };
    });
    protokoll.modul('ablage').info('Post angelegt', { mappe: m.id, kanal: werte.kanal });
    return { ...m, titel };
  }

  /**
   * Darf diese Person Post für `an` anlegen (#2004, „Dokumente anfordern“)? Dieselbe Prüfung wie beim Anlegen: Post
   * muss sich anlegen lassen, und die Person braucht das Recht C an einer neuen, eingehenden Post mit diesem „an“.
   */
  async darfAnlegen(z: Zugriff, an: string | null): Promise<boolean> {
    const { post: typ } = await this.kern.system();
    if (!darfPostAnlegen(typ)) return false;
    if (z.admin) return true;
    const werte: Werte = {
      betreff: t('meldungen.dienst.neue-post'),
      datum: heuteIn(),
      kanal: POST_KANAL.hochgeladen,
      richtung: POST_RICHTUNG.eingehend,
      stand: POST_STAND.neu,
      von: null,
      bezug: null,
      an,
    };
    return (await this.rechteAn(z, entwurfVon(typ, werte, z.ich.id), true)).C;
  }

  /**
   * Zuordnen (#192): Post gehört zu einer Mappe. Die gewählten Dokumente wandern in ein
   * Dokumentenregister der Zielmappe (oder werden kopiert – dieselbe Datei, kein zweiter Platz),
   * die Post verweist auf die Mappe und hat danach Stand „Zugeordnet“. Mehrmals möglich.
   *
   * Auflösen (#936, `aufloesen: true`): Ist die Zielmappe eben aus dieser Post angelegt worden, wird aus der Post die
   * Mappe – siehe `loesePostAuf`. Darf die Person die Post nicht löschen, bleibt es beim Zuordnen, mit `hinweis`.
   */
  async ordneZu(postId: string, eingabe: unknown, von: string | null, z?: Zugriff, auto?: { grund: string }, quelle?: Ausloeser) {
    const post = z ? await this.pruefeRecht(z, postId, 'U') : await this.repo.holeMappe(postId);
    if (!post) throw new Fachfehler(404, t('meldungen.dienst.diese-post-gibt-es'));
    // Absender (#2013) vor dem Zuordnen lesen: Wird die Post aufgelöst, ist ihre Erkennung danach weg.
    const [typ, gemerkt] = await Promise.all([this.repo.holeTyp(post.typId), this.repo.erkennungLies(postId)]);
    const absender = { mappeId: gemerkterAbsender(gemerkt?.ergebnis), briefart: briefartVon(gemerkt?.ergebnis) };
    if (typ?.system !== 'post') throw new Fachfehler(422, t('meldungen.dienst.zuordnen-geht-nur-mit'));
    const e = (eingabe ?? {}) as Record<string, unknown>;
    const zielId = text(e.ziel);
    if (!istUuid(zielId) || zielId === postId) throw new Fachfehler(422, t('meldungen.dienst.bitte-eine-mappe-waehlen'));
    const ziel = z ? await this.pruefeRecht(z, zielId, 'U') : await this.repo.holeMappe(zielId);
    if (!ziel) throw new Fachfehler(404, t('meldungen.dienst.die-gewaehlte-mappe-gibt'));
    const zielTyp = await this.repo.holeTyp(ziel.typId);
    if (!zielTyp) throw new Fachfehler(500, t('meldungen.dienst.der-mappentyp-der-zielmappe'));
    if (zielTyp.system === 'post') throw new Fachfehler(422, t('meldungen.dienst.post-laesst-sich-nicht-2'));
    let alle = await this.repo.listeDokumente(postId);
    // Original-E-Mail (#999): geht mit, außer `originalEmail: false` („Original-E-Mail mitnehmen“ abgewählt) – dann
    // bleibt sie als eigenes Dokument in der Post. Sie enthält alle Anhänge der Mail, nicht nur die übernommenen.
    const ohneEml = e.originalEmail === false;
    const ids = (Array.isArray(e.dokumente) ? [...new Set(e.dokumente.map(String))] : alle.map((d) => d.id)).filter(
      (id) => !ohneEml || !alle.find((d) => d.id === id)?.originalEmail,
    );
    const auswahl = ids.map((id) => alle.find((d) => d.id === id));
    if (auswahl.some((d) => !d)) throw new Fachfehler(422, t('meldungen.dienst.ein-ausgewaehltes-dokument-gehoert-3'));
    // Anlagen (#998) wandern mit ihrem Hauptdokument; eine Anlage allein lässt sich nicht übernehmen.
    const { bewegen: dokumente, allein } = zumVerschieben(auswahl as Dokument[]);
    if (allein.length) throw new Fachfehler(422, t('meldungen.anlagen.allein', { name: allein[0].name }));
    if (ohneEml && (await this.behalteOriginalEmails(post, dokumente, alle, von))) alle = await this.repo.listeDokumente(postId);
    const mit = mitAnlagen(dokumente, alle);
    const regs = zielTyp.register.filter((r) => r.art === 'dokumente');
    const reg = regs.find((r) => r.key === text(e.register)) ?? (e.register ? undefined : regs[0]);
    if (dokumente.length && !reg)
      throw new Fachfehler(
        422,
        regs.length
          ? t('meldungen.dienst.dieses-dokumentenregister-gibt-es')
          : t('meldungen.dienst.hat-kein-dokumentenregister-ordne', { name: zielTyp.name }),
      );
    const kopieren = e.kopieren === true;
    // Auflösen (#936, #934): auf Wunsch – in eine neue wie in eine bestehende Mappe. Nie automatisch (wegen „Automatik
    // rückgängig“), nie mit „Kopie in der Post behalten“ und nie bei versendeten E-Mails (Nachweis des Versands).
    const rest = alle.filter((d) => !mit.some((x) => x.id === d.id));
    // Leerseiten (#997): beim Übernehmen weglassen (Vorgabe), nie beim automatischen Zuordnen – da hat niemand hingesehen.
    const leer: Map<string, LeerseitenPlan> = auto
      ? new Map()
      : await this.teile.leerseiten.plane(mit, e.leerseiten === 'behalten' ? 'behalten' : 'weglassen');
    let hinweis: string | undefined;
    if (e.aufloesen === true && !auto && !kopieren && !istVersendet(post.werte)) {
      const grund = await this.aufloesenSperre(post, typ, rest.length > 0, z);
      if (!grund)
        return this.loesePostAuf({
          post,
          typ,
          ziel,
          zielTyp,
          reg,
          dokumente,
          rest,
          von,
          quelle,
          neu: await this.ebenAngelegt(ziel, von),
          leer,
        }).then(async (r) => (await this.nachAufloesen(absender, { post: post.id, ziel: ziel.id, dokumente, von, namen: e.namen }), r));
      hinweis = t('meldungen.dienst.post-bleibt-zugeordnet', { grund });
    }
    await this.legeAb(dokumente, { ziel, zielTyp, reg: reg!, kopieren, auto: !!auto, von }, leer, alle, gewaehlteNamen(e.namen));
    const betreff = auswahlText(post.werte.betreff) || t('meldungen.dienst.post');
    const zielTitel = await this.titel(ziel);
    const n = mit.length;
    const doks = n
      ? t('meldungen.dienst.mit-dokumenten-ins-register', { anzahl: n, wert: kopieren ? ' (kopiert)' : '', name: reg!.name })
      : '';
    const bezug = [...new Set([...alsListe(post.werte.bezug), ziel.id])];
    await this.schreibeSystemMappe(typ, post.id, { bezug, stand: POST_STAND.zugeordnet }, von);
    // Automatisch (#337): Begründung in der Historie beider Mappen.
    const wie = auto ? { automatisch: true, grund: auto.grund, system: 'Erkennung' } : {};
    const warum = auto ? ` – automatisch: ${auto.grund}` : '';
    await this.notiere(post.id, von, 'zugeordnet', {
      text: t('meldungen.dienst.zugeordnet-zu', { wert: auto ? t('meldungen.dienst.automatisch') : '', zielTitel, doks, warum }),
      ziel: ziel.id,
      zielTyp: ziel.typId,
      dokumente: n,
      kopiert: kopieren,
      ...wie,
    });
    await this.notiere(ziel.id, von, 'zugeordnet', {
      text: t('meldungen.dienst.post-zugeordnet', { betreff, wert: auto ? t('meldungen.dienst.automatisch') : '', doks, warum }),
      post: post.id,
      postTyp: typ.id,
      dokumente: n,
      kopiert: kopieren,
      ...wie,
    });
    if (n) {
      await this.beruehre(ziel.id, zielTyp, von);
      await this.beruehre(post.id, typ, von);
    }
    await Promise.all([this.postAufgaben(post.id, von), this.merkeAbsenderZiel(absender, post.id, ziel.id)]);
    protokoll.modul('ablage').info('Post zugeordnet', {
      post: post.id,
      ziel: ziel.id,
      dokumente: n,
      kopiert: kopieren,
      aufloesenGesperrt: hinweis ? true : undefined,
    });
    return {
      post: (await this.repo.holeMappe(post.id))!,
      ziel: (await this.repo.holeMappe(ziel.id))!,
      aufgeloest: false as const,
      ...(hinweis ? { hinweis } : {}),
      ...(leer.size ? { leerseiten: entfernteSeiten(leer) } : {}),
    };
  }

  /**
   * „Original-E-Mail mitnehmen“ abgewählt (#999): Hängt die Original-E-Mail als Anlage an einem Dokument, das gleich
   * übernommen wird, wird sie vorher zum eigenen Dokument der Post (wie „Zum eigenen Dokument machen“) und bleibt dort.
   * Die übrigen Anlagen rücken auf. Gibt zurück, ob sich etwas geändert hat.
   */
  /**
   * Wohin Post dieses Absenders ging (#2013), mit der Art des Briefs – für „Wohin gehört das?“ und die Zielvorschläge beim nächsten. Ein
   * Fehler hier hält das Zuordnen nicht auf.
   */
  private async merkeAbsenderZiel(
    absender: { mappeId: string | null; briefart: string | null },
    postId: string,
    zielId: string,
  ): Promise<void> {
    if (!absender.mappeId) return;
    await this.repo
      .merkeAbsenderZiel(absender.mappeId, postId, zielId, absender.briefart)
      .catch((x: Error) =>
        protokoll.modul('ablage').warn('Absender und Zielmappe nicht gemerkt', { post: postId, fehler: x.message.slice(0, 200) }),
      );
  }

  private async behalteOriginalEmails(post: Mappe, dokumente: Dokument[], alle: Dokument[], von: string | null): Promise<boolean> {
    let geaendert = false;
    for (const haupt of dokumente) {
      const anlagen = anlagenVon(alle, haupt.id);
      const emls = anlagen.filter((a) => a.originalEmail);
      if (!emls.length) continue;
      for (const eml of emls) {
        await this.repo.setzeAnlage(eml.id, null, null);
        await this.notiere(post.id, von, 'anlage', {
          text: t('meldungen.anlagen.geloest', { name: eml.name, haupt: haupt.name }),
          dokument: eml.name,
          haupt: haupt.name,
          geloest: true,
        });
      }
      for (const [i, a] of anlagen.filter((x) => !x.originalEmail).entries())
        if (a.anlageNr !== i + 1) await this.repo.setzeAnlage(a.id, haupt.id, i + 1);
      geaendert = true;
    }
    if (geaendert) protokoll.modul('ablage').info('Original-E-Mail bleibt in der Post', { post: post.id });
    return geaendert;
  }

  /**
   * Ein Dokument beim Zuordnen in die Mappe: verschieben oder kopieren (dieselbe Datei, Volltext mitnehmen). Leerseiten
   * (#997): mit Plan entsteht dort die neue Fassung ohne sie – bei der Kopie nur an der Kopie, die Post behält ihr
   * Dokument samt Markierung; ohne Plan geht die Markierung beim Verschieben weg (außer beim automatischen Zuordnen).
   */
  private async uebertrage(
    d: Dokument,
    x: { ziel: Mappe; zielTyp: Mappentyp; reg: Register; kopieren: boolean; auto: boolean; von: string | null },
    leer: Map<string, LeerseitenPlan>,
    anlagen: Dokument[],
  ): Promise<string> {
    if (x.kopieren) {
      // Anlagen (#998): Die Kopien hängen an der Kopie des Hauptdokuments.
      const neu = await this.kopiere(d, x, leer.get(d.id));
      for (const [i, a] of anlagen.entries())
        await this.repo.setzeAnlage((await this.kopiere(a, x, leer.get(a.id))).id, neu.id, a.anlageNr ?? i + 1);
      return neu.id;
    }
    // Die Anlagen wandern mit (Repo); Leerseiten gelten für jede einzeln.
    await this.verschiebeInRegister(d, x.ziel.id, x.zielTyp, x.reg.key);
    for (const y of [d, ...anlagen]) {
      const plan = leer.get(y.id);
      if (plan) await this.teile.leerseiten.lasseWeg(y.id, plan, x.von);
      else if (!x.auto && y.leerseiten) await this.teile.leerseiten.vergiss(y.id);
    }
    return d.id;
  }

  /** Die gewählten Dokumente in die Mappe (`uebertrage`), danach benennen (#1595, #2598). */
  private async legeAb(
    dokumente: Dokument[],
    x: Parameters<PostDienst['uebertrage']>[1],
    leer: Map<string, LeerseitenPlan>,
    alle: Dokument[],
    namen: Map<string, string>,
  ) {
    const abgelegt: Array<{ id: string }> = [];
    const neueNamen = new Map<string, string>();
    for (const d of dokumente) {
      const id = await this.uebertrage(d, x, leer, anlagenVon(alle, d.id));
      abgelegt.push({ id });
      // Eine Kopie hat eine eigene Kennung; der gewählte Name gilt ihr, nicht dem Dokument in der Post.
      if (namen.has(d.id)) neueNamen.set(id, namen.get(d.id)!);
    }
    await this.benenne(abgelegt, x.von, neueNamen);
  }

  /** Nach dem Auflösen: Absender und Zielmappe merken, die Dokumente benennen. */
  private async nachAufloesen(
    absender: Parameters<PostDienst['merkeAbsenderZiel']>[0],
    x: { post: string; ziel: string; dokumente: Dokument[]; von: string | null; namen: unknown },
  ): Promise<void> {
    await this.merkeAbsenderZiel(absender, x.post, x.ziel);
    await this.benenne(x.dokumente, x.von, gewaehlteNamen(x.namen));
  }

  /**
   * Abgelegte Dokumente heißen, wie beim Zuordnen gewählt (#2598), sonst nach der Namensregel ihres Registers (#1595). Ein
   * Fehler dabei hält das Zuordnen nicht auf – das Dokument behält dann seinen Namen.
   */
  private async benenne(dokumente: Array<{ id: string }>, von: string | null, namen: Map<string, string>): Promise<void> {
    const { dokumente: dienst } = this.teile;
    for (const { id } of dokumente) {
      const gewaehlt = namen.get(id);
      await (gewaehlt ? dienst.benenneBeimZuordnen(id, gewaehlt, von) : dienst.benenneNachRegel(id, von)).catch((x: Error) =>
        protokoll.modul('ablage').warn('Dokument beim Zuordnen nicht benannt', { dokument: id, fehler: x.message.slice(0, 200) }),
      );
    }
  }

  /** Kopie beim Zuordnen mit „Kopie in der Post behalten“: dieselbe Datei, Volltext mitnehmen, Leerseiten an der Kopie. */
  private async kopiere(
    d: Dokument,
    x: { ziel: Mappe; zielTyp: Mappentyp; reg: Register; von: string | null },
    plan: LeerseitenPlan | undefined,
  ): Promise<Dokument> {
    const neu = await this.repo.legeDokumentAn({
      ...d,
      id: randomUUID(),
      mappeId: x.ziel.id,
      registerKey: x.reg.key,
      erstellt: new Date().toISOString(),
      erstelltVon: x.von,
    });
    const fertig = await this.repo.ocrVonSha(d.sha256, neu.id);
    if (fertig)
      await this.repo.ocrSetze(neu.id, {
        stand: 'fertig',
        text: fertig.text,
        seiten: fertig.seiten,
        info: fertig.info,
        sprache: fertig.sprache ?? null,
      });
    else if (VolltextDienst.volltextAn(x.zielTyp, x.reg.key)) {
      await this.repo.ocrEinreihen([neu.id]);
      this.ocr?.anstossen();
    }
    if (plan) await this.teile.leerseiten.lasseWeg(neu.id, plan, x.von);
    return neu;
  }

  /**
   * Mappentypen, denen Ablago Post automatisch zuordnen darf (#337). Seit #1639 entscheidet „Was Ablago darf“ (nur bei
   * „Alles erledigen, ich prüfe danach“): alle außer denen mit „Hier nie automatisch zuordnen“; Archivmodus- und
   * Systemtypen nie (dort nur mit Bestätigung).
   */
  private async autoTypen(): Promise<Set<string>> {
    const folgt = await this.teile.mappentypen.zuordnenFolgt();
    return new Set((await this.repo.listeTypen()).filter((t) => folgt(t.id) && !t.archiv && !t.system).map((t) => t.id));
  }
  /** Steht „Was Ablago darf“ auf „Alles erledigen, ich prüfe danach“ (#1568)? */
  async allesErledigen() {
    return liesDarf(await this.kern.einstellungen?.lies(DARF_EINSTELLUNG))?.selbst === 'alles';
  }

  /** Darf Ablago von sich aus Post diesem Mappentyp zuordnen bzw. dort anlegen (#337, #1568, „Alles erledigen“)? */
  async automatischErlaubt(typId: string): Promise<boolean> {
    return (await this.allesErledigen()) && (await this.autoTypen()).has(typId);
  }

  /**
   * „Alles erledigen“ (#1568): Mappe aus der Post anlegen (`lege`) und die Post ihr zuordnen – in einer Transaktion, wie
   * #337 an der Erkennung festgehalten (für Rückgängig), aber ohne Aufgabe: dafür steht es unter „Zum Nachsehen“. Nur
   * für neue, eingehende Post, die noch nie automatisch zugeordnet war; sonst null.
   */
  async legeAusPostAn(postId: string, grund: string, lege: () => Promise<Mappe>): Promise<Mappe | null> {
    const post = await this.repo.holeMappe(postId);
    if (!post || auswahlText(post.werte.stand) !== POST_STAND.neu || auswahlText(post.werte.richtung) === POST_RICHTUNG.ausgehend)
      return null;
    const gespeichert = (await this.repo.erkennungLies(postId))?.ergebnis as PostErkennung | undefined;
    if (!gespeichert || gespeichert.auto) return null;
    // Wie #337: nur, wenn der Empfänger der Post die neue Mappe lesen darf – sonst wäre seine Post für ihn verschwunden.
    const empfaenger = alsListe(post.werte.an)[0] ?? post.erstelltVon;
    if (!empfaenger) return null;
    const dokumente = await this.repo.listeDokumente(postId);
    return this.inTransaktion(async () => {
      const ziel = await lege();
      if (!(await this.empfaengerDarfLesen(empfaenger, ziel.id))) throw new Fachfehler(409, t('meldungen.dienst.der-empfaenger-darf-die'));
      await this.ordneZu(postId, { ziel: ziel.id }, null, undefined, { grund });
      await this.repo.erkennungSchreibe(
        postId,
        {
          ...gespeichert,
          auto: {
            ziel: ziel.id,
            zeit: new Date().toISOString(),
            grund,
            dokumente: dokumente.map((d) => ({ id: d.id, register: d.registerKey })),
            aufgabe: null,
          },
        },
        gemerkterAbsender(gespeichert),
      );
      return ziel;
    });
  }

  /** Darf „An“ die Mappe lesen – bei einer Rolle (#2244) alle ihre Mitglieder, sonst wäre die Post für einen Teil verschwunden. */
  private async empfaengerDarfLesen(empfaenger: string, mappeId: string): Promise<boolean> {
    const wer = (await this.anschluss.istRolle(empfaenger)) ? await this.anschluss.mitglieder(empfaenger) : [empfaenger];
    for (const id of wer) if (!(await this.sichtbarFuer(id, [mappeId])).has(mappeId)) return false;
    return wer.length > 0;
  }

  /**
   * Erkannte Post automatisch zuordnen (#337), wenn „Was Ablago darf“ auf „Alles erledigen, ich prüfe danach“ steht
   * (#1639), die Erkennung sicher ist (siehe sichereZuordnung) und der Zieltyp keine Ausnahme ist. Nie: neue Mappen anlegen, Post ohne Leserecht des Empfängers zuordnen,
   * Archivmodus-Typen. Danach eine Aufgabe „Automatisch zugeordnet – bitte prüfen“ an den Empfänger (Feld „Für“,
   * sonst wer die Post ins DMS gebracht hat), mit Rückgängig. Je Post höchstens einmal.
   */
  async automatischZuordnen(postId: string, e: PostErkennung): Promise<{ ziel: string } | { nicht: string }> {
    const log = protokoll.modul('ablage');
    if (e.auto) return { nicht: t('meldungen.dienst.schon-einmal-automatisch-zugeordnet') };
    if (!(await this.allesErledigen())) return { nicht: t('meldungen.dienst.zuordnen-nur-bei-alles') };
    const autoTypen = await this.autoTypen();
    if (!autoTypen.size) return { nicht: t('meldungen.dienst.bei-keinem-mappentyp-eingeschaltet') };
    const post = await this.repo.holeMappe(postId);
    const typ = post && (await this.repo.holeTyp(post.typId));
    if (!post || typ?.system !== 'post') return { nicht: t('meldungen.dienst.keine-post') };
    if (auswahlText(post.werte.stand) !== POST_STAND.neu || auswahlText(post.werte.richtung) === POST_RICHTUNG.ausgehend)
      return { nicht: t('meldungen.dienst.nicht-neu-oder-ausgehend') };
    const s = this.sichereZuordnung(e, autoTypen);
    const nicht = (grund: string) => {
      log.info('Post nicht automatisch zugeordnet', { post: postId, grund });
      return { nicht: grund };
    };
    if (!s.ziel) return nicht(s.grund);
    const empfaenger = alsListe(post.werte.an)[0] ?? post.erstelltVon;
    if (!empfaenger) return nicht(t('meldungen.dienst.niemand-der-es-pruefen'));
    if (!(await this.empfaengerDarfLesen(empfaenger, s.ziel.mappeId))) return nicht(t('meldungen.dienst.der-empfaenger-darf-die'));
    const ziel = await this.repo.holeMappe(s.ziel.mappeId);
    const zielTyp = ziel && (await this.repo.holeTyp(ziel.typId));
    if (!ziel || !zielTyp || zielTyp.archiv) return nicht(t('meldungen.dienst.zielmappe-fehlt-oder-ist'));
    const dokumente = await this.repo.listeDokumente(post.id);
    if (dokumente.length && !zielTyp.register.some((r) => r.art === 'dokumente')) return nicht(t('meldungen.dienst.zielmappe-hat-kein'));
    const absender = (await this.repo.bezuege([e.eindeutig!])).get(e.eindeutig!)?.titel ?? '';
    const grund = s.grund.replace('Absender eindeutig', `Absender „${absender}“ eindeutig`);
    const zielTitel = await this.titel(ziel);
    let aufgabe: Aufgabe | null = null;
    await this.inTransaktion(async () => {
      await this.ordneZu(post.id, { ziel: ziel.id }, null, undefined, { grund });
      aufgabe = await this.neueAufgabe({
        id: randomUUID(),
        mappeId: post.id,
        ...((await this.anschluss.istRolle(empfaenger)) ? { empfaengerId: null, rolle: empfaenger } : { empfaengerId: empfaenger }),
        art: 'zugeordnet',
        text: t('meldungen.dienst.automatisch-zugeordnet-zu-bitte', { zielTitel }),
        feldKey: `auto:${ziel.id}`,
        erstellt: new Date().toISOString(),
        erstelltVon: null,
        erledigt: null,
        erledigtVon: null,
      });
      aufgabe = await this.leiteUm(aufgabe);
      await this.repo.erkennungSchreibe(
        post.id,
        {
          ...e,
          auto: {
            ziel: ziel.id,
            zeit: new Date().toISOString(),
            grund,
            dokumente: dokumente.map((d) => ({ id: d.id, register: d.registerKey })),
            aufgabe: aufgabe.id,
          },
        },
        gemerkterAbsender(e),
      );
    });
    log.info('Post automatisch zugeordnet', { post: post.id, ziel: ziel.id, empfaenger, dokumente: dokumente.length });
    return { ziel: ziel.id };
  }

  /**
   * Rückgängig aus der Aufgabe „Automatisch zugeordnet – bitte prüfen“ (#337): Dokumente zurück in die Post (in ihr
   * altes Register), Verweis weg, Stand wieder „Neu“ (wenn sie sonst nirgends zugeordnet ist), Aufgabe erledigt.
   * Danach ordnet die Erkennung diese Post nie wieder von selbst zu.
   */
  async automatikRueckgaengig(aufgabeId: string, ich: { id: string; rolle: string }, z?: Zugriff) {
    const a = await this.eigeneAufgabe(aufgabeId, ich);
    if (a.art !== 'zugeordnet' || a.erledigt) throw new Fachfehler(409, t('meldungen.dienst.diese-aufgabe-gehoert-zu'));
    return this.zuordnungZurueck(a.mappeId, ich, z, a.id);
  }

  /**
   * Automatische Zuordnung einer Post zurücknehmen (#337) – aus der Aufgabe oder aus „Zum Nachsehen“ (#1568, dort ohne
   * Aufgabe; die erledigt „Zum Nachsehen“ selbst). Braucht Bearbeiten an der Post.
   */
  async zuordnungZurueck(postId: string, ich: { id: string; rolle: string }, z?: Zugriff, aufgabeId?: string) {
    const post = await this.pruefeRecht(z, postId, 'U');
    const typ = (await this.repo.holeTyp(post.typId))!;
    const gespeichert = (await this.repo.erkennungLies(post.id))?.ergebnis as PostErkennung | undefined;
    const auto = gespeichert?.auto;
    if (!gespeichert || !auto || auto.rueckgaengig) throw new Fachfehler(409, t('meldungen.dienst.diese-automatische-zuordnung-ist'));
    const ziel = await this.repo.holeMappe(auto.ziel);
    let zurueck = 0;
    await this.inTransaktion(async () => {
      for (const x of auto.dokumente) {
        const d = await this.repo.holeDokument(x.id);
        // Anlagen (#998) kommen mit ihrem Hauptdokument zurück.
        if (d?.anlageZu && auto.dokumente.some((y) => y.id === d.anlageZu)) {
          if (d.mappeId === auto.ziel || d.mappeId === post.id) zurueck++;
          continue;
        }
        if (!d || d.mappeId !== auto.ziel) continue;
        const reg =
          typ.register.find((r) => r.key === x.register && r.art === 'dokumente') ?? typ.register.find((r) => r.art === 'dokumente');
        if (!reg) continue;
        await this.repo.verschiebeDokument(d.id, post.id, reg.key);
        zurueck++;
      }
      const bezug = alsListe(post.werte.bezug).filter((id) => id !== auto.ziel);
      await this.schreibeSystemMappe(typ, post.id, { bezug, stand: bezug.length ? post.werte.stand : POST_STAND.neu }, ich.id);
      const zielTitel = ziel ? await this.titel(ziel) : t('meldungen.dienst.eine-geloeschte-mappe');
      const doks = zurueck ? t('meldungen.dienst.dokumente-zurueck-in-der', { anzahl: zurueck }) : '';
      await this.notiere(post.id, ich.id, 'zugeordnet', {
        text: t('meldungen.dienst.automatische-zuordnung-zu', { zielTitel, doks }),
        ziel: auto.ziel,
        rueckgaengig: true,
        dokumente: zurueck,
      });
      if (ziel)
        await this.notiere(ziel.id, ich.id, 'zugeordnet', {
          text: t('meldungen.dienst.automatische-zuordnung-der-post', {
            wert: auswahlText(post.werte.betreff) || t('meldungen.dienst.post'),
            doks,
          }),
          post: post.id,
          rueckgaengig: true,
          dokumente: zurueck,
        });
      const aufgabe = aufgabeId ?? auto.aufgabe;
      if (aufgabe) await this.kern.erledigeAufgabe(aufgabe, ich.id);
      await this.repo.erkennungSchreibe(
        post.id,
        { ...gespeichert, auto: { ...auto, rueckgaengig: { zeit: new Date().toISOString(), von: ich.id } } },
        gemerkterAbsender(gespeichert),
      );
      await this.postAufgaben(post.id, ich.id);
    });
    protokoll.modul('ablage').info('Automatische Zuordnung rückgängig gemacht', { post: post.id, ziel: auto.ziel, dokumente: zurueck });
    return { post: (await this.repo.holeMappe(post.id))!, dokumente: zurueck };
  }

  /**
   * „Post für dich“ erledigen (#192, #1001): Die Aufgabe legt seit #1001 die mitgelieferte Automatisierung „Post für dich“
   * an (Paket „Benachrichtigungen“; Art „Post für dich“, Schlüssel an:<Person aus „An“>, bis #1042 fuer:<…>) – der Kern
   * erledigt sie weiter selbst, auch die vor dem Update angelegten: Ist die Post zugeordnet oder erledigt oder zeigt
   * „An“ auf jemand anderen, ist die Aufgabe erledigt. Ebenso Aufgaben mit Anlass „Post“ (#724), sobald die Post nicht
   * mehr neu ist. Wer sie bekommt und wann sie entsteht, steht in der Automatisierung.
   */
  async postAufgaben(mappeId: string, von: string | null) {
    const m = await this.repo.holeMappe(mappeId);
    const offen = (await this.repo.offeneAufgaben({ mappeIds: [mappeId] })).filter((a) => a.art === 'post');
    const neu = !!m && auswahlText(m.werte.stand) === POST_STAND.neu;
    const an = neu ? (alsListe(m!.werte.an)[0] ?? null) : null;
    const schluessel = an ? `an:${an}` : null;
    for (const a of offen) if (a.feldKey !== schluessel) await this.kern.erledigeAufgabe(a.id, von);
    if (m && !neu) await this.erledigeNachAnlass(mappeId, (x) => x.art === 'post', t('meldungen.dienst.post-zugeordnet-2'));
  }
}
