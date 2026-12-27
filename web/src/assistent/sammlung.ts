import { SETUP_SUMMARY } from '@basis-app/ui';
import {
  beruflichBei,
  type DateiFehler,
  type Einrichtungsplan,
  type Nutzung,
  type PlanDatenbank,
  type PlanOrganisation,
  type PlanPaket,
  type PlanVerbindung,
  type Sammelschritt,
  type PlanDarf,
  vorlageZurNutzung,
} from '../../../shared/src/einrichtungsplan';
import type { AblaufErgebnis } from '../../../shared/src/pakete';
import { DARF_VORGABE, ueberHoechstwert, type Darf } from '../../../shared/src/darf';
import type { NotfallkontaktEingabe } from '../../../shared/src/notfallkontakte';
import type { PaketWahl } from '../werkbank/PaketAblauf';
import type { Vorlage } from '../../../shared/src/werkbankansicht';

/**
 * Was der Einrichtungsassistent sammelt (#804), bevor „Jetzt einrichten“ etwas anlegt: Aufbau, Vorgaben und der Weg in die
 * Konfigurationsdatei und zurück. Den Ablauf (Schritte, Zusammenfassung, Lauf) führt `SetupFlow` aus `@basis-app/ui`,
 * eingebunden in stand.ts.
 *
 * Regel (#803): Übernommen wird nur, was sichtbar im Formular steht. Leer gelassene optionale Felder bleiben leer,
 * es gibt keine versteckten Vorgaben.
 */

export type Ansicht = Sammelschritt | typeof SETUP_SUMMARY;
export interface MailSammlung {
  aktiv: boolean;
  host: string;
  port: number;
  verbindung: PlanVerbindung;
  benutzer: string;
  absender: string;
  selbstsigniert: boolean;
  /** Im Formular ein Passwort eingegeben (der Wert selbst nur im Speicher). */ mitPasswort: boolean;
}

/** Nach dem Lauf, für die Abschlussseite. */
export interface Abschlussstand {
  pakete?: AblaufErgebnis;
  /** Kennung der letzten Installation (#2622): Nach dem Neuladen gehört ihr Ergebnis hierher. */
  paketlauf?: string;
  /** Ohne gespeicherten Stand neu geöffnet (anderer Browser): nur noch Schlüssel und Notfallblatt. */
  unterbrochen?: boolean;
  /** Zwei-Faktor auf der Abschlussseite (#821): eingerichtet oder „Später“ gewählt. */
  zweifaktor?: 'eingerichtet' | 'spaeter';
  /** Passkey angeboten (#811, nur über HTTPS): hinzugefügt oder später. */
  passkey?: 'eingerichtet' | 'spaeter';
}

