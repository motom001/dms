/**
 * Regeln, Konstanten und Typen der Konten (#1278, vorher oben in `server/src/konten.ts`): Passwort- und E-Mail-Regeln,
 * Schutzregel „Gesamte Verwaltung“, Dauer von Sitzungen und Links, zweiter Anmeldeschritt.
 */
import { protokoll } from '../protokoll/protokoll';
import { type Benutzer, istPerson, PASSWORT_MINDESTLAENGE, istEmail } from '../../../shared/src/model';
import { hatGesamt } from '../../../shared/src/verwaltungsrecht';
import type { Schutzpruefung, SitzungsInfo } from './konto-repo';
import { t } from '../sprache/sprache';
import { heuteIn } from '../../../shared/src/sichten';
import { Fachfehler } from '../grundlagen/fehler';
import { randomBytes } from 'node:crypto';
import { RUHEZEIT_MAX } from '../../../shared/src/ruhezeit';
import { HINWEIS_MAX, hinweisVerraetPasswort, OHNE_EMAIL_ENDUNG } from '../../../shared/src/schutzart';

export const log = protokoll.modul('konto');
/** Mit der Kennzeichnung „Sicherheit“ (#2317): Verwaltungsmodus und -recht, erneute Anmeldung, Schutzart. */
export const sicherheitslog = protokoll.sicherheit('konto');

export const TAG = 24 * 60 * 60 * 1000;
/** So lange gilt eine Anmeldung höchstens, auch wenn sie ständig benutzt wird (#2604); sonst endet sie nach der Ruhezeit. */
export const SITZUNG_TAGE = RUHEZEIT_MAX;
/** … und eine Vertretung („Als anderer Benutzer anmelden“, #43). */
export const VERTRETUNG_TAGE = 30;
export const EINLADUNG_TAGE = 7;
export const ZURUECKSETZEN_STUNDEN = 1;
/** Ein als QR-Code gezeigter Link (#1478) gilt höchstens so lange – der längere Weg bleibt beim Versand per E-Mail. */
export const QR_LINK_STUNDEN = 1;

export const text = (v: unknown) => (v == null ? '' : String(v)).trim();
export const MINUTE = 60_000;

/**
 * Wer zählt für die Schutzregel (#818)? Aktive Personen mit „Gesamte Verwaltung“, die sich anmelden können: Passwort
 * gesetzt oder schon einmal angemeldet (Anbieter) – eine bloße Einladung zählt nicht (Bauvorgabe Sicherheit).
 */
export const zaehltAlsGesamt = (b: Benutzer) => istPerson(b) && b.aktiv && hatGesamt(b) && (b.hatPasswort || !!b.letzteAnmeldung);
/** Schutzregel: Mindestens eine Person behält „Gesamte Verwaltung“ – eine Änderung darf die Zahl nicht auf null bringen. */
export const schutzGesamt: Schutzpruefung = (nachher, vorher) =>
  vorher.some(zaehltAlsGesamt) && !nachher.some(zaehltAlsGesamt) ? t('konten.verwaltung.fehler.letzte') : null;
/** Datum (JJJJ-MM-TT) in der Zeitzone der Ablage – der Tagesmerker endet um Mitternacht. */
export const tagVon = (d: Date) => heuteIn(d);

export function pruefePasswortRegeln(pw: unknown): string {
  const s = typeof pw === 'string' ? pw : '';
  if (s.length < PASSWORT_MINDESTLAENGE) throw new Fachfehler(422, t('anmeldung.fehler.passwort.kurz', { anzahl: PASSWORT_MINDESTLAENGE }));
  if (s.length > 200) throw new Fachfehler(422, t('anmeldung.fehler.passwort.lang'));
  return s;
}
export function pruefeEmail(v: unknown): string {
  const e = text(v);
  if (!istEmail(e)) throw new Fachfehler(422, t('anmeldung.fehler.email'));
  return e;
}

