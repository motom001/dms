import { Picker, type PickerGroup, type PickerItem, type PickerProps } from '@basis-app/ui';
import { gebietsschema } from '../../../../shared/src/sprache';
import { t } from '../../sprache';

/**
 * Baustein Auswahl (#2192, #2193, #2206): das gemeinsame Auswahlfeld aus `@basis-app/ui` (basis-app #414) mit Ablagos
 * Texten – überall gleich, wo man einen Eintrag aus einer langen Liste wählt (eine Person, eine Organisation, eine
 * Ansicht). Oben die Suche (Groß-/Kleinschreibung und Akzente egal), Gruppen mit Überschrift wie in der Navigation,
 * eingerückte Einträge mit ihren Symbolen, „Vorschläge“ oben, solange nichts getippt ist, und „+ … anlegen“, wenn nichts
 * passt. Pfeiltasten, Enter und Esc; am Handy Zeilen für den Finger.
 *
 * Kein eigener Code: Verhalten und Aussehen kommen aus basis-app; die Farben folgen Ablagos Tokens (stile/basis-app.css).
 */
export type AuswahlEintrag = PickerItem;
export type AuswahlGruppe = PickerGroup;

type AuswahlProps = Omit<PickerProps, 'texts' | 'locale' | 'groups' | 'onPick' | 'suggestions'> & {
  /** Name des Felds für Bildschirmleser, etwa „Ansicht wählen“. */
  beschriftung: string;
  /** Platzhalter im Suchfeld; Vorgabe „Suchen …“. */
  platzhalter?: string;
  /** Satz, wenn nichts passt; Vorgabe „Nichts gefunden“ (#2192: „Vertragspartner „xyz“ nicht gefunden“). */
  nichts?: string;
  gruppen: readonly AuswahlGruppe[];
  vorschlaege?: readonly AuswahlEintrag[];
  waehle: (eintrag: AuswahlEintrag) => void;
};

/** Ablagos Texte für das Auswahlfeld, auch für den Kartenkatalog (#2310). */
export const auswahlTexte = (beschriftung: string, platzhalter?: string, nichts?: string) => ({
  label: beschriftung,
  search: platzhalter ?? t('oberflaeche.auswahl.suchen'),
  suggestions: t('oberflaeche.auswahl.vorschlaege'),
  nothing: nichts ?? t('oberflaeche.auswahl.nichts'),
  create: t('oberflaeche.auswahl.anlegen'),
  createNew: t('oberflaeche.auswahl.neu'),
  count: t('oberflaeche.auswahl.anzahl'),
  one: t('oberflaeche.auswahl.eins'),
  loading: t('oberflaeche.auswahl.laedt'),
});

export function Auswahl({ beschriftung, platzhalter, nichts, gruppen, vorschlaege, waehle, ...rest }: AuswahlProps) {
  return (
    <Picker
      {...rest}
      groups={gruppen}
      suggestions={vorschlaege}
      onPick={waehle}
      locale={gebietsschema()}
      texts={auswahlTexte(beschriftung, platzhalter, nichts)}
    />
  );
}
