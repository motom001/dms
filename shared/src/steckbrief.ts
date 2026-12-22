/** Angaben eines Steckbriefs (#2331); geprüft und verglichen wird in steckbriefe.ts. */

/** Ein Steckbrief, wie Ablago ihn am installierten Paket speichert. */
export interface Steckbrief {
  schluessel: string;
  /** Name des Standardbriefs („Rentenbescheid“). */
  name: string;
  /** Schlüssel eines Mappentyps dieses Pakets. */
  typ: string;
  /** Titel des Briefs, genau so geschrieben; einer muss als Überschrift auf der ersten Seite stehen. */
  titel: string[];
  /** Wer den Brief schickt; einer muss im Text stehen. Fehlt, wenn jede Gemeinde ihn schicken kann. */
  aussteller?: string[];
  /** Typische Formulierungen und Feldnamen des Briefs. */
  merkmale: string[];
  /** So viele Merkmale müssen im Text stehen. */
  mindestens: number;
  /** Steht eine davon im Text, passt der Steckbrief nicht. */
  ohne?: string[];
  /** Feste Werte für Auswahlfelder des Mappentyps (`art: Rente`). */
  werte?: Record<string, string>;
  /** Je Feld die Wörter, hinter denen der Wert steht (`betrag: [Monatlicher Zahlbetrag]`). */
  woerter?: Record<string, string[]>;
  /** Felder, die leer bleiben: Im Brief stehen mehrere Werte (bisheriger und neuer Betrag), der falsche wäre schlimmer als keiner. */
  offen?: string[];
}
