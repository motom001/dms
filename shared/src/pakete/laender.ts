import { istLand } from '../laender';
import { t } from '../texte';

/**
 * Für welche Länder ein Paket gemacht ist (#2435, dms-registry #423), Manifest-Feld `laender`: Kennungen nach
 * ISO 3166-1, z. B. [DE]. Fehlt die Angabe, passt das Paket überall. Ältere Ablago-Versionen übergehen das Feld (#635).
 */
const PAKET_LAENDER_MAX = 50;

/** Liest `laender` (Manifest oder Katalog); undefined, wenn nicht da. fehler: warum die Angabe ungültig ist. */
export function liesPaketLaender(v: unknown): { laender?: string[]; fehler: string[] } {
  if (v === undefined || v === null) return { fehler: [] };
  if (!Array.isArray(v) || !v.length || v.length > PAKET_LAENDER_MAX || !v.every(istLand))
    return { fehler: [t('gemeinsam.pakete.laender-ungueltig')] };
  return { laender: [...new Set(v)], fehler: [] };
}

/** Passt das Paket zum Land der Ablage? Ohne Angabe am Paket oder ohne bekanntes Land: ja. */
export const passtZumLand = (laender: readonly string[] | undefined, land: string | undefined): boolean =>
  !laender?.length || !land || laender.includes(land);
