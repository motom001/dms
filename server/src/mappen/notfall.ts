/**
 * Notfall-Übersicht an der Person (#2279, dms-registry #372): sammelt über alle Pakete mit `inhalt.notfall` die Mappen,
 * die über eines der genannten Verweisfelder auf diese Person zeigen und noch gelten, mit den Feldern der Angabe, dazu
 * Telefon und E-Mail der Personen unter „Wen anrufen“. Nur, was die lesende Person lesen darf – von den übrigen
 * Mappen nur die Anzahl.
 */
import {
  NOTFALL_KONTAKTE_MAX,
  NOTFALL_MAPPEN_MAX,
  notfallHinweis,
  zeigtNotfall,
  type NotfallAngabe,
  type NotfallGruppe,
  type NotfallKontakt,
  type NotfallUebersicht,
} from '../../../shared/src/notfalluebersicht';
import type { InstalliertesPaket } from '../../../shared/src/pakete';
import { sprache } from '../../../shared/src/sprache';
import type { Mappe, Mappentyp, Werte } from '../../../shared/src/model';
import type { Repo } from '../repo';
import { maskiert } from '../zugriff';

/** Eine Angabe mit ihrem Paket und dem Mappentyp, wie er jetzt ist. */
interface Angabe {
  a: NotfallAngabe;
  paket: string;
  typ: Mappentyp;
}

/** Die Angaben aller installierten Pakete, deren Mappentyp es (noch) gibt – angehaltene Pakete eingeschlossen. */
export function notfallAngaben(pakete: readonly InstalliertesPaket[], typen: readonly Mappentyp[]): Angabe[] {
  const nachKennung = new Map(typen.filter((x) => x.schluessel).map((x) => [x.schluessel!, x] as const));
  return pakete.flatMap((p) =>
    (p.notfall ?? []).flatMap((a) => {
      const typ = nachKennung.get(a.typ);
      return typ ? [{ a, paket: p.name, typ }] : [];
    }),
  );
}

/** Zeigt eines der Personenfelder einer Angabe auf Mappen dieses Typs? Dann hat die Mappe die Seite „Im Notfall“. */
export function hatNotfall(angaben: readonly Angabe[], typId: string): boolean {
  return angaben.some(({ a, typ }) =>
    a.person.some((k) => {
      const f = typ.felder.find((x) => x.key === k);
      return f?.typ === 'referenz' && (f.zielTypen ?? []).includes(typId);
    }),
  );
}

/** Werte nur der genannten Felder, die es im Typ gibt und die die Seite zeigen darf. */
function nurFelder(typ: Mappentyp, werte: Werte, keys: readonly string[]): { felder: string[]; werte: Werte } {
  const felder = keys.filter((k) => typ.felder.some((f) => f.key === k && f.typ !== 'passwort' && f.typ !== 'tabelle'));
  return { felder, werte: Object.fromEntries(felder.filter((k) => werte[k] !== undefined).map((k) => [k, werte[k]])) };
}

const ids = (v: unknown): string[] => (Array.isArray(v) ? v : [v]).filter((x): x is string => typeof x === 'string' && !!x);

export interface NotfallQuelle {
  repo: Repo;
  /** Ids, die die lesende Person lesen darf. */
  lesbare(ids: string[]): Promise<Set<string>>;
  typen: readonly Mappentyp[];
}

type Kontaktspur = Map<string, NotfallKontakt['wegen']>;

