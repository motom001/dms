/** Schnittstelle (#1234): Einrichtung und Anbindung: Assistent, Datenbank, Neustart, Lasttest, Beispieldaten, Wiederherstellen. */
import type { LasttestStand } from '../../../shared/src/lasttest';
import type { LasttestStandMitAblauf } from '../../../shared/src/lasttestablauf';
import type { AblaufEingabe, AblaufPlan, InstalliertesPaket, Katalog, KatalogStufen } from '../../../shared/src/pakete';
import type { PaketeGrenze } from '../../../shared/src/darf';
import type { DateiFehler, Einrichtungsplan, Planprobleme } from '../../../shared/src/einrichtungsplan';
import { anfrage, sendeDatei } from './anfrage';
import type { AnbindungAnsicht } from './konto';
import type { PaketVorschau } from './pakete';

export interface AnbindungEingabe {
  host: string;
  port: number;
  datenbank: string;
  benutzer: string;
  passwort: string;
}
export type AnbindungPruefung =
  | { ok: true; postgres: string; eingerichtet: boolean; benutzer: number }
  | {
      ok: false;
      art: 'nicht_erreichbar' | 'anmeldung' | 'datenbank_fehlt' | 'sonst';
      text: string;
      anlegenMoeglich?: boolean;
      technisch: string;
    };
export type EinrichtungSchritt = 'schluessel' | 'pakete' | 'optional' | 'fertig';
export interface EinrichtungStand {
  offen: boolean;
  erledigt: EinrichtungSchritt[];
  uebersprungen: EinrichtungSchritt[];
  mandant: string | null;
}
export interface AnbindungStand {
  anbindung: AnbindungAnsicht;
  datei: string;
  umgebung: 'fehlt' | 'gleich' | 'abweichend';
  neustartNoetig: boolean;
  /** dms-komplett (#208) */ imContainer?: boolean;
  /** #943: /data/postgres ohne Volume */ ohneVolume?: boolean;
}
/** Sicherungen (#103–#105). */
export interface SicherungsMeta {
  format: number;
  datei: string;
  haushaltId: string;
  umgebung: { dms: string; datenbankStand: string | null; postgres: string; node: string; system: string; architektur: string };
  art: 'manuell' | 'automatisch' | 'vor-wiederherstellung';
  ausgeloestVon: string;
  beginn: string;
  ende: string;
  dauerSekunden: number;
  anzahl: { mappen: number; dokumente: number; benutzer: number; dateien: number; tabellen: number };
  groessen: { datenbankBytes: number; dateienBytes: number; sicherungBytes: number };
  verschluesselung: { verfahren: string; fingerabdruck: string };
  sha256: string;
  migrationen: string[];
  /** „Wozu?“ (#1529) einer Sicherung von Hand. */
  wozu?: string;
  /** Vom Zeitplan nachgeholt (#1531). */
  nachgeholt?: boolean;
}
/** Sicherung außer Haus (#585): schlanke Metadaten (vom Ziel) und Stand der Kopie je Paket. */
export interface SicherungSchlank {
  format: number;
  schlank: true;
  datei: string;
  groesse: number;
  sha256: string;
  beginn: string;
  verschluesselung: { verfahren: string; fingerabdruck: string };
}
/** Wiederherstellen (#107) und Probe (#109). */
/** Eine Sicherung zur Auswahl; `huelle` (#1721): Sie liegt in einer ZIP im Sicherungsordner – oder lässt sich daraus nicht einspielen. */
/** Stand beim Hochladen einer Sicherung (#2270): ab `versatz` schickt die Oberfläche weiter. */
export interface WhHochladestand {
  datei: string;
  versatz: number;
  groesse: number;
}
export interface WhSicherung {
  name: string;
  bytes: number;
  meta: SicherungsMeta | null;
  schlank?: SicherungSchlank;
  huelle?: { zip: string; problem?: string };
}
/** Lauf einer Wiederherstellung oder Probe (#1278, Schritt 5: vorher in betrieb.ts, das ihn für die Probe nutzt). */
export interface WhLauf {
  art: 'wiederherstellung' | 'probe';
  sicherung: string;
  von: string;
  status: 'laeuft' | 'fertig' | 'fehler' | 'neustart';
  schritte: WhSchritt[];
  bytes: number;
  gesamt: number;
  gestartet: string;
  beendet?: string;
  fehler?: string;
  /** Probe (#1383): alle Schritte erledigt, nur das Ergebnis ließ sich nicht speichern (Grund in `fehler`). */
  ergebnisNichtGespeichert?: boolean;
  /** #1530: Die Sicherung des jetzigen Stands davor ist gescheitert. */
  vorherGescheitert?: boolean;
  /** #1530: ohne Sicherung des jetzigen Stands (abgewählt). */
  ohneVorher?: boolean;
}

