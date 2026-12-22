import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import s from './Umschalter.module.css';

/**
 * Baustein Umschalter (#1002): zwei bis vier gleichrangige Wahlen nebeneinander, genau eine ist an – ein Segmentknopf,
 * z. B. „Fragen · Tipps · Handbuch“ im Assistenten unten rechts (#1219). Anleitung im Entwicklerhandbuch, „Gestaltung und Bausteine →
 * Umschalter“.
 *
 * Für Screenreader eine Gruppe von Optionsfeldern (`role="radiogroup"`, je Wahl `role="radio"` mit `aria-checked`): Die
 * Gruppe hat einen Namen, jede Wahl sagt, ob sie an ist. Tastatur wie bei Optionsfeldern: Tab erreicht nur die gewählte
 * Wahl, Pfeiltasten (auch Pos1/Ende) wählen die nächste und bleiben in der Gruppe; Tab führt weiter zum Feld.
 *
 * Für Reiter mit eigenem Inhalt darunter (Register einer Mappe) gibt es das Muster Registerkarten – der Umschalter
 * ändert, *wie* etwas Gleiches arbeitet (Ansicht, Art der Eingabe).
 */

const klassen = (...k: Array<string | false | undefined | null>) => k.filter(Boolean).join(' ');

export interface UmschalterWahl<T extends string> {
  wert: T;
  text: ReactNode;
  /** Kleiner Zusatz hinter dem Text, z. B. das Etikett „Empfohlen“ (#2385). */
  zusatz?: ReactNode;
  /** Nicht wählbar (#2385), z. B. vom Anbieter gesperrt – ausgegraut, die Pfeiltasten überspringen sie. Der Grund steht daneben. */
  gesperrt?: boolean;
}

export interface UmschalterProps<T extends string> {
  /** Die gewählte Wahl. */
  wert: T;
  setze(wert: NoInfer<T>): void;
  wahlen: ReadonlyArray<UmschalterWahl<NoInfer<T>>>;
  /** Name der Gruppe für Screenreader, z. B. „Fragen oder suchen“. */
  beschriftung: string;
  className?: string;
  /** Sprungziel der ganzen Gruppe (`data-anker`). */
  anker?: string;
  /**
   * Lange Wahlen (#1217, „Neue Mappe · Vorhandene Mappe · Nur erledigen“): Am Handy (bis 600 px) stehen sie untereinander,
   * statt abgeschnitten nebeneinander. Am Rechner bleibt alles in einer Reihe.
   */
  schmalUntereinander?: boolean;
  /** Hauptfrage einer Seite (#2385, „Was Ablago darf“): Schrift und Höhe wie ein Feld statt unauffällig daneben. */
  gross?: boolean;
}

/**
 * Welche Wahl eine Taste wählt (Optionsfelder nach WAI-ARIA): rechts/runter die nächste, links/hoch die vorige – am Ende
 * wieder vorn –, Pos1 die erste, Ende die letzte; -1 für jede andere Taste.
 */
export function zielDerTaste(taste: string, jetzt: number, anzahl: number): number {
  if (anzahl < 1) return -1;
  if (taste === 'ArrowRight' || taste === 'ArrowDown') return (jetzt + 1) % anzahl;
  if (taste === 'ArrowLeft' || taste === 'ArrowUp') return (jetzt - 1 + anzahl) % anzahl;
  if (taste === 'Home') return 0;
  if (taste === 'End') return anzahl - 1;
  return -1;
}

/** Segmentknopf: eine Reihe gleich breiter Wahlen, die gewählte gefüllt. */
export function Umschalter<T extends string>({
  wert,
  setze,
  wahlen,
  beschriftung,
  className,
  anker,
  schmalUntereinander,
  gross,
}: UmschalterProps<T>) {
  const knoepfe = useRef<Array<HTMLButtonElement | null>>([]);
  const jetzt = Math.max(
    0,
    wahlen.findIndex((w) => w.wert === wert),
  );

  const taste = (e: KeyboardEvent<HTMLDivElement>) => {
    // Gesperrte Wahlen überspringen (#2385): nur unter den freien weitergehen.
    const frei = wahlen.flatMap((w, i) => (w.gesperrt && i !== jetzt ? [] : [i]));
    const ziel = frei[zielDerTaste(e.key, frei.indexOf(jetzt), frei.length)] ?? -1;
    if (ziel < 0) return;
    e.preventDefault();
    setze(wahlen[ziel].wert);
    knoepfe.current[ziel]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={beschriftung}
      className={klassen(s.umschalter, schmalUntereinander && s.untereinander, gross && s.gross, className)}
      data-anker={anker}
      onKeyDown={taste}>
      {wahlen.map((w, i) => {
        const an = w.wert === wert;
        return (
          <button
            key={w.wert}
            ref={(el) => {
              knoepfe.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={an}
            disabled={w.gesperrt && !an}
            tabIndex={an ? 0 : -1}
            className={klassen(s.wahl, an && s.an)}
            onClick={() => {
              if (!an) setze(w.wert);
            }}>
            {/* Platz für die fette Schrift der gewählten Wahl (#1175): Breite und Schrift bleiben beim Wechsel gleich. */}
            <span className={s.text} data-text={typeof w.text === 'string' ? w.text : undefined}>
              {w.text}
            </span>
            {/* Mit Leerzeichen, damit Bildschirmleser „Nur hier Empfohlen“ als zwei Wörter lesen. */}
            {w.zusatz && <> {w.zusatz}</>}
          </button>
        );
      })}
    </div>
  );
}
