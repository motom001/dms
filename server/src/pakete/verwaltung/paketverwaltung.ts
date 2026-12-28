/**
 * Paketverwaltung, Stufe 1 (#188): Konfigurationspakete aus dem offiziellen Katalog ansehen,
 * installieren, aktualisieren und entfernen. Paketformat: motom001/dms-registry.
 *
 * - Angelegt wird über dieselben Funktionen wie in der Werkbank (mit allen Prüfregeln).
 * - Schlüssel bekommen das Paket-Präfix (<paket>_<schluessel>), Verweise <paket>:<schluessel> werden aufgelöst.
 * - dms:<kennung> verweist auf einen Mappentyp, den das DMS selbst mitbringt (#310), z. B. dms:rolle; dms:ablageort ist
 *   seit #883 ein Alias für basis:ablageort (DMS_ALIAS).
 * - Scheitert etwas, wird zurückgerollt: Es bleibt nichts halb angelegt.
 * - Ein Update ergänzt nur (neue Typen, Felder, Register, Sichten); es löscht und überschreibt nichts – außer Ansichten
 *   des Pakets, die noch so sind, wie das Paket sie geschrieben hat (Prüfwert, #1125, pakete/sichtstand.ts).
 */
import type { Fortschritt } from './fortschritt';
import {
  ergaenzungenVon,
  fehlendeTeile,
  istBeschaedigt,
  rechteZeilen,
  type SprachenBeimAbruf,
  type PaketAngehalten,
  type InstalliertesPaket,
  type AblaufErgebnis,
  haengenAn,
  type AblaufInstallation,
} from '../../../../shared/src/pakete';
import {
  adressfelder,
  EINTRAG_ID,
  listen,
  pruefeWerte,
  abschnittsfelder,
  pruefAktionen,
  type EinstellungFeld,
  type Einstellungsbeschreibung,
} from '../../../../shared/src/paketeinstellungen';
import { artVon } from '../../../../shared/src/erkennung';
import { Fachfehler } from '../../grundlagen/fehler';
import { type Schluessel } from '../katalogsignatur';
import { t } from '../../sprache/sprache';
import { nachweis } from '../../protokoll/nachweisjournal';
import { paketQuellen, setzePaketQuellen } from '../index';
import { einzuschalten } from './automatisierungen';
import { ersetzenAus, herkunftFehler, installierteErsetzt, meldungen, sammelKennungen, typWahlAus } from './hilfen';
import { type Handelnder, log, type Quelle } from './optionen';
import { type InstallierenEingabe, type UmbauEingabe, type Vorschau } from './plan';
import { Bedarfspakete } from './bedarfspakete';
import { Paketangebote } from './paketangebote';
import { PaketEntfernen } from './entfernen';
import { type Laenderteil } from './hochladen';
import {
  beigelegtesRegionspaket,
  darfStand,
  dokumenteFuer,
  entferntePakete,
  entfernteSprachen,
  merkeRegionspaket,
  nurSprachdaten,
  regionspaketLage,
  TEXTERKENNUNG,
  ueberGrenze,
} from '../index';
import { liesPaket } from './lesen';
import { liesZip } from './zip-lesen';

/** Plan und Pakete eines Ablaufs, wie ablaufIntern sie liefert. */
type AblaufIntern = Awaited<ReturnType<Paketverwaltung['ablaufIntern']>>;
type AblaufPlanIntern = AblaufIntern['plan'];
type AblaufTeileIntern = AblaufIntern['teile'];

/**
 * Die Paketverwaltung (#1278: aufgeteilt in Teil-Klassen, siehe basis.ts). Hier stehen die Schritte, die eine Bestätigung
 * brauchen: Fingerabdruck einer Quelle, Herausgeber und Rechte beim Installieren, Aktualisieren und im Ablauf.
 */
export class Paketverwaltung extends PaketEntfernen {
  /** Ergänzungen dort anbieten, wo sie fehlen (#2403). */
  readonly angebote = new Paketangebote({
    einstellungen: () => this.d.kern.einstellungen,
    installiert: () => this.d.kern.repo.listePakete(),
    an: () => this.d.erkennung.fehlendePakete.an(),
    helfer: async () => (await this.d.erkennung.fehlendePakete.katalogWissen()).helfer,
  });

  /** Pakete im Moment des Bedarfs selbst holen (#2389). */
  readonly beiBedarf = new Bedarfspakete({
    einstellungen: () => this.d.kern.einstellungen,
    installiert: () => this.d.kern.repo.listePakete(),
    ergaenzungen: async (paket) =>
      (await this.d.erkennung.fehlendePakete.katalogWissen()).ergaenzungen.filter((e) => e.paket === paket).map((e) => e.id),
    codeLeser: async () => (await this.d.erkennung.fehlendePakete.katalogWissen()).codeLeser,
    fuerDateityp: async (mime) =>
      (await this.angebote.liste()).filter((a) => a.volltext?.includes(mime) || a.umwandeln?.includes(mime)).map((a) => a.paket),
    mitCodeFeld: async (typId) => !!(await this.d.kern.repo.holeTyp(typId))?.felder.some((f) => artVon(f) === 'code'),
    typName: async (typId) => (await this.d.kern.repo.holeTyp(typId))?.name,
    plane: async (id, version) => {
      const { paket, v, katalog, pruefung, url } = await this.lade(id, version);
      const plan = await this.plane(paket, v, katalog, {}, {}, { quelle: { herkunft: { art: 'katalog', url }, pruefung } });
      return { paket, plan, offiziell: pruefung.offiziell && !pruefung.bestaetigen };
    },
    // Die Rechte sind mit „Was Ablago darf“ bestätigt: Die Antwort nennt die Folge, bevor man sie wählt.
    installiere: (liste, von = { id: null, email: null }) =>
      this.mitSperre(async () => {
        const ohneTeile = liste.map((x) => x.id);
        for (const x of liste) await this.installiere({ ...x, rechteBestaetigt: true, ohneTeile }, von);
      }),
    notiere: async (post, paket, typ) => {
      const grund = t('meldungen.nachsehen.grund-paket', { paket, typ });
      await this.d.nachsehen.notiere({ art: 'paket', mappe: post, post, felder: [], grund });
    },
  });

