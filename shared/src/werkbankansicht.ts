/**
 * Ansicht der Werkbank (#281): Welche Bereiche stehen in der Leiste?
 *
 * Ausblenden heißt nicht abschalten – es betrifft nur die Navigation. Bereiche mit einer Warnung
 * erscheinen trotzdem. Die Bereiche sind so geschnitten, dass sie später auch Einheiten für
 * abgestufte Administratorrechte sein können (#282); ihre Kennung ist der Pfad unter /werkbank.
 */

import type { Hilfeort } from './hilfe';
import { uebersetzer } from './sprache';
import { andereSagen, begriffsstamm } from './andere-sagen';
import werkbank from './sprachen/de/werkbank';

/** Texte der Werkbank (#473): Gruppen, Bereiche, Vorlagen stehen in `sprachen/de/werkbank/rahmen.json`. */
const t = uebersetzer({ werkbank });

/**
 * Stufen der Werkbank (#987) entlang der Personas, aufsteigend – jede enthält die vorige: Einsteiger (Lena), Haushalt
 * (Markus, Petra), Selbständig (Herr Özdemir, Katrin), Betrieb (Tischlerei, Mittelstand), Alles (IT-Dienstleister,
 * Fehlersuche). Die Kennung von Betrieb bleibt „organisation“, damit gespeicherte Ansichten weiter gelten.
 */
export const STUFEN = ['einsteiger', 'haushalt', 'selbstaendig', 'organisation', 'alles'] as const;
export type Vorlage = (typeof STUFEN)[number];
export const istVorlage = (v: unknown): v is Vorlage => (STUFEN as readonly unknown[]).includes(v);

const vorlage = (v: Vorlage) => ({ name: t.frei(`werkbank.vorlage.${v}.name`), text: t.frei(`werkbank.vorlage.${v}.text`) });
export const VORLAGEN = Object.fromEntries(STUFEN.map((v) => [v, vorlage(v)])) as Record<Vorlage, { name: string; text: string }>;

/**
 * Gruppen der Leiste (#68), nach Aufgaben statt nach Technik (#354, neu geordnet #717/#725): je etwa 7 ± 2 Bereiche.
 * Datenschutz (#1184) ist eine kleine eigene Gruppe: Auskünfte, Löschkonzept, Löschprotokoll. Ob sie in der Leiste steht,
 * entscheidet seit #1319 nur die Stufe (ab Selbständig) bzw. die eigenen Ein- und Ausblendungen – nicht mehr zusätzlich
 * das Merkmal „beruflich genutzt“. Die Kennung der Gruppe wird nirgends gespeichert – gespeichert sind nur Bereiche.
 * Seit #1947 oben, was man nach der ersten Einrichtung am häufigsten braucht: zuerst „Benutzer und Sicherheit“ (jemand
 * kommt dazu, ein Passwort klemmt), dann „Ablage aufbauen“ – dort Mappentypen und Ansichten vor den Paketen.
 */
const GRUPPENFOLGE = ['benutzer', 'ablage', 'datenschutz', 'post', 'sichern', 'einstellungen', 'wartung'] as const;
export type Gruppe = (typeof GRUPPENFOLGE)[number];
export const GRUPPEN = Object.fromEntries(GRUPPENFOLGE.map((g) => [g, t.frei(`werkbank.gruppe.${g}`)])) as Record<Gruppe, string>;

export interface Bereich {
  /** Pfad unter /werkbank, zugleich die Kennung. */
  pfad: string;
  gruppe: Gruppe;
  name: string;
  /** Ab welcher Stufe der Bereich in der Leiste steht (#987); jede höhere Stufe zeigt ihn auch. */
  ab: Vorlage;
  /** Daraus abgeleitet: in welchen Vorlagen er zu sehen ist („alles“ enthält jeden). */
  in: Array<Exclude<Vorlage, 'alles'>>;
  /** Für das Handbuch und den Dialog: wann man ihn braucht. */
  wann: string;
  /** Steht in der Leiste (#1570, #2305: umgezogene Bereiche nicht mehr, ihre Kennung bleibt als Verwaltungsrecht). */
  leiste: boolean;
}

// Stufen (#987): ab Einsteiger, Haushalt, Selbständig, Betrieb bzw. nur in Alles.
// Einsteiger zeigt seit #2413 nur, was Lena nach der Einrichtung wirklich öffnet: Benutzer, Pakete, Demo-Daten, Sicherung
// und Papierkorb. Den Rest stellt der Einrichtungsassistent; mit einer Warnung erscheint ein Bereich in jeder Stufe.
const E = 'einsteiger',
  H = 'haushalt',
  S = 'selbstaendig',
  B = 'organisation',
  A = 'alles';
/**
 * Zahlen links aus der Übersicht (#375): Name in `WerkbankZahlen` (server/src/werkbank/werkbankzahlen.ts). Jeder
 * Bereich mit Zahl hat einen Zähler (#1585), damit die Zahl schon dasteht, bevor jemand den Bereich öffnet.
 */
type Zaehlername =
  | 'pakete'
  | 'nummernkreise'
  | 'benutzer'
  | 'postfaecher'
  | 'darfWeg'
  | 'automatisierungen'
  | 'ablaufvorlagen'
  | 'rundgaenge'
  | 'tipps'
  | 'stempel'
  | 'auskuenfte'
  | 'woerter'
  | 'anmeldeschutz';

