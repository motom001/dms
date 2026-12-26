/**
 * Was Ablago sich vom Kennenlernen einer Person merkt (#2520): Antworten, für wen sie noch gelten, die Stelle im
 * Gespräch und ob es erst beginnt, ruht oder fertig ist. Server und Oberfläche teilen diese Form.
 */
import { grundschluessel, haushalt, type Antwort, type Folgen, type FrageAngabe, type Kennenlernen, type Mensch } from './kennenlernen';

/** neu: noch nie gezeigt. pause: „Später“ oder geschlossen. allein: möchte sich selbst umsehen. fertig: bis zum Dank gekommen. */
type KennenlernenZustand = 'neu' | 'pause' | 'allein' | 'fertig';
const ZUSTAENDE: readonly KennenlernenZustand[] = ['neu', 'pause', 'allein', 'fertig'];

export interface KennenlernenStand {
  zustand: KennenlernenZustand;
  antworten: Record<string, Antwort>;
  andere: Record<string, string[]>;
  /** Seite, an der es weitergeht: Schlüssel, bei einer Seite für jemand anderen mit `@Name`. */
  seite?: string;
  am?: string;
  /** Abgewählte Vorschläge ({@link Vorschlag.schluessel}): entstehen nicht und kommen nicht wieder. */
  ohne?: string[];
  /** Was eingerichtet ist (#2521); schreibt nur der Server. */
  ergebnis?: KennenlernenErgebnis;
}

/** Nach dem Einrichten: angelegte Mappen je Vorschlag und die Merkliste für die Startseite. */
interface KennenlernenErgebnis {
  mappen: Record<string, string>;
  liste: Vorschlag[];
}

type VorschlagArt = 'mappe' | 'fehlt' | 'naechstes' | 'notiz';
const VORSCHLAG_ARTEN: readonly VorschlagArt[] = ['mappe', 'fehlt', 'naechstes', 'notiz'];
/** Ein Punkt, den Ablago vorbereiten kann. Bei einer Mappe ist der Text ihr Name. */
export interface Vorschlag {
  schluessel: string;
  art: VorschlagArt;
  text: string;
}

/** Schlüssel einer Mappe: Mappentyp und Werte – dieselben Antworten ergeben denselben. */
export const mappenSchluessel = (m: Folgen['mappen'][number]) => `mappe:${m.typ}:${JSON.stringify(m.werte)}`;

/** Was aus den Antworten folgt als Liste zum Abwählen, in der Reihenfolge des Gesprächs. */
export function vorschlaege(f: Folgen): Vorschlag[] {
  const texte = (art: VorschlagArt, l: string[]) => l.map((text) => ({ schluessel: `${art}:${text}`, art, text }));
  const mappen = f.mappen.map((m) => ({
    schluessel: mappenSchluessel(m),
    art: 'mappe' as const,
    text: m.name,
  }));
  return [...mappen, ...texte('fehlt', f.fehlt), ...texte('naechstes', f.naechstes), ...texte('notiz', f.notizen)];
}

/** Seite nach der letzten Frage: Dank und Vorschlag. */
export const SEITE_DANK = 'dank';

/** Antwort von `GET /api/kennenlernen`. */
export interface KennenlernenAntwort {
  gespraech: { paket: string; fragen: Kennenlernen; stand: KennenlernenStand } | null;
  /** „Fehlt noch“ und „Als Nächstes“ für die Startseite, über alle Pakete. */
  liste: Array<Vorschlag & { paket: string }>;
}

/** Antwort von `POST /api/kennenlernen/:paket/einrichten`. */
export interface KennenlernenEingerichtet {
  mappen: Array<{ id: string; text: string }>;
  /** Mappen, die nicht entstehen konnten, mit Grund (Pflichtfeld offen, Paket fehlt, kein Recht). */
  offen: Array<{ text: string; grund: string }>;
  ergebnis: KennenlernenErgebnis;
}

export const NAME_MAX = 60;
const SCHLUESSEL_MAX = 2000;
const OHNE_MAX = 200;
const TEXT_MAX = 300;
const MENSCHEN_MAX = 20;
const ZAHL_MAX = 9999;

const istObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

function menschen(v: unknown): Mensch[] {
  const aus: Mensch[] = [];
  for (const m of Array.isArray(v) ? v.slice(0, MENSCHEN_MAX) : []) {
    const name = istObj(m) && typeof m.name === 'string' ? m.name.trim().slice(0, NAME_MAX) : '';
    if (name && !aus.some((x) => x.name.toLowerCase() === name.toLowerCase()))
      aus.push({ name, art: (m as Mensch).art === 'kind' ? 'kind' : 'erwachsen' });
  }
  return aus;
}

