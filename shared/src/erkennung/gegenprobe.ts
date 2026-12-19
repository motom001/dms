/**
 * Gegenprobe für einen Gesamtbetrag über die Summe der Posten (#2189). Rechnungen und Kostenaufstellungen führen Posten
 * und Zwischensummen untereinander: „92,81 · 1,19 · 12,80“ und „89,75 · 17,05“ ergeben beide 106,80. Liest die
 * Texterkennung den Gesamtbetrag falsch („106,90“), zeigt die Summe der Posten den richtigen.
 *
 * Bestätigt ist eine Summe, wenn mindestens zwei aufeinanderfolgende Beträge sie ergeben und sie entweder selbst als
 * Betrag im Text steht oder zwei verschiedene Folgen von Beträgen sie ergeben. Ohne solche Summen gibt es nichts zu
 * prüfen. Reine Funktionen, ohne Wörter wie „Summe“ – die Summe der Posten genügt.
 */
import { alleBetraege } from './angaben';

/** Rundung je Posten. */
const TOLERANZ = 0.011;
/** Höchstens so viele Beträge hintereinander bilden eine Summe. */
const FOLGE_MAX = 12;
/** Höchstens so viele Beträge des Texts werden verglichen (eine Seite einer Rechnung hat weit weniger). */
const BETRAEGE_MAX = 300;

/** Eine bestätigte Summe: Wert, die Posten (Stellen im Text) und – wenn sie dasteht – ihre Stelle im Text. */
export interface BestaetigteSumme {
  betrag: number;
  posten: number[];
  stelle?: { i: number; laenge: number };
}

/** Ergebnis der Gegenprobe für einen Betrag. */
export type Gegenprobe =
  /** Die Posten ergeben den Betrag. */
  | { art: 'passt' }
  /** Die Posten ergeben einen anderen Betrag, der sich nur in einer Ziffer unterscheidet – wohl verlesen. */
  | { art: 'verlesen'; betrag: number }
  /** Die Posten ergeben einen anderen Betrag – nachfragen. */
  | { art: 'anders'; betrag: number };

const gleich = (a: number, b: number) => Math.abs(a - b) <= TOLERANZ;
const cent = (n: number) => Math.round(n * 100);

/** Summen aus aufeinanderfolgenden Beträgen, die der Text bestätigt; größte zuerst. */
export function bestaetigteSummen(text: string): BestaetigteSumme[] {
  const b = alleBetraege(text)
    .filter((x) => x.wert.waehrung === 'EUR' && x.wert.betrag > 0)
    .slice(0, BETRAEGE_MAX);
  const folgen = new Map<number, Array<{ von: number; bis: number }>>();
  for (let von = 0; von < b.length; von++) {
    let summe = 0;
    for (let bis = von; bis < Math.min(b.length, von + FOLGE_MAX); bis++) {
      summe += b[bis].wert.betrag;
      if (bis === von) continue;
      const k = cent(summe);
      folgen.set(k, [...(folgen.get(k) ?? []), { von, bis }]);
    }
  }
  const erg: BestaetigteSumme[] = [];
  for (const [k, liste] of folgen) {
    const betrag = k / 100;
    // Die Summe steht als Betrag nach ihren Posten im Text (nicht als einer der Posten selbst).
    const steht = b.find((x, j) => gleich(x.wert.betrag, betrag) && liste.some((f) => j > f.bis));
    // Zwei Folgen, die sich nicht überschneiden (Posten und Zwischensummen).
    const zwei = liste.some((f) => liste.some((g) => g.von > f.bis));
    if (!steht && !zwei) continue;
    const f = liste[0];
    erg.push({
      betrag,
      posten: b.slice(f.von, f.bis + 1).map((x) => x.i),
      ...(steht ? { stelle: { i: steht.i, laenge: steht.laenge } } : {}),
    });
  }
  return erg.sort((x, y) => y.betrag - x.betrag);
}

/** Unterscheiden sich zwei Beträge in genau einer Ziffer („106,90“ statt „106,80“)? */
function eineZiffer(a: number, b: number): boolean {
  const [x, y] = [cent(a), cent(b)].map((n) => String(Math.abs(n)));
  if (x.length !== y.length) return false;
  let anders = 0;
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) anders++;
  return anders === 1;
}

/**
 * Gegenprobe für einen Gesamtbetrag (#2189): null, wenn der Text keine bestätigte Summe hat oder der Betrag einer der
 * Posten ist (dann ist wohl ein Posten gemeint, nicht der Gesamtbetrag).
 */
export function gegenprobeBetrag(text: string, betrag: number): Gegenprobe | null {
  const summen = bestaetigteSummen(text);
  if (!summen.length) return null;
  if (summen.some((s) => gleich(s.betrag, betrag))) return { art: 'passt' };
  const posten = alleBetraege(text).filter((x) => gleich(x.wert.betrag, betrag));
  if (posten.some((p) => summen.some((s) => s.posten.includes(p.i)))) return null;
  const verlesen = summen.find((s) => eineZiffer(s.betrag, betrag));
  if (verlesen) return { art: 'verlesen', betrag: verlesen.betrag };
  return { art: 'anders', betrag: summen[0].betrag };
}

/**
 * Ein Gesamtbetrag, den die Texterkennung verlesen hat (#2189): ein Betrag im Text, der sich in genau einer Ziffer von
 * einer bestätigten Summe unterscheidet, die selbst nicht dasteht. Wert ist die Summe, Stelle die des verlesenen Betrags.
 */
export function verleseneSumme(text: string): { betrag: number; stelle: { i: number; laenge: number } } | null {
  const b = alleBetraege(text);
  for (const s of bestaetigteSummen(text)) {
    if (s.stelle) continue;
    const x = b.find((y) => !s.posten.includes(y.i) && eineZiffer(s.betrag, y.wert.betrag));
    if (x) return { betrag: s.betrag, stelle: { i: x.i, laenge: x.laenge } };
  }
  return null;
}
