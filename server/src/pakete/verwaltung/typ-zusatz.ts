/**
 * Zusätze eines Pakets an den Mappentypen eines anderen (#2441, shared/src/pakete/typzusatz.ts) anwenden und
 * zurücknehmen. Gerechnet wird immer aus dem, was das ergänzte Paket selbst mitbringt (`TypGrund`), und allen Zusätzen:
 *
 * - Ein **Update des ergänzten Pakets** plant und schreibt den Mappentyp samt Zusätzen – so, als brächte es sie selbst mit.
 * - Kommt, ändert sich oder geht ein **Zusatz**, zieht Ablago den Unterschied an Mappentyp und Paketstand nach.
 *
 * Was die Verwaltung selbst geändert hat, bleibt (`mische`); ein Auswahlwert, den eine Mappe nutzt, bleibt immer.
 */
import { typKennung } from '../../../../shared/src/kennungen';
import { liesFeldErkennung } from '../../../../shared/src/erkennung';
import { ERKENNBAR_AN_MAX, type Feld, type Mappentyp } from '../../../../shared/src/model';
import type { FeldGrund, FeldZusatz, InstalliertesPaket, TypGrund, TypZusatz } from '../../../../shared/src/pakete';
import { type TypBild, typBild } from '../../../../shared/src/typvergleich';
import { pruefwert } from '../vorgaben';
import type { Paket, PaketTyp } from './format';

type Obj = Record<string, unknown>;
/** Paket mit Zusätzen – installiert oder im selben Durchgang. */
export type Zusatzpaket = Pick<InstalliertesPaket, 'id' | 'typzusaetze'>;

const istObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const leer = (v: unknown) =>
  v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length) || (istObj(v) && !Object.keys(v).length);
const gleich = (a: unknown, b: unknown) => (leer(a) && leer(b)) || pruefwert([a ?? null]) === pruefwert([b ?? null]);
const vereint = (a: readonly string[] | undefined, b: readonly string[] | undefined) => [...new Set([...(a ?? []), ...(b ?? [])])];
const TEILE = ['optionen', 'hilfe', 'erkennung', 'beschriftungen'] as const;

/** Zusätze aus den Paketen für einen Mappentyp (`paket:schluessel`), immer in derselben Reihenfolge. */
export const zusaetzeFuer = (pakete: readonly Zusatzpaket[], typ: string): TypZusatz[] =>
  [...pakete].sort((a, b) => (a.id < b.id ? -1 : 1)).flatMap((p) => (p.typzusaetze ?? []).filter((z) => z.typ === typ));

/** Fügt `dazu` in eine Liste ein: vor `vor`, sonst ans Ende; was schon da ist, bleibt an seiner Stelle. */
function eingefuegt(liste: readonly string[], dazu: readonly string[], vor: string | undefined): string[] {
  const neu = dazu.filter((o) => !liste.includes(o));
  const i = vor === undefined ? -1 : liste.indexOf(vor);
  return i < 0 ? [...liste, ...neu] : [...liste.slice(0, i), ...neu, ...liste.slice(i)];
}

/** „A, B oder C: x, y“ mit weiteren Wörtern vor dem „oder“; ohne Text „X, Y oder Z“. */
export function erkennbarMit(text: string, woerter: readonly string[]): string {
  if (!woerter.length) return text;
  // Der Teil bis „:“, „;“ oder „ mit “ nennt, was der Brief ist; danach steht, was dazu passen muss.
  const i = text.search(/[:;]| mit /);
  const kopf = i < 0 ? text : text.slice(0, i);
  const namen = kopf
    .split(/,| oder /)
    .map((x) => x.trim())
    .filter(Boolean);
  // Was nicht mehr in die Länge passt, fällt hinten weg.
  for (let alle = vereint(namen, woerter); alle.length > namen.length; alle = alle.slice(0, -1)) {
    const neu = alle.length > 1 ? `${alle.slice(0, -1).join(', ')} oder ${alle.at(-1)}` : alle[0];
    const ganz = neu + (i < 0 ? '' : text.slice(i));
    if (ganz.length <= ERKENNBAR_AN_MAX) return ganz;
  }
  return text;
}

/** Erkennungswörter eines Felds mit denen des Zusatzes; ohne Erkennung schaltet ein Zusatz sie ein. */
function erkennungMit(roh: unknown, w: NonNullable<FeldZusatz['woerter']>): Obj {
  const e = istObj(roh) ? roh : {};
  const da = (istObj(e.woerter) ? e.woerter : {}) as NonNullable<FeldZusatz['woerter']>;
  const jeOption = { ...da.jeOption };
  for (const [o, l] of Object.entries(w.jeOption ?? {})) jeOption[o] = vereint(jeOption[o], l);
  return { ...e, woerter: { ...da, ...(w.vor ? { vor: vereint(da.vor, w.vor) } : {}), ...(w.jeOption ? { jeOption } : {}) } };
}