  /** Fingerabdruck muss genau der sein, den der Admin gesehen und bestätigt hat (wie beim ersten Kontakt mit SSH). */
  private static fingerabdruckBestaetigt(k: Schluessel, e: { fingerabdruck?: unknown }) {
    if (String(e.fingerabdruck ?? '') === k.fingerabdruck) return;
    throw new Fachfehler(
      409,
      t(e.fingerabdruck ? 'pakete.herkunft.fehler.schluessel.anders' : 'pakete.herkunft.fehler.schluessel.bestaetigen'),
      { schluessel: true, fingerabdruck: k.fingerabdruck },
    );
  }

  async quelleHinzufuegen(e: { url?: unknown; fingerabdruck?: unknown }, von: Handelnder): Promise<Quelle[]> {
    let u: URL;
    try {
      u = new URL(String(e.url ?? '').trim());
    } catch {
      throw new Fachfehler(422, 'Bitte eine vollständige Adresse eingeben, z. B. https://example.org/katalog.json.');
    }
    if (u.protocol !== 'https:') throw new Fachfehler(422, t('meldungen.pakete.kataloge-gehen-nur-ueber'));
    const url = u.toString();
    const liste = await paketQuellen(this.d.kern);
    if (url === this.katalogUrl || liste.some((q) => q.url === url))
      throw new Fachfehler(409, t('meldungen.pakete.diese-adresse-ist-schon'));
    if (liste.length >= 20) throw new Fachfehler(422, t('meldungen.pakete.hoechstens-20-weitere-kataloge'));
    // Eigener Schlüssel (#594): nur nach Bestätigung des Fingerabdrucks, nie stillschweigend.
    const k = await this.schluesselVon(url);
    if (k) Paketverwaltung.fingerabdruckBestaetigt(k.s, e);
    const am = new Date().toISOString();
    await setzePaketQuellen(this.d.kern, [
      ...liste,
      {
        url,
        aktiv: true,
        von: von.email,
        am,
        ...(k ? { schluessel: { pem: k.s.pem, fingerabdruck: k.s.fingerabdruck, von: von.email, am } } : {}),
      },
    ]);
    log.warn('Paketquelle hinzugefügt', { von: von.email, url, schluessel: k ? k.s.fingerabdruck : 'ohne Schlüssel' });
    return this.quellen();
  }

  /**
   * Schlüssel eines eigenen Katalogs bestätigen (#594): nach einer Sperre (Schlüssel geändert) oder wenn der
   * Anbieter erst später einen Schlüssel veröffentlicht. Ohne passenden Fingerabdruck: 409 mit dem Fingerabdruck.
   */
  async quelleSchluessel(e: { url?: unknown; fingerabdruck?: unknown }, von: Handelnder): Promise<Quelle[]> {
    const url = String(e.url ?? '');
    const q = (await paketQuellen(this.d.kern)).find((x) => x.url === url);
    if (!q) throw new Fachfehler(404, t('meldungen.pakete.diese-quelle-gibt-es'));
    const k = await this.schluesselVon(url);
    if (!k) throw new Fachfehler(404, t('pakete.herkunft.fehler.keinschluessel', { url }));
    Paketverwaltung.fingerabdruckBestaetigt(k.s, e);
    await this.aendereQuelle(url, {
      schluessel: { pem: k.s.pem, fingerabdruck: k.s.fingerabdruck, von: von.email, am: new Date().toISOString() },
      gesperrt: null,
    });
    this.kataloge.delete(url);
    log.warn('Katalogschlüssel bestätigt', {
      von: von.email,
      url,
      schluessel: k.s.fingerabdruck,
      vorher: q.schluessel?.fingerabdruck ?? 'ohne Schlüssel',
    });
    return this.quellen();
  }

  /** Erstmals ein Herausgeber (#1084, Sicherheit C): ohne ausdrückliche Bestätigung kein Update. */
  private static herausgeberBestaetigen(plan: Vorschau, e: { herausgeberBestaetigt?: boolean }) {
    if (plan.herausgeberBestaetigen && e.herausgeberBestaetigt !== true) {
      throw new Fachfehler(409, t('meldungen.pakete.herausgeber-erstmals', { herausgeber: plan.herausgeberBestaetigen }), {
        herausgeber: plan.herausgeberBestaetigen,
      });
    }
  }

  /** Rechte eines Pakets mit Code verlangen eine ausdrückliche Bestätigung (#338). */
  private static rechteBestaetigen(plan: Vorschau, e: { rechteBestaetigt?: boolean }) {
    if (plan.laeufer?.bestaetigen && e.rechteBestaetigt !== true) {
      throw new Fachfehler(409, t('meldungen.pakete.enthaelt-code-der-in', { name: plan.paket.name }), {
        rechte: rechteZeilen(plan.laeufer.rechte),
      });
    }
  }

  /**
   * Das beigelegte „Region Deutschland“ installieren (#2333), ohne Internet: dieselbe Prüfung und Grenze wie sonst. Es
   * stammt aus dem offiziellen Katalog (Prüfsumme im Programm), deshalb kommen auch Updates von dort. `vonSelbst`: nur,
   * wenn „Was Ablago darf“ das vorsieht; die Übersicht sagt es danach.
   */
  async installiereRegionspaket(von: Handelnder, vonSelbst = false): Promise<InstalliertesPaket | null> {
    const einst = this.d.kern.einstellungen;
    const lage = await regionspaketLage(einst, () => this.d.kern.repo.listePakete());
    if (vonSelbst ? lage !== 'installieren' : lage !== 'installieren' && lage !== 'anbieten') return null;
    const paket = liesPaket(liesZip(beigelegtesRegionspaket()));
    const herkunft: InstalliertesPaket['herkunft'] = { art: 'katalog', url: this.katalogUrl };
    const pruefung = { art: 'projekt', offiziell: true, bestaetigen: false } as const;
    const vorschau = await this.plane(paket, undefined, undefined, {}, {}, { quelle: { herkunft, pruefung } });
    if (vorschau.probleme.length) throw new Fachfehler(409, vorschau.probleme[0], { gruende: vorschau.probleme });
    const p = await this.lege(paket, herkunft, undefined, vorschau, false, von, null);
    await merkeRegionspaket(einst, 'installiert', vonSelbst);
    log.info('Beigelegtes Regionspaket installiert', { von: von.email, paket: p.id, version: p.version, vonSelbst });
    void nachweis('betrieb.paket', { aktion: 'installiert', paket: p.id, version: p.version, vorher: null, von: von.email });
    return p;
  }

