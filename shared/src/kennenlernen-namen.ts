/**
 * Kennenlernen (#2658): Wo aus einer Antwort eine Organisation oder Person wird, schlägt Ablago vor, wen es schon kennt –
 * aus der Ablage und aus dem Gespräch. Welches Feld das ist, ergibt sich aus den Folgen; das Paket muss nichts angeben.
 */
import type { Antwort, Folge, FrageAngabe, MappenAngabe } from './kennenlernen';
import { texteAus, zeilenAus, type Durchgang, type Schritt } from './kennenlernen-ablauf';
import type { Folgen } from './kennenlernen-folgen';
import { falte } from './suche';

/** Mappentypen, deren Mappen vorgeschlagen werden, mit dem Feld, in dem der Name landet. */
const NAMENSFELD = { 'basis:organisation': 'name', 'basis:person': 'nachname' } as const;
export type NamensTyp = keyof typeof NAMENSFELD;
export const NAMENSTYPEN = Object.keys(NAMENSFELD) as NamensTyp[];
const istNamensTyp = (typ: string): typ is NamensTyp => typ in NAMENSFELD;

/** Jemand, den Ablago schon kennt. */
export interface Bekannt {
  typ: NamensTyp;
  name: string;
  /** Art einer Organisation, etwa „Bank“. */
  art?: string[];
  /** Es gibt schon eine Mappe, nicht nur eine Antwort im Gespräch. */
  da?: boolean;
  /** Hat eine Art, die im Feld gemeint ist (setzt {@link bekannteFuer}). */
  passt?: boolean;
}

/** Was in einem Feld gemeint ist: diese Mappentypen, am ehesten von dieser Art. */
export interface Namensfeld {
  typen: NamensTyp[];
  art: string[];
}

/** So viele Vorschläge zeigt das Feld auf einmal. */
const VORSCHLAEGE_MAX = 30;

/** Alle Mappen einer Angabe, auch die, auf die sie verweist. */
const samt = (m: MappenAngabe): MappenAngabe[] => [
  m,
  ...Object.values(m.werte).flatMap((w) => (typeof w === 'object' && 'mappe' in w ? samt(w.mappe) : [])),
];
const mappenIn = (folgen: Folge[] | undefined) => (folgen ?? []).flatMap((f) => ('mappe' in f ? samt(f.mappe) : []));

/** Wird aus der Antwort auf diese Frage eine Organisation oder Person? Bei „zeilen“ geht es um den Anbieter. */
export function namensfeld(d: Durchgang, jetzt: Schritt, f: FrageAngabe): Namensfeld | null {
  if (!['eingabe', 'liste', 'zeilen'].includes(f.art) || f.ich) return null;
  const eigene = mappenIn(f.folgt).map((m) => ({ m, platz: f.art === 'zeilen' ? ['{anbieter}'] : ['{wert}', `{${f.schluessel}}`] }));
  // „Privat“ oder „Hausverwaltung“: Steht die Antwort schon fest, zählt nur ihre Folge.
  const antworten = jetzt.fragen.flatMap((x) => {
    const da = texteAus(d.lies(x.schluessel, jetzt));
    return (x.antworten ?? []).filter((a) => !da.length || da.includes(a.schluessel)).flatMap((a) => mappenIn(a.folgt));
  });
  const andere = [
    ...(jetzt.seite.mappe ? samt(jetzt.seite.mappe) : []),
    ...jetzt.fragen.filter((x) => x !== f).flatMap((x) => mappenIn(x.folgt)),
    ...antworten,
  ].map((m) => ({ m, platz: f.art === 'eingabe' ? [`{${f.schluessel}}`] : [] }));
  const treffer = [...eigene, ...andere].flatMap(({ m, platz }) => {
    const { typ } = m;
    return istNamensTyp(typ) && platz.includes(String(m.werte[NAMENSFELD[typ]])) ? [{ typ, art: m.werte.art }] : [];
  });
  if (!treffer.length) return null;
  return {
    typen: [...new Set(treffer.map((x) => x.typ))],
    art: [...new Set(treffer.flatMap((x) => (typeof x.art === 'string' ? [x.art] : [])))],
  };
}

/** Wen die Person im Gespräch schon genannt hat, ohne die Menschen im Haushalt. */
export const genannte = ({ mappen }: Folgen): Bekannt[] =>
  mappen.flatMap(({ typ, name, werte, schluessel }) =>
    istNamensTyp(typ) && name.trim() && !schluessel.startsWith('mappe:basis:person:person')
      ? [{ typ, name: name.trim(), ...(typeof werte.art === 'string' ? { art: [werte.art] } : {}) }]
      : [],
  );

const gleich = (a: string, b: string) => falte(a.trim()) === falte(b.trim());

/** Wer zu diesem Feld passt, jeder Name einmal: erst die passende Art, dann nach dem Alphabet. */
export function bekannteFuer(feld: Namensfeld, alle: Bekannt[]): Bekannt[] {
  const aus = new Map<string, Bekannt>();
  for (const x of alle) {
    const k = falte(x.name.trim());
    if (!feld.typen.includes(x.typ)) continue;
    const bisher = aus.get(k);
    aus.set(k, { ...x, ...bisher, art: [...(bisher?.art ?? []), ...(x.art ?? [])], da: !!(bisher?.da || x.da) });
  }
  const passt = (x: Bekannt) => x.art?.some((a) => feld.art.includes(a)) ?? false;
  return [...aus.values()]
    .map((x) => ({ ...x, passt: passt(x) }))
    .sort((a, b) => Number(b.passt) - Number(a.passt) || a.name.localeCompare(b.name));
}