export interface WhSchritt {
  name: string;
  status: 'offen' | 'laeuft' | 'ok' | 'fehler' | 'hinweis' | 'ausgelassen';
  info?: string;
}
export interface WhAbschluss {
  am: string;
  sicherung: string;
  von: string;
  schritte: WhSchritt[];
  hinweise: string[];
}
export interface WhAbgleich {
  name: string;
  meta: SicherungsMeta;
  vergleich: Array<{ was: string; damals: string; heute: string; urteil: 'gleich' | 'ok' | 'hinweis' | 'fehler'; info?: string }>;
  probleme: string[];
  hinweise: string[];
  schluesselNoetig: boolean;
  /** #1721: Platz zum Einspielen – gebraucht (Dateien und Datenbank entpackt, mit Puffer) und frei neben den Dateien. */
  platz?: { benoetigt: number; frei: number | null; reicht: boolean };
  /** #1530, nur im laufenden System: geschätzte Größe der Sicherung davor und ob der Platz voraussichtlich reicht. */
  vorher?: { reicht: boolean; frei: number | null; geschaetzt: number; mindest: number } | null;
}
export type Verbindung = 'starttls' | 'ssl' | 'keine';
/** Server zur Adresse (#813); `gefragt`: wen Ablago dafür gefragt hat. */
export interface MailSuche {
  domain: string;
  gefragt: string[];
  fund: {
    host: string;
    port: number;
    verbindung: Verbindung;
    quelle: 'liste' | 'dns' | 'mx' | 'autoconfig' | 'hoster' | 'mxserver' | 'thunderbird';
    anbieter: string | null;
    benutzer: 'adresse' | 'lokalteil';
    /** Domain eines fremden Betreibers (#2500); null = eigene Domain oder bekannter Anbieter. */
    bei: string | null;
  } | null;
  /** Antwortet der gefundene Server auf seinem Port (#2532)? Fehlt ohne Netzaufruf und bei Adressen im eigenen Netz. */
  probe?: { ok: boolean; meldung: string; technisch?: string };
  /** Nicht in der eingebauten Liste, im Netz noch nicht gesucht (#2500). */
  frage?: true;
}

