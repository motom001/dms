/**
 * Was sich Ablago je Absender merkt (#2013): von wem ein Brief ist und welche Art Brief es ist – beides aus dem
 * gespeicherten Ergebnis der Erkennung. Die Erkennung schreibt es, die Post liest es beim Zuordnen.
 */

/** Der Absender eines Briefs für das Gedächtnis; `sicher`: der einzige mit einem starken Merkmal (Kundennummer, IBAN …). */
export interface Briefabsender {
  mappeId: string;
  sicher: boolean;
}

/** Teil von `PostErkennung`, den das Gedächtnis liest. */
interface Gespeichert {
  eindeutig?: unknown;
  briefabsender?: Briefabsender | null;
  briefart?: unknown;
}

/** Absender, unter dem Ablago sich merkt, wohin diese Post ging; Ergebnisse von früher kennen nur `eindeutig`. */
export function gemerkterAbsender(ergebnis: unknown): string | null {
  const e = (ergebnis ?? {}) as Gespeichert;
  if (e.briefabsender !== undefined) return e.briefabsender?.mappeId ?? null;
  return typeof e.eindeutig === 'string' ? e.eindeutig : null;
}

/** Nur ein sicher erkannter Absender – für „Gelerntes“ (#1681), das als starker Beleg zählt. */
export function sichererAbsender(ergebnis: unknown): string | null {
  const e = (ergebnis ?? {}) as Gespeichert;
  return e.briefabsender && !e.briefabsender.sicher ? null : gemerkterAbsender(e);
}

/** Art des Briefs: der Mappentyp, nach dem sein Text aussieht; null = der Text spricht für keinen (oder Ergebnis von früher). */
export function briefartVon(ergebnis: unknown): string | null {
  const a = ((ergebnis ?? {}) as Gespeichert).briefart;
  return typeof a === 'string' ? a : null;
}
