/**
 * Hochlade-Links (#2004): „Dokumente anfordern“ unter Neue Post. Wer einen Link bekommt, lädt ohne Konto Dateien hoch;
 * sie landen als Neue Post bei der gewählten Person. Server und Oberfläche teilen diese Datei (Grenzen, Prüfung der
 * Eingaben, Stand eines Links).
 *
 * Durchsicht Sicherheit – hier umgesetzt:
 * - Grenzen: höchstens `HOCHLADELINK_TAGE_MAX` Tage, `HOCHLADELINK_DATEIEN_MAX` Dateien, `HOCHLADELINKS_MAX` gültige Links je Person.
 * - Titel, Text und Name der hochladenden Person: ohne Steuer- und Formatzeichen (`einzeilig`, `mehrzeilig`), mit
 *   Längengrenze. Die Oberfläche zeigt sie nur als Text (React escapt), nie als HTML.
 * - Ein eigenes Passwort hat mindestens `HOCHLADELINK_PASSWORT_MIN` Zeichen.
 */

export const HOCHLADELINK_TAGE_STANDARD = 14;
export const HOCHLADELINK_TAGE_MAX = 90;
export const HOCHLADELINK_DATEIEN_STANDARD = 10;
export const HOCHLADELINK_DATEIEN_MAX = 50;
/** Gültige (nicht abgelaufene, nicht widerrufene) Links je Person. */
export const HOCHLADELINKS_MAX = 20;
export const HOCHLADELINK_TITEL_MAX = 120;
export const HOCHLADELINK_TEXT_MAX = 1000;
export const HOCHLADELINK_NAME_MAX = 80;
export const HOCHLADELINK_PASSWORT_MIN = 8;
export const HOCHLADELINK_PASSWORT_MAX = 200;
/** Schlüssel eines Hochlade-Links: 32 Byte base64url (256 Bit Zufall), also genau 43 Zeichen. */
export const HOCHLADELINK_SCHLUESSEL = /^[A-Za-z0-9_-]{43}$/;

export type HochladeLinkStand = 'aktiv' | 'abgelaufen' | 'voll' | 'widerrufen';

/** Ein Hochlade-Link, wie ihn die anlegende Person sieht – nie Schlüssel oder Passwort. */
export interface HochladeLink {
  id: string;
  titel: string;
  text: string;
  /** Wer die Post bekommt (Id der Person). */
  an: string;
  /** Mit Passwort geschützt? */
  passwort: boolean;
  erstellt: string;
  erstelltVon: string;
  ablauf: string;
  maxDateien: number;
  dateien: number;
  /** Zuletzt hochgeladen. */
  zuletzt: string | null;
  widerrufen: string | null;
  stand: HochladeLinkStand;
}

/** Eingabe beim Anlegen. */
export interface HochladeLinkEingabe {
  titel: string;
  text: string;
  an: string;
  tage: number;
  maxDateien: number;
  /** Leer: ohne Passwort. */
  passwort: string;
}

/** Was die öffentliche Hochladeseite über einen gültigen Link erfährt – nur Name der Ablage, Text und Grenzen. */
export interface HochladeSeite {
  ablage: string;
  titel: string;
  text: string;
  /** Wie viele Dateien noch gehen. */
  rest: number;
  bis: string;
  maxGroesse: number;
}

/** Steuer-, Format- und Trennzeichen (auch Richtungszeichen und Zeichen ohne Breite). */
const UNSICHTBAR = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu;

/** Eine Zeile ohne Steuerzeichen, höchstens `max` Zeichen. */
export const einzeilig = (v: unknown, max: number): string =>
  [
    ...String(v ?? '')
      .replace(UNSICHTBAR, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
  ]
    .slice(0, max)
    .join('')
    .trim();

/** Mehrere Zeilen (höchstens zwei Leerzeilen am Stück), sonst wie `einzeilig`. */
export const mehrzeilig = (v: unknown, max: number): string =>
  [
    ...String(v ?? '')
      .replace(/\r\n?/g, '\n')
      .split('\n')
      .map((z) =>
        z
          .replace(UNSICHTBAR, ' ')
          .replace(/[ \t]+/g, ' ')
          .trim(),
      )
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim(),
  ]
    .slice(0, max)
    .join('')
    .trim();

/** Ganze Zahl von 1 bis `max`. */
const imBereich = (n: number, max: number) => Number.isInteger(n) && n >= 1 && n <= max;

const ganzeZahl = (v: unknown, standard: number) =>
  v === undefined || v === null || v === '' ? standard : typeof v === 'number' ? v : Number(v);

/**
 * Eingabe prüfen. `fehler` sind Schlüssel unter `meldungen.hochladelinks.` (der Server übersetzt sie). Das Passwort
 * bleibt, wie es eingegeben wurde (auch Leerzeichen zählen).
 */
export function pruefeHochladeLink(e: unknown): { wert: HochladeLinkEingabe; fehler: string[] } {
  const o = (e && typeof e === 'object' ? e : {}) as Record<string, unknown>;
  const fehler: string[] = [];
  const titel = einzeilig(o.titel, HOCHLADELINK_TITEL_MAX);
  const text = mehrzeilig(o.text, HOCHLADELINK_TEXT_MAX);
  const an = typeof o.an === 'string' ? o.an.trim() : '';
  const tage = ganzeZahl(o.tage, HOCHLADELINK_TAGE_STANDARD);
  const maxDateien = ganzeZahl(o.maxDateien, HOCHLADELINK_DATEIEN_STANDARD);
  const passwort = typeof o.passwort === 'string' ? o.passwort : '';
  const pruefungen: Array<[boolean, string]> = [
    [!titel, 'titel-fehlt'],
    [!an, 'an-fehlt'],
    [!imBereich(tage, HOCHLADELINK_TAGE_MAX), 'tage'],
    [!imBereich(maxDateien, HOCHLADELINK_DATEIEN_MAX), 'dateien'],
    [!!passwort && passwort.length < HOCHLADELINK_PASSWORT_MIN, 'passwort-kurz'],
    [passwort.length > HOCHLADELINK_PASSWORT_MAX, 'passwort-lang'],
  ];
  for (const [falsch, f] of pruefungen) if (falsch) fehler.push(f);
  return { wert: { titel, text, an, tage, maxDateien, passwort }, fehler };
}

/** Stand eines Links: widerrufen vor abgelaufen vor voll. */
export function hochladeLinkStand(
  l: { ablauf: string; maxDateien: number; dateien: number; widerrufen: string | null },
  jetzt = new Date(),
): HochladeLinkStand {
  if (l.widerrufen) return 'widerrufen';
  if (new Date(l.ablauf).getTime() <= jetzt.getTime()) return 'abgelaufen';
  if (l.dateien >= l.maxDateien) return 'voll';
  return 'aktiv';
}