/** Ein Eintrag der Liste der Werkbank-Seiten (#1281). */
interface Eintrag {
  /** Pfad unter /werkbank, zugleich Kennung des Bereichs und des Verwaltungsrechts (#818). */
  readonly pfad: string;
  readonly gruppe: Gruppe;
  /** Ab welcher Stufe der Bereich in der Leiste steht (#987). */
  readonly ab: Vorlage;
  /** Hilfeseite (#110): Stelle im Administratorhandbuch, Schlüssel in `HILFE` (hilfe.ts); daraus auch die Tabellen im Handbuch. */
  readonly hilfe: Hilfeort;
  /** Liste in der Mitte (#366, `hatMitte`). */
  readonly mitte?: true;
  /**
   * Weitere Bereiche, deren Verwaltungsrecht die Seite in der Oberfläche auch öffnet (#1184: das Löschprotokoll mit dem
   * Löschkonzept). Der Server prüft je Schnittstelle (`verwaltungsbereiche.ts`, Regel mit `seitenRecht`).
   */
  readonly auchMit?: readonly string[];
  /** Zahl links aus der Übersicht, bis der Bereich selbst geladen ist (#375). */
  readonly zaehler?: Zaehlername;
  /**
   * Umgezogen auf die Seite eines mitgelieferten Anbieters (#1570, Werkbank → Pakete → Von Ablago mitgeliefert): kein
   * Eintrag mehr in der Leiste, die alte Adresse leitet dorthin, die Werkbank-Suche findet ihn weiter. Die Kennung bleibt
   * als Verwaltungsrecht (gespeichert an Personen) und gilt für diese Seite.
   */
  readonly anbieter?: MitgelieferteKennung;
  /**
   * Seit #2305/#2308 ein Abschnitt einer anderen Seite (`<pfad>#<abschnitt>`): kein Eintrag mehr in der Leiste, die alte
   * Adresse leitet dorthin, die Werkbank-Suche findet ihn weiter. Die Kennung bleibt als Verwaltungsrecht und gilt nur für
   * diesen Abschnitt; die Seite selbst nennt sie in `auchMit`. So bekommt beim Zusammenlegen niemand ein Recht dazu.
   */
  readonly teilVon?: `${string}#${string}`;
}

/**
 * Kennung eines mitgelieferten Anbieters (`EINGEBAUTE_ANBIETER` in shared/src/leistungen) – hier nur als Muster, damit
 * die Liste der Werkbank-Seiten nicht über die Leistungen an den Paketen hängt (kein Kreis).
 */
type MitgelieferteKennung = `ablago.${string}`;

/**
 * Die Liste der Werkbank-Seiten (#1281): alle Bereiche außer der Übersicht (die ist immer da), in der Reihenfolge der
 * Leiste (#354). Eine neue Seite braucht hier einen Eintrag; Leiste, Wegwahl (`web/src/werkbank/rahmen/seiten.ts`),
 * Verwaltungsrecht, Hilfe, Zahlen und die Tabellen im Handbuch lesen daraus. Name und „wann“ kommen aus der Sprachdatei
 * (`werkbank.bereich.<pfad>.name` / `.wann`); ein Test meldet fehlende Texte, Seiten und Handbuchseiten.
 * Datenschutz steht unter „Benutzer und Sicherheit“ (#354, vorher „Ablage aufbauen“).
 */
