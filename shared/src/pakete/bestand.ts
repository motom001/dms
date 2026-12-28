/**
 * Beschädigtes Paket (#1551): Bestand passt nicht zur installierten Version – ihm fehlen eigene Mappentypen oder
 * Ansichten (z. B. nach einem früher halb abgebrochenen Entfernen oder Installieren). Ablago bietet dann Lösungen an:
 * Reparieren (fehlende Teile derselben Version neu anlegen), Neu installieren, Ganz entfernen.
 *
 * Eine gelöschte Ansicht ist kein Schaden (#2643): Fehlen nur Ansichten, sagt das Paket es ruhig und bietet
 * „Wiederherstellen“ und „So lassen“. Beschädigt ist ein Paket erst, wenn ihm ein Mappentyp fehlt.
 */
import type { FehlendeTeile, InstalliertesPaket } from './katalog';

/** Was einem installierten Paket fehlt; null = vollständig. */
export function fehlendeTeile(
  p: Pick<InstalliertesPaket, 'typen' | 'sichten' | 'ohneSichten'>,
  typIds: ReadonlySet<string>,
  sichtIds: ReadonlySet<string>,
): FehlendeTeile | null {
  const ohne = (m: Record<string, string> | undefined, da: ReadonlySet<string>) =>
    Object.entries(m ?? {})
      .filter(([, id]) => !da.has(id))
      .map(([k]) => k);
  const typen = ohne(p.typen, typIds);
  const alle = ohne(p.sichten, sichtIds);
  const weggelassen = alle.filter((k) => p.ohneSichten?.includes(k));
  const sichten = alle.filter((k) => !weggelassen.includes(k));
  return typen.length || alle.length ? { typen, sichten, ...(weggelassen.length ? { weggelassen } : {}) } : null;
}

/** Beschädigt (#1551): Ein Mappentyp des Pakets fehlt – das kommt von einem abgebrochenen Installieren oder Entfernen. */
export const istBeschaedigt = (f: FehlendeTeile | null | undefined): boolean => !!f?.typen.length;
