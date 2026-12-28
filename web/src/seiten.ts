import { useCallback, useEffect, useRef, useState } from 'react';
import type { Ausschnitt, Mappe, Sortierung } from '../../shared/src/model';
import { mappenApi, type AehnlicheMappe, type Bezuege, type Seite, type Unscharf } from './api/mappen';
import { t } from './sprache';

export const SEITE = 100;

/** Anzeigetitel einer Mappe (der Server speichert ihn; leer = ohne Titel). */
export const titelOder = (eintrag: string | undefined) => eintrag || t('oberflaeche.seiten.ohne-titel');

/**
 * Mappen einer Sicht, seitenweise geladen (je 100, sortiert nach Titel).
 * mehr() lädt die nächste Seite; bei neuer Sicht oder Suche geht es von vorn los.
 * Nach einem Neuladen der Daten (stand) wird der bereits geladene Bereich erneuert,
 * damit die Liste nicht an den Anfang springt.
 */
export function useSeiten(
  sicht: string | undefined,
  suche: string,
  stand: number,
  sortierung?: Sortierung | null,
  volltext = false,
  notizen = false,
  link?: string,
) {
  const [mappen, setMappen] = useState<Mappe[]>([]);
  /** Fundstellen im Volltext je Mappe (#45). */
  const [ausschnitte, setAusschnitte] = useState<Record<string, Ausschnitt>>({});
  /** Eingang: offene Aufgaben je Mappe (#54). */
  const [aufgaben, setAufgaben] = useState<Record<string, string>>({});
  /** Eingang: wie dringend es je Mappe ist (#2642). */
  const [aufgabenLage, setAufgabenLage] = useState<NonNullable<Seite['aufgabenLage']>>({});
  const [bezuege, setBezuege] = useState<Bezuege>({});
  /** Favoriten unter den geladenen Mappen (#62). */
  const [favoriten, setFavoriten] = useState<Set<string>>(new Set());
  /** Favorit = Abo (#422): von anderen geändert seit dem letzten Sehen; Favoriten ohne Benachrichtigung. */
  const [geaendert, setGeaendert] = useState<Set<string>>(new Set());
  const [stumm, setStumm] = useState<Set<string>>(new Set());
  const [gesamt, setGesamt] = useState<number | null>(null);
  /** Unscharfe Suche (#356): ohne genaue Treffer mit ähnlichen Schreibweisen gesucht. */
  const [unscharf, setUnscharf] = useState<Unscharf | null>(null);
  /** Ähnliche Treffer (#442): in der erweiterten Suche, wenn ein Paket Ähnlichkeit kann. */
  const [aehnlich, setAehnlich] = useState<AehnlicheMappe[]>([]);
  const [laedt, setLaedt] = useState(false);
  const [fehler, setFehler] = useState<string>();
  const lauf = useRef(0);
  const geladen = useRef(0);

  /* eslint-disable react-hooks/exhaustive-deps -- lade hängt an den Suchparametern, die übrigen Werte liest es über Refs */
  const lade = useCallback(
    async (von: number, anzahl: number, ersetzen: boolean, bekannt?: number) => {
      if (!sicht) return;
      const nr = ++lauf.current;
      setLaedt(true);
      try {
        const s = await mappenApi.seite(sicht, von, anzahl, suche, { sortierung, volltext, notizen, link, gesamt: bekannt });
        if (nr !== lauf.current) return; // überholt
        setGesamt(s.gesamt);
        if (ersetzen) {
          setUnscharf(s.unscharf ?? null);
          setAehnlich(s.aehnlich ?? []);
        }
        setMappen((alt) => (ersetzen ? s.mappen : [...alt, ...s.mappen]));
        setBezuege((alt) => (ersetzen ? s.bezuege : { ...alt, ...s.bezuege }));
        setAusschnitte((alt) => (ersetzen ? (s.ausschnitte ?? {}) : { ...alt, ...s.ausschnitte }));
        setAufgaben((alt) => (ersetzen ? (s.aufgaben ?? {}) : { ...alt, ...s.aufgaben }));
        setAufgabenLage((alt) => (ersetzen ? (s.aufgabenLage ?? {}) : { ...alt, ...s.aufgabenLage }));
        setFavoriten((alt) => new Set([...(ersetzen ? [] : alt), ...(s.favoriten ?? [])]));
        setGeaendert((alt) => new Set([...(ersetzen ? [] : alt), ...(s.geaendert ?? [])]));
        setStumm((alt) => new Set([...(ersetzen ? [] : alt), ...(s.stumm ?? [])]));
        geladen.current = (ersetzen ? 0 : geladen.current) + s.mappen.length;
        setFehler(undefined);
      } catch (e) {
        if (nr === lauf.current) setFehler((e as Error).message);
      } finally {
        if (nr === lauf.current) setLaedt(false);
      }
    },
    [sicht, suche, sortierung?.spalte, sortierung?.absteigend, volltext, notizen, link],
  );
  /* eslint-enable react-hooks/exhaustive-deps */

  // Neue Sicht oder Suche: von vorn.
  useEffect(() => {
    setMappen([]);
    setGesamt(null);
    geladen.current = 0;
    void lade(0, SEITE, true);
  }, [lade]);
  // Daten geändert: geladenen Bereich auffrischen (höchstens 500).
  const ersterStand = useRef(stand);
  useEffect(() => {
    if (stand === ersterStand.current) return;
    void lade(0, Math.min(500, Math.max(SEITE, geladen.current)), true);
  }, [stand]); // eslint-disable-line react-hooks/exhaustive-deps -- nur bei neuem Stand nachladen
  /** Neues in der Ansicht (#1668): den geladenen Bereich auffrischen wie nach einem neuen Stand – die Liste bleibt stehen. */
  const auffrischen = useCallback(() => void lade(0, Math.min(500, Math.max(SEITE, geladen.current)), true), [lade]);

  const mehr = useCallback(() => {
    if (laedt || gesamt === null || mappen.length >= gesamt) return;
    void lade(mappen.length, SEITE, false, gesamt);
  }, [laedt, gesamt, mappen.length, lade]);

  /** Gesehen (geöffnet oder „Alle als gesehen markieren“): Hervorhebung sofort weg. */
  const gesehen = useCallback(
    (ids: string[]) =>
      setGeaendert((alt) => {
        if (!ids.some((id) => alt.has(id))) return alt;
        const n = new Set(alt);
        for (const id of ids) n.delete(id);
        return n;
      }),
    [],
  );
  const setzeStumm = useCallback(
    (id: string, an: boolean) =>
      setStumm((alt) => {
        const n = new Set(alt);
        if (an) n.add(id);
        else n.delete(id);
        return n;
      }),
    [],
  );
  return {
    mappen,
    bezuege,
    ausschnitte,
    aufgaben,
    aufgabenLage,
    favoriten,
    geaendert,
    gesehen,
    stumm,
    setzeStumm,
    gesamt,
    unscharf,
    aehnlich,
    laedt,
    fehler,
    mehr,
    auffrischen,
    alle: gesamt !== null && mappen.length >= gesamt,
  };
}
