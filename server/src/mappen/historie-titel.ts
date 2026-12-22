/**
 * Titel anderer Mappen in der Historie: Die Einträge halten Titel als Text fest. Wer eine dieser Mappen nicht lesen darf,
 * sieht dort dasselbe wie im Verweisfeld (#124): „nicht sichtbare Mappe“, ohne Typ und ohne Link. Schicht 2.
 */
import {
  formatiere,
  zieleVon,
  type Feld,
  type Feldaenderung,
  type Historieneintrag,
  type Mappentyp,
  type Wert,
} from '../../../shared/src/model';
import type { Lesefilter } from '../../../shared/src/rechte';
import { istUuid } from '../repo';
import { t } from '../sprache/sprache';
import { NICHT_SICHTBAR } from '../zugriff';

type Daten = Historieneintrag['daten'];

interface Leser {
  /** Typ der Mappe, deren Historie gelesen wird. */
  typ?: Mappentyp;
  postTyp(): Promise<string>;
  /** Lesefilter des Lesers; null = liest alles. */
  lesen: Lesefilter | null;
  lesbare(ids: string[]): Promise<Set<string>>;
  titelVon(ids: string[]): Promise<Map<string, string>>;
}

const idsIn = (f: Feld | undefined, v: Wert | null | undefined): string[] =>
  f?.typ === 'referenz' ? (Array.isArray(v) ? v : [v]).filter((x): x is string => typeof x === 'string' && istUuid(x)) : [];

/** Für eine Feldänderung: die Ids der Mappen, deren Titel in `alt` und `neu` stehen (leer, wenn keine). */
export function verweiseIn(
  alt: [Feld | undefined, Wert | null | undefined],
  neu: [Feld | undefined, Wert | null | undefined],
): Pick<Feldaenderung, 'verweise'> {
  const verweise = { alt: idsIn(...alt), neu: idsIn(...neu) };
  return verweise.alt.length || verweise.neu.length ? { verweise } : {};
}

/** Lesbarer Text eines Werts für jemanden, der nur `lesbar` sehen darf; `ohneTitel` für Mappen ohne Titel. */
export function lesbarerText(
  f: Feld,
  v: Wert | undefined,
  x: { titel: Map<string, string>; lesbar: Set<string>; ohneTitel: (id: string) => string },
) {
  return formatiere(f, v, (id) => (x.lesbar.has(id) ? x.titel.get(id) || x.ohneTitel(id) : NICHT_SICHTBAR));
}

/** Verweise eines Eintrags außerhalb der Felder: Schlüssel der Id und des Typs (fehlt der Typ: siehe `typVon`). */
const BEZUEGE = [
  ['ziel', 'zielTyp'],
  ['post', 'postTyp'],
  ['mit', ''],
  ['in', ''],
] as const;
const MIT_TITEL_IM_TEXT = new Set<string>(['zugeordnet', 'zusammengefuehrt']);

/** Aufgelöste Post (#936) ist in dieser Mappe aufgegangen: Ihr Betreff gehört jetzt hierher. */
const bezuegeIn = (e: Historieneintrag) =>
  MIT_TITEL_IM_TEXT.has(e.art)
    ? BEZUEGE.filter(([k]) => typeof e.daten[k] === 'string' && !(k === 'post' && e.daten.aufgeloest === true))
    : [];

/** Einträge, wie der Leser sie sehen darf. */
export async function verbergeTitel(liste: Historieneintrag[], x: Leser): Promise<Historieneintrag[]> {
  const ids = new Set<string>();
  for (const e of liste) {
    for (const a of e.daten?.aenderungen ?? []) for (const id of [...(a.verweise?.alt ?? []), ...(a.verweise?.neu ?? [])]) ids.add(id);
    for (const [k] of bezuegeIn(e)) ids.add(e.daten[k] as string);
    for (const g of gleicherInhalt(e.daten)) ids.add(g.mappeId);
  }
  const alles = !x.lesen;
  const lesbar = alles ? ids : await x.lesbare([...ids]);
  const titel = alles || lesbar.size === ids.size ? new Map<string, string>() : await x.titelVon([...lesbar]);
  const postTyp = !alles && liste.some((e) => bezuegeIn(e).some(([k]) => k === 'post')) ? await x.postTyp() : '';
  /** Darf der Leser jede Mappe dieser Typen lesen? Dann auch die Titel inzwischen gelöschter. */
  const offen = (typen: string[]) => alles || (typen.length > 0 && typen.every((id) => x.lesen!.offen.includes(id)));

  const feldaenderung = ({ verweise, ...a }: Feldaenderung): Feldaenderung => {
    const f = x.typ?.felder.find((g) => g.key === a.feld);
    const frei = offen(f?.typ === 'referenz' ? zieleVon(f) : []);
    if (alles || frei) return a;
    // Einträge von früher nennen keine Ids: Ob der Titel sichtbar sein darf, ist offen – im Zweifel nicht.
    if (!verweise)
      return f?.typ === 'referenz' ? { ...a, ...(a.alt ? { alt: NICHT_SICHTBAR } : {}), ...(a.neu ? { neu: NICHT_SICHTBAR } : {}) } : a;
    const text = (alt: string | undefined, je: string[]) =>
      je.every((id) => lesbar.has(id)) ? alt : je.map((id) => (lesbar.has(id) && titel.get(id)) || NICHT_SICHTBAR).join(', ');
    return { ...a, alt: text(a.alt, verweise.alt), neu: text(a.neu, verweise.neu) };
  };

  const daten = (e: Historieneintrag): Daten => {
    const d: Daten = { ...e.daten };
    if (d.aenderungen) d.aenderungen = d.aenderungen.map(feldaenderung);
    if (alles) return d;
    const typVon = (k: string, tk: string) =>
      tk && typeof d[tk] === 'string' ? (d[tk] as string) : k === 'post' ? postTyp : tk ? '' : (x.typ?.id ?? '');
    const verborgen = bezuegeIn(e).some(([k, tk]) => !lesbar.has(d[k] as string) && !offen([typVon(k, tk)].filter(Boolean)));
    if (verborgen) {
      d.text = t('meldungen.dienst.historie-verborgen');
      for (const k of ['grund', ...BEZUEGE.flat()]) if (k) delete d[k];
    }
    // Verworfene Werte beim Zusammenführen („Feld: Text“): Verweisfelder nur, wenn der Leser jedes mögliche Ziel lesen darf.
    if (Array.isArray(d.verworfen)) {
      const zu = (x.typ?.felder ?? []).filter((f) => f.typ === 'referenz' && !offen(zieleVon(f)));
      d.verworfen = (d.verworfen as string[]).map((z) => {
        const f = zu.find((g) => z.startsWith(`${g.label}: `));
        return f ? `${f.label}: ${NICHT_SICHTBAR}` : z;
      });
    }
    if (Array.isArray(d.gleicherInhalt)) d.gleicherInhalt = gleicherInhalt(d).filter((g) => lesbar.has(g.mappeId));
    return d;
  };
  return liste.map((e) => (e.daten ? { ...e, daten: daten(e) } : e));
}

const gleicherInhalt = (d: Daten | undefined) =>
  Array.isArray(d?.gleicherInhalt) ? (d.gleicherInhalt as Array<{ mappeId: string }>).filter((g) => typeof g?.mappeId === 'string') : [];