/** Beschriftungen je Sprache: Auswahlwerte dazu, Hilfe hinten dran. */
function beschriftungenMit(roh: unknown, b: NonNullable<FeldZusatz['beschriftungen']>): Obj {
  const erg: Obj = { ...(istObj(roh) ? roh : {}) };
  for (const [sprache, x] of Object.entries(b)) {
    const da = istObj(erg[sprache]) ? erg[sprache] : {};
    erg[sprache] = {
      ...da,
      ...(x.optionen ? { optionen: { ...x.optionen, ...(da.optionen as Obj | undefined) } } : {}),
      ...(x.hilfe ? { hilfe: hilfeMit(da.hilfe as string | undefined, x.hilfe) } : {}),
    };
  }
  return erg;
}

const hilfeMit = (da: string | undefined, dazu: string) => (da ? `${da} ${dazu}` : dazu);

function feldMit(f: FeldGrund, z: FeldZusatz): FeldGrund {
  return {
    ...f,
    ...(z.optionen && f.optionen ? { optionen: eingefuegt(f.optionen, z.optionen, z.vor) } : {}),
    ...(z.hilfe ? { hilfe: hilfeMit(f.hilfe, z.hilfe) } : {}),
    ...(z.woerter ? { erkennung: erkennungMit(f.erkennung, z.woerter) } : {}),
    ...(z.beschriftungen ? { beschriftungen: beschriftungenMit(f.beschriftungen, z.beschriftungen) } : {}),
  };
}

/** Ein Feld mit allen Zusätzen. */
const feldMitAllen = (f: FeldGrund, key: string, zusaetze: readonly TypZusatz[]) =>
  zusaetze.flatMap((z) => z.felder?.filter((x) => x.key === key) ?? []).reduce(feldMit, f);

/** Felder, die einer der Zusätze anfasst. */
const beruehrt = (zusaetze: readonly TypZusatz[]) => new Set(zusaetze.flatMap((z) => z.felder?.map((f) => f.key) ?? []));
const mitErkennbar = (zusaetze: readonly TypZusatz[]) => zusaetze.some((z) => z.erkennbarAn);
const erkennbarMitAllen = (text: string, zusaetze: readonly TypZusatz[]) =>
  erkennbarMit(
    text,
    zusaetze.flatMap((z) => z.erkennbarAn ?? []),
  );

/** Der Mappentyp aus dem Paket, wie er mit den Zusätzen aussieht – für Vorschau, Anlegen und Update. */
export function paketTypMit(t: PaketTyp, zusaetze: readonly TypZusatz[]): PaketTyp {
  if (!zusaetze.length) return t;
  const keys = beruehrt(zusaetze);
  return {
    ...t,
    ...(mitErkennbar(zusaetze) ? { erkennbarAn: erkennbarMitAllen(t.erkennbarAn ?? '', zusaetze) } : {}),
    felder: t.felder.map((f) => (keys.has(f.key) ? ({ ...f, ...feldMitAllen(f as FeldGrund, f.key, zusaetze) } as typeof f) : f)),
  };
}

/** Das Paket mit den Zusätzen der anderen Pakete an seinen Mappentypen. */
export const paketMit = <P extends Pick<Paket, 'manifest' | 'typen'>>(p: P, andere: readonly Zusatzpaket[]): P => ({
  ...p,
  typen: p.typen.map((t) => paketTypMit(t, zusaetzeFuer(andere, typKennung(p.manifest.id, t.schluessel)))),
});

const teileVon = (o: Obj): FeldGrund => Object.fromEntries(TEILE.filter((k) => !leer(o[k])).map((k) => [k, o[k]]));

/** Die ergänzten Teile, wie das Paket selbst sie mitbringt – beim Anlegen und bei jedem Update neu gemerkt. */
function grundAusPaket(t: PaketTyp, zusaetze: readonly TypZusatz[]): TypGrund {
  const keys = beruehrt(zusaetze);
  return {
    ...(mitErkennbar(zusaetze) ? { erkennbarAn: t.erkennbarAn ?? '' } : {}),
    felder: Object.fromEntries(
      t.felder
        .filter((f) => keys.has(f.key))
        .map((f) => [f.key, teileVon({ ...f, erkennung: liesFeldErkennung(f.erkennung, f.typ, f.optionen) })]),
    ),
  };
}

