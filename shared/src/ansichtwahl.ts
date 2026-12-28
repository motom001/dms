import { istEintrag, kinderVon, mitNachkommen, type Sicht } from './sichten';
import { t } from './texte';

/**
 * Ansicht wählen am Handy (#498): statt 40 Reitern in einer Zeile eine Liste mit Suche, angehefteten
 * („Meine Ansichten“), zuletzt benutzten und gruppierten Ansichten. Angeheftet, ausgeblendet und
 * zuletzt benutzt sind Einstellungen des Benutzers (nur für ihn).
 */

export const EINSTELLUNG_ANGEHEFTET = 'ansichten_angeheftet';
export const EINSTELLUNG_AUSGEBLENDET = 'ansichten_ausgeblendet';
export const EINSTELLUNG_ZULETZT = 'ansichten_zuletzt';
export const ZULETZT_MAX = 5;

export interface WahlEintrag {
  sicht: Sicht;
  tiefe: number;
}
export interface WahlGruppe {
  schluessel: string;
  name: string;
  eintraege: WahlEintrag[];
}

const liste = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const normal = (s: string) => s.toLocaleLowerCase('de-DE');

/** Zuletzt benutzt: die gerade gewählte Ansicht vorn, ohne Doppelte, höchstens ZULETZT_MAX. */
export function merkeZuletzt(alt: unknown, id: string): string[] {
  return [id, ...liste(alt).filter((x) => x !== id)].slice(0, ZULETZT_MAX);
}

/** Anheften bzw. Ausblenden umschalten. */
export function umschalten(alt: unknown, id: string): string[] {
  const l = liste(alt);
  return l.includes(id) ? l.filter((x) => x !== id) : [...l, id];
}

/**
 * Abschnitte der Auswahl. Mit Suchbegriff: alle passenden Ansichten (auch ausgeblendete) flach, mit dem
 * Namen der Elternansicht davor. Ohne: „Meine Ansichten“, „Zuletzt benutzt“, dann je Ansicht der obersten
 * Ebene mit Unteransichten eine Gruppe (Paket bzw. Bereich), die übrigen unter „Weitere Ansichten“. Ein Ordner ohne
 * eigene Mappentypen (#1517, z. B. „Fristen“) ist ein Eintrag wie jede Ansicht (seine Liste zeigt alles aus den
 * Unteransichten); ohne Unteransichten fehlt er, wie in der Seitenleiste.
 */