  /**
   * Nach dem Abruf der Kataloge (#2382): welche Sprachen die Dokumente haben, damit die Oberfläche nur passende
   * Zusatzsprachen anbietet. Bei „Alles erledigen, ich prüfe danach“ installiert Ablago passende der Texterkennung gleich.
   */
  async sprachenBeimAbruf(von: Handelnder): Promise<SprachenBeimAbruf> {
    const erkannt = await this.d.kern.repo.ocrSprachen();
    const entfernt = await entfernteSprachen(this.d.kern.einstellungen);
    return { erkannt, entfernt, installiert: await this.installiereSprachen(erkannt, entfernt, von) };
  }

  /** Scheitert eine Sprache, steht das im Protokoll; der Abruf und die übrigen laufen weiter, der Hinweis bietet sie an. */
  private async installiereSprachen(erkannt: Record<string, number>, entfernt: string[], von: Handelnder) {
    const fertig: SprachenBeimAbruf['installiert'] = [];
    const katalog = this.kataloge.get(this.katalogUrl);
    if (!katalog?.pruefung.offiziell || katalog.pruefung.bestaetigen) return fertig;
    if ((await darfStand(this.d.kern.einstellungen)).selbst !== 'alles') return fertig;
    const alle = await this.d.kern.repo.listePakete();
    const haupt = alle.find((p) => p.id === TEXTERKENNUNG);
    if (!haupt || haupt.angehalten || haupt.herkunft.art !== 'katalog' || haupt.herkunft.url !== this.katalogUrl) return fertig;
    for (const e of ergaenzungenVon(katalog.katalog, TEXTERKENNUNG, this.o.version(), alle)) {
      const anzahl = dokumenteFuer(e.id, erkannt, entfernt);
      if (!anzahl) continue;
      try {
        if (!nurSprachdaten((await this.lade(e.id, e.version)).paket)) continue;
        await this.mitSperre(() => this.installiere({ id: e.id, version: e.version, rechteBestaetigt: true }, von));
        fertig.push({ id: e.id, name: e.name, anzahl });
        log.info('Zusatzsprache von selbst installiert', { paket: e.id, version: e.version, dokumente: anzahl });
      } catch (f) {
        log.warn('Zusatzsprache nicht von selbst installiert', { paket: e.id, grund: (f as Error).message });
      }
    }
    return fertig;
  }

  /**
   * Ein Paket und seine Länderteile (#2442) zusammen anlegen: Scheitert ein Teil, ist nichts verändert. Geplant wird ein
   * Teil erst, wenn sein Hauptpaket steht.
   */
  private async mitLaenderteilen(
    teile: Laenderteil[],
    herkunft: InstalliertesPaket['herkunft'],
    von: Handelnder,
    haupt: () => Promise<InstalliertesPaket>,
  ): Promise<InstalliertesPaket> {
    if (!teile.length) return haupt();
    const neu = await this.d.kern.inTransaktion(async () => {
      const p = await haupt();
      for (const { paket, v, katalog, pruefung } of teile) {
        const plan = await this.plane(paket, v, katalog, {}, {}, { quelle: { herkunft, pruefung } });
        if (plan.probleme.length)
          throw new Fachfehler(409, `${paket.manifest.name}: ${plan.probleme[0]}`, {
            gruende: plan.probleme.map((x) => `${paket.manifest.name}: ${x}`),
          });
        await this.lege(paket, herkunft, v, plan, false, von, null);
      }
      return p;
    });
    for (const { paket } of teile) {
      const { id, version } = paket.manifest;
      log.info('Länderteil installiert', { von: von.email, paket: id, version, zu: neu.id });
      void nachweis('betrieb.paket', { aktion: 'installiert', paket: id, version, vorher: null, von: von.email });
    }
    return neu;
  }

