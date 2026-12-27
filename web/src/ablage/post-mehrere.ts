/**
 * Mehrere Post auf einmal zuordnen (#1650): In „Neue Post“ mehrere Einträge markieren, einen Mappentyp wählen und – wo
 * der Typ Verweisfelder hat – die Mappe, zu der alle gehören (sieben alte Kontoauszüge zu einem Konto). Je Post legt
 * Ablago eine neue Mappe dieses Typs an, füllt die übrigen Felder aus ihren Dokumenten (dieselbe Erkennung wie
 * „Dokument übernehmen“) und löst die Post darin auf.
 *
 * Der Reihe nach und über dieselben Wege wie von Hand: Rechte, Pflichtfelder und Prüfregeln prüft der Server je Mappe.
 * Ohne React, damit es sich ohne Browser testen lässt; die Wege zum Server kommen von außen (`api`).
 */
import { eingangsreihenfolge, nurHauptdokumente } from '../../../shared/src/anlagen';
import { istGeraetename } from '../../../shared/src/dokumentname';
import type { Abgleich } from '../../../shared/src/erkennung';
import type { Mappe, Mappentyp, Wert, Werte } from '../../../shared/src/model';
import type { Bezuege, MappeDetails } from '../api/mappen';
import type { TypVorschlaege } from '../api/werkbank';
import { t } from '../sprache';
import { vorschlagFuer } from './Post';
import { DOKS_MAX } from './uebernehmen/hilfen';
import { vorschlagStart } from './uebernehmen/erkennung';

/** Höchstens so viele Post auf einmal – wie viele Mappen „Per E-Mail“ (#151) zusammen verschickt. */
export const POST_MEHRERE_HOECHSTENS = 100;

/** Die Wege zum Server, die das Zuordnen braucht (in der Oberfläche `mappenApi` und `werkbankApi`). */
export interface PostMehrereApi {
  mappe(id: string): Promise<MappeDetails>;
  vorschlaege(typId: string, e: { dokumente: string[] }): Promise<TypVorschlaege>;
  abgleich(e: { dokumente: string[]; typ: string }): Promise<Abgleich & { bezuege: Bezuege }>;
  dokumentnamen(dokumente: string[]): Promise<{ namen: Record<string, string> }>;
  mappeAnlegen(m: { typId: string; werte: Werte }): Promise<Mappe>;
  zuordnen(
    postId: string,
    e: {
      ziel: string;
      register?: string;
      aufloesen: true;
      namen?: Record<string, string>;
      protokoll: { vorgeschlagen: null; neu: true };
    },
  ): Promise<{ aufgeloest: boolean; hinweis?: string }>;
}

export interface PostMehrereErgebnis {
  /** So viele Post sind jetzt in einer eigenen neuen Mappe. */
  zugeordnet: number;
  /** Die neuen Mappen, in der Reihenfolge der Post. */
  neu: Array<{ id: string; typId: string; titel: string }>;
  /** Was nicht geklappt hat – je Post mit Grund (wie beim Löschen mehrerer Mappen). */
  liste: Array<{ id: string; titel: string; grund: string }>;
}

/** Felder, die alle Post gemeinsam bekommen: Verweisfelder des Typs, die sich wählen lassen. */
export function gemeinsameFelder(typ: Mappentyp) {
  return typ.felder.filter((f) => f.typ === 'referenz' && !f.system && !f.berechnetVon);
}

/** Werte der neuen Mappe: was die Erkennung findet, dazu Betreff und Datum der Post – die gewählten Werte gehen vor. */
function werteFuer(typ: Mappentyp, post: Werte, vorschlaege: TypVorschlaege | null, fest: Werte): Werte {
  const werte: Werte = {};
  for (const [k, v] of Object.entries(vorschlaege?.vorschlaege ?? {})) if (!v.strittig) werte[k] = v.wert;
  for (const [k, v] of Object.entries(vorschlagFuer(typ, post, null))) if (werte[k] === undefined) werte[k] = v;
  for (const [k, v] of Object.entries(fest)) if (!leer(v)) werte[k] = v;
  return werte;
}

const leer = (v: Wert | undefined) => v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length);

/** Hat die Texterkennung eines Hauptdokuments noch nicht fertig gelesen? Dann fände die Erkennung zu wenig. */
function liestNoch(details: MappeDetails): boolean {
  return nurHauptdokumente(details.dokumente).some(
    (x) => x.ocr?.stand === 'wartet' || x.ocr?.stand === 'laeuft' || x.ocr?.stand === 'paket',
  );
}

