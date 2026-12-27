/**
 * „Alles erledigen, ich prüfe danach“ (#1568, Entscheidung Thomas 01.12.2026): Was die Erkennung bei dieser Antwort von
 * „Was Ablago darf“ von sich aus übernimmt – und was dafür unter „Zum Nachsehen“ steht.
 *
 * - **Zugeordnet** (#337): Post kam sicher in eine vorhandene Mappe → Eintrag; dazu füllt Ablago dort **nur leere
 *   Felder** aus dem Dokument (nie überschreiben) → eigener Eintrag mit den Feldern.
 * - **Angelegt:** Kein sicherer Absender, aber der Mappentyp ist sicher erkannt („sicher“ wie in „Wohin gehört das?“) und
 *   der Abgleich findet keine passende oder doppelte Mappe dieses Typs → neue Mappe mit den erkannten Werten, die Post
 *   wird ihr zugeordnet (eine Transaktion). Nicht bei Typen mit „Hier nie automatisch zuordnen“, im Archivmodus, ohne
 *   Dokumentenregister oder wenn Pflichtfelder fehlen – dann bleibt es beim Vorschlag.
 *
 * Anlegen nur bei Mappentypen, die ohne Rückfrage abgelegt werden dürfen (#1695, shared/src/ohne-rueckfrage.ts): Der
 * Selbsttest hat genug Beispiele und kaum „sicher, aber falsch“, und seitdem wurde der Typ nicht öfter korrigiert. Bei
 * allen anderen legt Ablago vor.
 *
 * - **Abgerufen** (#2185): Bietet ein Paket zu einem Code auf dem Dokument Daten aus einem Dienst im Netz an (etwa den
 *   KBA-Abruf zum HU-Bericht) und erlauben Frage 1 und die Feinabstimmung das, ruft Ablago nach dem Zuordnen bzw. Anlegen
 *   einmal selbst ab → eigener Eintrag. Eingetragen wird in leere Felder und in Felder, die Ablago eben selbst gefüllt
 *   hat (der abgerufene Wert ist genauer als der gelesene; Rückgängig stellt den gelesenen wieder her). Fehlt die Mappe
 *   für einen Verweis (etwa die Prüfstelle, dms-registry #366), legt Ablago sie an → Eintrag „angelegt“.
 *
 * - **Benannt** (#2608): Dokumente aus der Post, die noch heißen wie vom Scanner oder Handy, bekommen den Namen, den Ablago
 *   beim Zuordnen von Hand vorschlägt (#2598) → eigener Eintrag mit altem und neuem Namen.
 *
 * Werte mit Sicherheit „niedrig“ übernimmt Ablago nie von sich aus. Gerechnet wird ohne Person (volle Sicht); Inhalte
 * gehen nur an Pakete, die Frage 1 und die Freigabe der Bereiche erlauben – wie bei „Aus Dokument ausfüllen“.
 */
import { ohneErkennung } from '../../../shared/src/anlagen';
import { istGeraetename } from '../../../shared/src/dokumentname';
import { SICHER_AB } from '../../../shared/src/klassifizierung';
import { auswahlText, darfErstellen, type Dokument, type Mappe, POST_RICHTUNG, POST_STAND, type Wert } from '../../../shared/src/model';
import type { PostErkennung } from './erkennung-hilfen';
import { type Abgleich, betreffzeile, ohneSatzzeichenAmEnde } from '../../../shared/src/erkennung';
import { kiSaetze } from '../../../shared/src/erkennungsmeldung';
import type { NachsehenFeld, SelbstAbruf } from '../../../shared/src/nachsehen';
import type { OhneRueckfrage } from '../../../shared/src/ohne-rueckfrage';
import { heuteIn } from '../../../shared/src/sichten';
import { protokoll } from '../protokoll/protokoll';
import type { Repo } from '../repo';
import { t } from '../sprache/sprache';
import type { ErkennungDienst } from './erkennung-basis';
import type { TypVorschlaege } from './erkennung-hilfen';
import type { Vorberechnet } from './vorberechnung';

