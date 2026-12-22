/**
 * Ablageorte und Archivnummern (#2283): Welcher Ablageort gehört zu einer Archivnummer, und welcher ist ohne Nummer
 * wahrscheinlich? Der Ablageort trägt seine Nummern in einem Textfeld mit dem Format `nummernbereich`
 * (shared/src/nummernbereich.ts); das Feld bringt das Paket Basis mit.
 *
 * - Speichern: den Nummernkreis gibt es, die Grenzen passen zu seinem Muster, kein Bereich überschneidet einen anderen.
 * - Vorschlag für „Verbleib Original“: aus der Archivnummer (sicher), sonst der Ort, an dem Mappen dieses Absenders oder
 *   dieses Mappentyps zuletzt lagen (wahrscheinlich). Vorgeschlagen werden nur Orte, die die Person lesen darf.
 * - Aufkleber: Reichen die Ablageorte für die nächsten Nummern?
 */
import { typMehrzahl, typName } from '../../../shared/src/beschriftung';
import { istAbsenderTyp, type Vorschlag, type Vorschlaege } from '../../../shared/src/erkennung';
import { einzigesZiel, istLeer, type Feld, type Mappe, type MappenBezug, type Mappentyp, type Werte } from '../../../shared/src/model';
import {
  grenzenFehler,
  imBereich,
  liesNummernbereich,
  nummernbereichFeld,
  nummernbereichText,
  schreibeNummernbereich,
  ueberschneidenSich,
  type OrtMitBereich,
} from '../../../shared/src/nummernbereich';
import type { Kern, Zugriff } from '../kern';
import type { Repo } from '../repo';
import { t } from '../sprache/sprache';
import type { ZugriffDienst } from '../zugriff';

/** So viele der letzten Mappen zählen für „lagen bisher in …“. */
const LETZTE = 10;

interface Umgebung {
  repo: Pick<Repo, 'listeTypen' | 'listeMappen' | 'listeNummernkreise' | 'holeMappen' | 'holeDokument' | 'letzteMappenMit'>;
  rechte: Pick<ZugriffDienst, 'lesbare'>;
}

const ohneTitel = (m: Pick<Mappe, 'titel'>) => m.titel || t('meldungen.dienst.ohne-titel');
const ersteId = (w: unknown): string | null => {
  const id = Array.isArray(w) ? w[0] : w;
  return typeof id === 'string' && id ? id : null;
};

/** Alle Ablageorte mit einem Nummernbereich – ohne Rechteprüfung, die macht der Aufrufer. */
export async function orteMitBereich(repo: Pick<Repo, 'listeTypen' | 'listeMappen'>): Promise<OrtMitBereich[]> {
  const orte: OrtMitBereich[] = [];
  for (const typ of await repo.listeTypen()) {
    const f = nummernbereichFeld(typ);
    if (!f) continue;
    for (const m of await repo.listeMappen(typ.id)) {
      const bereich = liesNummernbereich(m.werte[f.key]);
      if (bereich) orte.push({ mappeId: m.id, titel: ohneTitel(m), bereich });
    }
  }
  return orte;
}

/** Beim Speichern eines Ablageorts: Fehler am Feld „Archivnummern“; nur, wenn es sich ändert (der Bestand bleibt gültig). */
export async function pruefeNummernbereich(
  d: Umgebung,
  typ: Mappentyp,
  x: { werte: Werte; alt?: Werte; eigeneId?: string; z?: Zugriff },
): Promise<Record<string, string[]>> {
  const f = nummernbereichFeld(typ);
  const bereich = f ? liesNummernbereich(x.werte[f.key]) : null;
  if (!f || !bereich || x.alt?.[f.key] === x.werte[f.key]) return {};
  const kreis = (await d.repo.listeNummernkreise()).find((k) => k.schluessel === bereich.kreis);
  if (!kreis) return { [f.key]: [t('meldungen.dienst.den-nummernkreis-gibt-es', { k: bereich.kreis })] };
  const grenzen = grenzenFehler(bereich, kreis);
  if (grenzen) return { [f.key]: [grenzen] };
  const anderer = (await orteMitBereich(d.repo)).find((o) => o.mappeId !== x.eigeneId && ueberschneidenSich(bereich, o.bereich, kreis));
  if (!anderer) return {};
  // Einen Ablageort, den die Person nicht lesen darf, nennt die Meldung nicht (wie „Bereits vergeben“, #743).
  const lesbar = (await d.rechte.lesbare(x.z, [anderer.mappeId])).has(anderer.mappeId);
  return {
    [f.key]: [
      lesbar
        ? t('meldungen.dienst.nummernbereich-ueberschneidet', {
            ort: anderer.titel,
            nummern: nummernbereichText(schreibeNummernbereich(anderer.bereich), kreis.name),
          })
        : t('meldungen.dienst.nummernbereich-ueberschneidet-ohne-namen'),
    ],
  };
}

