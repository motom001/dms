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
 * Werte mit Sicherheit „niedrig“ übernimmt Ablago nie von sich aus. Gerechnet wird ohne Person (volle Sicht); Inhalte
 * gehen nur an Pakete, die Frage 1 und die Freigabe der Bereiche erlauben – wie bei „Aus Dokument ausfüllen“.
 */
import { SICHER_AB } from '../../../shared/src/klassifizierung';
import { auswahlText, darfErstellen, type Mappe, POST_RICHTUNG, POST_STAND, type Wert } from '../../../shared/src/model';
import { ohneSatzzeichenAmEnde } from '../../../shared/src/erkennung/angaben';
import type { PostErkennung } from './erkennung-hilfen';
import type { Abgleich } from '../../../shared/src/erkennung';
import type { NachsehenFeld } from '../../../shared/src/nachsehen';
import type { OhneRueckfrage } from '../../../shared/src/ohne-rueckfrage';
import { protokoll } from '../protokoll/protokoll';
import type { Repo } from '../repo';
import { t } from '../sprache/sprache';
import type { ErkennungDienst } from './erkennung-basis';
import type { TypVorschlaege } from './erkennung-hilfen';
import type { Vorberechnet } from './vorberechnung';

const log = protokoll.modul('ablage');

const leer = (v: unknown) => v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length);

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
  x: { dateinamen: readonly string[]; typName: string; absender: string },
): Record<string, Wert> {
  const werte: Record<string, Wert> = {};
  const von = ohneSatzzeichenAmEnde(x.absender || (e.briefkopf?.zeile ? (e.briefkopf.name ?? '') : '')).slice(0, 250);
  if (leer(post.werte.von) && von) werte.von = von;
  const datum = e.angaben.datum;
  // Noch der Tag, an dem die Post ankam: Den hat beim Anlegen niemand gewählt.
  if (datum && datum.sicherheit !== 'niedrig' && post.werte.datum === post.erstellt.slice(0, 10) && datum.wert !== post.werte.datum)
    werte.datum = datum.wert;
  const name = x.absender || von;
  const betreff = [x.typName, name].filter(Boolean).join(' – ').slice(0, 250);
  if (betreff && betreffAusDatei(auswahlText(post.werte.betreff), x.dateinamen)) werte.betreff = betreff;
  return werte;
}

export class Erledigen {
  constructor(
    private readonly d: ErkennungDienst,
    private readonly repo: () => Repo,
    private readonly fuerTyp: (typId: string, eingabe: unknown) => Promise<TypVorschlaege>,
    /** Ohne Rückfrage je Mappentyp (#1695); fehlt sie, legt Ablago nie selbst an. */
    private readonly ohneRueckfrage?: (typId: string) => Promise<OhneRueckfrage | undefined>,
  ) {}

  /**
   * Felder der Post selbst (#2186): Bei „Alles erledigen“ trägt Ablago in neue, eingehende Post ein, was es sicher
   * erkannt hat – nie über etwas, das jemand eingetragen hat:
   * - **Von** (leer): der eindeutig erkannte Absender, sonst der Name aus der Absenderzeile über dem Anschriftfeld.
   * - **Datum** (noch der Tag, an dem die Post ankam): das Datum des Schreibens, wenn es nicht „unsicher“ ist.
   * - **Betreff** (noch der Dateiname vom Scanner oder „Neue Post“): Mappentyp und Absender, etwa „Rechnung – Stadtwerke Muster“.
   * Steht danach unter „Zum Nachsehen“.
   */
  async postFelder(postId: string, typId?: string | null) {
    if (!(await this.d.post.allesErledigen())) return;
    try {
      const post = await this.repo().holeMappe(postId);
      const e = (await this.repo().erkennungLies(postId))?.ergebnis as PostErkennung | undefined;
      if (!post || !e || auswahlText(post.werte.stand) !== POST_STAND.neu || auswahlText(post.werte.richtung) === POST_RICHTUNG.ausgehend)
        return;
      const dateinamen = (await this.repo().listeDokumente(postId)).map((d) => d.name);
      const typName = typId ? ((await this.repo().holeTyp(typId))?.name ?? '') : '';
      const absender = e.eindeutig ? ((await this.repo().bezuege([e.eindeutig])).get(e.eindeutig)?.titel ?? '') : '';
      const werte = postWerte(post, e, { dateinamen, typName, absender });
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
    await this.fuelleLeere(zielId, dokumente.slice(0, 10), postId);
  }

  /** Leere Felder einer Mappe aus ihren Dokumenten füllen – wie von Hand, ohne Person; in der Historie „automatisch“. */
  private async fuelleLeere(mappeId: string, dokumente: string[], postId: string | null) {
    if (!dokumente.length) return;
    try {
      const m = await this.repo().holeMappe(mappeId);
      if (!m) return;
      const r = await this.fuerTyp(m.typId, { dokumente, mappe: m.id });
      const { werte, felder } = uebernehmbar(r, (k) => leer(m.werte[k]));
      if (!felder.length) return;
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
        grund: t('meldungen.nachsehen.grund-ausgefuellt'),
      });
    } catch (x) {
      // Archivmodus, Fristsperre, Prüfung der Werte: dann eben nicht – es war nur ein Angebot von Ablago.
      log.info('Leere Felder nicht automatisch gefüllt', { mappe: mappeId, grund: (x as Error).message.slice(0, 300) });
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
    const frei = await this.ohneRueckfrage?.(typ.id);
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
    const grund = t('meldungen.nachsehen.grund-angelegt', { typ: typ.name });
    let ziel: Mappe | null;
    try {
      ziel = await this.d.post.legeAusPostAn(postId, grund, () => this.d.mappen.legeMappeAn({ typId: typ.id, werte }, null));
    } catch (x) {
      log.info('Keine Mappe angelegt', { post: postId, typ: typ.name, grund: (x as Error).message.slice(0, 300) });
      return;
    }
    if (!ziel) return;
    await this.d.nachsehen.notiere({ art: 'angelegt', mappe: ziel.id, post: postId, felder, grund });
  }
}