/** Eine Gruppe: die geltenden Mappen eines Typs; merkt sich Verweisziele (für Titel) und Kontakte. */
function gruppe(
  { a, paket, typ }: Angabe,
  mappen: readonly Mappe[],
  person: string,
  spur: { ziele: Set<string>; kontakte: Kontaktspur },
): { g: NotfallGruppe | null; mehr: number } {
  const passend = mappen
    .filter((m) => m.typId === typ.id && zeigtNotfall(a, m.werte))
    .sort((x, y) => (x.titel ?? '').localeCompare(y.titel ?? '', 'de'));
  if (!passend.length) return { g: null, mehr: 0 };
  const felder = nurFelder(typ, {}, a.felder).felder;
  const verweise = felder.filter((k) => typ.felder.find((f) => f.key === k)?.typ === 'referenz');
  const hinweis = notfallHinweis(a, sprache());
  const g: NotfallGruppe = { typId: typ.id, felder, paket, mappen: [], ...(hinweis ? { hinweis } : {}) };
  for (const m of passend.slice(0, NOTFALL_MAPPEN_MAX)) {
    const werte = nurFelder(typ, m.werte, a.felder).werte;
    g.mappen.push({ id: m.id, titel: m.titel ?? '', werte });
    for (const id of verweise.flatMap((k) => ids(werte[k]))) spur.ziele.add(id);
    for (const k of a.kontakte ?? [])
      for (const id of ids(m.werte[k]).filter((x) => x !== person))
        spur.kontakte.set(id, [...(spur.kontakte.get(id) ?? []), { mappeId: m.id, typId: typ.id, feld: k }]);
  }
  return { g, mehr: Math.max(0, passend.length - NOTFALL_MAPPEN_MAX) };
}

/** Wen anrufen: nur lesbare Personen, nur Telefon- und E-Mail-Felder; in der Reihenfolge ihres ersten Vorkommens. */
async function kontakteVon(q: NotfallQuelle, spur: Kontaktspur): Promise<NotfallKontakt[]> {
  const typVon = new Map(q.typen.map((x) => [x.id, x] as const));
  const kontaktIds = [...spur.keys()];
  const lesbar = await q.lesbare(kontaktIds);
  const mappen = new Map((await q.repo.holeMappen(kontaktIds.filter((id) => lesbar.has(id)))).map((m) => [m.id, m] as const));
  const aus: NotfallKontakt[] = [];
  for (const id of kontaktIds) {
    const m = mappen.get(id);
    const typ = m && typVon.get(m.typId);
    if (!m || !typ) continue;
    const keys = typ.felder.filter((f) => f.format === 'telefon' || f.format === 'email').map((f) => f.key);
    aus.push({ id, titel: m.titel ?? '', typId: m.typId, werte: nurFelder(typ, m.werte, keys).werte, wegen: spur.get(id)! });
  }
  return aus.slice(0, NOTFALL_KONTAKTE_MAX);
}

/** Die Seite „Im Notfall“ zur Mappe `person` (deren Leserecht hat der Aufrufer geprüft). */
export async function notfallUebersicht(q: NotfallQuelle, person: Mappe): Promise<NotfallUebersicht> {
  const { repo, typen } = q;
  const angaben = notfallAngaben(await repo.listePakete(), typen);
  const leer: NotfallUebersicht = {
    person: { id: person.id, titel: person.titel ?? '', typId: person.typId },
    gruppen: [],
    kontakte: [],
    bezuege: {},
    verborgen: 0,
  };
  if (!angaben.length) return leer;
  // Verweisende Mappen über die Personenfelder der Angaben – lesbare werden gezeigt, die anderen nur gezählt.
  const rueck = (await repo.rueckverweise(person.id)).filter((r) =>
    angaben.some(({ a, typ }) => typ.id === r.quelleTypId && a.person.includes(r.feldKey)),
  );
  const quellen = [...new Set(rueck.map((r) => r.quelleId))].filter((id) => id !== person.id);
  const lesbar = await q.lesbare(quellen);
  const mappen = await repo.holeMappen(quellen.filter((id) => lesbar.has(id)));
  const spur = { ziele: new Set<string>(), kontakte: new Map() as Kontaktspur };
  const gruppen: NotfallGruppe[] = [];
  let verborgen = quellen.length - mappen.length;
  for (const angabe of angaben) {
    const { g, mehr } = gruppe(angabe, mappen, person.id, spur);
    if (g) gruppen.push(g);
    verborgen += mehr;
  }
  const zielIds = [...spur.ziele];
  const [kontakte, bezuege, zielLesbar] = await Promise.all([kontakteVon(q, spur.kontakte), repo.bezuege(zielIds), q.lesbare(zielIds)]);
  return { ...leer, gruppen, kontakte, bezuege: maskiert(bezuege, zielLesbar), verborgen };
}
