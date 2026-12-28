/**
 * Gegenseite (#2654): die andere Partei einer Mappe – bei einer eingehenden Rechnung der Aussteller, bei einer eigenen der
 * Empfänger. Ein Verweisfeld (der Aussteller) nennt unter `gegenseite` das Verweisfeld des Empfängers; damit gibt es im
 * Titel den Platzhalter `{gegenseite}` und in Trefferlisten die Spalte `_gegenseite`.
 *
 * Regel: Gehört der Aussteller nicht zu uns, ist er es. Gehört er zu uns, ist es der Empfänger – leer, solange keiner
 * eingetragen ist. Gehören beide zu uns, bleibt es der Aussteller. Wer zu uns gehört, weiß der Aufrufer (`istEigen`):
 * eigene Organisationen und Personen mit einem Konto (server/src/kern/eigene.ts).
 *
 * Reine Funktionen für Server, Oberfläche und Tests; ohne Laufzeit-Abhängigkeit auf model/ (das diese Datei nutzt).
 */
import type { Feld, Mappentyp, Wert, Werte } from './model/basis';
import { t } from './texte';

/** Ab dieser Version kennt Ablago `gegenseite` am Feld, `{gegenseite}` im Titel und die Spalte `_gegenseite`. */
export const DMS_GEGENSEITE_AB = '0.359.0';

/** Platzhalter in der Titel-Vorlage; ein Feld mit dieser Kennung geht vor. */
export const GEGENSEITE = 'gegenseite';
/** Spalte in Trefferlisten. */
export const GEGENSEITE_SPALTE = '_gegenseite';

type MitFeldern = Pick<Mappentyp, 'felder'>;
export type IstEigen = (id: string) => boolean;

/** Aussteller und Empfänger des Typs: das erste Verweisfeld mit `gegenseite`, dessen Gegenfeld auch ein Verweis ist. */
export function gegenseiteFelder(typ: MitFeldern | undefined): { aussteller: Feld; empfaenger: Feld } | undefined {
  for (const f of typ?.felder ?? []) {
    if (f.typ !== 'referenz' || !f.gegenseite || f.gegenseite === f.key) continue;
    const empfaenger = typ!.felder.find((x) => x.key === f.gegenseite && x.typ === 'referenz');
    if (empfaenger) return { aussteller: f, empfaenger };
  }
  return undefined;
}

const ids = (w: Wert | undefined): string[] => (Array.isArray(w) ? w : [w]).filter((x): x is string => typeof x === 'string' && !!x);

/** Die Gegenseite einer Mappe: das Feld, aus dem sie kommt, und die Mappen darin; leer heißt undefined. */
export function gegenseiteVon(
  typ: MitFeldern | undefined,
  werte: Werte,
  istEigen: IstEigen = () => false,
): { feld: Feld; ids: string[] } | undefined {
  const g = gegenseiteFelder(typ);
  if (!g) return undefined;
  const von = ids(werte[g.aussteller.key]);
  const an = ids(werte[g.empfaenger.key]);
  const fremd = an.filter((x) => !istEigen(x));
  if (von.length && (!von.some(istEigen) || (an.length && !fremd.length))) return { feld: g.aussteller, ids: von };
  return fremd.length ? { feld: g.empfaenger, ids: fremd } : undefined;
}

/** Mappen in den beiden Feldern – von ihnen muss man wissen, ob sie zu uns gehören. */
export function gegenseiteIds(typ: MitFeldern | undefined, werte: Werte): string[] {
  const g = gegenseiteFelder(typ);
  return g ? [...new Set([...ids(werte[g.aussteller.key]), ...ids(werte[g.empfaenger.key])])] : [];
}

/** Ist dieser Platzhalter die Gegenseite des Typs (und kein gleichnamiges Feld)? */
export const istGegenseite = (typ: MitFeldern, platzhalter: string): boolean =>
  platzhalter === GEGENSEITE && !typ.felder.some((f) => f.key === GEGENSEITE) && !!gegenseiteFelder(typ);

/** Kennungen aus einer Titel-Vorlage; `{gegenseite}` steht für die beiden Felder, aus denen sie kommt. */
export function mitGegenseite(typ: MitFeldern, kennungen: readonly string[]): string[] {
  return kennungen.flatMap((k) => {
    const g = istGegenseite(typ, k) ? gegenseiteFelder(typ) : undefined;
    return g ? [g.aussteller.key, g.empfaenger.key] : [k];
  });
}

/** Verweisfelder, die dieses Feld als Gegenseite nennen kann. */
export const moeglicheGegenseiten = (felder: readonly Feld[], f: Pick<Feld, 'key'>): Feld[] =>
  felder.filter((x) => x.typ === 'referenz' && x.key !== f.key && !x.ausgeblendet);

/** Probleme der Einstellung am Feld; leer = in Ordnung. */
export function gegenseiteProbleme(felder: readonly Feld[], f: Feld): string[] {
  if (!f.gegenseite) return [];
  if (f.typ !== 'referenz' || f.gegenseite === f.key || !felder.some((x) => x.key === f.gegenseite && x.typ === 'referenz'))
    return [t('gemeinsam.gegenseite.kein-verweis')];
  return felder.find((x) => x.typ === 'referenz' && x.gegenseite)?.key === f.key ? [] : [t('gemeinsam.gegenseite.nur-einmal')];
}
