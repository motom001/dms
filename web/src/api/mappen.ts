/** Schnittstelle (#1234): Mappen: laden, speichern, Notizen, Erkennung beim Zuordnen, Startseite, Archivnummern, Übersetzen, Papierkorb. */
import type { ProtokollEingabe } from '../../../shared/src/korrekturen';
import type { UebernahmeVorschau } from '../../../shared/src/uebernahme';
import type { TextGesetzt, VorlagenListe } from '../../../shared/src/textsatz';
import type { AktionenAnMappe, AktionsSchritt } from '../../../shared/src/paketaktionen';
import type { StempelWunsch } from '../../../shared/src/stempel';
import type { Stufe as KleinStufe } from '../../../shared/src/verkleinern';
import type { LeerseitenWahl } from '../../../shared/src/leerseiten';
import type { Uebersetzt, Uebersetzungsquelle } from '../../../shared/src/uebersetzung';
import type {
  Verweiskonflikt,
  Aufgabe,
  Ausschnitt,
  Dokument,
  Historieneintrag,
  Notiz,
  Mappe,
  MappenBezug,
  Sortierung,
  Wert,
  Werte,
} from '../../../shared/src/model';
import type { Sichtbarkeit } from '../../../shared/src/sichtbarkeit';
import type { Rechte } from '../../../shared/src/rechte';
import type { AblaufAntworten, MappenAblauf, VorlageZumAnwenden } from '../../../shared/src/ablaufvorlagen';
import type { Baum } from '../../../shared/src/baum';
import type { LoeschAktion, LoeschPlan, LoeschVorschau } from '../../../shared/src/loeschbaum';
import type { LoeschAnlass } from '../../../shared/src/loeschprotokoll';
import type { Abgleich, Sicherheit, Stammdatenhinweis, TypFund } from '../../../shared/src/erkennung';
import type { Klassifizierung } from '../../../shared/src/klassifizierung';
import type { Aufgabenlage } from '../../../shared/src/kalender';
import { zielEingabe } from './aufgaben';
import { anfrage, sendeDatei, speichereDatei, stilleAnfrage } from './anfrage';

/** Vorschläge beim Zuordnen (#336), wie GET /api/mappen/:id/erkennung sie liefert. */
export interface ErkFund<T = string> {
  wert: T;
  sicherheit: Sicherheit;
  fundstelle: string;
}
export interface PostErkennung {
  zeit: string;
  dokumente: number;
  absender: Array<{
    mappeId: string;
    typId: string;
    titel: string;
    stark: boolean;
    punkte: number;
    gruende: string[];
    /** Im Briefkopf steht diese andere Firma (#2472): nicht sicher. */
    widerspruch?: string;
  }>;
  eindeutig: string | null;
  /** gutschrift (#1043): „Gutschrift“, „Erstattung“ … auf dem Beleg. */
  angaben: {
    datum: ErkFund | null;
    betrag: ErkFund<{ betrag: number; waehrung: string }> | null;
    nummern: Array<ErkFund & { label: string }>;
    gutschrift?: ErkFund;
  };
  neuerAbsender: { typId: string; werte: Record<string, string>; fundstelle: string } | null;
  ziele: Array<{ mappeId: string; typId: string; titel: string; punkte: number; gruende: string[] }>;
  bezuege: Bezuege;
  /** Automatisch zugeordnet (#337). */
  auto?: { ziel: string; zeit: string; grund: string; rueckgaengig: boolean } | null;
  /** Ausgehend? (#1043): Aussteller ist eine eigene Organisation bzw. Person des Haushalts – nur ein Hinweis. */
  ausgehend?: { titel: string; fundstelle: string } | null;
}
/** Grund fürs Löschprotokoll (#470) als Body-Teil bzw. Query. */
const grundAus = (a?: LoeschAnlass) => (a?.grund ? { grund: a.grund, grundText: a.text ?? '' } : {});
export const anlassQuery = (a?: LoeschAnlass) =>
  a?.grund ? `?${new URLSearchParams({ grund: a.grund, ...(a.text ? { grundText: a.text } : {}) })}` : '';