const EINTRAEGE = [
  // Benutzer und Sicherheit (#1947: als erste Gruppe – nach der Einrichtung am häufigsten gebraucht).
  { pfad: 'benutzer', gruppe: 'benutzer', ab: E, hilfe: 'werkbank.benutzer', mitte: true, zaehler: 'benutzer' },
  { pfad: 'verschluesselung', gruppe: 'benutzer', ab: H, hilfe: 'werkbank.verschluesselung' },
  // „Aufbewahrung abgelaufen“ (#725, früher „Darf weg“) und Stempel (#717) regeln, was die Ablage verlässt.
  { pfad: 'aufbewahrung', gruppe: 'benutzer', ab: S, hilfe: 'werkbank.aufbewahrung', zaehler: 'darfWeg' },
  { pfad: 'stempel', gruppe: 'benutzer', ab: H, hilfe: 'werkbank.stempel', mitte: true, zaehler: 'stempel' },
  // Ablage aufbauen (#717), seit #1947 nach Häufigkeit: Mappentypen und Ansichten passt man immer wieder an, Pakete
  // installiert man meist einmal beim Einrichten – sie stehen darum am Ende der Gruppe (Rückmeldung: „Warum stehen die
  // Pakete ganz oben?“). Die Nutzung (#1032) steht seit #1170 oben auf „Eigene Organisation“ unter Einstellungen.
  { pfad: 'typen', gruppe: 'ablage', ab: H, hilfe: 'werkbank.typen', mitte: true },
  { pfad: 'sichten', gruppe: 'ablage', ab: H, hilfe: 'werkbank.sichten', mitte: true },
  { pfad: 'nummernkreise', gruppe: 'ablage', ab: S, hilfe: 'werkbank.nummernkreise', mitte: true, zaehler: 'nummernkreise' },
  // Automatisierungen (#675): ab Haushalt (#987, vorher dort nur im Expertenmodus).
  { pfad: 'automatisierungen', gruppe: 'ablage', ab: H, hilfe: 'werkbank.automatisierungen', mitte: true, zaehler: 'automatisierungen' },
  // Automatisierungsvorlagen (#1044): daneben, gleich sichtbar – „Aufgabe vergeben“, „Erinnern“, Wiedervorlage …
  { pfad: 'ablaufvorlagen', gruppe: 'ablage', ab: H, hilfe: 'werkbank.ablaufvorlagen', mitte: true, zaehler: 'ablaufvorlagen' },
  // Rundgänge (#941): alle sehen, an/aus, eigene schreiben – zum Schluss, weil sie auf allem anderen aufbauen. Ab Betrieb
  // (#1298): Eigene Rundgänge legen eher Betriebe mit 10 bis 20 Mitarbeitern an; wer sie schon eingerichtet hat, behält
  // den Bereich als Einblendung (Migration 120). Die Rundgänge selbst laufen für alle weiter.
  { pfad: 'rundgaenge', gruppe: 'ablage', ab: B, hilfe: 'werkbank.rundgaenge', mitte: true, zaehler: 'rundgaenge' },
  // Tipps (#942): daneben – Tipps können Rundgänge starten.
  { pfad: 'tipps', gruppe: 'ablage', ab: H, hilfe: 'werkbank.tipps', mitte: true, zaehler: 'tipps' },
  // Pakete (#1947): am Ende der Gruppe – gebraucht vor allem beim Einrichten; die Übersicht empfiehlt passende Pakete.
  { pfad: 'pakete', gruppe: 'ablage', ab: E, hilfe: 'werkbank.pakete', mitte: true, zaehler: 'pakete' },
  // Demo-Daten (#1918, vorher Beispiel-Ablage #988): gleich nach den Paketen, die sie mitbringen – schon für Einsteiger.
  { pfad: 'demodaten', gruppe: 'ablage', ab: E, hilfe: 'werkbank.demodaten' },
  // Datenschutz (#1184, vorher unter „Benutzer und Sicherheit“, #668): Auskünfte (mit Mitte, wachsende Sammlung),
  // Löschkonzept und Löschprotokoll (vorher Abschnitt des Löschkonzepts) als drei klar getrennte Einträge.
  { pfad: 'auskuenfte', gruppe: 'datenschutz', ab: S, hilfe: 'werkbank.auskuenfte', mitte: true, zaehler: 'auskuenfte' },
  { pfad: 'loeschkonzept', gruppe: 'datenschutz', ab: S, hilfe: 'werkbank.loeschkonzept' },
  { pfad: 'loeschprotokoll', gruppe: 'datenschutz', ab: S, hilfe: 'werkbank.loeschprotokoll', auchMit: ['loeschkonzept'] },
  { pfad: 'postfaecher', gruppe: 'post', ab: H, hilfe: 'werkbank.postfaecher', mitte: true, zaehler: 'postfaecher' },
  { pfad: 'eingangsordner', gruppe: 'post', ab: H, hilfe: 'werkbank.eingangsordner' },
  { pfad: 'webdav', gruppe: 'post', ab: H, hilfe: 'werkbank.webdav' },
  // Suche und Volltext (#725): Texterkennung samt Unscharfer Suche und Gleichbedeutenden Wörtern (früher „Suche“). Seit
  // #1570 die Seite „Text aus PDF und Texterkennung“ unter Pakete → Von Ablago mitgeliefert; Kennung und Recht bleiben.
  { pfad: 'texterkennung', gruppe: 'post', ab: H, hilfe: 'werkbank.texterkennung', anbieter: 'ablago.text' },
  // Gleichbedeutende Wörter (#992): eigener Bereich mit Mitte direkt darunter, sichtbar wie „Suche und Volltext“.
  { pfad: 'woerter', gruppe: 'post', ab: H, hilfe: 'werkbank.woerter', mitte: true, zaehler: 'woerter' },
  // Sicherung mit Wiederherstellen als Abschnitt (#725).
  { pfad: 'sicherung', gruppe: 'sichern', ab: E, hilfe: 'werkbank.sicherung' },
  { pfad: 'vollexport', gruppe: 'sichern', ab: H, hilfe: 'werkbank.vollexport' },
  { pfad: 'papierkorb', gruppe: 'sichern', ab: E, hilfe: 'werkbank.papierkorb', mitte: true },
  { pfad: 'betrieb', gruppe: 'einstellungen', ab: H, hilfe: 'werkbank.betrieb' },
  // Grenzen und Warnungen (#1603): was man am Systemzustand einstellt – Schwellen für den Speicherplatz, ab wann ein
  // Datenbankzugriff lang ist, Preise und Budget der KI. Der Systemzustand zeigt nur noch die Werte; wer ihn sehen darf,
  // darf auch hier ändern (wie bis #1603 dort).
  { pfad: 'grenzen', gruppe: 'einstellungen', ab: H, hilfe: 'werkbank.grenzen-warnungen', auchMit: ['systemzustand'] },
  // Sprache und Region (#2308): Land, Bundesland, Zeitzone (#726) und darunter die Sprachen (#729) an einer Stelle.
  { pfad: 'region', gruppe: 'einstellungen', ab: H, hilfe: 'werkbank.region', auchMit: ['sprachen'] },
  // Sprachen: Abschnitt von „Sprache und Region“, sichtbar ab ihrer bisherigen Stufe.
  { pfad: 'sprachen', gruppe: 'einstellungen', ab: H, hilfe: 'werkbank.sprachen', teilVon: 'region#sprachen' },
  // Eigene Organisation (#995) mit der Nutzung obenauf (#1170): einmal gesetzt, dann ist Ruhe – darum unter Einstellungen.
  // Ab Haushalt, weil der Haken „auch beruflich genutzt“ gerade für den Haushalt erreichbar sein muss.
  { pfad: 'organisation', gruppe: 'einstellungen', ab: H, hilfe: 'werkbank.organisation' },
  // Benutzer (#2305): was für alle Benutzer gilt – was sie selbst dürfen, Profil, Aufgaben ohne Empfänger, eigener Export,
  // Anmeldeart. Unter „Benutzer und Sicherheit → Benutzer“ stehen nur noch Personen und Rollen.
  { pfad: 'benutzerregeln', gruppe: 'einstellungen', ab: H, hilfe: 'werkbank.benutzerregeln', auchMit: ['benutzer', 'benutzerprofile'] },
  // Benutzerprofile (#431): Abschnitt „Profil“ davon.
  { pfad: 'benutzerprofile', gruppe: 'einstellungen', ab: H, hilfe: 'werkbank.benutzerprofile', teilVon: 'benutzerregeln#profil' },
  { pfad: 'anmeldeschutz', gruppe: 'einstellungen', ab: H, hilfe: 'werkbank.anmeldeschutz', zaehler: 'anmeldeschutz' },
  { pfad: 'designs', gruppe: 'einstellungen', ab: B, hilfe: 'werkbank.designs', mitte: true },
  { pfad: 'anbindung', gruppe: 'einstellungen', ab: A, hilfe: 'werkbank.anbindung' },
  // Systemzustand nimmt „Technik“ (Version und Updates) und die Auslastung der Datenbank auf (#725).
  { pfad: 'systemzustand', gruppe: 'wartung', ab: H, hilfe: 'werkbank.speicherplatz' },
  { pfad: 'protokoll', gruppe: 'wartung', ab: H, hilfe: 'werkbank.protokoll', mitte: true },
  // Meldungen (#2494): Fehler, Bitten um ein Paket und Wünsche; wer nur die Pakete verwaltet, sieht nur die Bitten.
  { pfad: 'fehlermeldungen', gruppe: 'wartung', ab: H, hilfe: 'werkbank.fehlermeldungen', mitte: true, auchMit: ['pakete'] },
  // Wartung (#725): Wartungsmodus und Wartungsoperationen auf einer Seite.
  { pfad: 'wartung', gruppe: 'wartung', ab: H, hilfe: 'werkbank.wartungsmodus' },
  // Benutzer-Aufgaben (#2305, vorher unter Einstellungen): die Aufgaben aller zum Nachsehen und Weitergeben.
  { pfad: 'aufgaben', gruppe: 'wartung', ab: H, hilfe: 'werkbank.aufgaben', mitte: true },
] as const satisfies readonly Eintrag[];

