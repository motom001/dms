/**
 * Mehrere Pakete in einem Ablauf (#405): planen, Startwerte, offene Pflichtangaben, Verweisquellen.
 */
import { regionenAusRegeln } from '../../../../shared/src/regionspaket';
import { createHash } from 'node:crypto';
import {
  type HerkunftPruefung,
  rechteZeilen,
  nachAbhaengigkeiten,
  PAKET_ID,
  passt,
  VERSION,
  type InstalliertesPaket,
  type Katalog,
  type KatalogPaket,
  type KatalogVersion,
  auswahlMitAbhaengigkeiten,
  mitLaenderteilen,
  katalogPaketZu,
  type AblaufPlan,
  type AblaufAusgelassen,
  haengenAn,
  type AblaufEingabe,
  darfStufe,
  dmsPasst,
  vergleicheVersion,
  type KatalogStufe,
  type KatalogStufen,
  type PaketCode,
  codeAusDarf,
} from '../../../../shared/src/pakete';
import { erlaubt, type PaketeGrenze, type PaketStufe } from '../../../../shared/src/darf';
import { istOffiziellerHerausgeber } from '../../../../shared/src/kennungen';
import {
  ueberfuehre,
  abschnittsfelder,
  pruefAktionen,
  type EinstellungFeld,
  type Verweisquelle,
} from '../../../../shared/src/paketeinstellungen';
import { Fachfehler } from '../../grundlagen/fehler';
import { t } from '../../sprache/sprache';
import { paketEinstellungen } from '../index';
import { type Manifest, type Paket } from './format';
import type { Fortschritt } from './fortschritt';
import { meldungen, offiziellBelegt, sammelKennungen } from './hilfen';
import { log } from './optionen';
import { mitPruefung, type Vorschau } from './plan';
import { SAMMEL_PAKETE_MAX } from './sammeldatei';
import { PaketInstallieren } from './installieren';
import { haeltKatalogEin, mitBeispielzahl, paketAusKatalog } from './aus-katalog';

/** So viele Archive lädt Ablago höchstens zugleich. */
const LADEN_ZUGLEICH = 4;

/** Ein Paket im Ablauf (#405): aus einer Sammeldatei (upload) oder aus einem Katalog (v, katalog). */
interface AblaufTeil {
  schluessel: string;
  paket: Paket;
  v?: KatalogVersion;
  katalog?: Katalog;
  herkunft: InstalliertesPaket['herkunft'];
  gewaehlt: boolean;
  fuer: string[];
  pruefung: HerkunftPruefung;
  upload?: string;
  /** Nur aus dem Katalog geplant (#2646): Das Archiv ist noch nicht geladen. */
  nurKatalog?: boolean;
}
/** Die Pakete eines Ablaufs und die Herkunft, die der Plan nennt. */
interface AblaufTeile {
  teile: AblaufTeil[];
  herkunft: HerkunftPruefung | null;
}
type Installierte = InstalliertesPaket[];
/**
 * Antworten aus dem Einrichtungsassistenten statt der gespeicherten, nur zum Planen: was Pakete dürfen (#1591) und das
 * Land (#2446).
 */
export interface AusEinrichtung {
  grenze?: PaketeGrenze;
  land?: string;
}
/** Wie der Ablauf geplant wird: nur aus dem Katalog, wo er genug sagt (#2646), und wem er seinen Stand meldet. */
interface PlanArt {
  nurKatalog?: boolean;
  fortschritt?: Fortschritt;
}

/** Ablauf über mehrere Pakete. */
export abstract class PaketAblauf extends PaketInstallieren {
  /**
   * Plan für einen gemeinsamen Ablauf (#405): alle Pakete samt Abhängigkeiten in der Reihenfolge der Installation, je
   * eine Vorschau (Namenskonflikte auch zwischen den Paketen), die Pflicht-Einstellungen, eine Herkunft und ein Prüfwert
   * aller zu bestätigenden Rechte. Es wird nichts gespeichert – die Installation rechnet den Plan neu.
   *
   * Der Plan kommt aus dem Katalog (#2646): Archive lädt erst die Installation. Nur wo der Katalog zu wenig sagt (ältere
   * oder fremde Kataloge, Regionspakete), lädt schon der Plan das Archiv.
   */
  async ablaufPlan(e: AblaufEingabe, einrichtung?: AusEinrichtung): Promise<AblaufPlan<Vorschau>> {
    return (await this.ablaufIntern(e, {}, {}, einrichtung, { nurKatalog: true })).plan;
  }

