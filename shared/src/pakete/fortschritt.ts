/** Woran eine Installation scheiterte, wie in der Antwort einer Anfrage. */
export interface LaufFehler {
  status: number;
  meldung: string;
  details?: unknown;
}

/**
 * Echter Stand einer laufenden Installation (#2622), wie ihn der Server meldet – nie geschätzt. Der Einrichtungsassistent,
 * der Ablauf in der Werkbank und die Demo-Daten zeigen ihn an, auch nach dem Neuladen der Seite.
 */
export interface PaketFortschritt {
  /** Kennung aus der Anfrage, die ihn begonnen hat. */
  lauf: string;
  art: 'pakete' | 'demodaten' | 'kennenlernen';
  laeuft: boolean;
  phase: 'pruefen' | 'laden' | 'installieren' | 'unterlagen';
  /** „Paket `nr` von `anzahl`“ bzw. „Unterlage `nr` von `anzahl`“. */
  nr: number;
  anzahl: number;
  /** Name des Pakets, um das es gerade geht. */
  name: string | null;
  /** Erledigte Schritte von `von` für den Balken; jedes Paket zählt einmal fürs Laden und einmal fürs Installieren. */
  fertig: number;
  von: number;
  /** So lange dauert das Laden oder Installieren von `name` schon. */
  sekunden: number;
  /** Nach dem Ende: dasselbe wie die Antwort der Anfrage – falls die verloren ging. */
  ergebnis?: unknown;
  /** Nach dem Ende im Hintergrund (#2646): Es ging gar nicht los oder brach ab, etwa weil eine Bestätigung fehlte. */
  fehler?: LaufFehler;
}

/** Ab hier sagt die Anzeige, dass es bei diesem Paket ungewöhnlich lange dauert. */
export const FORTSCHRITT_LANGE_S = 30;

/** Kennung eines Laufs, wie sie die Oberfläche mitschickt. */
export const LAUF_KENNUNG = /^[\w-]{8,40}$/;