/** Kennung einer Werkbank-Seite aus der Liste (ohne die Übersicht). */
export type Bereichskennung = (typeof EINTRAEGE)[number]['pfad'];
/** Zahlen der Leiste aus der Übersicht, in der Reihenfolge der Liste (#375). */
export type Zaehler = Extract<(typeof EINTRAEGE)[number], { zaehler: string }>['zaehler'];
export const ZAEHLER: readonly Zaehler[] = EINTRAEGE.flatMap((e) => ('zaehler' in e ? [e.zaehler] : []));
/** Bereich je Zahl (#375, #818): Die Übersicht liefert eine Zahl nur an Personen, die diesen Bereich verwalten. */
export const ZAEHLER_BEREICH = Object.fromEntries(
  EINTRAEGE.flatMap((e) => ('zaehler' in e ? [[e.zaehler, e.pfad] as const] : [])),
) as Readonly<Record<Zaehler, Bereichskennung>>;
/** Hilfeseite je Bereich (#110). */
export const bereichHilfe = (pfad: Bereichskennung): Hilfeort => EINTRAEGE.find((e) => e.pfad === pfad)!.hilfe;

/**
 * Verwaltungsbereiche, deren Recht eine Seite öffnet (#818, #1184): die Seite selbst und `auchMit` aus der Liste, diese
 * zuerst. Eine unbekannte Seite nur mit ihrem eigenen Namen.
 */
export function seitenRecht(pfad: string): string[] {
  const e = EINTRAEGE.find((x) => x.pfad === pfad);
  return [...(e && 'auchMit' in e ? e.auchMit : []), pfad];
}

/**
 * Darf eine Person mit diesen Verwaltungsbereichen die Seite in der Oberfläche öffnen (#818)? `null` = Gesamte Verwaltung;
 * die Übersicht und „Werkbank anpassen“ darf jeder, der verwalten darf. Der Server prüft dasselbe je Schnittstelle.
 */
export const darfSeite = (bereiche: readonly string[] | null, pfad: string): boolean =>
  bereiche === null || pfad === 'uebersicht' || pfad === 'ansicht' || seitenRecht(pfad).some((b) => bereiche.includes(b));

/**
 * Genau dieses Verwaltungsrecht, ohne die weiteren aus `auchMit`: für Abschnitte einer Seite, die an verschiedenen Rechten
 * hängen (#2305 Einstellungen → Benutzer, #2308 Sprache und Region). `null` = Gesamte Verwaltung.
 */
export const hatRecht = (bereiche: readonly string[] | null, pfad: Bereichskennung): boolean =>
  bereiche === null || bereiche.includes(pfad);

/** Stufe als Zahl: 0 = Einsteiger … 4 = Alles. */
export const stufeNr = (v: Vorlage) => STUFEN.indexOf(v);

export const BEREICHE: Bereich[] = EINTRAEGE.map((e) => ({
  pfad: e.pfad,
  gruppe: e.gruppe,
  ab: e.ab,
  in: STUFEN.filter((v): v is Exclude<Vorlage, 'alles'> => v !== 'alles' && stufeNr(v) >= stufeNr(e.ab)),
  name: t.frei(`werkbank.bereich.${e.pfad}.name`),
  wann: t.frei(`werkbank.bereich.${e.pfad}.wann`),
  leiste: !('anbieter' in e) && !('teilVon' in e),
}));

/** Die Bereiche der Leiste: ohne die auf die Seite eines Anbieters (#1570) oder in einen Abschnitt (#2305) umgezogenen. */
export const LEISTEN_BEREICHE: readonly Bereich[] = BEREICHE.filter((b) => b.leiste);

/**
 * Seiten der mitgelieferten Anbieter (#1570) unter Werkbank → Pakete: Welches Verwaltungsrecht öffnet sie außer „Pakete“?
 * Das der Bereiche, deren Einstellungen dorthin umgezogen sind – „Suche und Volltext“ mit Archivfassung, anderen
 * Dateitypen und „Neue PDFs automatisch verkleinern“ (dessen Schnittstelle hing schon an `texterkennung`).
 */
export const ANBIETER_RECHT: Readonly<Partial<Record<MitgelieferteKennung, Bereichskennung>>> = {
  'ablago.text': 'texterkennung',
  'ablago.archiv': 'texterkennung',
  'ablago.umwandeln': 'texterkennung',
  'ablago.pdf': 'texterkennung',
};
/** Adresse der Seite eines mitgelieferten Anbieters (#1570). */
export const anbieterSeite = (id: string) => `/werkbank/pakete/${id}`;
/** Wohin der Eintrag eines Bereichs führt: seine Seite, die eines mitgelieferten Anbieters (#1570) oder sein Abschnitt (#2305). */
export function bereichWeg(pfad: string): string {
  const e = EINTRAEGE.find((x) => x.pfad === pfad);
  if (e && 'teilVon' in e) return `/werkbank/${e.teilVon}`;
  return e && 'anbieter' in e ? anbieterSeite(e.anbieter) : pfad === 'uebersicht' ? '/werkbank' : `/werkbank/${pfad}`;
}
/** Darf eine Person die Seite eines Pakets bzw. mitgelieferten Anbieters öffnen (#818, #1570)? */
export const darfPaketseite = (bereiche: readonly string[] | null, id: string | undefined): boolean => {
  const recht = id ? ANBIETER_RECHT[id as MitgelieferteKennung] : undefined;
  return darfSeite(bereiche, 'pakete') || (!!recht && darfSeite(bereiche, recht));
};
/** Darf eine Person die offene Seite der Werkbank sehen (#818)? Unter Pakete je Paket bzw. mitgeliefertem Anbieter (#1570). */
export const darfOffeneSeite = (bereiche: readonly string[] | null, bereich: string, id: string | undefined): boolean =>
  bereich === 'pakete' ? darfPaketseite(bereiche, id) : darfSeite(bereiche, bereich);

/** Name eines Bereichs (auch der Übersicht) für Überschriften, Verweise, Suche und Handbuch. */
export const bereichName = (pfad: string) => t.frei(`werkbank.bereich.${pfad}.name`);

/**
 * Name in der Leiste: dort steht die Gruppe schon darüber. Ein Bereich, dessen Name sonst den ganzen Weg trägt
 * (bis #1603 „Daten sichern → Einstellungen“, #1310), hat dafür `werkbank.bereich.<pfad>.leiste` („Einstellungen“).
 */