export interface Sammlung {
  ablage: string;
  /** „Dein Konto“ (#821): die Person, die einrichtet – das Passwort nur in `geheim`. */
  /** „Dein Konto“; `schutzart` (#1963): fehlt bei Ständen von vorher – dann mit E-Mail-Adresse und Passwort. */
  konto: { name: string; email: string; schutzart?: 'passwort' | 'voll'; hinweis?: string };
  /** Pakete: gesammelte Antworten; null = keine bzw. übersprungen. */
  pakete: PaketWahl | null;
  /** Aus einer Datei, noch nicht bestätigt (#806). */
  paketeVorgabe: PlanPaket[] | null;
  /** Wer die Pakete gewählt hat (#1566): Ablago nach „Was darf Ablago?“ oder die Person selbst – fürs Nachweis-Journal. */
  paketeAuswahl?: 'ablago' | 'selbst';
  /** beruflich: Merkmal „beruflich genutzt“ (#1032) – seit #1045 aus dem Schritt „Nutzung“, bei älteren Dateien direkt. */
  /** notfallkontakte (#812): gesammelt, angelegt bei „Jetzt einrichten“ – nicht in der Konfigurationsdatei (Daten Dritter). */
  /**
   * beispielablage (#988, #1592): „Mit einer Beispiel-Ablage starten?“ – die einzige Frage nach Beispielen; in der
   * Konfigurationsdatei als `optional.beispiele`. `beispiele` (Beispiel-Mappentypen laden) fragt der Assistent nicht mehr.
   */
  optional: {
    adresse: string;
    /** Land (#2446) aus dem Schritt „Pakete“; fehlt = Deutschland. */
    land?: string;
    /** Bundesland; in einem anderen Land (#2446) die Region aus dessen Regionspaket, gesetzt nach den Paketen. */
    bundesland: string;
    /** Name der Region in einem anderen Land, für die Zusammenfassung. */
    regionName?: string;
    beispiele: boolean;
    mail: MailSammlung | null;
    beruflich?: boolean;
    /** „Hilfe online öffnen“ (#1783): nur aus der Konfigurationsdatei, steht in der Zusammenfassung; gesetzt bei „Jetzt einrichten“. */
    hilfeOnline?: boolean;
    notfallkontakte?: NotfallkontaktEingabe[];
    beispielablage?: boolean;
  };
  /** „Wofür nutzt du Ablago?“ (#1045); null = noch nicht beantwortet. */
  nutzung: Nutzung | null;
  /** „Deine Organisation“ (#1045) – nur bei beruflich und beides; null = keine. */
  organisation: PlanOrganisation | null;
  /** Stufe der Werkbank (#987); fehlt = Vorgabe zur Nutzung. Seit #1319 auch in der Konfigurationsdatei. */
  werkbank?: Vorlage;
  /** Was Ablago darf (#1562): Schritt „Was darf Ablago?“ (#1566) bzw. Konfigurationsdatei, mit Höchstwerten vom Anbieter. */
  darf?: PlanDarf;
  /**
   * „Alles erledigen“ bestätigt (#2618), nachdem der Schritt gezeigt hat, was Ablago dann selbst tut: die Antwort auf
   * Frage 1, mit der bestätigt wurde. Nicht in der Konfigurationsdatei – bestätigen muss immer ein Mensch.
   */
  darfBestaetigt?: Darf['pakete'];
  /** Aus der Datei: Verweise statt Passwörtern (bleiben beim Speichern erhalten) und die Datenbank. */
  verweise: { konto?: string; mail?: string; datenbank?: string };
  datenbank: PlanDatenbank | null;
  /** Hinweise beim Laden, z. B. eine andere Datenbank in der Datei. */
  hinweise: string[];
  /** Datei geladen, aber erst nach der Datenbank geprüft (Einrichtungsmodus). */
  pruefungOffen: boolean;
}

/** Alle Antworten samt dem, was vor dem Sammeln entschieden wurde; das Übrige (Ansicht, besucht, Lauf) hält der Ablauf. */
export interface Antworten {
  /** Sprache im ersten Schritt bestätigt (#729). */
  spracheGewaehlt?: boolean;
  /** Neu einrichten gewählt (sonst Wahl Neu/Sicherung). */
  neu: boolean;
  sammlung: Sammlung;
  abschluss: Abschlussstand;
  dateiFehler: DateiFehler[];
  /**
   * Kommen „Code“ und „Datenbank“ in dieser Einrichtung vor (#1996)? Aus dem Heimnetz fällt der Code meist weg (#1965), mit
   * schon angebundener Datenbank ihr Schritt. Fehlt die Angabe, zeigt die Schrittleiste beide.
   */
  technisch?: {
    code: boolean;
    datenbank: boolean;
    /** Ablago am PC (#2484): Ablage und Konto gibt es schon – ohne „Neu oder Sicherung“ und „Dein Konto“. */
    pc?: boolean;
  };
}

/** Nur im Speicher – nie in sessionStorage. */
export interface Geheim {
  konto: string;
  mail: string;
  paketEinstellungen: PaketWahl['eingabe']['einstellungen'] | undefined;
}
export const nichtsGeheimes = (): Geheim => ({ konto: '', mail: '', paketEinstellungen: undefined });

export const leereSammlung = (): Sammlung => ({
  ablage: '',
  // Neu eingerichtet (#2253): „Mit E-Mail-Adresse und Passwort“ ist vorgewählt – die sichere Wahl, auch wenn Ablago aus
  // dem Internet erreichbar ist. „Nur mit Passwort“ (#1963) steht daneben.
  konto: { name: '', email: '', schutzart: 'voll' },
  pakete: null,
  paketeVorgabe: null,
  nutzung: null,
  organisation: null,
  // Vorschlag, sichtbar im Feld: die Adresse, unter der Ablago gerade aufgerufen wird (#803).
  optional: { adresse: typeof location === 'undefined' ? '' : location.origin, bundesland: '', beispiele: false, mail: null },
  verweise: {},
  datenbank: null,
  hinweise: [],
  pruefungOffen: false,
});
export const leereAntworten = (): Antworten => ({ neu: false, sammlung: leereSammlung(), abschluss: {}, dateiFehler: [] });