export function ansichtAbschnitte(
  sichten: Sicht[],
  o: { angeheftet?: unknown; ausgeblendet?: unknown; zuletzt?: unknown; suche?: string; ohne?: string[] },
): {
  meine: Sicht[];
  zuletzt: Sicht[];
  gruppen: WahlGruppe[];
  treffer: Array<{ sicht: Sicht; pfad: string }> | null;
  ausgeblendet: number;
} {
  sichten = sichten.filter((s) => s.typen.length || kinderVon(sichten, s.id).length);
  const nachId = new Map(sichten.map((s) => [s.id, s] as const));
  const weg = new Set(liste(o.ausgeblendet).filter((id) => nachId.has(id)));
  const such = normal((o.suche ?? '').trim());
  if (such) {
    const pfad = (s: Sicht) => {
      const teile: string[] = [];
      for (
        let e = s.elternId ? nachId.get(s.elternId) : undefined, n = 0;
        e && n < 20;
        e = e.elternId ? nachId.get(e.elternId) : undefined, n++
      )
        teile.unshift(e.name);
      return teile.join(' › ');
    };
    const treffer = sichten
      .filter((s) => normal(s.name).includes(such) || normal(s.beschreibung ?? '').includes(such))
      .map((s) => ({ sicht: s, pfad: pfad(s) }))
      .sort(
        (a, b) =>
          Number(normal(b.sicht.name).startsWith(such)) - Number(normal(a.sicht.name).startsWith(such)) ||
          a.sicht.name.localeCompare(b.sicht.name, 'de'),
      );
    return { meine: [], zuletzt: [], gruppen: [], treffer, ausgeblendet: weg.size };
  }
  // Feste Einträge (#507, z. B. „Neue Post“) ohne Unteransichten stehen oben und nicht noch einmal in den Gruppen.
  const fest = new Set((o.ohne ?? []).filter((id) => !kinderVon(sichten, id).length));
  const sichtbar = (s: Sicht | undefined): s is Sicht => !!s && !weg.has(s.id) && !fest.has(s.id);
  const meine = liste(o.angeheftet)
    .map((id) => nachId.get(id))
    .filter(sichtbar);
  const meineIds = new Set(meine.map((s) => s.id));
  const zuletzt = liste(o.zuletzt)
    .map((id) => nachId.get(id))
    .filter(sichtbar)
    .filter((s) => !meineIds.has(s.id));
  const gruppen: WahlGruppe[] = [];
  const weitere: WahlEintrag[] = [];
  for (const wurzel of kinderVon(sichten, null)) {
    const eintraege: WahlEintrag[] = [];
    const gehe = (s: Sicht, tiefe: number) => {
      if (weg.has(s.id) || fest.has(s.id)) return;
      eintraege.push({ sicht: s, tiefe });
      // Einträge dynamischer Ansichten (#2652) haben keine Unteransichten – bei vielen spart das die Suche danach.
      if (!istEintrag(s)) for (const k of kinderVon(sichten, s.id)) gehe(k, tiefe + 1);
    };
    gehe(wurzel, 0);
    // Eine dynamische Ansicht (#2652) ist immer eine Gruppe: Der Server zählt sie ohne ihre Einträge.
    if (eintraege.length > 1 || (wurzel.jeFeld && eintraege.length)) gruppen.push({ schluessel: wurzel.id, name: wurzel.name, eintraege });
    else weitere.push(...eintraege);
  }
  if (weitere.length)
    gruppen.push({
      schluessel: 'weitere',
      name: gruppen.length ? t('gemeinsam.ansichtwahl.weitere-ansichten') : 'Ansichten',
      eintraege: weitere,
    });
  return { meine, zuletzt, gruppen, treffer: null, ausgeblendet: weg.size };
}

/** Ansichten der Ablage ohne abgeschaltete (#2314) und deren Unteransichten; die gerade geöffnete bleibt stehen. */
export function ohneAbgeschaltete(sichten: Sicht[], aktiv?: string): Sicht[] {
  const weg = new Set(sichten.filter((s) => s.aus).flatMap((s) => mitNachkommen(sichten, s.id).map((x) => x.id)));
  return weg.size ? sichten.filter((s) => s.id === aktiv || !weg.has(s.id)) : sichten;
}

/**
 * Ansichten der Verwaltung (#2001): Ansichten, die nur Benutzer- und Rollen-Mappen zeigen (Systemtypen `benutzer` und
 * `rolle`). Ablago legt sie selbst an; in der Ablage stehen sie nur, solange jemand Benutzer verwaltet (Verwaltungsmodus
 * mit dem Bereich „Benutzer“). Alle anderen sehen dort nur ihre Unterlagen – in der Werkbank bleiben die Ansichten.
 * Die gerade geöffnete Ansicht bleibt immer stehen, damit ein Link darauf nicht ins Leere führt.
 */
export function ohneVerwaltungsAnsichten(
  sichten: Sicht[],
  typen: ReadonlyArray<{ id: string; system?: string | null }>,
  aktiv?: string,
): Sicht[] {
  const verwaltung = new Set(typen.filter((t) => t.system === 'benutzer' || t.system === 'rolle').map((t) => t.id));
  if (!verwaltung.size) return sichten;
  const nurVerwaltung = (s: Sicht) =>
    s.id !== aktiv && s.typen.length > 0 && s.typen.every((id) => verwaltung.has(id)) && !kinderVon(sichten, s.id).length;
  return sichten.some(nurVerwaltung) ? sichten.filter((s) => !nurVerwaltung(s)) : sichten;
}