export const bereichLeistenName = (pfad: string) => {
  const k = `werkbank.bereich.${pfad}.leiste`;
  return t.hat(k) ? t.frei(k) : bereichName(pfad);
};

/** Weitere Namen, unter denen die Werkbank-Suche einen Bereich findet (#725: auch alte Namen wie „Darf weg“). */
export const bereichAuch = (pfad: string): string[] => {
  const k = `werkbank.bereich.${pfad}.auch`;
  return t.hat(k)
    ? t
        .frei(k)
        .split('|')
        .map((x) => x.trim())
        .filter(Boolean)
    : [];
};

/** Weitere Wörter eines Bereichs für die Werkbank-Suche (#2204): „Wann brauche ich das?“ und frühere Namen. */
export const bereichWoerter = (pfad: string): string[] => [t.frei(`werkbank.bereich.${pfad}.wann`), ...bereichAuch(pfad)];

const falte = (x: string) =>
  x
    .toLocaleLowerCase('de-DE')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss');

/**
 * Findet die Werkbank-Suche diesen Bereich? Name, „wann“ und frühere Namen, Groß/klein und Umlaute egal. Ein Wort aus
 * Beruf und Alltag (#1917) zählt wie der Begriff von Ablago: „Aktenart“ findet die Mappentypen.
 */
export function bereichPasst(pfad: string, suche: string): boolean {
  const s = falte(suche.trim());
  if (!s) return true;
  const texte = [bereichName(pfad), ...bereichWoerter(pfad)].map(falte);
  const gesucht = [s, ...andereSagen(suche).map((b) => falte(begriffsstamm(b)))];
  return texte.some((x) => gesucht.some((g) => x.includes(g)));
}

const BEKANNT = new Set(BEREICHE.map((b) => b.pfad));

/**
 * Umgezogene Bereiche: alte Kennung → neue. Alte Links und Lesezeichen leiten weiter, gespeicherte
 * Ansichten übernehmen die neue Kennung (#407: Datenbank → Datenbank-Anbindung; #408: Speicherplatz
 * → Systemzustand unter Wartung und Fehlersuche).
 */
export const UMGEZOGEN: Readonly<Record<string, string>> = {
  datenbank: 'anbindung',
  speicherplatz: 'systemzustand',
  // #717/#725: zusammengelegt oder umbenannt.
  darfweg: 'aufbewahrung',
  suche: 'texterkennung',
  wiederherstellung: 'sicherung',
  technik: 'systemzustand',
  wartungsmodus: 'wartung',
  // #668: Datenschutz in Auskünfte und Löschkonzept getrennt; die alte Adresse führt zu den Auskünften.
  datenschutz: 'auskuenfte',
  // #1170: Nutzung und Eigene Organisation auf einer Seite unter Einstellungen.
  nutzung: 'organisation',
  // #1603: „Daten sichern → Einstellungen“ aufgelöst – jede Einstellung steht bei dem, was sie einstellt. Die Aufbewahrung
  // steht im Papierkorb, „Was Benutzer selbst dürfen“ unter Einstellungen → Benutzer (Sprungmarke unten).
  daten: 'papierkorb',
};

/** Wohin ein umgezogener Bereich innerhalb seiner neuen Seite springt (Abschnitt, `#…`). */
export const UMGEZOGEN_ABSCHNITT: Readonly<Record<string, string>> = {
  suche: 'suche',
  wiederherstellung: 'wiederherstellen',
  technik: 'version',
  wartungsmodus: 'wartungsmodus',
  nutzung: 'nutzung',
  daten: 'aufbewahrung',
};

/**
 * Umgezogene Abschnitte (#1184): alte Adresse samt Sprungmarke → neue Seite. Das Löschprotokoll war ein Abschnitt des
 * Löschkonzepts und ist jetzt ein eigener Bereich. „Neue PDFs automatisch verkleinern“ stand von #1190 bis #1570 beim
 * Speicherplatz im Systemzustand, seitdem bei „PDF bearbeiten“ unter Pakete → Von Ablago mitgeliefert.
 */
const ABSCHNITT_UMGEZOGEN: Readonly<Record<string, string>> = {
  'loeschkonzept#loeschprotokoll': '/werkbank/loeschprotokoll',
  // #1570: Einstellungen der mitgelieferten Anbieter stehen auf deren Seite unter Pakete → Von Ablago mitgeliefert.
  'texterkennung#automatisch-verkleinern': `${anbieterSeite('ablago.pdf')}#automatisch-verkleinern`,
  'systemzustand#automatisch-verkleinern': `${anbieterSeite('ablago.pdf')}#automatisch-verkleinern`,
  'texterkennung#archivfassung': `${anbieterSeite('ablago.archiv')}#archivfassung`,
  'texterkennung#umwandlung': `${anbieterSeite('ablago.umwandeln')}#umwandlung`,
  // #1603: „Daten sichern → Einstellungen“ aufgelöst.
  'daten#papierkorb': '/werkbank/papierkorb#aufbewahrung',
  'daten#benutzer-duerfen': '/werkbank/benutzerregeln#benutzer-duerfen',
  // #2305: Was für alle Benutzer gilt, steht unter Einstellungen → Benutzer.
  'benutzer#benutzer-duerfen': '/werkbank/benutzerregeln#benutzer-duerfen',
  'benutzer#aufgaben-empfaenger': '/werkbank/benutzerregeln#aufgaben-empfaenger',
  'benutzerprofile#profilbilder': '/werkbank/benutzerregeln#profil',
  'anmeldeschutz#anmeldeart': '/werkbank/benutzerregeln#anmeldeart',
  // #1603: Einstellungen des Systemzustands auf „Grenzen und Warnungen“.
  'systemzustand#schwellen': '/werkbank/grenzen#schwellen',
};
export const abschnittUmleitung = (bereich: string, marke: string): string | null => ABSCHNITT_UMGEZOGEN[`${bereich}#${marke}`] ?? null;

/**
 * Für die ganze Installation: Vorlage plus Abweichungen (#281) und die Reihenfolge der Leiste (#1957). Seit #1957 gilt die
 * Werkbank für alle, die verwalten – die frühere eigene Stufe und die eigenen Einblendungen je Person („Meine Leiste“,
 * #987) sind entfallen; Migration 131 hat die Einblendungen einmalig für alle übernommen.
 */
