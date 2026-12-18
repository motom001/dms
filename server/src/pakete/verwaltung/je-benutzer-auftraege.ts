/**
 * Aufträge je Benutzer (#2166): `kalender.abgleich` und `kalender.aufraeumen` gehen an genau ein Paket und laufen für
 * genau einen Benutzer – mit seinen Einstellungen, seiner Adresse und (beim Abgleich) seinen Rechten.
 */
import { createHash } from 'node:crypto';
import type { InstalliertesPaket } from '../../../../shared/src/pakete';

export const ABGLEICH = 'kalender.abgleich';
export const AUFRAEUMEN = 'kalender.aufraeumen';

/** Feste Id (UUID-Form) aus einem Text: Kommt derselbe Auftrag noch einmal, entsteht nichts doppelt. */
export function festeId(text: string): string {
  const h = createHash('sha256').update(text).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** Hat das Paket (mit Einstellungen je Benutzer, nicht angehalten) diesen Auftrag abonniert? */
export const jeBenutzerAuftrag = (p: InstalliertesPaket | undefined, art: typeof ABGLEICH | typeof AUFRAEUMEN) =>
  !!p?.laeufer?.benutzereinstellungen && !p.angehalten && ((p.laeufer.ereignisse ?? []) as string[]).includes(art);

/** Pakete, die den Abgleich je Benutzer abonniert haben. */
export const abgleichPaket = (p: InstalliertesPaket) => jeBenutzerAuftrag(p, ABGLEICH);