const log = protokoll.modul('ablage');

const leer = (v: unknown) => v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length);
const gleich = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Übernehmbare Werte: nicht „niedrig“, nur leere Felder (`frei`). */
function uebernehmbar(r: TypVorschlaege | null | undefined, frei: (k: string) => boolean) {
  const werte: Record<string, Wert> = {};
  const felder: NachsehenFeld[] = [];
  for (const [k, v] of Object.entries(r?.vorschlaege ?? {})) {
    if (v.sicherheit === 'niedrig' || leer(v.wert) || !frei(k)) continue;
    werte[k] = v.wert;
    felder.push({ key: k, neu: v.wert, ...(v.exakt ? { exakt: true } : {}) });
  }
  return { werte, felder };
}

/**
 * Abgerufene Werte (#2185), die Ablago von selbst einträgt: nicht „niedrig“, anders als bisher, und nur in leere Felder
 * oder in Felder, die noch den Wert tragen, den Ablago eben selbst gelesen hat (`vonAblago`) – dann mit `vorher`.
 */
function abgerufen(m: Mappe, a: SelbstAbruf, vonAblago: NachsehenFeld[]) {
  const werte: Record<string, Wert> = {};
  const felder: NachsehenFeld[] = [];
  for (const [k, v] of Object.entries(a.vorschlaege)) {
    if (v.sicherheit === 'niedrig' || leer(v.wert) || gleich(m.werte[k], v.wert)) continue;
    const vorher = vonAblago.find((f) => f.key === k && gleich(m.werte[k], f.neu))?.neu;
    if (!leer(m.werte[k]) && vorher === undefined) continue;
    werte[k] = v.wert;
    felder.push({ key: k, neu: v.wert, ...(v.sicherheit === 'hoch' ? { exakt: true } : {}), ...(vorher !== undefined ? { vorher } : {}) });
  }
  return { werte, felder };
}

/** Der Betreff ist noch der Dateiname vom Scanner (ohne Endung), „Neue Post“ oder eine Nummer wie „Scan_20261218_0001“. */
export function betreffAusDatei(betreff: string, dateinamen: readonly string[]): boolean {
  const b = betreff.trim();
  if (!b || b === t('meldungen.dienst.neue-post')) return true;
  if (dateinamen.some((n) => n.replace(/\.[^.]+$/, '').trim() === b || n.trim() === b)) return true;
  return /^(?:scan|img|image|dok|doc|document|bild|foto|photo|pxl|dsc|cam)?[\s_-]*\d[\d\s_.-]*$/i.test(b);
}

/** Was Ablago in die Felder der Post einträgt (#2186); nur leere bzw. noch vorbelegte Felder. Reine Funktion. */
export function postWerte(
  post: Pick<Mappe, 'werte' | 'erstellt'>,
  e: Pick<PostErkennung, 'angaben' | 'briefkopf'>,
  x: { dateinamen: readonly string[]; typName: string; absender: string; betreffzeile?: string | null },
): Record<string, Wert> {
  const werte: Record<string, Wert> = {};
  const von = ohneSatzzeichenAmEnde(x.absender || (e.briefkopf?.zeile ? (e.briefkopf.name ?? '') : '')).slice(0, 250);
  if (leer(post.werte.von) && von) werte.von = von;
  const datum = e.angaben.datum;
  // Noch der Tag, an dem die Post ankam (Zeitzone des Haushalts, wie beim Anlegen): Den hat niemand gewählt.
  if (datum && datum.sicherheit !== 'niedrig' && post.werte.datum === heuteIn(new Date(post.erstellt)) && datum.wert !== post.werte.datum)
    werte.datum = datum.wert;
  const name = x.absender || von;
  // Ohne Mappentyp die Betreffzeile des Briefs (#2397) – nie nur der Absender, der steht schon bei „Von“.
  const zeile = x.betreffzeile && x.betreffzeile !== name ? x.betreffzeile : '';
  const betreff = (x.typName ? [x.typName, name].filter(Boolean).join(' – ') : zeile).slice(0, 250);
  if (betreff && betreffAusDatei(auswahlText(post.werte.betreff), x.dateinamen)) werte.betreff = betreff;
  return werte;
}

