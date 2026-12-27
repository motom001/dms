import { t } from '../../sprache';

/**
 * Kategorien des Katalogs (#645, dms-registry `werkzeuge/kategorien.yaml`) als Filter der Paketauswahl. „Sprachen und
 * Regionen“ ist ein Filter (#2614): die Sprachpakete (#1048) und die Pakete dieser Kategorie, etwa Übersetzen.
 */
export const KATEGORIE_SPRACHEN = 'sprachen';

interface MitKategorie {
  kategorien?: string[];
  sprache?: boolean;
}

/** Filter zu diesen Paketen, jeder einmal; „Sprachen und Regionen“ steht hinten. */
export function filterVon(pakete: readonly MitKategorie[]): string[] {
  const alle = new Set(pakete.flatMap((p) => [...(p.kategorien ?? []), ...(p.sprache ? [KATEGORIE_SPRACHEN] : [])]));
  const sprachen = alle.delete(KATEGORIE_SPRACHEN);
  return [...alle, ...(sprachen ? [KATEGORIE_SPRACHEN] : [])];
}

/**
 * Steht das Paket unter diesem Filter (`null` = „Alle“)? Sprachpakete stehen nur unter „Sprachen und Regionen“ (#1048);
 * wer nur bestimmte Pakete zeigt, bekommt sie mit `sprachenUeberall` auch sonst.
 */
export function unterFilter(p: MitKategorie, filter: string | null, sprachenUeberall = false): boolean {
  if (p.sprache && !sprachenUeberall) return filter === KATEGORIE_SPRACHEN;
  return !filter || !!p.kategorien?.includes(filter) || (!!p.sprache && filter === KATEGORIE_SPRACHEN);
}

/** Name einer Kategorie; eine, die Ablago noch nicht kennt, beginnt wenigstens groß. */
export function kategorieName(k: string): string {
  const s = `pakete.kategorie.${k}`;
  const x = t(s as never);
  return x === s ? k.charAt(0).toUpperCase() + k.slice(1) : x;
}
