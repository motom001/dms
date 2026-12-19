import { Dialog, DialogStep, DialogSteps, DIALOG_TEXTS_DE } from '@basis-app/ui';
import type { ReactNode } from 'react';
import { t } from '../../sprache';

/**
 * Baustein Fenster (#2213): das große Fenster aus `@basis-app/ui` (basis-app #413) mit Ablagos Texten – für Abläufe mit
 * Schritten und einer Entscheidung (alle Pakete aktualisieren, ein Paket installieren, Neuaufbau bestätigen, Demodaten).
 * Seite darunter verschwommen, Titel oben, ✕ oben rechts, Esc und die Zurück-Taste des Browsers schließen, Tab bleibt im
 * Fenster, der Fokus kehrt zurück. Der Inhalt rollt, unten bleiben Hinweis und Knöpfe stehen (Hauptknopf zuletzt). Am
 * Handy füllt es den Bildschirm. Nur einhängen, solange es offen ist.
 *
 * Kein eigener Code: Verhalten und Aussehen kommen aus basis-app; die Farben folgen Ablagos Tokens (stile/basis-app.css).
 */
type FensterGroesse = 'mittel' | 'gross';

interface FensterProps {
  titel: ReactNode;
  /** Ein Satz unter dem Titel: was hier geschieht. */
  einleitung?: ReactNode;
  /** Schließt das Fenster (✕, Esc, Zurück). Weglassen, solange etwas läuft, das nicht abgebrochen werden darf. */
  schliessen?: () => void;
  /** `gross` fast über das ganze Fenster (Mein Konto, Dokumentansicht); sonst `mittel`. */
  groesse?: FensterGroesse;
  /** Eine Zeile über den Knöpfen, etwa „Ohne Zustimmung bleibt Trennblatt auf 1.2.1.“ */
  hinweis?: ReactNode;
  /** Die Knöpfe, der Hauptknopf zuletzt. */
  knoepfe?: ReactNode;
  /** Adresse, solange es offen ist (etwa „/werkbank/pakete?fenster=alle“) – so kann ein Link es öffnen. */
  adresse?: string;
  /** Ob die Zurück-Taste es schließt (ein Eintrag im Verlauf). Vorgabe: ja. */
  verlauf?: boolean;
  /** Eigene Klasse am Fenster, für Inhalte mit eigener Aufteilung (Mein Konto: drei Spalten, #2198). */
  klasse?: string;
  children?: ReactNode;
}

export function Fenster({
  titel,
  einleitung,
  schliessen,
  groesse = 'mittel',
  hinweis,
  knoepfe,
  adresse,
  verlauf = true,
  klasse,
  children,
}: FensterProps) {
  return (
    <Dialog
      title={titel}
      intro={einleitung}
      onClose={schliessen}
      size={groesse === 'gross' ? 'large' : 'medium'}
      hint={hinweis}
      actions={knoepfe}
      address={adresse}
      history={verlauf}
      className={klasse}
      texts={{ ...DIALOG_TEXTS_DE, close: t('oberflaeche.fenster.schliessen') }}>
      {children}
    </Dialog>
  );
}

/** Wie weit ein Schritt ist: fertig, läuft, braucht die Person (`frage`), wartet, fehlgeschlagen. */
type FensterSchrittZustand = 'fertig' | 'laeuft' | 'frage' | 'wartet' | 'fehler';

const ZUSTAND = { fertig: 'done', laeuft: 'running', frage: 'ask', wartet: 'waiting', fehler: 'failed' } as const;

/** Die Schritte im Fenster, nach der Schrittliste der Paketabläufe. */
export function FensterSchritte({ children, beschriftung }: { children: ReactNode; beschriftung?: string }) {
  return <DialogSteps label={beschriftung}>{children}</DialogSteps>;
}

export function FensterSchritt({
  zustand,
  titel,
  nr,
  children,
}: {
  zustand: FensterSchrittZustand;
  titel: ReactNode;
  /** Nummer im Zeichen eines Schritts, der die Person braucht. */
  nr?: number;
  children?: ReactNode;
}) {
  return (
    <DialogStep state={ZUSTAND[zustand]} title={titel} nr={nr} stateLabel={t(`oberflaeche.fenster.zustand.${zustand}`)}>
      {children}
    </DialogStep>
  );
}