/** Woher die Angaben kommen, für „Zum Nachsehen“ (#2392): aus dem Dokument oder von einem Paket, etwa einem KI-Dienst im Netz. */
export function quelleText(e: TypVorschlaege['engine'] | undefined): string {
  if (e?.art !== 'paket') return t('meldungen.nachsehen.quelle-dokument');
  return t(e.netz ? 'meldungen.nachsehen.quelle-netz' : 'meldungen.nachsehen.quelle-paket', { paket: e.name });
}

/** Was die Erkennung sonst noch beisteuert; was fehlt, lässt Ablago aus. */
interface Mithilfe {
  /** Ohne Rückfrage je Mappentyp (#1695); fehlt sie, legt Ablago nie selbst an. */
  ohneRueckfrage?(typId: string): Promise<OhneRueckfrage | undefined>;
  /** Dienste im Netz von selbst (#2185, AusfuellAngebote.vonSelbst); fehlt er, ruft Ablago nichts selbst ab. */
  abruf?(typId: string, dokumente: string[], mappe: string): Promise<SelbstAbruf[]>;
  /** Passende Namen je Dokument (#2608, Erkennung.dokumentnamen); fehlt er, bleiben die Namen. */
  namen?(dokumente: string[], ausPost: string): Promise<Record<string, string>>;
}

export class Erledigen {
  constructor(
    private readonly d: ErkennungDienst,
    private readonly repo: () => Repo,
    private readonly fuerTyp: (typId: string, eingabe: unknown) => Promise<TypVorschlaege>,
    private readonly mit: Mithilfe = {},
  ) {}

  /**
   * Felder der Post selbst (#2186): Bei „Alles erledigen“ trägt Ablago in neue, eingehende Post ein, was es sicher
   * erkannt hat – nie über etwas, das jemand eingetragen hat:
   * - **Von** (leer): der eindeutig erkannte Absender, sonst der Name aus der Absenderzeile über dem Anschriftfeld.
   * - **Datum** (noch der Tag, an dem die Post ankam): das Datum des Schreibens, wenn es nicht „unsicher“ ist.
   * - **Betreff** (noch der Dateiname vom Scanner oder „Neue Post“): Mappentyp und Absender, etwa „Rechnung – Stadtwerke Muster“.
   *   Ohne Mappentyp die Betreffzeile aus dem Brief (#2397); findet Ablago keine, bleibt der Betreff, wie er ist.
   * Steht danach unter „Zum Nachsehen“.
   */
  async postFelder(postId: string, typId?: string | null) {
    if (!(await this.d.post.allesErledigen())) return;
    try {
      const post = await this.repo().holeMappe(postId);
      const e = (await this.repo().erkennungLies(postId))?.ergebnis as PostErkennung | undefined;
      if (!post || !e || auswahlText(post.werte.stand) !== POST_STAND.neu || auswahlText(post.werte.richtung) === POST_RICHTUNG.ausgehend)
        return;
      const dokumente = await this.repo().listeDokumente(postId);
      const dateinamen = dokumente.map((d) => d.name);
      const typName = typId ? ((await this.repo().holeTyp(typId))?.name ?? '') : '';
      const absender = e.eindeutig ? ((await this.repo().bezuege([e.eindeutig])).get(e.eindeutig)?.titel ?? '') : '';
      const zeile = typName ? null : await this.betreffAusBrief(dokumente);
      const werte = postWerte(post, e, { dateinamen, typName, absender, betreffzeile: zeile });
      const felder: NachsehenFeld[] = Object.entries(werte).map(([key, neu]) => ({ key, neu }));
      if (!felder.length) return;
      await this.d.mappen.aendereMappe(postId, { werte }, null, undefined, {
        automatisch: true,
        system: 'Erkennung',
        text: t('meldungen.nachsehen.historie-post-ausgefuellt'),
      });
      await this.d.nachsehen.notiere({
        art: 'ausgefuellt',
        mappe: postId,
        post: postId,
        felder,
        grund: t('meldungen.nachsehen.grund-post-ausgefuellt'),
      });
    } catch (x) {
      log.info('Felder der Post nicht automatisch gefüllt', { post: postId, grund: (x as Error).message.slice(0, 300) });
    }
  }