/** `grundAusPaket` je Mappentyp, den ein anderes Paket ergänzt. */
export function gruendeAusPaket(p: Pick<Paket, 'manifest' | 'typen'>, andere: readonly Zusatzpaket[]): Record<string, TypGrund> {
  const paare = p.typen.map((t) => [t, zusaetzeFuer(andere, typKennung(p.manifest.id, t.schluessel))] as const);
  return Object.fromEntries(paare.filter(([, z]) => z.length).map(([t, z]) => [t.schluessel, grundAusPaket(t, z)]));
}

/** Fehlt etwas im Grund, hat es noch kein Zusatz berührt: Dann gilt der Paketstand. */
function grundErgaenzt(grund: TypGrund | undefined, stand: TypBild, zusaetze: readonly TypZusatz[]): TypGrund {
  const felder = { ...grund?.felder };
  for (const k of beruehrt(zusaetze)) {
    const f = stand.felder.find((x) => x.key === k);
    if (!(k in felder) && f) felder[k] = teileVon(f.werte);
  }
  const erkennbarAn = grund?.erkennbarAn ?? (mitErkennbar(zusaetze) ? (stand.erkennbarAn ?? '') : undefined);
  return { ...(erkennbarAn === undefined ? {} : { erkennbarAn }), felder };
}

/** Auswahlwerte von `alt` nach `neu`: Eigene und genutzte bleiben, neue stehen vor dem Wert, vor dem sie im Paket stehen. */
function mischeOptionen(jetzt: readonly string[], alt: readonly string[], neu: readonly string[], genutzt: ReadonlySet<string>): string[] {
  const erg = jetzt.filter((o) => neu.includes(o) || !alt.includes(o) || genutzt.has(o));
  for (const [i, o] of [...neu.entries()].reverse()) {
    if (erg.includes(o) || alt.includes(o)) continue;
    const nach = neu.slice(i + 1).find((x) => erg.includes(x));
    erg.splice(nach === undefined ? erg.length : erg.indexOf(nach), 0, o);
  }
  return erg;
}

/** Drei Stände mischen: Ungeändertes wird `neu`, in Geändertem kommt nur der Unterschied von `alt` zu `neu` dazu. */
function mische(jetzt: unknown, alt: unknown, neu: unknown): unknown {
  if (gleich(jetzt, alt)) return neu;
  if (gleich(alt, neu)) return jetzt;
  if (Array.isArray(jetzt) && [alt, neu].every((x) => leer(x) || Array.isArray(x))) {
    const [a, n] = [alt ?? [], neu ?? []] as string[][];
    return [...jetzt.filter((x) => n.includes(x) || !a.includes(x)), ...n.filter((x) => !a.includes(x) && !jetzt.includes(x))];
  }
  if (istObj(jetzt) && [alt, neu].every((x) => leer(x) || istObj(x))) {
    const [a, n] = [alt ?? {}, neu ?? {}] as Obj[];
    const erg = { ...jetzt };
    for (const k of new Set([...Object.keys(a), ...Object.keys(n)])) {
      const w = mische(jetzt[k], a[k], n[k]);
      if (leer(w)) delete erg[k];
      else erg[k] = w;
    }
    return erg;
  }
  return jetzt;
}

/** Teile eines Felds von `alt` nach `neu`. */
function mischeTeile(jetzt: FeldGrund, alt: FeldGrund, neu: FeldGrund, typ: Feld['typ'], genutzt: ReadonlySet<string>): FeldGrund {
  const optionen = jetzt.optionen && mischeOptionen(jetzt.optionen, alt.optionen ?? [], neu.optionen ?? [], genutzt);
  // Verglichen wird die Erkennung, wie Ablago sie liest – Wörter zu Werten, die es nicht gibt, zählen nicht.
  const e = (x: FeldGrund, o: readonly string[] | undefined) => liesFeldErkennung(x.erkennung, typ, o) ?? undefined;
  const erkennung = mische(e(jetzt, jetzt.optionen), e(alt, alt.optionen), e(neu, neu.optionen));
  return teileVon({
    optionen,
    hilfe: mische(jetzt.hilfe, alt.hilfe, neu.hilfe),
    erkennung: liesFeldErkennung(erkennung, typ, optionen),
    beschriftungen: mische(jetzt.beschriftungen, alt.beschriftungen, neu.beschriftungen),
  });
}

const ohneTeile = (o: Obj) => Object.fromEntries(Object.entries(o).filter(([k]) => !(TEILE as readonly string[]).includes(k)));

