import type { Texts } from '@basis-app/workbench';
import { gebietsschema } from '../../../../shared/src/sprache';
import { t } from '../../sprache';
import { TAGE } from './hilfen';

/**
 * Ablago's words for the backup page of `@basis-app/workbench` (#2565): its keys, answered from Ablago's own language
 * files, as in `rahmen/texte.ts`. `web/test/werkbanktexte.test.ts` checks that every key in use has a word.
 */
type Werte = Readonly<Record<string, string | number>>;

const L = 'workbench.backup.list.';
const P = 'workbench.backup.plan.';
const S = 'workbench.backup.status.';
const O = 'workbench.backup.storage.';
const wenigerFrei = (wert: string) => t('werkbank.sicherung.weniger-frei-als-verringere', { b: '', wert }).trim();

/** Stand oben, „Jetzt sichern“ und was für die ganze Seite gilt. */
const STAND: Readonly<Record<string, (w: Werte) => string>> = {
  'workbench.backup.loading': () => t('werkbank.sicherung.lade'),
  'workbench.backup.saved': () => t('werkbank.sicherung.gespeichert'),
  'workbench.backup.unknown': () => t('werkbank.sicherung.nicht-feststellbar'),
  'workbench.backup.yes': () => t('werkbank.sicherung.ja'),
  [`${S}last`]: ({ time }) => t('werkbank.sicherung.letzte-sicherung', { wert: time, wert2: '' }),
  [`${S}none`]: () => t('werkbank.sicherung.noch-keine'),
  [`${S}failed`]: () => `(${t('werkbank.sicherung.fehlgeschlagen')})`,
  [`${S}old`]: () => `(${t('werkbank.sicherung.zu-alt')})`,
  [`${S}count`]: ({ count, size }) => t('werkbank.sicherung.sicherungen', { anzahl: Number(count), bytes: size }),
  [`${S}next-daily`]: ({ time }) => t('werkbank.sicherung.naechste-uhr', { wert: t('werkbank.sicherung.taeglich'), uhrzeit: time }),
  [`${S}next-weekly`]: ({ day, time }) => t('werkbank.sicherung.naechste-uhr', { wert: day, uhrzeit: time }),
  [`${S}off`]: () => t('werkbank.sicherung.zeitplan-aus'),
  [`${S}free`]: ({ size }) => t('werkbank.sicherung.frei', { bytes: size }),
  [`${S}free-unknown`]: () => t('werkbank.sicherung.platz-nicht-feststellbar'),
  [`${S}tight`]: () => t('werkbank.sicherung.knapp'),
  'workbench.backup.now.title': () => t('werkbank.sicherung.stand'),
  'workbench.backup.now.lead': () => t('werkbank.sicherung.ablago-laeuft-dabei-weiter'),
  'workbench.backup.now.reason': () => `${t('werkbank.sicherung.wozu')} ${t('oberflaeche.feld.optional')}`,
  'workbench.backup.now.reason-help': () => t('werkbank.sicherung.wozu.hinweis'),
  'workbench.backup.now.start': () => t('werkbank.sicherung.jetzt-sichern'),
  'workbench.backup.now.no-key': () => t('werkbank.sicherung.erst-moeglich-wenn-es'),
  'workbench.backup.now.progress': ({ size, of, time }) =>
    t('werkbank.sicherung.seit-du-kannst-die', { bytes: size, wert: of, zeit: time }),
  'workbench.backup.now.of': ({ size }) => t('werkbank.sicherung.von-etwa', { bytes: size }),
  'workbench.backup.now.failed': ({ title, error }) => t('werkbank.sicherung.fehlgeschlagen-2', { titel: title, fehler: error }),
  'workbench.backup.now.done': ({ title, time }) => t('werkbank.sicherung.fertig', { titel: title, wert: time }),
  'workbench.backup.now.done-with': ({ title, time, backup }) =>
    t('werkbank.sicherung.fertig-mit', { titel: title, wert: time, sicherung: backup }),
  'workbench.backup.kind.manual': () => t('werkbank.sicherung.von-hand'),
  'workbench.backup.kind.automatic': () => t('werkbank.sicherung.art.automatisch'),
  'workbench.backup.kind.before-restore': () => t('werkbank.sicherung.vor-einer-wiederherstellung'),
  'workbench.backup.kind.caught-up': () => t('werkbank.sicherung.art.nachgeholt'),
};

