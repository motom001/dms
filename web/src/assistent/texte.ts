import { SETUP_TEXTS_DE, SETUP_TEXTS_EN, type SetupTexts } from '@basis-app/ui';
import { sprache } from '../../../shared/src/sprache';
import { t } from '../sprache';

/**
 * Texte der gemeinsamen Teile des Assistenten (`@basis-app/ui`, #2563). Aus basis-app kommen die allgemeinen Wörter
 * („Weiter“, „Zurück“, „Ändern“, Zustände im Lauf), aus Ablagos Sprachdateien alles, was Ablago genauer sagt.
 */
export const TEXTE: SetupTexts = {
  ...(sprache() === 'de' ? SETUP_TEXTS_DE : SETUP_TEXTS_EN),
  help: t('einrichtung.hilfe'),
  helpNewTab: t('einrichtung.hilfe.label', { hilfe: t('einrichtung.hilfe') }),
  why: (name) => t('oberflaeche.schrittleiste.gesperrt', { name }),
  loadFile: t('einrichtung.datei.laden'),
  fileErrors: t('einrichtung.datei.fehler.titel'),
  language: t('einrichtung.sprache.titel'),
  codeAskLead: t('einrichtung.code.nachfrage.text'),
  codeAfter: t('einrichtung.assistent.nach-der-einrichtung-ist'),
  startNewLead: t('einrichtung.wahl.neu'),
  startBackupLead: t('einrichtung.assistent.neues-nas-alte-sicherung'),
};
