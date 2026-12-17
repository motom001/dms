/**
 * Startseite selbst zusammenstellen (#2142, aus dem Konzept #421): welche Kacheln in welcher Reihenfolge und Größe.
 *
 * Gespeichert je Benutzer in der Konto-Einstellung `startseite_kacheln` als Liste. Fehlt sie, gilt die Vorgabe ab Werk
 * (`START_VORGABE`); Einsteiger müssen nichts tun. Gelesen wird nachsichtig (`startKacheln`): Unbekanntes fällt weg,
 * Doppeltes auch, die Größe fällt auf die Vorgabe der Art zurück. So überlebt eine gespeicherte Startseite jedes Update.
 *
 * Arten:
 * - die festen Kacheln `eingang` (Zu erledigen), `post` (Neue Post), `termin` (Anstehend, nächster Termin), `zuletzt`
 *   (Zuletzt geöffnet) und `favoriten`,
 * - `sicht`: eine gespeicherte Ansicht als **Zahl** oder **Liste** (die ersten Mappen),
 * - `mappe`: eine angeheftete Mappe mit ihren verknüpften Mappen.
 *
 * Was eine Kachel zeigt, prüft der Server bei jedem Abruf mit den Rechten des Benutzers (Zahlen, Seiten, Baum); die
 * gespeicherte Liste enthält nur Ids, nie Titel oder Inhalte.
 */

export type KachelGroesse = 'klein' | 'mittel' | 'gross';
export const KACHEL_GROESSEN: readonly KachelGroesse[] = ['klein', 'mittel', 'gross'];

export type FesteKachel = 'eingang' | 'post' | 'termin' | 'zuletzt' | 'favoriten';
export const FESTE_KACHELN: readonly FesteKachel[] = ['eingang', 'post', 'termin', 'zuletzt', 'favoriten'];

export type SichtDarstellung = 'zahl' | 'liste';

export type StartKachel =
  | { art: FesteKachel; groesse: KachelGroesse }
  | { art: 'sicht'; id: string; darstellung: SichtDarstellung; groesse: KachelGroesse }
  | { art: 'mappe'; id: string; groesse: KachelGroesse };

/** Name der Einstellung im Konto. */
export const START_EINSTELLUNG = 'startseite_kacheln';
/** Bis #2142: die wählbare vierte Kachel (Favoriten oder eine Ansicht). Wird beim ersten Lesen übernommen. */
export const ALTE_EINSTELLUNG = 'startseite_kachel';

/** Höchstens so viele Kacheln – die Startseite soll ruhig bleiben, und die Einstellung hat eine Größengrenze. */
export const MAX_KACHELN = 16;

/** Vorgabe ab Werk: wie die Startseite bis #2142 aussah. */
export const START_VORGABE: readonly StartKachel[] = [
  { art: 'eingang', groesse: 'klein' },
  { art: 'post', groesse: 'klein' },
  { art: 'termin', groesse: 'klein' },
  { art: 'favoriten', groesse: 'klein' },
  { art: 'zuletzt', groesse: 'gross' },
];

/** Größe, mit der eine neu hinzugefügte Kachel startet. */
export function vorgabeGroesse(k: Pick<StartKachel, 'art'> & { darstellung?: SichtDarstellung }): KachelGroesse {
  if (k.art === 'zuletzt') return 'gross';
  if (k.art === 'mappe' || (k.art === 'sicht' && k.darstellung === 'liste')) return 'mittel';
  return 'klein';
}

/** Fester Schlüssel einer Kachel (`data-kachel`, Reihenfolge, doppelt?): `eingang`, `sicht:<id>`, `mappe:<id>`. */
export function kachelSchluessel(k: StartKachel): string {
  return k.art === 'sicht' || k.art === 'mappe' ? `${k.art}:${k.id}` : k.art;
}

const ID = /^[A-Za-z0-9_-]{1,80}$/;
const istGroesse = (x: unknown): x is KachelGroesse => typeof x === 'string' && (KACHEL_GROESSEN as readonly string[]).includes(x);

/** Eine gespeicherte Kachel lesen; `null`, wenn sie nicht (mehr) verstanden wird. */
function eineKachel(x: unknown): StartKachel | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  const art = o.art;
  if (typeof art !== 'string') return null;
  if ((FESTE_KACHELN as readonly string[]).includes(art)) {
    const a = art as FesteKachel;
    return { art: a, groesse: istGroesse(o.groesse) ? o.groesse : vorgabeGroesse({ art: a }) };
  }
  if ((art === 'sicht' || art === 'mappe') && typeof o.id === 'string' && ID.test(o.id)) {
    if (art === 'mappe') return { art, id: o.id, groesse: istGroesse(o.groesse) ? o.groesse : 'mittel' };
    const darstellung: SichtDarstellung = o.darstellung === 'liste' ? 'liste' : 'zahl';
    return { art, id: o.id, darstellung, groesse: istGroesse(o.groesse) ? o.groesse : vorgabeGroesse({ art, darstellung }) };
  }
  return null;
}