export interface Rueckverweis {
  quelleId: string;
  quelleTypId: string;
  feldKey: string;
  titel: string;
  /** Wann die verweisende Mappe angelegt wurde. */ erstellt?: string;
  /** Nicht lesbar (#126): ohne Link. */ verborgen?: boolean;
}
export type Bezuege = Record<string, MappenBezug>;
export interface Seite {
  gesamt: number;
  von: number;
  mappen: Mappe[];
  bezuege: Bezuege;
  ausschnitte?: Record<string, Ausschnitt>;
  aufgaben?: Record<string, string>;
  /** „Zu erledigen“: je Mappe, wie dringend es ist (#2642). */ aufgabenLage?: Record<string, Aufgabenlage>;
  /** Favoriten des Benutzers unter den Mappen dieser Seite (#62). */ favoriten?: string[];
  /** Von anderen geändert seit dem letzten Sehen (#422). */ geaendert?: string[];
  /** Favoriten ohne Benachrichtigung (#422, nur Favoritenliste). */ stumm?: string[];
  /** Ähnliche Treffer (#442): nur in der Suche über alle Mappen mit Volltext. */ aehnlich?: AehnlicheMappe[];
  /** Unscharfe Suche (#356): ohne genaue Treffer mit ähnlichen Schreibweisen gesucht. */ unscharf?: Unscharf;
}
/**
 * Unscharfe Suche (#356): statt = gesuchter Text, vorschlag = „Meintest du …?“ (null, wenn nichts Besseres da ist).
 * treffer (#1191): Es gab genaue Treffer, der Vorschlag findet aber mehr (so viele) – dann sind die Treffer die genauen.
 */
/** Erwähnte Mappe (#889): bei lesbaren Titel und Typ, sonst nur verborgen bzw. gelöscht. */
export interface Verweis {
  sichtbarkeit: Sichtbarkeit;
  titel?: string;
  typId?: string;
}
export interface ErwaehnungsVorschlag {
  id: string;
  titel: string;
  typId: string;
  favorit: boolean;
  zusatz?: string;
}
export interface ErwaehnungsUebersicht {
  erwaehnt: Array<Verweis & { id: string }>;
  erwaehntIn: Array<{ mappeId: string; titel: string; typId: string; stelle: 'notiz' | 'feld'; feld?: string; am: string }>;
}
export interface Unscharf {
  statt: string;
  vorschlag: string | null;
  begriffe: Record<string, string[]>;
  treffer?: number;
}
/** Eine Mappe mit einem ähnlichen Dokument (#442); aehnlichkeit = Kosinus (0 bis 1). */
export interface AehnlicheMappe {
  id: string;
  titel: string;
  typId: string;
  dokument: { id: string; name: string };
  aehnlichkeit: number;
}
/** Eine Mappe im Papierkorb (#43). */
/** Einzelnes Dokument im Papierkorb (#344). mappe: da · papierkorb (erst die Mappe wiederherstellen) · weg. */
export interface DokumentImKorb {
  id: string;
  art: 'dokument';
  mappeId: string;
  typId: string;
  mappeTitel: string;
  registerKey: string;
  register: string;
  name: string;
  mime: string;
  groesse: number;
  versionen: number;
  geloescht: string;
  geloeschtVon: string | null;
  mappe: 'da' | 'papierkorb' | 'weg';
  /** Anlagen (#998): Hauptdokument, an dem es hing – kommt mit ihm zurück. */
  anlageZu?: string | null;
}
export interface PapierkorbEintrag {
  id: string;
  typId: string;
  titel: string;
  werte: Werte;
  demo: boolean;
  erstellt: string;
  erstelltVon: string | null;
  geaendert: string;
  geaendertVon: string | null;
  geloescht: string;
  geloeschtVon: string | null;
  dokumente: number;
  /** Mit verknüpften Mappen gelöscht (#424): gemeinsame Id des Vorgangs. */
  vorgang?: string | null;
  entkoppelt?: Array<{ quelleId: string; feldKey: string }>;
  /** Aufgelöste Post (#936): die Mappe, die aus ihr wurde; `da` = es gibt sie noch. Wiederherstellen geht dann nicht. */
  aufgeloestIn?: { id: string; typId: string; titel: string; da: boolean };
}
/** Vorschau beim Zusammenführen (#1554), wie der Server sie liefert. */
export interface Zusammenfuehrvorschau {
  bleibt: { id: string; typId: string; titel: string };
  geht: { id: string; typId: string; titel: string };
  felder: Array<{ key: string; label: string; bleibtText: string; gehtText: string }>;
  dokumente: number;
  notizen: number;
  aufgaben: number;
  verweise: number;
  post: number;
  gesperrt: number;
  grund?: string;
}