/** Verweisfelder auf den Ablageort („Verbleib Original“) – nicht am Ablageort selbst („Liegt in“). */
function verbleibFelder(typ: Mappentyp, orte: ReadonlySet<string>): Feld[] {
  if (orte.has(typ.id)) return [];
  return typ.felder.filter((f) => f.typ === 'referenz' && !f.ausgeblendet && orte.has(einzigesZiel(f) ?? ''));
}

interface Fund {
  ort: Mappe;
  sicherheit: Vorschlag['sicherheit'];
  hinweis: string;
}

/** Was `ablageortVorschlaege` ergänzt (Teil von TypVorschlaege). */
interface Ziel {
  vorschlaege: Vorschlaege;
  bezuege: Record<string, MappenBezug>;
  neu: Record<string, unknown>;
  /** Warum kein Ablageort vorgeschlagen ist (Nummern an verschiedenen Orten). */
  ablageort?: string;
}

/**
 * Vorschlag für „Verbleib Original“ in `v` eintragen. Mehrfach aufrufbar: Ein vorberechnetes Ergebnis (#1567) bekommt
 * ihn beim Lesen frisch – die Archivnummer kommt oft erst nach dem Volltext dazu.
 */
export async function ablageortVorschlaege(
  d: Umgebung & { kern: Pick<Kern, 'ablageortId'> },
  typ: Mappentyp,
  v: Ziel,
  x: { dokumente: readonly string[]; erlaubt(f: Feld): boolean; mappe?: Mappe; z?: Zugriff },
): Promise<void> {
  const typen = await d.repo.listeTypen();
  const orte = new Set(typen.filter((y) => nummernbereichFeld(y)).map((y) => y.id));
  const basis = await d.kern.ablageortId();
  if (basis) orte.add(basis);
  const felder = verbleibFelder(typ, orte).filter((f) => x.erlaubt(f));
  delete v.ablageort;
  if (!felder.length) return;
  for (const f of felder) delete v.vorschlaege[f.key];
  const nummern: string[] = [];
  for (const id of x.dokumente) {
    const nr = (await d.repo.holeDokument(id))?.archivnummer;
    if (nr) nummern.push(nr);
  }
  for (const f of felder) {
    let fund: Fund | null = null;
    if (nummern.length) {
      const r = await ortZuNummern(d, nummern, x.z);
      if (r && 'verschieden' in r) v.ablageort = r.verschieden;
      else fund = r;
    } else if (istLeer(x.mappe?.werte[f.key])) fund = await bisherigerOrt(d, typ, f, { v, typen, ...x });
    if (!fund) continue;
    v.vorschlaege[f.key] = {
      wert: f.mehrfach ? [fund.ort.id] : fund.ort.id,
      sicherheit: fund.sicherheit,
      fundstelle: '',
      hinweis: fund.hinweis,
    };
    v.bezuege[fund.ort.id] = { titel: fund.ort.titel ?? '', typId: fund.ort.typId };
    delete v.neu[f.key];
  }
}