  protected async ablaufIntern(
    e: AblaufEingabe,
    namen: Record<string, Record<string, string>> = {},
    sichtNamen: Record<string, Record<string, string>> = {},
    einrichtung: AusEinrichtung = {},
    art: PlanArt = {},
  ) {
    const installierte = await this.d.kern.repo.listePakete();
    const dms = this.o.version();
    const probleme: string[] = [];
    const ausgelassen: AblaufAusgelassen[] = [];
    const uploads = Array.isArray(e.uploads) ? [...new Set(e.uploads.map(String))] : [];
    const { teile, herkunft } = uploads.length
      ? await this.teileAusUploads(uploads, installierte, probleme)
      : await this.teileAusKatalog(e, { installierte, dms, land: einrichtung.land, art }, probleme, ausgelassen);
    const pakete = await this.planeTeile(teile, namen, sichtNamen, einrichtung);
    // Ein Haken für alle Rechte: gilt nur für genau die Rechte, die der Administrator gesehen hat.
    const zuBestaetigen: RechteEintrag[] = pakete
      .filter((p) => p.vorschau.laeufer?.bestaetigen)
      .map((p) => [
        p.id,
        p.version,
        rechteZeilen(p.vorschau.laeufer!.rechte),
        ...(p.vorschau.laeufer!.dienstNeu ? [p.vorschau.paket.dienst] : []),
      ]);
    const q = await this.verweisquelle(null);
    const region = teile.find((x) => x.paket.region)?.paket.region;
    const plan: AblaufPlan<Vorschau> = {
      pakete,
      probleme,
      ...(ausgelassen.length ? { ausgelassen } : {}),
      ...(region ? { regionen: regionenAusRegeln(region) } : {}),
      herkunft,
      herkunftBestaetigen: teile.some((x) => x.pruefung.bestaetigen),
      rechte: { bestaetigen: zuBestaetigen.length > 0, stand: rechteStand(zuBestaetigen) },
      auswahl: { typen: q.anzeige.typen, benutzer: q.anzeige.benutzer, rollen: q.anzeige.rollen, sichten: q.anzeige.sichten },
    };
    return { plan, teile, zuBestaetigen };
  }

  /**
   * Hat die Person genau diese Rechte erlaubt? Ist der Stand ein anderer (#2646), gilt die Bestätigung nur, wenn sie zum
   * Plan aus dem Katalog gehört und jetzt nichts dazukommt: Lässt sich ein Paket nicht laden, fallen seine Rechte weg –
   * für die übrigen gilt die Bestätigung weiter.
   */
  protected async rechteErlaubt(
    e: AblaufEingabe & { rechteStand?: unknown },
    rechte: AblaufPlan<Vorschau>['rechte'],
    jetzt: RechteEintrag[],
  ): Promise<boolean> {
    if (!rechte.bestaetigen || e.rechteStand === rechte.stand) return true;
    if (typeof e.rechteStand !== 'string' || !Array.isArray(e.pakete)) return false;
    const { plan, zuBestaetigen } = await this.ablaufIntern(e, {}, {}, {}, { nurKatalog: true });
    if (plan.rechte.stand !== e.rechteStand) return false;
    const gesehen = new Set(zuBestaetigen.map((x) => JSON.stringify(x)));
    return jetzt.every((x) => gesehen.has(JSON.stringify(x)));
  }

