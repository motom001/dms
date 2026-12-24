import type { ReactNode } from 'react';
import { Tag, type Tone } from '@basis-app/ui';

/**
 * Baustein Etikett (#1289, Leitsatz 8): ein reines Kennzeichen – Art, Verweisart, Zustand wie „Warnung“, „aus Paket“.
 * Kleine Schrift, höchstens eine zarte Fläche, **kein Rand**, nicht klickbar: Ein Rand heißt „Knopf“. Was sich
 * anklicken lässt, ist ein `Knopf` oder ein `KnopfLink`, nie ein Etikett. Anleitung im Entwicklerhandbuch,
 * „Gestaltung und Bausteine → Etikett“.
 *
 * - Arten: `leise` (grau, Vorgabe), `info` (Akzent), `gut` (grün), `warn` (gelb), `schlecht` (rot).
 * - `punkt`: farbiger Punkt vor dem Text (Zustand einer Ampel).
 * - `entfernen`: gewählter Eintrag mit ✕ (Musterkatalog A1) – ein Etikett mit einem Knopf ✕ darin; nur der ✕ ist
 *   klickbar, `entfernenText` ist sein Name für Screenreader.
 * - `className` nur für Abstände und Umbruch in der Umgebung (`.bereich .etikett-…`), nie für Farbe oder Rand.
 *
 * Kein eigener Code (#2448): Verhalten und Aussehen kommen aus `@basis-app/ui` (`Tag`); die Farben folgen Ablagos Tokens
 * (stile/basis-app.css). `data-etikett` bleibt der Griff für die Umgebung und die Rauchtests.
 */
export type EtikettArt = 'leise' | 'info' | 'gut' | 'warn' | 'schlecht';

export interface EtikettProps {
  art?: EtikettArt;
  punkt?: boolean;
  /** Etwas kleiner (in dichten Zeilen und Tabellen). */
  klein?: boolean;
  title?: string;
  className?: string;
  children: ReactNode;
  /** Gewählter Eintrag (A1): ✕ zum Entfernen. */
  entfernen?: () => void;
  entfernenText?: string;
}

const TONES: Record<EtikettArt, Tone> = { leise: 'muted', info: 'info', gut: 'good', warn: 'warn', schlecht: 'bad' };
/** Art aus einem Wert, der aus einer Tabelle kommt (`'gut'`, `'warn'` … oder leer): Unbekanntes und Leeres ist `leise`. */
export function etikettArt(x: string | null | undefined): EtikettArt {
  return x && Object.hasOwn(TONES, x) ? (x as EtikettArt) : 'leise';
}

export function Etikett({ art = 'leise', punkt, klein, title, className, children, entfernen, entfernenText }: EtikettProps) {
  return (
    <Tag
      tone={TONES[art]}
      dot={punkt}
      small={klein}
      title={title}
      className={className}
      onRemove={entfernen}
      removeLabel={entfernenText}
      data-etikett={art}>
      {children}
    </Tag>
  );
}
