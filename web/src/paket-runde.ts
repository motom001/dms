import { useSyncExternalStore } from 'react';
import type { SicherungsLauf } from './api/betrieb';

/**
 * Stand einer Update-Runde (#2501) – „Alle aktualisieren“ oder ein einzelnes Paket –, außerhalb des Fensters: Die Runde läuft in diesem Tab weiter, auch wenn das Fenster
 * zu ist. Das Fenster (werkbank/pakete/runde-fenster.tsx) und die ruhige Zeile oben (PaketRundeZeile.tsx) zeigen denselben Stand; die
 * Arbeit macht werkbank/pakete/alle-runde.ts. Neu laden oder den Tab schließen beendet die Runde: Der Server macht das
 * laufende Paket fertig, die übrigen bleiben auf ihrer Version.
 */

export type Lauf = { zustand: 'wartet' | 'laeuft' | 'fertig' | 'fehler' | 'ausgelassen'; text?: string; gruende?: string[] };

export interface RundenPaket {
  /** Id des installierten Pakets. */
  id: string;
  name: string;
  von: string;
  auf: string;
  lauf: Lauf;
}

export interface PaketRunde {
  /** Adresse des Fensters. */
  pfad: string;
  /** `bestaetigen`: wartet auf die Person – Verwaltungsmodus abgelaufen oder Anmeldung nicht mehr frisch. */
  phase: 'sicherung' | 'pakete' | 'bestaetigen' | 'fertig';
  bestaetigen?: 'modus' | 'frisch';
  pakete: RundenPaket[];
  /** Updates, die gerade nicht gehen, mit Grund. */
  nicht: Array<{ id: string; name: string; auf: string; grund: string }>;
  /** Kommt nach der Runde: braucht erst die neue Version eines Pakets daraus; `bereit`, sobald sie da ist. */
  danach: Array<{ id: string; name: string; auf: string; braucht: string; bereit: boolean }>;
  /** „Vorher sichern“; fehlt, wenn keine Sicherung gewünscht war. */
  sicherung?: { zustand: 'laeuft' | 'fertig' | 'fehler' | 'ausgelassen'; lauf?: SicherungsLauf; fehler?: string };
  /** Das Fenster ist offen; sonst zeigt die Zeile oben den Stand. */
  fenster: boolean;
  /** Abbrechen ist gewählt; das laufende Paket wird noch fertig. */
  abbruch: boolean;
}

let runde: PaketRunde | null = null;
const hoerer = new Set<() => void>();

export const paketRunde = (): PaketRunde | null => runde;

export function setzeRunde(neu: PaketRunde | null) {
  if (runde && neu && rundeLaeuft(runde) && !rundeLaeuft(neu)) merkeRunde(neu);
  runde = neu;
  for (const h of hoerer) h();
}

/** Eine beendete Runde für „zuletzt fertig“ beim Assistenten (#2507). */
export interface BeendeteRunde {
  pfad: string;
  beendet: string;
  /** Name des Pakets, wenn es nur eines war. */
  name: string | null;
  anzahl: number;
  fertig: number;
  /** Etwas ist gescheitert, auch die Sicherung davor. */
  fehler: boolean;
}

const VERLAUF = 'dms:paket-runden';

/** Beendete Runden dieses Tabs, neueste zuerst; übersteht ein Neuladen. */
export function beendeteRunden(): BeendeteRunde[] {
  try {
    const x = JSON.parse(sessionStorage.getItem(VERLAUF) ?? '[]') as unknown;
    return Array.isArray(x) ? (x as BeendeteRunde[]) : [];
  } catch {
    return [];
  }
}

function merkeRunde(r: PaketRunde) {
  const n = zaehler(r.pakete);
  const eintrag: BeendeteRunde = {
    pfad: r.pfad,
    beendet: new Date().toISOString(),
    name: r.pakete.length === 1 ? r.pakete[0]!.name : null,
    anzahl: r.pakete.length,
    fertig: n('fertig'),
    fehler: n('fehler') > 0 || r.sicherung?.zustand === 'fehler',
  };
  try {
    sessionStorage.setItem(VERLAUF, JSON.stringify([eintrag, ...beendeteRunden()].slice(0, 5)));
  } catch {
    /* nur für jetzt */
  }
}

/** Fenster der Runde auf- oder zugemacht. */
export function zeigeRunde(fenster: boolean) {
  if (runde && runde.fenster !== fenster) setzeRunde({ ...runde, fenster });
}

export function usePaketRunde(): PaketRunde | null {
  return useSyncExternalStore(
    (h) => {
      hoerer.add(h);
      return () => hoerer.delete(h);
    },
    () => runde,
  );
}

export const rundeLaeuft = (r: PaketRunde | null): boolean => !!r && r.phase !== 'fertig';

export type Zaehler = (x: Lauf['zustand']) => number;
/** Wie viele Pakete der Runde in einem Zustand sind. */
export const zaehler =
  (pakete: ReadonlyArray<Pick<RundenPaket, 'lauf'>>): Zaehler =>
  (x) =>
    pakete.filter((p) => p.lauf.zustand === x).length;

/** Wie viele Pakete schon dran waren, gleich mit welchem Ergebnis. */
export const erledigt = (r: PaketRunde): number => r.pakete.filter((p) => !['wartet', 'laeuft'].includes(p.lauf.zustand)).length;