export interface WerkbankAnsicht {
  vorlage: Vorlage;
  ein: string[];
  aus: string[];
  /** Eigene Reihenfolge der Gruppen (#1957), vollständig; fehlt = wie mitgeliefert (`GRUPPENFOLGE`). */
  gruppen?: Gruppe[];
  /**
   * Eigene Reihenfolge der Bereiche je Gruppe (#1957), vollständig; fehlt eine Gruppe = wie mitgeliefert. Ein Bereich
   * bleibt immer in seiner Gruppe – umsortiert wird nur innerhalb (Entscheidung Thomas, 13.12.2026).
   */
  folge?: Partial<Record<Gruppe, string[]>>;
}

/**
 * Vorgabe der Vorlage aus dem Merkmal „beruflich genutzt“ (#1032): beruflich → Selbständig, sonst Einsteiger (#987).
 * Die Vorlage bleibt eine Einstellung der Werkbank; das Merkmal gilt für die Ablage und gibt nur die Vorgabe.
 */
export const vorlageFuer = (m: { beruflich: boolean }): Vorlage => (m.beruflich ? 'selbstaendig' : 'einsteiger');

/** Ohne Einstellung bleibt alles sichtbar – so ändert sich für bestehende Installationen nichts. */
export const OHNE_EINSTELLUNG: WerkbankAnsicht = { vorlage: 'alles', ein: [], aus: [] };

const liste = (v: unknown) =>
  Array.isArray(v)
    ? [
        ...new Set(
          v
            .filter((x): x is string => typeof x === 'string')
            .map((x) => UMGEZOGEN[x] ?? x)
            .filter((x) => BEKANNT.has(x)),
        ),
      ]
    : [];

/** Mitgelieferte Reihenfolge der Gruppen (#68, #1947). */
export const GRUPPEN_VORGABE: readonly Gruppe[] = GRUPPENFOLGE;
/** Mitgelieferte Reihenfolge der Bereiche einer Gruppe in der Leiste. */
const vorgabeIn = (g: Gruppe) => LEISTEN_BEREICHE.filter((b) => b.gruppe === g).map((b) => b.pfad);
/** Umgezogene Bereiche (`UMGEZOGEN`) unter ihrer neuen Kennung – nur für Bereiche, Gruppen haben eigene Namen. */
const umgezogen = (x: string) => UMGEZOGEN[x] ?? x;

/**
 * Ordnet `bekannt` nach `gewuenscht`: erst die gewünschten in ihrer Reihenfolge (Unbekanntes und Doppeltes fällt weg),
 * dann die übrigen, wie mitgeliefert – so erscheint ein neuer Bereich nach einem Update am Ende seiner Gruppe.
 */
function nachFolge<T extends string>(bekannt: readonly T[], gewuenscht: unknown, umziehen = (x: string) => x): T[] {
  const roh = Array.isArray(gewuenscht) ? gewuenscht.map((x) => (typeof x === 'string' ? umziehen(x) : x)) : [];
  const vorn = [...new Set(roh.filter((x): x is T => bekannt.includes(x as T)))];
  return [...vorn, ...bekannt.filter((x) => !vorn.includes(x))];
}
const gleicheFolge = (x: readonly string[], y: readonly string[]) => x.length === y.length && x.every((v, i) => v === y[i]);

/** Reihenfolge der Gruppen der Leiste (#1957). */
export const gruppenFolge = (a: Pick<WerkbankAnsicht, 'gruppen'>): Gruppe[] => nachFolge(GRUPPEN_VORGABE, a.gruppen);
/** Bereiche einer Gruppe in der Reihenfolge der Leiste (#1957), nur die der Leiste (#1570). */
export const bereicheIn = (a: Pick<WerkbankAnsicht, 'folge'>, g: Gruppe): string[] => nachFolge(vorgabeIn(g), a.folge?.[g], umgezogen);

/**
 * Rang jedes Bereichs in der Leiste (#1957): Gruppe für Gruppe in der gewählten Reihenfolge. Die Leiste, die Navigation
 * am Handy und „Werkbank anpassen“ sortieren danach; was nicht in der Leiste steht, kommt ans Ende.
 */
export function leistenRang(a: Pick<WerkbankAnsicht, 'gruppen' | 'folge'>): (pfad: string) => number {
  const rang = new Map(
    gruppenFolge(a)
      .flatMap((g) => bereicheIn(a, g))
      .map((p, i) => [p, i] as const),
  );
  return (pfad) => rang.get(pfad) ?? rang.size;
}

/** Speichert von der Reihenfolge nur, was von der mitgelieferten abweicht (#1957). */
export function ordnungAus(
  gruppen: readonly string[],
  folge: Partial<Record<Gruppe, readonly string[]>>,
): Pick<WerkbankAnsicht, 'gruppen' | 'folge'> {
  const g = nachFolge(GRUPPEN_VORGABE, gruppen);
  const f = Object.fromEntries(
    GRUPPEN_VORGABE.flatMap((x) => {
      const neu = nachFolge(vorgabeIn(x), folge[x], umgezogen);
      return gleicheFolge(neu, vorgabeIn(x)) ? [] : [[x, neu] as const];
    }),
  ) as Partial<Record<Gruppe, string[]>>;
  return { ...(gleicheFolge(g, GRUPPEN_VORGABE) ? {} : { gruppen: g }), ...(Object.keys(f).length ? { folge: f } : {}) };
}

/** Liest einen gespeicherten Wert; Unbekanntes fällt weg. `null` = noch nicht eingestellt. */
export function liesAnsicht(v: unknown): WerkbankAnsicht | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const vorlage = istVorlage(o.vorlage) ? o.vorlage : 'alles';
  const folge = o.folge && typeof o.folge === 'object' ? (o.folge as Record<string, unknown>) : {};
  const ordnung = ordnungAus(Array.isArray(o.gruppen) ? o.gruppen.filter((x): x is string => typeof x === 'string') : [], {
    ...Object.fromEntries(GRUPPEN_VORGABE.map((g) => [g, Array.isArray(folge[g]) ? (folge[g] as string[]) : []])),
  });
  return { vorlage, ein: liste(o.ein), aus: liste(o.aus), ...ordnung };
}

