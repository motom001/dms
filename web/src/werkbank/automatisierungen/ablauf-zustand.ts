import { duplicateCard, insertCard, moveCard, removeCard, type CardLanes, type CardPlace } from '@basis-app/rules';
import {
  automatisierungsProblemOrte,
  type AutomatisierungDaten,
  type DannKarte,
  type Kontextdaten,
  type UndKarte,
} from '../../../../shared/src/automatisierung';
import { kopie, neueId } from './hilfen';

/**
 * Karten eines Ablaufs einfügen, verschieben, duplizieren und entfernen (#2310). Der Ablauf hat die Bereiche `und`,
 * `dann` und `sonst`, dazu je Gruppe in „Und“ einen eigenen: `und.<Stelle der Gruppe>`. Reine Funktionen ohne React.
 */

type Karte = UndKarte | DannKarte;
type Gruppe = Extract<UndKarte, { art: 'gruppe' }>;
type Bereiche = CardLanes<Karte>;

export const gruppenBereich = (i: number) => `und.${i}`;
export const istUnd = (bereich: string) => bereich === 'und' || bereich.startsWith('und.');

const bereicheVon = (e: AutomatisierungDaten): Bereiche => ({
  und: e.und.karten,
  ...Object.fromEntries(e.und.karten.flatMap((u, i) => (u.art === 'gruppe' ? [[gruppenBereich(i), u.karten]] : []))),
  dann: e.dann,
  sonst: e.sonst,
});

/** Setzt den Ablauf wieder zusammen: Jede Gruppe bekommt ihre Karten zurück, auch wenn sie selbst verrückt ist. */
function zusammen<E extends AutomatisierungDaten>(e: E, b: Bereiche): E {
  const inhalt = new Map<Karte, string>(e.und.karten.flatMap((u, i) => (u.art === 'gruppe' ? [[u, gruppenBereich(i)] as const] : [])));
  const karten = (b.und as UndKarte[]).map((u): UndKarte => {
    const bereich = inhalt.get(u);
    return bereich ? { ...(u as Gruppe), karten: b[bereich] as UndKarte[] } : u;
  });
  return { ...e, und: { ...e.und, karten }, dann: b.dann as DannKarte[], sonst: b.sonst as DannKarte[] };
}

export const fuegeEin = <E extends AutomatisierungDaten>(e: E, bereich: string, karte: Karte): E =>
  zusammen(e, insertCard(bereicheVon(e), { lane: bereich, index: Infinity }, karte));

export const entferne = <E extends AutomatisierungDaten>(e: E, stelle: CardPlace): E => zusammen(e, removeCard(bereicheVon(e), stelle));

/** Die Kopie bekommt eine eigene Kennung (Und-Karten haben keine). */
export const dupliziere = <E extends AutomatisierungDaten>(e: E, stelle: CardPlace): E =>
  zusammen(
    e,
    duplicateCard(bereicheVon(e), stelle, (c) => ('id' in c ? { ...kopie(c), id: neueId() } : kopie(c))),
  );

/** Verschiebt eine Karte; `stelle` ist ihr Platz danach (eine Gruppe rückt nach, wenn vor ihr eine Karte wegfällt). */
export function verschiebe<E extends AutomatisierungDaten>(e: E, von: CardPlace, nach: CardPlace): { e: E; stelle: CardPlace } {
  const b = moveCard(bereicheVon(e), von, nach);
  const gruppe = nach.lane.startsWith('und.') ? e.und.karten[Number(nach.lane.slice(4))] : undefined;
  const stelle = gruppe ? { ...nach, lane: gruppenBereich((b.und as UndKarte[]).indexOf(gruppe)) } : nach;
  return { e: zusammen(e, b), stelle };
}

/** Ersetzt die Karte an einer Stelle durch ihre geänderte Fassung. */
export function ersetze<E extends AutomatisierungDaten>(e: E, stelle: CardPlace, karte: Karte): E {
  const b = bereicheVon(e);
  return zusammen(ersetzeGruppe(e, stelle, karte), { ...b, [stelle.lane]: b[stelle.lane].map((c, i) => (i === stelle.index ? karte : c)) });
}
/** Eine geänderte Gruppe ist ein neues Objekt – `zusammen` erkennt sie sonst nicht wieder. */
const ersetzeGruppe = <E extends AutomatisierungDaten>(e: E, stelle: CardPlace, karte: Karte): E =>
  stelle.lane === 'und'
    ? { ...e, und: { ...e.und, karten: e.und.karten.map((u, i) => (i === stelle.index ? (karte as UndKarte) : u)) } }
    : e;

/** Was an der Wenn-Karte allein nicht stimmt – ohne Bedingungen und mit einer Dann-Karte, die immer passt. */
const nurWenn = (e: AutomatisierungDaten): AutomatisierungDaten => ({
  ...e,
  name: 'x',
  und: { modus: 'alle', karten: [] },
  dann: [{ id: 'x', art: 'stopp' }],
  sonst: [],
});
const texte = (e: AutomatisierungDaten, k: Kontextdaten) => new Set(automatisierungsProblemOrte(e, k).map((x) => x.text));

export const wennProblem = (e: AutomatisierungDaten, k: Kontextdaten) => [...texte(nurWenn(e), k)].join(' ');

/** Probleme einer einzelnen Karte: was dazukommt, wenn der Ablauf nur aus dem Auslöser und ihr besteht. */
export function kartenProblem(e: AutomatisierungDaten, k: Kontextdaten, karte: { und: UndKarte } | { dann: DannKarte }): string {
  const leer = nurWenn(e);
  const ohne = texte(leer, k);
  const mit = texte('und' in karte ? { ...leer, und: { modus: 'alle', karten: [karte.und] } } : { ...leer, dann: [karte.dann] }, k);
  return [...mit].filter((x) => !ohne.has(x)).join(' ');
}
