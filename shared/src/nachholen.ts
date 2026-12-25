/**
 * Nachholen nach dem Lockern von „Was Ablago darf“ (#2487): was dadurch neu möglich ist und was Ablago gleich erledigen
 * könnte. Gemeinsam für Server und Oberfläche.
 */
import { erlaubt, type Darf } from './darf';

const NACHHOL_ARTEN = ['fortsetzen', 'reparieren', 'pakete', 'texterkennung', 'post'] as const;
export type NachholArt = (typeof NACHHOL_ARTEN)[number];
export const istNachholArt = (x: unknown): x is NachholArt => (NACHHOL_ARTEN as readonly unknown[]).includes(x);

/** Ein Punkt der Liste: wie viele Briefe, Dokumente oder Pakete; bei Paketen auch, welche. */
export interface NachholPunkt {
  art: NachholArt;
  anzahl: number;
  namen?: string[];
}

/** Was aus einem Punkt wurde: wie viele erledigt bzw. angestoßen, und was nicht ging. */
export interface NachholErgebnis {
  anzahl: number;
  nicht: Array<{ name: string; grund: string }>;
}

/** Was Ablago mit diesen Antworten kann – je Eintrag ein kurzer Satz in der Karte. */
const KANN = {
  vorlagen: (d: Darf) => erlaubt(d.pakete, 'vorlagen'),
  lokal: (d: Darf) => erlaubt(d.pakete, 'lokal'),
  netz: (d: Darf) => erlaubt(d.pakete, 'netz'),
  vorlegen: (d: Darf) => d.selbst === 'vorschlag',
  erledigen: (d: Darf) => d.selbst === 'alles',
  holen: (d: Darf) => d.selbst === 'alles' && erlaubt(d.pakete, 'vorlagen'),
  abrufen: (d: Darf) => d.selbst === 'alles' && erlaubt(d.pakete, 'netz'),
} satisfies Record<string, (d: Darf) => boolean>;
export type Moeglich = keyof typeof KANN;

/** Was mit `neu` geht und mit `alt` nicht ging. „Vorlegen“ zählt nur als Schritt nach oben, nicht beim Senken. */
export const neuMoeglich = (alt: Darf, neu: Darf): Moeglich[] =>
  (Object.keys(KANN) as Moeglich[]).filter((k) => KANN[k](neu) && !KANN[k](alt) && !(k === 'vorlegen' && alt.selbst === 'alles'));