  /** Sammeldatei (#461): die hochgeladenen Pakete; Abhängigkeiten müssen installiert oder in der Datei sein. */
  private async teileAusUploads(uploads: string[], installierte: Installierte, probleme: string[]): Promise<AblaufTeile> {
    const teile: AblaufTeil[] = [];
    if (uploads.length > SAMMEL_PAKETE_MAX) throw new Fachfehler(422, t('pakete.ablauf.fehler.zuviele', { max: SAMMEL_PAKETE_MAX }));
    const gelesen = await Promise.all(
      uploads.map(async (token) => {
        const u = await this.hochgeladen(token);
        return { token, u, id: u.paket.manifest.id, abhaengigkeiten: u.paket.manifest.abhaengigkeiten };
      }),
    );
    for (const g of gelesen)
      if (gelesen.filter((x) => x.id === g.id).length > 1)
        throw new Fachfehler(422, t('pakete.ablauf.fehler.doppelt', { name: g.u.paket.manifest.name }));
    const ordnung = nachAbhaengigkeiten(gelesen);
    if (!ordnung) probleme.push(t('pakete.ablauf.fehler.kreis'));
    for (const g of ordnung ?? gelesen) {
      // Ein Paket aus einem Katalog bekommt Updates nur von dort (wie beim einzelnen Hochladen).
      const da = installierte.find((x) => x.id === g.id);
      if (da && da.herkunft.art !== 'hochgeladen') probleme.push(t('pakete.ablauf.fehler.katalogupdate', { name: da.name }));
      for (const [a, bereich] of Object.entries(g.abhaengigkeiten)) {
        const mit = gelesen.find((x) => x.id === a);
        if (mit && !passt(mit.u.paket.manifest.version, bereich))
          probleme.push(
            t('pakete.ablauf.fehler.version', {
              name: g.u.paket.manifest.name,
              abh: mit.u.paket.manifest.name,
              bereich,
              version: mit.u.paket.manifest.version,
            }),
          );
        else if (!mit && !installierte.some((x) => x.id === a))
          probleme.push(t('pakete.ablauf.fehler.sammelfehlt', { name: g.u.paket.manifest.name, abh: a, bereich }));
      }
      const fuer = gelesen.filter((x) => x !== g && g.id in x.abhaengigkeiten).map((x) => x.id);
      teile.push({
        schluessel: g.token,
        paket: g.u.paket,
        herkunft: { art: 'hochgeladen', von: g.u.von.email, am: g.u.am },
        gewaehlt: true,
        fuer,
        pruefung: g.u.pruefung,
        upload: g.token,
      });
    }
    return { teile, herkunft: teile.find((x) => x.pruefung.bestaetigen)?.pruefung ?? teile[0]?.pruefung ?? null };
  }

  /**
   * Aus einem Katalog: die gewählten Pakete samt Abhängigkeiten. Neu installiert wird hier nur, was fehlt – Updates gehen
   * über „Aktualisieren“. Lässt sich ein Paket nicht laden, fällt nur es weg – und was es braucht (#646).
   */
  private async teileAusKatalog(
    e: AblaufEingabe,
    { installierte, dms, land, art }: { installierte: Installierte; dms: string; land?: string; art: PlanArt },
    probleme: string[],
    ausgelassen: AblaufAusgelassen[],
  ): Promise<AblaufTeile> {
    const { ids, versionen } = idsAusEingabe(e);
    const { katalog, url, pruefung } = await this.aktuellerKatalog(e.quelle ? String(e.quelle) : undefined);
    umgezogeneIds(katalog, ids, versionen);
    // Umgezogen (#1084): Unter einer früheren Id installiert zählt als schon installiert – das Update zieht es um.
    const schonDa = (id: string) =>
      installierte.find((x) => x.id === id) ?? installierte.find((x) => katalog.pakete.find((p) => p.id === id)?.ersetzt?.includes(x.id));
    for (const id of ids) {
      const da = schonDa(id);
      if (da) probleme.push(t('pakete.ablauf.fehler.schon', { name: da.name, version: da.version }));
    }
    // Herausgeber (#1084): Ist die Id schon von jemand anderem installiert, sagt der Plan das ausdrücklich.
    for (const id of ids) {
      const da = installierte.find((x) => x.id === id);
      const kp = da ? katalog.pakete.find((x) => x.id === id) : undefined;
      const fremd =
        da && kp
          ? this.andererHerausgeber({ id, herausgeber: kp.herausgeber } as Manifest, da, { herkunft: { art: 'katalog', url }, pruefung })
          : null;
      if (fremd) probleme.push(fremd);
    }
    const aus = auswahlMitAbhaengigkeiten(
      katalog,
      ids.filter((id) => !schonDa(id)),
      dms,
      installierte,
      versionen,
    );
    const mit = mitLaenderteilen(katalog, aus, { dms, installiert: installierte, land: land ?? (await this.land()) });
    probleme.push(...mit.probleme);
    const teile = await this.ladeKatalogTeile(mit.pakete, { katalog, url, pruefung }, ausgelassen, art);
    return { teile, herkunft: pruefung };
  }

