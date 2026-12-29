import type { BackupLocation } from '@basis-app/server/backup';

/**
 * Dateiformat einer Sicherung (#103), Version 1. Der Baustein aus basis-app schreibt und liest es mit den Namen aus
 * `sicherung-dateiformat.ts` (#2556); `sicherung-lesen.ts` liest damit einzelne Teile.
 *
 *   "DMS-SICHERUNG 1\n"           16 Byte, lesbar beim Öffnen der Datei
 *   u32 Länge + Kopf (JSON)        Verfahren, Fingerabdruck des Schlüssels, Nonce – unverschlüsselt,
 *                                  aber als „zusätzliche Daten“ mit geprüft (AAD)
 *   Geheimtext                     AES-256-GCM über gzip über die Einträge
 *   16 Byte Prüfwert (GCM-Tag)     erst am Ende prüfbar: wer liest, übernimmt nichts vorher
 *
 * Einträge (nach Entschlüsseln und Entpacken), nacheinander:
 *   u8 Art + u32 Länge + Kopf (JSON) + Stücke (u32 Länge + Bytes)… + u32 0
 *   Art M = Inhaltsangabe, T = Tabelle (COPY-Text), D = Datei, E = Ende
 * So lassen sich beliebig große Tabellen und Dateien streamen, ohne vorher ihre Größe zu kennen.
 *
 * Grenze: AES-GCM mit einer einzigen Nonce je Datei verschlüsselt höchstens rund 64 GB (2^32 Blöcke zu 16 Byte) –
 * für einen Haushalt kein Thema, eine größere Sicherung bräuchte ein neues Format (Hinweis der Sicherheit, #585).
 */

export const MAGIE = Buffer.from('DMS-SICHERUNG 1\n', 'latin1');
export const FORMAT = 1;
export const ZWECK = 'dms-sicherung';
/**
 * Beschreibung der Schlüsselableitung im Kopf (Feld `ableitung`). Fest im Code (#1264): Der Kopf steht in den
 * zusätzlichen Daten der Verschlüsselung (AAD). Früher kam der Text aus den Sprachdateien (deutsch bzw. englisch) –
 * solche Sicherungen bleiben lesbar, denn beim Lesen zählt der Kopf, wie er in der Datei steht; der Wert wird nicht
 * verglichen.
 */
export const ABLEITUNG = `HKDF-SHA256 „${ZWECK}“ aus dem Schlüssel der Werkbank`;

/**
 * Wo eine Sicherung liegt: als eigene Datei (Pfad) oder als Bereich einer anderen Datei – die unveränderte Sicherung in
 * ihrer ZIP-Hülle (#1721), unkomprimiert und damit am Stück. Gelesen wird dann nur dieser Bereich.
 */
export type Ort = string | { pfad: string; start: number; groesse: number };
export const alsStelle = (o: Ort): BackupLocation => (typeof o === 'string' ? o : { path: o.pfad, start: o.start, size: o.groesse });
