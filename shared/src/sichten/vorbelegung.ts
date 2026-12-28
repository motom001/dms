/**
 * Vorbelegung einer Ansicht (#2651): Was eine neue Mappe schon mitbringt, wenn sie in einer Ansicht entsteht – aus den
 * eindeutigen Bedingungen (ein Feld ist genau dieser Wert) und aus den Werten unter „Neue Mappe“ der Ansicht. Dazu, was
 * der Mappe noch fehlt, um in der Ansicht zu erscheinen. Reine Funktionen für Server, Oberfläche und Tests.
 */
import { leseProzent, leseZeitraum } from '../feldarten';
import type { Feld, Mappentyp, Wert, Werte } from '../model/basis';
import { leseZahl } from '../model';
import { kreisVon } from '../nummernkreis';
import { istTeiltyp } from '../teile';
import { SCHLUESSEL } from '../kennungen';
import { type Aufloesung, erfuellt, filterFuer } from './aufloesen';
import { vorbelegungAus } from './auswahlfilter';
import { mitNachkommen, type Sicht, typenDerSicht } from './baum';
import type { Bedingung, Feldbedingung } from './bedingungen';

/**
 * Ab dieser Version füllt Ablago eine neue Mappe aus der Ansicht vor und versteht `vorbelegung` an Ansichten in Paketen
 * (#2651). Ältere übergehen die Angabe. Beim Einreihen auf die Version setzen, mit der es erscheint.
 */
export const DMS_SICHT_VORBELEGUNG_AB = '0.359.0';

/** Höchstens so viele Felder belegt eine Ansicht vor. */
export const SICHT_VORBELEGUNG_MAX = 50;

/** Feldarten, die eine Ansicht nicht vorbelegt: Passwörter nie, Tabellen und Zusammengesetztes haben keinen eigenen Wert. */
const OHNE = new Set<string>(['passwort', 'tabelle', 'zusammengesetzt']);

/** Felder eines Mappentyps, die eine Ansicht vorbelegen kann. */
export const vorbelegbareFelder = (typ: Pick<Mappentyp, 'felder'>) => typ.felder.filter((f) => !OHNE.has(f.typ) && !f.berechnetVon);

const istWert = (v: unknown): v is NonNullable<Wert> =>
  typeof v === 'string'
    ? v.trim() !== '' && v.length <= 5000
    : typeof v === 'number'
      ? Number.isFinite(v)
      : typeof v === 'boolean' ||
        (Array.isArray(v)
          ? v.length > 0 && v.length <= 200 && v.every((x) => typeof x === 'string' && x !== '')
          : !!v && typeof v === 'object' && ('betrag' in v ? typeof v.betrag === 'number' : 'anzahl' in v && typeof v.anzahl === 'number'));

/** Eingabe (Werkbank, Paket, Schnittstelle) bereinigen: gültige Kennungen mit einem Wert; null = nichts vorbelegt. */
export function bereinigeSichtVorbelegung(e: unknown): Werte | null {
  if (!e || typeof e !== 'object' || Array.isArray(e)) return null;
  const paare = Object.entries(e)
    .filter((x): x is [string, NonNullable<Wert>] => SCHLUESSEL.test(x[0]) && istWert(x[1]))
    .slice(0, SICHT_VORBELEGUNG_MAX);
  return paare.length ? Object.fromEntries(paare) : null;
}

/** Wer gerade anlegt und welcher Tag ist – mehr weiß die Oberfläche nicht. */
export type VorbelegungsLage = Pick<Aufloesung, 'heute' | 'ich' | 'merkmale'>;

/**
 * Die Ansicht, deren Bedingungen für eine neue Mappe dieses Typs gelten: sie selbst oder – wenn sie nur gruppiert – die
 * einzige Unteransicht mit dem Typ. Zeigen mehrere Unteransichten den Typ, ist nichts eindeutig (undefined).
 */
function zustaendig(alle: Sicht[], id: string, typId: string): Sicht | undefined {
  const mit = mitNachkommen(alle, id).filter((s) => !s.aus && typenDerSicht(s, [typId]).includes(typId));
  return mit.find((s) => s.id === id) ?? (mit.length === 1 ? mit[0] : undefined);
}

/** „Heute“ und „aktueller Benutzer“ als feste Werte, damit auch sie eindeutig sind. */
const festgelegt = (b: Bedingung, typ: Mappentyp, a: VorbelegungsLage): Feldbedingung[] => {
  if (b.art !== 'feld') return [];
  if (b.op === 'zeigtAuf' && b.wert?.art === 'ich') return [{ ...b, wert: { art: 'fest', wert: [a.ich] } }];
  if (b.op !== 'gleich' || b.wert?.art !== 'heute') return [b];
  const [f] = filterFuer({ bedingungen: [b] }, [typ], { ...a, meineRollen: [] });
  return f?.art === 'feld' && typeof f.a === 'string' ? [{ ...b, wert: { art: 'fest', wert: f.a } }] : [];
};