  /** Die Pakete aus dem Katalog laden; was sich nicht laden lässt, fällt mit Grund weg – und was es braucht (#646). */
  private async ladeKatalogTeile(
    auswahl: ReturnType<typeof auswahlMitAbhaengigkeiten>['pakete'],
    { katalog, url, pruefung }: { katalog: Katalog; url: string; pruefung: HerkunftPruefung },
    ausgelassen: AblaufAusgelassen[],
    { nurKatalog, fortschritt }: PlanArt,
  ): Promise<AblaufTeil[]> {
    const teile: AblaufTeil[] = [];
    const nichtLadbar: string[] = [];
    fortschritt?.ladeAlle(auswahl.length);
    // Mehrere zugleich (#2622); die Reihenfolge der Installation bleibt die der Auswahl.
    const geladen = await mitHoechstens(auswahl, LADEN_ZUGLEICH, async (a) => {
      const kp = katalog.pakete.find((x) => x.id === a.id);
      const ausKatalog = nurKatalog ? nurAusKatalog(kp, a.version) : null;
      if (ausKatalog) return ausKatalog;
      fortschritt?.ladeBeginnt(a.id, kp?.name ?? a.id);
      try {
        const g = await this.lade(a.id, a.version, url);
        // Rechte, Einstellungen und Automatisierungen hat die Person aus dem Katalog gesehen: Das Archiv muss dazu passen.
        if (!haeltKatalogEin(g.paket, g.kp, g.v))
          throw new Fachfehler(422, t('meldungen.pakete.darf-passt-nicht', { name: g.kp.name, version: g.v.version }));
        return { paket: g.paket, v: g.v, nurKatalog: false };
      } catch (f) {
        return { fehler: f as Error };
      } finally {
        fortschritt?.ladeFertig(a.id);
      }
    });
    for (const [i, a] of auswahl.entries()) {
      const g = geladen[i];
      if (!g.fehler) {
        const { paket, v } = g;
        teile.push({
          schluessel: a.id,
          paket,
          v,
          nurKatalog: g.nurKatalog,
          katalog,
          herkunft: { art: 'katalog', url },
          gewaehlt: a.gewaehlt,
          fuer: a.fuer,
          pruefung,
        });
      } else {
        const kp = katalog.pakete.find((x) => x.id === a.id);
        nichtLadbar.push(a.id);
        ausgelassen.push({ id: a.id, name: kp?.name ?? a.id, version: a.version, grund: g.fehler.message });
        log.warn('Ablauf: Paket lässt sich nicht laden', { paket: a.id, version: a.version, fehler: meldungen(g.fehler) });
      }
    }
    if (!nichtLadbar.length) return teile;
    const mitAbh = auswahl.map((a) => ({
      id: a.id,
      abhaengigkeiten: katalog.pakete.find((x) => x.id === a.id)?.versionen.find((v) => v.version === a.version)?.abhaengigkeiten ?? {},
    }));
    for (const [id, an] of haengenAn(mitAbh, nichtLadbar)) {
      const i = teile.findIndex((x) => x.schluessel === id);
      if (i < 0) continue;
      const [x] = teile.splice(i, 1);
      ausgelassen.push({
        id,
        name: x.paket.manifest.name,
        version: x.paket.manifest.version,
        grund: t('pakete.ablauf.braucht.gescheitert', { name: katalog.pakete.find((k) => k.id === an)?.name ?? an }),
      });
    }
    return teile;
  }

