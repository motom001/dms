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
import { darfErstellen, type Mappe, type Wert } from '../../../shared/src/model';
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

export class Erledigen {
  constructor(
    private readonly d: ErkennungDienst,
    private readonly repo: () => Repo,
    private readonly fuerTyp: (typId: string, eingabe: unknown) => Promise<TypVorschlaege>,
    /** Ohne Rückfrage je Mappentyp (#1695); fehlt sie, legt Ablago nie selbst an. */
    private readonly ohneRueckfrage?: (typId: string) => Promise<OhneRueckfrage | undefined>,
  ) {}

  /** Nach der automatischen Zuordnung (#337): Eintrag, dann leere Felder der Zielmappe füllen. */
  async nachZuordnung(postId: string, zielId: string) {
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
