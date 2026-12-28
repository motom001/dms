/**
 * Angaben an Feldern und Mappentypen, die ein Fachbereich auswertet (#1278, Schritt 5) – hier nur ihre Form. Sie
 * standen vorher bei der Auswertung (fristen.ts, folgtaus.ts, vorbelegen.ts, tabelle.ts, erkennung/arten.ts,
 * feldformate.ts, archiv.ts, berechnet.ts); das Feld und der Mappentyp bestehen aus ihnen, die Auswertung braucht
 * Feld und Mappentyp. Damit kein Kreis entsteht, liegt die Form beim Fachmodell, und jede dieser Dateien reicht ihre
 * Typen weiter, wo sie von dort eingebunden werden.
 */
import { t } from '../texte';

/* ---------- Quellen von Registern und Tabellen (mappentyp.ts, tabelle.ts) ---------- */

/** Quelle eines Verknüpfungsregisters: Mappen vom Typ `typId`, die über `feldKey` hierher verweisen. */
export interface Quelle {
  typId: string;
  feldKey: string;
  /** Trefferliste des Quelltyps, mit der das Register die Mappen als Tabelle zeigt (#75); leer = einfache Liste. */
  trefferliste?: string;
}

/** Quelle einer Tabelle: wie die eines Verknüpfungsregisters, dazu die Beschriftung von „+ Neu“. */
export interface Tabellenquelle extends Quelle {
  /** Beschriftung von „+ Neu“, z. B. „+ Position“ (Ausgangssprache); fehlt = „+ <Name des anderen Typs>“. */
  neu?: string;
}

/* ---------- Erinnerung an ein Datum (fristen.ts) ---------- */

export const VORLAUF_EINHEITEN = { tage: 'Tage', wochen: 'Wochen', monate: 'Monate' } as const;
export type VorlaufEinheit = keyof typeof VORLAUF_EINHEITEN;

export interface FristEinstellung {
  /** Wie lange vor dem Datum die Erinnerung im Eingang erscheint. */
  vorlauf: number;
  einheit: VorlaufEinheit;
  /** Benutzerfeld (Referenz auf Benutzer) für den Empfänger; null = Ersteller der Mappe. */
  empfaengerFeld: string | null;
  /** Text der Aufgabe mit Platzhaltern {feld}, {datum}, {titel}. */
  text: string;
  /** Wiederkehrend alle n Monate (#130); null = einmalig. */
  wiederholung: number | null;
}

/* ---------- Verweisfelder: „folgt aus“ und „beim Auswählen übernehmen“ (folgtaus.ts, vorbelegen.ts) ---------- */

/** Am Verweisfeld: `feld` ist ein anderes Verweisfeld dieser Mappe, `zielFeld` ein Verweisfeld der Mappe, auf die es zeigt. */
export interface FolgtAus {
  feld: string;
  zielFeld: string;
}

/**
 * Vorschläge in die verknüpfte Mappe (#1717, uebernahme.ts) an einem Verweisfeld: Felder dieser Mappe, die auf Felder
 * des Ziels wirken (`felder`: hier → dort, etwa Kennzeichen der Zulassungsbescheinigung → Kennzeichen des Fahrzeugs),
 * Prüffelder, die nur warnen (`pruefen`, etwa die FIN), und das Datumsfeld dieser Mappe (`datum`): Dann schlägt nur das
 * jüngste Papier etwas vor. Nie stilles Überschreiben – jede Änderung am Ziel wählt die Person.
 */
export interface Uebernahme {
  felder: Record<string, string>;
  pruefen?: Record<string, string>;
  datum?: string;
}

/** Ein Paar: `von` ist ein Feld der Mappe, auf die das Verweisfeld zeigt, `nach` ein Feld dieser Mappe. */
export interface Vorbelegung {
  von: string;
  nach: string;
}

