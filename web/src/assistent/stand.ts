import { useSyncExternalStore } from 'react';
import {
  beruflichBei,
  type DateiFehler,
  type Einrichtungsplan,
  type Nutzung,
  type PlanDatenbank,
  type PlanOrganisation,
  type Planprobleme,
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
import { t } from '../sprache';

/**
 * Was der Einrichtungsassistent sammelt (#804), bevor „Jetzt einrichten“ etwas anlegt. Der Stand liegt im Speicher
 * und – ohne Passwörter und ohne Einstellungen der Pakete – in sessionStorage, damit Neuladen nichts verliert. Ein
 * Abbruch vor „Jetzt einrichten“ hinterlässt so keine halbe Einrichtung: Angelegt ist bis dahin nichts.
 *
 * Regel (#803): Übernommen wird nur, was sichtbar im Formular steht. Leer gelassene optionale Felder bleiben leer,
 * es gibt keine versteckten Vorgaben.
 */

export type Ansicht = Sammelschritt | 'zusammenfassung';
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

/** Ausführen bei „Jetzt einrichten“: in dieser Reihenfolge, jede Stufe einzeln wiederholbar. */
// „nutzung“ vor „pakete“: Pakete schlagen bei beruflicher Nutzung eine längere Aufbewahrung vor (#1051). „organisation“
// nach „pakete“: Den Mappentyp mit dem Merkmal „eigene Organisation“ bringt das Paket Basis mit (#1045).
// „darf“ (#1566) vor „pakete“: Installiert wird nur, was die Antwort auf „Welche Pakete darf Ablago nutzen?“ erlaubt.
// „notfallkontakte“ (#812) nach „mail“: Mit eingerichtetem Versand geht die Info-Mail gleich hinaus.
// „beispielablage“ (#988) zuletzt: Sie legt die Beispiele der eben installierten Pakete an. Seit #1592 die einzige Frage
// nach Beispielen – „Beispiel-Mappentypen laden“ und Beispiele je Paket entfallen.
export const STUFEN = [
  'ablage',
  'schluessel',
  'adresse',
  'region',
  'hilfe',
  'nutzung',
  'darf',
  'mail',
  'notfallkontakte',
  'pakete',
  'organisation',
  'beispielablage',
] as const;
export type Stufe = (typeof STUFEN)[number];
export interface StufeStand {
  zustand: 'wartet' | 'laeuft' | 'fertig' | 'ausgelassen' | 'fehler';
  meldung?: string;
}
export interface Lauf {
  stufen: Record<Stufe, StufeStand>;
  laeuft: boolean;
  pakete?: AblaufErgebnis;
  /** Alles durch: Abschlussseite mit Notfallblatt. */
  fertig: boolean;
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
  /** Schritte, die schon einmal mit „Weiter“ verlassen wurden. */
  besucht: Ansicht[];
  ansicht: Ansicht;
  /** Nach „Ändern“ oder dem Laden einer Datei: „Weiter“ springt zum nächsten Schritt, der nicht passt, sonst zur Zusammenfassung. */
  zurZusammenfassung: boolean;
  probleme: Planprobleme;
  /** Aus der Datei: Verweise statt Passwörtern (bleiben beim Speichern erhalten) und die Datenbank. */
  verweise: { konto?: string; mail?: string; datenbank?: string };
  datenbank: PlanDatenbank | null;
  /** Hinweise beim Laden, z. B. eine andere Datenbank in der Datei. */
  hinweise: string[];
  /** Datei geladen, aber erst nach der Datenbank geprüft (Einrichtungsmodus). */
  pruefungOffen: boolean;
}

export interface Assistentenstand {
  /** Sprache im ersten Schritt bestätigt (#729). */
  spracheGewaehlt?: boolean;
  /** Neu einrichten gewählt (sonst Wahl Neu/Sicherung). */
  neu: boolean;
  sammlung: Sammlung;
  lauf: Lauf | null;
  /** Ein Schritt, der während des Laufs geändert wird (nach einem Fehler). */
  aendern: Ansicht | null;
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
export const geheim: { konto: string; mail: string; paketEinstellungen: PaketWahl['eingabe']['einstellungen'] | undefined } = {
  konto: '',
  mail: '',
  paketEinstellungen: undefined,
};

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
  besucht: [],
  ansicht: 'ablage',
  zurZusammenfassung: false,
  probleme: {},
  verweise: {},
  datenbank: null,
  hinweise: [],
  pruefungOffen: false,
});
const leer = (): Assistentenstand => ({ neu: false, sammlung: leereSammlung(), lauf: null, aendern: null, dateiFehler: [] });

