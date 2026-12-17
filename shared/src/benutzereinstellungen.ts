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
import {
  abschnittsfelder,
  beschreibungInSprache,
  KERN_TYPEN,
  liesBeschreibung,
  listen,
  type EinstellungTyp,
  type Einstellungsbeschreibung,
} from './paketeinstellungen';
import { inSprache, liesEinstellungBeschriftungen, type AktionBeschriftung, type JeSprache } from './paketeinstellungen-beschriftungen';

/** Feldtypen, die es je Benutzer nicht gibt. */
const NICHT_JE_BENUTZER: readonly EinstellungTyp[] = ['mappentyp', 'feld', 'benutzer', 'rolle', 'sicht', 'adresse', ...KERN_TYPEN];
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
}

/** Stand der letzten Aktion bzw. des letzten Laufs für diesen Benutzer (Mein Konto, Werkbank). */
export interface BenutzerStand {
  zeit: string;
  ok: boolean;
  text: string;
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
}
export const nutzungSchluessel = (paket: string) => `paketnutzung:${paket}`;

const istObjekt = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const text = (v: unknown, max: number) => (typeof v === 'string' && v.trim() && v.length <= max ? v.trim() : null);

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
  for (const f of [...abschnittsfelder(beschreibung), ...listen(beschreibung).flatMap((l) => l.felder)])
    if (NICHT_JE_BENUTZER.includes(f.typ)) fehler.push(`${wo}/${f.schluessel}: Typ „${f.typ}“ gibt es je Benutzer nicht.`);
  if (!name) return null;
  return {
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
  rollen: string[] | null;
  verbunden: Array<{ benutzer: string; name: string; geaendert: string; stand: BenutzerStand | null }>;
}
