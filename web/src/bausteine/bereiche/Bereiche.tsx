import { Section, SectionJumps, sectionsMemory, useSections } from '@basis-app/ui';
import type { ReactNode } from 'react';
import { t } from '../../sprache';
import s from './Bereiche.module.css';

/**
 * Baustein Bereiche (#1000): das Muster „Editor rechts: Sprungleiste + Bereiche“, wie es mit dem Mappentyp (#144) und
 * der Ansicht (#148) begann. Anleitung im Entwicklerhandbuch, „Gestaltung und Bausteine → Bereiche“.
 *
 * - `useBereiche(liste, editor, id)` hält, welche Bereiche offen sind: neu (`id` null) = alles offen, bestehend = wie
 *   zuletzt auf diesem Gerät (sonst zu, mit `{ offen: true }` offen – für Editoren ohne Speichern), ein Anker in der
 *   Adresse (`#felder`) öffnet seinen Bereich und springt hin. `{ immerOffen: [k] }` öffnet `k` bei jedem Anzeigen
 *   (z. B. „Aussehen“ mit der Vorschau beim Stempel, #1185); `{ marken: { ort: 'speicher' } }` nennt Anker in einem Bereich.
 * - Ein Sprung aus der Leiste öffnet den Bereich, rollt hin und setzt den Fokus auf seinen Kopf.
 * - `leiste()` zeichnet oben die Sprungleiste mit „Alle aufklappen / Alle zuklappen“ – erst ab drei Bereichen
 *   (`SPRUNGLEISTE_AB`). Kleinere Editoren zeigen ihre Bereiche fest offen, ohne Leiste und ohne Klappen.
 * - `Bereich` ist ein Blatt mit Kopf (Titel, Hilfe, Kurzinfo im zugeklappten Zustand) und Inhalt. Eingeklappt bleibt
 *   der Inhalt im Dokument (nur verborgen), damit Eingaben und Ergebnisse nicht verloren gehen.
 * - Fehler: `klappe(k, true)` färbt Bereich und Sprung; `oeffne([k])` klappt auf und springt hin – so öffnet eine
 *   Fehlermeldung beim Speichern den betroffenen Bereich.
 *
 * Verhalten und Aufbau kommen aus `@basis-app/ui` (`useSections`, `SectionJumps`, `Section`); hier stehen Ablagos
 * Speicherorte, Texte und Maße.
 */

/** Auf- und Zuklappen eines Bereichs. `fest`: kleiner Editor ohne Sprungleiste – immer offen, kein Klappen. */
export interface Klappe {
  offen: boolean;
  umschalten(): void;
  fehler?: boolean;
  fest?: boolean;
}

/** Bereiche eines Editors in ihrer Reihenfolge: Schlüssel (zugleich Anker) und Name in der Sprungleiste. */
export type BereichListe<K extends string> = ReadonlyArray<readonly [K, string]>;

/** Ab so vielen Bereichen gibt es Sprungleiste und Klappen (Akzeptanzkriterium #1000). */
export const SPRUNGLEISTE_AB = 3;

const klassen = (...k: Array<string | false | undefined | null>) => k.filter(Boolean).join(' ');

/**
 * Ein Bereich: Kopf mit Titel und Kurzinfo, darunter der Inhalt. Die `id` ist zugleich der Anker in der Adresse und
 * das Sprungziel der Leiste.
 */
export function Bereich({
  id,
  titel,
  hilfe,
  kurz,
  beschreibung,
  klappe,
  className,
  anker,
  children,
}: {
  id: string;
  /** Sprungziel für Rundgänge und Tipps (`data-anker`, #1520). */
  anker?: string;
  titel: string;
  hilfe?: ReactNode;
  kurz?: ReactNode;
  beschreibung?: ReactNode;
  klappe: Klappe;
  className?: string;
  children: ReactNode;
}) {
  const { offen, umschalten, fehler, fest } = klappe;
  return (
    <Section
      id={id}
      state={{ isOpen: () => offen, toggle: umschalten, idOf: () => id, fixed: !!fest }}
      title={titel}
      help={hilfe}
      summary={kurz || undefined}
      description={beschreibung || undefined}
      marked={fehler}
      problem={t('oberflaeche.bereiche.fehler')}
      className={klassen('blatt', s.bereich, className)}
      attributes={{ 'data-bereich': id, 'data-anker': anker }}>
      {children}
    </Section>
  );
}

/** Mappentypen (#144) und Ansichten (#148) behalten ihre bisherigen Speicherorte; neue Editoren `dms.<editor>editor.offen`. */
const ALT: Record<string, string> = { typ: 'dms.typeditor.offen', sicht: 'dms.sichteditor.offen' };
const speicherort = (editor: string) => ALT[editor] ?? `dms.${editor}editor.offen`;

const gedaechtnis = (editor: string, id: string) => sectionsMemory(speicherort(editor), id);

/** Welche Bereiche eines Eintrags auf diesem Gerät offen sind; null = noch nichts gemerkt. */
export const liesOffen = <K extends string = string>(editor: string, id: string) => gedaechtnis(editor, id).read() as K[] | null;