/** Vergleichswert einer Bedingung in der Form, in der das Feld seinen Wert speichert (Zahl, Betrag, Zeitraum). */
function alsFeldwert(f: Feld | undefined, w: string | string[] | boolean): Wert {
  if (f?.typ === 'zahl') return leseZahl(w);
  if (f?.typ === 'prozent') return leseProzent(w);
  if (f?.typ === 'zeitraum') return leseZeitraum(w) ?? null;
  if (f?.typ !== 'betrag') return w;
  const betrag = leseZahl(w);
  return betrag == null ? null : { betrag, waehrung: f.waehrung ?? '' };
}

/**
 * Werte, mit denen eine neue Mappe in dieser Ansicht beginnt: die eindeutigen Bedingungen, darüber die eigenen Werte der
 * Ansicht („Neue Mappe“). Felder, die es nicht (mehr) gibt, und Auswahlwerte, die es nicht mehr gibt, fallen weg.
 */
export function sichtVorbelegung(alle: Sicht[], id: string, typ: Mappentyp, a: VorbelegungsLage): Werte {
  const s = zustaendig(alle, id, typ.id);
  if (!s) return {};
  const felder = new Map(vorbelegbareFelder(typ).map((f) => [f.key, f] as const));
  const ausBedingungen = vorbelegungAus(
    s.bedingungen.flatMap((b) => festgelegt(b, typ, a)),
    typ,
  );
  const aus: Werte = Object.fromEntries(Object.entries(ausBedingungen).map(([k, w]) => [k, alsFeldwert(felder.get(k), w)]));
  Object.assign(aus, alle.find((x) => x.id === id)?.vorbelegung, s.vorbelegung);
  return Object.fromEntries(
    Object.entries(aus).filter(([k, w]) => {
      const f = felder.get(k);
      if (!f || w == null) return false;
      return f.typ !== 'auswahl' || (Array.isArray(w) ? w : [w]).every((o) => (f.optionen ?? []).includes(String(o)));
    }),
  );
}

/** Mappen, auf die diese Werte zeigen: Verweisfeld → Ids. */
export const vorbelegteVerweise = (typ: Pick<Mappentyp, 'felder'>, werte: Werte): Record<string, string[]> =>
  Object.fromEntries(
    typ.felder
      .filter((f) => f.typ === 'referenz' && werte[f.key])
      .map((f) => [f.key, (Array.isArray(werte[f.key]) ? (werte[f.key] as string[]) : [werte[f.key]]).map(String)]),
  );

/** Lässt sich eine Bedingung schon vor dem Speichern beurteilen? Zahl der Dokumente, Favorit, Nummern … erst danach. */
const vorherKlar = (b: Bedingung, typ: Mappentyp): b is Feldbedingung => {
  if (b.art !== 'feld' || b.feld.startsWith('_') || b.wert?.art === 'meineRollen') return false;
  const f = typ.felder.find((x) => x.key === b.feld);
  return !!f && !f.berechnetVon && !kreisVon(f);
};

/**
 * Welche Bedingungen einer neuen Mappe noch fehlen, um in der Ansicht zu erscheinen – leer, wenn sie erscheint oder sich
 * das nicht eindeutig sagen lässt. `a.typVon`: Typ einer verwiesenen Mappe, soweit bekannt.
 */
export function fehltFuerSicht(
  alle: Sicht[],
  id: string,
  typ: Mappentyp,
  werte: Werte,
  a: VorbelegungsLage & { typVon(mappeId: string): string | undefined },
): Feldbedingung[] {
  if (istTeiltyp(typ)) return [];
  const s = zustaendig(alle, id, typ.id);
  if (!s) return [];
  const mappe = { id: '', typId: typ.id, titel: '', werte, dokumente: [], erstellt: '', geaendert: '' };
  const zaehl = { dokumente: () => 0, verknuepfungen: () => 0, typVon: a.typVon };
  return s.bedingungen.filter(
    (b): b is Feldbedingung =>
      vorherKlar(b, typ) &&
      !erfuellt(
        mappe as unknown as Parameters<typeof erfuellt>[0],
        filterFuer({ bedingungen: [b] }, [typ], { ...a, meineRollen: [] }),
        zaehl,
      ),
  );
}
