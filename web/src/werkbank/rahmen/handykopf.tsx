import { PhoneHead } from '@basis-app/workbench';
import { kennung, LISTE } from '../../../../shared/src/werkbankansicht';
import { aufLink } from '../../ort';
import { WORKBENCH_TEXTS } from './texte';

/**
 * Head of the Workbench on the phone (#1204): one line above the content instead of the list of all areas. On a page the
 * way back ("‹ Ablage aufbauen", "‹ Bereiche" or "‹ Zur Liste"), on the overview the way forward into the areas; on
 * building pages (#1292, `HANDY_BEQUEMER`) a quiet hint below. The line itself is `PhoneHead` of `@basis-app/workbench`,
 * which reads the list of areas. `an`: only on the phone (`useWerkbankHandy`), nothing on a computer or tablet.
 */
export function HandyKopf({ an, bereich, ebene }: { an: boolean; bereich: string; ebene: 'liste' | 'mappe' }) {
  if (!an) return null;
  return (
    <div className="wb-handykopf" onClick={aufLink}>
      <PhoneHead areas={LISTE} texts={WORKBENCH_TEXTS} area={kennung(bereich)} step={ebene === 'liste' ? 'list' : 'page'} />
    </div>
  );
}
