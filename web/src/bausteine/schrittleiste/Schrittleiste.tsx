import { StepBar } from '@basis-app/ui';
import { t } from '../../sprache';

/**
 * Baustein Schrittleiste (#1515): die Leiste mit Nummer, Name und Haken über einem Ablauf in Schritten – Einrichtung,
 * „Paket erstellen“ und „Paket installieren“ nutzen genau diese. Erledigte Schritte sind anklickbar (zurück), der aktuelle
 * ist markiert (`aria-current="step"`), spätere sind gesperrt und nennen auf Klick den Grund (Leitsatz 6). Die Leiste
 * sagt Screenreadern „Schritt 2 von 3: Rechte“. Schrittnamen kurz, je ein Wort; „fertig“ ist kein eigener Schritt.
 *
 * Kein eigener Code (#2563): Verhalten und Aussehen kommen aus `@basis-app/ui` (`StepBar`) mit Ablagos Texten; die Farben
 * folgen Ablagos Tokens (stile/basis-app.css). Die Einrichtung bekommt sie dort mit ihrem Rahmen (`SetupFrame`).
 * Anleitung: Entwicklerhandbuch „Gestaltung und Bausteine“.
 */
export interface SchrittleisteProps {
  schritte: readonly string[];
  aktiv: number;
  /** Erledigt (mit Haken); ohne Angabe: alle vor dem aktuellen. */
  erledigt?(i: number): boolean;
  /** Was ein Klick auf Schritt i tut; null = nicht anklickbar. Ohne Angabe ist kein Schritt anklickbar. */
  klick?(i: number): (() => void) | null;
  /** Grund, warum Schritt i gesperrt ist (Leitsatz 6); null = kein Grund zu zeigen. */
  gesperrt?(i: number): string | null;
}

const TEXTE = {
  stepBar: (nr: number, von: number, name: string) => t('oberflaeche.schrittleiste.leiste', { nr, von, name }),
  goTo: (name: string) => t('oberflaeche.schrittleiste.zu', { name }),
  why: (name: string) => t('oberflaeche.schrittleiste.gesperrt', { name }),
};

export function Schrittleiste({ schritte, aktiv, erledigt, klick, gesperrt }: SchrittleisteProps) {
  return (
    <StepBar
      steps={schritte.map((label, i) => ({
        id: String(i),
        label,
        done: erledigt?.(i),
        onOpen: klick?.(i) ?? undefined,
        locked: gesperrt?.(i) ?? undefined,
      }))}
      current={String(aktiv)}
      texts={TEXTE}
    />
  );
}