export interface MappeDetails {
  /** #820: ohne Verwaltungsmodus nicht lesbar – steht in der Historie. */ nurImVerwaltungsmodus?: boolean;
  /** Wirksame Rechte an der Mappe (#126). */ rechte?: Rechte;
  mappe: Mappe;
  favorit?: boolean;
  /** Geplante Mappen-Abläufe (#1044; früher nur Erinnerungen, #131) – Bereich „Geplant“. */ erinnerungen?: MappenAblauf[];
  /** Automatisierungsvorlagen fürs Menü „Mappe“ (#1044). */ ablaufvorlagen?: VorlageZumAnwenden[];
  /** Verweisende Mappen; mit `verweiszahlen` nur die neuesten je Gruppe (#2653). */ rueckverweise: Rueckverweis[];
  verweiszahlen?: Array<{ typId: string; feldKey: string; anzahl: number }>;
  loeschbar?: {
    ok: boolean;
    grund?: string;
    rueckverweise?: Rueckverweis[];
    /** Verweisende Mappen, die `rueckverweise` nicht mehr nennt (#2653). */ weitereVerweise?: number;
    /** Teile (#1031), die beim Löschen mitgehen. */ teile?: number;
    /** Rolle (#2244): offene Aufgaben und neue Post, die an ihr hängen. */ rolle?: { aufgaben: number; post: number };
  };
  dokumente: Dokument[];
  notizen: Notiz[];
  aufgaben: Aufgabe[];
  bezuege: Bezuege;
  /** Verweise, die nicht (mehr) zum Auswahlfilter oder zu einem Feld passen, das aus ihnen folgt (#172, #886). */ unpassend?: Record<
    string,
    string[]
  >;
  /** Dasselbe je Feld mit den eigenen Feldern (#887). */ konflikte?: Verweiskonflikt[];
  /** Archivmodus (#212). */ aufbewahrenBis?: string | null;
  /** Die Frist läuft noch nicht (#1051): beginnt mit diesem Feld. */ fristBeginntMit?: string;
  /** Exportrecht (#294): darf als PDF exportiert werden. */ exportierbar?: boolean;
  /** Auskunft nach Art. 15 DSGVO möglich (#396, Administratoren). */ auskunft?: boolean;
  /** Seite „Im Notfall“ (#2279): Ein Paket mit `inhalt.notfall` kann auf Mappen dieses Typs zeigen. */ notfall?: boolean;
  /** Hinweise von Paketen (#1034). */ hinweise?: import('../../../shared/src/berechnet').PaketHinweis[];
  /** Vorgabe aus einem Paket (#1038). */ vorgabe?: import('../../../shared/src/vorgaben').VorgabeHerkunft;
  /** Geschützte Felder (#995), die diese Person nicht ändern darf. */ schreibschutz?: string[];
  /** Aussteller mit dem Namen dieser Person, der noch nicht als eigene Organisation gilt (#2654). */
  eigeneFrage?: { id: string; titel: string; feld: string };
}
export interface Hochgeladen {
  dokument: Dokument;
  gleicherInhalt: Array<{ mappeId: string; name: string; titel?: string; typId?: string }>;
}
/** Eine Mappe unter „Zuletzt geöffnet“ (#334, #940); `am` fehlt bei Einträgen von früher (nur die Id gemerkt). */
export interface ZuletztGeoeffnet {
  id: string;
  typId: string;
  titel: string;
  am: string | null;
}

/** Weitere Angaben zu einer Seite der Liste (#1234: ein Objekt statt sechs Parametern). `gesamt`: Zahl vom ersten Blatt (#740). */
export interface SeitenWahl {
  sortierung?: Sortierung | null;
  volltext?: boolean;
  notizen?: boolean;
  link?: string;
  eigene?: Werte;
  gesamt?: number;
}

