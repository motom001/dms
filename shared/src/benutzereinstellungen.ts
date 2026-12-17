/**
 * Einstellungen je Benutzer (#2163, Konzept docs/konzept/529-kalender-caldav-paket.md, Abschnitt 4.1): Ein Paket mit
 * Code beschreibt unter `code.benutzereinstellungen` Felder, die **jeder Benutzer für sich** einträgt – etwa die
 * Zugangsdaten zum eigenen Kalender. Sie stehen in Mein Konto → Schnittstellen, nie in der Werkbank. Der Admin legt nur
 * fest, wer das Paket nutzen darf (Vorgabe: alle), und sieht, wer verbunden ist.
 *
 * ```yaml
 * code:
 *   benutzereinstellungen:
 *     name: Kalender
 *     hilfe: Fristen und Aufgaben in deinem eigenen Kalender.
 *     beschriftungen: { en: { name: Calendar, hilfe: … } }
 *     einstellungen: [ … Abschnitte wie code.einstellungen … ]
 *     aktionen: [ { schluessel: pruefen, name: Verbindung prüfen } ]
 * ```
 *
 * Dieselben Feldtypen wie `code.einstellungen`, ohne die, die die Ablage betreffen (Mappentyp, Feld, Benutzer, Rolle,
 * Ansicht), ohne Dienst-Adresse (die gehört der Verwaltung) und ohne Feldarten des Kerns. Server und Oberfläche teilen
 * diese Datei.
 */
import { t } from './texte';
import {
  abschnittsfelder,
  pruefeAdresse,
  beschreibungInSprache,
  KERN_TYPEN,
  liesBeschreibung,
  listen,
  type EinstellungTyp,
  type Einstellungsbeschreibung,
} from './paketeinstellungen';
import { inSprache, liesEinstellungBeschriftungen, type AktionBeschriftung, type JeSprache } from './paketeinstellungen-beschriftungen';

/**
 * Feldtypen, die es je Benutzer nicht gibt. `adresse` gibt es (#2164) – als Benutzer-Adresse: nur `https://`, nur
 * öffentlich, der Paket-Läufer lässt Netz nur zu ihr (und Hosts derselben Domain) zu.
 */
const NICHT_JE_BENUTZER: readonly EinstellungTyp[] = ['mappentyp', 'feld', 'benutzer', 'rolle', 'sicht', ...KERN_TYPEN];
/** Name und Hilfe des Bereichs höchstens so lang. */
const BEREICH_NAME_MAX = 60;
const BEREICH_HILFE_MAX = 500;

/** Wie der Bereich in Mein Konto heißt. */
interface Benutzerbereich {
  name: string;
  hilfe?: string;
  beschriftungen?: JeSprache<AktionBeschriftung>;
}
export interface Benutzereinstellungen {
  bereich: Benutzerbereich;
  beschreibung: Einstellungsbeschreibung;
  /**
   * Feld (Ja/Nein), mit dem die Person Titel und Mappennamen mitschicken lässt (#2165). Ohne: Das Paket bekommt bei
   * Terminen und Aufgaben nie Titel, nur Datum, Art und Ids.
   */
  titelFeld?: string;
}

/** Stand der letzten Aktion bzw. des letzten Laufs für diesen Benutzer (Mein Konto, Werkbank). */
export interface BenutzerStand {
  zeit: string;
  ok: boolean;
  text: string;
  /** Abgleiche ruhen (#2166), bis die Person ihre Einstellungen speichert – etwa nach „Anmeldung abgelehnt“. */
  ruht?: boolean;
}
/** Was je Benutzer gespeichert ist (Geheimnisse verschlüsselt). */
export interface BenutzerWerte {
  werte: Record<string, unknown>;
  geaendert: string;
  stand?: BenutzerStand | null;
}
/** Alle Benutzer eines Pakets unter einem Schlüssel der Einstellungen: Benutzer-Id → Werte. */
export type BenutzerWerteJePaket = Record<string, BenutzerWerte>;
/** Schlüssel in den Einstellungen des Haushalts – Teil der Sicherung und des Schlüsselwechsels. */
export const benutzerSchluessel = (paket: string) => `paketbenutzer:${paket}`;
/** Wer das Paket nutzen darf: null = alle Benutzer (Vorgabe), sonst nur die genannten Rollen (Ids). */
export interface PaketNutzung {
  rollen: string[] | null;
  /** Hosts im Heimnetz, die Benutzer als Adresse eintragen dürfen (#2164) – nur der Admin gibt sie frei. */
  heimnetz?: string[];
}