/** Vorschläge zum Getippten; `bekannte` ist schon sortiert. Die passende Art bleibt vorn, darin, was mit dem Getippten beginnt. */
export function namensVorschlaege(text: string, bekannte: Bekannt[]): Bekannt[] {
  const gesucht = falte(text.trim());
  const woerter = gesucht.split(/\s+/).filter(Boolean);
  const treffer = bekannte.filter((x) => woerter.every((w) => falte(x.name).includes(w)));
  const rang = (x: Bekannt) => (x.passt ? 0 : 2) + (falte(x.name).startsWith(gesucht) ? 0 : 1);
  return treffer.sort((a, b) => rang(a) - rang(b)).slice(0, VORSCHLAEGE_MAX);
}

/** Heißt jemand genau so? Das Getippte selbst zählt im Gespräch schon als genannt. */
export const istBekannt = (text: string, bekannte: Bekannt[]) => bekannte.some((x) => gleich(x.name, text));
/** … und gibt es dafür schon eine Mappe? */
export const gibtEs = (text: string, bekannte: Bekannt[]) =>
  istBekannt(
    text,
    bekannte.filter((x) => x.da),
  );

/** Rechtsformen am Ende sagen nichts darüber, ob es dieselbe Firma ist. */
const RECHTSFORM = /\s+(?:g?gmbh|mbh|ag|kg|kgaa|ohg|ug|gbr|se|eg|e\.?\s?v\.?|e\.?\s?k\.?|vvag|ltd|inc)$/;
function kern(name: string): string {
  let x = falte(name)
    .replace(/&\s*co\.?/g, ' ')
    .replace(/\(haftungsbeschrankt\)/g, ' ')
    .replace(/[,;]/g, ' ')
    .trim();
  while (RECHTSFORM.test(x)) x = x.replace(RECHTSFORM, '').trim();
  return x.replace(/[^\p{L}\p{N}]/gu, '');
}

/** Wie viele Zeichen anders, zu viel oder zu wenig sind; zwei vertauschte zählen einmal. */
function unterschied(a: string, b: string): number {
  const z = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, k) => (i && k ? 0 : i + k)));
  for (let i = 1; i <= a.length; i++)
    for (let k = 1; k <= b.length; k++) {
      z[i][k] = Math.min(z[i - 1][k] + 1, z[i][k - 1] + 1, z[i - 1][k - 1] + Number(a[i - 1] !== b[k - 1]));
      if (i > 1 && k > 1 && a[i - 1] === b[k - 2] && a[i - 2] === b[k - 1]) z[i][k] = Math.min(z[i][k], z[i - 2][k - 2] + 1);
    }
  return z[a.length][b.length];
}

/** Ab so vielen Zeichen ist ein Tippfehler denkbar, ab der zweiten Zahl auch zwei. Zahlen zählen nie als Tippfehler. */
const TIPPFEHLER_AB = [5, 12] as const;

/** „Ahorn Versicherungen“ statt „Ahorn Versicherung AG“: jemand Bekanntes, das wohl gemeint ist – nie, wenn es den Namen genau so schon gibt. */
export function fastGleich(text: string, bekannte: Bekannt[]): Bekannt | undefined {
  const x = kern(text);
  if (x.length < 2 || gibtEs(text, bekannte)) return undefined;
  const erlaubt = TIPPFEHLER_AB.filter((n) => x.length >= n).length;
  const ziffern = (s: string) => s.replace(/\D/g, '');
  const mit = bekannte.flatMap((b) => {
    const y = kern(b.name);
    if (!y || gleich(text, b.name) || Math.abs(x.length - y.length) > erlaubt || ziffern(x) !== ziffern(y)) return [];
    const n = unterschied(x, y);
    return n <= erlaubt ? [{ b, n }] : [];
  });
  return mit.sort((a, b) => a.n - b.n)[0]?.b;
}

/** Namen in einer Antwort, jeder mit der Antwort, die gälte, wenn er anders hieße. `ich`: nur für eigene Verträge steht der Anbieter da. */
export function namenIn(f: FrageAngabe, a: Antwort | undefined, ich: string): Array<{ name: string; statt(neu: string): Antwort }> {
  if (f.art === 'eingabe') return typeof a === 'string' && a.trim() ? [{ name: a, statt: (neu) => neu }] : [];
  if (f.art === 'liste') {
    const l = texteAus(a);
    return l.flatMap((name, i) => (name.trim() ? [{ name, statt: (neu: string) => l.map((x, k) => (k === i ? neu : x)) }] : []));
  }
  const l = zeilenAus(a);
  return l.flatMap((z, i) =>
    z.wer === ich && z.anbieter?.trim()
      ? [{ name: z.anbieter, statt: (neu: string) => l.map((x, k) => (k === i ? { ...x, anbieter: neu } : x)) }]
      : [],
  );
}
