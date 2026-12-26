/**
 * Briefkopf gegen gefundene Organisation (#2472): IBAN und Umsatzsteuer-Id können sich mehrere Firmen eines Konzerns
 * teilen. Stützen nur sie einen Treffer und nennt der Briefkopf deutlich eine andere Firma, ist er nicht sicher. Kunden-,
 * Vertragsnummer, E-Mail und die anderen Merkmale gehören zu genau einer Firma und bleiben stark. Reine Funktionen.
 */
import type { Mappentyp } from '../model';
import type { Abgleich, Abgleichtreffer, Beleg, Treffer, Vergleichsmappe } from './abgleich';
import type { Briefkopf } from './angaben';
import { artVon, istBriefabsenderTyp, istGeteiltesMerkmal } from './arten';

/** Rechtsformen und Füllwörter: Ob sie dastehen, unterscheidet keine Firmen. */
const OHNE_BEDEUTUNG = new Set(
  'gmbh ggmbh mbh ag kg kgaa ohg ug gbr se eg ev e v vvag partg partgmbb co cie ltd inc plc sa und u der die das für am an im'.split(' '),
);
/** Deutlich eine Firma: Rechtsform oder ein Wort wie „Versicherung“, auch als Teil („Lebensversicherung“). */
const FIRMENWORT =
  /(?<![\p{L}])(?:g?GmbH|mbH|AG|KG|KGaA|OHG|UG|GbR|SE|eG|e\. ?V\.|VVaG|PartG\w*|Ltd\.?|Inc\.?|AOK)(?![\p{L}])|versicherung|krankenkasse|sparkasse|bank(?![\p{L}])|stadtwerke|genossenschaft|verwaltung/iu;

const woerter = (name: string): string[] =>
  name
    .toLocaleLowerCase('de-DE')
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/(?<=\b\p{L})\.(?=\s?\p{L}\b)/gu, ' ')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w && !OHNE_BEDEUTUNG.has(w));

/** Dasselbe Wort, auch in anderer Beugung („Versicherung“, „Versicherungen“), nicht aber mit Zahl („Muster24“). */
function gleichesWort(a: string, b: string): boolean {
  const [kurz, lang] = a.length <= b.length ? [a, b] : [b, a];
  return kurz === lang || (kurz.length >= 5 && lang.startsWith(kurz) && /^\p{L}{1,2}$/u.test(lang.slice(kurz.length)));
}
const alleIn = (a: string[], b: string[]) => a.every((x) => b.some((y) => gleichesWort(x, y)));

/** Kürzel („SWM“ für „Stadtwerke Musterstadt“): ein kurzes Wort, dessen Buchstaben der Reihe nach im Namen stehen. */
function istKuerzel(kurz: string[], lang: string[]): boolean {
  if (kurz.length !== 1 || !/^[a-z]{2,5}$/.test(kurz[0]) || lang.length < 2) return false;
  const ganz = lang.join('');
  if (ganz[0] !== kurz[0][0]) return false;
  let i = -1;
  return [...kurz[0]].every((c) => (i = ganz.indexOf(c, i + 1)) >= 0);
}

/**
 * Vergleicht zwei Firmennamen: `gleich` bis auf Rechtsform, Satzzeichen und Reihenfolge, `aehnlich` bei Kurzname, Zusatz
 * oder Kürzel, sonst `anders`. Ohne vergleichbares Wort gilt „ähnlich“ – dann widerspricht nichts.
 */
export function vergleicheFirma(a: string, b: string): 'gleich' | 'aehnlich' | 'anders' {
  const x = woerter(a);
  const y = woerter(b);
  if (!x.length || !y.length) return 'aehnlich';
  const [gx, gy] = [x.join(''), y.join('')];
  if (gx === gy || (x.length === y.length && alleIn(x, y) && alleIn(y, x))) return 'gleich';
  if (alleIn(x, y) || alleIn(y, x) || istKuerzel(x, y) || istKuerzel(y, x)) return 'aehnlich';
  // Zusammen- oder getrennt geschrieben („Muster Werke“, „Musterwerke“).
  const [kurz, lang] = gx.length <= gy.length ? [gx, gy] : [gy, gx];
  return kurz.length >= 5 && lang.includes(kurz) ? 'aehnlich' : 'anders';
}

