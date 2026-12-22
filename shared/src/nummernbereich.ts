/**
 * Nummernbereich am Ablageort (#2283): Welche Archivnummern liegen hier? Ein ganzer Nummernkreis („S-…“ im Ordner
 * Steuer) oder ein Bereich daraus („A-000100 bis A-000180“ in Kiste 2026) – ein Bereich ist ein Kreis mit Grenzen.
 *
 * Gespeichert in einem Textfeld mit dem Format `nummernbereich` (feldformate.ts): `steuer` bzw.
 * `archivnummer A-000100 A-000180` – Kennung des Nummernkreises, dahinter optional erste und letzte Nummer.
 * Reine Funktionen für Server, Oberfläche und Tests; ob es den Kreis gibt und ob sich Bereiche überschneiden, prüft der
 * Server beim Speichern (server/src/mappen/ablageorte.ts).
 */
import type { Feld, Mappentyp } from './model/basis';
import { KREIS_SCHLUESSEL, type Nummernkreis } from './nummernkreis';
import { t } from './texte';

export interface Nummernbereich {
  /** Kennung des Nummernkreises. */
  kreis: string;
  /** Erste und letzte Nummer; fehlen beide = der ganze Kreis. */
  von?: string;
  bis?: string;
}

/** Gespeicherten Text lesen; null = kein Nummernbereich. */
export function liesNummernbereich(v: unknown): Nummernbereich | null {
  if (typeof v !== 'string') return null;
  const teile = v.trim().split(/\s+/);
  if (!KREIS_SCHLUESSEL.test(teile[0]) || (teile.length !== 1 && teile.length !== 3)) return null;
  return teile.length === 1 ? { kreis: teile[0] } : { kreis: teile[0], von: teile[1], bis: teile[2] };
}

/** Wie es im Feld gespeichert wird; ohne Kreis leer. Halbe Bereiche bleiben stehen, damit die Prüfung sie meldet. */
export const schreibeNummernbereich = (b: Nummernbereich): string =>
  b.kreis ? [b.kreis, b.von?.replace(/\s+/g, ''), b.bis?.replace(/\s+/g, '')].filter(Boolean).join(' ') : '';