  /**
   * Installieren aus einem Katalog oder hochgeladen; mit `mitAbhaengigkeiten` vorher fehlende Abhängigkeiten.
   * Nicht aus dem offiziellen Katalog nur mit ausdrücklicher Bestätigung (#189).
   */
  async installiere(e: InstallierenEingabe, von: Handelnder): Promise<InstalliertesPaket> {
    const hoch = e.upload ? await this.hochgeladen(e.upload) : null;
    const quelle = hoch ? null : await this.erlaubt(e.quelle ? String(e.quelle) : undefined);
    const geladen = hoch
      ? { paket: hoch.paket, v: undefined, katalog: await this.offiziell(), pruefung: hoch.pruefung }
      : await this.lade(String(e.id ?? ''), e.version ? String(e.version) : undefined, quelle!);
    // Herkunft (#189, #594): bestätigen, wenn keine gültige Signatur sie belegt.
    if (geladen.pruefung.bestaetigen && e.bestaetigt !== true) throw herkunftFehler(geladen.pruefung, quelle === this.katalogUrl);
    const { paket, v } = geladen;
    const id = paket.manifest.id;
    const installiertJetzt = await this.d.kern.repo.listePakete();
    const alt = installiertJetzt.find((p) => p.id === id) ?? installierteErsetzt(installiertJetzt, paket.manifest) ?? null;
    const herkunft: InstalliertesPaket['herkunft'] = hoch
      ? { art: 'hochgeladen', von: hoch.von.email, am: hoch.am }
      : { art: 'katalog', url: quelle! };
    if (alt) {
      // Herausgeber (#1084) zuerst: Dieselbe Id von jemand anderem ist kein Update, gleich aus welcher Quelle.
      const fremd = this.andererHerausgeber(paket.manifest, alt, { herkunft, pruefung: geladen.pruefung });
      if (fremd) throw new Fachfehler(409, fremd, { gruende: [fremd] });
      // Ein hochgeladenes Paket aktualisiert man durch erneutes Hochladen einer höheren Version.
      if (!hoch) throw new Fachfehler(409, t('meldungen.pakete.ist-schon-installiert-aktualisieren', { name: alt.name }));
      if (alt.herkunft.art !== 'hochgeladen') throw new Fachfehler(409, t('meldungen.pakete.stammt-aus-einem-katalog', { name: alt.name }));
    }
    // Ein Paket aus einer Sammeldatei einzeln: fremde_typen zählen nur, wenn sie schon installiert sind (#1084).
    const vorschau = await this.plane(paket, v, geladen.katalog, e.namen ?? {}, e.sichtNamen ?? {}, {
      quelle: { herkunft, pruefung: geladen.pruefung },
      ...(hoch?.sammel ? { sammel: new Set<string>() } : {}),
    });
    const fehlen = vorschau.abhaengigkeiten.filter((a) => !a.installiert);
    if (fehlen.length && (!e.mitAbhaengigkeiten || alt)) {
      throw new Fachfehler(
        409,
        t('meldungen.pakete.es-fehlen-pakete-die', {
          name: paket.manifest.name,
          map: fehlen.map((a) => `${a.id} ${a.bereich}`).join(', '),
        }),
        { gruende: fehlen.map((a) => (a.verfuegbar ? `${a.id}: im Katalog gibt es ${a.verfuegbar}` : `${a.id}: nicht im Katalog`)) },
      );
    }
    // Namen zuerst (#1123): Was sich umbenennen lässt, meldet die Installation mit Vorschlag – bevor etwas angelegt wird.
    const konflikte = [...vorschau.typen, ...vorschau.sichten].filter((x) => x.konflikt);
    if (konflikte.length)
      throw new Fachfehler(409, t('meldungen.pakete.einige-namen-gibt-es'), { gruende: vorschau.namenskonflikte, konflikte: true });
    if (vorschau.probleme.length) throw new Fachfehler(409, vorschau.probleme[0], { gruende: vorschau.probleme });
    Paketverwaltung.rechteBestaetigen(vorschau, e);
    Paketverwaltung.herausgeberBestaetigen(vorschau, e);
    this.umbauBestaetigen(vorschau, e);
    this.sichtenErsetzen.set(vorschau, ersetzenAus(e));
    this.typWahl.set(vorschau, typWahlAus(e));
    // Abhängigkeiten mit Code installiert das DMS nicht still mit: ihre Rechte bestätigt man an ihnen selbst (#338).
    for (const a of fehlen) {
      if (!a.verfuegbar) continue;
      const dep = await this.lade(a.id, a.verfuegbar, quelle ?? this.katalogUrl);
      if (dep.paket.code)
        throw new Fachfehler(409, t('meldungen.pakete.die-abhaengigkeit-enthaelt-code', { name: dep.paket.manifest.name }), {
          gruende: [`${a.id}: enthält Code`],
        });
    }
    for (const a of fehlen) {
      if (!a.verfuegbar) throw new Fachfehler(409, t('meldungen.pakete.die-abhaengigkeit-gibt-es', { id: a.id, bereich: a.bereich }));
      // Abhängigkeiten aus derselben Quelle; bei hochgeladenen Paketen aus dem offiziellen Katalog.
      // Beispiele der Abhängigkeit mit, wenn welche gewünscht sind – die eigenen Beispiele können auf sie zeigen (#347).
      await this.installiere(
        {
          id: a.id,
          version: a.verfuegbar,
          beispiele: e.beispiele === true,
          mitAbhaengigkeiten: true,
          quelle: quelle ?? this.katalogUrl,
          bestaetigt: e.bestaetigt,
          ohneTeile: [...(e.ohneTeile ?? []), id],
        },
        von,
      );
    }
    const teile = !hoch && geladen.katalog ? await this.laenderteile(id, geladen.katalog, quelle!, e.ohneTeile) : [];
    const datensatz = await this.mitLaenderteilen(teile, herkunft, von, () =>
      this.lege(paket, herkunft, v, vorschau, e.beispiele === true && !alt, von, alt, einzuschalten(e.automatisierungen, paket)),
    );
    if (hoch) await this.vergissUpload(String(e.upload));
    log.info(alt ? 'Paket aktualisiert (hochgeladen)' : 'Paket installiert', {
      von: von.email,
      paket: id,
      version: paket.manifest.version,
      ...(alt ? { vorher: alt.version } : {}),
      herkunft: hoch ? 'hochgeladen' : quelle,
      pruefung: geladen.pruefung.art + (geladen.pruefung.stand ? ` (Katalog vom ${geladen.pruefung.stand})` : ''),
      typen: Object.keys(datensatz.typen).length,
      sichten: Object.keys(datensatz.sichten).length,
    });
    void nachweis('betrieb.paket', {
      aktion: alt ? 'aktualisiert' : 'installiert',
      paket: id,
      version: paket.manifest.version,
      vorher: alt?.version ?? null,
      von: von.email,
    });
    return datensatz;
  }

  /**
   * Anhalten (#1563): Läufer, Ereignisse, Aufträge, Leistungen, Aktionen und Automatisierungen des Pakets ruhen;
   * Mappentypen, Mappen, Ansichten, Vorlagen, Einstellungen und Geheimnisse bleiben. `darf`: beim Senken von „Was
   * Ablago darf“ (#1562), mit der Stufe, die nicht mehr erlaubt ist.
   */
  async halteAn(id: string, von: Handelnder, grund: PaketAngehalten['grund'] = 'hand', stufe?: PaketAngehalten['stufe']) {
    const p = (await this.d.kern.repo.listePakete()).find((x) => x.id === id);
    if (!p) throw new Fachfehler(404, t('meldungen.pakete.ist-nicht-installiert', { id }));
    if (p.angehalten) return p;
    const neu: InstalliertesPaket = {
      ...p,
      angehalten: { grund, ...(stufe ? { stufe } : {}), am: new Date().toISOString(), von: von.email ?? '' },
    };
    await this.d.kern.repo.speicherePaket(neu);
    await this.o.laeufer?.codeGeaendert?.();
    log.warn('Paket angehalten', { von: von.email, paket: id, grund });
    void nachweis('betrieb.paket', { aktion: 'angehalten', paket: id, version: p.version, grund, von: von.email });
    return neu;
  }