export const mappenApi = {
  /** Sichtbarkeit verwiesener Mappen (#888): je Id sichtbar, verborgen oder gelöscht – ohne Titel. */
  sichtbarkeit: (ids: string[]) => anfrage<Record<string, Sichtbarkeit>>('POST', '/api/mappen/sichtbarkeit', { ids }),
  /** Erwähnen mit @ (#889): aktuelle Titel erwähnter Mappen, Vorschläge nach @, wo eine Mappe erwähnt ist. */
  verweise: (ids: string[]) => anfrage<Record<string, Verweis>>('POST', '/api/mappen/verweise', { ids }),
  erwaehnen: (suche: string) => anfrage<ErwaehnungsVorschlag[]>('GET', `/api/mappen/erwaehnen?suche=${encodeURIComponent(suche)}`),
  erwaehnungen: (id: string) => anfrage<ErwaehnungsUebersicht>('GET', `/api/mappen/${id}/erwaehnungen`),
  /** Eine Seite einer Sicht („eingang“, Sicht- oder Typ-Id; „link“ mit den Parametern eines sprechenden Links, #98). */
  seite: (
    sicht: string,
    von = 0,
    anzahl = 100,
    suche = '',
    { sortierung, volltext = false, notizen = false, link, eigene, gesamt }: SeitenWahl = {},
  ) =>
    anfrage<Seite>(
      'GET',
      `/api/mappen?${new URLSearchParams({
        sicht,
        ...(link !== undefined ? { link } : {}),
        ...(eigene ? { eigene: JSON.stringify(eigene) } : {}),
        von: String(von),
        anzahl: String(anzahl),
        ...(suche ? { suche } : {}),
        ...(suche && volltext ? { volltext: 'true' } : {}),
        ...(suche && notizen ? { notizen: 'true' } : {}),
        // Beim Blättern (#740): die Zahl vom ersten Blatt – der Server zählt dann nicht noch einmal.
        ...(gesamt !== undefined && von > 0 ? { gesamt: String(gesamt) } : {}),
        ...(sortierung ? { sortierung: sortierung.spalte, absteigend: String(sortierung.absteigend) } : {}),
      })}`,
    ),
  /** Zeilen einer Tabelle an einer Mappe (#1030): je 50, nur lesbare Mappen; sortiert wie die Trefferliste des anderen Typs. `verborgen` (#1208): nur die Zahl der nicht lesbaren. */
  tabelle: (mappeId: string, feld: string, von = 0, sortierung?: Sortierung | null, gesamt?: number) =>
    anfrage<{ typId: string; spalten: string[]; gesamt: number; verborgen: number; von: number; mappen: Mappe[]; bezuege: Bezuege }>(
      'GET',
      `/api/mappen/${mappeId}/tabelle/${encodeURIComponent(feld)}?${new URLSearchParams({
        von: String(von),
        ...(gesamt !== undefined && von > 0 ? { gesamt: String(gesamt) } : {}),
        ...(sortierung ? { sortierung: sortierung.spalte, absteigend: String(sortierung.absteigend) } : {}),
      })}`,
    ),
  /** Alle Treffer einer Sicht als Ids (#149) – mit derselben Suche wie die Liste. */
  auswahl: (sicht: string, suche = '', volltext = false, notizen = false, link?: string) =>
    anfrage<{ ids: string[]; gesamt: number }>(
      'GET',
      `/api/mappen/auswahl?${new URLSearchParams({
        sicht,
        ...(link !== undefined ? { link } : {}),
        ...(suche ? { suche } : {}),
        ...(suche && volltext ? { volltext: 'true' } : {}),
        ...(suche && notizen ? { notizen: 'true' } : {}),
      })}`,
    ),
  /** Mehrere Mappen löschen (#150); probe = nur zählen. */
  mappenLoeschen: (ids: string[], probe = false, anlass?: LoeschAnlass) =>
    anfrage<{ mappen: number; dokumente: number; geloescht: number; ausgelassen: Array<{ id: string; titel: string; grund: string }> }>(
      'POST',
      '/api/mappen/loeschen',
      { ids, probe, ...grundAus(anlass) },
    ),
  /** Stand der Ablage (#919): ein Fingerabdruck ohne Inhalt; ändert er sich, lädt die Oberfläche Zahlen und Startseite neu. */
  ablageStand: () => stilleAnfrage<{ stand: string }>('/api/ablage/stand').then((x) => x.stand),
  /** Für die Seite „Mappe“ (#2653): je Gruppe nur die neuesten Verknüpfungen und ihre Zahl. */
  mappeKurz: (id: string) => anfrage<MappeDetails>('GET', `/api/mappen/${id}?verknuepft=neueste`),
  /** `voraus` (#2348): im Voraus geladen, noch nicht geöffnet – zählt nicht als „Zuletzt geöffnet“ oder gesehen. */
  mappe: (id: string, voraus = false) => anfrage<MappeDetails>('GET', `/api/mappen/${id}${voraus ? '?voraus=1' : ''}`),
  /** Kommt gleich an die Reihe (#2348): Der Server rechnet, was fehlt; `erkennen` false bei „Nichts von sich aus“. */
  vorbereiten: (id: string) => anfrage<{ erkennen: boolean }>('POST', `/api/mappen/${id}/vorbereiten`),
  /* Berechtigungen (#123–#127) */
  rechteVorschau: (id: string, werte: unknown) => anfrage<Rechte>('POST', `/api/mappen/${id}/rechte-vorschau`, { werte }),
  /** Verweisende Mappen eines Typs über ein Feld, die neuesten zuerst (Register „Verknüpfungen“, #75, #2653). */
  verweisende: (id: string, typ: string, feld: string, anzahl: number) =>
    anfrage<{ gesamt: number; mappen: Mappe[]; bezuege: Bezuege }>(
      'GET',
      `/api/mappen/${id}/verweisende?${new URLSearchParams({ typ, feld, anzahl: String(anzahl) })}`,
    ),
  /** Seite „Im Notfall“ einer Person (#2279). */
  notfall: (id: string) => anfrage<import('../../../shared/src/notfalluebersicht').NotfallUebersicht>('GET', `/api/mappen/${id}/notfall`),
  /** Land einer Mappe (#2641); null = das der Ablage. */
  land: (id: string, land: string | null) => anfrage<{ land: string | null }>('PUT', `/api/mappen/${id}/land`, { land }),
  favorit: (id: string, an: boolean) => anfrage<null>(an ? 'PUT' : 'DELETE', `/api/mappen/${id}/favorit`),
  favoritBenachrichtigen: (id: string, an: boolean) =>
    anfrage<{ benachrichtigen: boolean }>('PUT', `/api/mappen/${id}/favorit/benachrichtigen`, { an }),
  mappeAnlegen: (m: unknown) => anfrage<Mappe & { hinweis?: string }>('POST', '/api/mappen', m),
  mappeAendern: (id: string, m: unknown) => anfrage<Mappe & { hinweis?: string }>('PUT', `/api/mappen/${id}`, m),
  /** `nachfolge` (#2244, nur bei einer Rolle): wer ihre offenen Aufgaben und ihre neue Post bekommt. */
  mappeLoeschen: (id: string, anlass?: LoeschAnlass, nachfolge?: string) =>
    anfrage<null>('DELETE', `/api/mappen/${id}${anlassQuery(anlass)}`, nachfolge ? zielEingabe(nachfolge) : undefined),
  /** Mit allen verknüpften Mappen löschen (#424). */
  loeschVorschau: (id: string, tiefe: number) => anfrage<LoeschVorschau>('GET', `/api/mappen/${id}/loeschvorschau?tiefe=${tiefe}`),
  mitVerknuepftenLoeschen: (id: string, e: { tiefe: number; auswahl: Record<string, LoeschAktion>; grund?: string; grundText?: string }) =>
    anfrage<{
      vorgang: string;
      endgueltig: boolean;
      zahlen: LoeschPlan['zahlen'];
      loeschen: string[];
      erinnerung: { id: string; datum: string; text: string } | null;
    }>('POST', `/api/mappen/${id}/mit-verknuepften-loeschen`, e),
  vorgangWiederherstellen: (vorgang: string, werkbank = false) =>
    anfrage<{ mappen: number; verweiseWieder: number; verweiseEntfallen: number; startId: string | null }>(
      'POST',
      `/api/${werkbank ? 'werkbank/' : ''}papierkorb/vorgang/${vorgang}/wiederherstellen`,
    ),
  /* Papierkorb (#43): Ablage = eigener, Werkbank = alle */
  papierkorb: () => anfrage<PapierkorbEintrag[]>('GET', '/api/papierkorb'),
  papierkorbWerkbank: () =>
    anfrage<{ tage: number; historieTage: number; eintraege: PapierkorbEintrag[]; dokumente?: DokumentImKorb[] }>(
      'GET',
      '/api/werkbank/papierkorb',
    ),
  /** Einzelne Dokumente im Papierkorb (#344). */
  papierkorbDokumente: () => anfrage<DokumentImKorb[]>('GET', '/api/papierkorb/dokumente'),
  dokumentWiederherstellen: (id: string, werkbank = false) =>
    anfrage<{ dokument: Dokument; typId: string }>(
      'POST',
      `/api/${werkbank ? 'werkbank/' : ''}papierkorb/dokumente/${id}/wiederherstellen`,
    ),
  dokumentEndgueltig: (id: string, werkbank = false) =>
    anfrage<{ geloescht: number }>('DELETE', `/api/${werkbank ? 'werkbank/' : ''}papierkorb/dokumente/${id}`),
  papierkorbEintrag: (id: string, werkbank = false) =>
    anfrage<PapierkorbEintrag>('GET', `/api/${werkbank ? 'werkbank/' : ''}papierkorb/${id}`),
  wiederherstellen: (id: string, werkbank = false) =>
    anfrage<{ mappe: Mappe; verweiseEntfallen: number; hinweis?: string }>(
      'POST',
      `/api/${werkbank ? 'werkbank/' : ''}papierkorb/${id}/wiederherstellen`,
    ),
  endgueltigLoeschen: (id: string, werkbank = false) =>
    anfrage<{ geloescht: number }>('DELETE', `/api/${werkbank ? 'werkbank/' : ''}papierkorb/${id}`),
  papierkorbLeeren: (werkbank = false) => anfrage<{ geloescht: number }>('DELETE', `/api/${werkbank ? 'werkbank/' : ''}papierkorb`),
  /** Post auflösen (#936): `aufloesen` bei einer eben aus der Post angelegten Mappe; `hinweis`, wenn es beim Zuordnen blieb. */
  zuordnen: (
    postId: string,
    e: {
      ziel: string;
      register?: string;
      dokumente?: string[];
      kopieren?: boolean;
      aufloesen?: boolean;
      leerseiten?: LeerseitenWahl;
      originalEmail?: boolean;
      /** Dokument-Id → Name in der Zielmappe, ohne Endung (#2598). */
      namen?: Record<string, string>;
      /** Korrektur-Protokoll (#1676): vorgeschlagen → gewählt, nur Kennungen. */
      protokoll?: ProtokollEingabe;
      /** Aus Korrekturen lernen (#1681). */
      lernen?: {
        vorgeschlagen: { typId: string | null; sicherheit: number } | null;
        felder: Array<{ feld: string; wert: Wert }>;
        bestaetigt: string[];
      };
    },
  ) =>
    anfrage<{
      post: Mappe;
      ziel: Mappe;
      aufgeloest: boolean;
      papierkorb?: boolean;
      abgetrennt?: Mappe;
      hinweis?: string;
      /** Leerseiten (#997): so viele Seiten sind weggelassen. */ leerseiten?: number;
    }>('POST', `/api/mappen/${postId}/zuordnen`, e),
  /** Doppelte zusammenführen (#1554): Vorschau mit den Unterschieden, dann Zusammenführen mit der Wahl je Feld. */
  zusammenfuehrVorschau: (id: string, mit: string) =>
    anfrage<Zusammenfuehrvorschau>('GET', `/api/mappen/${id}/zusammenfuehren/${encodeURIComponent(mit)}`),
  zusammenfuehren: (id: string, e: { mit: string; felder: Record<string, 'bleibt' | 'geht'> }) =>
    anfrage<{ mappe: Mappe; dokumente: number; notizen: number; aufgaben: number; verweise: number }>(
      'POST',
      `/api/mappen/${id}/zusammenfuehren`,
      e,
    ),
  /** „Dokument übernehmen“ (#934): Abgleich mit vorhandenen Mappen, Folgedokumente abtrennen, Wörter mit Lage. */
  abgleich: (e: { dokumente: string[]; typ?: string }) =>
    anfrage<Abgleich & { bezuege: Bezuege; ohneText: string[]; typ?: TypFund | null }>('POST', '/api/abgleich', e),
  /** Passende Namen beim Zuordnen (#2598): Dokument-Id → Vorschlag ohne Endung. */
  dokumentnamen: (dokumente: string[]) => anfrage<{ namen: Record<string, string> }>('POST', '/api/dokumentnamen', { dokumente }),
  /** Stammdatenabgleich beim schnellen Zuordnen (#2176): andere IBAN, Anschrift … als die gewählte Mappe oder ihre verknüpften? */
  stammdaten: (zielId: string, dokumente: string[]) =>
    anfrage<Stammdatenhinweis[]>('POST', `/api/mappen/${zielId}/stammdaten`, { dokumente }),
  /** „Wohin gehört das?“ mehrstufig (#939): Pakete, Kern-Erkennung und Abgleich – ein Vorschlag mit Belegen. */
  klassifizieren: (e: { dokumente: string[] }) => anfrage<Klassifizierung & { bezuege: Bezuege }>('POST', '/api/klassifizieren', e),
  postAbtrennen: (postId: string, dokumente: string[]) =>
    anfrage<{ post: Mappe; neu: Mappe }>('POST', `/api/mappen/${postId}/abtrennen`, { dokumente }),
  /** Erkennung (#336): Vorschläge beim Zuordnen; neu = jetzt neu rechnen. */
  /** Fehlendes Paket (#1920): die Verwaltenden um ein Paket bitten, das zu dieser Post passt. */
  paketBitte: (postId: string, paket: string, typ: string) => anfrage<unknown>('POST', `/api/post/${postId}/paket-bitte`, { paket, typ }),
  erkennung: (postId: string, neu = false) => anfrage<PostErkennung>(neu ? 'POST' : 'GET', `/api/mappen/${postId}/erkennung`),
  // Text setzen (#1040): Vorlagen einer Mappe, Brief ablegen oder herunterladen.
  vorlagenFuer: (mappeId: string) => anfrage<VorlagenListe>('GET', `/api/mappen/${mappeId}/vorlagen`),
  /** `lauf`: Paket-Aktion mit dem Kern-Dialog (#1039) – nur Vorlagen dieses Pakets, Historie nennt das Paket. */
  textSetzen: (mappeId: string, dokumentId: string, register: string, lauf?: string) =>
    anfrage<TextGesetzt>('POST', `/api/mappen/${mappeId}/vorlagen/${dokumentId}/setzen`, {
      ziel: 'ablegen',
      register,
      ...(lauf ? { lauf } : {}),
    }),
  textHerunterladen: (mappeId: string, dokumentId: string, name: string, lauf?: string) =>
    speichereDatei(`/api/mappen/${mappeId}/vorlagen/${dokumentId}/setzen`, { ziel: 'herunterladen', ...(lauf ? { lauf } : {}) }, name),
  // Paket-Aktionen im Menü „Mappe“ (#1039): Angebot, Start, nächster Schritt, Abbrechen, Datei abholen; Schalter der Werkbank.
  paketAktionen: (mappeId: string) => anfrage<AktionenAnMappe>('GET', `/api/mappen/${mappeId}/paketaktionen`),
  paketAktionStarten: (mappeId: string, paket: string, aktion: string) =>
    anfrage<AktionsSchritt>('POST', `/api/mappen/${mappeId}/paketaktionen/${encodeURIComponent(paket)}/${encodeURIComponent(aktion)}`),
  emailMehrere: (e: {
    ids: string[];
    an: string;
    betreff: string;
    nachricht: string;
    angaben: boolean;
    dokumente: 'alle' | string[];
    mitAnlagen?: boolean;
    originalEmail?: boolean;
    stempel?: StempelWunsch | null;
    verkleinern?: KleinStufe | null;
    fassung?: 'archiv' | 'original';
  }) => anfrage<{ id: string; typId: string; mappen: number; anhaenge: number }>('POST', '/api/mappen/email', e),
  emailSenden: (
    mappeId: string,
    e: {
      an: string;
      betreff: string;
      nachricht: string;
      dokumente: string[];
      mitAnlagen?: boolean;
      originalEmail?: boolean;
      stempel?: StempelWunsch | null;
      verkleinern?: KleinStufe | null;
      fassung?: 'archiv' | 'original';
    },
  ) => anfrage<{ id: string; typId: string }>('POST', `/api/mappen/${mappeId}/email`, e),
  papierkorbTage: (e: { tage?: number; historieTage?: number }) =>
    anfrage<{ tage: number; geleert: number; historieTage: number }>('PUT', '/api/werkbank/papierkorb/einstellungen', e),
  /* Fristen und Erinnerungen (#129–#132) */
  /** Startseite (#334): zuletzt geöffnete Mappen und ob es schon eigene Mappen gibt. */
  startseite: () => anfrage<{ zuletzt: ZuletztGeoeffnet[]; leer: boolean; erstePost?: boolean }>('GET', '/api/startseite'),
  /** „Zuletzt geöffnet“ als Liste (#940): die letzten 25 lesbaren Mappen, neueste oben. */
  zuletztGeoeffnet: () => anfrage<ZuletztGeoeffnet[]>('GET', '/api/startseite/zuletzt'),
  /** Automatisierungsvorlage an einer Mappe anwenden (#1044): „Aufgabe vergeben“, „Erinnern“, Wiedervorlage … */
  ablaufAnwenden: (mappeId: string, vorlage: string, e: AblaufAntworten) =>
    anfrage<{ aufgaben: Aufgabe[]; ablauf: MappenAblauf | null; hinweis?: string }>('POST', `/api/mappen/${mappeId}/ablaeufe`, {
      ...e,
      vorlage,
    }),
  /** Vor dem Zuweisen (#798): Darf dieser Benutzer die Mappe lesen? */
  /** Darf eine Person oder jemand aus einer Rolle (#2244, dazu wie viele) die Mappe lesen? */
  darfLesen: (mappeId: string, id: string) =>
    anfrage<{ lesen: boolean; mitglieder?: number; lesend?: number }>('GET', `/api/mappen/${mappeId}/leserecht/${id}`),
  notizAnlegen: (mappeId: string, text: string) => anfrage<Notiz>('POST', `/api/mappen/${mappeId}/notizen`, { text }),
  notizAendern: (id: string, text: string) => anfrage<Notiz>('PUT', `/api/notizen/${id}`, { text }),
  /** Übersetzung anzeigen (#732): ein Abschnitt; den Text liest der Server selbst. */
  uebersetzung: (quelle: Uebersetzungsquelle, teil: number) => anfrage<Uebersetzt>('POST', '/api/uebersetzung', { quelle, teil }),
  notizLoeschen: (id: string) => anfrage<null>('DELETE', `/api/notizen/${id}`),
  /** #800: `register` – nur, was dieses Register „Historie“ zeigt; `max`/`vor` – seitenweise. */
  historie: (mappeId: string, o: { register?: string; max?: number; vor?: number } = {}) => {
    const q = new URLSearchParams();
    if (o.register) q.set('register', o.register);
    if (o.max) q.set('max', String(o.max));
    if (o.vor !== undefined) q.set('vor', String(o.vor));
    const qs = q.toString();
    return anfrage<Historieneintrag[]>('GET', `/api/mappen/${mappeId}/historie${qs ? `?${qs}` : ''}`);
  },
  /** Passwortfeld anzeigen (#46); steht im Protokoll. */
  passwortAnzeigen: (mappeId: string, feld: string) =>
    anfrage<{ wert: string }>('POST', `/api/mappen/${mappeId}/passwoerter/${encodeURIComponent(feld)}`),
  /** Auswahlfilter (#172, #173): welche gewählten Mappen passen zu den aktuellen Werten nicht? */
  auswahlPruefen: (typId: string, feldKey: string, ids: string[], werte: Werte) =>
    anfrage<{ unpassend: string[]; gruende: Record<string, string[]> }>('POST', '/api/mappen/auswahl-pruefen', {
      typId,
      feldKey,
      ids,
      werte,
    }),
  /** Folgt aus (#886): was aus den Quellen in `werte` folgt – je Feld die Mappe oder null. */
  /** Vorschläge in die verknüpfte Mappe (#1717): was sich am Ziel des Verweisfelds `feldKey` ändern würde. */
  uebernahme: (typId: string, feldKey: string, werte: Werte, mappe?: string) =>
    anfrage<UebernahmeVorschau>('POST', '/api/mappen/uebernahme', { typId, feldKey, werte, ...(mappe ? { mappe } : {}) }),
  /** Beim Auswählen übernehmen (#1037): Werte der Mappe `id` für die Felder, die das Verweisfeld `feldKey` vorbelegt. */
  vorbelegen: (typId: string, feldKey: string, id: string) =>
    anfrage<{ felder: Record<string, Wert>; titel: string; typId: string; bezuege: Bezuege }>('POST', '/api/mappen/vorbelegen', {
      typId,
      feldKey,
      id,
    }),
  folgen: (typId: string, werte: Werte) =>
    anfrage<{
      felder: Record<
        string,
        {
          quelle: string;
          wert: string | null;
          titel?: string;
          typId?: string;
          /** Aus Datum ableiten (#1648): keine passende Mappe – so ließe sie sich anlegen. */
          neu?: { typId: string; werte: Record<string, string | number> };
        }
      >;
    }>('POST', '/api/mappen/folgen', { typId, werte }),
  aehnlicheZurMappe: (id: string) =>
    anfrage<{ verfuegbar: boolean; berechnet: boolean; mappen: AehnlicheMappe[] }>('GET', `/api/mappen/${id}/aehnliche`),
  /** Baum über Verweise (#396, #424). */
  baum: (id: string, o: { tiefe?: number; richtungen?: string[]; max?: number; seitwaerts?: boolean } = {}) =>
    anfrage<Baum>(
      'GET',
      `/api/mappen/${id}/baum?${new URLSearchParams(
        Object.entries(o)
          .filter(([, v]) => v !== undefined)
          .map(([k, v]) => [k, Array.isArray(v) ? v.join(',') : String(v)]),
      )}`,
    ),
  /** Archivnummer (#345). */
  /** Ohne Treffer `null` statt 404 (#2209): Die Kopfsuche fragt jedes Wort mit Ziffer ab. */
  archivnummer: (nr: string) =>
    anfrage<{ dokument: Dokument; mappeId: string; typId: string; titel: string } | null>(
      'GET',
      `/api/archivnummern/${encodeURIComponent(nr)}?ohneTreffer=leer`,
    ),
  fotosAnMappe: (mappeId: string, e: { stapel: string[]; dokument?: string }) =>
    anfrage<{ dokument: Dokument; seiten: number }>('POST', `/api/mappen/${mappeId}/fotos`, e),
  async ladeHoch(mappeId: string, register: string, datei: File, gleicherName?: 'zaehler' | 'version' | 'ersetzen'): Promise<Hochgeladen> {
    const q = new URLSearchParams({
      register,
      name: datei.name,
      typ: datei.type || 'application/octet-stream',
      ...(gleicherName ? { gleicherName } : {}),
    });
    return sendeDatei(`/api/mappen/${mappeId}/dokumente?${q}`, datei) as Promise<Hochgeladen>;
  },
};
