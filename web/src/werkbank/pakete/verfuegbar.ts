import { dmsPasst, empfehlungen, paketArt, type KatalogPaket, type PaketArt } from '../../../../shared/src/pakete';
import type { PaketeZustand } from '../paketeZustand';

/**
 * Was die Kataloge anbieten und noch nicht installiert ist (#1048), was davon empfohlen ist, und die Auswahl zum
 * gemeinsamen Installieren (#2486). Ohne React, damit Liste, Fenster und Test dieselbe Rechnung nutzen.
 */

export interface Verfuegbar {
  p: KatalogPaket;
  url: string;
  offiziell: boolean;
  art: PaketArt;
  /** Hauptpaket einer Ergänzung (neueste Version), sonst null. */
  haupt: string | null;
}
type Stand = Pick<PaketeZustand, 'stand' | 'kataloge'>;

export function verfuegbare(z: Stand): Verfuegbar[] {
  const installiert = z.stand?.installiert ?? [];
  const dms = z.stand?.dms ?? '';
  return (z.kataloge?.liste ?? []).flatMap((k) =>
    (k.katalog?.pakete ?? [])
      .filter((p) => !installiert.some((i) => i.id === p.id || p.ersetzt?.includes(i.id)))
      .map((p) => ({ p, url: k.url, offiziell: k.offiziell, art: paketArt(p, dms), haupt: p.versionen[0]?.ergaenzt?.paket ?? null })),
  );
}

/** „Für dich empfohlen“: die Empfehlungen des offiziellen Katalogs ohne schon Installiertes. */
export function empfohlene(z: Stand, beruflich: boolean): Verfuegbar[] {
  const offiziell = z.kataloge?.liste.find((k) => k.offiziell)?.katalog;
  if (!offiziell || !z.stand) return [];
  const { dms, installiert, land } = z.stand;
  const alle = verfuegbare(z).filter((e) => e.offiziell);
  return empfehlungen(offiziell, { beruflich, dms, installiert, land }).flatMap((p) => alle.filter((e) => e.p.id === p.id));
}

/** Keine Version passt zu diesem Ablago: Das Paket lässt sich nicht auswählen, die Zeile sagt warum. */
export const passtNicht = (e: Verfuegbar, dms: string) => !e.p.versionen.some((v) => dmsPasst(dms, v.dms));

/**
 * Mehrere auf einmal gibt es nur aus dem offiziellen Katalog: Ein Durchgang hat eine Quelle, und die Herkunft fremder
 * Kataloge bestätigt man je Paket.
 */
export const waehlbar = (e: Verfuegbar, dms: string) => e.offiziell && !passtNicht(e, dms);

/** Die Auswahl ohne das, was inzwischen installiert oder nicht mehr im Katalog ist. */
export const gewaehlte = (z: Stand & Pick<PaketeZustand, 'auswahl'>): Verfuegbar[] =>
  verfuegbare(z).filter((e) => waehlbar(e, z.stand?.dms ?? '') && z.auswahl.includes(e.p.id));

/**
 * Welche Pakete die Auswahl im Fenster oben zeigt: Eine Ergänzung steht dort unter ihrem Hauptpaket, darum zählt dieses,
 * wenn es installiert ist oder im Katalog steht.
 */
export function obenIm(z: Stand, wahl: Verfuegbar[]): string[] {
  const alle = verfuegbare(z);
  const da = (id: string) => !!z.stand?.installiert.some((i) => i.id === id) || alle.some((e) => e.offiziell && e.p.id === id);
  return [...new Set(wahl.map((e) => (e.haupt && da(e.haupt) ? e.haupt : e.p.id)))];
}