/** Höchstens so viele Heimnetz-Hosts je Paket. */
export const HEIMNETZ_MAX = 20;

/** Host einer Adresse (ohne Port), klein; null bei ungültiger Adresse. */
export function adressHost(v: unknown): string | null {
  try {
    return typeof v === 'string' && v ? new URL(v).hostname.toLowerCase() : null;
  } catch {
    return null;
  }
}

/**
 * Sieht ein Host nach Heimnetz aus? IP-Adressen aus privaten Netzen, Loopback, Link-Local und Namen ohne Punkt oder mit
 * typischer Heimnetz-Endung. Nur ein erster Hinweis beim Speichern – entschieden wird beim Verbinden (Läufer, jede
 * aufgelöste Adresse).
 */
export function siehtNachHeimnetzAus(host: string): boolean {
  const h = host
    .toLowerCase()
    .replace(/^\[|\]$/g, '')
    .replace(/\.$/, '');
  if (!h.includes('.') && !h.includes(':')) return true;
  if (/\.(local|localhost|lan|home|internal|intranet|home\.arpa|fritz\.box|box|corp|private)$/.test(h)) return true;
  const v4 = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(h);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    return (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 172 && b >= 16 && b < 32) ||
      (a === 192 && b === 168) ||
      (a === 169 && b === 254) ||
      (a === 100 && b >= 64 && b < 128)
    );
  }
  return h.includes(':') && (h === '::1' || /^(fc|fd|fe[89ab])/.test(h) || h.startsWith('::ffff:'));
}

/**
 * Benutzer-Adresse prüfen (#2164): wie jede Adresse (Länge, keine Zugangsdaten, kein ?/#), dazu nur `https://`, keine
 * kodierten Schrägstriche und kein Ziel im Heimnetz – außer der Admin hat den Host freigegeben. null = in Ordnung.
 */
export function pruefeBenutzerAdresse(v: string, heimnetz: readonly string[] = []): string | null {
  const f = pruefeAdresse(v);
  if (f) return f;
  const u = new URL(v);
  if (u.protocol !== 'https:') return t('gemeinsam.benutzereinstellungen.nur-https');
  if (/%2f|%5c/i.test(u.pathname)) return t('gemeinsam.benutzereinstellungen.ungueltiger-pfad');
  const host = u.hostname.toLowerCase();
  if (siehtNachHeimnetzAus(host) && !heimnetz.includes(host)) return t('gemeinsam.benutzereinstellungen.heimnetz', { host });
  return null;
}
export const nutzungSchluessel = (paket: string) => `paketnutzung:${paket}`;

const istObjekt = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const text = (v: unknown, max: number) => (typeof v === 'string' && v.trim() && v.length <= max ? v.trim() : null);

/** Feldtypen, die es je Benutzer nicht gibt, und `titelFeld` (#2165): die Kennung eines Ja/Nein-Felds. */
function pruefeFelder(beschreibung: Einstellungsbeschreibung, roh: unknown, wo: string, fehler: string[]): string | undefined {
  for (const f of [...abschnittsfelder(beschreibung), ...listen(beschreibung).flatMap((l) => l.felder)])
    if (NICHT_JE_BENUTZER.includes(f.typ)) fehler.push(`${wo}/${f.schluessel}: Typ „${f.typ}“ gibt es je Benutzer nicht.`);
  if (roh === undefined) return undefined;
  if (typeof roh === 'string' && abschnittsfelder(beschreibung).some((f) => f.schluessel === roh && f.typ === 'janein')) return roh;
  fehler.push(`${wo}.titelFeld: muss die Kennung eines Ja/Nein-Felds sein.`);
  return undefined;
}

/**
 * Liest `code.benutzereinstellungen`; null = das Paket hat keine. Fehler mit „code.benutzereinstellungen“ davor, wie
 * die Paketprüfung sie zeigt.
 */
