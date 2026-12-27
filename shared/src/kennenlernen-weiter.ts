/**
 * Fragen an andere weitergeben (#2523): Wer mehr weiß, bekommt nur die weitergegebenen Seiten und antwortet für sich.
 * Server und Oberfläche teilen, welche Seiten das sind und wie die Antworten gemerkt werden.
 */
import {
  alleSeiten,
  grundschluessel,
  type Folge,
  type GespraechStand,
  type Kennenlernen,
  type Mensch,
  type SeiteAngabe,
} from './kennenlernen';
import { bereinigeStand, type GefragtStand, type KennenlernenStand } from './kennenlernen-stand';

/** Ein Gespräch nur mit diesen Seiten. Wann sie dran wären, hat die Person entschieden, die sie weitergibt. */
export function nurSeiten(k: Kennenlernen, schluessel: string[]): Kennenlernen {
  const seiten = alleSeiten(k)
    .filter((s) => s.weiter && schluessel.includes(s.schluessel))
    .map(({ wenn: _wenn, andere: _andere, ...s }) => s);
  return { fuer: k.fuer, vorstellung: k.vorstellung, dank: k.dank, seiten };
}

/** Was weitergegeben und mit „So einrichten“ bestätigt ist: Seite (mit Zahl und Person) und Name. */
export const bestaetigtWeiter = (stand: KennenlernenStand): Array<[ort: string, name: string]> =>
  Object.entries(stand.weiter ?? {}).filter(([ort, name]) => stand.ergebnis?.weiter?.[ort] === name);

/** Seiten, nach denen `konto` gefragt wird, jede einmal. */
export const seitenFuer = (stand: KennenlernenStand, konto: string): string[] => [
  ...new Set(
    bestaetigtWeiter(stand)
      .filter(([, name]) => stand.konten?.[name] === konto)
      .map(([ort]) => grundschluessel(ort)),
  ),
];

const LISTEN = ['erzaehlt', 'abgegeben', 'abgelehnt'] as const;

export function bereinigeGefragt(roh: unknown, k: Kennenlernen): GefragtStand {
  const alle = alleSeiten(k).map((s) => s.schluessel);
  const x = (roh && typeof roh === 'object' ? roh : {}) as Record<string, unknown>;
  const [erzaehlt, abgegeben, abgelehnt] = LISTEN.map((name) => alle.filter((s) => Array.isArray(x[name]) && x[name].includes(s)));
  return { ...bereinigeStand(roh, nurSeiten(k, alle)), erzaehlt, abgegeben, abgelehnt };
}

/** Was davon noch niemand erzählt, abgegeben oder abgelehnt hat. */
export const nochOffen = (seiten: string[], stand: GefragtStand): string[] =>
  seiten.filter((s) => !LISTEN.some((name) => stand[name].includes(s)));

/** Der Haushalt aus Sicht der gefragten Person: ohne sie selbst, mit der, die gefragt hat. */
export const leuteFuer = (leute: Mensch[], name: string, von: Pick<GespraechStand, 'ich' | 'nachname'>): Mensch[] =>
  leute.length ? [{ name: von.ich, art: 'erwachsen', nachname: von.nachname ?? '' }, ...leute.filter((m) => m.name !== name)] : [];

/** Mappentypen (`paket:typ`), die auf diesen Seiten entstehen können. */
export function mappentypenAuf(seiten: SeiteAngabe[]): string[] {
  const aus = (l: Folge[] | undefined) => (l ?? []).flatMap((f) => ('mappe' in f ? [f.mappe.typ] : []));
  return [
    ...new Set(
      seiten.flatMap((s) => [
        ...(s.mappe ? [s.mappe.typ] : []),
        ...s.fragen.flatMap((f) => [...aus(f.folgt), ...(f.antworten ?? []).flatMap((a) => aus(a.folgt))]),
      ]),
    ),
  ];
}