export const inVorlage = (vorlage: Vorlage, pfad: string) => {
  const b = BEREICHE.find((x) => x.pfad === pfad);
  return vorlage === 'alles' || (!!b && stufeNr(vorlage) >= stufeNr(b.ab));
};

/** Anzahl der Einträge in der Leiste einer Vorlage, die Übersicht mitgezählt (#987, Handbuch und Rauchtest). */
export const anzahlInVorlage = (vorlage: Vorlage) => 1 + LEISTEN_BEREICHE.filter((b) => inVorlage(vorlage, b.pfad)).length;

/** Für alle sichtbar (Installation) – seit #1957 die einzige Regel; das Verwaltungsrecht (#818) filtert zusätzlich. */
export function fuerAlle(a: WerkbankAnsicht, pfad: string): boolean {
  if (pfad === 'uebersicht') return true;
  if (a.aus.includes(pfad)) return false;
  return a.ein.includes(pfad) || inVorlage(a.vorlage, pfad);
}

/** Speichert nur Abweichungen von der Vorlage. */
export function ansichtAus(vorlage: Vorlage, sichtbareBereiche: Iterable<string>): WerkbankAnsicht {
  const an = new Set(sichtbareBereiche);
  return {
    vorlage,
    ein: LEISTEN_BEREICHE.filter((b) => an.has(b.pfad) && !inVorlage(vorlage, b.pfad)).map((b) => b.pfad),
    aus: LEISTEN_BEREICHE.filter((b) => !an.has(b.pfad) && inVorlage(vorlage, b.pfad)).map((b) => b.pfad),
  };
}

/* ---------- Mittlere Spalte (#366) ---------- */

/**
 * Die Mitte bekommt jede Sammlung, in der man etwas anlegt und bearbeitet – groß oder klein (#366, seit #990
 * auch kleine wie die Stempel-Vorlagen): Liste in der Mitte mit „+ Neu“ oben, Bearbeitung rechts. Dazu Listen,
 * die man durchsieht (Protokoll, Fehlermeldungen, Papierkorb). Nur lesende Listen und Einstellungen, die zu
 * einem Abschnitt gehören (lange Datenbankzugriffe unter Datenbank-Anbindung #407, Demo-Übersicht, Technik,
 * Exporte, gesperrte Adressen, Löschkonzept #668), stehen rechts im
 * passenden Abschnitt. Welche Bereiche eine Mitte haben, sagt `mitte: true` in der Liste (#1281); die Übersicht hat
 * immer eine. Alle anderen Bereiche – auch künftige – sind zweiteilig.
 */
export const MIT_MITTE: ReadonlySet<string> = new Set(['uebersicht', ...EINTRAEGE.filter((e) => 'mitte' in e).map((e) => e.pfad)]);

export const hatMitte = (bereich: string) => MIT_MITTE.has(bereich);

/**
 * Welche Spalte am Handy zu sehen ist: Liste (Mitte) oder die Seite rechts. `rechtsOhneAuswahl`:
 * rechts steht schon ohne gewählten Eintrag etwas zu tun (Pakete: Installation über einen Link).
 * Ohne Auswahl sonst immer die Liste – sonst führte „← Zur Liste“ wieder auf dieselbe Seite.
 */
export function werkbankEbene(bereich: string, id?: string, rechtsOhneAuswahl = false): 'liste' | 'mappe' {
  return !hatMitte(bereich) || id || rechtsOhneAuswahl ? 'mappe' : 'liste';
}

/** Wo das Notfallblatt in der Werkbank steht (#993): nur unter Verschlüsselung, Abschnitt „Notfallblatt“. */
export const NOTFALLBLATT_SEITE = '/werkbank/verschluesselung#notfallblatt';

/* ---------- Werkbank am Handy (#1204) ---------- */

/**
 * Handy-Schwerpunkt (#1204): was ein Admin unterwegs am Handy wirklich tut – die Handgriffe aus #1291, festgelegt von
 * Thomas mit Qualität am 15.11.2026: nachsehen (Übersicht, Systemzustand), Sicherung, Postfach abrufen, Wartungsmodus,
 * Benutzer, Notfall und Pakete installieren. „Notfall“ ist die Verschlüsselung mit Notfallblatt, Notfallcode und
 * Notfallkontakten; der Notfallzugang meldet sich auf der Übersicht. Auf schmalen Bildschirmen stehen diese Bereiche in
 * dieser Reihenfolge oben in der Navigation, alle übrigen darunter unter „Alle Bereiche“. Ein Schwerpunkt, keine Sperre:
 * Jede Seite bleibt am Handy erreichbar, und was die Stufe (#987) ausblendet, bleibt auch hier ausgeblendet.
 */
export const HANDY_SCHWERPUNKT = [
  'uebersicht',
  'systemzustand',
  'sicherung',
  'postfaecher',
  'wartung',
  'benutzer',
  'verschluesselung',
  'pakete',
] as const satisfies ReadonlyArray<'uebersicht' | Bereichskennung>;
const SCHWERPUNKT: ReadonlySet<string> = new Set(HANDY_SCHWERPUNKT);
export const imHandySchwerpunkt = (pfad: string) => SCHWERPUNKT.has(pfad);

/**
 * Am Handy mühsam (#1292, Grundsatz Thomas 15.11.2026): die Bereiche zum Aufbauen – Mappentypen, Ansichten,
 * Automatisierungen und was darauf aufbaut, Stempel und Designs mit ihrer Vorschau. Sie bleiben am Handy erreichbar und
 * bedienbar; oben steht nur ein ruhiger Hinweis „Am Rechner oder Tablet bequemer“ – kein Sperren, kein Umleiten. Der
 * Handy-Schwerpunkt ist nie dabei (Pakete installieren muss am Handy gehen, #1291).
 */
export const HANDY_BEQUEMER = [
  'typen',
  'sichten',
  'nummernkreise',
  'automatisierungen',
  'ablaufvorlagen',
  'rundgaenge',
  'tipps',
  'stempel',
  'designs',
] as const satisfies ReadonlyArray<Bereichskennung>;
const BEQUEMER: ReadonlySet<string> = new Set(HANDY_BEQUEMER);
export const amRechnerBequemer = (pfad: string) => BEQUEMER.has(pfad) && !SCHWERPUNKT.has(pfad);

