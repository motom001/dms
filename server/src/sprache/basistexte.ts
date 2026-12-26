import { packageTexts } from '@basis-app/packages/texts';
import { sprache } from '../../../shared/src/sprache';

/** Meldung aus `@basis-app/packages` (#2498) in der Sprache der Anfrage – für Gründe, die Ablago nicht selbst formuliert. */
export const basisText = (key: string, werte: Record<string, string> = {}) => packageTexts(sprache())(key, werte);
