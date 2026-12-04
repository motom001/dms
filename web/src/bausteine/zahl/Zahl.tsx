import { gebietsschema } from '../../../../shared/src/sprache';
import { t } from '../../sprache';
import s from './Zahl.module.css';

/**
 * Baustein Zahl (#1287, Leitsatz 9 „Zahlen in der Navigation“): die Zahl hinter einem Eintrag der Navigation – in der
 * Ablage (Zu erledigen, Neue Post, Ansichten) und in der Werkbank (Bereiche). Drei Arten statt drei Klassen:
 *
 * - `menge` (Vorgabe): reine Menge – leise grau (Favoriten, Papierkorb, Ansichten, Zahlen in der Werkbank).
 * - `wartet`: was auf dich wartet (Zu erledigen, Neue Post) – fett in Textfarbe, ohne farbige Fläche. Bei 0 sieht sie
 *   aus wie eine Menge: leer ist kein Auftrag. Für Screenreader steht dazu ein Text („2 warten auf dich“), nicht nur die
 *   Schriftstärke.
 * - `warnung`: echte Warnung (Übersicht, Automatisierungen in der Werkbank) – gelbe Pille. Gelb heißt bei uns Warnung.
 *
 * Die 0 steht immer da (leise grau); nur während des Ladens oder Neuzählens steht der Platzhalter `ZahlWarte`. `beschriftung` ersetzt den
 * Text für Screenreader (z. B. „1 – Hinweis in Automatisierungen“), `title` den Tooltip.
 */
export type ZahlArt = 'menge' | 'wartet' | 'warnung';

export interface ZahlProps {
  wert: number | string;
  art?: ZahlArt;
  beschriftung?: string;
  title?: string;
}

const anzeige = (wert: number | string) => (typeof wert === 'number' ? wert.toLocaleString(gebietsschema()) : wert);

export function Zahl({ wert, art = 'menge', beschriftung, title }: ZahlProps) {
  // Nichts wartet: dann ist es nur eine Menge.
  const wirklich: ZahlArt = art === 'wartet' && wert === 0 ? 'menge' : art;
  const text =
    beschriftung ?? (wirklich === 'wartet' && typeof wert === 'number' ? t('oberflaeche.zahl.wartet', { anzahl: wert }) : undefined);
  return (
    <span className={`${s.zahl} ${s[wirklich]}`} data-zahl={wirklich} title={title}>
      {text ? (
        <>
          <span aria-hidden="true">{anzeige(wert)}</span>
          <span className={s.sr}>{text}</span>
        </>
      ) : (
        anzeige(wert)
      )}
    </span>
  );
}

/**
 * Platzhalter statt der Zahl (#512, #1878): solange die Zahlen beim Öffnen noch nachkommen und nach einer eigenen Änderung,
 * bis der Server neu gezählt hat – nie die alte Zahl („Nachhinken ja, falsch nie“). Ruhig: „…“ leise grau wie eine Menge.
 * Die erste Sekunde stehen die Punkte still (meist ist die Zahl dann schon da); danach wächst langsam ein Punkt nach dem
 * anderen und wird wieder klein, damit es nicht wie ein Fehler wirkt. Bei „Bewegung reduzieren“ bleiben sie still. Keine
 * laufende Ansage; Screenreader lesen „wird gezählt“ mit dem Eintrag.
 */
export function ZahlWarte() {
  return (
    <span className={`${s.zahl} ${s.menge} ${s.warte}`} data-zahl="warte" title={t('oberflaeche.zahl.wird-gezaehlt-titel')}>
      <WartePunkte />
    </span>
  );
}

/** Die Punkte samt Text für Screenreader – auch in der Kachel (#1878: gleiche Sache, gleicher Platzhalter). */
export function WartePunkte() {
  return (
    <>
      <span aria-hidden="true">
        <span className={s.punkt}>.</span>
        <span className={s.punkt}>.</span>
        <span className={s.punkt}>.</span>
      </span>
      <span className={s.sr}>{t('oberflaeche.zahl.wird-gezaehlt')}</span>
    </>
  );
}