/**
 * Weg zurück am Handy (#1204), oben über dem Inhalt statt der Liste aller Bereiche: aus einem Eintrag (rechts, mit Mitte)
 * zur Liste des Bereichs, sonst in die Navigation – zur Gruppe des Bereichs („‹ Ablage aufbauen“) oder, für die Bereiche
 * des Handy-Schwerpunkts und Seiten ohne Gruppe (Werkbank anpassen), zu den Bereichen oben. Auf der Übersicht `null`:
 * Dort führt der Weg nach vorn in die Bereiche.
 */
export function handyZurueck(bereich: string, ebene: 'liste' | 'mappe'): { weg: string; liste?: true; gruppe?: Gruppe } | null {
  if (ebene === 'mappe' && hatMitte(bereich)) return { weg: `/werkbank/${bereich}`, liste: true };
  if (bereich === 'uebersicht') return null;
  const gruppe = imHandySchwerpunkt(bereich) ? undefined : EINTRAEGE.find((e) => e.pfad === bereich)?.gruppe;
  return gruppe ? { weg: handyBereicheWeg(gruppe), gruppe } : { weg: handyBereicheWeg() };
}

/** Die Navigation am Handy (#1204) als eigener Schritt: `/werkbank?bereiche`, mit Gruppe `?bereiche=<gruppe>` (Reiter gewählt). */
export const handyBereicheWeg = (gruppe?: Gruppe) => `/werkbank?bereiche${gruppe ? `=${gruppe}` : ''}`;

/** Gewählte Gruppe aus `?bereiche=<gruppe>`; unbekannt oder leer = keine. */
export const handyGruppe = (wert: string | null): Gruppe | null =>
  wert && (GRUPPENFOLGE as readonly string[]).includes(wert) ? (wert as Gruppe) : null;

/** Früher ohne Mitte mit ?offen=<id>, jetzt mit Mitte und /<id> (#990). */
const OFFEN_ALS_PFAD: ReadonlySet<string> = new Set(['stempel']);

/**
 * Alte Direktlinks in Bereiche ohne Mitte (z. B. /werkbank/region/:id) führen auf die Seite. Bereiche, die
 * früher ohne Mitte einen Eintrag über ?offen=… aufklappten und jetzt eine Mitte haben (`OFFEN_ALS_PFAD`,
 * #990: /werkbank/stempel?offen=kopie), führen auf den Eintrag rechts (/werkbank/stempel/kopie).
 * Umgezogene Bereiche (`UMGEZOGEN`) leiten samt Suche (`?offen=…`) auf die neue Stelle. `null` = nichts umzuleiten.
 */
export function werkbankUmleitung(bereich: string, id?: string, suche = '', marke?: string): string | null {
  const zumAnbieter = anbieterUmleitung(bereich, suche, marke);
  if (zumAnbieter) return zumAnbieter;
  // In einen Abschnitt einer anderen Seite umgezogen (#2305, #2308).
  const teil = EINTRAEGE.find((e) => e.pfad === bereich);
  if (teil && 'teilVon' in teil) {
    const [seite, abschnitt] = teil.teilVon.split('#');
    return `/werkbank/${seite}${suche}#${abschnitt}`;
  }
  const neu = UMGEZOGEN[bereich];
  if (neu)
    return id
      ? (werkbankUmleitung(neu, id) ?? `/werkbank/${neu}`)
      : `/werkbank/${neu}${suche}${UMGEZOGEN_ABSCHNITT[bereich] ? `#${UMGEZOGEN_ABSCHNITT[bereich]}` : ''}`;
  if (!id && OFFEN_ALS_PFAD.has(bereich)) {
    const offen = new URLSearchParams(suche).get('offen');
    return offen ? `/werkbank/${bereich}/${encodeURIComponent(offen)}` : null;
  }
  // Vorgaben für jede Auskunft (#1183): auf „Eigene Organisation“ unter Einstellungen.
  if (bereich === 'auskuenfte' && id === 'einstellungen') return '/werkbank/organisation#auskunft-vorgaben';
  if (!id || hatMitte(bereich)) return null;
  // Lange Datenbankzugriffe stehen seit #725 im Systemzustand (Auslastung).
  if (bereich === 'anbindung') return `/werkbank/systemzustand?offen=${encodeURIComponent(id)}#datenbank`;
  return `/werkbank/${bereich}`;
}

/** Auf die Seite eines mitgelieferten Anbieters umgezogen (#1570): samt Suche und Sprungmarke, auch von früheren Namen. */
function anbieterUmleitung(bereich: string, suche: string, marke: string | undefined): string | null {
  const ziel = EINTRAEGE.find((e) => e.pfad === (UMGEZOGEN[bereich] ?? bereich));
  if (!ziel || !('anbieter' in ziel)) return null;
  const m = marke || UMGEZOGEN_ABSCHNITT[bereich] || '';
  if (m) return `${anbieterSeite(ziel.anbieter)}${suche}#${m}`;
  // Ohne Sprungmarke zu den Einstellungen (#2390): Dort steht, was früher der ganze Bereich war (Warteschlange, Suche …).
  const q = new URLSearchParams(suche);
  if (!q.has('reiter')) q.set('reiter', 'einstellungen');
  return `${anbieterSeite(ziel.anbieter)}?${q}`;
}

/** Plakette links für den Wartungsmodus (#366): „angekündigt“, solange er noch nicht wirkt, „an“ erst danach. */
export function wartungsPlakette(stufe: 'aus' | 'angekuendigt' | 'aktiv', aktivAb: string | null, jetzt = Date.now()): string | undefined {
  if (stufe === 'aus') return undefined;
  if (stufe === 'aktiv' || (aktivAb && Date.parse(aktivAb) <= jetzt)) return 'an';
  return 'angekündigt';
}

/** Systemzustand, Speicherplatz (#366, #408): Liegen alle messbaren Ordner auf demselben Datenträger, genügt ein Balken. */
export function einDatentraeger(ordner: Array<{ geraet: string | null; gesamt: number | null }>): boolean {
  const gemessen = ordner.filter((o) => o.gesamt !== null);
  return (
    ordner.length > 1 && gemessen.length === ordner.length && !!gemessen[0].geraet && gemessen.every((o) => o.geraet === gemessen[0].geraet)
  );
}