  /** Fortsetzen (#1563) ohne Neueinrichtung – nur, wenn „Was Ablago darf“ das Paket erlaubt (sonst 409 mit Grund in Worten). */
  async setzeFort(id: string, von: Handelnder) {
    const alle = await this.d.kern.repo.listePakete();
    const p = alle.find((x) => x.id === id);
    if (!p) throw new Fachfehler(404, t('meldungen.pakete.ist-nicht-installiert', { id }));
    if (!p.angehalten) return p;
    const { pakete } = await darfStand(this.d.kern.einstellungen);
    const nein = ueberGrenze(alle, pakete).find((x) => x.id === id);
    if (nein) throw new Fachfehler(409, `${nein.grund} ${t('werkbank.darf.grund.erlauben')}`, { darf: true });
    const neu: InstalliertesPaket = { ...p };
    delete neu.angehalten;
    await this.d.kern.repo.speicherePaket(neu);
    await this.o.laeufer?.codeGeaendert?.();
    log.info('Paket fortgesetzt', { von: von.email, paket: id });
    void nachweis('betrieb.paket', { aktion: 'fortgesetzt', paket: id, version: p.version, von: von.email });
    return neu;
  }

  /**
   * Reparieren (#1551): fehlende eigene Mappentypen und Ansichten derselben Version neu anlegen – aus der Quelle des
   * Pakets, in einer Transaktion wie das Entfernen; scheitert es, bleibt alles wie vorher. Vorhandene Mappen,
   * Mappentypen und Einstellungen bleiben, wie sie sind. Fehlen nur Ansichten, ist es „Wiederherstellen“ (#2643): dann
   * kommen auch die mit „So lassen“ weggelassenen zurück.
   */
  async repariere(id: string, von: Handelnder): Promise<InstalliertesPaket> {
    const alt = (await this.d.kern.repo.listePakete()).find((p) => p.id === id);
    if (!alt) throw new Fachfehler(404, t('meldungen.pakete.ist-nicht-installiert', { id }));
    const typIds = new Set((await this.d.mappentypen.listeTypen()).map((x) => x.id));
    const sichtIds = new Set((await this.d.sichtenVerwaltung.listeSichten()).map((x) => x.id));
    const stand = fehlendeTeile(alt, typIds, sichtIds);
    if (!stand) return alt;
    const fehlt = istBeschaedigt(stand) ? stand : { typen: [], sichten: [...stand.sichten, ...(stand.weggelassen ?? [])] };
    if (alt.herkunft.art !== 'katalog') throw new Fachfehler(409, t('werkbank.pakete.reparieren.hochgeladen', { name: alt.name }));
    const quelle = await this.erlaubt(alt.herkunft.url);
    const { paket, v, katalog, pruefung } = await this.lade(id, alt.version, quelle, true);
    const ohne = (m: Record<string, string>, weg: string[]) => Object.fromEntries(Object.entries(m).filter(([k]) => !weg.includes(k)));
    const neu = await this.d.kern.inTransaktion(async () => {
      // Ohne die fehlenden Teile gilt die Installation als Stand vor ihnen: Die Vorschau plant sie neu.
      const bereinigt: InstalliertesPaket = { ...alt, typen: ohne(alt.typen, fehlt.typen), sichten: ohne(alt.sichten, fehlt.sichten) };
      bereinigt.ohneSichten = alt.ohneSichten?.filter((k) => !fehlt.sichten.includes(k));
      await this.d.kern.repo.speicherePaket(bereinigt);
      const plan = await this.plane(paket, v, katalog, {}, {}, { quelle: { herkunft: alt.herkunft, pruefung } });
      const gleich = t('meldungen.pakete.version-ist-schon-installiert', { version: alt.version });
      plan.probleme = plan.probleme.filter((x) => x !== gleich);
      if (plan.probleme.length) throw new Fachfehler(409, plan.probleme[0], { gruende: plan.probleme });
      return this.lege(paket, alt.herkunft, v, plan, false, von, bereinigt, []);
    });
    log.info('Paket repariert', {
      von: von.email,
      paket: id,
      version: alt.version,
      typen: fehlt.typen.join(', ') || '–',
      sichten: fehlt.sichten.join(', ') || '–',
    });
    void nachweis('betrieb.paket', { aktion: 'repariert', paket: id, version: alt.version, vorher: alt.version, von: von.email });
    return neu;
  }

  /** „So lassen“ (#2643): gelöschte Ansichten bleiben weg, auch nach Updates; der Hinweis am Paket ist damit erledigt. */
  async lasseSichtenWeg(id: string, von: Handelnder): Promise<InstalliertesPaket> {
    const p = (await this.d.kern.repo.listePakete()).find((x) => x.id === id);
    if (!p) throw new Fachfehler(404, t('meldungen.pakete.ist-nicht-installiert', { id }));
    const sichtIds = new Set((await this.d.sichtenVerwaltung.listeSichten()).map((x) => x.id));
    const weg = Object.keys(p.sichten).filter((k) => !sichtIds.has(p.sichten[k]));
    const neu: InstalliertesPaket = { ...p, ohneSichten: weg };
    await this.d.kern.repo.speicherePaket(neu);
    log.info('Gelöschte Ansichten eines Pakets bleiben weg', { von: von.email, paket: id, sichten: weg.join(', ') || '–' });
    return neu;
  }