/** Der Name aus dem Briefkopf, wenn er deutlich eine Firma nennt. */
export const firmaImBriefkopf = (b: Briefkopf | null | undefined): string | null => (b?.name && FIRMENWORT.test(b.name) ? b.name : null);

/** Namen einer Mappe: ihre Felder der Art „Name“ und ihr Titel. */
function namenVon(typ: Pick<Mappentyp, 'felder'>, werte: Record<string, unknown>, titel?: string): string[] {
  const aus = typ.felder.filter((f) => artVon(f) === 'name').flatMap((f) => [werte[f.key]].flat());
  return [...aus, titel].filter((x): x is string => typeof x === 'string' && !!x.trim());
}

/** Nennt der Briefkopf eine andere Firma als diese Mappe? Ohne bekannten Namen nie. */
export const nenntAndereFirma = (firma: string | null, namen: string[]): firma is string =>
  !!firma && namen.length > 0 && namen.every((n) => vergleicheFirma(firma, n) === 'anders');

/** Die eine Mappe, die so heißt wie die Firma im Briefkopf; bei mehreren keine. */
function gleichnamige<T>(firma: string | null, liste: readonly T[], namen: (x: T) => string[]): T | null {
  if (!firma) return null;
  const da = liste.filter((x) => namen(x).some((n) => vergleicheFirma(firma, n) === 'gleich'));
  return da.length === 1 ? da[0] : null;
}

/** Was der Briefkopf zu den Treffern sagt: die gleichnamige Mappe und die, denen er widerspricht. */
export interface Briefkopfurteil {
  /** Die Firma im Briefkopf; null = keine deutlich genannt. */
  firma: string | null;
  /**
   * Mappe mit diesem Namen – sie geht vor, wenn der beste Treffer nur an geteilten Merkmalen hängt. Schwach, wenn
   * `findeMappen` sie nicht gefunden hat (etwa bei anderer Rechtsform).
   */
  gleichnamig: Treffer | null;
  widerspricht: ReadonlySet<string>;
}

/**
 * Prüft Treffer von `findeMappen` gegen den Briefkopf. Nur Mappen, die Briefe schicken: Das eigene Girokonto auf einer
 * Rechnung mit Lastschrift heißt nie wie der Absender.
 */
export function beurteileBriefkopf(
  briefkopf: Briefkopf | null | undefined,
  treffer: readonly Treffer[],
  typen: ReadonlyArray<Pick<Mappentyp, 'id' | 'felder' | 'system'>>,
  mappen: ReadonlyArray<{ id: string; typId: string; werte: Record<string, unknown>; titel?: string }>,
): Briefkopfurteil {
  const firma = firmaImBriefkopf(briefkopf);
  if (!firma) return { firma, gleichnamig: null, widerspricht: new Set() };
  const typVon = new Map(typen.filter(istBriefabsenderTyp).map((x) => [x.id, x]));
  const namen = new Map(mappen.filter((m) => typVon.has(m.typId)).map((m) => [m.id, namenVon(typVon.get(m.typId)!, m.werte, m.titel)]));
  const id = gleichnamige(firma, [...namen], ([, n]) => n)?.[0];
  const m = mappen.find((x) => x.id === id);
  const gleichnamig =
    treffer.find((x) => x.mappeId === id) ??
    (m ? { mappeId: m.id, typId: m.typId, stark: false, punkte: 1, gruende: [namensgrund(typVon.get(m.typId)!, m.werte)] } : null);
  const anders = treffer.filter((x) => x.nurGeteilt && x.mappeId !== id && nenntAndereFirma(firma, namen.get(x.mappeId) ?? []));
  return { firma, gleichnamig, widerspricht: new Set(anders.map((x) => x.mappeId)) };
}

/** Begründung wie bei `findeMappen`: „Name Beispiel Versicherung“. */
function namensgrund(typ: Pick<Mappentyp, 'felder'>, werte: Record<string, unknown>): string {
  const f = typ.felder.find((x) => artVon(x) === 'name' && typeof werte[x.key] === 'string');
  return f ? `${f.label} ${String(werte[f.key]).trim()}` : '';
}