/**
 * Abgleich „steht im Dokument“ (#1717, dokumentabgleich.ts) an einem Auswahlfeld: Kommen Werte der Mappe, auf die das
 * Verweisfeld `verweis` zeigt, im Text des Dokuments vor? Gesucht werden die Felder `felder` des Ziels (etwa
 * Typgenehmigung, HSN/TSN des Fahrzeugs bei einer ABE). `werte`: die Optionen dieses Felds für gefunden, nicht gefunden
 * und nicht geprüft; fehlt = die ersten drei Optionen. Nur „gefunden“ ist eine sichere Aussage.
 */
export interface Dokumentabgleich {
  verweis: string;
  felder: string[];
  werte?: [string, string, string];
}

/* ---------- Aus Dokument füllen – am Feld und am Mappentyp (erkennung/arten.ts) ---------- */

export const ERKENNUNGSARTEN = {
  name: t('gemeinsam.erkennung.name-oder-firma'),
  vorname: 'Vorname',
  nachname: 'Nachname',
  funktion: 'Funktion',
  nummer: t('gemeinsam.erkennung.nummer-kunden-vertrags'),
  iban: 'IBAN',
  ustid: t('gemeinsam.erkennung.umsatzsteuer-id'),
  // Pflichtangaben (#1905): USt-IdNr., Steuernummer und Steuerhinweise einer Rechnung in einem Wert (erkennung/steuerangaben.ts).
  steuerangabe: t('gemeinsam.erkennung.steuerangabe'),
  // Leistungsdatum, -zeitraum oder -monat einer Rechnung als Text (erkennung/leistungszeit.ts, #1905).
  leistungszeit: t('gemeinsam.erkennung.leistungszeit'),
  email: t('gemeinsam.erkennung.e-mail-adresse'),
  internet: t('gemeinsam.erkennung.internetseite-oder-domain'),
  telefon: 'Telefon',
  mobil: 'Mobil',
  fax: 'Fax',
  strasse: 'Straße',
  hausnummer: 'Hausnummer',
  plz: 'PLZ',
  ort: 'Ort',
  datum: 'Datum',
  betrag: 'Betrag',
  zeitraum: 'Zeitraum',
  prozent: 'Prozent',
  verweis: t('gemeinsam.erkennung.passende-mappe-verweis'),
  auswahl: t('gemeinsam.erkennung.auswahlwert-der-im-text'),
  // Erkennungswörter einer Auswahlliste (#1689): schwaches Merkmal für den verweisenden Typ, nie selbst gefüllt.
  woerter: t('gemeinsam.erkennung.erkennungswoerter'),
  // Code auf dem Dokument (#1723): QR-Code oder Barcode, den ein Paket mit dms:codes gelesen hat – nie aus dem Text.
  code: t('gemeinsam.erkennung.code-auf-dem-dokument'),
} as const;
export type Erkennungsart = keyof typeof ERKENNUNGSARTEN;

