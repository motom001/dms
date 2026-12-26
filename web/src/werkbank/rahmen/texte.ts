import { areaKey, groupKey, OVERVIEW } from '@basis-app/workbench/areas';
import type { Texts } from '@basis-app/workbench';
import { gebietsschema } from '../../../../shared/src/sprache';
import { bereichLeistenName, bereichName, GRUPPEN, GRUPPEN_VORGABE, LEISTEN_BEREICHE } from '../../../../shared/src/werkbankansicht';
import { t } from '../../sprache';

/**
 * Ablago's words for the parts of the Workbench that come from `@basis-app/workbench`: its keys, answered from Ablago's
 * own language files, so that translations and wording stay in one place. A key that is missing here shows as itself;
 * `web/test/werkbanktexte.test.ts` checks that none of those in use is.
 */
type Values = Readonly<Record<string, string | number>>;

const WORDS: Readonly<Record<string, (values: Values) => string>> = {
  'workbench.nav.label': () => t('werkbank.uebersicht.bereiche-der-werkbank'),
  'workbench.nav.loading': () => t('werkbank.uebersicht.bereiche-laden'),
  'workbench.nav.hidden': () => t('werkbank.uebersicht.ausgeblendet'),
  'workbench.nav.hidden-notice': () => t('werkbank.uebersicht.ausgeblendet-steht-hier-wegen'),
  'workbench.search.placeholder': () => t('werkbank.suche.platzhalter'),
  'workbench.search.label': () => t('werkbank.suche.label'),
  'workbench.search.nothing': () => t('werkbank.suche.nichts'),
  'workbench.search.clear': () => t('oberflaeche.suche.leeren'),
  'workbench.count.amount': ({ count }) => Number(count).toLocaleString(gebietsschema()),
  'workbench.phone.areas': () => t('werkbank.werkbank.bereiche-2'),
  'workbench.phone.to-list': () => t('werkbank.werkbank.zur-liste'),
  'workbench.phone.on-the-go': () => t('werkbank.uebersicht.handy.unterwegs'),
  'workbench.phone.all-areas': () => t('werkbank.uebersicht.handy.alle'),
  'workbench.phone.all-areas.hint': () => t('werkbank.uebersicht.handy.bequemer'),
  // The number comes in later, per group: the package fills in `{count}` itself.
  'workbench.phone.with-notice': () => `{count} ${t('werkbank.ansicht.mit-hinweis')}`,
  'workbench.phone.easier-here': () => t('werkbank.kopf.bequemer'),
  'workbench.job.done': () => t('oberflaeche.auftrag-fertig.am-bereich-fertig'),
  'workbench.job.done.title': () => t('oberflaeche.auftrag-fertig.am-bereich-titel'),
  'workbench.job.failed': () => t('oberflaeche.auftrag-fertig.am-bereich-fehler'),
  'workbench.job.failed.title': () => t('oberflaeche.auftrag-fertig.am-bereich-titel-fehler'),
  // Names of groups and areas, as everywhere in Ablago; in the navigation the short ones (#1310).
  ...Object.fromEntries(GRUPPEN_VORGABE.map((g) => [groupKey(g), () => GRUPPEN[g]])),
  [areaKey(OVERVIEW, 'name')]: () => bereichName('uebersicht'),
  ...Object.fromEntries(
    LEISTEN_BEREICHE.flatMap(({ pfad }) => [
      [areaKey(pfad, 'name'), () => bereichName(pfad)],
      [areaKey(pfad, 'short'), () => bereichLeistenName(pfad)],
    ]),
  ),
};

export const WORKBENCH_TEXTS: Texts = {
  get language() {
    return gebietsschema();
  },
  has: (key) => Object.hasOwn(WORDS, key),
  t: (key, values = {}) => (Object.hasOwn(WORDS, key) ? WORDS[key](values) : key),
};
