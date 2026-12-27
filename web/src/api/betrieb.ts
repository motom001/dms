/** Schnittstelle (#1234): Betrieb in der Werkbank: Wartung, Sicherung, Systemzustand, Protokoll, Fehlermeldungen, Übersicht, Export, Tresor, Notfallkontakte. */
import type { Anlass, Ausgang, PaketVerweis } from '../../../shared/src/anliegen';
import type { Konfigurationsbefunde } from '../../../shared/src/betriebszustand';
import type { Dienstbenutzer } from '../../../shared/src/dienstbenutzer';
import type { UeberfluessigeVariable } from '../../../shared/src/umgebungsvariablen';
import type { Akzeptiert, Schwere } from '../../../shared/src/meldungen';
import type { NeuigkeitenHinweis, NeuigkeitenStand } from '../../../shared/src/neuigkeiten';
import type { Darf, DarfHinweise, DarfStand } from '../../../shared/src/darf';
import type { NachholArt, NachholErgebnis, NachholPunkt } from '../../../shared/src/nachholen';
import type { EmpfohlenesPaket } from '../../../shared/src/pakete';
import type { GehaeufteFehler } from '../../../shared/src/paketreiter';
import type { Auftrag } from '../../../shared/src/auftrag';
import type { BudgetStand, KostenEinstellung } from '../../../shared/src/extern';
import type { Notfallkontakt, NotfallkontaktEingabe, NotfallkontakteStand, NotfallMailStand } from '../../../shared/src/notfallkontakte';
import { anfrage } from './anfrage';
import { vollexportApi } from './vollexport';
/** Sicherungen im Ordner haben sich geändert (#2270): wer eine Liste zeigt, lädt sie neu. */
export const SICHERUNGEN_GEAENDERT = 'dms:sicherungen-geaendert';
import { beobachte } from '../auftrag-fertig';
import type { ExportUmzug, WartungOeffentlich } from './konto';
import type { EinrichtungStand, MailSuche, SicherungSchlank, SicherungsMeta, Verbindung, WhLauf } from './einrichtung';
import type { WerkzeugArt, Werkzeuge } from '../../../shared/src/werkzeuge';
import type { Zaehler } from '../../../shared/src/werkbankansicht';
import type { ExternUebersicht, ExternZeile } from './pakete';
/** Seit #1278 (Schritt 5) bei ihrer Schnittstelle; hier weiter erreichbar. */
export type { ExternZeile } from './pakete';
export type { WhLauf } from './einrichtung';
export type { KontaktZuordnung } from './konto';

