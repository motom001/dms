import { StepActions, useStepStart } from '@basis-app/ui';
import type { ReactNode, RefObject } from 'react';
import { t } from '../../sprache';
import { Knopf } from '../knopf/Knopf';

/**
 * Baustein Knopfleiste (#2644): die Knöpfe eines Schritts, immer an derselben Stelle. Sie steht unten fest, der Inhalt
 * rollt darüber; ganz rechts der Hauptknopf, links davon „Zurück“ bzw. „Abbrechen“ – also in dieser Reihenfolge
 * übergeben: Zurück oder Abbrechen, weitere Wege, zuletzt der Hauptknopf. In einem `Fenster` und in der Einrichtung füllt
 * sie deren Fuß, sonst klebt sie unten an der Spalte. Ein Absende-Knopf braucht dort `form={id}`.
 *
 * Kein eigener Code: Verhalten und Aussehen kommen aus `@basis-app/ui` (`StepActions`).
 */
export function Knopfleiste({
  hinweis,
  fehlt = [],
  bereich,
  children,
}: {
  /** Eine Zeile über den Knöpfen, etwa der Fortschritt. */
  hinweis?: ReactNode;
  /** Was noch fehlt; ein Klick führt zur ersten Stelle in `bereich` mit `data-fehlt`. */
  fehlt?: readonly string[];
  bereich?: RefObject<HTMLElement | null>;
  children: ReactNode;
}) {
  const offen = fehlt.length > 0 && (
    <div role="status">
      {fehlt.join(' ')}{' '}
      {bereich && (
        <Knopf groesse="klein" onClick={() => zumFehlenden(bereich.current)}>
          {t('oberflaeche.knopfleiste.dorthin')}
        </Knopf>
      )}
    </div>
  );
  return (
    <StepActions
      hint={
        offen || hinweis ? (
          <>
            {hinweis}
            {offen}
          </>
        ) : undefined
      }>
      {children}
    </StepActions>
  );
}

/** Die erste Stelle, an der etwas fehlt (`data-fehlt`): in die Mitte holen und den Fokus in ihr Feld setzen. */
function zumFehlenden(bereich: HTMLElement | null) {
  const stelle = bereich?.querySelector<HTMLElement>('[data-fehlt]');
  if (!stelle) return;
  stelle.scrollIntoView?.({ block: 'center' });
  stelle.querySelector<HTMLElement>('input, select, textarea, button')?.focus({ preventScroll: true });
}

/**
 * Jeder Schritt beginnt oben: Wechselt `schritt`, rollt der Inhalt an den Anfang und der Fokus geht auf das Element mit
 * dieser `ref` (dazu `tabIndex={-1}` und die Klasse `schrittanfang`).
 */
export const useSchrittAnfang = <E extends HTMLElement>(schritt: string | number) => useStepStart<E>(schritt);
