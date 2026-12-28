/**
 * Pakete nach dem Kennenlernen (#2656): welche die gewählten Mappen brauchen und was Ablago ohne Abruf über sie weiß –
 * aus dem zuletzt abgerufenen offiziellen Katalog.
 */
import type { PaketeGrenze } from './darf';
import { vorschlaege, type KennenlernenAntwort, type KennenlernenEingerichtet, type KennenlernenStand } from './kennenlernen-stand';
import type { Folgen } from './kennenlernen-folgen';
import type { AblaufErgebnis, PaketFortschritt } from './pakete';

/** Teil eines Pakets für bestimmte Länder (#2641), z. B. „Fahrzeuge Österreich“ zu „fahrzeuge“. */
export interface LaenderteilAngabe {
  zu: string;
  laender: string[];
}

/** Was die Zusammenfassung über ein Paket sagt. Fehlt `code`, kennt Ablago es noch nicht genauer. */
export interface PaketAuskunft {
  id: string;
  name: string;
  beschreibung?: string;
  symbol?: string;
  kuerzel?: string;
  /** Schon installiert. */
  da?: boolean;
  /** Bringt eigenen Code mit; ohne sind es nur Vorlagen. */
  code?: boolean;
  /** Rechner im Internet, mit denen es spricht. Nicht leer: Die Person stimmt eigens zu. */
  netz: string[];
  /** Pakete, die es braucht. */
  braucht: string[];
  laenderteil?: LaenderteilAngabe;
  /** Warum es nach „Was Ablago darf“ nicht kommt. */
  gesperrt?: string;
}

/** Antwort von `GET /api/kennenlernen/:paket/pakete`. */
export interface KennenlernenPakete {
  /** Darf die Person Pakete installieren? */
  darf: boolean;
  grenze: PaketeGrenze;
  /** Land der Ablage. */
  land: string;
  pakete: PaketAuskunft[];
  /** Namen der Mappentypen: `paket:schluessel` → Name, auch bevor das Paket da ist. */
  typen: Record<string, string>;
}

/** Themen für alle ohne Gespräch (#2637): welche Pakete sie brauchen und für wen sie gedacht sind; ohne `fuer` für beide. */
export const THEMEN = {
  wohnen: { pakete: ['haus'], fuer: 'privat' },
  fahrzeuge: { pakete: ['fahrzeuge'] },
  vertraege: { pakete: ['vertraege', 'rechnung_bestellung'] },
  gesundheit: { pakete: ['gesundheit'], fuer: 'privat' },
  aemter: { pakete: ['aemter'], fuer: 'privat' },
  finanzen: { pakete: ['finanzen'] },
  haushalt: { pakete: ['haushalt'], fuer: 'privat' },
  vermietung: { pakete: ['vermietung'], fuer: 'beruflich' },
  datenschutz: { pakete: ['auskunft', 'compliance'], fuer: 'beruflich' },
} as const satisfies Record<string, { pakete: readonly string[]; fuer?: 'privat' | 'beruflich' }>;
export type Thema = keyof typeof THEMEN;

export const istThema = (x: unknown): x is Thema => typeof x === 'string' && Object.hasOwn(THEMEN, x);
export const paketeDerThemen = (themen: readonly Thema[]): string[] => [...new Set(themen.flatMap((x) => [...THEMEN[x].pakete]))];

/** Antwort von `GET /api/kennenlernen/themen`: `themen` ist leer, wenn es nichts anzubieten gibt. */
export interface ThemenAngebot {
  themen: Thema[];
  wissen: KennenlernenPakete;
}

/** Antwort von `GET /api/kennenlernen/lauf`: was für diese Person gerade im Hintergrund entsteht oder entstanden ist. */
export interface KennenlernenLauf {
  /** Paket mit den Fragen; leer, wenn nur Themen gewählt wurden (#2637). */
  paket: string;
  /** `wartet`: Der Katalog war nicht zu erreichen, Ablago versucht es von selbst wieder (#2639). */
  zustand: 'laeuft' | 'wartet' | 'fertig' | 'abgebrochen';
  fortschritt?: PaketFortschritt;
  ergebnis?: KennenlernenLaufErgebnis;
  /** Warum es abbrach. */
  fehler?: string;
  /** Wann Ablago es wieder versucht. */
  naechster?: string;
}

/** Antwort von `GET /api/kennenlernen`, mit dem, was gerade läuft. */
export type KennenlernenAntwortMitLauf = KennenlernenAntwort & { lauf?: KennenlernenLauf | null };

/** Was nach „So einrichten“ im Hintergrund herauskam. */
export interface KennenlernenLaufErgebnis {
  paket: string;
  installiert: AblaufErgebnis['installiert'];
  /** Pakete, die nicht kamen, mit Grund. */
  nicht: Array<{ id: string; name: string; grund: string }>;
  /** Pakete, die noch kommen, sobald der Katalog zu erreichen ist (#2639). */
  warten?: string[];
  eingerichtet: KennenlernenEingerichtet;
}

