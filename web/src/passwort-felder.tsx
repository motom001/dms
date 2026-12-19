import { useId, useState, type ReactNode } from 'react';
import { PASSWORT_MINDESTLAENGE } from '../../shared/src/model';
import { Symbol } from './Symbol';
import { t } from './sprache';
import {
  erstesFehlerfeld,
  passendeFelder,
  passwortGruende,
  sichtbareGruende,
  type PasswortFeld,
  type PasswortGrund,
  type PasswortWerte,
} from './passwort-pruefung';

/**
 * Passwort setzen (#2246) – überall gleich: Einrichtung, Einladung annehmen, Passwort zurücksetzen, Mein Konto,
 * Notfallzugang, Passwort wieder einschalten. Geprüft wird beim Tippen; markiert wird nur das Feld, das nicht passt,
 * mit dem Grund direkt darunter (`fehler` am Baustein Feld setzt `aria-invalid` und `aria-describedby`). Ein passendes
 * Feld zeigt einen dezenten Haken. Klickt man trotzdem auf „Weiter“, rückt das erste fehlerhafte Feld ins Bild und
 * bekommt den Fokus.
 *
 * Verwendung: `const p = usePasswortPruefung({ passwort, wiederholung })`, an jedem Feld `fehler={p.fehler('passwort')}`
 * und `kopfZusatz={p.haken('passwort')}`, an der Eingabe `{...p.eingabe('passwort')}`, vor dem Absenden `if (!p.pruefen()) return`.
 */

const TEXT: Record<PasswortGrund, () => string> = {
  kurz: () => t('anmeldung.fehler.passwort.kurz', { anzahl: PASSWORT_MINDESTLAENGE }),
  lang: () => t('anmeldung.fehler.passwort.lang'),
  ungleich: () => t('anmeldung.passwort.ungleich'),
  verraet: () => t('anmeldung.hinweis.fehler.verraet'),
};

/** Dezenter Haken an einem passenden Feld; für Bildschirmleser „passt“. */
function PasswortHaken() {
  return (
    <span className="gutertext klein">
      <Symbol name="haken" />
      <span className="sr">{t('anmeldung.passwort.passt')}</span>
    </span>
  );
}

/** Erstes fehlerhaftes Feld ins Bild holen und fokussieren. */
function springe(id: string) {
  const el = typeof document === 'undefined' ? null : document.getElementById(id);
  if (!el) return;
  el.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  el.focus({ preventScroll: true });
}

export function usePasswortPruefung(w: PasswortWerte) {
  const basis = useId();
  const [verlassen, setVerlassen] = useState<ReadonlySet<PasswortFeld>>(new Set());
  const [alle, setAlle] = useState(false);
  const gruende = sichtbareGruende(w, verlassen, alle);
  const passend = new Set(passendeFelder(w));
  const id = (f: PasswortFeld) => `${basis}-${f}`;
  return {
    /** Grund für dieses Feld, sobald er dastehen soll. */
    fehler: (f: PasswortFeld): string | undefined => {
      const g = gruende[f];
      return g ? TEXT[g]() : undefined;
    },
    /** Haken für den Kopf des Felds (`kopfZusatz`). */
    haken: (f: PasswortFeld): ReactNode => (passend.has(f) && !gruende[f] ? <PasswortHaken /> : undefined),
    /** Props für die Eingabe: feste id (für den Sprung) und „verlassen“ beim Verlassen des Felds. */
    eingabe: (f: PasswortFeld) => ({
      id: id(f),
      onBlur: () => setVerlassen((v) => (v.has(f) ? v : new Set([...v, f]))),
    }),
    /** Alle Gründe als Text, für die Zusammenfassung oben. */
    gruende: (): string[] => Object.values(passwortGruende(w)).map((g) => TEXT[g]()),
    /** Nach dem Speichern, wenn die Felder wieder leer sind: nichts mehr zeigen, bis neu getippt wird. */
    zuruecksetzen: () => {
      setAlle(false);
      setVerlassen(new Set());
    },
    /**
     * Vor dem Absenden: true, wenn alles passt. Sonst stehen ab jetzt alle Gründe da, und das erste fehlerhafte Feld
     * rückt ins Bild und bekommt den Fokus.
     */
    pruefen: (): boolean => {
      const erstes = erstesFehlerfeld(passwortGruende(w));
      if (!erstes) return true;
      setAlle(true);
      springe(id(erstes));
      return false;
    },
  };
}