/** Antwort auf eine Änderung an einem Notfallkontakt (#812). */
export interface NotfallkontaktErgebnis {
  kontakt: Notfallkontakt | null;
  mail: NotfallMailStand | 'keine' | 'grenze';
}
export type ExterneDiensteStand = ExternUebersicht & { budget: BudgetStand & { waehrung: string }; pakete: Record<string, string> };
export interface ExternSummeZeile {
  schluessel: string | null;
  anzahl: number;
  fehler: number;
  ms: number;
  tokenEin: number;
  tokenAus: number;
  kosten: number;
}
export interface ExternKosten {
  monat: string;
  monate: string[];
  einstellung: KostenEinstellung;
  gesamt: ExternSummeZeile;
  budget: BudgetStand & { waehrung: string };
  jePaket: ExternSummeZeile[];
  jePerson: ExternSummeZeile[];
  jeFunktion: ExternSummeZeile[];
  teuerste: ExternZeile[];
  rohTage: number;
  monateAufbewahrt: number;
  personen: Record<string, string>;
  pakete: Record<string, string>;
  kiPakete: Array<{ id: string; name: string }>;
}
export interface WartungSitzung {
  id: string;
  benutzerId: string;
  name: string;
  email: string;
  rolle: string;
  geraet: string;
  ip: string;
  zuletztAktiv: string;
  erstellt: string;
  aktuell: boolean;
}
export type ExternStatus = 'offen' | 'laeuft' | 'hochgeladen' | 'geprueft' | 'fehlgeschlagen';
export interface ExternStand {
  status: ExternStatus;
  pruefung?: 'pruefsumme' | 'stichprobe' | 'groesse' | 'keine';
  grund?: string;
  endgueltig?: boolean;
  ziel?: string;
  bytes?: number;
  gesamt?: number;
  seit: string;
  am: string;
}
export interface Sicherungsziel {
  id: string;
  name: string;
  adresse: string | null;
  ziel?: string | null;
  /** #2269: false, solange Pflichtfelder leer sind („Später ausfüllen“). */
  eingerichtet?: boolean;
}
export interface ExternZustand {
  ziele: Sicherungsziel[];
  /** `entfernt` (#1327): lokal schon weggeräumt, die Kopie außer Haus gibt es noch. */
  letzte: { name: string; paket: string; beginn: string; stand: ExternStand; entfernt?: true } | null;
  fehler: { name: string; paket: string; beginn: string; stand: ExternStand } | null;
  zuAlt: boolean;
}
/** Werkbank → Daten sichern → Einstellungen (#1196, #1197). */
export interface DatenStand {
  tage: number;
  historieTage: number;
  imPapierkorb: number;
  persoenlich: boolean;
}
export interface SicherungEintrag {
  name: string;
  meta: SicherungsMeta | null;
  schlank?: SicherungSchlank;
  bytes: number;
  pruefung?: { am: string; ok: boolean };
  probe?: { am: string; ok: boolean; info: string };
  extern?: Record<string, ExternStand>;
}
/** Zeitplan für „Alle Dateien prüfen“ (#1316). */
export interface DateienPruefplan {
  takt: 'aus' | 'monatlich' | 'woechentlich';
  uhrzeit: string;
  wochentag: number;
}
export interface DateienPruefplanStand {
  plan: DateienPruefplan | null;
  ergebnis: { am: string; dateien: number; abweichungen: number; fehlend: number; zeitplan: boolean } | null;
  /** Angefangener Lauf nach Zeitplan (setzt nach einem Neustart fort). */
  lauf: { beginn: string; geprueft: number | null; dateien: number | null } | null;
  /** Uhrzeit der eingeschalteten automatischen Sicherung. */
  sicherung: string | null;
}
export interface SicherungsPlan {
  aktiv: boolean;
  uhrzeit: string;
  haeufigkeit: 'taeglich' | 'woechentlich';
  wochentag: number;
  aufbewahrung: { taeglich: number; woechentlich: number; monatlich: number };
  mindestFreiGB: number;
  aktivSeit: string | null;
  /** #585 */ nurNeueste?: boolean;
}
export interface SicherungsLauf {
  art: string;
  titel: string;
  status: 'laeuft' | 'fertig' | 'fehler';
  schritt: string;
  bytes: number;
  gesamt: number;
  gestartet: string;
  beendet?: string;
  fehler?: string;
  ergebnis?: unknown;
}
/** Notfallblatt (#106); seit #815 mit Notfallcode: ohne (`ohneCode`) oder benutzt (`codeBenutzt`) ist es nicht mehr aktuell. */
export interface Notfallblattstand {
  am: string | null;
  von: string | null;
  fingerabdruck: string | null;
  aktuell: boolean;
  ohneCode?: boolean;
  codeBenutzt?: string | null;
  /** Warum nicht aktuell: fehlt, früherer Schlüssel, noch ohne Notfallcode, Notfallcode benutzt. */
  grund?: 'fehlt' | 'schluessel' | 'ohne-code' | 'benutzt' | null;
  /** Notfallkontakte (#812) seit dem Blatt geändert: „Notfallblatt neu ausdrucken“ (nur unter Verschlüsselung). */
  kontakteGeaendert?: boolean;
}
export interface SicherungsZustand {
  letzte: { name: string; ende: string; art: string } | null;
  fehler: { am: string; art: string; grund: string } | null;
  zuAlt: boolean;
  planAktiv: boolean;
  notfallblatt: Notfallblattstand;
  schluessel: boolean;
  /** Aktueller Schlüssel (#47). */
  fingerabdruck?: string | null;
  ort: { ordner: string; volume: boolean | null; gleichePlatte: boolean | null };
  /** Probe-Wiederherstellung (#109). */
  probe?: ProbeStand;
  /** Kopie außer Haus (#585); null ohne Paket mit dms:sicherung-lesen. */
  extern?: ExternZustand | null;
  /** „Lokal nur die neueste“ (#1194): gesetzt im Plan; wählbar nur mit erfolgreicher Kopie außer Haus; wirksam = gesetzt und wählbar. */
  nurNeueste?: { gesetzt: boolean; moeglich: boolean; wirksam: boolean };
  /** Erste Sicherung samt Probe nach der Einrichtung (#1509); null bei älteren Installationen. */
  erste?: ErsteSicherung | null;
}
export interface ErsteSicherung {
  status: 'offen' | 'laeuft' | 'ok' | 'fehler';
  seit: string;
  am?: string;
  sicherung?: string;
  schritt?: 'sicherung' | 'probe';
  grund?: string;
}
/** Sicherung außer Haus ohne lokale Kopie (#976); grund, wenn Ablago sie nicht selbst zurückholen kann. */
export interface EntfernteSicherung {
  name: string;
  datei: string;
  paket: string;
  paketName: string;
  ziel: string | null;
  groesse: number | null;
  sha256: string | null;
  beginn: string | null;
  holbar: boolean;
  grund?: 'kann-nicht' | 'nicht-erreichbar' | 'nicht-am-ziel' | 'ohne-pruefsumme' | 'abweichend';
}
export interface EntferntStand {
  nur: EntfernteSicherung[];
  /** Aus der Liste genommen (#1320): wer, wann; die Datei liegt weiter am Ziel. */
  ausgeblendet?: Array<EntfernteSicherung & { von: string; am: string }>;
  auchAmZiel: Record<string, string[]>;
  fehler: Array<{ paket: string; paketName: string; grund: string }>;
}
export interface SicherungStand {
  lauf: SicherungsLauf | null;
  liste: SicherungEintrag[];
  plan: SicherungsPlan;
  zustand: SicherungsZustand;
  /** Entfernte Sicherungen (#976); null ohne Ziel außer Haus. */
  entfernt?: EntferntStand | null;
  /** Laufende oder letzte Probe-Wiederherstellung (#109). */
  probe?: WhLauf | null;
  speicher: {
    dateienBytes: number;
    dateien: number;
    datenbankBytes: number;
    sicherungenBytes: number;
    anzahl: number;
    frei: number | null;
    gesamt: number | null;
    hochrechnung: { stueck: number; bytes: number };
    mindestBytes: number;
    knapp: boolean;
  };
}
interface ProbeStand {
  ampel: 'gruen' | 'gelb' | 'rot' | null;
  letzte: { name: string; am: string; ok: boolean; info: string } | null;
  plan: { aktiv: boolean; wochentag: number; uhrzeit: string };
}
export interface WartungWerkbank extends WartungOeffentlich {
  beginn: string | null;
  von: string | null;
  sitzungen: WartungSitzung[];
  /** „Jetzt sofort gesperrt“ (#402) */ sofort?: boolean;
}
export type Stufe = 'trace' | 'debug' | 'info' | 'warn' | 'error' | 'fatal';
export interface Protokolleintrag {
  nr: number;
  zeit: string;
  stufe: Stufe;
  modul: string;
  text: string;
  benutzer?: string;
  anfrage?: string;
  daten?: Record<string, unknown>;
  /** Mit mehreren Prozessen (#1490): aus welchem Prozess der Eintrag stammt. */
  prozess?: number;
}
export interface DebugStand {
  an: boolean;
  bis: string | null;
  grundstufe: string;
  /** #1528: woher – ABLAGO_LOG_LEVEL=debug (Variable) oder der Schalter der Werkbank. */
  quelle?: 'variable' | 'werkbank' | null;
  /** #1528: ABLAGO_LOG_LEVEL=debug lief 24 Stunden und ist seit dann aus. */
  variableBeendet?: string | null;
}
export interface ProtokollAntwort {
  eintraege: Protokolleintrag[];
  /** Für das nächste `seit`: Nummer (ein Prozess) oder `pid:nr,…` (mehrere Prozesse, #1490). */
  letzte: number | string;
  gespeichert: number;
  debug: DebugStand;
  module: string[];
  /** Einträge je Modul (#682). */ jeModul?: Record<string, number>;
}
export interface MessEinstellungen {
  schwelleMs: number;
  tage: number;
}
export interface Langlaeufer {
  id: number;
  zeit: string;
  dauerMs: number;
  zugriff: string;
  /** Methode und Routenmuster ohne Ids (#2316); leer außerhalb einer Anfrage. */
  anfrage: string;
  benutzer: string;
  art: 'anfrage' | 'zugriff';
  /** Womit angefragt wurde (#2316): Sitzung einer Person oder API-Schlüssel; leer = unbekannt oder ohne Anmeldung. */
  zugang: 'person' | 'schluessel' | '';
}
export interface LaufendeAbfrage {
  pid: number;
  seitMs: number;
  zustand: string;
  abfrage: string;
  anwendung: string;
}
/** Verzögerung der Ereignisschleife in ms (#477). */
export interface Schleifenverzoegerung {
  median: number;
  p99: number;
  max: number;
  seitSekunden: number;
}
export type SystemlastAntwort = import('../../../shared/src/systemlast').SystemlastStand & {
  schleife: {
    aktuell: Schleifenverzoegerung | null;
    vorher: Schleifenverzoegerung | null;
    warnungSeit?: string | null;
    grenzeMs?: number;
    minuten?: number;
  } | null;
  /** Arbeiter für PDF und große Exporte (#542). */
  arbeiter?: import('../../../shared/src/systemlast').ArbeiterStand;
  /** Erweiterungen der Suche (#562); null = nicht lesbar. */
  erweiterungen?: ErweiterungStand[] | null;
  /** Arbeiter, Verbindungen, Überlastgrenze mit Herkunft (#544). */
  grenzen?: import('../../../shared/src/systemlast').Grenzwerte;
  /** Engpässe, je mit der Variable (#544). */
  engpaesse?: import('../../../shared/src/systemlast').Engpass[];
  /** Zwischenspeicher der Zahlen, Trefferzahlen und Termine (#918): „aus“ mit ABLAGO_ZWISCHENSPEICHER=aus. */
  zwischenspeicher?: 'an' | 'aus';
};
/** Datenbank-Erweiterung der Suche (#562): ok, fehlt oder in einem Schema, das eine Wiederherstellung löscht. */
export interface ErweiterungStand {
  name: 'pg_trgm' | 'unaccent';
  schema: string | null;
  zustand: 'ok' | 'fehlt' | 'gefaehrdet';
}
export interface DatenbankStand {
  einstellungen: MessEinstellungen | null;
  langlaeufer: Langlaeufer[];
  laufend: LaufendeAbfrage[];
  auslastung?: { aktuell: Schleifenverzoegerung | null; vorher: Schleifenverzoegerung | null } | null;
  /** Verbindungen zur Datenbank und Warten auf eine freie (#544). */
  verbindungen?: {
    max: number;
    quelle: 'vorgabe' | 'umgebung';
    messungen: number;
    median: number | null;
    p95: number | null;
    hoechstens: number | null;
  } | null;
  /** Mehrere Prozesse (#745): je Prozess; fehlt mit einem. */
  prozesse?: import('../../../shared/src/systemlast').ProzessZeile[];
}
export interface WerkbankUebersicht extends DarfHinweise {
  tresor: { zustand: string; eingebunden: boolean | null; betroffen: number } | null;
  mail: boolean;
  adresse: boolean;
  /** Gepflegte Adresse mit http:// und öffentlichem Namen (#2604), sonst null. */
  adresseOhneHttps?: string | null;
  texterkennung: Record<'keiner' | 'wartet' | 'laeuft' | 'fertig' | 'fehler' | 'ausgelassen' | 'paket', number> | null;
  /** #459: Ein Paket übernimmt die Texterkennung. */
  texterkennungPaket?: boolean;
  /** #1550: Abbrüche der Texterkennung wegen der Zeitgrenze in den letzten 24 Stunden – nur, wenn sie sich häufen (sonst 0). */
  texterkennungZeitgrenze?: number;
  /** #1329: Für nicht eingebettete Schriften in PDFs fehlt der Ersatz. */
  schriftenFehlen?: boolean;
  /** #1312: fehlende eingebaute Werkzeuge (leer, wenn alles da ist oder noch nicht geprüft wurde). */
  werkzeugeFehlen?: WerkzeugArt[];
  aufgaben: { offen: number; ohneEmpfaenger: number };
  /** #1920, #2494: offene Bitten um ein Paket. */
  paketBitten?: Array<{ meldung: string; paket: string; paketName: string; typName?: string; von: string | null; am: string }>;
  /** #798: offene Fälle – Aufgaben bei Personen ohne Leserecht. */
  ohneLeserecht?: number;
  /** #877: Dokumentdateien, die beim Lesen fehlten und noch fehlen. */
  dateienFehlen?: number;
  /** #1316: letzter Lauf von „Alle Dateien prüfen“ mit Befund. */
  dateienBefund?: { am: string; dateien: number; abweichungen: number; fehlend: number; zeitplan: boolean } | null;
  /** #719: Alltags-Benutzer für Aufgaben ohne Empfänger; `moeglich` = aktive Benutzer ohne Admin-Rechte. */
  aufgabenEmpfaenger?: { benutzerId: string | null; moeglich: number; /** #2306 */ ungueltig?: boolean } | null;
  /** #2306: Konfigurationsfehler im Bestand, je Art die Stellen. */
  konfiguration?: Konfigurationsbefunde | null;
  unpassend: number;
  /** Mappen und einzeln gelöschte Dokumente zusammen (#2315), wie die Liste. */
  papierkorb: { anzahl: number; aeltester: string | null; tage: number };
  version: { version: string; commit: string | null; gebaut: string | null };
  bestand: {
    version: string;
    groesseBytes: number;
    mappen: number;
    typen: number;
    benutzer: number;
    dokumente: number;
    dokumenteBytes: number;
  } | null;
  fehlermeldungen: number | null;
  /** Automatisierungen (#675): mit fehlgeschlagenen Läufen bzw. angehalten oder fehlerhaft. */
  /** Angehaltene Mappen-Abläufe (#1044). */
  ablaeufe?: { angehalten: Array<{ id: string; vorlage: string; mappeId: string; grund: string }> } | null;
  automatisierungen?: {
    fehlgeschlagen: number;
    angehalten: Array<{ id: string; name: string; grund: string }>;
    /** Erinnerungen am Feld beim Update übernommen (#712), bis gelesen. */ umgezogen?: { am: string; anzahl: number } | null;
    /** Keine Automatisierung schickt die Tägliche Zusammenfassung (#678). */ ohneBenachrichtigungen?: boolean;
    /** Keine eingeschaltete Automatisierung legt „Post für dich“ an (#1001). */ ohnePostFuerDich?: boolean;
    /** Adressen, die gerade Aufrufe von außen annehmen (#679). */ aufrufe?: Array<{ id: string; name: string; adresse: string }>;
  };
  /** Notfallzugänge (#108), bis sie umbenannt oder deaktiviert sind. */
  notfallzugaenge?: Array<{ id: string; name: string; erstellt: string }>;
  /** Notfallcode benutzt (#815), bis jemand den Hinweis als gelesen markiert. */
  notfallcodeBenutzt?: Array<{ id: string; benutzerId: string; name: string; am: string }>;
  /** #1355, #2599: Gateway, das Anfragen weitergibt und nicht als Proxy bestätigt ist, zuletzt in 24 Stunden. */
  proxyUnbestaetigt?: { adresse: string; zuletzt: string } | null;
  /** #1465: ABLAGO_TRUST_PROXY nennt ein Netz, das das Gateway abdeckt, und Anfragen kamen direkt vom Gateway. */
  trustProxyNetz?: { netz: string; adresse: string; zuletzt: string } | null;
  /** #1964: Das Passwort ist abgeschaltet – jeder im Netzwerk kommt ohne Anmeldung hinein. */
  ohnePasswort?: boolean;
  /** #1449: PUID/PGID fehlen, Datenordner auf einem Bind-Mount gehören jetzt der Vorgabe. */
  kennungHinweis?: { ordner: string[]; benutzer: number; gruppe: number } | null;
  /** Ablago am PC, Zugriffsstufe 1 (#2484): Hinweise zu Versand, Adresse und weiteren Personen entfallen. */
  nurHier?: boolean;
  /** Eine zweite Person mit Verwaltungsrecht empfehlen (#821). */
  zweitePerson?: boolean;
  /** Wartungsmodus (#102). */
  wartung?: WartungOeffentlich | null;
  /** Sicherung (#105). */
  sicherung?: SicherungsZustand | null;
  /** Export-Ordner (#797): liegt im Sicherungsordner; Exporte beim Update verschoben. */
  exporte?: { pfad: string; imSicherungsordner: boolean; umzug: ExportUmzug | null } | null;
  /** Speicherplatz (#116). */
  speicherplatz?: SpeicherplatzStand | null;
  /** Auslastung (#409): CPU oder Arbeitsspeicher seit 5 Minuten über 90 %. */
  auslastung?: Array<'cpu' | 'speicher'>;
  /** Engpässe im Server, je mit der Variable (#544). */
  engpaesse?: import('../../../shared/src/systemlast').Engpass[];
  /** Erweiterungen der Suche, die fehlen oder gefährdet liegen (#562). */
  erweiterungen?: ErweiterungStand[];
  /** Frühere Variablen, die aus der Compose-Datei entfernt werden können (#115), je mit Grund (#478). */
  variablen?: UeberfluessigeVariable[];
  /** Datenbank-Anbindung (#119): ABLAGO_DATABASE_URL abweichend, Neustart nötig. */
  anbindung?: {
    umgebung: 'fehlt' | 'gleich' | 'abweichend';
    neustartNoetig: boolean;
    /** #943 */ ohneVolume?: boolean;
    /** #1612: Anmeldung mit MD5 */ md5?: boolean;
  } | null;
  /** ABLAGO_LASTTEST gesetzt, aber nicht gestartet, weil hier echte Daten liegen (#612). */
  lasttestAbbruch?: string | null;
  /** Beispiel-Mappen aus Paketen (#988, Beispiel-Ablage); 0 = keine. */
  demodaten?: number;
  /** Einrichtungsassistent (#119): übersprungene Schritte. */
  einrichtung?: EinrichtungStand | null;
  /** Pakete, deren Pflicht-Einstellungen fehlen (#405) – Aufgabe für den Administrator. */
  paketeEinstellungen?: Array<{ id: string; name: string }>;
  /** KI-Dienste (#796): Hinweis nach dem Update, solange niemand „Verstanden“ gewählt hat. */
  /** Dienste im Netz (#1635): bisherige Liste einer bestehenden Installation – einmal fragen „alle erlauben?“. */
  kiTypen?: { pakete: Array<{ id: string; name: string }>; bisher?: string[] } | null;
  /** Zahlen für die linke Spalte (#375), bis der Bereich selbst geladen ist; null = unbekannt. Welche: `zaehler` in der Liste der Werkbank-Seiten (#1281). */
  zahlen?: Record<Zaehler, number | null>;
  /** Postfächer mit abgelaufener oder fehlender OAuth-Anmeldung (#358). */
  postfachAnmeldung?: Array<{ id: string; name: string; zustand: 'abgelaufen' | 'abgemeldet' }>;
  /** Eingangsordner (#915): Warnungen, Ordner ohne Person, nicht umbenannte Personenordner. */
  eingangsordner?: EingangMeldungen | null;
  /** Bewusst akzeptierte Meldungen (#816) je Schlüssel: Schwere beim Akzeptieren, wer, wann, Begründung. */
  akzeptiert?: Akzeptiert;
  /** Was Ablago darf (#1562): Karte oben in der Übersicht. */
  darf?: DarfStand;
  /** Neu seit der vorigen Version (#2384), bis jemand den Hinweis ausblendet. */
  neuigkeiten?: NeuigkeitenHinweis | null;
  /** Region Deutschland (#2333): anbieten oder sagen, dass Ablago es installiert hat. */
  regionspaket?: 'anbieten' | 'installieren' | 'installiert' | null;
  /** Die Installation kommt von einer älteren Version (#1511): nur dann Umstiegs-Hinweise. */
  umstieg?: boolean;
  /** Empfohlene Pakete, die noch fehlen (#1511), in fester Reihenfolge. */
  empfohlenFehlt?: EmpfohlenesPaket[];
  /** Angehaltene Pakete (#1563) mit Grund in Worten. */
  angehalten?: Array<{ id: string; name: string; grund: string }>;
  /** Beschädigte Pakete (#1551): eigene Teile fehlen. */
  beschaedigt?: Array<{ id: string; name: string }>;
  /** Pakete, bei denen sich Fehler häufen (#1314): Art der meisten Fehlschläge und Zahlen der letzten 24 Stunden. */
  fehlerGehaeuft?: Array<{ id: string; name: string } & GehaeufteFehler>;
  /** Post automatisch zuordnen (#1639): Mappentypen mit „Hier nie“, bisher eingeschaltete und ob einmal „alle angleichen?“ steht. */
  zuordnen?: ZuordnenAusnahmen | null;
}
export interface ZuordnenAusnahmen {
  nie: string[];
  bisherAn: string[];
  hinweis: boolean;
}
/* Feste Ordner (#115) und Speicherplatz (#116) */
export type OrdnerArt = 'dateien' | 'geheim' | 'sicherung';
export interface OrdnerStand {
  art: OrdnerArt;
  pfad: string;
  text: string;
  gesamt: number | null;
  frei: number | null;
  belegt: number | null;
  volume: boolean | null;
  geraet: string | null;
  zustand?: 'ok' | 'warnung' | 'grenze' | null;
  warnBytes?: number | null;
  grenzBytes?: number | null;
}
export interface Schwelle {
  wert: number;
  einheit: 'prozent' | 'gb';
}
export interface SpeicherplatzEinstellung {
  warnung: Schwelle;
  grenze: Schwelle;
}
export interface SpeicherplatzStand {
  zustand: 'ok' | 'warnung' | 'grenze';
  gemessen: string;
  ordner: OrdnerStand[];
  einstellung: SpeicherplatzEinstellung;
  seit: string | null;
  wartungBeenden: boolean;
  /** Vorschaubilder (#332), nur beim Abruf der Seite. */ vorschau?: { anzahl: number; bytes: number } | null;
}
export interface Fehlermeldung {
  id: string;
  anlass: Anlass;
  /** Verweis auf ein Paket (#2494); bei einer Bitte immer da. */
  paket: PaketVerweis | null;
  benutzerId: string | null;
  erstellt: string;
  text: string;
  angaben: Record<string, unknown>;
  bilder: Array<{ nr: number; name: string; mime: string; groesse: number }>;
  erledigt: string | null;
  erledigtVon: string | null;
  ausgang: Ausgang | null;
  antwort: string | null;
}
export interface Systemuebersicht {
  dms: { version: string; commit: string | null; gebaut: string | null; variante?: 'dms' | 'komplett'; installiertUeber?: string };
  laufzeit: {
    node: string;
    system: string;
    architektur: string;
    container: boolean;
    alpine: string | null;
    zeitzone: string;
    laeuftSeit: string;
    /** Benutzer und Gruppe von Ablago (#1354) – ältere Server ohne. */
    benutzer?: number | null;
    gruppe?: number | null;
    /** Herkunft und Änderungen des Start-Skripts (#1466) – ältere Server ohne. */
    dienstbenutzer?: Dienstbenutzer;
  };
  datenbank:
    | { version: string; groesseBytes: number; mappen: number; typen: number; benutzer: number; dokumente: number; dokumenteBytes: number }
    | { fehler: string };
  bibliotheken: Record<string, string | null>;
  einstellungen: Record<string, string>;
  /** Feste Ordner mit belegtem und freiem Platz (#115). */
  ordner?: OrdnerStand[] | null;
  /** Eingebaute Werkzeuge (#1189); null, wenn die Prüfung nicht ging. */
  werkzeuge?: Werkzeuge | null;
  /** Dokumentwerkzeuge getrennt und begrenzt (#1354, #1449); null, wenn nicht feststellbar – ältere Server ohne. */
  abschirmung?: WerkzeugAbschirmung | null;
}
/** Unter welchem Benutzer und mit welchen Grenzen die Dokumentwerkzeuge laufen (#1354); null = ohne Grenze. */
export interface WerkzeugAbschirmung {
  getrennt: boolean;
  benutzer: number | null;
  gruppe: number | null;
  speicherMb: number | null;
  cpuS: number | null;
  dateiMb: number | null;
  /** Ohne Netzzugang (#1448)? null = nicht feststellbar. Fehlt bei älteren Servern. */
  ohneNetz?: boolean | null;
}
export interface Vergleich {
  komponente: string;
  installiert: string | null;
  aktuell: string | null;
  status: 'aktuell' | 'neuer' | 'veraltet' | 'unbekannt';
  hinweis?: string;
  quelle: string;
  /** #216 */ gruppe?: 'selbst' | 'dms';
  bezeichnung?: string;
}
export interface MailAnsicht {
  aktiv: boolean;
  host: string;
  port: number;
  verbindung: Verbindung;
  benutzer: string;
  absender: string;
  selbstsigniert: boolean;
  /** #813: Passwort oder Anmeldung über OAuth (Microsoft 365, Google). */
  anmeldung: 'passwort' | 'oauth';
  anbieter?: 'microsoft' | 'google';
  /** Das Passwort selbst kommt nie zurück. */
  passwortGesetzt: boolean;
  /** false = mit einem verlorenen Schlüssel verschlüsselt (#39). */
  passwortLesbar: boolean;
  /** Noch im Klartext aus einer älteren Version, bis es einen Schlüssel gibt. */
  passwortUnverschluesselt: boolean;
}
export type MailEingabe = Omit<MailAnsicht, 'passwortGesetzt' | 'passwortLesbar' | 'passwortUnverschluesselt'> & {
  passwort?: string;
  passwortLoeschen?: boolean;
};
export interface BetriebAnsicht {
  mail: MailAnsicht;
  adresse: string;
  vorschlag: string | null;
  verbindungen: Record<Verbindung, string>;
  passwoerterMoeglich: boolean;
  /** #813: Zustand der OAuth-Anmeldung des Versands (ohne Token); Name der Ablage für den Absender. */
  oauth?: OAuthStatus | null;
  oauthMoeglich?: boolean;
  ablage?: string | null;
  /** #1560: Hilfe online (help.ablago.app) statt eingebaut öffnen. */
  hilfeOnline: boolean;
}
export interface TresorStatus {
  zustand: 'vorhanden' | 'fehlt' | 'verloren' | 'falsch';
  fingerabdruck: string | null;
  erwartet: string | null;
  erstellt: string | null;
  datei: string;
  eingebunden: boolean | null;
  betroffen: Array<{ bereich: string; was: string; wo?: string }>;
  /** Was verschlüsselt gespeichert ist, mit Anzahl je Art (#410). */
  arten?: Array<{ art: string; name: string; anzahl: number; unlesbar: number }>;
  /** Notfallblatt zum aktuellen Schlüssel (#106). */
  notfallblatt?: Notfallblattstand | null;
}
export interface Probe {
  ok: boolean;
  meldung: string;
  /** Antwort des Servers (#813). */ technisch?: string;
}
export type EingangWarnung = 'alt' | 'groesse' | 'fehler' | 'anzahl';
/** Eingangsordner in der Werkbank-Übersicht (#915). */
export interface EingangMeldungen {
  warnungen: EingangWarnung[];
  dateien: number;
  bytes: number;
  aeltester: string | null;
  fehler: number;
  grenzen: { tage: number; gb: number; dateien: number };
  ohnePerson: string[];
  umbenennen: Array<{ alt: string; neu: string }>;
}
export interface OAuthStatus {
  angemeldet: boolean;
  zustand: 'ok' | 'abgelaufen' | 'abgemeldet';
  ablauf: string | null;
  angemeldetAm: string | null;
  von: string | null;
  fehler: string | null;
}

