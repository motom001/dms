import { useEffect, useState } from 'react';
import { handbuchVerzeichnis, type HandbuchAbschnitt } from '../../shared/src/handbuchsuche';

/**
 * Suchverzeichnis des mitgelieferten Handbuchs (#1219): für den Assistenten und die Suche der Werkbank (#2409). Es kommt
 * von Ablago selbst, nie aus dem Netz.
 */

/** Verzeichnis je Adresse, einmal je Laden der Seite; null = gibt es hier nicht. */
const verzeichnisse = new Map<string, Promise<HandbuchAbschnitt[] | null>>();
function ladeVerzeichnis(url: string): Promise<HandbuchAbschnitt[] | null> {
  let p = verzeichnisse.get(url);
  if (!p) {
    p = fetch(url, { redirect: 'error', credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: unknown) => (j ? handbuchVerzeichnis(j) : null))
      .catch(() => null);
    verzeichnisse.set(url, p);
  }
  return p;
}

/** Suchverzeichnis unter `url`; null, solange es lädt oder ohne Adresse. `abschnitte: null` = gibt es hier nicht. */
export function useHandbuchVerzeichnis(url: string | null) {
  const [stand, setStand] = useState<{ url: string; abschnitte: HandbuchAbschnitt[] | null } | null>(null);
  useEffect(() => {
    if (!url) return;
    let aktuell = true;
    void ladeVerzeichnis(url).then((abschnitte) => {
      if (aktuell) setStand({ url, abschnitte });
    });
    return () => {
      aktuell = false;
    };
  }, [url]);
  return url && stand?.url === url ? stand : null;
}