/** Feld-Eigenschaft „Aus Dokument füllen“ (bis #938 „Für die Erkennung nutzen“): vorhanden = an. */
export interface FeldErkennung {
  /** Was im Feld steht; fehlt = aus Feldart, Kennung und Bezeichnung. */
  art?: Erkennungsart;
  /** Erkennungshinweis, z. B. „Kundennummer steht oben rechts, Muster 100-####“ (# = Ziffer). */
  hinweis?: string;
  /**
   * Nur am Datumsfeld für das Ende eines Zeitraums (#1646): Kennung des Datumsfelds für den Beginn („Ende des
   * Zeitraums ab …“). Steht im Dokument ein Zeitraum („vom 01.07.2012 – 31.07.2012“), bekommt der Beginn das erste
   * Datum und dieses Feld das zweite. Fehlt = aus Kennung und Bezeichnung (Beginn/Ende, Von/Bis …).
   */
  endeVon?: string;
  /**
   * Nur mit `art: 'code'` (#1723, shared/src/codes.ts): regulärer Ausdruck auf den ganzen Inhalt und die Art des Codes
   * (z. B. `qr`). Fehlt beides, passt jeder gelesene Code.
   */
  muster?: string;
  codeart?: string;
  /** Erkennungswörter aus dem Paket (#1714): Wörter vor dem Wert und – bei Auswahl – weitere Wörter je Option. */
  woerter?: Erkennungswoerter;
  /**
   * Nur bei Auswahl (#1901): Die Option zählt nur, wenn eins ihrer Erkennungswörter (`woerter.jeOption`, nicht der Name
   * der Option) als Überschrift auf der ersten Seite steht – am Zeilenanfang oder nach „Betreff:“, wie der Mappentyp bei
   * „Wohin gehört das?“. Für Angaben wie die Mahnstufe („1. Mahnung“), deren Wörter im Fließtext anderes meinen
   * („sonst erhalten Sie eine Mahnung“).
   */
  ueberschrift?: true;
  /**
   * Wo die Angabe auf dem Papier steht (#1716, shared/src/erkennung/fundort.ts): `kopf` Seite 1 oben, `ende` letzte
   * Seite unten, `erste` Seite 1, `ueberall` ohne Vorzug. Eine Rangfolge zwischen sonst gleich guten Treffern, kein
   * Filter. Fehlt = je Art: Datum und Nummer `kopf`, Betrag `ende`, Auswahl `erste`.
   */
  fundort?: 'kopf' | 'ende' | 'erste' | 'ueberall';
  /**
   * Nur bei Verweisen (#1903): Bleibt das Feld sonst leer, schlägt Ablago die Mappe des Zieltyps vor, an der das Ja/Nein-Feld
   * `feld` gesetzt ist (etwa „Standard für Überweisungen“ am Konto) – unsicher. Gilt eine solche Mappe für den Empfänger des
   * Briefs (Person des Haushalts im Anschriftfeld), deren; sonst die des Haushalts (`standardWahl`, erkennung/standard.ts).
   * Je Personenkreis gibt es einen Standard (server/src/mappen/standard.ts). `wenn`: nur, wenn ein Feld dieses Typs diesen
   * Wert hat oder bekommt (etwa „Bezahlt per“ = Überweisung).
   */
  standard?: { feld: string; wenn?: { feld: string; wert: string } };
  /**
   * Amtliche Feldkennung (#1717, erkennung/kennung.ts), etwa „B“, „2.1“ oder „P.2/P.4“ auf der Zulassungsbescheinigung:
   * Der Wert steht rechts neben oder unter ihr. Mehrere = Alternativen (ältere und neuere Nummerierung beim CoC). Gilt
   * nur, wenn der Mappentyp feststeht – kurze Kennungen wie „K“ sind nur im Zusammenhang eindeutig.
   */
  kennung?: string[];
  /** Nur mit `kennung` (#1717): Teil eines zusammengesetzten Werts, ab 1 („85/6000“: 1 = kW; „KCA00012 4“: 1 ohne Prüfziffer). */
  teil?: number;
}

/**
 * Erkennungswörter am Feld (#1714), ein Eintrag für Werte und Optionen: `vor` – Wörter, hinter denen der Wert steht
 * („(4)“, „km-Stand“); `jeOption` – nur bei Auswahl, je fester Option weitere Wörter, an denen sie erkannt wird
 * („ohne Mängel“: „ohne festgestellte Mängel“). Gesetzt wird immer der feste Wert der Option.
 */
export interface Erkennungswoerter {
  vor?: string[];
  jeOption?: Record<string, string[]>;
}

/**
 * Reihenfolge der Auswahl an einem Verweisfeld (#1671): `feld` ist ein Feld des Zieltyps (z. B. „jahr“) oder eine
 * Systemspalte (`_titel`, `_erstellt`, `_geaendert`); fehlt die Angabe, gilt Titel aufsteigend in natürlicher
 * Reihenfolge (Zahlen als Zahlen). Felder des Zieltyps nur bei genau einem Zieltyp.
 */
export interface AuswahlReihenfolge {
  feld: string;
  absteigend?: boolean;
}

