import { areaKey, groupKey, OVERVIEW } from '@basis-app/workbench/areas';
import type { Texts } from '@basis-app/workbench';
import { gebietsschema } from '../../../../shared/src/sprache';
import {
  bereichLeistenName,
  bereichName,
  GRUPPEN,
  GRUPPEN_VORGABE,
  LEISTEN_BEREICHE,
  STUFEN,
  VORLAGEN,
} from '../../../../shared/src/werkbankansicht';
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
  // Overview (#816, #1587): notices and "Bewusst akzeptiert".
  'workbench.overview.notices': () => t('werkbank.uebersicht.hinweise-titel'),
  'workbench.overview.all-done': () => t('werkbank.uebersicht.es-gibt-gerade-nichts', { b: t('werkbank.uebersicht.alles-eingerichtet') }),
  'workbench.overview.level.bad': () => t('werkbank.uebersicht.schwere.schlecht'),
  'workbench.overview.level.warn': () => t('werkbank.uebersicht.schwere.warn'),
  'workbench.overview.level.info': () => t('werkbank.uebersicht.schwere.info'),
  'workbench.overview.acknowledge': () => t('werkbank.uebersicht.akzeptieren'),
  'workbench.overview.hide': () => t('werkbank.uebersicht.ausblenden'),
  'workbench.overview.acknowledged': () => t('werkbank.uebersicht.akzeptiert.eben'),
  'workbench.overview.hidden': () => t('werkbank.uebersicht.akzeptiert.ausgeblendet'),
  'workbench.overview.undo': () => t('werkbank.uebersicht.rueckgaengig'),
  'workbench.overview.add-reason': () => t('werkbank.uebersicht.akzeptiert.grund-ergaenzen'),
  'workbench.overview.save-reason': () => t('werkbank.uebersicht.akzeptiert.grund-speichern'),
  'workbench.overview.reason': () => `${t('werkbank.uebersicht.akzeptieren.grund')} ${t('oberflaeche.feld.optional')}`,
  'workbench.overview.reason-placeholder': () => t('werkbank.uebersicht.akzeptieren.grund.platzhalter'),
  'workbench.overview.cancel': () => t('werkbank.uebersicht.akzeptieren.nein'),
  'workbench.overview.accepted': ({ count }) => t('werkbank.uebersicht.akzeptiert.titel', { anzahl: Number(count) }),
  'workbench.overview.accepted-hint': () => t('werkbank.uebersicht.akzeptiert.unter'),
  'workbench.overview.accepted-by': ({ by, at }) => t('werkbank.uebersicht.akzeptiert.von', { von: by, am: at }),
  'workbench.overview.accepted-reason': ({ reason }) => t('werkbank.uebersicht.akzeptiert.grund', { grund: reason }),
  'workbench.overview.show-again': () => t('werkbank.uebersicht.akzeptiert.einblenden'),
  'workbench.overview.loading': () => t('werkbank.ansicht.lade'),
  // "Werkbank anpassen" (#281, #1957).
  'workbench.customise.failed': () => t('werkbank.ansicht.laden-gescheitert'),
  'workbench.customise.for-everyone': () => t('werkbank.ansicht.stufe'),
  'workbench.customise.recommended': ({ level }) => `${level} (${t('werkbank.ansicht.vorgabe-nutzung')})`,
  'workbench.customise.areas': () => t('werkbank.ansicht.bereiche-und-reihenfolge'),
  'workbench.customise.order-text': () => t('werkbank.ansicht.ziehen-hinweis'),
  'workbench.customise.order-reset': () => t('werkbank.ansicht.reihenfolge-zuruecksetzen'),
  'workbench.customise.order-reset-done': () => t('werkbank.ansicht.reihenfolge-zurueckgesetzt'),
  'workbench.customise.move': ({ name }) => t('oberflaeche.ziehen.verschieben', { name }),
  'workbench.customise.move-how': () => t('oberflaeche.ziehen.ziehen-zum-verschieben-touch'),
  'workbench.customise.now-at': ({ name, place }) => t('werkbank.ansicht.steht-an-stelle', { name, nr: place }),
  'workbench.customise.but-hidden': ({ what }) => t('werkbank.ansicht.aber-ausgeblendet', { wert: what }),
  'workbench.customise.with-notice': () => t('werkbank.ansicht.mit-hinweis'),
  'workbench.customise.set-up': () => t('werkbank.ansicht.eingerichtet'),
  'workbench.customise.on': () => t('oberflaeche.schalter.an'),
  'workbench.customise.off': () => t('oberflaeche.schalter.aus'),
  'workbench.customise.show-for-everyone': ({ name }) => t('werkbank.ansicht.in-der-leiste', { name }),
  'workbench.customise.show-hidden': ({ count }) => t('werkbank.uebersicht.ausgeblendete-anzeigen', { anzahl: Number(count) }),
  'workbench.customise.hide-hidden': () => t('werkbank.uebersicht.ausgeblendete-verbergen'),
  'workbench.customise.hidden-set-up': ({ count }) => t('werkbank.uebersicht.ausgeblendete-eingerichtet', { anzahl: Number(count) }),
  'workbench.customise.saved': () => t('werkbank.ansicht.gespeichert-die-leiste-links'),
  ...Object.fromEntries(STUFEN.map((s) => [`workbench.level.${s}.name`, () => VORLAGEN[s].name])),
  // Names of groups and areas, as everywhere in Ablago; in the navigation the short ones (#1310).
  ...Object.fromEntries(GRUPPEN_VORGABE.map((g) => [groupKey(g), () => GRUPPEN[g]])),
  [areaKey(OVERVIEW, 'name')]: () => bereichName('uebersicht'),
  ...Object.fromEntries(
    LEISTEN_BEREICHE.flatMap((b) => [
      [areaKey(b.pfad, 'when'), () => b.wann],
      [areaKey(b.pfad, 'name'), () => bereichName(b.pfad)],
      [areaKey(b.pfad, 'short'), () => bereichLeistenName(b.pfad)],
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
