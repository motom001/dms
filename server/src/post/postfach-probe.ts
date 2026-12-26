/**
 * Auswahl der Mails an den Kopfdaten und Probe (#2495): Welche Mails eines Postfachs passen zu Absendern und Tag? Der
 * Abruf lädt damit nur herunter, was passt; die Probe zeigt es, bevor Ablago etwas holt. Liest nur, ändert nichts.
 */
import { tagIn } from '../../../shared/src/region';
import { absenderPasst } from './postfach-absender';
import type { MailKopf } from './postfach-typen';

/** Was ein Postfach holt, soweit es an den Kopfdaten zu sehen ist. */
interface Filter {
  absender: string[];
  /** Kalendertag JJJJ-MM-TT oder null. */
  seit?: string | null;
  nurMitAnhang: boolean;
}

/** So viele Mails zeigt die Probe, die neuesten zuerst. */
const PROBE_MAILS = 10;

export type PostfachProbe =
  | { ok: false; text: string }
  | {
      ok: true;
      /** Den Ordner gibt es noch nicht im Postfach. */
      ordnerFehlt?: true;
      anzahl: number;
      mails: Array<{ betreff: string; absender: string; datum: string | null }>;
    };

/** Passt die Mail laut Kopfdaten? Was der Server nicht nennt, prüft der Abruf an der ganzen Mail. */
export function kopfPasst(p: Omit<Filter, 'nurMitAnhang'>, k: MailKopf): boolean {
  if (p.seit && k.datum && tagIn(k.datum) < p.seit) return false;
  return !k.absenderAdresse || absenderPasst(k.absenderAdresse, p.absender);
}

/** Anzahl und die neuesten Mails, die Ablago holen würde; `gesehen` sind schon übernommene (Message-IDs). */
export function probeAus(p: Filter, koepfe: MailKopf[], gesehen: Set<string>) {
  const passend = koepfe.filter(
    (k) => kopfPasst(p, k) && !(p.nurMitAnhang && k.anhang === false) && !gesehen.has(k.messageId?.trim().toLowerCase() ?? ''),
  );
  return {
    anzahl: passend.length,
    mails: passend
      .slice(-PROBE_MAILS)
      .reverse()
      .map((k) => ({
        betreff: k.betreff?.trim() ?? '',
        absender: k.absenderName?.trim() || k.absenderAdresse || '',
        datum: k.datum?.toISOString() ?? null,
      })),
  };
}
