/**
 * Demo-Daten (#1918): stimmige, erfundene Ablagen aus dem öffentlichen Demo-Satz in motom001/dms-grundlagen (CC BY 4.0)
 * zum Ausprobieren. Lena wählt eine Persona oder einen Lebenslauf; Ablago holt die ZIP aus dem neuesten Release, prüft
 * die Prüfsumme, installiert die nötigen Pakete mit, legt die Mappen an und die Briefe in „Neue Post“ – die Lösung aus
 * dem Satz steht dort als Vorschlag. Entfernen nimmt nur unveränderte Demo-Mappen und unberührte Demo-Post weg.
 * Ersetzt die Beispiel-Ablage (#988); getrennt davon die Lasttest-Daten für Messungen.
 */

/** Verzeichnis des neuesten Releases (dms-grundlagen#11). */
export const DEMODATEN_QUELLE = 'https://github.com/motom001/dms-grundlagen/releases/latest/download/demodaten.json';
/** ZIP eines Eintrags: neben dem Verzeichnis, aus dem Release mit diesem Tag (nicht „latest“, das könnte inzwischen weiter sein). */
export const demodatenDatei = (quelle: string, tag: string, datei: string) =>
  new URL(datei, quelle.replace('/releases/latest/download/', `/releases/download/${encodeURIComponent(tag)}/`)).href;
/** Persona, mit der die Einrichtung startet („Mit Demo-Daten starten“, #1918): Lena, die Einsteigerin. */
export const DEMODATEN_START = 'lena';
/** Herkunft und Lizenz an einer Stelle (#1918). */
export const DEMODATEN_REPO = 'https://github.com/motom001/dms-grundlagen';
/** Vorführseite in der Hilfe (dms-grundlagen#25): je Persona, wer das ist, was mitkommt und einige Vorschaubilder. */
export const demodatenHilfe = (sprache: string) => `https://help.ablago.app/${sprache === 'de' ? '' : 'en/'}demodaten/ausprobieren/`;

type DemodatenArt = 'persona' | 'lebenslauf';

/** Ein Eintrag aus demodaten.json (Format 1). */
export interface DemodatenEintrag {
  id: string;
  art: DemodatenArt;
  persona: string;
  titel: string;
  untertitel?: string;
  beschreibung: string;
  zeitraum?: string;
  datei: string;
  groesse: number;
  sha256: string;
  dokumente: number;
  formen: Record<string, number>;
  /** Pakete aus dem Katalog, deren Mappentypen der Eintrag braucht. */
  pakete: string[];
  /** Nur bei Personas: ihre Lebensläufe. */
  lebenslaeufe?: string[];
  herkunft: string;
}

export interface DemodatenVerzeichnis {
  format: number;
  tag: string;
  erstellt: string;
  commit?: string;
  quelle: string;
  lizenz: { name: string; url: string };
  namensnennung: string;
  eintraege: DemodatenEintrag[];
}

/** Was schon geladen ist: je Eintrag Tag, Zahl der Mappen und der Post. */
interface DemodatenGeladen {
  id: string;
  titel: string;
  tag: string;
  zeit: string;
  mappen: number;
  post: number;
}

export interface DemodatenStand {
  /** null: noch nicht abgerufen (`fehler` ist null) oder nicht erreichbar – dann bleibt das Hochladen einer ZIP. */
  verzeichnis: DemodatenVerzeichnis | null;
  fehler: string | null;
  /** „Was Ablago darf“ erlaubt Dienste im Netz und „Alles erledigen“ (#2313): Die Seite ruft das Verzeichnis selbst ab. */
  vonSelbst: boolean;
  geladen: DemodatenGeladen[];
  /** Installierte Pakete (Kennungen) – zum Anzeigen, was mitkommt. */
  installiert: string[];
  /** Beispiel-Mappen aus Paketen (frühere Beispiel-Ablage, #988), die noch da sind; 0 = keine. */
  paketBeispiele: number;
}

/** Vor dem Laden: welche Pakete fehlen und mitkommen (mit Abhängigkeiten), und ob die Grenze sie erlaubt. */
export interface DemodatenPlan {
  eintraege: Array<{ id: string; titel: string; dokumente: number; groesse: number }>;
  /** Pakete, die Ablago mitinstalliert (auch Abhängigkeiten), in Reihenfolge der Installation. */
  pakete: Array<{ id: string; name: string; fuer: string[] }>;
  /** Pakete, die sich nicht installieren lassen – mit Grund (Grenze aus „Was Ablago darf“, nicht im Katalog …). */
  nicht: Array<{ id: string; grund: string }>;
  /** Stand der Rechte des Plans – das Laden bestätigt ihn (wie beim Installieren). */
  rechteStand: string | null;
}

export interface DemodatenLadenErgebnis {
  pakete: string[];
  mappen: number;
  post: number;
  /** Felder oder Mappen, die sich nicht anlegen ließen – die übrigen sind da. */
  hinweise: string[];
}

/** ZIP hochgeladen (ohne Internet): erst der Plan, beim zweiten Mal mit `rechteStand` das Ergebnis. */
export type DemodatenDateiErgebnis = { plan: DemodatenPlan; ergebnis?: undefined } | { ergebnis: DemodatenLadenErgebnis; plan?: undefined };

export interface DemodatenEntfernenErgebnis {
  entfernt: number;
  behalten: Array<{ id: string; titel: string; grund: 'geaendert' | 'verwiesen' }>;
}

/** Was geladen ist, in den Einstellungen – auch die Ablage liest es, für den Hinweis in „Neue Post“ (#2623). */
export const DEMODATEN_GELADEN = 'demodaten';
/** Lösungen je Demo-Post (Post-Id → Mappe-Id) in den Einstellungen – die Erkennung schlägt sie vor (#1918). */
export const DEMODATEN_LOESUNGEN = 'demodaten.loesungen';
