/**
 * Lese-Ansicht einer E-Mail unter „Original“ (#1322): Kopf, Text und Liste der Anhänge einer `.eml`.
 * Nur Text: HTML-Mails zeigt Ablago als Text, ohne Skripte, Bilder oder andere externe Inhalte.
 */
export interface MailAnsicht {
  betreff: string;
  /** „Name <adresse>“ bzw. nur die Adresse. */
  von: string[];
  an: string[];
  cc: string[];
  /** ISO-Zeitpunkt oder null, wenn die Mail keinen lesbaren hat. */
  datum: string | null;
  text: string;
  /** Text war länger als {@link MAILTEXT_MAX} Zeichen und ist abgeschnitten. */
  gekuerzt: boolean;
  anhaenge: Array<{ name: string; mime: string; groesse: number }>;
}

/** So viele Zeichen Text zeigt die Lese-Ansicht höchstens; den Rest gibt es mit „Original herunterladen“. */
export const MAILTEXT_MAX = 200_000;