/**
 * Verweisfeld aus einem Datum ableiten (#1648), z. B. Steuerjahr aus „Bis“: Ablago schlägt die Mappe des Zieltyps vor,
 * deren Feld `zielFeld` zum Jahr des Datumsfelds `datumFeld` dieser Mappe passt – gibt es keine, „… anlegen“.
 */
export interface AusDatum {
  /**
   * Datumsfeld dieser Mappe – oder mehrere (#1730): Es zählt das erste gefüllte, z. B. `[bezahlt_am, datum]`
   * (steuerlich „Bezahlt am“, solange das leer ist, das Rechnungsdatum).
   */
  datumFeld: string | string[];
  /** Feld des Zieltyps mit dem Jahr (Text oder Zahl, z. B. „jahr“) oder ein Datumsfeld (gleiches Jahr). */
  zielFeld: string;
}

/**
 * „Aus Dokument ausfüllen“ am Mappentyp: ausgeblendet, Beschriftung und (#511) die Erkennung – eingebaut oder
 * ein Paket mit dms:erkennen; ohne Angabe gilt die Wahl aus der Werkbank. abfluss: Für ein Paket mit Netzzugriff
 * hat der Administrator den Hinweis auf den Datenabfluss ausdrücklich bestätigt.
 */
export interface AusDokument {
  aus?: boolean;
  beschriftung?: string;
  engine?: string;
  abfluss?: boolean;
}

/* ---------- Formate von Textfeldern (feldformate.ts) ---------- */

export const FELDFORMATE = ['email', 'telefon', 'internetseite', 'iban', 'plz', 'nummernbereich'] as const;
export type Feldformat = (typeof FELDFORMATE)[number];

/* ---------- Aufbewahrung am Mappentyp (archiv.ts) ---------- */

export interface Archiv {
  /** Aufbewahrungsfrist in Jahren. */
  jahre: number;
  /** Datumsfeld, das zählt (z. B. Rechnungsdatum); null = Anlagedatum der Mappe. */
  stichtag: string | null;
  /**
   * Ist der Stichtag leer (#1051): „laeuftNicht“ = die Frist läuft noch nicht, die Mappe bleibt gesperrt, bis das Feld
   * gefüllt ist (laufender Vertrag, aktueller Stand). Fehlt = ab Anlagedatum (wie bisher). Nur mit `stichtag`.
   */
  leererStichtag?: 'laeuftNicht';
}

/**
 * Aufbewahrung an der Mappe (#2594): die Regel, die beim Festhalten galt, und das Ende daraus. Fehlt sie, hatte die Mappe
 * nie eine Frist.
 */
export interface Aufbewahrung extends Archiv {
  /** Letzter Tag der Frist (JJJJ-12-31); null = die Frist läuft noch nicht (#1051), gesperrt ohne Datum. */
  bis: string | null;
  /** Von der Verwaltung aufgehoben (Zeitpunkt): keine Sperre mehr, bis sich der Archivmodus des Typs ändert. */
  aufgehoben?: string;
}

/* ---------- Berechnete Felder (berechnet.ts) ---------- */

/** Wer ein berechnetes Feld schreibt (je Paket-Id am Mappentyp, nur beim Lesen ergänzt). */
export interface Berechnung {
  /** Name des Pakets; bei einem entfernten Paket seine Id. */
  name: string;
  /** Rechnet das Paket noch? Sonst „nicht mehr berechnet“ – der letzte Wert bleibt. */
  aktiv: boolean;
}

/** Teil eines Landes an einem Mappentyp (#2641, laenderteile.ts): was nur in seinen Ländern gilt, je Feld. */
export interface Laenderteil {
  laender: string[];
  felder: Record<string, { hilfe?: string; hilfen?: Record<string, string>; optionen?: string[] }>;
}

/** Was ein Mappentyp dazu mitbringt; nur da, wenn es Länderteile gibt. */
export interface TypLaender {
  /** Land der Ablage. */
  ablage: string;
  teile: Laenderteil[];
}
