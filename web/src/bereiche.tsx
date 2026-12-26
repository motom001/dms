import { useMemo, type ReactNode } from 'react';
import { LIMITS, resetThreeColumns, ThreeColumns, type ColumnsState, type ThreeColumnsTexts } from '@basis-app/ui';
import { useKonto } from './konto';
import { t } from './sprache';

/**
 * The three columns of Ablago (#23): views, list, chosen item. Grips, dragging, folding and keeping the widths come from
 * `ThreeColumns` of `@basis-app/ui`, which grew out of this file. Here is only what belongs to Ablago: the places, their
 * words, their usual widths, and the widths kept before the move.
 *
 * `uebernehmen` (#934): the page "Dokument übernehmen", with a wider middle (the document). `konto` (#1826): Mein Konto.
 * `entdecken` (#2405): Ablago entdecken.
 */
export type Ort = 'ablage' | 'werkbank' | 'uebernehmen' | 'konto' | 'entdecken';
const PLACES: readonly Ort[] = ['ablage', 'werkbank', 'uebernehmen', 'konto', 'entdecken'];

/** Prefix of the kept widths in localStorage: `ablago:columns:<place>:<user>`. */
const PREFIX = 'ablago';
/** Up to this window width (px) the columns stand one at a time, except where a place says otherwise. */
const NARROW = LIMITS.narrowUpTo;

/** Document and folder share the room about equally (#934). */
const halfForDocument = (width: number): Partial<ColumnsState> => ({
  middle: Math.max(LIMITS.minMiddle, Math.round((width - (width <= 1100 ? 180 : 220)) * 0.5)),
});
/**
 * iPad upright in the Workbench (#1204, decided by Thomas on 2026-11-18): from 768 px, where it has three columns, up to
 * 820 px the areas start folded, so that list and page have room. Whoever opens them keeps that.
 */
const foldedOnTablet = (width: number): Partial<ColumnsState> => ({ leftFolded: width >= 768 && width <= NARROW });
const USUAL: Partial<Record<Ort, (width: number) => Partial<ColumnsState>>> = {
  uebernehmen: halfForDocument,
  werkbank: foldedOnTablet,
};

/** Key and shape of the widths kept up to Ablago 0.356. */
const oldKey = (place: Ort, user: string) => `dms:bereiche:${place}:${user}`;

/** Takes over the widths a person had before the move, once per place and device. */
function takeOverWidths(place: Ort, user: string) {
  try {
    const raw = localStorage.getItem(oldKey(place, user));
    if (raw === null) return;
    localStorage.removeItem(oldKey(place, user));
    const key = `${PREFIX}:columns:${place}:${user}`;
    if (localStorage.getItem(key) !== null) return;
    const old = JSON.parse(raw) as { l?: unknown; m?: unknown; linksZu?: unknown; rechtsZu?: unknown } | null;
    // What is missing or not readable falls back to the usual widths when reading.
    if (old) localStorage.setItem(key, JSON.stringify({ left: old.l, middle: old.m, leftFolded: old.linksZu, rightFolded: old.rechtsZu }));
  } catch {
    // No storage, or something unreadable: the usual widths.
  }
}

/** For the profile: forgets the widths this person kept on this device. */
export function bereicheZuruecksetzen(benutzer: string) {
  for (const place of PLACES) takeOverWidths(place, benutzer);
  resetThreeColumns(PLACES, benutzer, PREFIX);
}

function words(place: Ort): ThreeColumnsTexts {
  // `ThreeColumns` fills in the names itself.
  const name = '{name}';
  return {
    left: t.frei(`spalten.name.${place}.links`),
    right: t.frei(`spalten.name.${place}.rechts`),
    fold: t('spalten.griff.einklappen', { name }),
    drag: t('spalten.griff.ziehen', { name }),
    open: t('spalten.lasche.aufklappen', { name }),
    openTitled: t('spalten.lasche.aufklappen.titel', { name, titel: '{title}' }),
    line: t('spalten.linie.ziehen'),
    width: t('spalten.griff.wert', { px: '{px}' }),
  };
}

export function Dreiteilung({
  ort,
  ebene,
  offen,
  mitte = true,
  rechts = true,
  schmalBis = NARROW,
  children,
}: {
  ort: Ort;
  /** Which column stands there on the phone (`data-ebene`, stile/rahmen.css). */
  ebene: string;
  /** What is open on the right; when it changes, a folded right column opens again. */
  offen?: string;
  /** Without a middle (#366): the areas on the left, the whole page on the right. */
  mitte?: boolean;
  /** Without a right column (#429, the start page without an open folder): the middle takes the rest. */
  rechts?: boolean;
  /** Up to this width (px) one column at a time; the Workbench has three from 768 px on (#1204), the others from 821 px. */
  schmalBis?: number;
  children: [ReactNode, ReactNode, ReactNode];
}) {
  const { ich } = useKonto();
  // Before `ThreeColumns` reads the kept widths, hence while rendering.
  useMemo(() => takeOverWidths(ort, ich.id), [ort, ich.id]);
  return (
    <ThreeColumns
      place={ort}
      person={ich.id}
      storagePrefix={PREFIX}
      open={offen}
      middle={mitte}
      right={rechts}
      narrowUpTo={schmalBis}
      usual={USUAL[ort]}
      texts={words(ort)}
      className="drei"
      data={{ 'data-ebene': ebene }}>
      {children}
    </ThreeColumns>
  );
}