/** Schutzart der Anmeldung (#1963) in den Einstellungen der Installation. */
export const SCHUTZART_SCHLUESSEL = 'anmeldung_schutzart';
/** Abmelden nach Ruhezeit (#2604) in Tagen; nichts gespeichert heißt Vorgabe. */
export const RUHEZEIT_SCHLUESSEL = 'anmeldung_ruhezeit';
/**
 * Kennworthinweis (#1963) in den Konto-Einstellungen. Der Präfix „hinweis:“ hält ihn aus `setzeEinstellung` heraus: Nur
 * Ablago schreibt ihn, nach der Prüfung, dass er das Passwort nicht verrät.
 */
export const KENNWORTHINWEIS = 'hinweis:kennwort';

/** Kennworthinweis prüfen (#1963): kurz, und er darf das Passwort nicht enthalten. Leer = kein Hinweis. */
export function pruefeHinweis(v: unknown, passwort: string): string {
  const h = text(v).replace(/\s+/g, ' ');
  if (!h) return '';
  if (h.length > HINWEIS_MAX) throw new Fachfehler(422, t('anmeldung.hinweis.fehler.lang', { anzahl: HINWEIS_MAX }));
  if (hinweisVerraetPasswort(h, passwort)) throw new Fachfehler(422, t('anmeldung.hinweis.fehler.verraet'));
  return h;
}

/** Adresse für ein Konto ohne E-Mail-Adresse (#1963): nie zustellbar, nie angezeigt. */
export const ohneEmailAdresse = () => `konto-${randomBytes(6).toString('hex')}${OHNE_EMAIL_ENDUNG}`;

/**
 * Zählt für „genau ein Konto“ (#1964)? Aktive Personen, auch eine offene Einladung und ein Konto aus dem Notfallzugang –
 * keine Dienst- und Systemkonten.
 */
export const zaehltAlsKonto = (b: Benutzer) => istPerson(b) && b.aktiv;

/** Gerät und Adresse, von denen eine Anmeldung kommt. */
export type Geraet = Pick<SitzungsInfo, 'geraet' | 'ip'>;
export const OHNE_GERAET: Geraet = { geraet: '', ip: '' };
/** Zweiter Anmeldeschritt (#242, seit #744 im Kurzzustand): Schlüssel ist der Hash der Kennung. */
export const ZWEITER_SCHRITT = 'zweiter-schritt';
export const ZWEITER_SCHRITT_MS = 5 * 60_000;
export interface ZweiterSchritt {
  benutzerId: string;
  email: string;
  ip: string;
  geraet: string;
  /** Nach dem zweiten Schritt mit diesem Konto beim Anbieter verknüpfen. */
  verknuepfung?: Verknuepfung;
}
/** Konto beim Anbieter, das zu einem vorhandenen Benutzer gehören soll – bestätigt vom Anbieter, noch nicht vom Benutzer. */
export interface Verknuepfung {
  aussteller: string;
  sub: string;
  gruppen: string[];
  /** Woran das Konto erkannt wurde; ohne Angabe am Passwort. */
  durch?: VerknuepftDurch;
}
export type VerknuepftDurch = 'Passwort' | 'Verwaltung' | 'E-Mail-Adresse';
/** Verknüpfen mit Passwort: wartet im Kurzzustand, Schlüssel ist der Hash der Kennung. */
export const ANBIETER_VERKNUEPFEN = 'anbieter-verknuepfen';
export const ANBIETER_VERKNUEPFEN_MS = 10 * 60_000;
/** So lange gilt die Erlaubnis der Verwaltung, ohne Passwort zu verknüpfen. */
export const ANBIETER_FREI_MS = 24 * 60 * 60_000;
export interface OffeneVerknuepfung extends Verknuepfung {
  benutzerId: string;
  email: string;
  ip: string;
}
/** Erneute Anmeldung (#819): Passwort und Code – oder ein Passkey (#811) als `{ kennung, antwort }`. */
export interface Bestaetigung {
  passwort?: unknown;
  code?: unknown;
  passkey?: unknown;
}
/** Letzte Aktivität höchstens einmal je Minute schreiben. */
export const BERUEHREN_MS = 60_000;

export interface Ergebnis {
  benutzer: Benutzer;
  mailVerschickt: boolean;
  link?: string;
  mailFehler?: string;
}

/** „Zuletzt geöffnet“ (#940): so viele zeigt die Liste, so viele merkt sich Ablago je Person. */
export const ZULETZT_LISTE = 25;
export const ZULETZT_MERKEN = 40;