  /** Betreffzeile (#2397) aus dem ersten Hauptdokument mit Text; Anlagen und die Original-E-Mail zählen nicht. */
  private async betreffAusBrief(dokumente: readonly Dokument[]): Promise<string | null> {
    for (const d of dokumente) {
      if (ohneErkennung(d) || d.ocr?.stand !== 'fertig') continue;
      const text = await this.repo().volltext(d.id);
      if (text?.trim()) return betreffzeile(text);
    }
    return null;
  }

  /** Nach der automatischen Zuordnung (#337): Eintrag, dann leere Felder der Zielmappe füllen. */
  async nachZuordnung(postId: string, zielId: string) {
    // Felder der Post (#2186) vor der Zuordnung ihrer Dokumente – der Betreff nennt dann den Typ der Zielmappe.
    await this.postFelder(postId, (await this.repo().holeMappe(zielId))?.typId);
    const e = (await this.repo().erkennungLies(postId))?.ergebnis as
      { auto?: { grund: string; aufgabe: string | null; dokumente: Array<{ id: string }> } } | undefined;
    await this.d.nachsehen.notiere({
      art: 'zugeordnet',
      mappe: zielId,
      post: postId,
      felder: [],
      grund: e?.auto?.grund ?? '',
      aufgabe: e?.auto?.aufgabe ?? null,
    });
    // Nur die Dokumente aus dieser Post – nicht alles, was in der Mappe schon liegt.
    const da = new Set((await this.repo().listeDokumente(zielId)).map((x) => x.id));
    const dokumente = (e?.auto?.dokumente ?? []).map((x) => x.id).filter((id) => da.has(id));
    await this.benenne(zielId, dokumente.slice(0, 10), postId);
    const gefuellt = await this.fuelleLeere(zielId, dokumente.slice(0, 10), postId);
    await this.rufeAb(zielId, dokumente.slice(0, 10), postId, gefuellt);
  }

  /**
   * Dokumente aus der Post passend benennen (#2608) – nur, was noch den Namen von Scanner oder Handy trägt. Hat ihn die
   * Namensregel des Registers oder jemand von Hand schon geändert, bleibt er. Ein Fehler hält die Erledigung nie auf.
   */
  private async benenne(mappeId: string, dokumente: string[], postId: string) {
    if (!this.mit.namen) return;
    try {
      const offen = (await this.repo().listeDokumente(mappeId))
        .filter((d) => dokumente.includes(d.id) && !d.anlageZu && istGeraetename(d.name) && (d.nameOriginal ?? d.name) === d.name)
        .map((d) => d.id);
      if (!offen.length) return;
      const felder: NachsehenFeld[] = [];
      for (const [id, name] of Object.entries(await this.mit.namen(offen, postId))) {
        const r = await this.d.dokumente.benenneBeimZuordnen(id, name, null, { automatisch: true, system: 'Erkennung' });
        if (r) felder.push({ key: id, neu: r.neu, vorher: r.vorher });
      }
      if (!felder.length) return;
      await this.d.nachsehen.notiere({
        art: 'benannt',
        mappe: mappeId,
        post: postId,
        felder,
        grund: t('meldungen.nachsehen.grund-benannt'),
      });
    } catch (x) {
      log.info('Dokumente nicht automatisch benannt', { mappe: mappeId, grund: (x as Error).message.slice(0, 300) });
    }
  }

