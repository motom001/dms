/**
 * Wo ein Paket hilft (#2403): Der Katalogbau leitet es aus dem Manifest ab und trägt es je Version als `bedarf` ein – Aktionen
 * und Angebote an Mappentypen des ergänzten Pakets, dazu Dateitypen, die das Paket liest oder umwandelt. Damit bietet
 * Ablago eine Ergänzung dort an, wo sie fehlt, ohne ihr Archiv zu laden und ohne den Katalog dafür abzurufen.
 */

/** Was die Ergänzung an einem Mappentyp tut. */
interface TypBedarf {
  /** Mappentyp als `paket:schluessel`. */
  typ: string;
  /** Name der Aktion, z. B. „Technische Daten beim KBA abrufen“. */
  name: string;
  /** Felder, die sie braucht und verwendet (Schlüssel). */
  felder: string[];
}
export interface KatalogBedarf {
  mappentypen?: TypBedarf[];
  /** Dateitypen, die das Paket durchsuchbar macht. */
  volltext?: string[];
  /** Dateitypen, die das Paket sichtbar macht. */
  umwandeln?: string[];
}

/** Ein Paket, das an einer Stelle fehlt. Texte und Kennungen stammen aus dem offiziellen Katalog. */
export interface PaketAngebot {
  paket: string;
  name: string;
  /** Rechner im Internet, mit denen das Paket spricht; leer = es arbeitet nur hier. */
  netz: string[];
  /** Mappentypen dieser Installation, an denen es hilft. */
  typen?: Array<{ typId: string; aktion: string; felder: string[] }>;
  /** Liest Codes auf Dokumenten, und noch kein Paket tut das. */
  codes?: true;
  volltext?: string[];
  umwandeln?: string[];
}

/** Rechnername aus einem Ziel im Manifest („https://www.example.org/pfad“ → „www.example.org“). */
export const rechnerVon = (ziel: string): string => ziel.replace(/^[a-z]+:\/\//i, '').replace(/[/:].*$/, '');