  /** Update aus der Quelle des Pakets: ergänzt nur – neue Typen, Felder, Register, Sichten. */
  async aktualisiere(
    id: string,
    e: {
      version?: string;
      bestaetigt?: boolean;
      rechteBestaetigt?: boolean;
      herausgeberBestaetigt?: boolean;
      automatisierungen?: string[];
    } & UmbauEingabe,
    von: Handelnder,
  ): Promise<InstalliertesPaket> {
    const alt = (await this.d.kern.repo.listePakete()).find((p) => p.id === id);
    if (!alt) throw new Fachfehler(404, t('meldungen.pakete.ist-nicht-installiert', { id }));
    if (alt.herkunft.art !== 'katalog') throw new Fachfehler(409, t('meldungen.pakete.ein-hochgeladenes-paket'));
    const quelle = await this.erlaubt(alt.herkunft.url);
    const { paket, v, katalog, pruefung } = await this.lade(id, e.version ? String(e.version) : undefined, quelle, true);
    if (pruefung.bestaetigen && e.bestaetigt !== true) throw herkunftFehler(pruefung, quelle === this.katalogUrl);
    // Länderteile (#2442), die es seit dieser Version gibt: erst laden – geht das nicht, beginnt das Update nicht.
    const teile = await this.laenderteile(paket.manifest.id, katalog, quelle, await entferntePakete(this.d.kern.einstellungen));
    const mit = teile.map((x) => x.paket);
    const plan = await this.plane(paket, v, katalog, {}, {}, { quelle: { herkunft: alt.herkunft, pruefung }, mit });
    const fehlen = plan.abhaengigkeiten.filter((a) => !a.installiert);
    if (fehlen.length)
      plan.probleme.push(t('meldungen.pakete.es-fehlen-pakete', { map: fehlen.map((a) => `${a.id} ${a.bereich}`).join(', ') }));
    if (plan.probleme.length) throw new Fachfehler(409, plan.probleme[0], { gruende: plan.probleme });
    Paketverwaltung.rechteBestaetigen(plan, e);
    Paketverwaltung.herausgeberBestaetigen(plan, e);
    this.umbauBestaetigen(plan, e);
    this.sichtenErsetzen.set(plan, ersetzenAus(e));
    this.typWahl.set(plan, typWahlAus(e));
    const neu = await this.mitLaenderteilen(teile, alt.herkunft, von, () =>
      this.lege(paket, alt.herkunft, v, plan, false, von, alt, einzuschalten(e.automatisierungen, paket)),
    );
    log.info('Paket aktualisiert', {
      von: von.email,
      paket: id,
      ...(plan.umzug ? { neueId: neu.id } : {}),
      vorher: alt.version,
      version: neu.version,
      pruefung: pruefung.art,
      neueTypen: plan.typen.filter((t) => !t.vorhanden && !t.geloescht).length,
      neueSichten: plan.sichten.filter((s) => !s.vorhanden).length,
    });
    void nachweis('betrieb.paket', { aktion: 'aktualisiert', paket: neu.id, version: neu.version, vorher: alt.version, von: von.email });
    return neu;
  }

  /**
   * Gespeicherte Werte als Eingabe fürs Speichern: Geheimnisse als „behalten“ (sonst würde der verschlüsselte Wert
   * noch einmal verschlüsselt), alles andere wie gespeichert.
   */
  private static alsEingabe(b: Einstellungsbeschreibung, werte: Record<string, unknown>): Record<string, unknown> {
    const g = (f: EinstellungFeld, v: unknown) => (f.typ === 'geheim' ? (typeof v === 'string' && v ? { behalten: true } : null) : v);
    const erg: Record<string, unknown> = {};
    for (const f of abschnittsfelder(b)) erg[f.schluessel] = g(f, werte[f.schluessel]);
    for (const l of listen(b))
      erg[l.schluessel] = (Array.isArray(werte[l.schluessel]) ? (werte[l.schluessel] as Record<string, unknown>[]) : []).map((x) =>
        Object.fromEntries([[EINTRAG_ID, x[EINTRAG_ID]], ...l.felder.map((f) => [f.schluessel, g(f, x[f.schluessel])])]),
      );
    return erg;
  }

  /**
   * Alles aus einem Ablauf installieren (#405) – erst alles prüfen, dann Paket für Paket (Abhängigkeiten zuerst).
   * Fehlt eine Bestätigung, eine Einstellung oder passt ein Name nicht, wird nichts installiert. Scheitert ein Paket
   * beim Anlegen, ist es vollständig zurückgenommen; die übrigen werden weiter installiert, nur Pakete, die das
   * gescheiterte brauchen, fallen mit Grund weg (#646) – das Ergebnis sagt genau, was installiert ist.
   */
  async ablaufInstallieren(e: AblaufInstallation, von: Handelnder, fortschritt?: Fortschritt): Promise<AblaufErgebnis> {
    const namen = namenKarte(e.namen),
      sichtNamen = namenKarte(e.sichtNamen);
    const { plan, teile, zuBestaetigen } = await this.ablaufIntern(e, namen, sichtNamen, {}, { fortschritt });
    const rechteOk = await this.rechteErlaubt(e, plan.rechte, zuBestaetigen);
    this.pruefeAblaufFreigaben(plan, teile, { ...e, rechteOk });
    const { spaeter, zuSpeichern } = await this.ablaufEinstellungen(plan, teile, e);
    const beispiele = new Set(Array.isArray(e.beispiele) ? e.beispiele.map(String) : []);
    const ein =
      e.automatisierungen && typeof e.automatisierungen === 'object' && !Array.isArray(e.automatisierungen)
        ? (e.automatisierungen as Record<string, unknown>)
        : {};
    const erg: AblaufErgebnis = { installiert: [], fehlgeschlagen: [], fehler: null, nichtInstalliert: [...(plan.ausgelassen ?? [])] };
    const abh = plan.pakete.map((p, i) => ({ id: p.id, abhaengigkeiten: teile[i].paket.manifest.abhaengigkeiten }));
    for (const [i, p] of plan.pakete.entries()) {
      fortschritt?.installiert(i + 1, plan.pakete.length, p.name);
      // Ein gescheitertes Paket hält nur auf, was es braucht (#646); die übrigen werden weiter installiert.
      const an = haengenAn(
        abh,
        erg.fehlgeschlagen.map((x) => x.id),
      ).get(p.id);
      if (an) {
        erg.nichtInstalliert.push({
          id: p.id,
          name: p.name,
          version: p.version,
          grund: t('pakete.ablauf.braucht.gescheitert', { name: plan.pakete.find((y) => y.id === an)?.name ?? an }),
        });
        continue;
      }
      try {
        const ds = await this.installiereImAblauf(p, teile[i], teile, { namen, sichtNamen, beispiele, ein, von });
        const einst = await this.speichereAblaufEinstellungen(p, spaeter, zuSpeichern.get(p.id), von);
        // „Verbindung testen“ gleich auf der Ergebnisseite (#2268) – nur mit gespeicherten Einstellungen.
        const aktionen = einst === 'fertig' ? pruefAktionen(teile[i].paket.einstellungen) : [];
        erg.installiert.push({
          id: p.id,
          name: ds.name,
          version: ds.version,
          einstellungen: einst,
          ...(aktionen.length ? { aktionen } : {}),
        });
      } catch (f) {
        erg.fehlgeschlagen.push({ id: p.id, name: p.name, meldung: (f as Error).message, gruende: gruendeVon(f) });
        erg.fehler ??= erg.fehlgeschlagen[0];
        log.warn('Ablauf: Paket nicht installiert', { paket: p.id, fehler: meldungen(f) });
      }
    }
    log.info('Pakete in einem Ablauf', {
      von: von.email,
      installiert: erg.installiert.map((y) => `${y.id}@${y.version}`).join(', ') || '–',
      fehler: erg.fehlgeschlagen.map((y) => y.id).join(', ') || '–',
      ausgelassen: erg.nichtInstalliert.map((y) => y.id).join(', ') || '–',
      spaeter: [...spaeter].join(', ') || '–',
    });
    return erg;
  }