export const betriebApi = {
  wartung: () => anfrage<WartungOeffentlich>('GET', '/api/wartung'),
  /** zieleNeu (#976): die Listen der Ziele außer Haus gleich neu abfragen. */
  sicherung: (zieleNeu = false) => anfrage<SicherungStand>('GET', `/api/werkbank/sicherung${zieleNeu ? '?ziele=neu' : ''}`),
  sicherungHolen: (name: string, paket: string) =>
    anfrage<SicherungsLauf>('POST', `/api/werkbank/sicherung/${encodeURIComponent(name)}/holen`, { paket }),
  sicherungLauf: () => anfrage<SicherungsLauf | null>('GET', '/api/werkbank/sicherung/lauf'),
  /** Jetzt sichern; dieser Tab meldet das Ende ruhig, auch nach dem Verlassen der Seite (#2181). */
  sicherungJetzt: (wozu?: string) =>
    anfrage<SicherungsLauf>('POST', '/api/werkbank/sicherung/jetzt', wozu ? { wozu } : {}).then((l) => {
      if (l?.status === 'laeuft')
        beobachte({ quelle: 'sicherung', id: l.gestartet, titel: l.titel, pfad: location.pathname + location.search });
      return l;
    }),
  sicherungWozu: (name: string, wozu: string) =>
    anfrage<{ wozu: string | null }>('PUT', `/api/werkbank/sicherung/${encodeURIComponent(name)}/wozu`, { wozu }),
  sicherungAusblenden: (namen: string[]) => anfrage<{ namen: string[] }>('POST', '/api/werkbank/sicherung/ausblenden', { namen }),
  sicherungEinblenden: (name: string) => anfrage<null>('POST', `/api/werkbank/sicherung/${encodeURIComponent(name)}/einblenden`),
  sicherungPlan: (p: Partial<SicherungsPlan>) => anfrage<SicherungsPlan>('PUT', '/api/werkbank/sicherung/plan', p),
  sicherungPruefen: (name: string) => anfrage<SicherungsLauf>('POST', `/api/werkbank/sicherung/${encodeURIComponent(name)}/pruefen`),
  probeStarten: (name?: string) => anfrage<WhLauf>('POST', '/api/werkbank/sicherung/probe', name ? { name } : {}),
  probeLauf: () => anfrage<WhLauf | null>('GET', '/api/werkbank/sicherung/probe'),
  probePlan: (p: { aktiv?: boolean; wochentag?: number; uhrzeit?: string }) =>
    anfrage<unknown>('PUT', '/api/werkbank/sicherung/probe-plan', p),
  // #2270: Die Liste unter „Wiederherstellen“ lädt danach neu – sonst bot sie die gelöschte Sicherung weiter an.
  sicherungLoeschen: async (name: string) => {
    await anfrage<null>('DELETE', `/api/werkbank/sicherung/${encodeURIComponent(name)}`);
    dispatchEvent(new Event(SICHERUNGEN_GEAENDERT));
    return null;
  },
  /** Herunterladen (#975): die verschlüsselte Datei (heikle Handlung, frische Anmeldung); sie genügt zum Einspielen (#1611). */
  sicherungDateiUrl: (name: string) => `/api/werkbank/sicherung/${encodeURIComponent(name)}/datei`,
  werkbankWartung: () => anfrage<WartungWerkbank>('GET', '/api/werkbank/wartung'),
  /** beginn (ISO) statt vorlauf (#402); sofort = „Jetzt sofort sperren“ (wie vorlauf 0). */
  wartungEin: (d: { text: string; ende: string | null; vorlauf?: number; beginn?: string; sofort?: boolean }) =>
    anfrage<unknown>('POST', '/api/werkbank/wartung/ein', d),
  wartungJetzt: () => anfrage<unknown>('POST', '/api/werkbank/wartung/jetzt'),
  wartungAus: () => anfrage<unknown>('POST', '/api/werkbank/wartung/aus'),
  openapi: () => anfrage<Record<string, unknown>>('GET', '/api/openapi.json'),
  volltextNachholen: () => anfrage<{ eingereiht: number }>('POST', '/api/werkbank/wartung/volltext'),
  /** „Volltext neu erzeugen“ (#458): Anzahl für die Rückfrage, dann Auftrag. */
  volltextNeuAnzahl: (umfang: 'ohne' | 'alle') =>
    anfrage<{ umfang: 'ohne' | 'alle'; anzahl: number; paket: { id: string; name: string; version: string } | null }>(
      'GET',
      `/api/werkbank/wartung/volltext-neu?umfang=${umfang}`,
    ),
  volltextNeu: (umfang: 'ohne' | 'alle') => anfrage<Auftrag>('POST', '/api/werkbank/wartung/volltext-neu', { umfang }),
  /** „Archivfassungen neu erstellen“ (#1165): Anzahl, Paketversionen im Bestand und Paket für die Rückfrage, dann Auftrag. */
  archivNeuAnzahl: (a: { vor?: string; version?: string }) =>
    anfrage<{ anzahl: number; versionen: string[]; paket: { name: string; version: string } | null }>(
      'GET',
      `/api/werkbank/wartung/archiv-neu?${new URLSearchParams(a as Record<string, string>).toString()}`,
    ),
  archivNeu: (a: { vor?: string; version?: string }) => anfrage<Auftrag>('POST', '/api/werkbank/wartung/archiv-neu', a),
  auftragAbbrechen: (id: string) => anfrage<Auftrag>('POST', '/api/werkbank/auftrag/abbrechen', { id }),
  vorschauNachholen: () => anfrage<{ eingereiht: number }>('POST', '/api/werkbank/wartung/vorschau'),
  auftrag: () => anfrage<Auftrag | null>('GET', '/api/werkbank/auftrag'),
  nummernVorschau: (typId: string, feldKey: string) =>
    anfrage<{ anzahl: number; von: string | null; bis: string | null }>(
      'GET',
      `/api/werkbank/wartung/nummern?typ=${encodeURIComponent(typId)}&feld=${encodeURIComponent(feldKey)}`,
    ),
  absenderVorschau: () =>
    anfrage<{ posten: Array<{ id: string; titel: string; absender: string; kanal: string; erstellt: string }> }>(
      'GET',
      '/api/werkbank/wartung/absender',
    ),
  absenderBereinigen: (ids: string[]) => anfrage<{ bereinigt: number }>('POST', '/api/werkbank/wartung/absender', { ids }),
  /** Angaben, die nicht zum Format passen (#535). */
  formateUnpassend: () =>
    anfrage<{
      typen: Array<{
        typId: string;
        typ: string;
        felder: Array<{
          key: string;
          label: string;
          anzahl: number;
          mappen: Array<{ id: string; titel: string; wert: string; grund: string }>;
        }>;
      }>;
    }>('GET', '/api/werkbank/wartung/formate'),
  nummernNachtragen: (typId: string, feldKey: string) => anfrage<Auftrag>('POST', '/api/werkbank/wartung/nummern', { typId, feldKey }),
  protokoll: (f: Record<string, string | number | undefined>) =>
    anfrage<ProtokollAntwort>(
      'GET',
      `/api/werkbank/protokoll?${new URLSearchParams(
        Object.entries(f)
          .filter(([, v]) => v !== undefined && v !== '')
          .map(([k, v]) => [k, String(v)]),
      )}`,
    ),
  debug: (an: boolean) => anfrage<DebugStand>('PUT', '/api/werkbank/debug', { an }),
  datenbank: () => anfrage<DatenbankStand>('GET', '/api/werkbank/datenbank'),
  /** Externe Dienste (#565): Kennzahlen der letzten Stunden, Budget; Kosten je Monat; je Paket. */
  extern: (stunden: number) => anfrage<ExterneDiensteStand>('GET', `/api/werkbank/system/extern?stunden=${stunden}`),
  externKosten: (monat?: string) =>
    anfrage<ExternKosten>('GET', `/api/werkbank/system/extern/kosten${monat ? `?monat=${encodeURIComponent(monat)}` : ''}`),
  setzeExternKosten: (e: KostenEinstellung) => anfrage<ExternKosten>('PUT', '/api/werkbank/system/extern/kosten', e),
  system: (werkzeugeNeu = false) => anfrage<Systemuebersicht>('GET', `/api/werkbank/system${werkzeugeNeu ? '?neu' : ''}`),
  /** Was ist neu seit der vorigen Version, Verlauf der Updates (#2384). */
  neuigkeiten: () => anfrage<NeuigkeitenStand>('GET', '/api/werkbank/system/neuigkeiten'),
  speicherplatz: () => anfrage<SpeicherplatzStand>('GET', '/api/werkbank/speicherplatz'),
  /** Auslastung (#409): CPU, Arbeitsspeicher, Netzwerk, Wartezeit der Ereignisschleife (#477). */
  systemlast: () => anfrage<SystemlastAntwort>('GET', '/api/werkbank/systemlast'),
  // Notfallkontakte (#812): Werkbank → Verschlüsselung, Einrichtungsassistent.
  notfallkontakte: () => anfrage<NotfallkontakteStand>('GET', '/api/werkbank/notfallkontakte'),
  notfallkontaktAnlegen: (e: NotfallkontaktEingabe) => anfrage<NotfallkontaktErgebnis>('POST', '/api/werkbank/notfallkontakte', e),
  notfallkontaktAendern: (id: string, e: NotfallkontaktEingabe) =>
    anfrage<NotfallkontaktErgebnis>('PUT', `/api/werkbank/notfallkontakte/${encodeURIComponent(id)}`, e),
  notfallkontaktLoeschen: (id: string) =>
    anfrage<NotfallkontaktErgebnis>('DELETE', `/api/werkbank/notfallkontakte/${encodeURIComponent(id)}`),
  notfallkontaktErneut: (id: string) =>
    anfrage<NotfallkontaktErgebnis>('POST', `/api/werkbank/notfallkontakte/${encodeURIComponent(id)}/erneut`),
  speicherplatzSetzen: (e: SpeicherplatzEinstellung) => anfrage<SpeicherplatzStand>('PUT', '/api/werkbank/speicherplatz', e),
  versionsabgleich: (browser: Record<string, string>) => anfrage<Vergleich[]>('POST', '/api/werkbank/system/abgleich', { browser }),
  datenbankEinstellen: (e: MessEinstellungen) => anfrage<MessEinstellungen>('PUT', '/api/werkbank/datenbank', e),
  /* E-Mail-Versand und Adresse des DMS (#37) */
  tresor: () => anfrage<TresorStatus>('GET', '/api/werkbank/tresor'),
  uebersicht: () => anfrage<WerkbankUebersicht>('GET', '/api/werkbank/uebersicht'),
  meldungAkzeptieren: (schluessel: string, art: Schwere, grund?: string) =>
    anfrage<Akzeptiert>('POST', '/api/werkbank/uebersicht/akzeptieren', { schluessel, art, grund }),
  akzeptanzAufheben: (schluessel: string[], anlass: 'eingeblendet' | 'erledigt' | 'schwerer') =>
    anfrage<Akzeptiert>('POST', '/api/werkbank/uebersicht/aufheben', { schluessel, anlass }),
  /** „Nein, danke“ bzw. „Gelesen“ an einem Hinweis, der danach nicht wiederkommt (#821, #815). */
  /** Was Ablago darf (#1562): ändern; Senken mit betroffenen Paketen erst mit `bestaetigt` (sonst 409 mit `betroffen`). */
  darfSetzen: (e: Partial<Darf> & { bestaetigt?: boolean; hoechstens?: Partial<Darf> }) =>
    anfrage<DarfStand>('PUT', '/api/werkbank/darf', e),
  /** Was Ablago darf (#1562) lesen – im Mappentyp-Editor für „Wie in ‚Was Ablago darf‘“ (#1639). */
  darf: () => anfrage<DarfStand>('GET', '/api/werkbank/darf'),
  /** Nachholen (#2487): was Ablago gleich erledigen könnte, und je Punkt der Anstoß. */
  nachholbar: () => anfrage<NachholPunkt[]>('GET', '/api/werkbank/darf/nachholen'),
  holeNach: (art: NachholArt) => anfrage<NachholErgebnis>('POST', `/api/werkbank/darf/nachholen/${art}`),
  /** Post automatisch zuordnen (#1639): alle Mappentypen wie in „Was Ablago darf“. */
  zuordnenAngleichen: () => anfrage<ZuordnenAusnahmen>('POST', '/api/werkbank/zuordnen-angleichen'),
  regionspaketInstallieren: () => anfrage<unknown>('POST', '/api/werkbank/pakete/regionspaket'),
  meldungErledigt: (schluessel: string) => anfrage<null>('POST', '/api/werkbank/uebersicht/erledigt', { schluessel }),
  fehlermeldungen: (erledigt = false) => anfrage<Fehlermeldung[]>('GET', `/api/werkbank/fehlermeldungen${erledigt ? '?erledigt' : ''}`),
  fehlermeldung: (id: string) => anfrage<Fehlermeldung>('GET', `/api/werkbank/fehlermeldungen/${id}`),
  fehlermeldungErledigt: (id: string, erledigt: boolean) =>
    anfrage<Fehlermeldung>('POST', `/api/werkbank/fehlermeldungen/${id}/erledigt`, { erledigt }),
  /** Bitte um ein Paket: „Jetzt nicht“, auf Wunsch mit einem Satz. */
  fehlermeldungJetztNicht: (id: string, antwort: string) =>
    anfrage<Fehlermeldung>('POST', `/api/werkbank/fehlermeldungen/${id}/jetzt-nicht`, { antwort }),
  fehlermeldungLoeschen: (id: string) => anfrage<void>('DELETE', `/api/werkbank/fehlermeldungen/${id}`),
  tresorErzeugen: () => anfrage<TresorStatus>('POST', '/api/werkbank/tresor/erzeugen'),
  /** Schlüssel wechseln (#47). */
  tresorWechseln: () =>
    anfrage<TresorStatus & { alt: string; neu: string; umgeschluesselt: number; unlesbar: number; alteSicherungen: number }>(
      'POST',
      '/api/werkbank/tresor/wechseln',
      { bestaetigt: true },
    ),
  betrieb: () => anfrage<BetriebAnsicht>('GET', '/api/werkbank/betrieb'),
  mailSpeichern: (m: MailEingabe) => anfrage<BetriebAnsicht>('PUT', '/api/werkbank/betrieb/mail', m),
  adresseSpeichern: (adresse: string) => anfrage<BetriebAnsicht>('PUT', '/api/werkbank/betrieb/adresse', { adresse }),
  hilfeOnlineSpeichern: (online: boolean) => anfrage<BetriebAnsicht>('PUT', '/api/werkbank/betrieb/hilfe', { online }),
  /** Am Mailserver anmelden, ohne zu senden; im Einrichtungsassistenten ohne Konto (#2532). */
  mailPruefen: (m: MailEingabe, assistent = false) =>
    anfrage<Probe>('POST', assistent ? '/api/einrichtung/mail/pruefen' : '/api/werkbank/betrieb/mail/pruefen', m),
  testmail: (m: MailEingabe, an: string) => anfrage<Probe>('POST', '/api/werkbank/betrieb/mail/testmail', { mail: m, an }),
  /* E-Mail-Versand leicht einrichten (#813) */
  mailFinden: (email: string, thunderbird = false) =>
    anfrage<MailSuche>('POST', '/api/werkbank/betrieb/mail/finden', { email, nachfragen: true, thunderbird }),
  mailOAuthStart: () => anfrage<{ url: string }>('POST', '/api/werkbank/betrieb/mail/oauth/start'),
  mailOAuthGeraet: () =>
    anfrage<{ code: string; adresse: string; bis: string; intervall: number }>('POST', '/api/werkbank/betrieb/mail/oauth/geraet'),
  mailOAuthGeraetPruefen: () => anfrage<{ fertig: boolean; text: string }>('POST', '/api/werkbank/betrieb/mail/oauth/geraet/pruefen'),
  mailOAuthAbmelden: () => anfrage<BetriebAnsicht>('POST', '/api/werkbank/betrieb/mail/oauth/abmelden'),
  /* Vollexport (#254) */
  daten: () => anfrage<DatenStand>('GET', '/api/werkbank/daten'),
  ...vollexportApi,
  persoenlicherExport: (erlaubt: boolean) => anfrage<{ erlaubt: boolean }>('PUT', '/api/werkbank/export/persoenlich', { erlaubt }),
  dateienPruefen: () => anfrage<Auftrag>('POST', '/api/werkbank/wartung/dateien'),
  dateienPruefplan: () => anfrage<DateienPruefplanStand>('GET', '/api/werkbank/wartung/dateien/plan'),
  dateienPruefplanSpeichern: (p: DateienPruefplan) => anfrage<DateienPruefplanStand>('PUT', '/api/werkbank/wartung/dateien/plan', p),
};