/** Zum Lesen: „A-000100 bis A-000180“ bzw. „alle Nummern aus „steuer““; `name` = Name des Kreises, wenn bekannt. */
export function nummernbereichText(v: string, name?: string): string {
  const b = liesNummernbereich(v);
  if (!b) return v;
  return b.von && b.bis
    ? t('gemeinsam.nummernbereich.von-bis', { von: b.von, bis: b.bis })
    : t('gemeinsam.nummernbereich.ganzer-kreis', { kreis: name ?? b.kreis });
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Zeitraum (Jahr, Monat, Tag – soweit im Muster) und Zähler einer Nummer; null = passt nicht zum Muster des Kreises. */
export function zerlegeNummer(muster: string, nummer: string): number[] | null {
  const namen: string[] = [];
  const quelle = muster
    .split(/(\{(?:jjjj|jj|mm|tt|zaehler(?::\d+)?)\})/g)
    .map((teil) => {
      const p = /^\{(jjjj|jj|mm|tt|zaehler)(?::(\d+))?\}$/.exec(teil);
      if (!p) return esc(teil);
      namen.push(p[1]);
      return p[1] === 'jjjj' ? '(\\d{4})' : p[1] === 'zaehler' ? `(\\d{${p[2] ?? 1},})` : '(\\d{2})';
    })
    .join('');
  const m = new RegExp(`^${quelle}$`, 'i').exec(nummer.trim());
  if (!m) return null;
  const wert = (name: string) => {
    const i = namen.indexOf(name);
    return i < 0 ? 0 : Number(m[i + 1]);
  };
  // Vierstelliges Jahr geht vor; ein Muster hat genau einen Zähler, Zeitteile dürfen fehlen.
  return [wert('jjjj') || wert('jj'), wert('mm'), wert('tt'), wert('zaehler')];
}

function vergleiche(a: number[], b: number[]): number {
  const i = a.findIndex((x, n) => x !== b[n]);
  return i < 0 ? 0 : a[i] - b[i];
}

type Kreis = Pick<Nummernkreis, 'schluessel' | 'muster'>;

/** Liegt die Nummer im Bereich? */
export function imBereich(b: Nummernbereich, kreis: Kreis, nummer: string): boolean {
  if (b.kreis !== kreis.schluessel) return false;
  const n = zerlegeNummer(kreis.muster, nummer);
  if (!n) return false;
  if (!b.von || !b.bis) return true;
  const von = zerlegeNummer(kreis.muster, b.von);
  const bis = zerlegeNummer(kreis.muster, b.bis);
  return !!von && !!bis && vergleiche(von, n) <= 0 && vergleiche(n, bis) <= 0;
}

/** Fehler der Grenzen gegen das Muster des Kreises (von/bis passen, von nicht nach bis); null = in Ordnung. */
export function grenzenFehler(b: Nummernbereich, kreis: Kreis & { name: string }): string | null {
  if (!b.von || !b.bis) return null;
  const von = zerlegeNummer(kreis.muster, b.von);
  const bis = zerlegeNummer(kreis.muster, b.bis);
  if (!von || !bis) return t('gemeinsam.nummernbereich.passt-nicht', { nummer: von ? b.bis : b.von, name: kreis.name });
  return vergleiche(von, bis) > 0 ? t('gemeinsam.nummernbereich.verkehrt', { von: b.von, bis: b.bis }) : null;
}

/** Überschneiden sich zwei Bereiche? Ein ganzer Kreis überschneidet sich mit jedem Bereich desselben Kreises. */
export function ueberschneidenSich(a: Nummernbereich, b: Nummernbereich, kreis: Kreis): boolean {
  if (a.kreis !== b.kreis || a.kreis !== kreis.schluessel) return false;
  if (!a.von || !a.bis || !b.von || !b.bis) return true;
  const [av, ab, bv, bb] = [a.von, a.bis, b.von, b.bis].map((x) => zerlegeNummer(kreis.muster, x));
  return !!av && !!ab && !!bv && !!bb && vergleiche(av, bb) <= 0 && vergleiche(bv, ab) <= 0;
}

/** Das Feld „Archivnummern“ eines Ablageorts: das erste Textfeld mit dem Format `nummernbereich`. */
export const nummernbereichFeld = (typ: Pick<Mappentyp, 'felder'> | undefined): Feld | undefined =>
  typ?.felder.find((f) => f.typ === 'text' && f.format === 'nummernbereich');

/* ---------- Aufkleberbogen ---------- */

/** Ein Ablageort mit seinem Bereich. */
export interface OrtMitBereich {
  mappeId: string;
  titel: string;
  bereich: Nummernbereich;
}

/** Nummern eines Aufkleberbogens, für die kein Ablageort mehr Platz hat. */
export interface OhneAblageort {
  /** Erste Nummer ohne Ablageort. */
  ab: string;
  anzahl: number;
  /** Der Ablageort, dessen Bereich davor endet. */
  ort: OrtMitBereich;
}

/**
 * Gehen die Nummern über das Ende eines Bereichs hinaus? Nur, wenn für diesen Kreis überhaupt schon ein Bereich zu Ende
 * ging – wer Ablageorte ohne Nummern nutzt, bekommt keinen Hinweis.
 */
export function ohneAblageort(nummern: readonly string[], orte: readonly OrtMitBereich[], kreis: Kreis): OhneAblageort | null {
  const frei = nummern.filter((n) => !orte.some((o) => imBereich(o.bereich, kreis, n)));
  const erste = frei.length ? zerlegeNummer(kreis.muster, frei[0]) : null;
  if (!erste) return null;
  let letzter: { ort: OrtMitBereich; bis: number[] } | null = null;
  for (const ort of orte) {
    if (ort.bereich.kreis !== kreis.schluessel || !ort.bereich.bis) continue;
    const bis = zerlegeNummer(kreis.muster, ort.bereich.bis);
    if (bis && vergleiche(bis, erste) < 0 && (!letzter || vergleiche(letzter.bis, bis) < 0)) letzter = { ort, bis };
  }
  return letzter ? { ab: frei[0], anzahl: frei.length, ort: letzter.ort } : null;
}
