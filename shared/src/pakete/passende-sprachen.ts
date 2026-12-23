/**
 * Passende Zusatzsprachen (#2382): Ergänzungen, die nur eine Sprache bringen (Texterkennung, Übersetzen), sind erst
 * interessant, wenn Dokumente in dieser Sprache da sind. Alle übrigen stehen still beim Hauptpaket („Dazu passend“).
 */
import { spracheAusTesseract } from '../uebersetzung';
import { TEXTSPRACHEN } from '../textsprache';
import type { ErgaenzungAngebot } from './katalog';
import type { ErgaenzungenZu } from './versionen';

/** Ab so vielen Dokumenten installiert Ablago eine Zusatzsprache selbst – ein falsch erkannter Brief löst nichts aus. */
export const SPRACHE_VON_SELBST_AB = 3;

/** Was der Abruf der Kataloge zu den Sprachen sagt (#2382). */
export interface SprachenBeimAbruf {
  /** Dokumente je erkannter Sprache (Kennung der Texterkennung, „fra“). */
  erkannt: Record<string, number>;
  /** Zusatzsprachen, die jemand entfernt hat: weder anbieten noch installieren. */
  entfernt: string[];
  /** Gerade von selbst installiert („Alles erledigen, ich prüfe danach“). */
  installiert: Array<{ id: string; name: string; anzahl: number }>;
}

/**
 * Sprache einer Zusatzsprache als Kennung der Texterkennung („texterkennung.fra“, „uebersetzen.fr“ → „fra“); eine Sprache,
 * die Ablago nicht erkennt, bleibt, wie sie heißt. null: keine Zusatzsprache.
 */
export function zusatzsprache(id: string): string | null {
  const s = /^(?:texterkennung|uebersetzen)[._]([a-z]{2,3})$/.exec(id)?.[1];
  return s ? (Object.keys(TEXTSPRACHEN).find((k) => k === s || spracheAusTesseract(k) === s) ?? s) : null;
}

/** Eine angebotene Ergänzung; bei Zusatzsprachen mit der Zahl der Dokumente in dieser Sprache. */
export type PassendeErgaenzung = ErgaenzungAngebot & { dokumente?: number };

/** Nur, was passt: Zusatzsprachen mit Dokumenten in dieser Sprache (häufigste zuerst), dazu alle anderen Ergänzungen. */
export function passendeErgaenzungen(
  liste: ErgaenzungenZu[],
  sprachen: Pick<SprachenBeimAbruf, 'erkannt' | 'entfernt'>,
): Array<Omit<ErgaenzungenZu, 'ergaenzungen'> & { ergaenzungen: PassendeErgaenzung[] }> {
  return liste
    .map((g) => ({
      ...g,
      ergaenzungen: g.ergaenzungen
        .flatMap((e): PassendeErgaenzung[] => {
          const sprache = zusatzsprache(e.id);
          if (!sprache) return [e];
          const dokumente = sprachen.erkannt[sprache] ?? 0;
          return dokumente > 0 && !sprachen.entfernt.includes(e.id) ? [{ ...e, dokumente }] : [];
        })
        .sort((a, b) => (b.dokumente ?? 0) - (a.dokumente ?? 0)),
    }))
    .filter((g) => g.ergaenzungen.length);
}
