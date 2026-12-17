/** Schnittstelle des Repos: Hochlade-Links (#2004, „Dokumente anfordern“). */
import type { HochladeLink } from '../../../../shared/src/hochladelinks';

/** Ein Hochlade-Link, wie er gespeichert ist: mit den Hashes von Schlüssel und Passwort, ohne den berechneten Stand. */
export interface HochladeLinkIntern extends Omit<HochladeLink, 'stand' | 'passwort'> {
  /** SHA-256 des Schlüssels (hex). */
  schluessel: string;
  /** scrypt-Hash des Passworts oder null. */
  passwort: string | null;
}

export interface RepoHochladeLinks {
  /** Links der Ablage, neuester zuerst – wahlweise nur die einer Person oder einer mit dieser Id. */
  hochladeLinks(f?: { erstelltVon?: string; id?: string }): Promise<HochladeLinkIntern[]>;
  /** Link zum Hash eines Schlüssels (auch abgelaufene und widerrufene – den Stand prüft der Aufrufer). */
  hochladeLinkPerSchluessel(hash: string): Promise<HochladeLinkIntern | undefined>;
  /**
   * Neuen Link anlegen – nur, solange die Person weniger als `max` gültige hat; auch gleichzeitige Anfragen kommen
   * nicht darüber (PostgreSQL: Sperre je Person in der Transaktion). false = Grenze erreicht.
   */
  legeHochladeLinkAn(l: HochladeLinkIntern, max: number): Promise<boolean>;
  /**
   * Einen Platz für eine Datei belegen (atomar): nur bei einem gültigen Link – nicht widerrufen, nicht abgelaufen,
   * noch nicht voll. Liefert die neue Zahl der Dateien oder null.
   */
  belegeHochladeLink(id: string): Promise<number | null>;
  /** Einen belegten Platz zurückgeben (Hochladen gescheitert); nie unter 0. */
  gibHochladeLinkFrei(id: string): Promise<void>;
  /** Widerrufen; false, wenn es ihn nicht gibt oder er schon widerrufen ist. */
  widerrufeHochladeLink(id: string): Promise<boolean>;
}
