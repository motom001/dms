/**
 * Dynamische Ansicht (#2652): ein Mappentyp „je Feld“. Unter der Ansicht steht für jeden Wert, der Mappen hat, ein
 * Eintrag. Ein Eintrag ist eine Ansicht, die niemand speichert: dieselben Mappentypen und Bedingungen, dazu „Feld ist
 * dieser Wert“. Liste, Suche, Export und Vorbelegung (#2651) behandeln ihn darum wie jede andere Ansicht.
 */
import { optionText } from '../beschriftung';
import type { Feld, Mappentyp } from '../model/basis';
import { ALLE_TYPEN, SCHLUESSEL } from '../kennungen';
import type { Sicht, SichtDaten } from './baum';
import { bedingungsfelder } from './felder';

/** Ab dieser Version versteht Ablago `je_feld` an Ansichten in Paketen (#2652). Ältere übergehen die Angabe. */
export const DMS_SICHT_JE_FELD_AB = '0.359.0';

/** Höchstens so viele Einträge je Ansicht; darüber zählen die mit den meisten Mappen. */
export const EINTRAEGE_MAX = 1000;

/** Trennt die Id der Ansicht vom Wert – in Ids (UUID) kommt das Zeichen nicht vor. */
const TRENNER = '~';

/** Ein Wert mit der Zahl seiner Mappen; `titel` bei Verweisen der Titel der Zielmappe. */
export interface Sichteintrag {
  wert: string;
  anzahl: number;
  titel?: string;
}

/** Eingabe (Werkbank, Paket, Schnittstelle): eine Feldkennung oder nichts. */
export const bereinigeJeFeld = (v: unknown): string | null => (typeof v === 'string' && SCHLUESSEL.test(v) ? v : null);

/** Felder, nach denen eine Ansicht aufteilen kann: Auswahl und Verweis. */
export const jeFelder = (typ: Pick<Mappentyp, 'felder'>): Feld[] =>
  bedingungsfelder([typ]).flatMap((f) => (f.feld && (f.art === 'auswahl' || f.art === 'referenz') ? [f.feld] : []));

/** Das Feld, nach dem die Ansicht aufteilt – nur mit genau einem eigenen Mappentyp, der es (noch) hat. */
export function jeFeldVon(s: Pick<SichtDaten, 'jeFeld' | 'typen'>, typen: ReadonlyMap<string, Mappentyp>): Feld | undefined {
  if (!s.jeFeld || s.typen.length !== 1 || s.typen[0] === ALLE_TYPEN) return undefined;
  const typ = typen.get(s.typen[0]);
  return typ && jeFelder(typ).find((f) => f.key === s.jeFeld);
}

/** Id eines Eintrags; steht so auch in der Adresse. */
export const eintragId = (sichtId: string, wert: string) => `${sichtId}${TRENNER}${encodeURIComponent(wert)}`;

/** Ansicht und Wert aus der Id eines Eintrags; null = kein Eintrag. */
export function teileEintragId(id: string | undefined): { sichtId: string; wert: string } | null {
  const i = id?.indexOf(TRENNER) ?? -1;
  if (!id || i < 1) return null;
  try {
    const wert = decodeURIComponent(id.slice(i + 1));
    return wert ? { sichtId: id.slice(0, i), wert } : null;
  } catch {
    return null;
  }
}

/** Ist das ein Eintrag einer dynamischen Ansicht? Nur sie gibt es in der Ablage, nicht in der Werkbank. */
export const istEintrag = (s: Pick<Sicht, 'id'>) => s.id.includes(TRENNER);

/** So viele Einträge stehen zuerst da, der Rest nach „Alle … anzeigen“. */
const EINTRAEGE_SICHTBAR = 10;

/**
 * Die Kinder einer Ansicht, wie der Baum sie zeigt: viele Einträge gekürzt, der offene immer dabei. `mehr` = Zahl aller
 * Einträge, wenn welche fehlen.
 */
export function gekuerzt<T extends Pick<Sicht, 'id'>>(kinder: T[], ganz: boolean, aktiv?: string): { kinder: T[]; mehr?: number } {
  const eintraege = kinder.filter(istEintrag);
  if (ganz || eintraege.length <= EINTRAEGE_SICHTBAR + 1) return { kinder };
  const zuerst = new Set(eintraege.slice(0, EINTRAEGE_SICHTBAR).map((s) => s.id));
  return { kinder: kinder.filter((s) => !istEintrag(s) || zuerst.has(s.id) || s.id === aktiv), mehr: eintraege.length };
}

/** Der Eintrag als Ansicht. Ohne Titel (Verweis, noch nicht geladen) heißt er wie die Ansicht. */
export function eintragSicht(s: Sicht, feld: Feld, wert: string, o: { titel?: string; stelle?: number } = {}): Sicht {
  return {
    ...s,
    id: eintragId(s.id, wert),
    name: feld.typ === 'auswahl' ? optionText(feld, wert) : (o.titel ?? s.name),
    beschreibung: '',
    beschriftungen: null,
    symbol: null,
    elternId: s.id,
    // Nach den Unteransichten, in der Reihenfolge der Einträge.
    position: 1_000_000 + (o.stelle ?? 0),
    bedingungen: [
      ...s.bedingungen,
      { art: 'feld', feld: feld.key, op: feld.typ === 'auswahl' ? 'einerVon' : 'zeigtAuf', wert: { art: 'fest', wert: [wert] } },
    ],
    // Die Regeln erbt er von der Ansicht (#148).
    berechtigungen: null,
    jeFeld: null,
  };
}

/** Alle Ansichten, dazu die mit dieser Id, wenn sie ein Eintrag einer dynamischen Ansicht ist. */
export function mitEintrag(alle: Sicht[], id: string | undefined, typen: ReadonlyMap<string, Mappentyp>): Sicht[] {
  const x = teileEintragId(id);
  const s = x && alle.find((y) => y.id === x.sichtId);
  const feld = s && jeFeldVon(s, typen);
  return x && s && feld ? [...alle, eintragSicht(s, feld, x.wert)] : alle;
}

/** Reihenfolge der Einträge: Auswahl wie am Feld (unbekannte Werte zuletzt), Verweise nach Titel. */
export function ordneEintraege(feld: Feld, eintraege: Sichteintrag[]): Sichteintrag[] {
  const stelle = new Map((feld.typ === 'auswahl' ? (feld.optionen ?? []) : []).map((o, i) => [o, i] as const));
  const von = (e: Sichteintrag) => stelle.get(e.wert) ?? stelle.size;
  const name = (e: Sichteintrag) => e.titel ?? e.wert;
  return [...eintraege].sort((a, b) => von(a) - von(b) || name(a).localeCompare(name(b), 'de', { numeric: true }));
}
