/*
 * Form der IMAP-Verbindung und der gelesenen Mail (#1278, Schritt 5b; vorher in postfach.ts): für imap.ts, die Ablage
 * der Anhänge (postfach-anhaenge.ts) und die Messung externer Dienste (system/externmessung.ts), ohne postfach.ts
 * einzubinden – sonst entstünde ein Kreis über die Postfächer. Bindet selbst nichts ein.
 */

export type Verschluesselung = 'ssl' | 'starttls' | 'keine';

/** Zugangsdaten mit Klartext-Passwort bzw. Zugriffstoken (OAuth, #358), nur für die Verbindung. */
export interface Zugang {
  server: string;
  port: number;
  verschluesselung: Verschluesselung;
  benutzer: string;
  passwort: string;
  zugriffstoken?: string;
}

/** Kopfdaten einer Mail (#2495): genug für Filter und Probe, ohne die Mail herunterzuladen. Was der Server nicht nennt, fehlt. */
export interface MailKopf {
  uid: number;
  messageId?: string;
  betreff?: string;
  absenderName?: string;
  absenderAdresse?: string;
  /** Eingang beim Server. */
  datum?: Date;
  /** Hat Anhänge – nur mit `aufbau` gefragt. */
  anhang?: boolean;
}
export interface KopfAuswahl {
  /** Nur Mails ab diesem Kalendertag (JJJJ-MM-TT); grob, der Server zählt die Tage in seiner Zeitzone. */
  seit?: string | null;
  /** Auch den Aufbau lesen, um Anhänge zu erkennen. */
  aufbau?: boolean;
}

export interface ImapSitzung {
  uidValidity: string;
  /** Anzahl Mails im Ordner. */
  anzahl: number;
  /** Kopfdaten ab dieser UID, älteste zuerst; ändert nichts, auch nicht „gelesen“. */
  neue(abUid: number, o?: KopfAuswahl): Promise<MailKopf[]>;
  quelle(uid: number): Promise<Buffer>;
  verschiebe(uid: number, ordner: string): Promise<void>;
  gelesen(uid: number): Promise<void>;
  loesche(uid: number): Promise<void>;
  ordnerListe(): Promise<string[]>;
  /** Legt einen Ordner an (#2495); vorher prüfen, dass es ihn nicht gibt. */
  legeOrdnerAn(name: string): Promise<void>;
  schliessen(): Promise<void>;
  /** Bytes hin und zurück in dieser Sitzung (#565, Messung externer Dienste), soweit bekannt. */
  bytes?(): { hin: number; zurueck: number };
}
/** `bezug` (#2205): `postfach:<id>` – die Messung der externen Dienste merkt sich, zu welchem Postfach ein Fehler gehört. */
export type ImapVerbinder = (z: Zugang, ordner: string, bezug?: string) => Promise<ImapSitzung>;

export interface GeleseneMail {
  messageId?: string;
  betreff: string;
  datum: Date | null;
  absenderName: string;
  absenderAdresse: string;
  text: string;
  anhaenge: Array<{ name: string; mime: string; inhalt: Buffer; eingebettet: boolean }>;
}
export type MailLeser = (quelle: Buffer) => Promise<GeleseneMail>;
