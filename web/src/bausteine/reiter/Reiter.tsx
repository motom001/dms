import type { ReactNode } from 'react';
import { TabPanel, Tabs, tabId, tabPanelId } from '@basis-app/ui';
import { t } from '../../sprache';

/**
 * Baustein Reiter (#1210): Register über einem Inhalt – genau ein Reiter ist aktiv, darunter steht sein Inhalt
 * (`ReiterFlaeche`). Ein aktives Aussehen für alle Stellen: Fläche wie der Inhalt, Rand, oben eine Linie in der
 * Akzentfarbe (Blau ist auch Auswahl, Leitsatz 1). Vorher sah der aktive Reiter in der Mappe anders aus als bei der
 * Texterkennung.
 *
 * Für Screenreader eine Registerliste nach WAI-ARIA (`role="tablist"`, je Reiter `role="tab"` mit `aria-selected` und
 * `aria-controls`, die Fläche `role="tabpanel"`). Tastatur: Tab erreicht nur den aktiven Reiter, Pfeiltasten (auch
 * Pos1/Ende) wählen den nächsten. Breiter als der Platz: Die Reihe rollt waagerecht, die Seite nicht.
 *
 * Abgrenzung: Der `Umschalter` ändert, *wie* etwas Gleiches arbeitet (z. B. „Liste · Monat · Jahr“); Reiter zeigen
 * verschiedene Inhalte.
 *
 * Kein eigener Code (#2454): Verhalten und Aussehen kommen aus `@basis-app/ui` (`Tabs`, `TabPanel`) mit Ablagos Texten; die
 * Farben folgen Ablagos Tokens (stile/basis-app.css).
 */

export interface ReiterWahl<T extends string> {
  wert: T;
  text: ReactNode;
  /** Zahl der Einträge hinter dem Reiter (z. B. Dokumente). */
  anzahl?: number;
  /** Zahl der Fehler auf diesem Reiter – rot, damit man ihn findet. */
  fehler?: number;
  /** Sprungziel für Rundgänge und Tests (`data-anker`). */
  anker?: string;
}

export interface ReiterProps<T extends string> {
  /** Kennung der Reihe; daraus entstehen die `id` der Reiter und der Fläche. */
  id: string;
  wert: T;
  setze(wert: NoInfer<T>): void;
  wahlen: ReadonlyArray<ReiterWahl<NoInfer<T>>>;
  /** Name der Reihe für Screenreader, z. B. „Register der Mappe“. */
  beschriftung: string;
  className?: string;
  /** Sprungziel der ganzen Reihe für Rundgänge (`data-anker`, z. B. `mappe.reiter`). */
  anker?: string;
}

/** `id` eines Reiters und der Fläche – für `ReiterFlaeche` und Sprünge. */
export const reiterId = tabId;
export const flaecheId = tabPanelId;

export function Reiter<T extends string>({ id, wert, setze, wahlen, beschriftung, className, anker }: ReiterProps<T>) {
  return (
    <Tabs
      id={id}
      value={wert}
      onChange={setze}
      label={beschriftung}
      className={className}
      data-anker={anker}
      choices={wahlen.map((w) => ({
        value: w.wert,
        label: w.text,
        count: w.anzahl,
        errors: w.fehler,
        errorLabel: w.fehler ? t('oberflaeche.reiter.fehler', { anzahl: w.fehler }) : undefined,
        data: { 'data-anker': w.anker },
      }))}
    />
  );
}

/**
 * Inhalt des aktiven Reiters: `role="tabpanel"`, benannt nach dem Reiter. Ohne eigenes `tabindex` – der Inhalt hat fast
 * immer Bedienelemente, und eine fokussierbare Fläche wäre am Handy ein Tippziel ohne Zweck.
 */
export function ReiterFlaeche({ id, wert, children, className }: { id: string; wert: string; children: ReactNode; className?: string }) {
  return (
    <TabPanel id={id} value={wert} className={className}>
      {children}
    </TabPanel>
  );
}