/** Eine Antwort in der Form ihrer Frage; undefined, wenn nichts davon übrig bleibt. */
function antwort(f: FrageAngabe, v: unknown): Antwort | undefined {
  if (f.art === 'eingabe') return typeof v === 'string' && v.trim() ? v.slice(0, TEXT_MAX) : undefined;
  if (f.art === 'zahl') return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= ZAHL_MAX ? v : undefined;
  if (f.art === 'haushalt') {
    const m = menschen(v);
    return m.length ? m : undefined;
  }
  const da = (f.antworten ?? []).filter((x) => Array.isArray(v) && v.includes(x.schluessel));
  const allein = da.find((x) => x.allein);
  const l = (allein ? [allein] : f.mehrere ? da : da.slice(0, 1)).map((x) => x.schluessel);
  return l.length ? l : undefined;
}

const texte = (v: unknown, max: number): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.length <= max).slice(0, OHNE_MAX) : [];

function ergebnis(v: unknown): KennenlernenErgebnis | undefined {
  if (!istObj(v)) return undefined;
  const mappen = Object.entries(istObj(v.mappen) ? v.mappen : {}).filter((x): x is [string, string] => typeof x[1] === 'string');
  const liste = (Array.isArray(v.liste) ? v.liste : []).filter(
    (x): x is Vorschlag =>
      istObj(x) && typeof x.schluessel === 'string' && typeof x.text === 'string' && VORSCHLAG_ARTEN.includes(x.art as VorschlagArt),
  );
  return { mappen: Object.fromEntries(mappen), liste };
}

/** Bringt Gemerktes in Form: Nach einem Update des Pakets fallen Antworten weg, zu denen es die Frage nicht mehr gibt. */
export function bereinigeStand(roh: unknown, k: Kennenlernen): KennenlernenStand {
  const x = istObj(roh) ? roh : {};
  const fragen = new Map(k.seiten.flatMap((s) => s.fragen.map((f) => [f.schluessel, f] as const)));
  const roheAntworten = istObj(x.antworten) ? x.antworten : {};
  const antworten: Record<string, Antwort> = {};
  const lies = (nur: (schluessel: string) => boolean) => {
    for (const [schluessel, v] of Object.entries(roheAntworten)) {
      const f = fragen.get(grundschluessel(schluessel));
      const a = f && nur(schluessel) ? antwort(f, v) : undefined;
      if (a !== undefined) antworten[schluessel] = a;
    }
  };
  // Erst die eigenen Antworten: Aus ihnen folgt, für wen es sonst noch welche geben kann.
  lies((s) => !s.includes('@'));
  const namen = haushalt(k, { ich: '', antworten })
    .filter((m) => m.art === 'erwachsen')
    .map((m) => m.name);
  lies((s) => s.includes('@') && namen.includes(s.slice(s.indexOf('@') + 1)));
  const andere: Record<string, string[]> = {};
  for (const s of k.seiten) {
    const l = istObj(x.andere) ? x.andere[s.schluessel] : undefined;
    const da = s.andere && Array.isArray(l) ? namen.filter((n) => l.includes(n)) : [];
    if (da.length) andere[s.schluessel] = da;
  }
  const seite =
    typeof x.seite === 'string' && (x.seite === SEITE_DANK || k.seiten.some((s) => s.schluessel === grundschluessel(x.seite as string)))
      ? x.seite
      : undefined;
  const ohne = texte(x.ohne, SCHLUESSEL_MAX);
  const fertig = ergebnis(x.ergebnis);
  return {
    zustand: ZUSTAENDE.find((z) => z === x.zustand) ?? 'neu',
    antworten,
    andere,
    ...(seite ? { seite: seite.slice(0, NAME_MAX * 2 + 1) } : {}),
    ...(ohne.length ? { ohne } : {}),
    ...(fertig ? { ergebnis: fertig } : {}),
    ...(typeof x.am === 'string' ? { am: x.am.slice(0, 30) } : {}),
  };
}

/** Auswahl nach einem Tipp auf eine Antwort: „Nichts davon“ schließt die anderen aus, ein zweiter Tipp nimmt sie zurück. */
export function waehle(f: FrageAngabe, bisher: Antwort | undefined, schluessel: string): string[] {
  const alt = (Array.isArray(bisher) ? bisher : []).filter((x): x is string => typeof x === 'string');
  if (alt.includes(schluessel)) return alt.filter((x) => x !== schluessel);
  const allein = (k: string) => !!f.antworten?.find((a) => a.schluessel === k)?.allein;
  if (!f.mehrere || allein(schluessel)) return [schluessel];
  return [...alt.filter((x) => !allein(x)), schluessel];
}
