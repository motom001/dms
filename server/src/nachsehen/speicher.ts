/**
 * Wo die Einträge von „Zum Nachsehen“ (#1568) liegen: in der Datenbank (`pg.ts`, Tabelle `nachsehen`, Migration 128),
 * in Tests im Arbeitsspeicher (hier).
 */
import { nurAmBrief, type NachsehenEintrag } from '../../../shared/src/nachsehen';

/** Was `liste` filtert. `vor`: nur Einträge älter als dieser (Zeit, dann Id) – zum seitenweisen Lesen (#1784). */
interface NachsehFilter {
  offen?: boolean;
  mappe?: string;
  aufgabe?: string;
  /** Ohne Einträge, die nur den Brief selbst betreffen (`nurAmBrief`, #2392). */
  ohneBrief?: boolean;
  /** Nur Einträge ab diesem Zeitpunkt (#2392). */
  seit?: string;
  vor?: Pick<NachsehenEintrag, 'zeit' | 'id'>;
  grenze: number;
}

export interface Nachsehspeicher {
  lege(e: NachsehenEintrag): Promise<void>;
  hole(id: string): Promise<NachsehenEintrag | undefined>;
  /** Neueste zuerst; `offen` = weder bewertet noch rückgängig. */
  liste(o: NachsehFilter): Promise<NachsehenEintrag[]>;
  /** Bewertung bzw. Rückgängig setzen. */
  setze(id: string, teil: Partial<Pick<NachsehenEintrag, 'bewertung' | 'rueckgaengig'>>): Promise<void>;
  /** Endgültig gelöscht (#1784): alle Einträge zu dieser Mappe oder Post entfernen; gibt die Anzahl zurück. */
  loescheZu(id: string): Promise<number>;
  /** Alle Mappen und Post, auf die Einträge zeigen (#1854: verwaiste aufräumen). */
  bezogene(): Promise<string[]>;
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
      const vor = o.vor;
      return [...alle.values()]
        .filter(
          (e) =>
            (!o.offen || (!e.bewertung && !e.rueckgaengig)) &&
            (!o.mappe || e.mappe === o.mappe || e.post === o.mappe) &&
            (!o.ohneBrief || !nurAmBrief(e)) &&
            (!o.seit || e.zeit >= o.seit) &&
            (!o.aufgabe || e.aufgabe === o.aufgabe) &&
            (!vor || e.zeit < vor.zeit || (e.zeit === vor.zeit && e.id < vor.id)),
        )
        .sort((a, b) => b.zeit.localeCompare(a.zeit) || b.id.localeCompare(a.id))
        .slice(0, o.grenze)
        .map(kopie);
    },
    async setze(id, teil) {
      const e = alle.get(id);
      if (e) alle.set(id, { ...e, ...kopie({ ...e, ...teil }) });
    },
    async loescheZu(id) {
      let n = 0;
      for (const e of [...alle.values()]) if (e.mappe === id || e.post === id) n += alle.delete(e.id) ? 1 : 0;
      return n;
    },
    async bezogene() {
      return [...new Set([...alle.values()].flatMap((e) => (e.post ? [e.mappe, e.post] : [e.mappe])))];
    },
  };
}