  /**
   * Leere Felder einer Mappe aus ihren Dokumenten füllen – wie von Hand, ohne Person; in der Historie „automatisch“.
   * Gibt die gefüllten Felder zurück.
   */
  private async fuelleLeere(mappeId: string, dokumente: string[], postId: string | null): Promise<NachsehenFeld[]> {
    if (!dokumente.length) return [];
    try {
      const m = await this.repo().holeMappe(mappeId);
      if (!m) return [];
      const r = await this.fuerTyp(m.typId, { dokumente, mappe: m.id });
      const { werte, felder } = uebernehmbar(r, (k) => leer(m.werte[k]));
      if (!felder.length) return [];
      await this.d.mappen.aendereMappe(mappeId, { werte }, null, undefined, {
        automatisch: true,
        system: 'Erkennung',
        text: t('meldungen.nachsehen.historie-ausgefuellt'),
      });
      await this.d.nachsehen.notiere({
        art: 'ausgefuellt',
        mappe: mappeId,
        post: postId,
        felder,
        grund: quelleText(r.engine),
      });
      return felder;
    } catch (x) {
      // Archivmodus, Fristsperre, Prüfung der Werte: dann eben nicht – es war nur ein Angebot von Ablago.
      log.info('Leere Felder nicht automatisch gefüllt', { mappe: mappeId, grund: (x as Error).message.slice(0, 300) });
      return [];
    }
  }

  /**
   * Dienste im Netz von selbst (#2185): passende Angebote abrufen (geprüft in AusfuellAngebote.vonSelbst) und eintragen.
   * `vonAblago` sind die Felder, die Ablago eben aus dem Dokument gefüllt hat – nur sie und leere Felder bekommen den
   * abgerufenen Wert; was eine Person eingetragen hat, bleibt. Ein Fehler hält die Erledigung nie auf.
   */
  private async rufeAb(mappeId: string, dokumente: string[], postId: string | null, vonAblago: NachsehenFeld[]) {
    if (!this.mit.abruf || !dokumente.length) return;
    try {
      const m = await this.repo().holeMappe(mappeId);
      if (!m) return;
      for (const a of await this.mit.abruf(m.typId, dokumente, m.id)) await this.trageEin(mappeId, a, postId, vonAblago);
    } catch (x) {
      log.info('Dienste im Netz nicht von selbst abgerufen', { mappe: mappeId, grund: (x as Error).message.slice(0, 300) });
    }
  }

  /** Ein Abruf: Werte in freie Felder, fehlende Mappen für Verweise anlegen; ein Eintrag unter „Zum Nachsehen“. */
  private async trageEin(mappeId: string, a: SelbstAbruf, postId: string | null, vonAblago: NachsehenFeld[]) {
    const m = await this.repo().holeMappe(mappeId);
    const typ = m && (await this.repo().holeTyp(m.typId));
    if (!m || !typ) return;
    const { werte, felder } = abgerufen(m, a, vonAblago);
    const paket = a.paket.name;
    for (const [k, n] of Object.entries(a.neu)) {
      const f = typ.felder.find((x) => x.key === k);
      if (!f || k in werte || !leer(m.werte[k])) continue;
      const neu = await this.legeVerweisAn(n, paket);
      if (!neu) continue;
      werte[k] = f.mehrfach ? [neu] : neu;
      felder.push({ key: k, neu: werte[k] });
    }
    if (!felder.length) return;
    try {
      await this.d.mappen.aendereMappe(mappeId, { werte }, null, undefined, {
        automatisch: true,
        system: paket,
        text: t('meldungen.nachsehen.historie-abgerufen', { paket }),
      });
    } catch (x) {
      log.info('Abgerufene Werte nicht eingetragen', { mappe: mappeId, paket: a.paket.id, grund: (x as Error).message.slice(0, 300) });
      return;
    }
    await this.d.nachsehen.notiere({
      art: 'ausgefuellt',
      mappe: mappeId,
      post: postId,
      felder,
      grund: t('meldungen.nachsehen.grund-abgerufen', { paket }),
    });
  }

