/**
 * Meldungen der Werkbank-Übersicht (#816): nach Schwere sortiert, Warnungen und Hinweise bewusst akzeptieren.
 *
 * - Schwere: `schlecht` (rot, kritisch) → `warn` (gelb) → `info` (Hinweis). Innerhalb einer Stufe die neueren
 *   zuerst (Meldungen mit Datum), danach die ohne Datum in fester Reihenfolge.
 * - Rote Meldungen lassen sich nicht akzeptieren – sie müssen erledigt werden.
 * - Eine akzeptierte Meldung steht unten unter „Bewusst akzeptiert“. Sie erscheint wieder oben, wenn sie schwerer
 *   wird (z. B. aus gelb wird rot) oder wenn sie verschwunden war (behoben) und dieselbe Ursache erneut auftritt:
 *   Dann ist die Akzeptanz aufgehoben (`aufheben`), die Übersicht meldet das dem Server.
 */
import { acceptable, arrange, checkAcceptance, NOTICE_KEY, type Accepted, type Level } from '@basis-app/workbench/areas';

/*
 * The rules live in `@basis-app/workbench` (which grew out of this file). Here are Ablago's names for them: levels and
 * acceptances are stored and sent in German, that stays.
 */
export type Schwere = 'schlecht' | 'warn' | 'info';
export const LEVEL: Readonly<Record<Schwere, Level>> = { schlecht: 'bad', warn: 'warn', info: 'info' };
export const SCHWERE: Readonly<Record<Level, Schwere>> = { bad: 'schlecht', warn: 'warn', info: 'info' };

/** Welche Meldungen sich akzeptieren lassen: gelbe Warnungen und Hinweise, nie rote. */
export const akzeptierbar = (s: Schwere) => acceptable(LEVEL[s]);

/** Fester Schlüssel einer Meldungsart, z. B. `mail`, `sicherung.volume` oder `postfach.abgelaufen:<id>`. */
export const MELDUNG_SCHLUESSEL = NOTICE_KEY;

/** Gespeichert je akzeptierter Meldung (Einstellung `uebersicht_akzeptiert`). */
export interface Akzeptanz {
  art: Schwere;
  von: string;
  am: string;
  grund?: string;
}
export type Akzeptiert = Record<string, Akzeptanz>;

export const toAccepted = (akzeptiert: Akzeptiert): Accepted =>
  Object.fromEntries(
    Object.entries(akzeptiert).map(([k, a]) => [k, { level: LEVEL[a.art], by: a.von, at: a.am, ...(a.grund ? { reason: a.grund } : {}) }]),
  );

export interface Meldung {
  schluessel: string;
  art: Schwere;
  datum?: string | null;
}

export interface Geordnet<M extends Meldung> {
  /** Was oben steht, nach Schwere sortiert. */
  offen: M[];
  /** Unten im eingeklappten Abschnitt „Bewusst akzeptiert“. */
  akzeptiert: Array<M & { akzeptanz: Akzeptanz }>;
  /** Akzeptanzen, die nicht mehr gelten: Meldung behoben (`erledigt`) oder schwerer geworden (`schwerer`). */
  aufheben: Array<{ schluessel: string; anlass: 'erledigt' | 'schwerer' }>;
}

/** Teilt die aktuellen Meldungen in „offen“ und „bewusst akzeptiert“ und nennt Akzeptanzen, die nicht mehr gelten. */
export function ordneMeldungen<M extends Meldung>(liste: M[], akzeptiert: Akzeptiert): Geordnet<M> {
  const { open, accepted, lift } = arrange(
    liste.map((m) => ({ key: m.schluessel, level: LEVEL[m.art], ...(m.datum ? { date: m.datum } : {}), m })),
    toAccepted(akzeptiert),
  );
  return {
    offen: open.map((x) => x.m),
    akzeptiert: accepted.map(({ m }) => ({ ...m, akzeptanz: akzeptiert[m.schluessel] })),
    aufheben: lift.map(({ key, cause }) => ({ schluessel: key, anlass: cause === 'fixed' ? 'erledigt' : 'schwerer' })),
  };
}

/** Prüft die Eingabe für „Zur Kenntnis genommen“; liefert den Fehlertext oder null. */
export function pruefeAkzeptanz(e: { schluessel?: unknown; art?: unknown; grund?: unknown }): string | null {
  const level = typeof e.art === 'string' && Object.hasOwn(LEVEL, e.art) ? LEVEL[e.art as Schwere] : undefined;
  const reason = checkAcceptance({ key: e.schluessel, level, reason: e.grund });
  return reason && { invalid: 'ungueltig', red: 'rot', reason: 'grund' }[reason];
}
