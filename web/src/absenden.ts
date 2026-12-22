import { useState, type FormEvent } from 'react';
import { abfangen } from './bausteine';

/** Formular der Anmeldeseiten absenden: sperrt den Knopf solange und hält den Fehler fürs Feld. */
export function useAbsenden(fn: () => Promise<void>) {
  const [sendet, setSendet] = useState(false);
  const [fehler, setFehler] = useState<string>();
  // Fehler stehen im Formular (fehler); abfangen gibt React kein Promise zurück (#1011).
  const absenden = abfangen(async (e: FormEvent) => {
    e.preventDefault();
    setSendet(true);
    setFehler(undefined);
    try {
      await fn();
    } finally {
      setSendet(false);
    }
  }, setFehler);
  return { sendet, fehler, absenden };
}
