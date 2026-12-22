import type { SchwaerzSeite } from '../../../../shared/src/schwaerzen';
import type { WortSeite } from '../../../../shared/src/archivfassung';
import type { Dokument } from '../../../../shared/src/model';
import { eingangsreihenfolge, gruppiere, nurHauptdokumente } from '../../../../shared/src/anlagen';

/** Höchstens so viele Dokumente gehen in Erkennung und Abgleich (wie der Server). */
export const DOKS_MAX = 10;
/** Belege je Verweisfeld als Rahmen. */
export const BELEGE_MAX = 3;
/** Rahmen suchen in Scheiben dieser Länge (ms), dazwischen ist der Browser frei (#1255). */
export const HAEPPCHEN_MS = 8;

/**
 * Dokumente einer Post, wie die Mitte sie zeigt: in der Reihenfolge, in der sie abgelegt wurden (Seite 1 zuerst) – „Ab
 * hier abtrennen“ meint die folgenden. Anlagen (#998) stehen eingeklappt hinter ihrem Hauptdokument; bei einer E-Mail
 * (#999) so, wie die Anhänge in ihr stehen.
 */
export const postDokumente = (details: { dokumente: Dokument[] }): Dokument[] =>
  gruppiere(eingangsreihenfolge(details.dokumente)).flatMap((g) => [g.haupt, ...g.anlagen]);

/** Was Erkennung, Klassifizieren und KI lesen: Dokumente mit fertigem Text, nie Anlagen (#998). */
export const erkennungsDokumente = (doks: Dokument[]): Dokument[] =>
  nurHauptdokumente(doks)
    .filter((x) => x.ocr?.stand === 'fertig')
    .slice(0, DOKS_MAX);

export type Laden<T> = T | null | 'fehlt';

/** Kommt der Text noch? Die Texterkennung wartet, läuft – oder ein Paket liest ihn (`paket`, #2271). */
export const textKommt = (x: Pick<Dokument, 'ocr'>) => x.ocr?.stand === 'wartet' || x.ocr?.stand === 'laeuft' || x.ocr?.stand === 'paket';
/** Seiten mit Wörtern; `archiv` (#1137): Seiten der Archivfassung – das Original lässt sich nicht als Seiten zeigen (E-Mail). */
export interface Woerter {
  seiten: SchwaerzSeite[];
  mitText: boolean;
  archiv?: boolean;
}

export const alsSeiten = (w: WortSeite[]): SchwaerzSeite[] =>
  w.map((s) => ({ breite: s.breite ?? 1, hoehe: s.hoehe ?? 1, woerter: s.woerter }));
export const kurz = (s: string, n = 40) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()} …` : s);
