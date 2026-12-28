/** Hilfen der Ablage-Listen (#1279): Zahlen, Nebenzeile und kompakter Eintrag, Zuordnen aus der Adresse, Exportrecht. */
import { mitGegenseite } from '../../../../shared/src/gegenseite';
import { typName } from '../../../../shared/src/beschriftung';
import {
  auswahlText,
  formatiere,
  POST_RICHTUNG,
  vorlageFelder,
  wirksameVorlage,
  type Mappe,
  type Mappentyp,
  type Wert,
} from '../../../../shared/src/model';
import { ausgeblendeteFelder } from '../../../../shared/src/darstellung';
import { gebietsschema } from '../../../../shared/src/sprache';
import type { Bezuege } from '../../api/mappen';
import { titelOder } from '../../seiten';
import { t } from '../../sprache';
import { zelle, type Namen } from '../spalten';

export const zahl = (n: number) => n.toLocaleString(gebietsschema());

/** Zuordnen über eine neue Mappe (#192): ?zuordnen=<Post>&register=…&dokumente=a,b&kopieren=1&vorschlag={…} */
export function zuordnenAus(q: URLSearchParams) {
  const post = q.get('zuordnen');
  if (!post) return undefined;
  let vorschlag: Record<string, Wert> = {};
  try {
    const v = JSON.parse(q.get('vorschlag') ?? '{}');
    if (v && typeof v === 'object') vorschlag = v;
  } catch {
    /* ohne Vorschlag */
  }
  return {
    post,
    register: q.get('register') ?? undefined,
    dokumente: (q.get('dokumente') ?? '').split(',').filter(Boolean),
    kopieren: q.get('kopieren') === '1',
    vorschlag,
  };
}

/** Nebenzeile eines Listeneintrags: zwei Felder, die nicht schon im Titel stehen. */
function unterzeile(typ: Mappentyp, m: Mappe, bezuege: Bezuege) {
  const imTitel = new Set(mitGegenseite(typ, vorlageFelder(wirksameVorlage(typ))));
  const aus = ausgeblendeteFelder(typ);
  const neben = typ.felder
    .filter((f) => !imTitel.has(f.key) && !aus.has(f.key) && f.typ !== 'langtext' && f.typ !== 'formatiert' && f.typ !== 'passwort')
    .slice(0, 2);
  return neben
    .map((f) => formatiere(f, m.werte[f.key], (id) => titelOder(bezuege[id]?.titel), { felder: typ.felder, werte: m.werte }))
    .filter(Boolean)
    .join(' · ');
}

/** Exportieren ohne Sicht (#294, Regel A): nur wer in mindestens einer Sicht das Recht E hat (Admins immer). */
export const exportOhneSicht = (admin: boolean, sichten: Array<{ rechte?: { R?: boolean; E?: boolean } }>) =>
  admin || sichten.some((s) => s.rechte?.R !== false && s.rechte?.E !== false);

/** Eingehende Post ohne „von“ (#494; bis #1042 „Absender“). */
export const absenderFehlt = (typ: Mappentyp | undefined, m: Mappe) =>
  typ?.system === 'post' && !m.werte.von && auswahlText(m.werte.richtung) === POST_RICHTUNG.eingehend;

/** Zeichen, die in Titel und Zelle verschieden sein dürfen (geschütztes Leerzeichen, Groß- und Kleinschreibung). */
const vergleichbar = (x: string) => x.replace(/\s+/g, ' ').trim().toLocaleLowerCase(gebietsschema());

/** Steht der Wert als ganzes Wort im Titel? „Miete“ steht nicht in „Mietvertrag“, „12“ nicht in „2012“. */
function stehtImTitel(titel: string, wert: string) {
  const [t, w] = [vergleichbar(titel), vergleichbar(wert)];
  const wortzeichen = (z: string | undefined) => !!z && /[\p{L}\p{N}]/u.test(z);
  for (let i = t.indexOf(w); i >= 0; i = t.indexOf(w, i + 1)) if (!wortzeichen(t[i - 1]) && !wortzeichen(t[i + w.length])) return true;
  return false;
}

/**
 * Was unter dem Titel steht (#2648): die ersten zwei Spalten der Trefferliste, die etwas Neues sagen. Es fehlen leere
 * Werte, Felder, die der Titel ganz nennt, und was ohne Spaltenkopf nichts sagt (Ja/Nein, Passwort).
 */
function neben(m: Mappe, titel: string, x: { liste: string[]; typ: Mappentyp | undefined; bezuege: Bezuege; namen: Namen }) {
  const vorlage = x.typ ? wirksameVorlage(x.typ) : '';
  const aus: string[] = [];
  for (const k of x.liste) {
    if (aus.length === 2) break;
    const art = x.typ?.felder.find((f) => f.key === k)?.typ;
    if (k === '_titel' || art === 'janein' || art === 'passwort' || vorlage.includes(`{${k}}`)) continue;
    const text = zelle(k, m, x.typ, x.bezuege, x.namen);
    if (text && !stehtImTitel(titel, text)) aus.push(text);
  }
  return aus;
}

/** Kompakter Eintrag (#2648): immer der Titel, darunter Spalten der Trefferliste – ohne Liste zwei Nebenfelder bzw. der Typ. */
export function kompakt(
  m: Mappe,
  { liste, einTyp, typ, bezuege, namen }: { liste: string[]; einTyp: boolean; typ: Mappentyp | undefined; bezuege: Bezuege; namen: Namen },
) {
  const titel = titelOder(m.titel);
  if (liste.length) {
    const unter = neben(m, titel, { liste, typ, bezuege, namen });
    // Post ohne „von“ (#494): Hinweis zum Ergänzen beim Zuordnen.
    if (absenderFehlt(typ, m) && liste.includes('von')) unter.push(t('ablage.ablage.absender-fehlt'));
    return { titel, unter: unter.join(' · ') };
  }
  return { titel, unter: einTyp ? (typ ? unterzeile(typ, m, bezuege) : '') : typ ? typName(typ) : '' };
}

/**
 * Ein Mappentyp für die ganze Liste (#1285): der der Ansicht – oder, in einer Ansicht über mehrere Typen, der aller
 * geladenen Mappen, wenn sie denselben haben. Sonst undefined (gemischte Liste).
 */
export function einheitlicherTyp(typ: Mappentyp | undefined, mappen: Mappe[], typVon: (id: string) => Mappentyp | undefined) {
  if (typ) return typ;
  const ids = new Set(mappen.filter((m) => !m.verborgen).map((m) => m.typId));
  return ids.size === 1 ? typVon([...ids][0]) : undefined;
}

/** Spalte „Mappentyp“ nur, wenn die Liste verschiedene Typen enthält (#1285). */
export const ohneTypSpalte = (spalten: string[], einTyp: Mappentyp | undefined) => (einTyp ? spalten.filter((k) => k !== '_typ') : spalten);