/** Demo-Daten (#988, #2000, #1918): gewünscht im Schritt „Nutzung“; die nötigen Pakete kommen beim Laden mit. */
export const mitBeispielablage = (s: Sammlung) => !!s.optional.beispielablage;

/**
 * Fehlt die Bestätigung für „Alles erledigen“ (#2618)? Der Server nimmt die Antwort nur mit ihr an. Sie gilt für die
 * Antwort auf Frage 1, mit der sie gegeben wurde: Davon hängt ab, welche Pakete Ablago selbst holt.
 */
export function darfUnbestaetigt(s: Pick<Sammlung, 'darf' | 'darfBestaetigt'>): boolean {
  return s.darf?.selbst === 'alles' && s.darfBestaetigt !== (s.darf.pakete ?? DARF_VORGABE.pakete);
}

/** Eine Antwort, aber nie über dem Höchstwert des Anbieters. */
export const gedeckelt = <K extends keyof Darf>(frage: K, wert: Darf[K], hoechstens: Partial<Darf>): Darf[K] =>
  ueberHoechstwert(hoechstens, { [frage]: wert }) ? (hoechstens[frage] ?? wert) : wert;

/** Die empfohlenen Antworten unter „Was darf Ablago?“, höchstens so viel, wie der Anbieter erlaubt. */
export const empfohlenesDarf = (hoechstens: Partial<Darf> = {}): Darf => ({
  pakete: gedeckelt('pakete', DARF_VORGABE.pakete, hoechstens),
  selbst: gedeckelt('selbst', DARF_VORGABE.selbst, hoechstens),
});

/**
 * Alles einzeln zeigen (#1997)? Wer unter „Was darf Ablago?“ von den empfohlenen Antworten abweicht oder die Werkbank auf
 * „Alles“ stellt, sieht im Schritt „Pakete“ Rechte und Automatisierungen als eigene Schritte. Sonst gilt die Zustimmung mit
 * den empfohlenen Antworten, und beides steht kurz zum Aufklappen da.
 */
export const ausfuehrlich = (s: Pick<Sammlung, 'darf' | 'werkbank'>): boolean => {
  if (s.werkbank === 'alles') return true;
  const empfohlen = empfohlenesDarf(s.darf?.hoechstens);
  return !!s.darf && (s.darf.pakete !== empfohlen.pakete || s.darf.selbst !== empfohlen.selbst);
};

/* ---------- Sammlung ⇄ Plan (#806) ---------- */

/** Konto für den Plan; Schutzart und Kennworthinweis nur bei „Nur mit Passwort“ (#1963). */
function kontoAus(s: Sammlung): Einrichtungsplan['konto'] {
  const hinweis = s.konto.hinweis?.trim();
  return {
    name: s.konto.name.trim(),
    email: s.konto.email.trim(),
    ...(s.verweise.konto ? { passwort: s.verweise.konto } : {}),
    ...(s.konto.schutzart === 'passwort' ? { schutzart: 'passwort' as const, ...(hinweis ? { hinweis } : {}) } : {}),
  };
}

/** E-Mail-Versand für den Plan; das Passwort nur als Verweis. */
function mailAus(s: Sammlung): Einrichtungsplan['optional']['mail'] {
  const m = s.optional.mail;
  if (!m) return null;
  return {
    aktiv: m.aktiv,
    host: m.host.trim(),
    port: m.port,
    verbindung: m.verbindung,
    benutzer: m.benutzer.trim(),
    absender: m.absender.trim(),
    selbstsigniert: m.selbstsigniert,
    ...(s.verweise.mail ? { passwort: s.verweise.mail } : {}),
  };
}

