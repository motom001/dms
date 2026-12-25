import type { ReactNode } from 'react';
import { Disclosure } from '@basis-app/ui';
import s from './Aufklapper.module.css';

/**
 * Baustein Aufklapper (#1270): Kopf eines Abschnitts (`kopf`, z. B. „Expertenmodus“ in den Paketen) oder einer
 * Listenzeile (`zeile`, z. B. ein Eintrag der Datenbank-Messung), der einen Inhalt auf- und zuklappt. Pfeil, `aria-expanded`
 * und `aria-controls` bringt der Baustein mit; der Inhalt steht darunter beim Aufrufer. Früher die Sonderformen
 * `aufklappkopf` und `aufklappzeile` am Knopf. Anleitung im Entwicklerhandbuch, „Gestaltung und Bausteine → Aufklapper“.
 *
 * Kein eigener Code (#2454): Verhalten und Aussehen kommen aus `@basis-app/ui` (`Disclosure`); die Farben folgen Ablagos
 * Tokens (stile/basis-app.css). Eigen ist nur, dass Titel und Zusätze eines Kopfs einzeln umbrechen.
 */
export interface AufklapperProps {
  form?: 'kopf' | 'zeile';
  offen: boolean;
  umschalten: () => void;
  /** Id des Inhalts, den der Aufklapper zeigt (`aria-controls`). */
  steuert?: string;
  title?: string;
  children: ReactNode;
}

export function Aufklapper({ form = 'kopf', offen, umschalten, steuert, title, children }: AufklapperProps) {
  return (
    <Disclosure
      shape={form === 'zeile' ? 'row' : 'head'}
      open={offen}
      onToggle={umschalten}
      controls={steuert}
      title={title}
      className={form === 'kopf' ? s.kopf : undefined}
      data-aufklapper={form}>
      {children}
    </Disclosure>
  );
}
