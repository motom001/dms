/**
 * Aufgaben (#54, #56) und Notizen (#55) – #1278, vorher `shared/src/model.ts`.
 */
import { t } from '../texte';

/* ---------- Aufgaben (#54, #56) ---------- */
export const AUFGABENARTEN = {
  passung: t('gemeinsam.model.passt-nicht'),
  erwaehnung: 'Erwähnung',
  manuell: 'Zugewiesen',
  vertretung: 'Vertretung',
  frist: 'Frist',
  erinnerung: 'Erinnerung',
  post: t('gemeinsam.model.post-fuer-dich'),
  auskunft: 'Auskunft',
  aenderung: 'Geändert',
  zugeordnet: t('gemeinsam.model.automatisch-zugeordnet'),
} as const;
export type Aufgabenart = keyof typeof AUFGABENARTEN;
export interface Aufgabe {
  id: string;
  mappeId: string;
  /** null = Administratoren – oder eine Rolle, siehe `rolle`. */
  empfaengerId: string | null;
  /** Aufgabe für eine Rolle (#2244): Id der Rollen-Mappe; `empfaengerId` ist dann null. Einer erledigt sie für alle. */
  rolle?: string | null;
  /** Übernommen (#2244): die Rolle, für die sie vorher war. */
  vorherRolle?: string | null;
  art: Aufgabenart;
  text: string;
  feldKey?: string | null;
  /** Frist und Erinnerung (#129, #131): das Datum, um das es geht. */
  datum?: string | null;
  /** Warum es die Aufgabe gibt – fällt der Anlass weg, erledigt sie sich selbst (#724). Ohne: nur von Hand. */
  anlass?: AufgabenAnlass | null;
  erstellt: string;
  erstelltVon: string | null;
  erledigt: string | null;
  erledigtVon: string | null;
  /** Für Listen: Titel und Typ der Mappe. */
  mappeTitel?: string;
  typId?: string;
  /** Für Listen (#2244): Name der Rolle bzw. der früheren Rolle. */
  rolleName?: string;
  vorherRolleName?: string;
  /** Offene Aufgabe für eine Rolle (#2244), die mich angeht: Ich kann sie übernehmen, erledigen und weitergeben. */
  fuerMich?: boolean;
  /** Ich sehe sie nur, weil gerade alle Mitglieder der Rolle fehlen (#2244). */
  vertretungsweise?: boolean;
}
/** Wohin eine Aufgabe geht (#2244): Benutzer-Id, null = ohne Empfänger, oder eine Rolle. */
export type Aufgabenziel = string | null | { rolle: string };
export const zielVon = (a: Pick<Aufgabe, 'empfaengerId' | 'rolle'>): Aufgabenziel => (a.rolle ? { rolle: a.rolle } : a.empfaengerId);
/** Ohne Empfänger: weder Benutzer noch Rolle (#2244). */
export const ohneZiel = (a: Pick<Aufgabe, 'empfaengerId' | 'rolle'>): boolean => !a.empfaengerId && !a.rolle;
export const AUFGABE_MAX = 2000;
/**
 * Aufgabe bei einer Person ohne Leserecht (#798): Von wann bis wann lag die Aufgabe bei jemandem, der die Mappe nach
 * den Berechtigungen nicht lesen darf – und ob der Admin ein Leserecht auf Zeit gegeben hat. Offen, solange `ende` leer
 * ist. Das Leserecht auf Zeit gilt nur für diese Mappe und nur, solange die Aufgabe offen bei dieser Person liegt.
 */
export interface FallOhneLeserecht {
  id: string;
  aufgabeId: string;
  mappeId: string;
  /** null bei einem Fall je Rolle (#2244). */
  benutzerId: string | null;
  /** Aufgabe für eine Rolle (#2244): ein Fall je Rolle, solange mindestens ein Mitglied die Mappe nicht lesen darf. */
  rolle?: string | null;
  /** Für Listen (#2244): Name der Rolle, Zahl ihrer aktiven Mitglieder und wer davon die Mappe nicht lesen darf. */
  rolleName?: string;
  mitglieder?: number;
  ohneRecht?: string[];
  /** Text der Aufgabe beim Entstehen des Falls (die Aufgabe kann es später nicht mehr geben). */
  aufgabentext: string;
  beginn: string;
  ende: string | null;
  /** Warum der Fall endete: Aufgabe erledigt, gelöscht, an jemand anderen gegeben – oder die Person darf jetzt lesen. */
  endeGrund: FallEnde | null;
  leserechtSeit: string | null;
  leserechtVon: string | null;
  /** Für Listen: Titel und Typ der Mappe (fehlen, wenn es die Mappe nicht mehr gibt). */
  mappeTitel?: string;
  typId?: string;
}
export type FallEnde = 'erledigt' | 'geloescht' | 'weitergegeben' | 'lesbar';
/**
 * Anlass einer Aufgabe (#724), gemeinsam für Kern und Automatisierungen:
 * - `datum`: Das Datumsfeld `feld` der Mappe hat das Datum der Aufgabe – geändert oder geleert → erledigt;
 *   `wiederholung` (Monate) → nach dem Erledigen den Folgetermin vorschlagen.
 * - `post`: Die Post ist neu – zugeordnet oder erledigt → erledigt.
 * - `abwesenheit`: Der Benutzer ist abwesend – Abwesenheit beendet → erledigt.
 * - `favorit` (#889): Ein Favorit (`mappe`) wurde erwähnt – nur zur Unterscheidung, erledigt sich nicht selbst.
 * - `auskunft` (#669): Antwortfrist einer Auskunftsanfrage, gemeldet von der Mappe `anfrage` (Dann-Karte „Auskunftsanfrage
 *   melden“) – zurückgezogen → erledigt; ihre Zustände gehen als `auskunft.zustand` an diese Mappe.
 * `automatisierung`: Id der Automatisierung, die die Aufgabe angelegt hat (zur Anzeige und zum Erkennen).
 */
export type AufgabenAnlass = (
  | { art: 'datum'; feld: string; wiederholung?: number | null }
  | { art: 'post' }
  | { art: 'abwesenheit'; benutzer: string }
  | { art: 'favorit'; mappe: string }
  | { art: 'auskunft'; anfrage: string }
) & { automatisierung?: string };

/* ---------- Notizen (#55) ---------- */
export interface Notiz {
  id: string;
  mappeId: string;
  text: string;
  erstellt: string;
  erstelltVon: string | null;
  geaendert: string;
  geaendertVon: string | null;
}
export const NOTIZ_MAX = 20_000;