/** Der Ablageort zu den Archivnummern; bei verschiedenen Orten der Grund, warum es keinen Vorschlag gibt. */
async function ortZuNummern(d: Umgebung, nummern: string[], z?: Zugriff): Promise<Fund | { verschieden: string } | null> {
  const kreise = await d.repo.listeNummernkreise();
  const alle = await orteMitBereich(d.repo);
  const lesbar = await d.rechte.lesbare(
    z,
    alle.map((o) => o.mappeId),
  );
  const treffer = nummern.flatMap((nummer) => {
    const ort = alle.find((o) => lesbar.has(o.mappeId) && kreise.some((k) => imBereich(o.bereich, k, nummer)));
    return ort ? [{ nummer, ort }] : [];
  });
  if (!treffer.length) return null;
  if (new Set(treffer.map((x) => x.ort.mappeId)).size > 1)
    return {
      verschieden: t('meldungen.erkennung.ablageort-verschieden', {
        nummern: treffer.map((x) => `${x.nummer} (${x.ort.titel})`).join(', '),
      }),
    };
  const [ort] = await d.repo.holeMappen([treffer[0].ort.mappeId]);
  return ort ? { ort, sicherheit: 'hoch', hinweis: t('meldungen.erkennung.ablageort-archivnummer', { nummer: treffer[0].nummer }) } : null;
}

/** Ohne Archivnummer: wo Mappen dieses Absenders zuletzt lagen, sonst wo die meisten letzten Mappen dieses Typs liegen. */
async function bisherigerOrt(
  d: Umgebung,
  typ: Mappentyp,
  f: Feld,
  x: { v: Ziel; typen: Mappentyp[]; mappe?: Mappe; z?: Zugriff },
): Promise<Fund | null> {
  for (const af of typ.felder) {
    // „an“ ist der Empfänger, nie der Absender.
    if (af.typ !== 'referenz' || af.key === f.key || af.key === 'an') continue;
    const id = ersteId(x.v.vorschlaege[af.key]?.wert ?? x.mappe?.werte[af.key]);
    if (!id) continue;
    const [absender] = await d.repo.holeMappen([id]);
    const at = absender && x.typen.find((y) => y.id === absender.typId);
    if (!at || !istAbsenderTyp(at)) continue;
    const orte = await letzteOrte(d, typ.id, f.key, x, { feldKey: af.key, id });
    if (orte.length)
      return {
        ort: orte[0],
        sicherheit: 'mittel',
        hinweis: t('meldungen.erkennung.ablageort-absender', { absender: ohneTitel(absender), ort: ohneTitel(orte[0]) }),
      };
  }
  const orte = await letzteOrte(d, typ.id, f.key, x);
  const zahl = new Map<string, number>();
  for (const o of orte) zahl.set(o.id, (zahl.get(o.id) ?? 0) + 1);
  // Bei Gleichstand der zuletzt benutzte (die Liste beginnt mit der neuesten Mappe); verstreute Orte sagen nichts.
  const [id, n] = [...zahl].reduce((a, b) => (b[1] > a[1] ? b : a), ['', 0]);
  if (!n || n * 2 < orte.length) return null;
  const ort = orte.find((o) => o.id === id)!;
  return {
    ort,
    sicherheit: 'mittel',
    hinweis: t('meldungen.erkennung.ablageort-typ', { typ: typMehrzahl(typ) || typName(typ), ort: ohneTitel(ort) }),
  };
}

/** Ablageorte der letzten Mappen des Typs, neueste zuerst; nur über lesbare Mappen und lesbare Orte. */
async function letzteOrte(
  d: Umgebung,
  typId: string,
  feldKey: string,
  x: { mappe?: Mappe; z?: Zugriff },
  bezug?: { feldKey: string; id: string },
): Promise<Mappe[]> {
  const mappen = (await d.repo.letzteMappenMit(typId, feldKey, LETZTE, bezug)).filter((m) => m.id !== x.mappe?.id);
  const ortVon = (m: Mappe) => ersteId(m.werte[feldKey]);
  const ids = mappen.flatMap((m) => ortVon(m) ?? []);
  const lesbar = await d.rechte.lesbare(x.z, [...new Set([...mappen.map((m) => m.id), ...ids])]);
  const orte = new Map((await d.repo.holeMappen([...new Set(ids)])).map((o) => [o.id, o]));
  return mappen.flatMap((m) => {
    const o = orte.get(ortVon(m) ?? '');
    return o && lesbar.has(m.id) && lesbar.has(o.id) ? [o] : [];
  });
}