/**
 * Die Kacheln eines Benutzers aus seinen Einstellungen. Ohne eigene Liste die Vorgabe – mit der früher gewählten
 * vierten Kachel (eine Ansicht statt Favoriten), damit nach dem Update nichts verloren geht.
 */
export function startKacheln(einstellungen: Record<string, unknown>): StartKachel[] {
  const gespeichert = einstellungen[START_EINSTELLUNG];
  if (Array.isArray(gespeichert)) return bereinigt(gespeichert);
  const alt = einstellungen[ALTE_EINSTELLUNG];
  if (typeof alt === 'string' && alt !== 'favoriten' && ID.test(alt))
    return START_VORGABE.map((k) => (k.art === 'favoriten' ? { art: 'sicht', id: alt, darstellung: 'zahl', groesse: 'klein' } : { ...k }));
  return START_VORGABE.map((k) => ({ ...k }));
}

/** Liste lesen: Unbekanntes und Doppeltes fällt weg, höchstens MAX_KACHELN. Eine leere Liste bleibt leer (gewollt). */
export function bereinigt(liste: readonly unknown[]): StartKachel[] {
  const gesehen = new Set<string>();
  const aus: StartKachel[] = [];
  for (const x of liste) {
    const k = eineKachel(x);
    if (!k) continue;
    const s = kachelSchluessel(k);
    if (gesehen.has(s)) continue;
    gesehen.add(s);
    aus.push(k);
    if (aus.length >= MAX_KACHELN) break;
  }
  return aus;
}

/** Ist die Liste die Vorgabe ab Werk? Dann speichert „Zurück zur Vorgabe“ nichts, sondern löscht die Einstellung. */
export function istVorgabe(liste: readonly StartKachel[]): boolean {
  return (
    liste.length === START_VORGABE.length &&
    liste.every((k, i) => kachelSchluessel(k) === kachelSchluessel(START_VORGABE[i]) && k.groesse === START_VORGABE[i].groesse)
  );
}

/** Eine Kachel um `schritte` Stellen verschieben (Tastatur: −1 nach vorn, +1 nach hinten); am Rand bleibt sie stehen. */
export function verschoben(liste: readonly StartKachel[], schluessel: string, schritte: number): StartKachel[] {
  const von = liste.findIndex((k) => kachelSchluessel(k) === schluessel);
  if (von < 0) return [...liste];
  const nach = Math.max(0, Math.min(liste.length - 1, von + schritte));
  if (nach === von) return [...liste];
  const n = [...liste];
  const [k] = n.splice(von, 1);
  n.splice(nach, 0, k);
  return n;
}

/** Kachel `quelle` vor oder nach `ziel` setzen (Ziehen). */
export function umgesetzt(liste: readonly StartKachel[], quelle: string, ziel: string, ort: 'vor' | 'nach'): StartKachel[] {
  const von = liste.findIndex((k) => kachelSchluessel(k) === quelle);
  if (von < 0 || quelle === ziel || !liste.some((k) => kachelSchluessel(k) === ziel)) return [...liste];
  const n = [...liste];
  const [k] = n.splice(von, 1);
  const z = n.findIndex((x) => kachelSchluessel(x) === ziel);
  n.splice(ort === 'vor' ? z : z + 1, 0, k);
  return n;
}

/** Kachel hinzufügen (hinten); ist sie schon da, bleibt die Liste, wie sie ist. */
export function hinzugefuegt(liste: readonly StartKachel[], k: StartKachel): StartKachel[] {
  if (liste.length >= MAX_KACHELN || liste.some((x) => kachelSchluessel(x) === kachelSchluessel(k))) return [...liste];
  return [...liste, k];
}

export function entfernt(liste: readonly StartKachel[], schluessel: string): StartKachel[] {
  return liste.filter((k) => kachelSchluessel(k) !== schluessel);
}

export function mitGroesse(liste: readonly StartKachel[], schluessel: string, groesse: KachelGroesse): StartKachel[] {
  return liste.map((k) => (kachelSchluessel(k) === schluessel ? { ...k, groesse } : k));
}

/** Ansicht als Zahl oder Liste; die Größe wechselt mit, solange sie die Vorgabe der alten Darstellung war. */
export function mitDarstellung(liste: readonly StartKachel[], schluessel: string, darstellung: SichtDarstellung): StartKachel[] {
  return liste.map((k) => {
    if (k.art !== 'sicht' || kachelSchluessel(k) !== schluessel || k.darstellung === darstellung) return k;
    const groesse = k.groesse === vorgabeGroesse(k) ? vorgabeGroesse({ art: 'sicht', darstellung }) : k.groesse;
    return { ...k, darstellung, groesse };
  });
}

/** Wie viele Mappen eine Liste (Ansicht als Liste, verknüpfte Mappen einer angehefteten Mappe) je Größe zeigt. */
export const LISTE_ZEILEN: Record<KachelGroesse, number> = { klein: 3, mittel: 5, gross: 8 };