/** Die Erkennung für eine Post: Vorschläge der Felder und Abgleich – wie auf „Dokument übernehmen“. */
async function erkenne(api: PostMehrereApi, typ: Mappentyp, details: MappeDetails): Promise<TypVorschlaege | null> {
  const ids = nurHauptdokumente(eingangsreihenfolge(details.dokumente))
    .filter((x) => x.ocr?.stand === 'fertig')
    .slice(0, DOKS_MAX)
    .map((x) => x.id);
  if (!ids.length) return null;
  const [v, a] = await Promise.allSettled([api.vorschlaege(typ.id, { dokumente: ids }), api.abgleich({ dokumente: ids, typ: typ.id })]);
  return vorschlagStart(
    typ,
    {
      typId: typ.id,
      vorschlaege: v.status === 'fulfilled' ? v.value : null,
      abgleich: a.status === 'fulfilled' ? a.value : null,
    },
    false,
    details.mappe.werte,
  );
}

/**
 * Ordnet die Post der Reihe nach zu. Eine Post, bei der etwas nicht klappt, steht mit Grund in der Liste; die übrigen
 * laufen weiter. Lehnt der Server die erkannten Werte ab (Prüfregel, Format), versucht es Ablago einmal nur mit den
 * gewählten Werten und Betreff und Datum der Post – fehlt dann noch ein Pflichtfeld, bleibt die Post in „Neue Post“.
 */
export async function ordneMehrereZu(
  ids: string[],
  /** `benennen` (#2598): Dokumenten mit Scannernamen den Namen geben, den Ablago vorschlägt. */
  wohin: { typ: Mappentyp; fest: Werte; postTypId: string; benennen?: boolean },
  api: PostMehrereApi,
  fortschritt: (fertig: number) => void = () => {},
): Promise<PostMehrereErgebnis> {
  const { typ, fest, postTypId } = wohin;
  const ergebnis: PostMehrereErgebnis = { zugeordnet: 0, neu: [], liste: [] };
  const register = typ.register.find((r) => r.art === 'dokumente')?.key;
  for (const [i, id] of ids.entries()) {
    let titel = '';
    try {
      const details = await api.mappe(id);
      titel = details.mappe.titel ?? '';
      const grund = vorab(details, register, postTypId);
      if (grund) {
        ergebnis.liste.push({ id, titel, grund });
        continue;
      }
      const vorschlaege = await erkenne(api, typ, details);
      const neu = await legeAn(
        api,
        typ,
        werteFuer(typ, details.mappe.werte, vorschlaege, fest),
        werteFuer(typ, details.mappe.werte, null, fest),
      );
      const namen = wohin.benennen ? await passendeNamen(api, typ, details) : undefined;
      const r = await api.zuordnen(id, { ziel: neu.id, register, aufloesen: true, namen, protokoll: { vorgeschlagen: null, neu: true } });
      ergebnis.zugeordnet++;
      ergebnis.neu.push({ id: neu.id, typId: neu.typId, titel: neu.titel ?? '' });
      // Ohne Recht zum Löschen der Post bleibt sie zugeordnet (#936) – zählt als zugeordnet, mit Hinweis.
      if (r.hinweis) ergebnis.liste.push({ id, titel, grund: r.hinweis });
    } catch (e) {
      ergebnis.liste.push({ id, titel, grund: (e as Error).message });
    } finally {
      fortschritt(i + 1);
    }
  }
  return ergebnis;
}

/** Vorschläge statt Scannernamen (#2598). Hat das Register eine Namensregel, entscheidet sie; ohne Vorschlag bleibt der Name. */
async function passendeNamen(api: PostMehrereApi, typ: Mappentyp, details: MappeDetails) {
  if (typ.register.find((r) => r.art === 'dokumente')?.namensregel) return undefined;
  const doks = nurHauptdokumente(details.dokumente)
    .filter((x) => x.ocr?.stand === 'fertig' && istGeraetename(x.name))
    .slice(0, DOKS_MAX);
  if (!doks.length) return undefined;
  return api.dokumentnamen(doks.map((x) => x.id)).then(
    (r) => r.namen,
    () => undefined,
  );
}

/** Gründe, die schon vor der Erkennung feststehen. */
function vorab(details: MappeDetails, register: string | undefined, postTypId: string): string | null {
  if (details.mappe.typId !== postTypId) return t('ablage.postmehrere.keine-post');
  if (details.dokumente.length && !register) return t('ablage.postmehrere.ohne-register');
  if (liestNoch(details)) return t('ablage.postmehrere.liest-noch');
  return null;
}

async function legeAn(api: PostMehrereApi, typ: Mappentyp, werte: Werte, ersatz: Werte): Promise<Mappe> {
  try {
    return await api.mappeAnlegen({ typId: typ.id, werte });
  } catch (e) {
    const status = (e as { status?: number }).status;
    if (status !== 422 && status !== 400) throw e;
    if (JSON.stringify(werte) === JSON.stringify(ersatz)) throw e;
    return api.mappeAnlegen({ typId: typ.id, werte: ersatz });
  }
}
