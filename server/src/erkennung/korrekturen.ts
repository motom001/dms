/**
 * Korrektur-Protokoll (#1676): Beim Zuordnen von Post hält Ablago „vorgeschlagen → gewählt“ fest – Mappentyp (mit Stufe und
 * stärkstem Weg), Zielmappe und die Felder einer neuen Mappe (übernommen, geändert, abgelehnt). Daraus die Trefferquote der
 * letzten 30 Tage in der Werkbank. Die reinen Teile stehen in shared/src/korrekturen.ts.
 *
 * Nur Kennungen und Stufen, keine Werte aus Dokumenten. Das Protokoll liegt in der Einstellung `korrekturprotokoll` – mit
 * der Sicherung und im Vollexport (struktur/korrekturen.json) –, bleibt höchstens zwölf Monate und lässt sich löschen.
 */
import { randomUUID } from 'node:crypto';
import {
  aufgeraeumt,
  KORREKTUREN_EINSTELLUNG,
  korrekturAus,
  liesKorrekturen,
  staerksterWeg,
  trefferquote,
  type Korrektur,
  type Trefferquote,
  type VorDemZuordnen,
} from '../../../shared/src/korrekturen';
import { sicherAb } from '../../../shared/src/selbsttest';
import type { Klassifizierung as Klass } from '../../../shared/src/klassifizierung';
import type { Einstellungen } from '../einstellungen/einstellungen';
import { protokoll } from '../protokoll/protokoll';
import type { Repo } from '../repo';

const log = protokoll.modul('ablage');

export class Korrekturen {
  constructor(
    private einst: () => Einstellungen | undefined,
    private repo: () => Repo,
    private schwelle: () => Promise<number>,
  ) {}

  /** Das ganze Protokoll (ohne Abgelaufenes). */
  async alle(jetzt = new Date()): Promise<Korrektur[]> {
    return aufgeraeumt(liesKorrekturen(await this.einst()?.lies(KORREKTUREN_EINSTELLUNG)), jetzt);
  }

  /** Ändern mit Prüfung, ob seitdem jemand anderes geschrieben hat (mehrere Prozesse): bis zu drei Versuche. */
  private async aendere(f: (l: Korrektur[]) => Korrektur[]): Promise<boolean> {
    const s = this.einst();
    if (!s) return false;
    for (let i = 0; i < 3; i++) {
      const roh = (await s.lies(KORREKTUREN_EINSTELLUNG)) ?? null;
      const neu = f(liesKorrekturen(roh));
      if (!s.tausche) {
        await s.schreibe(KORREKTUREN_EINSTELLUNG, neu);
        return true;
      }
      if (await s.tausche(KORREKTUREN_EINSTELLUNG, roh, neu)) return true;
    }
    log.warn('Korrektur-Protokoll nicht gespeichert (gleichzeitig geändert)');
    return false;
  }

  /** Vor dem Zuordnen lesen – danach ist die Post womöglich aufgelöst und ihre Erkennung weg. */
  async vorher(postId: string): Promise<VorDemZuordnen> {
    const e = (await this.repo().erkennungLies(postId))?.ergebnis as
      { ziele?: Array<{ mappeId?: unknown }>; vorberechnet?: { klass?: Klass } } | undefined;
    const ziel = typeof e?.ziele?.[0]?.mappeId === 'string' ? e.ziele[0].mappeId : null;
    const v = e?.vorberechnet?.klass?.vorschlag;
    return { ziel, typ: e?.vorberechnet?.klass ? { typId: v?.typId ?? null, stufe: v?.sicherheit ?? 0, weg: staerksterWeg(v) } : null };
  }

  /**
   * Nach dem Zuordnen festhalten (#1676). `protokoll` von der Oberfläche: was „Wohin gehört das?“ vorgeschlagen hat (geht vor
   * dem Vorberechneten – das hat die Person gesehen), ob die Zielmappe neu ist, und je Feld übernommen/geändert/abgelehnt.
   * Alles wird gegen den Mappentyp geprüft; Unbekanntes fällt weg.
   */
  async merke(vorher: VorDemZuordnen | null, e: { ziel?: unknown; protokoll?: unknown }, von: string | null): Promise<void> {
    if (typeof e.ziel !== 'string') return;
    const ziel = await this.repo().holeMappe(e.ziel);
    const typ = ziel ? await this.repo().holeTyp(ziel.typId) : undefined;
    if (!ziel || !typ || typ.system) return;
    const jetzt = new Date();
    const k = korrekturAus(e.protokoll, {
      id: randomUUID(),
      am: jetzt.toISOString(),
      von,
      ziel: ziel.id,
      typId: typ.id,
      felder: new Set(typ.felder.filter((f) => !f.system).map((f) => f.key)),
      typen: new Set((await this.repo().listeTypen()).map((t) => t.id)),
      vorher,
    });
    if (await this.aendere((l) => aufgeraeumt([...l, k], jetzt)))
      log.info('Korrektur-Protokoll: Zuordnung festgehalten', {
        typ: typ.name,
        typRichtig: k.typ ? k.typ.vorgeschlagen === typ.id : null,
        felder: k.felder?.length ?? 0,
      });
  }

  /** Trefferquote der letzten 30 Tage für die Werkbank – nur Zahlen und Kennungen. */
  async quote(jetzt = new Date()): Promise<Trefferquote> {
    const s = await this.schwelle();
    return trefferquote(await this.alle(jetzt), jetzt, { schwelle: s, sicherAb: sicherAb(s) });
  }

  /** Alles löschen (Werkbank). */
  async loesche(von: string): Promise<{ geloescht: number }> {
    const n = (await this.alle()).length;
    await this.aendere(() => []);
    log.info('Korrektur-Protokoll gelöscht', { von, eintraege: n });
    return { geloescht: n };
  }
}