  /** Je Paket die Vorschau (Namenskonflikte auch zwischen den Paketen des Ablaufs) und die offenen Pflichtangaben. */
  private async planeTeile(
    teile: AblaufTeil[],
    namen: Record<string, Record<string, string>>,
    sichtNamen: Record<string, Record<string, string>>,
    einrichtung: AusEinrichtung,
  ): Promise<AblaufPlan<Vorschau>['pakete']> {
    const geplant = { typen: new Set<string>(), sichten: new Set<string>() };
    const offizieller = await this.offiziell();
    const installierte = await this.d.kern.repo.listePakete();
    const nameVon = (id: string | undefined) =>
      id &&
      (teile.find((y) => y.paket.manifest.id === id)?.paket.manifest.name ??
        [...installierte, ...(offizieller?.pakete ?? [])].find((y) => y.id === id)?.name);
    const pakete: AblaufPlan<Vorschau>['pakete'] = [];
    for (const x of teile) {
      const id = x.paket.manifest.id;
      const geplantes = mitPruefung(
        await this.plane(x.paket, x.v, x.katalog ?? offizieller, namen[id] ?? {}, sichtNamen[id] ?? {}, {
          geplant,
          quelle: { herkunft: x.herkunft, pruefung: x.pruefung },
          ablauf: true,
          mit: teile.map((y) => y.paket),
          ...einrichtung,
          ...(x.upload ? { sammel: sammelKennungen(teile.map((y) => y.paket)) } : {}),
        }),
        x.pruefung,
      );
      const vorschau = x.nurKatalog && x.v ? mitBeispielzahl(geplantes, x.v) : geplantes;
      // Abhängigkeiten im selben Ablauf fehlen noch nicht – sie kommen vorher dran.
      vorschau.abhaengigkeiten = vorschau.abhaengigkeiten.map((a) => {
        const mit = teile.find((y) => y.paket.manifest.id === a.id);
        return mit && !a.installiert ? { ...a, verfuegbar: mit.paket.manifest.version } : a;
      });
      const ergaenztName = nameVon(x.paket.manifest.ergaenzt?.paket);
      pakete.push({
        schluessel: x.schluessel,
        id,
        name: x.paket.manifest.name,
        version: x.paket.manifest.version,
        gewaehlt: x.gewaehlt,
        fuer: x.fuer,
        ...(x.v ? { groesse: x.v.groesse } : {}),
        ergaenzt: x.paket.manifest.ergaenzt ?? null,
        ...(ergaenztName ? { ergaenztName } : {}),
        vorschau,
        einstellungen: await this.offenePflicht(x.paket),
        aktionen: pruefAktionen(x.paket.einstellungen),
      });
    }
    return pakete;
  }

  /**
   * Pakete des offiziellen Katalogs nach „Was Ablago darf“ (#1566, #1591): für die Auswahl im Einrichtungsassistenten –
   * je Paket die Stufe, ob es unter `grenze` erlaubt ist (Grund in Worten) und seine Ziele im Internet. Die Stufe kommt
   * wie beim Installieren aus dem Manifest: Pakete ohne Code sind Vorlagen; für Pakete mit Code stehen die Angaben im
   * signierten Katalog (`darf`, #2022) – nur wo sie fehlen (ältere oder fremde Kataloge), lädt Ablago das Archiv (je
   * Archiv einmal, nach Prüfsumme gemerkt). Lässt sich eines nicht laden, gilt es als nicht erlaubt.
   */
  async katalogStufen(grenze: PaketeGrenze): Promise<KatalogStufen> {
    const installierte = await this.d.kern.repo.listePakete();
    const { katalog, url, pruefung } = await this.aktuellerKatalog();
    const dms = this.o.version();
    const pakete = await mitHoechstens(katalog.pakete, LADEN_ZUGLEICH, async (kp): Promise<KatalogStufe> => {
      const v =
        [...kp.versionen].sort((a, b) => vergleicheVersion(b.version, a.version)).find((x) => dmsPasst(dms, x.dms)) ?? kp.versionen[0];
      const ohne = { id: kp.id, netz: [], adressen: [] };
      if (!v?.code) return { ...ohne, stufe: 'vorlagen', ...this.erlaubtUnter(grenze, kp.name, 'vorlagen') };
      try {
        const c = v.darf ? { code: codeAusDarf(v.darf), herausgeber: v.darf.herausgeber ?? null } : await this.codeAngabe(kp.id, v, url);
        const herausgeber = c.herausgeber ?? this.standardHerausgeber({ art: 'katalog', url }, pruefung);
        const geprueft =
          !!herausgeber && (istOffiziellerHerausgeber(herausgeber) ? offiziellBelegt(pruefung) : pruefung.art === 'anbieter');
        const stufe = darfStufe({ id: kp.id, herausgeber, geprueft, code: c.code, mitCode: true }, installierte);
        return {
          id: kp.id,
          stufe,
          ...(stufe ? this.erlaubtUnter(grenze, kp.name, stufe) : { erlaubt: true }),
          netz: c.code?.netz ?? [],
          adressen: (c.code?.adressen ?? []).map((a) => a.name),
        };
      } catch (f) {
        log.warn('Einordnung nach „Was Ablago darf“: Paket lässt sich nicht laden', { paket: kp.id, fehler: meldungen(f) });
        return { ...ohne, stufe: 'netz', erlaubt: false, grund: t('pakete.darf.ungeprueft', { name: kp.name }) };
      }
    });
    return { signiert: pruefung.art === 'projekt' && pruefung.offiziell, pakete };
  }

