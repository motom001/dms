/**
 * Teilweise unkenntlich gemachte Nummern (#1731, #1904): Auf Rechnungen und Beitragsrechnungen steht die IBAN des
 * eigenen Kontos oft nur gekürzt – „DE12 #### #### #### ##34 56“, „DE48 **** **** **** 8357“ oder mit „XXXX“ und „•“,
 * gern auch über einen Zeilenumbruch. Die Zahl der Platzhalter stimmt dabei selten mit den verdeckten Stellen überein.
 *
 * Ein Wert passt, wenn die sichtbaren Stellen vor den Platzhaltern sein Anfang und die dahinter sein Ende sind – jeweils
 * ganze Gruppen, Leerzeichen und ein Zeilenumbruch zählen nicht. Bei einer IBAN müssen Länderkennzeichen mit Prüfziffer
 * und mindestens die letzten 4 Zeichen sichtbar sein, sonst mindestens 6 Zeichen. Ob genau eine Mappe passt, prüft der
 * Aufrufer (abgleich.ts). Reine Funktionen.
 */
import type { Erkennungsart } from './arten';

/**
 * Platzhalter für verdeckte Stellen (#, *, •; „x“/„X“ nur ohne Buchstaben daneben): eine Folge, auch mit Leerzeichen
 * oder einem Zeilenumbruch dazwischen – mindestens 3, damit „xx“ in einem Wort oder „**“ als Fußnote nicht zählen.
 */
const PLATZHALTER_FOLGE = /[#*•xX](?:[ \t]*(?:\r?\n[ \t]*)?[#*•xX]){2,}/g;
/** So viele Gruppen höchstens vor bzw. hinter den Platzhaltern (eine IBAN hat höchstens 9 Vierergruppen). */
const GRUPPEN_MAX = 9;

/** Arten, bei denen die Erkennung gekürzte Werte sucht. */
export const MASKIERT_ARTEN: ReadonlySet<Erkennungsart> = new Set(['iban', 'nummer']);

const norm = (s: string) => s.replace(/[\s.\-/]/g, '').toUpperCase();

interface Gruppe {
  text: string;
  /** Position des ersten bzw. hinter dem letzten Zeichen im Text. */
  von: number;
  bis: number;
}

/**
 * Gruppen aus Buchstaben und Ziffern vor (`richtung` -1) bzw. hinter (+1) der Stelle `i`, getrennt durch Leerzeichen
 * oder einen Zeilenumbruch – die nächste zuerst. Endet an jedem anderen Zeichen (Doppelpunkt, Klammer, Komma …).
 */
function gruppen(text: string, i: number, richtung: 1 | -1): Gruppe[] {
  const erg: Gruppe[] = [];
  let p = richtung === 1 ? i : i - 1;
  let umbrueche = 0;
  while (erg.length < GRUPPEN_MAX && p >= 0 && p < text.length) {
    const c = text[p];
    if (c === ' ' || c === '\t' || c === '\r') {
      p += richtung;
      continue;
    }
    if (c === '\n') {
      if (++umbrueche > 1) break;
      p += richtung;
      continue;
    }
    if (!/[A-Za-z0-9]/.test(c)) break;
    const start = p;
    while (p >= 0 && p < text.length && /[A-Za-z0-9]/.test(text[p])) p += richtung;
    const [von, bis] = richtung === 1 ? [start, p] : [p + 1, start + 1];
    erg.push({ text: text.slice(von, bis), von, bis });
    // Eine Gruppe, die direkt an ein anderes Zeichen grenzt („DE12:“), schließt die Nummer ab.
    if (p >= 0 && p < text.length && !/\s/.test(text[p])) break;
  }
  return erg;
}

/** Länge der längsten Folge ganzer Gruppen, mit der `wert` beginnt (vorn) bzw. endet (hinten), und ihre äußere Grenze. */
function passendeGruppen(wert: string, liste: Gruppe[], vorn: boolean): { laenge: number; grenze: number | null } {
  let best = { laenge: 0, grenze: null as number | null };
  let s = '';
  for (const g of liste) {
    s = vorn ? norm(g.text) + s : s + norm(g.text);
    if (s.length >= wert.length) break;
    if (vorn ? wert.startsWith(s) : wert.endsWith(s)) best = { laenge: s.length, grenze: vorn ? g.von : g.bis };
  }
  return best;
}

/**
 * Steht `wert` gekürzt im Text? Liefert die Stelle (Anfang der sichtbaren Stellen vorn bis Ende hinten) oder null.
 * Ein ungekürzter Wert zählt hier nicht – den findet `wertMuster`.
 */
export function maskiertGefunden(text: string, wert: string, art: Erkennungsart): { index: number; laenge: number } | null {
  if (!MASKIERT_ARTEN.has(art)) return null;
  const w = norm(wert);
  if (w.length < 7 || !/\d/.test(w)) return null;
  for (const m of text.matchAll(PLATZHALTER_FOLGE)) {
    const folge = m[0];
    // Nur „x“: höchstens Platzhalter, wenn davor und dahinter kein Buchstabe steht („Box“, „Taxxi“).
    if (!/[#*•]/.test(folge) && /\p{L}/u.test(`${text[m.index - 1] ?? ''}${text[m.index + folge.length] ?? ''}`)) continue;
    const verdeckt = folge.replace(/\s/g, '').length;
    const vorn = passendeGruppen(w, gruppen(text, m.index, -1), true);
    const hinten = passendeGruppen(w, gruppen(text, m.index + folge.length, 1), false);
    const sichtbar = vorn.laenge + hinten.laenge;
    if (sichtbar >= w.length) continue;
    // Viel mehr Stellen als der Wert hat: eine andere Nummer.
    if (sichtbar + verdeckt > w.length + 2) continue;
    const reicht =
      art === 'iban' ? vorn.laenge >= 4 && hinten.laenge >= 4 && /^[A-Z]{2}\d{2}/.test(w) : sichtbar >= 6 && hinten.laenge >= 2;
    if (!reicht) continue;
    const index = vorn.grenze ?? m.index;
    const ende = hinten.grenze ?? m.index + folge.length;
    return { index, laenge: ende - index };
  }
  return null;
}