  /**
   * Vor dem Installieren (#405): keine Probleme, keine Namenskonflikte (#1123), Herkunft, erstmals ein Herausgeber
   * (Sicherheit C) und genau die gesehenen Rechte bestätigt – sonst wird nichts installiert.
   */
  private pruefeAblaufFreigaben(plan: AblaufPlanIntern, teile: AblaufTeileIntern, e: AblaufInstallation & { rechteOk: boolean }) {
    if (plan.probleme.length) throw new Fachfehler(409, plan.probleme[0], { gruende: plan.probleme });
    // Namen zuerst (#1123), wie beim einzelnen Paket.
    const konflikte = plan.pakete.flatMap((p) => p.vorschau.namenskonflikte.map((x) => `${p.name}: ${x}`));
    if (konflikte.length) throw new Fachfehler(409, t('meldungen.pakete.einige-namen-gibt-es'), { gruende: konflikte, konflikte: true });
    const pp = plan.pakete.flatMap((p) => p.vorschau.probleme.map((x) => `${p.name}: ${x}`));
    if (pp.length) throw new Fachfehler(409, pp[0], { gruende: pp });
    if (plan.herkunftBestaetigen && e.bestaetigt !== true) {
      const offen = teile.find((x) => x.pruefung.bestaetigen);
      throw herkunftFehler(
        plan.herkunft ?? { art: 'unsigniert', offiziell: false, bestaetigen: true },
        offen?.herkunft.art === 'katalog' && offen.herkunft.url === this.katalogUrl,
      );
    }
    // Erstmals ein Herausgeber an einem Bestandspaket (Sicherheit C): ein Haken, sonst nichts.
    const erstmals = plan.pakete.filter((p) => p.vorschau.herausgeberBestaetigen);
    if (erstmals.length && e.herausgeberBestaetigt !== true) {
      throw new Fachfehler(
        409,
        erstmals
          .map((p) => `${p.name}: ${t('meldungen.pakete.herausgeber-erstmals', { herausgeber: p.vorschau.herausgeberBestaetigen! })}`)
          .join(' '),
        { herausgeber: erstmals.map((p) => ({ id: p.id, name: p.name, herausgeber: p.vorschau.herausgeberBestaetigen })) },
      );
    }
    if (!e.rechteOk) {
      const rechte = plan.pakete
        .filter((p) => p.vorschau.laeufer?.bestaetigen)
        .flatMap((p) => rechteZeilen(p.vorschau.laeufer!.rechte).map((z) => `${p.name}: ${z}`));
      throw new Fachfehler(409, t(e.rechteStand ? 'pakete.ablauf.fehler.rechteneu' : 'pakete.ablauf.fehler.rechte'), {
        rechte,
        rechteStand: plan.rechte.stand,
      });
    }
  }

  /** Pflicht-Einstellungen: ausgefüllt und gültig – oder bewusst später; Dienst-Adressen (#444) bestätigt. */
  private async ablaufEinstellungen(plan: AblaufPlanIntern, teile: AblaufTeileIntern, e: AblaufInstallation) {
    const spaeter = new Set(Array.isArray(e.spaeter) ? e.spaeter.map(String) : []);
    const eingaben =
      e.einstellungen && typeof e.einstellungen === 'object' ? (e.einstellungen as Record<string, Record<string, unknown>>) : {};
    const zuSpeichern = new Map<string, Record<string, unknown>>();
    const felderFehler: Record<string, string> = {};
    const adressen: Array<{ paket: string; feld: string; wert: string }> = [];
    for (const [i, p] of plan.pakete.entries()) {
      const b = teile[i].paket.einstellungen;
      if (!b || !p.einstellungen.length || spaeter.has(p.id)) continue;
      const eingabe = eingaben[p.id] && typeof eingaben[p.id] === 'object' ? eingaben[p.id] : {};
      zuSpeichern.set(p.id, await this.pruefeAblaufWerte(p, b, teile[i].paket, eingabe, { felderFehler, adressen }));
    }
    if (Object.keys(felderFehler).length)
      throw new Fachfehler(422, t('pakete.ablauf.fehler.einstellungen'), { felderFehler, gruende: Object.values(felderFehler) });
    if (adressen.length && e.adresseBestaetigt !== true) {
      throw new Fachfehler(409, t('pakete.ablauf.fehler.adresse', { adressen: adressen.map((a) => `${a.paket} → ${a.wert}`).join(', ') }), {
        adresse: adressen.map((a) => ({ feld: `${a.paket}: ${a.feld}`, wert: a.wert })),
      });
    }
    return { spaeter, zuSpeichern };
  }