/** Liste der Sicherungen. */
const LISTE: Readonly<Record<string, (w: Werte) => string>> = {
  [`${L}title`]: () => t('werkbank.sicherung.sicherungen-2'),
  [`${L}retention`]: ({ daily, weekly, monthly }) =>
    t('werkbank.sicherung.liste.aufbewahrung', { taeglich: daily, woechentlich: weekly, monatlich: monthly }),
  [`${L}retention-newest`]: () => t('werkbank.sicherung.liste.aufbewahrung.neueste'),
  [`${L}retention-change`]: () => t('werkbank.sicherung.liste.aufbewahrung.aendern'),
  [`${L}empty`]: ({ folder }) => t('werkbank.sicherung.noch-keine-sicherung-im', { span: folder }),
  [`${L}all`]: () => t('werkbank.sicherung.liste.alle'),
  [`${L}choose`]: ({ time }) => t('werkbank.sicherung.liste.waehlen', { zeit: time }),
  [`${L}delete-chosen`]: ({ count }) => t('werkbank.sicherung.liste.loeschen', { anzahl: Number(count) }),
  [`${L}ask.title`]: ({ count }) => t('werkbank.sicherung.liste.frage.titel', { anzahl: Number(count) }),
  [`${L}ask.at`]: ({ time }) => t('werkbank.sicherung.liste.frage.zeitpunkt', { zeit: time }),
  [`${L}ask.span`]: ({ from, to }) => t('werkbank.sicherung.liste.frage.zeitraum', { von: from, bis: to }),
  [`${L}ask.text`]: ({ space }) => t('werkbank.sicherung.liste.frage.text', { platz: space }),
  [`${L}ask.all`]: () => t('werkbank.sicherung.liste.frage.alle'),
  [`${L}ask.one`]: ({ time }) =>
    `${t('werkbank.sicherung.sicherung-vom-loeschen', { wert: time })}\n\n${t('werkbank.sicherung.sie-ist-danach-endgueltig')}`,
  [`${L}ask.earlier`]: ({ count }) =>
    `${t('werkbank.sicherung.alle-sicherungen-mit-frueherem', { anzahl: Number(count) })}\n\n${t('werkbank.sicherung.sie-sind-danach-endgueltig')}`,
  [`${L}deleting`]: ({ done, total }) => t('werkbank.sicherung.liste.fortschritt', { fertig: done, gesamt: total }),
  [`${L}deleted`]: ({ count }) => t('werkbank.sicherung.liste.geloescht', { anzahl: Number(count) }),
  [`${L}not-deleted`]: ({ count }) => t('werkbank.sicherung.liste.fehlschlaege', { anzahl: Number(count) }),
  [`${L}not-deleted-tag`]: () => t('werkbank.sicherung.liste.nicht-geloescht'),
  [`${L}time`]: () => t('werkbank.sicherung.zeitpunkt'),
  [`${L}kind`]: () => t('werkbank.sicherung.art'),
  [`${L}size`]: () => t('werkbank.sicherung.groesse'),
  [`${L}content`]: () => t('werkbank.sicherung.inhalt'),
  [`${L}checksum`]: () => t('werkbank.sicherung.pruefsumme'),
  [`${L}test`]: () => t('werkbank.sicherung.probe'),
  [`${L}offsite`]: () => t('werkbank.sicherung.extern.spalte'),
  [`${L}actions`]: () => t('werkbank.sicherung.aktionen'),
  [`${L}selection`]: () => t('werkbank.sicherung.liste.auswahl'),
  [`${L}only-file`]: () => t('werkbank.sicherung.nur-datei'),
  [`${L}earlier`]: ({ count }) =>
    t('werkbank.sicherung.zum-wiederherstellen-brauchst-du', {
      b: t('werkbank.sicherung.sicherungen-sind-mit-einem', { anzahl: Number(count) }),
    }),
  [`${L}earlier-delete`]: () => t('werkbank.sicherung.sicherungen-mit-frueherem-schluessel-2'),
  [`${L}earlier-key`]: () => t('werkbank.sicherung.frueherer-schluessel'),
  [`${L}earlier-key-help`]: ({ fingerprint }) =>
    t('werkbank.sicherung.schluessel-braucht-das-notfallblatt', { fingerabdruck: fingerprint }),
  [`${L}checked`]: ({ time }) => t('werkbank.sicherung.geprueft', { zeit: time }),
  [`${L}unchanged`]: () => t('werkbank.sicherung.unveraendert'),
  [`${L}differs`]: () => t('werkbank.sicherung.weicht-ab'),
  [`${L}fine`]: () => t('werkbank.sicherung.in-ordnung'),
  [`${L}error`]: () => t('werkbank.sicherung.fehler'),
  [`${L}download`]: () => t('werkbank.sicherung.herunterladen'),
  [`${L}check`]: () => t('werkbank.sicherung.pruefen'),
  [`${L}checking`]: () => t('werkbank.sicherung.prueft'),
  [`${L}delete`]: () => t('werkbank.sicherung.loeschen'),
  [`${L}check-help`]: () => t('werkbank.sicherung.pruefen-rechnet-die-pruefsumme'),
  [`${L}reason`]: () => t('werkbank.sicherung.wozu'),
  [`${L}reason-change`]: () => t('werkbank.sicherung.wozu.aendern'),
  [`${L}reason-empty`]: () => t('werkbank.sicherung.wozu.leer'),
  [`${L}reason-save`]: () => t('werkbank.sicherung.wozu.speichern'),
  [`${L}reason-cancel`]: () => t('werkbank.sicherung.wozu.abbrechen'),
};