  /** Mappe für einen Verweis ohne Treffer anlegen (dms-registry #366) – nur, wo man anlegen darf; sonst null. */
  private async legeVerweisAn(n: SelbstAbruf['neu'][string], paket: string): Promise<string | null> {
    const ziel = await this.repo().holeTyp(n.typId);
    if (!ziel || ziel.archiv || ziel.system || !darfErstellen(ziel)) return null;
    try {
      const m = await this.d.mappen.legeMappeAn({ typId: ziel.id, werte: n.werte }, null);
      const felder = Object.entries(n.werte).map(([key, neu]) => ({ key, neu }));
      await this.d.nachsehen.notiere({
        art: 'angelegt',
        mappe: m.id,
        post: null,
        felder,
        grund: t('meldungen.nachsehen.grund-verweis-angelegt', { typ: ziel.name, paket }),
      });
      return m.id;
    } catch (x) {
      log.info('Mappe für Verweis nicht angelegt', { typ: ziel.name, grund: (x as Error).message.slice(0, 300) });
      return null;
    }
  }

  /** Der sicher erkannte Mappentyp, wenn Ablago dafür ohne Rückfrage eine Mappe anlegen darf. */
  private async anlegbarerTyp(postId: string, v: Vorberechnet) {
    const vorschlag = v.klass.vorschlag;
    if (!vorschlag || vorschlag.sicherheit < SICHER_AB) return null;
    const typ = await this.repo().holeTyp(vorschlag.typId);
    if (!typ || typ.archiv || !darfErstellen(typ) || !typ.register.some((r) => r.art === 'dokumente')) return null;
    if (!(await this.d.post.automatischErlaubt(typ.id))) return null;
    // Nur, wo die Erkennung an der eigenen Ablage nachweislich gut ist (#1695) – sonst bleibt es beim Vorschlag.
    const frei = await this.mit.ohneRueckfrage?.(typ.id);
    if (frei?.stand !== 'frei') {
      log.info('Keine Mappe angelegt: Mappentyp nur mit Rückfrage', { post: postId, typ: typ.name, stand: frei?.stand ?? 'aus' });
      return null;
    }
    return typ;
  }

  /** Nach der Vorberechnung: bei sicherem Mappentyp und ohne passende Mappe eine neue anlegen. */
  async nachVorberechnung(postId: string, v: Vorberechnet) {
    // Felder der Post (#2186): auch, wenn keine Mappe angelegt wird.
    const vorschlag = v.klass.vorschlag;
    await this.postFelder(postId, vorschlag && vorschlag.sicherheit >= SICHER_AB ? vorschlag.typId : null);
    const typ = await this.anlegbarerTyp(postId, v);
    if (!typ) return;
    const je = v.je[typ.id];
    const abgleich = je?.abgleich as Abgleich | null | undefined;
    if (abgleich?.doppelt.length || abgleich?.treffer.some((x) => x.typId === typ.id && !x.unsicher)) {
      log.info('Keine Mappe angelegt: es gibt schon eine passende', { post: postId, typ: typ.name });
      return;
    }
    const { werte, felder } = uebernehmbar(je?.vorschlaege, () => true);
    const ki = kiSaetze(v.klass).find((s) => s.art === 'vorschlag' && s.typId === typ.id);
    const grund = ki
      ? t('meldungen.nachsehen.grund-angelegt-ki', { typ: typ.name, paket: ki.paket.name })
      : t('meldungen.nachsehen.grund-angelegt', { typ: typ.name });
    let ziel: Mappe | null;
    try {
      ziel = await this.d.post.legeAusPostAn(postId, grund, () => this.d.mappen.legeMappeAn({ typId: typ.id, werte }, null));
    } catch (x) {
      log.info('Keine Mappe angelegt', { post: postId, typ: typ.name, grund: (x as Error).message.slice(0, 300) });
      return;
    }
    if (!ziel) return;
    await this.d.nachsehen.notiere({
      art: 'angelegt',
      mappe: ziel.id,
      post: postId,
      felder,
      grund: felder.length ? `${grund}. ${quelleText(je?.vorschlaege?.engine)}` : grund,
    });
    const dokumente = (await this.repo().listeDokumente(ziel.id)).map((d) => d.id);
    await this.benenne(ziel.id, dokumente.slice(0, 10), postId);
    await this.rufeAb(ziel.id, dokumente.slice(0, 10), postId, felder);
  }
}
