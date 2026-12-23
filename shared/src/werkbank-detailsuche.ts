/**
 * Ausführliche Suche der Werkbank (#2409), das Feld in der Kopfzeile: sucht in Pfad, Name, Erklärung und Wert – die
 * Schnellsuche links (`werkbank-suche.ts`) kennt keine Erklärungen. Alltagssätze gehen auch: Füllwörter fallen weg
 * („mails kommen nicht an“ → „mails“), und Wörter aus dem Glossar meinen den Begriff von Ablago („Urlaub“ →
 * „Abwesenheit“). Alles rechnet im Browser, ohne Dienst im Netz. Geheimnisse sind nie Teil des durchsuchten Texts.
 */
import { andereSagen } from './andere-sagen';
import { falte } from './suche';
import { glossar, suchstamm, TEILWORT_AB, werkbankSuche, zerlege, type SuchEintrag } from './werkbank-suche';

export interface Detailergebnis {
  /** Einstellungen und Bereiche. */
  einstellungen: SuchEintrag[];
  /** Angelegtes und Installiertes: Personen, Pakete, Mappentypen … */
  eintraege: SuchEintrag[];
  /** Ohne Treffer: dieselbe Suche mit einem ähnlichen Wort, wenn sie etwas findet. */
  meintest: string | null;
}

/** Eine verstandene Suche: was gesucht wird und was davon hervorzuheben ist. */
export interface Suchabsicht {
  /** Die Suchwörter ohne Füllwörter, wie getippt. */
  woerter: string[];
  /** Schreibweisen zum Hervorheben (Wörter, Stämme, Begriffe aus dem Glossar). */
  marken: string[];
  /** Begriffe von Ablago, die gemeint sind (aus dem Glossar), wie sie heißen. */
  begriffe: string[];
  /** Fielen Füllwörter weg oder kamen Begriffe dazu? Dann sagt die Oberfläche, wie sie die Suche versteht. */
  gedeutet: boolean;
}

/** Suche verstehen. `fuell`: Füllwörter der Sprache; besteht die Suche nur daraus, zählen sie doch. */
export function verstehe(suche: string, fuell: readonly string[], spr?: string): Suchabsicht {
  const alle = suche.trim().split(/\s+/).filter(Boolean);
  const weg = new Set(fuell.map(falte));
  const lang = alle.some((w) => w.length > 2 && weg.has(falte(w)));
  // Kurze Füllwörter fallen nur im Satz weg: „mails kommen nicht an“ ja, „abwesenheit an“ sucht den Wert „an“.
  const kern = alle.filter((w) => !weg.has(falte(w)) || (w.length <= 2 && !lang));
  const woerter = kern.length ? kern : alle;
  const begriffe = [...new Set(woerter.flatMap((w) => andereSagen(w, spr)))];
  return {
    woerter,
    begriffe,
    marken: [...new Set(woerter.flatMap((w) => [...formen(w), ...glossar(w, spr)]))].filter(Boolean),
    gedeutet: woerter.length < alle.length || begriffe.length > 0,
  };
}

/** Die Mehrzahl auf -s kurzer Wörter ohne ihr -s („mails“ → „mail“), sonst das Wort selbst. */
export const grundform = (wort: string): string => (/^\p{L}{4,5}s$/u.test(wort) ? wort.slice(0, -1) : wort);

/** Ein Wort, sein grober Stamm und seine Grundform. */
function formen(wort: string): string[] {
  const w = falte(wort);
  return [...new Set([w, suchstamm(w), grundform(w)])];
}

interface Text {
  /** Gefaltet, wie geschrieben – für Adressen und Nummern („192.0.2.20“). */
  roh: string;
  woerter: string[];
  /** Die Wörter mit Leerzeichen davor, für Begriffe aus mehreren Wörtern. */
  folge: string;
}
const text = (teile: ReadonlyArray<string | undefined>): Text => {
  const roh = falte(teile.filter(Boolean).join(' '));
  const woerter = zerlege(roh);
  return { roh, woerter, folge: ` ${woerter.join(' ')}` };
};

/** Name · dazu Pfad und Wert · dazu Erklärung und weitere Wörter: Je früher alles passt, desto weiter oben. */
type Stufen = readonly [Text, Text, Text];
const STUFEN = new WeakMap<SuchEintrag, Stufen>();
function stufen(e: SuchEintrag): Stufen {
  let s = STUFEN.get(e);
  if (!s) {
    const kern = [...e.pfad, e.geheim ? undefined : e.wert];
    s = [text([e.pfad.at(-1)]), text(kern), text([...kern, e.hilfe, ...(e.auch ?? [])])];
    STUFEN.set(e, s);
  }
  return s;
}

interface Suchwort {
  formen: string[];
  glossar: string[];
}

function passt(t: Text, w: Suchwort): boolean {
  const direkt = (f: string) => {
    if (t.roh.includes(f) && (f.length >= TEILWORT_AB || t.woerter.some((x) => x.startsWith(f)))) return true;
    // „E-Mail“ trifft auch „E Mail“. Mit Ziffern zählt nur die ganze Folge, sonst passte „192.0.2.20“ auf jede Adresse.
    const teile = zerlege(f);
    return !/\d/.test(f) && teile.length > 1 && teile.every((x) => t.woerter.some((y) => y.startsWith(x)));
  };
  return w.formen.some(direkt) || w.glossar.some((g) => t.folge.includes(` ${g}`));
}

/** Sucht in den Einträgen; das Beste zuerst, sonst in der gelieferten Reihenfolge, Bereiche nach ihren Einstellungen. */
export function werkbankDetailsuche(eintraege: readonly SuchEintrag[], absicht: Suchabsicht, spr?: string): Detailergebnis {
  const woerter = absicht.woerter.map((w): Suchwort => ({ formen: formen(w), glossar: glossar(w, spr) }));
  if (!woerter.length) return { einstellungen: [], eintraege: [], meintest: null };
  const treffer = eintraege
    .map((e, i) => ({ e, i, stufe: stufen(e).findIndex((t) => woerter.every((w) => passt(t, w))) }))
    .filter((x) => x.stufe >= 0)
    .sort((a, b) => a.stufe - b.stufe || Number(a.e.art === 'bereich') - Number(b.e.art === 'bereich') || a.i - b.i)
    .map((x) => x.e);
  return {
    einstellungen: treffer.filter((e) => !e.eintrag),
    eintraege: treffer.filter((e) => e.eintrag),
    meintest: treffer.length ? null : werkbankSuche(eintraege, absicht.woerter.join(' '), spr).meintest,
  };
}

/** Bereich, zu dem eine Adresse der Werkbank führt („/werkbank/pakete/x?reiter=…“ → „pakete“); die Übersicht ohne Pfad. */
export const bereichVon = (ziel: string): string => /^\/werkbank\/([^/?#]+)/.exec(ziel)?.[1] ?? 'uebersicht';

/** Nur, was in einem Bereich steht – ohne den Bereich selbst, denn dort ist man schon. */
export const imBereich = (eintraege: readonly SuchEintrag[], bereich: string): SuchEintrag[] =>
  eintraege.filter((e) => bereichVon(e.ziel) === bereich && !(e.art === 'bereich' && e.ziel === `/werkbank/${bereich}`));