const paketVon = (typ: string) => typ.split(':')[0];

/** Pakete für die gewählten Mappen. Wovon alle Mappen abgewählt sind, das fällt weg; was ohne Mappe genannt ist, bleibt. */
export function paketeFuer(f: Folgen, ohne: readonly string[] = []): string[] {
  const gewaehlt = new Set(vorschlaege(f).flatMap((v) => (v.art === 'mappe' && !ohne.includes(v.schluessel) ? [v.schluessel] : [])));
  const mit = (an: boolean) => new Set(f.mappen.filter((m) => gewaehlt.has(m.schluessel) === an).map((m) => paketVon(m.typ)));
  const [an, aus] = [mit(true), mit(false)];
  return f.pakete.filter((p) => an.has(p) || !aus.has(p));
}

type MitTeil = Pick<PaketAuskunft, 'laenderteil'>;
const teilVon = (p: MitTeil, typ: string) => (p.laenderteil?.zu === paketVon(typ) ? p.laenderteil.laender : []);

/** Länder, für die es zu einem Mappentyp einen eigenen Teil gibt, außer dem der Ablage (#2641). */
export const andereLaender = (typ: string, pakete: readonly MitTeil[], ablage: string): string[] =>
  [...new Set(pakete.flatMap((p) => teilVon(p, typ)))].filter((land) => land !== ablage);

/** Gewählte Mappen, für die dieser Länderteil kommt. `laender`: Mappe → anderes Land. */
export const mappenDesTeils = (
  p: MitTeil,
  f: Pick<Folgen, 'mappen'>,
  { ohne = [], laender = {} }: Pick<KennenlernenStand, 'ohne' | 'laender'>,
): Folgen['mappen'] => f.mappen.filter((m) => !ohne.includes(m.schluessel) && teilVon(p, m.typ).includes(laender[m.schluessel]));

/** {@link paketeFuer} und die Länderteile zu Mappen aus einem anderen Land. */
export const paketeMitTeilen = (
  f: Folgen,
  stand: Pick<KennenlernenStand, 'ohne' | 'laender'>,
  wissen: ReadonlyArray<Pick<PaketAuskunft, 'id' | 'laenderteil'>>,
): string[] => [...paketeFuer(f, stand.ohne), ...wissen.filter((p) => mappenDesTeils(p, f, stand).length).map((p) => p.id)];

/** Dieselben Pakete und alles, was sie brauchen und noch fehlt; Gebrauchtes steht hinter dem, das es braucht. */
export function mitGebrauchten(ids: readonly string[], wissen: readonly PaketAuskunft[]): PaketAuskunft[] {
  const aus = new Map<string, PaketAuskunft>();
  const nimm = (id: string) => {
    if (aus.has(id)) return;
    const p = wissen.find((x) => x.id === id) ?? { id, name: id, netz: [], braucht: [] };
    if (p.da) return;
    aus.set(id, p);
  };
  ids.forEach(nimm);
  // Eine Map läuft über Einträge, die unterwegs dazukommen.
  for (const p of aus.values()) p.braucht.forEach(nimm);
  return [...aus.values()];
}

/** Ergänzt an jeder Mappe das Paket, aus dem ihr Mappentyp kommt, soweit es bekannt ist. */
export const mitPaketen = (
  e: KennenlernenEingerichtet,
  wissen: ReadonlyArray<Pick<PaketAuskunft, 'id' | 'name' | 'symbol' | 'kuerzel'>>,
): KennenlernenEingerichtet => ({
  ...e,
  mappen: e.mappen.map((m) => {
    const p = wissen.find((x) => x.id === paketVon(m.typ));
    return p ? { ...m, aus: { name: p.name, symbol: p.symbol, kuerzel: p.kuerzel } } : m;
  }),
});

/** Alle Pakete und Mappentypen, die in Fragen vorkommen. */
export function genannte(fragen: unknown): { pakete: string[]; typen: string[] } {
  const pakete = new Set<string>();
  const typen = new Set<string>();
  const lauf = (x: unknown): void => {
    if (!x || typeof x !== 'object') return;
    if (Array.isArray(x)) return x.forEach(lauf);
    const { paket, typ } = x as { paket?: unknown; typ?: unknown };
    if (typeof paket === 'string') pakete.add(paket);
    if (typeof typ === 'string' && typ.includes(':')) {
      typen.add(typ);
      pakete.add(paketVon(typ));
    }
    Object.values(x).forEach(lauf);
  };
  lauf(fragen);
  // Personen aus dem Haushalt bekommen immer eine Mappe.
  typen.add('basis:person');
  return { pakete: [...pakete.add('basis')], typen: [...typen] };
}
