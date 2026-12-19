import { PASSWORT_MINDESTLAENGE } from '../../shared/src/model';
import { hinweisVerraetPasswort } from '../../shared/src/schutzart';

/**
 * Passwort setzen (#2246): Prüfen beim Tippen statt erst beim Absenden – ohne React, damit es sich prüfen lässt.
 * Jede Regel gehört zu genau einem Feld: die Länge zum Passwort, die Übereinstimmung zur Wiederholung, der verratene
 * Passwort zum Kennworthinweis. Weitere Regeln (Kennwortrichtlinien) kommen als weitere Gründe dazu.
 */
export type PasswortFeld = 'passwort' | 'wiederholung' | 'hinweis';
export type PasswortGrund = 'kurz' | 'lang' | 'ungleich' | 'verraet';
export interface PasswortWerte {
  passwort: string;
  wiederholung: string;
  /** Nur, wo es einen Kennworthinweis gibt (#1963). */
  hinweis?: string;
}
/** Höchstlänge wie auf dem Server (`pruefePasswortRegeln`). */
const PASSWORT_HOECHSTLAENGE = 200;
/** Reihenfolge im Formular: Zum ersten fehlerhaften Feld springt „Weiter“. */
const PASSWORT_FELDER: readonly PasswortFeld[] = ['passwort', 'wiederholung', 'hinweis'];

/** Alle Gründe je Feld, ob schon sichtbar oder nicht. */
export function passwortGruende(w: PasswortWerte): Partial<Record<PasswortFeld, PasswortGrund>> {
  const g: Partial<Record<PasswortFeld, PasswortGrund>> = {};
  if (w.passwort.length < PASSWORT_MINDESTLAENGE) g.passwort = 'kurz';
  else if (w.passwort.length > PASSWORT_HOECHSTLAENGE) g.passwort = 'lang';
  if (w.wiederholung !== w.passwort) g.wiederholung = 'ungleich';
  if (w.hinweis?.trim() && w.passwort && hinweisVerraetPasswort(w.hinweis, w.passwort)) g.hinweis = 'verraet';
  return g;
}

/**
 * Welche Gründe schon dastehen: Nicht beim ersten Zeichen schimpfen, aber auch nicht bis „Weiter“ warten.
 * - Passwort: sobald das Feld verlassen wurde oder in der Wiederholung etwas steht.
 * - Wiederholung: sobald sie verlassen wurde oder so lang ist wie das Passwort.
 * - Kennworthinweis: sofort – er soll das Passwort nie enthalten, auch nicht kurz.
 * Nach „Weiter“ (`alle`) stehen alle da. Ein behobener Grund verschwindet sofort.
 */
export function sichtbareGruende(
  w: PasswortWerte,
  verlassen: ReadonlySet<PasswortFeld>,
  alle = false,
): Partial<Record<PasswortFeld, PasswortGrund>> {
  const g = passwortGruende(w);
  const zeigen: Record<PasswortFeld, boolean> = {
    passwort: alle || verlassen.has('passwort') || w.wiederholung.length > 0,
    wiederholung: alle || verlassen.has('wiederholung') || (w.wiederholung.length > 0 && w.wiederholung.length >= w.passwort.length),
    hinweis: true,
  };
  return Object.fromEntries(Object.entries(g).filter(([f]) => zeigen[f as PasswortFeld])) as Partial<Record<PasswortFeld, PasswortGrund>>;
}

/** Felder, die einen dezenten Haken bekommen: ausgefüllt und ohne Grund. */
export function passendeFelder(w: PasswortWerte): PasswortFeld[] {
  const g = passwortGruende(w);
  const f: PasswortFeld[] = [];
  if (w.passwort && !g.passwort) f.push('passwort');
  if (w.wiederholung && !g.wiederholung && !g.passwort) f.push('wiederholung');
  return f;
}

/** Erstes Feld mit Grund in der Reihenfolge des Formulars, sonst null. */
export function erstesFehlerfeld(g: Partial<Record<PasswortFeld, PasswortGrund>>): PasswortFeld | null {
  return PASSWORT_FELDER.find((f) => g[f]) ?? null;
}