const SPEICHER = 'dms:assistent';
function lies(): Assistentenstand {
  try {
    const x = JSON.parse(sessionStorage.getItem(SPEICHER) ?? 'null') as Assistentenstand | null;
    if (x && x.sammlung) {
      // Neu geladen, während eine Stufe lief: Sie gilt als unterbrochen und lässt sich erneut versuchen.
      // Stufen, die eine neuere Version dazubrachte (#1045: „organisation“), warten noch.
      const lauf = x.lauf
        ? {
            ...x.lauf,
            laeuft: false,
            stufen: Object.fromEntries(
              STUFEN.map((k) => [k, x.lauf!.stufen[k] ?? { zustand: 'wartet' }]).map(([k, v]) => [
                k,
                (v as StufeStand).zustand === 'laeuft' ? { zustand: 'fehler', meldung: t('einrichtung.lauf.neugeladen') } : v,
              ]),
            ) as Lauf['stufen'],
          }
        : null;
      // Ein Stand aus 0.191/0.192 (#821): Schritt „Administrator“ heißt jetzt „Dein Konto“, den ersten Benutzer gibt es nicht mehr.
      const alt = x.sammlung as Sammlung & { administrator?: Sammlung['konto'] };
      const sammlung = { ...leereSammlung(), ...x.sammlung, konto: x.sammlung.konto ?? alt.administrator ?? { name: '', email: '' } };
      // Ein Stand von vor #2618: „Alles erledigen“ gewählt, aber nie bestätigt – der Schritt ist wieder offen.
      if (darfUnbestaetigt(sammlung)) sammlung.besucht = sammlung.besucht.filter((b) => b !== 'darf');
      return { ...leer(), ...x, sammlung, lauf };
    }
  } catch {
    /* privates Fenster o. Ä. */
  }
  return leer();
}
let zustand: Assistentenstand = lies();
const hoerer = new Set<() => void>();

function speichere() {
  try {
    // Einstellungen der Pakete können Geheimnisse enthalten (Art „geheim“) – sie bleiben nur im Speicher.
    const s = zustand.sammlung;
    const ohne: Assistentenstand = s.pakete
      ? { ...zustand, sammlung: { ...s, pakete: { ...s.pakete, eingabe: { ...s.pakete.eingabe, einstellungen: undefined } } } }
      : zustand;
    sessionStorage.setItem(SPEICHER, JSON.stringify(ohne));
  } catch {
    /* egal */
  }
}

export function setzeStand(f: (s: Assistentenstand) => Assistentenstand) {
  zustand = f(zustand);
  speichere();
  for (const h of hoerer) h();
}
export const setzeSammlung = (f: (s: Sammlung) => Sammlung) => setzeStand((x) => ({ ...x, sammlung: f(x.sammlung) }));
/** Demo-Daten (#988, #2000, #1918): gewünscht im Schritt „Nutzung“; die nötigen Pakete kommen beim Laden mit. */
export const mitBeispielablage = (s: Sammlung) => !!s.optional.beispielablage;
export const holeStand = () => zustand;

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

/** Alles vergessen (nach „Einrichtung abschließen“ oder „Neu einrichten“ abgewählt). */
export function vergiss() {
  geheim.konto = '';
  geheim.mail = '';
  geheim.paketEinstellungen = undefined;
  try {
    sessionStorage.removeItem(SPEICHER);
  } catch {
    /* egal */
  }
  zustand = leer();
  for (const h of hoerer) h();
}

export function useAssistent(): Assistentenstand {
  // Dritter Wert: derselbe Stand auch beim Zeichnen ohne Browser (Test ohne Konto, #881).
  const lies = () => zustand;
  return useSyncExternalStore(
    (h) => {
      hoerer.add(h);
      return () => hoerer.delete(h);
    },
    lies,
    lies,
  );
}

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

export function planAus(s: Sammlung, db: PlanDatenbank | null = s.datenbank): Einrichtungsplan {
  return {
    datenbank: db ? { ...db, ...(s.verweise.datenbank ? { passwort: s.verweise.datenbank } : {}) } : null,
    ablage: s.ablage.replace(/\s+/g, ' ').trim(),
    konto: kontoAus(s),
    pakete: s.pakete
      ? s.pakete.pakete.map((p) => ({ id: p.id, beispiele: p.beispiele, automatisierungen: p.automatisierungen }))
      : (s.paketeVorgabe ?? (s.besucht.includes('pakete') ? [] : null)),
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
const besuchtAus = (p: Einrichtungsplan): Ansicht[] => [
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
    besucht: besuchtAus(p),
    zurZusammenfassung: true,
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