export const einrichtungApi = {
  /* Lasttest-Modus (#612) */
  lasttest: () => anfrage<LasttestStandMitAblauf>('GET', '/api/lasttest'),
  lasttestAngaben: (angaben: Partial<LasttestStand['angaben']>) => anfrage<LasttestStand>('POST', '/api/lasttest/angaben', angaben),
  lasttestBeenden: () => anfrage<{ ok: true }>('POST', '/api/lasttest/beenden', {}),
  /* Einrichtungsassistent (#119) */
  /** Code prüfen; im Zeitfenster mit dem Ausweis für diese Browser-Sitzung (#2265). */
  einrichtungCode: () => anfrage<{ ok: true; sitzung?: string }>('POST', '/api/einrichtung/code'),
  einrichtungDbPruefen: (anbindung: AnbindungEingabe) =>
    anfrage<AnbindungPruefung>('POST', '/api/einrichtung/datenbank/pruefen', { anbindung }),
  einrichtungDbAnlegen: (anbindung: AnbindungEingabe) =>
    anfrage<AnbindungPruefung>('POST', '/api/einrichtung/datenbank/anlegen', { anbindung }),
  einrichtungDbUebernehmen: (anbindung: AnbindungEingabe) =>
    anfrage<{ ok: true }>('POST', '/api/einrichtung/datenbank/uebernehmen', { anbindung }),
  // Sammeln vor „Jetzt einrichten“ (#804) und Konfigurationsdatei (#806) – mit Einrichtungscode.
  einrichtungPruefen: (plan: Einrichtungsplan, passwort?: string) =>
    anfrage<{ probleme: Planprobleme }>('POST', '/api/einrichtung/pruefen', { plan, passwort }),
  einrichtungDateiLesen: (text: string) =>
    anfrage<{ plan: Einrichtungsplan | null; fehler: DateiFehler[]; hinweise: string[] }>('POST', '/api/einrichtung/datei/lesen', { text }),
  einrichtungDateiSchreiben: (plan: Einrichtungsplan) =>
    anfrage<{ text: string; name: string }>('POST', '/api/einrichtung/datei/schreiben', { plan }),
  einrichtungPakete: () => anfrage<{ installiert: InstalliertesPaket[]; dms: string; land: string }>('GET', '/api/einrichtung/pakete'),
  einrichtungPaketKatalog: () =>
    anfrage<{ kataloge: Array<{ url: string; offiziell: boolean; katalog: Katalog | null; fehler: string | null }>; abgerufen: string }>(
      'POST',
      '/api/einrichtung/pakete/katalog',
      {},
    ),
  /**
   * `darf`: Antwort auf „Welche Pakete darf Ablago nutzen?“ aus dem Assistenten (#1591), `land`: das dort gewählte Land
   * (#2446) – der Server plant damit.
   */
  einrichtungPaketPlan: (e: AblaufEingabe, darf?: PaketeGrenze, land?: string) =>
    anfrage<AblaufPlan<PaketVorschau>>('POST', '/api/einrichtung/pakete/plan', {
      pakete: e.pakete ?? [],
      ...(darf ? { darf } : {}),
      ...(land ? { land } : {}),
    }),
  /** Pakete des offiziellen Katalogs nach „Was Ablago darf“ eingeordnet (#1566). */
  einrichtungPaketStufen: (darf: PaketeGrenze) => anfrage<KatalogStufen>('POST', '/api/einrichtung/pakete/stufen', { darf }),
  /** Server zur Adresse im Netz finden (#813) im Assistenten, bevor es einen Administrator gibt; erst nach einem Ja (#2500). */
  einrichtungMailFinden: (email: string, thunderbird = false) =>
    anfrage<MailSuche>('POST', '/api/einrichtung/mail/finden', { email, nachfragen: true, thunderbird }),
  einrichtungStand: () => anfrage<EinrichtungStand>('GET', '/api/werkbank/einrichtung'),
  einrichtungSchritt: (schritt: EinrichtungSchritt, uebersprungen = false) =>
    anfrage<EinrichtungStand>('POST', '/api/werkbank/einrichtung/schritt', { schritt, uebersprungen }),
  /** Ablago am PC (#2484): Sprache, Name der Ablage und eigener Name – Ablage und Konto gibt es dort schon. */
  einrichtungAmPc: (e: { sprache: string; mandant?: string; name?: string }) =>
    anfrage<{ ok: true }>('POST', '/api/werkbank/einrichtung/pc', e),
  anbindung: () => anfrage<AnbindungStand>('GET', '/api/werkbank/anbindung'),
  anbindungPruefen: (anbindung: AnbindungEingabe) => anfrage<AnbindungPruefung>('POST', '/api/werkbank/anbindung/pruefen', { anbindung }),
  anbindungSpeichern: (anbindung: AnbindungEingabe, leerBestaetigt = false) =>
    anfrage<AnbindungStand>('PUT', '/api/werkbank/anbindung', { anbindung, leerBestaetigt }),
  neustart: () => anfrage<null>('POST', '/api/werkbank/neustart'),
  whStatus: () => anfrage<{ lauf: WhLauf | null; abschluss: WhAbschluss | null }>('GET', '/api/wiederherstellung/status'),
  whAbschlussGesehen: () => anfrage<null>('POST', '/api/wiederherstellung/abschluss-gesehen'),
  whSicherungen: () =>
    anfrage<{
      art: 'frisch' | 'laufend';
      ordner: string;
      liste: WhSicherung[];
    }>('GET', '/api/wiederherstellung/sicherungen'),
  whAbgleich: (name: string, schluessel?: string) =>
    anfrage<WhAbgleich>('POST', '/api/wiederherstellung/abgleich', { name, ...(schluessel ? { schluessel } : {}) }),
  whStart: (d: { name: string; schluessel?: string; bestaetigt?: boolean; vorherSichern?: boolean }) =>
    anfrage<WhLauf>('POST', '/api/wiederherstellung/start', d),
  // Sicherung im Browser hochladen (#2270): beginnen (oder fortsetzen), Stücke bis 8 MB, abschließen, verwerfen.
  whHochladen: (datei: string, groesse: number) => anfrage<WhHochladestand>('POST', '/api/wiederherstellung/hochladen', { datei, groesse }),
  whHochladenStueck: (datei: string, versatz: number, stueck: Blob, sha256?: string) =>
    sendeDatei(
      `/api/wiederherstellung/hochladen/${encodeURIComponent(datei)}?versatz=${versatz}`,
      stueck,
      'PUT',
      sha256 ? { 'x-dms-sha256': sha256 } : {},
    ) as Promise<WhHochladestand>,
  whHochladenFertig: (datei: string) =>
    anfrage<{ datei: string; sha256: string }>('POST', `/api/wiederherstellung/hochladen/${encodeURIComponent(datei)}/fertig`),
  whHochladenVerwerfen: (datei: string) => anfrage<null>('DELETE', `/api/wiederherstellung/hochladen/${encodeURIComponent(datei)}`),
};
