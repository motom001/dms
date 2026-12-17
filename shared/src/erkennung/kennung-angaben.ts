/**
 * Angaben zur Feldkennung (#1717) am Feld: Grenzen und Lesen – ohne die Erkennung selbst (kennung.ts), damit das Lesen
 * der Feldangaben (arten.ts) keinen Kreis über angaben.ts bildet.
 */
/** Ab dieser Version kennt Ablago `erkennung.kennung` und `abgleich` (#1717); ältere übergehen beides. */
export const DMS_KENNUNG_AB = '0.355.0';
/** Höchstens so viele Kennungen je Feld (Alternativen, etwa ältere und neuere Nummerierung beim CoC). */
export const KENNUNGEN_MAX = 5;
/** Eine Kennung: kurz, ohne Leerzeichen („K“, „2.1“, „P.2/P.4“, „C.1.3“, „0.2.1“). */
export const KENNUNG = /^[\p{L}\p{N}][\p{L}\p{N}./*-]{0,11}$/u;
/** Höchstens dieser Teil eines zusammengesetzten Werts („85/6000“: 1 = Leistung, 2 = Drehzahl). */
export const KENNUNG_TEIL_MAX = 9;

/** Kennungen am Feld lesen (Werkbank, API, Paket): Text oder Liste, getrimmt, gültig, ohne Doppelte. */
export function liesKennungen(v: unknown): string[] {
  const roh = typeof v === 'string' ? [v] : Array.isArray(v) ? v : [];
  const erg: string[] = [];
  for (const x of roh) {
    const k = typeof x === 'string' ? x.trim() : '';
    if (KENNUNG.test(k) && !erg.includes(k)) erg.push(k);
    if (erg.length >= KENNUNGEN_MAX) break;
  }
  return erg;
}