export function liesBenutzereinstellungen(roh: unknown, fehler: string[]): Benutzereinstellungen | null {
  if (roh === undefined || roh === null) return null;
  const wo = 'code.benutzereinstellungen';
  if (!istObjekt(roh)) {
    fehler.push(`${wo}: muss ein Objekt sein (name, einstellungen, aktionen).`);
    return null;
  }
  const name = text(roh.name, BEREICH_NAME_MAX);
  if (!name) fehler.push(`${wo}.name: Name des Bereichs in Mein Konto (höchstens ${BEREICH_NAME_MAX} Zeichen).`);
  if (roh.hilfe !== undefined && !text(roh.hilfe, BEREICH_HILFE_MAX))
    fehler.push(`${wo}.hilfe: Text mit höchstens ${BEREICH_HILFE_MAX} Zeichen.`);
  const beschriftungen = liesEinstellungBeschriftungen(roh.beschriftungen, 'aktion', wo, fehler) as
    JeSprache<AktionBeschriftung> | undefined;
  if (!Array.isArray(roh.einstellungen) || !roh.einstellungen.length) fehler.push(`${wo}.einstellungen: mindestens ein Abschnitt.`);
  const r = liesBeschreibung({ einstellungen: roh.einstellungen ?? [], aktionen: roh.aktionen ?? [] });
  fehler.push(...r.fehler.map((f) => `${wo}.${f}`));
  const beschreibung = r.beschreibung;
  if (!beschreibung) return null;
  const titelFeld = pruefeFelder(beschreibung, roh.titelFeld, wo, fehler);
  if (!name) return null;
  return {
    ...(titelFeld ? { titelFeld } : {}),
    bereich: {
      name,
      ...(typeof roh.hilfe === 'string' && roh.hilfe.trim() ? { hilfe: roh.hilfe.trim() } : {}),
      ...(beschriftungen ? { beschriftungen } : {}),
    },
    beschreibung,
  };
}

/** Für `liesCode`: `{ benutzereinstellungen }` zum Einmischen, oder nichts. */
export function benutzereinstellungenImCode(roh: unknown, fehler: string[]): { benutzereinstellungen?: Benutzereinstellungen } {
  const b = liesBenutzereinstellungen(roh, fehler);
  return b ? { benutzereinstellungen: b } : {};
}

/** Bereich und Felder mit den Texten in der Sprache (#1815). */
export function benutzereinstellungenInSprache(x: Benutzereinstellungen, spr?: string): Benutzereinstellungen {
  const b = x.bereich;
  return {
    bereich: {
      ...b,
      name: inSprache(b.name, b.beschriftungen, 'name', spr),
      ...(b.hilfe ? { hilfe: inSprache(b.hilfe, b.beschriftungen, 'hilfe', spr) } : {}),
    },
    beschreibung: beschreibungInSprache(x.beschreibung, spr),
  };
}

/** Darf dieser Benutzer (mit seinen Rollen) das Paket nutzen? */
export const darfNutzen = (n: PaketNutzung | null | undefined, rollen: readonly string[]) =>
  !n?.rollen || n.rollen.some((r) => rollen.includes(r));

/** Antwort für Mein Konto: ein Paket mit Einstellungen je Benutzer. */
export interface BenutzerPaket {
  paket: { id: string; name: string };
  bereich: Benutzerbereich;
  beschreibung: Einstellungsbeschreibung;
  /** Gespeicherte Werte; Geheimnisse nur als { gesetzt }. */
  werte: Record<string, unknown>;
  fehlend: string[];
  verbunden: boolean;
  stand: BenutzerStand | null;
  /** Läuft der Paket-Läufer (sonst gibt es keine Aktionen)? */
  laeufer: boolean;
}

/** Antwort für die Werkbank: wer das Paket nutzen darf und wer verbunden ist – nie Werte. */
export interface BenutzerNutzungStand {
  bereich: Benutzerbereich;
  /** Hat das Paket ein Adressfeld je Benutzer (#2164)? Dann kann der Admin Hosts im Heimnetz freigeben. */
  adresse: boolean;
  rollen: string[] | null;
  /** Hosts im Heimnetz, die der Admin für Benutzer-Adressen freigegeben hat (#2164). */
  heimnetz: string[];
  /** host: Host der eingetragenen Adresse (#2164) – nie Pfad, Benutzername oder Kennwort. */
  verbunden: Array<{ benutzer: string; name: string; geaendert: string; stand: BenutzerStand | null; host: string | null }>;
}