/**
 * Treffer nach dem Urteil geordnet: zuerst, was an einer Nummer oder E-Mail hängt, dann die Mappe mit dem Namen aus dem
 * Briefkopf, dann übrige starke Treffer. Wem der Briefkopf widerspricht, trägt `widerspruch`; dahinter die schwachen.
 */
export function nachBriefkopf(treffer: readonly Treffer[], u: Briefkopfurteil): Treffer[] {
  if (!u.gleichnamig && !u.widerspricht.size) return [...treffer];
  const rang = (x: Treffer) => {
    if (x.stark && !x.nurGeteilt) return 0;
    if (x.mappeId === u.gleichnamig?.mappeId) return 1;
    if (!x.stark) return 4;
    return u.widerspricht.has(x.mappeId) ? 3 : 2;
  };
  // Ohne Widerspruch bleibt es bei dem, was im Text steht.
  const fehlt = u.gleichnamig && u.widerspricht.size && !treffer.some((x) => x.mappeId === u.gleichnamig!.mappeId);
  return [...treffer, ...(fehlt ? [u.gleichnamig!] : [])]
    .map((x) => (u.widerspricht.has(x.mappeId) ? { ...x, widerspruch: u.firma! } : x))
    .sort((a, b) => rang(a) - rang(b));
}

/** Hängt ein Treffer des Abgleichs nur an IBAN oder Umsatzsteuer-Id einer Mappe, der der Briefkopf widerspricht? */
function nurWidersprochen(x: Abgleichtreffer, geteilt: (b: Beleg) => boolean, widerspricht: (mappeId: string) => boolean): boolean {
  const stark = x.belege.filter((b) => b.stark);
  return stark.length > 0 && stark.every((b) => geteilt(b) && widerspricht(b.mappeId));
}

/**
 * Dieselbe Regel für den Abgleich mit Belegen (`gleicheAb`): Wem der Briefkopf widerspricht, der ist unsicher und trägt
 * `widerspruch`; die Mappe mit dem Namen aus dem Briefkopf rückt je Verweisfeld nach vorn. Ändert `erg`.
 */
export function wendeBriefkopfAn(
  erg: Abgleich,
  briefkopf: Briefkopf | null | undefined,
  typen: ReadonlyArray<Pick<Mappentyp, 'id' | 'felder' | 'system'>>,
  mappen: readonly Vergleichsmappe[],
): void {
  const firma = firmaImBriefkopf(briefkopf);
  if (!firma) return;
  const typVon = new Map(typen.map((x) => [x.id, x]));
  const mappe = new Map(mappen.map((m) => [m.id, m]));
  const namen = (id: string) => {
    const m = mappe.get(id);
    const typ = m && typVon.get(m.typId);
    return typ && istBriefabsenderTyp(typ) ? namenVon(typ, m.werte) : [];
  };
  const geteilt = (b: Beleg) => {
    const f = typVon.get(b.typId)?.felder.find((x) => x.key === b.feldKey);
    return !!f && istGeteiltesMerkmal(artVon(f));
  };
  const betroffen = new Set<Abgleichtreffer>();
  for (const x of new Set([...erg.treffer, ...Object.values(erg.verweise).flat(), ...erg.doppelt, ...(erg.dazu ?? [])]))
    if (nurWidersprochen(x, geteilt, (id) => nenntAndereFirma(firma, namen(id)))) {
      Object.assign(x, { sicherheit: 'niedrig', unsicher: true, widerspruch: firma });
      betroffen.add(x);
    }
  if (!betroffen.size) return;
  const gleich = gleichnamige(firma, erg.treffer, (x) => namen(x.mappeId));
  // Der Name steht nicht irgendwo im Text, sondern im Briefkopf – das zählt mehr als ein schwacher Beleg.
  if (gleich?.unsicher) Object.assign(gleich, { sicherheit: 'mittel', unsicher: false });
  const rang = (x: Abgleichtreffer) => (x.mappeId === gleich?.mappeId ? 0 : x.widerspruch ? 2 : x.unsicher ? 3 : 1);
  erg.treffer.sort((a, b) => rang(a) - rang(b));
  for (const liste of Object.values(erg.verweise)) liste.sort((a, b) => rang(a) - rang(b));
  erg.doppelt = erg.doppelt.filter((x) => !x.widerspruch);
  if (erg.dazu) erg.dazu = erg.dazu.filter((x) => !x.widerspruch);
}
