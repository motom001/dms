import {
  auswahlMitAbhaengigkeiten,
  dmsPasst,
  empfehlungen,
  mitLaenderteilen,
  paketArt,
  passtZumLand,
  vergleicheVersion,
  type KatalogPaket,
  type KatalogStufe,
  type PaketArt,
} from '../../../../shared/src/pakete';
import type { PaketeAuswahl, PaketeStand as Stand } from './stand';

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
export const waehlbar = (e: Verfuegbar, z: Pick<Stand, 'stand'> & Pick<PaketeAuswahl, 'nichtErlaubt'>) =>
  e.offiziell && !passtNicht(e, z.stand?.dms ?? '') && !(e.p.id in z.nichtErlaubt);

/**
 * Was „Was Ablago darf“ nicht erlaubt (#2645), je Paket mit dem Grund in Worten – auch wenn erst eines darunter ist, das
 * es braucht. So steht der Grund in der Liste und nicht erst nach drei Schritten.
 */
export function nichtErlaubteAus(z: Stand, stufen: readonly KatalogStufe[]): Record<string, string> {
  const katalog = z.kataloge?.liste.find((k) => k.offiziell)?.katalog;
  const gruende = new Map(stufen.filter((s) => !s.erlaubt).map((s) => [s.id, s.grund ?? '']));
  if (!katalog || !z.stand || !gruende.size) return {};
  const { dms, installiert } = z.stand;
  return Object.fromEntries(
    verfuegbare(z)
      .filter((e) => e.offiziell)
      .flatMap((e) => {
        const ids = [e.p.id, ...auswahlMitAbhaengigkeiten(katalog, [e.p.id], dms, installiert).pakete.map((p) => p.id)];
        const id = ids.find((x) => gruende.has(x));
        return id ? [[e.p.id, gruende.get(id)!]] : [];
      }),
  );
}

/** Größe des Archivs, das zu diesem Ablago passt (#2646) – die neueste passende Version, sonst nichts. */
export const groesseVon = (e: Verfuegbar, dms: string): number =>
  [...e.p.versionen].sort((a, b) => vergleicheVersion(b.version, a.version)).find((v) => dmsPasst(dms, v.dms))?.groesse ?? 0;

/** Was das Installieren der Auswahl lädt (#2646): alle gewählten Pakete mit allem, was sie brauchen. */
export function ladeGroesse(z: Stand & PaketeAuswahl): number {
  const katalog = z.kataloge?.liste.find((k) => k.offiziell)?.katalog;
  const ids = gewaehlte(z).map((e) => e.p.id);
  if (!katalog || !z.stand || !ids.length) return 0;
  const { dms, installiert, land } = z.stand;
  const { pakete } = mitLaenderteilen(katalog, auswahlMitAbhaengigkeiten(katalog, ids, dms, installiert), { dms, installiert, land });
  const groesse = (id: string, version: string) =>
    katalog.pakete.find((p) => p.id === id)?.versionen.find((v) => v.version === version)?.groesse ?? 0;
  return pakete.reduce((n, p) => n + groesse(p.id, p.version), 0);
}

/** Die Ergänzungen eines Pakets, die noch zu haben sind (#2645) – nach dem Paket, nicht nach einem Suchwort. */
export const ergaenzungenZu = (z: Stand, id: string): Verfuegbar[] =>
  verfuegbare(z).filter((e) => e.art === 'ergaenzung' && e.haupt === id);

/** Name einer Ergänzung unter ihrem Paket: „Fahrzeuge – Abruf beim KBA“ → „Abruf beim KBA“. */
export const kurzName = (name: string) => (name.includes(' – ') ? name.slice(name.lastIndexOf(' – ') + 3) : name);

/**
 * Text des Links beim Hauptpaket: „Weitere Sprachen (10)“; gehören die Ergänzungen nicht alle zu einer Gruppe,
 * „Ergänzungen (12)“ – der Aufrufer setzt dann seinen Text ein (null).
 */
export function eineGruppe(liste: Verfuegbar[]): string | null {
  const gruppen = new Set(liste.map((e) => e.p.versionen[0]?.ergaenzt?.gruppe ?? null));
  return gruppen.size === 1 ? [...gruppen][0] : null;
}

export interface Gliederung {
  empfohlen: Verfuegbar[];
  weitere: Verfuegbar[];
  /** Ergänzungen zu schon installierten Paketen, je Paket. */
  zuInstallierten: Array<{ id: string; name: string; liste: Verfuegbar[] }>;
  sprachen: Verfuegbar[];
  /** Ergänzungen, die unter einem angebotenen Paket stehen. */
  unter(e: Verfuegbar): Verfuegbar[];
}

/**
 * Die ganze Liste „Verfügbar“ (#2645): Jeder Eintrag steht genau einmal da, damit die Zahl am Reiter stimmt – Ergänzungen
 * unter ihrem Paket, sonst bei den installierten. Pakete für andere Länder (#2435) stehen je Abschnitt am Ende.
 */
export function gegliedert(z: Stand, beruflich: boolean): Gliederung {
  const alle = verfuegbare(z);
  const installiert = z.stand?.installiert ?? [];
  const land = z.stand?.land;
  const hier = (e: Verfuegbar) => passtZumLand(e.p.laender, land);
  const sortiert = (l: Verfuegbar[]) => [...l.filter(hier), ...l.filter((e) => !hier(e))];
  /** Das Paket, unter dem eine Ergänzung steht: aus demselben Katalog, sonst aus einem anderen; nie unter einer Ergänzung. */
  const oben = (e: Verfuegbar): Verfuegbar | undefined => {
    if (e.art !== 'ergaenzung' || !e.haupt) return undefined;
    const da = alle.filter((x) => x.p.id === e.haupt && x.art !== 'ergaenzung');
    return da.find((x) => x.url === e.url) ?? da[0];
  };
  const kinder = new Map<Verfuegbar, Verfuegbar[]>();
  const beiInstallierten = new Map<string, Verfuegbar[]>();
  const rest: Verfuegbar[] = [];
  const dazu = <K>(m: Map<K, Verfuegbar[]>, k: K, e: Verfuegbar) => m.set(k, [...(m.get(k) ?? []), e]);
  for (const e of alle) {
    const o = oben(e);
    if (o) dazu(kinder, o, e);
    else if (e.art === 'ergaenzung' && installiert.some((i) => i.id === e.haupt)) dazu(beiInstallierten, e.haupt!, e);
    else rest.push(e);
  }
  const ids = [...new Set(empfohlene(z, beruflich).map((e) => e.p.id))];
  const empfohlen = ids.flatMap((id) => rest.filter((e) => e.offiziell && e.p.id === id));
  return {
    empfohlen,
    weitere: sortiert(rest.filter((e) => e.art !== 'sprache' && !empfohlen.includes(e))),
    zuInstallierten: [...beiInstallierten].map(([id, liste]) => ({
      id,
      name: installiert.find((i) => i.id === id)!.name,
      liste: sortiert(liste),
    })),
    sprachen: rest.filter((e) => e.art === 'sprache' && !empfohlen.includes(e)),
    unter: (e) => sortiert(kinder.get(e) ?? []),
  };
}

/**
 * Die Auswahl ohne das, was inzwischen installiert, nicht erlaubt oder nicht mehr im Katalog ist. Angehakt bleibt es im
 * Zustand der Seite: Wer es unter „Was Ablago darf“ erlaubt, findet seinen Haken wieder.
 */
export const gewaehlte = (z: Stand & PaketeAuswahl): Verfuegbar[] =>
  verfuegbare(z).filter((e) => waehlbar(e, z) && z.auswahl.includes(e.p.id));