  private erlaubtUnter(grenze: PaketeGrenze, name: string, stufe: PaketStufe) {
    return erlaubt(grenze, stufe) ? { erlaubt: true } : { erlaubt: false, grund: t(`werkbank.darf.grund.${stufe}`, { name }) };
  }

  /**
   * Code und Herausgeber aus dem Manifest eines Katalogpakets – je Archiv (Prüfsumme) einmal geladen. Gemerkt wird
   * schon der laufende Abruf: Der Assistent fragt die Einordnung mehrmals kurz hintereinander an, und jeder Aufruf
   * lud sonst alle Archive des Katalogs (über 100 MB) noch einmal. Ein gescheiterter Abruf wird vergessen.
   */
  private readonly codeAngaben = new Map<string, Promise<{ code: PaketCode | undefined; herausgeber: string | null }>>();
  private codeAngabe(id: string, v: KatalogVersion, url: string) {
    const da = this.codeAngaben.get(v.sha256);
    if (da) return da;
    const x = this.lade(id, v.version, url).then(({ paket }) => ({
      code: paket.code?.info,
      herausgeber: paket.manifest.herausgeber ?? null,
    }));
    this.codeAngaben.set(v.sha256, x);
    x.catch(() => this.codeAngaben.delete(v.sha256));
    return x;
  }

  /** Werte, mit denen ein Paket nach der Installation startet: Vorgaben, ggf. behaltene Werte (wie lege). */
  protected async startwerte(paket: Paket): Promise<Record<string, unknown>> {
    if (!paket.einstellungen) return {};
    const alt = await paketEinstellungen(this.d.kern, paket.manifest.id);
    return ueberfuehre(paket.einstellungen, alt?.werte ?? {}).werte;
  }

  /** Pflichtfelder in Abschnitten, die nach den Vorgaben leer bleiben (#405); Listen beginnen leer und fehlen nie. */
  private async offenePflicht(paket: Paket): Promise<EinstellungFeld[]> {
    if (!paket.einstellungen) return [];
    const w = await this.startwerte(paket);
    return abschnittsfelder(paket.einstellungen).filter(
      (f) =>
        f.pflicht &&
        (w[f.schluessel] === undefined ||
          w[f.schluessel] === null ||
          w[f.schluessel] === '' ||
          (Array.isArray(w[f.schluessel]) && !(w[f.schluessel] as unknown[]).length)),
    );
  }

