import type { CSSProperties } from 'react';

/** Rand um das Ziel und Mindestgröße der Hervorhebung (#1738): Ein kleines Ziel wie das Logo soll man sofort finden. */
const LICHT_RAND = 12;
const LICHT_MIN = 64;
/**
 * Klein ist ein Ziel bis zu dieser Höhe und Breite (Logo mit dem Namen der Ablage, etwa „Familie Beispiel“, Knopf im Kopf): Ort sichtbar auf der Karte. Beide
 * wachsen mit der gewählten Schriftgröße (#1737, `--skala`), sonst wäre das Logo bei „Groß“ nicht mehr klein.
 */
const KLEIN_HOCH = 48;
const KLEIN_BREIT = 280;
/** Bis zu dieser Breite ist ein kleines Ziel ein Symbol: Die Hervorhebung wird ein Kreis statt einer Pille. */
const SYMBOL_BREIT = 48;

/**
 * Lage der Hervorhebung (#1738): das Ziel plus Rand, mindestens 64 × 64 px, um die Mitte des Ziels. Kleine Ziele sind
 * rund (`klein`, entdecken.css): ein Kreis um ein Symbol, eine Pille um Logo und Schriftzug.
 */
export function lichtFuer(
  r: { left: number; top: number; width: number; height: number },
  skala = 1,
): { lage: CSSProperties; klein: boolean } {
  const klein = r.height <= KLEIN_HOCH * skala && r.width <= KLEIN_BREIT * skala;
  let w = Math.max(r.width + LICHT_RAND * 2, LICHT_MIN);
  let h = Math.max(r.height + LICHT_RAND * 2, LICHT_MIN);
  if (klein && r.width <= SYMBOL_BREIT * skala) w = h = Math.max(w, h);
  return {
    lage: { left: r.left + r.width / 2 - w / 2, top: r.top + r.height / 2 - h / 2, width: w, height: h },
    klein,
  };
}