/** Merkt die offenen Bereiche eines Eintrags – je Editor die zuletzt bearbeiteten 200 Einträge. */
export const merkeOffen = (editor: string, id: string, offen: Iterable<string>) => gedaechtnis(editor, id).write([...offen]);

/**
 * Bereiche, die ein Fehler beim Speichern betrifft: `details.orte` der Antwort des Servers (nur Bereiche dieses
 * Editors), sonst `ersatz` – meist der Bereich mit den meisten Eingaben oder die Grunddaten.
 */
export function fehlerBereiche<K extends string>(x: unknown, liste: BereichListe<K>, ersatz: K[]): K[] {
  const orte = (x as { details?: { orte?: unknown } } | null)?.details?.orte;
  const bekannt = Array.isArray(orte) ? liste.map(([k]) => k).filter((k) => orte.includes(k)) : [];
  return bekannt.length ? bekannt : ersatz;
}

export interface BereicheZustand<K extends string> {
  /** Offene Bereiche. */
  auf: Set<K>;
  /** Gibt es Sprungleiste und Klappen (ab drei Bereichen)? */
  mitLeiste: boolean;
  /** Zustand eines Bereichs für `<Bereich klappe={…}>`; `fehler` färbt ihn. */
  klappe(k: K, fehler?: boolean): Klappe;
  /**
   * Bereiche öffnen und (Vorgabe) zum ersten springen – z. B. nach einem Fehler beim Speichern. `fokus`: auch den
   * Fokus auf seinen Kopf setzen, wie ein Sprung aus der Leiste (z. B. für einen Verweis „im Bereich …“ im Text).
   */
  oeffne(ks: K[], springen?: boolean, fokus?: boolean): void;
  /** Die Sprungleiste (oder nichts, unter drei Bereichen). `fehler` markiert Sprünge, `beschriftung` nennt den Editor. */
  leiste(fehler?: (k: K) => boolean, beschriftung?: string): ReactNode;
  /** Nach dem Anlegen: den offenen Zustand für die neue Kennung merken (bleibt aufgeklappt wie gerade). */
  merke(neueId: string): void;
}

/** Wahlweise Einstellungen für `useBereiche`. */
export interface BereicheOptionen {
  /**
   * Bestehende Einträge offen starten, solange dieses Gerät nichts gemerkt hat – für Editoren ohne Speichern (nur
   * Ansehen und Sofortaktionen, z. B. die Datenschutz-Auskunft), wo man sonst vor jeder Handlung erst aufklappen müsste.
   */
  offen?: boolean;
  /**
   * Bereiche, die bei jedem Anzeigen offen stehen – zusätzlich zu den gemerkten (#1185, z. B. die Vorschau des
   * Stempels: Wer Grunddaten oder Aussehen aufklappt, sieht die Wirkung sofort darunter). Zuklappen geht weiterhin.
   */
  immerOffen?: readonly string[];
  /** Weitere Anker (#2307) und der Bereich, in dem sie stehen: `#uebernommen` öffnet „Stand“ und springt zur Stelle. */
  marken?: Readonly<Record<string, string>>;
}

/**
 * Auf- und Zuklappen samt Sprungleiste für einen Editor. `editor` benennt den Speicherort (z. B. `'postfach'`),
 * `id` den Eintrag; `null` für „neu“ (dann ist alles offen und nichts wird gemerkt).
 */
export function useBereiche<K extends string>(
  liste: BereichListe<K>,
  editor: string,
  id: string | null,
  optionen: BereicheOptionen = {},
): BereicheZustand<K> {
  const alle = liste.map(([k]) => k);
  const zustand = useSections<K>(alle, !id || optionen.offen ? alle : [], {
    memory: id ? gedaechtnis(editor, id) : undefined,
    alwaysOpen: alle.filter((k) => optionen.immerOffen?.includes(k)),
    address: (optionen.marken ?? {}) as Readonly<Record<string, K>>,
    openNew: true, // z. B. „Anmeldung per OAuth“ nach der Wahl
    foldFrom: SPRUNGLEISTE_AB,
    idOf: (k) => k,
  });
  return {
    auf: new Set(zustand.openKeys),
    mitLeiste: !zustand.fixed,
    klappe: (k, fehler) => ({ offen: zustand.isOpen(k), fest: zustand.fixed, fehler, umschalten: () => zustand.toggle(k) }),
    oeffne: (ks, springen, fokus) => zustand.open(ks, springen, fokus),
    leiste: (fehler, beschriftung = t('oberflaeche.bereiche.leiste')) => (
      <SectionJumps
        state={zustand}
        names={Object.fromEntries(liste) as Record<K, string>}
        label={beschriftung}
        texts={{
          collapseAll: t('oberflaeche.bereiche.alle-zuklappen'),
          expandAll: t('oberflaeche.bereiche.alle-aufklappen'),
          problem: t('oberflaeche.bereiche.mit-fehler'),
        }}
        marked={fehler}
        className={s.leiste}
        attributes={{ 'data-sprungleiste': '' }}
      />
    ),
    merke: (neueId) => merkeOffen(editor, neueId, zustand.openKeys),
  };
}
