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

const texte = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 200).slice(0, 100) : [];

function liesTyp(v: unknown): TypBedarf[] {
  const o = (v ?? {}) as Record<string, unknown>;
  if (typeof o.typ !== 'string' || !o.typ.includes(':') || typeof o.name !== 'string' || !o.name.trim()) return [];
  return [{ typ: o.typ, name: o.name.trim().slice(0, 100), felder: texte(o.felder) }];
}

/** Liest `bedarf` einer Katalogversion; Ungültiges fällt weg – das Paket bleibt, nur ohne Angebot. */
export function liesKatalogBedarf(v: unknown): KatalogBedarf | undefined {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined;
  const o = v as Record<string, unknown>;
  const mappentypen = Array.isArray(o.mappentypen) ? o.mappentypen.slice(0, 50).flatMap(liesTyp) : [];
  // „octet-stream“ sagt nichts über die Datei: Dafür bietet Ablago nichts an.
  const volltext = texte(o.volltext).filter((m) => m !== 'application/octet-stream');
  const umwandeln = texte(o.umwandeln);
  if (!mappentypen.length && !volltext.length && !umwandeln.length) return undefined;
  return {
    ...(mappentypen.length ? { mappentypen } : {}),
    ...(volltext.length ? { volltext } : {}),
    ...(umwandeln.length ? { umwandeln } : {}),
  };
}

/** Rechnername aus einem Ziel im Manifest („https://www.example.org/pfad“ → „www.example.org“). */
export const rechnerVon = (ziel: string): string => ziel.replace(/^[a-z]+:\/\//i, '').replace(/[/:].*$/, '');