  /** Auswahl für Verweise in Einstellungen; paket: für Mappentyp-Verweise ohne Präfix. */
  protected async verweisquelle(paket: string | null): Promise<Verweisquelle & { anzeige: AblaufPlan<Vorschau>['auswahl'] }> {
    const typen = await this.d.mappentypen.listeTypen();
    const installierte = await this.d.kern.repo.listePakete();
    const dmsTypen = await this.dmsTypen();
    const anzeige = {
      typen: typen.map((x) => ({
        id: x.id,
        name: x.name,
        felder: x.felder.filter((f) => f.typ !== 'passwort').map((f) => ({ key: f.key, label: f.label })),
      })),
      benutzer: this.o.benutzer ? await this.o.benutzer() : [],
      rollen: (await this.d.postSystemmappen.listeRollen()).map((r) => ({ id: r.id, name: r.name })),
      sichten: (await this.d.sichtenVerwaltung.listeSichten()).map((x) => ({ id: x.id, name: x.name })),
    };
    return {
      anzeige,
      typen: anzeige.typen,
      benutzer: anzeige.benutzer.map((x) => x.id),
      rollen: anzeige.rollen.map((x) => x.id),
      sichten: anzeige.sichten.map((x) => x.id),
      typVon: (vw: string) => {
        const [p, s] = vw.includes(':') ? vw.split(':') : [paket ?? '', vw];
        if (p === 'dms') return dmsTypen.get(s)?.id ?? null;
        return installierte.find((x) => x.id === p)?.typen[s] ?? null;
      },
    };
  }
}

/** Rechte eines Pakets, die zu bestätigen sind: Id, Version, Zeilen, ggf. der neue Dienst dahinter. */
type RechteEintrag = unknown[];
const rechteStand = (l: RechteEintrag[]) => createHash('sha256').update(JSON.stringify(l)).digest('hex');

/** Paket und Version nur aus dem Katalog (#2646) – null, wenn er dafür zu wenig sagt. */
function nurAusKatalog(kp: KatalogPaket | undefined, version: string) {
  const v = kp?.versionen.find((x) => x.version === version);
  const paket = kp && v ? paketAusKatalog(kp, v) : null;
  return paket && v ? { paket, v, nurKatalog: true } : null;
}

/** „id“ oder „id@1.2.0“ (bestimmte Version, z. B. aus der Versionsauswahl in der Werkbank); höchstens SAMMEL_PAKETE_MAX. */
function idsAusEingabe(e: AblaufEingabe): { ids: string[]; versionen: Record<string, string> } {
  const versionen: Record<string, string> = {};
  const ids = [
    ...new Set(
      (Array.isArray(e.pakete) ? e.pakete : []).map((x) => {
        const [id, ver] = String(x).split('@');
        if (ver !== undefined) versionen[id] = ver;
        return id;
      }),
    ),
  ];
  if (!ids.length) throw new Fachfehler(422, t('pakete.ablauf.fehler.leer'));
  if (ids.length > SAMMEL_PAKETE_MAX) throw new Fachfehler(422, t('pakete.ablauf.fehler.zuviele', { max: SAMMEL_PAKETE_MAX }));
  for (const id of ids)
    if (!PAKET_ID.test(id) || (versionen[id] !== undefined && !VERSION.test(versionen[id])))
      throw new Fachfehler(422, t('pakete.ablauf.fehler.id', { id }));
  return { ids, versionen };
}

/** Ältere Listen (Einrichtungsdatei, gemerkte Auswahl) mit einer umgezogenen Id (#1084): das Paket, das sie ersetzt. */
function umgezogeneIds(katalog: Katalog, ids: string[], versionen: Record<string, string>) {
  for (const [i, id] of ids.entries()) {
    const neu = katalog.pakete.some((p) => p.id === id) ? null : katalogPaketZu(katalog, id)?.id;
    if (neu) {
      ids[i] = neu;
      if (versionen[id] !== undefined) {
        versionen[neu] = versionen[id];
        delete versionen[id];
      }
    }
  }
}

/** `f` für alle Einträge, höchstens `n` zugleich; Ergebnisse in der Reihenfolge der Einträge. */
async function mitHoechstens<T, E>(liste: readonly T[], n: number, f: (x: T) => Promise<E>): Promise<E[]> {
  const erg: E[] = new Array<E>(liste.length);
  let i = 0;
  const arbeiter = async () => {
    while (i < liste.length) {
      const j = i++;
      erg[j] = await f(liste[j]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(n, liste.length) }, arbeiter));
  return erg;
}