/** Zeitplan, Probe-Wiederherstellung, Speicher, Außer Haus. */
const BEREICHE: Readonly<Record<string, (w: Werte) => string>> = {
  ...Object.fromEntries(TAGE.map((tag, i) => [`workbench.backup.weekday.${i}`, () => tag])),
  [`${P}title`]: () => t('werkbank.sicherung.zeitplan-und-aufbewahrung'),
  [`${P}active`]: () => t('werkbank.sicherung.schalter'),
  [`${P}sheet-first`]: () => t('werkbank.sicherung.erst-wenn-verschluesselung-fertig'),
  [`${P}sheet-go`]: () => t('werkbank.sicherung.zur-verschluesselung'),
  [`${P}frequency`]: () => t('werkbank.sicherung.haeufigkeit'),
  [`${P}daily`]: () => t('werkbank.sicherung.taeglich'),
  [`${P}weekly`]: () => t('werkbank.sicherung.woechentlich'),
  [`${P}weekday`]: () => t('werkbank.sicherung.wochentag'),
  [`${P}time`]: () => t('werkbank.sicherung.uhrzeit'),
  [`${P}retention-lead`]: () => t('werkbank.sicherung.aufbewahrt-werden-die-neuesten'),
  [`${P}keep-newest`]: () => t('werkbank.sicherung.extern.nurneueste'),
  [`${P}keep-newest-help`]: () => t('werkbank.sicherung.extern.nurneueste.hilfe'),
  [`${P}keep-newest-locked`]: () => t('werkbank.sicherung.extern.nurneueste.gesperrt'),
  [`${P}keep-newest-go`]: () => t('werkbank.sicherung.extern.nurneueste.dorthin'),
  [`${P}keep-newest-not-effective`]: () =>
    `${t('werkbank.sicherung.extern.nurneueste.hinweis')} ${t('werkbank.sicherung.extern.nurneueste.wirkt-nicht')}`,
  [`${P}daily-count`]: () => t('werkbank.sicherung.taegliche'),
  [`${P}weekly-count`]: () => t('werkbank.sicherung.woechentliche'),
  [`${P}monthly-count`]: () => t('werkbank.sicherung.monatliche'),
  [`${P}minimum`]: () => t('werkbank.sicherung.mindest-speicherplatz-in-gb'),
  [`${P}minimum-help`]: () => t('werkbank.sicherung.darunter-beginnt-keine-sicherung'),
  [`${P}need`]: ({ count, size }) => t('werkbank.sicherung.bedarf', { anzahl: Number(count), bytes: size }),
  'workbench.backup.test.title': () => t('werkbank.sicherung.probe-wiederherstellung'),
  'workbench.backup.test.lead': () => t('werkbank.sicherung.spielt-die-neueste-sicherung'),
  'workbench.backup.test.light': () => t('werkbank.sicherung.ampel'),
  'workbench.backup.test.last': () => t('werkbank.sicherung.letzte-probe'),
  'workbench.backup.test.active': () => t('werkbank.sicherung.woechentlich-automatisch'),
  'workbench.backup.test.weekday': () => t('werkbank.sicherung.wochentag'),
  'workbench.backup.test.time': () => t('werkbank.sicherung.uhrzeit'),
  'workbench.backup.test.start': () => t('werkbank.sicherung.jetzt-probeweise-wiederherstellen'),
  'workbench.backup.test.running': () => t('werkbank.sicherung.probe-laeuft'),
  'workbench.backup.light.green': () => t('werkbank.sicherung.in-ordnung'),
  'workbench.backup.light.yellow': () => t('werkbank.sicherung.zu-alt-oder-noch'),
  'workbench.backup.light.red': () => t('werkbank.sicherung.fehlgeschlagen'),
  'workbench.backup.light.none': () => t('werkbank.sicherung.noch-keine-sicherung'),
  [`${O}title`]: () => t('werkbank.sicherung.speicherplatz'),
  [`${O}projection`]: () => t('werkbank.sicherung.hochrechnung'),
  [`${O}projection-value`]: ({ count, size }) =>
    t('werkbank.sicherung.bis-zu-sicherungen', { stueck: count, bytes: size, span: '' }).trim(),
  [`${O}projection-help`]: () => t('werkbank.sicherung.jede-ist-vollstaendig-die'),
  [`${O}used`]: () => t('werkbank.sicherung.belegt-durch-sicherungen'),
  [`${O}used-value`]: ({ count, size }) => t('werkbank.sicherung.in-sicherungen', { anzahl: Number(count), bytes: size }),
  [`${O}free`]: () => t('werkbank.sicherung.frei-im-sicherungsordner'),
  [`${O}free-of`]: ({ free, total }) => `${free}${t('werkbank.sicherung.von', { bytes: total })}`,
  [`${O}low`]: () => t('werkbank.sicherung.der-platz-wird-knapp'),
  [`${O}low-minimum`]: () => wenigerFrei(t('werkbank.sicherung.der-eingestellte-mindest')),
  [`${O}low-two`]: () => wenigerFrei(t('werkbank.sicherung.zwei-weitere-sicherungen-brauchen')),
  'workbench.backup.location.title': () => t('werkbank.sicherung.speicherort'),
  'workbench.backup.location.folder': () => t('werkbank.sicherung.ordner'),
  'workbench.backup.location.other-disk': () => t('werkbank.sicherung.andere-platte-als-die'),
  'workbench.backup.location.same-disk': () => t('werkbank.sicherung.nein-dieselbe-platte'),
  'workbench.backup.location.rule': () => t('werkbank.sicherung.faustregel-3-2-1'),
  'workbench.backup.offsite.title': () => t('werkbank.sicherung.extern.titel'),
  'workbench.backup.restore.title': () => t('werkbank.wiederherstellung.wiederherstellen'),
};

const WORTE = { ...STAND, ...LISTE, ...BEREICHE };

/** Die Schritte der Probe nennt schon der Server beim Namen. */
const SCHRITT = /^workbench\.backup\.step\.(?:status\.)?/;

/** `eigene`: Worte, die vom Stand abhängen, z. B. der Fehler beim Laden. */
export const sicherungsTexte = (eigene: Readonly<Record<string, string>> = {}): Texts => ({
  get language() {
    return gebietsschema();
  },
  has: (key) => Object.hasOwn(eigene, key) || Object.hasOwn(WORTE, key) || SCHRITT.test(key),
  t: (key, werte = {}) => eigene[key] ?? (Object.hasOwn(WORTE, key) ? WORTE[key](werte) : key.replace(SCHRITT, '')),
});
