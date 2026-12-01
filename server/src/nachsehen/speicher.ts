/**
 * Wo die Einträge von „Zum Nachsehen“ (#1568) liegen: in der Datenbank (`pg.ts`, Tabelle `nachsehen`, Migration 128),
 * in Tests im Arbeitsspeicher (hier).
 */
import type { NachsehenEintrag } from '../../../shared/src/nachsehen';

export interface Nachsehspeicher {
  lege(e: NachsehenEintrag): Promise<void>;
  hole(id: string): Promise<NachsehenEintrag | undefined>;
  /** Neueste zuerst; `offen` = weder bewertet noch rückgängig. */
  liste(o: { offen?: boolean; mappe?: string; grenze: number }): Promise<NachsehenEintrag[]>;
  /** Bewertung bzw. Rückgängig setzen. */
  setze(id: string, teil: Partial<Pick<NachsehenEintrag, 'bewertung' | 'rueckgaengig'>>): Promise<void>;
}

export function speicherNachsehen(): Nachsehspeicher {
  const alle = new Map<string, NachsehenEintrag>();
  const kopie = (e: NachsehenEintrag): NachsehenEintrag => structuredClone(e);
  return {
    async lege(e) {
      alle.set(e.id, kopie(e));
    },
    async hole(id) {
      const e = alle.get(id);
      return e && kopie(e);
    },
    async liste(o) {
      return [...alle.values()]
        .filter((e) => (!o.offen || (!e.bewertung && !e.rueckgaengig)) && (!o.mappe || e.mappe === o.mappe || e.post === o.mappe))
        .sort((a, b) => b.zeit.localeCompare(a.zeit) || b.id.localeCompare(a.id))
        .slice(0, o.grenze)
        .map(kopie);
    },
    async setze(id, teil) {
      const e = alle.get(id);
      if (e) alle.set(id, { ...e, ...kopie({ ...e, ...teil }) });
    },
  };
}