/** `besucht`: Schritte, die schon mit „Weiter“ verlassen wurden – ohne Paketwahl heißt das „keine“ statt „offen“. */
export function planAus(s: Sammlung, besucht: readonly Ansicht[]): Einrichtungsplan {
  const db = s.datenbank;
  return {
    datenbank: db ? { ...db, ...(s.verweise.datenbank ? { passwort: s.verweise.datenbank } : {}) } : null,
    ablage: s.ablage.replace(/\s+/g, ' ').trim(),
    konto: kontoAus(s),
    pakete: s.pakete
      ? s.pakete.pakete.map((p) => ({ id: p.id, beispiele: p.beispiele, automatisierungen: p.automatisierungen }))
      : (s.paketeVorgabe ?? (besucht.includes('pakete') ? [] : null)),
    optional: {
      adresse: s.optional.adresse.trim() || null,
      ...(s.optional.land ? { land: s.optional.land } : {}),
      // Die Datei kennt nur die deutschen Bundesländer; in anderen Ländern fragt der Assistent.
      bundesland: (!s.optional.land && s.optional.bundesland) || null,
      // Eine Frage nach Beispielen (#1592): „Mit einer Beispiel-Ablage starten?“.
      beispiele: !!s.optional.beispielablage,
      ...(s.optional.beruflich ? { beruflich: true } : {}),
      ...(s.optional.hilfeOnline ? { hilfeOnline: true } : {}),
      mail: mailAus(s),
    },
    ...(s.nutzung ? { nutzung: s.nutzung } : {}),
    ...(s.organisation && s.nutzung && beruflichBei(s.nutzung) ? { organisation: s.organisation } : {}),
    ...(s.werkbank ? { werkbank: s.werkbank } : {}),
    ...(s.darf ? { darf: s.darf } : {}),
  };
}

/** Eine Frage nach Beispielen (#1592): Beispiele in der Datei – allgemein oder je Paket – heißen Beispiel-Ablage. */
const mitBeispielen = (p: Einrichtungsplan) => p.optional.beispiele || !!p.pakete?.some((x) => x.beispiele);

/**
 * Welche Schritte eine Datei schon beantwortet. Ohne `nutzung` (Datei vor #1045) bzw. ohne beide Antworten in `darf`
 * (vor #1566) fragt der Assistent den Schritt noch ab, ebenso bei „Alles erledigen“: Das bestätigt ein Mensch (#2618).
 */
export const besuchtAus = (p: Einrichtungsplan): Sammelschritt[] => [
  'ablage',
  'konto',
  ...(p.nutzung ? ['nutzung' as const] : []),
  ...(p.darf?.pakete && p.darf.selbst && !darfUnbestaetigt(p) ? ['darf' as const] : []),
  ...(p.pakete ? ['pakete' as const] : []),
  'optional',
];

/** Eine geladene Datei als Sammlung: alles sichtbar vorbelegt, Passwörter fehlen (fragt der Assistent ab). */
export function sammlungAus(p: Einrichtungsplan, hinweise: string[]): Sammlung {
  const m = p.optional.mail;
  return {
    ...leereSammlung(),
    ablage: p.ablage,
    konto: { name: p.konto.name, email: p.konto.email, schutzart: p.konto.schutzart ?? 'voll', hinweis: p.konto.hinweis ?? '' },
    paketeVorgabe: p.pakete,
    nutzung: p.nutzung ?? null,
    organisation: p.organisation ?? null,
    ...(p.werkbank ? { werkbank: p.werkbank } : {}),
    ...(p.darf ? { darf: p.darf } : {}),
    optional: {
      adresse: p.optional.adresse ?? '',
      ...(p.optional.land ? { land: p.optional.land } : {}),
      bundesland: p.optional.bundesland ?? '',
      beispiele: false,
      // Die Datei beantwortet die Frage (#2000) – auch mit Nein, sonst gälte im Schritt „Nutzung“ die Vorgabe.
      beispielablage: mitBeispielen(p),
      ...(p.optional.beruflich ? { beruflich: true } : {}),
      ...(p.optional.hilfeOnline ? { hilfeOnline: true } : {}),
      mail: m
        ? {
            aktiv: m.aktiv,
            host: m.host,
            port: m.port,
            verbindung: m.verbindung,
            benutzer: m.benutzer,
            absender: m.absender,
            selbstsigniert: m.selbstsigniert,
            mitPasswort: false,
          }
        : null,
    },
    verweise: { konto: p.konto.passwort, mail: m?.passwort, datenbank: p.datenbank?.passwort },
    datenbank: p.datenbank,
    hinweise,
  };
}

/**
 * Wohin „Einrichtung abschließen“ führt (#1999): Wer Ablago zu Hause nutzt und die Werkbank als Einsteiger sieht, kommt
 * auf die Startseite der Ablage – das Ziel ist der erste Brief, nicht die Verwaltung. Alle anderen landen wie bisher in
 * der Werkbank.
 */
export const inDieAblage = (s: Pick<Sammlung, 'nutzung' | 'werkbank'>): boolean =>
  s.nutzung === 'privat' && (s.werkbank ?? vorlageZurNutzung(s.nutzung)) === 'einsteiger';