  /** Werte eines Pakets: gespeicherte bzw. Vorgaben, darüber die Eingaben für die Pflichtfelder – geprüft wie beim Speichern. */
  private async pruefeAblaufWerte(
    p: AblaufPlanIntern['pakete'][number],
    b: Einstellungsbeschreibung,
    paket: AblaufTeileIntern[number]['paket'],
    eingabe: Record<string, unknown>,
    { felderFehler, adressen }: { felderFehler: Record<string, string>; adressen: Array<{ paket: string; feld: string; wert: string }> },
  ): Promise<Record<string, unknown>> {
    const werte = Paketverwaltung.alsEingabe(b, await this.startwerte(paket));
    for (const f of p.einstellungen) werte[f.schluessel] = eingabe[f.schluessel] ?? null;
    const r = pruefeWerte(b, werte, await this.verweisquelle(p.id));
    for (const [k, v] of Object.entries(r.fehler)) felderFehler[`${p.id}.${k}`] = `${p.name}: ${v}`;
    for (const f of p.einstellungen)
      if (f.typ === 'geheim' && !(typeof werte[f.schluessel] === 'string' && werte[f.schluessel]))
        felderFehler[`${p.id}.${f.schluessel}`] = `${p.name}: Pflichtfeld.`;
    for (const f of adressfelder(b))
      if (typeof r.werte[f.schluessel] === 'string' && r.werte[f.schluessel])
        adressen.push({ paket: p.name, feld: f.name, wert: String(r.werte[f.schluessel]) });
    return werte;
  }

  /** Ein Paket des Ablaufs frisch planen (die davor sind jetzt installiert) und anlegen bzw. aktualisieren. */
  private async installiereImAblauf(
    p: AblaufPlanIntern['pakete'][number],
    x: AblaufTeileIntern[number],
    teile: AblaufTeileIntern,
    o: {
      namen: Record<string, Record<string, string>>;
      sichtNamen: Record<string, Record<string, string>>;
      beispiele: Set<string>;
      ein: Record<string, unknown>;
      von: Handelnder;
    },
  ) {
    const { von } = o;
    const jetzt = await this.d.kern.repo.listePakete();
    const alt = jetzt.find((y) => y.id === p.id) ?? installierteErsetzt(jetzt, x.paket.manifest) ?? null;
    // Frisch planen: Die Pakete davor sind jetzt installiert (Verweise, Namen).
    const vorschau = await this.plane(x.paket, x.v, x.katalog ?? (await this.offiziell()), o.namen[p.id] ?? {}, o.sichtNamen[p.id] ?? {}, {
      quelle: { herkunft: x.herkunft, pruefung: x.pruefung },
      ablauf: true,
      ...(x.upload ? { sammel: sammelKennungen(teile.map((y) => y.paket)) } : {}),
    });
    if (vorschau.namenskonflikte.length)
      throw new Fachfehler(409, t('meldungen.pakete.einige-namen-gibt-es'), { gruende: vorschau.namenskonflikte, konflikte: true });
    if (vorschau.probleme.length) throw new Fachfehler(409, vorschau.probleme[0], { gruende: vorschau.probleme });
    const ds = await this.lege(
      x.paket,
      x.herkunft,
      x.v,
      vorschau,
      o.beispiele.has(p.id) && !alt,
      von,
      alt,
      einzuschalten(o.ein[p.id], x.paket),
    );
    if (x.upload) await this.vergissUpload(x.upload);
    log.info(alt ? 'Paket aktualisiert (Ablauf)' : 'Paket installiert (Ablauf)', {
      von: von.email,
      paket: p.id,
      version: ds.version,
      ...(alt ? { vorher: alt.version } : {}),
      herkunft: x.herkunft.art === 'katalog' ? x.herkunft.url : 'hochgeladen',
      pruefung: x.pruefung.art,
      gebrauchtVon: p.fuer.join(', ') || '–',
    });
    void nachweis('betrieb.paket', {
      aktion: alt ? 'aktualisiert' : 'installiert',
      paket: p.id,
      version: ds.version,
      vorher: alt?.version ?? null,
      von: von.email,
    });
    return ds;
  }

  /** Einstellungen aus dem Ablauf speichern; scheitert das, ist das Paket trotzdem installiert („fehler“). */
  private async speichereAblaufEinstellungen(
    p: AblaufPlanIntern['pakete'][number],
    spaeter: Set<string>,
    w: Record<string, unknown> | undefined,
    von: Handelnder,
  ): Promise<AblaufErgebnis['installiert'][number]['einstellungen']> {
    let einst: AblaufErgebnis['installiert'][number]['einstellungen'] = p.einstellungen.length
      ? spaeter.has(p.id)
        ? 'spaeter'
        : 'fertig'
      : 'keine';
    if (w) {
      try {
        await this.speichereEinstellungen(p.id, { werte: w, adresseBestaetigt: true }, von);
      } catch (f) {
        einst = 'fehler';
        log.warn('Einstellungen aus dem Ablauf nicht gespeichert', { paket: p.id, fehler: meldungen(f) });
      }
    }
    return einst;
  }
}

/** Namen je Paket aus der Eingabe (#1123): { paket: { schluessel: name } }, alles als Text. */
function namenKarte(x: unknown): Record<string, Record<string, string>> {
  return x && typeof x === 'object' && !Array.isArray(x)
    ? Object.fromEntries(
        Object.entries(x as Record<string, unknown>)
          .filter(([, v]) => v && typeof v === 'object')
          .map(([k, v]) => [k, Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([a, b]) => [a, String(b)]))]),
      )
    : {};
}

const gruendeVon = (f: unknown) => ((f as Fachfehler).details as { gruende?: string[] } | undefined)?.gruende ?? [];