/** Ein Mappentyp, dessen Zusätze sich ändern. */
export interface ZusatzWechsel {
  typ: Mappentyp;
  /** Paketstand des Typs; fehlt nur bei Installationen vor #653. */
  stand: TypBild | undefined;
  grund: TypGrund | undefined;
  alt: readonly TypZusatz[];
  neu: readonly TypZusatz[];
  /** Auswahlwerte, die Mappen nutzen, je Feld. */
  genutzt: ReadonlyMap<string, ReadonlySet<string>>;
}

/** Zieht den Wechsel von `alt` zu `neu` an Mappentyp und Paketstand nach. */
export function wechsleZusaetze(x: ZusatzWechsel): { typ: Mappentyp; stand: TypBild; grund: TypGrund } {
  const stand = x.stand ?? typBild(x.typ);
  const alle = [...x.alt, ...x.neu];
  const grund = grundErgaenzt(x.grund, stand, alle);
  const keys = beruehrt(alle);
  const wechsel = (key: string, jetzt: FeldGrund, art: Feld['typ'], genutzt: ReadonlySet<string>) => {
    const g = grund.felder[key] ?? {};
    return mischeTeile(jetzt, feldMitAllen(g, key, x.alt), feldMitAllen(g, key, x.neu), art, genutzt);
  };
  const erkennbar = (jetzt: string) =>
    grund.erkennbarAn === undefined
      ? jetzt
      : (mische(jetzt, erkennbarMitAllen(grund.erkennbarAn, x.alt), erkennbarMitAllen(grund.erkennbarAn, x.neu)) as string);

  const vorher = new Map<string, FeldGrund>();
  const felder = x.typ.felder.map((f): Feld => {
    if (!keys.has(f.key) || !(f.key in grund.felder)) return f;
    const jetzt = teileVon(f as unknown as Obj);
    vorher.set(f.key, jetzt);
    return { ...ohneTeile(f as unknown as Obj), ...wechsel(f.key, jetzt, f.typ, x.genutzt.get(f.key) ?? new Set()) } as unknown as Feld;
  });
  const standFelder = stand.felder.map((s) => {
    const f = felder.find((y) => y.key === s.key);
    if (!f || !vorher.has(s.key)) return s;
    const jetzt = teileVon(s.werte);
    // War das Feld wie im Paketstand, bleibt es das – auch mit einem Wert, den nur noch Mappen nutzen.
    const teile = gleich(jetzt, vorher.get(s.key)) ? teileVon(f as unknown as Obj) : wechsel(s.key, jetzt, f.typ, new Set());
    return { ...s, werte: { ...ohneTeile(s.werte), ...teile } };
  });
  return {
    typ: { ...x.typ, erkennbarAn: erkennbar(x.typ.erkennbarAn ?? ''), felder },
    stand: { ...stand, erkennbarAn: erkennbar(stand.erkennbarAn ?? ''), felder: standFelder },
    grund,
  };
}

/** Was von einem Zusatz oder Steckbrief ins Leere geht: Mappentyp, Feld oder Auswahlwert gibt es nicht (mehr). */
export function ohneZiel(
  p: Pick<InstalliertesPaket, 'typzusaetze' | 'steckbriefe'>,
  felderVon: (typ: string) => readonly FeldArt[] | null,
) {
  const erg: string[] = [];
  const feld = (typ: string, key: string, passt: (f: FeldArt) => boolean = () => true) => {
    const f = felderVon(typ)?.find((x) => x.key === key);
    if (!f || !passt(f)) erg.push(`${typ}.${key}`);
  };
  for (const z of p.typzusaetze ?? []) {
    if (!felderVon(z.typ)) erg.push(z.typ);
    else for (const f of z.felder ?? []) feld(z.typ, f.key, (x) => !(f.optionen || f.woerter?.jeOption) || x.typ === 'auswahl');
  }
  for (const s of (p.steckbriefe ?? []).filter((y) => y.typ.includes(':'))) {
    if (!felderVon(s.typ)) erg.push(s.typ);
    else {
      for (const [k, v] of Object.entries(s.werte ?? {})) feld(s.typ, k, (f) => !!f.optionen?.includes(v));
      for (const k of [...Object.keys(s.woerter ?? {}), ...(s.offen ?? [])]) feld(s.typ, k);
    }
  }
  return [...new Set(erg)];
}

/** Was `ohneZiel` von einem Feld wissen muss. */
export type FeldArt = Pick<Feld, 'key' | 'typ'> & { optionen?: readonly string[] };
