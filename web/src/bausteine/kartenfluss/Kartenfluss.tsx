import { CardCatalog, CardFlow, DIALOG_TEXTS_DE, type CardFlowProps } from '@basis-app/ui';
import type { ReactNode } from 'react';
import { gebietsschema } from '../../../../shared/src/sprache';
import { t } from '../../sprache';
import { auswahlTexte, type AuswahlEintrag, type AuswahlGruppe } from '../auswahl/Auswahl';

/**
 * Bausteine Kartenfluss und Kartenkatalog (#2310): ein Ablauf als Karten, die sich wie Sätze lesen (Wenn, Und, Dann,
 * Sonst), aus `@basis-app/ui` (`CardFlow`, `CardCatalog`) mit Ablagos Texten – für Automatisierungen und ihre Vorlagen.
 * Werte im Satz öffnen eine kleine Auswahl direkt daneben; Karten zieht man am Symbol oder verschiebt sie über „…“.
 * „Karte hinzufügen“ öffnet den Katalog im großen Fenster mit Suche und Gruppen.
 *
 * Kein eigener Code: Verhalten und Aussehen kommen aus basis-app; die Farben folgen Ablagos Tokens (stile/basis-app.css).
 */
type KartenflussProps = Omit<CardFlowProps, 'texts' | 'label' | 'lanes'> & {
  /** Name des Ablaufs für Bildschirmleser. */
  beschriftung: string;
  bereiche: CardFlowProps['lanes'];
};

export function Kartenfluss({ beschriftung, bereiche, ...rest }: KartenflussProps) {
  return (
    <CardFlow
      {...rest}
      headingLevel={2}
      label={beschriftung}
      lanes={bereiche}
      texts={{
        more: t('oberflaeche.kartenfluss.mehr'),
        up: t('oberflaeche.kartenfluss.hoch'),
        down: t('oberflaeche.kartenfluss.runter'),
        moveTo: t('oberflaeche.kartenfluss.verschieben'),
        duplicate: t('oberflaeche.kartenfluss.duplizieren'),
        testFrom: t('oberflaeche.kartenfluss.ab-hier'),
        remove: t('oberflaeche.kartenfluss.loeschen'),
        close: t('oberflaeche.kartenfluss.schliessen'),
        passesOn: t('oberflaeche.kartenfluss.gibt-weiter'),
        moreValues: t('oberflaeche.kartenfluss.weitere'),
        fewerValues: t('oberflaeche.kartenfluss.weniger'),
        moved: t('oberflaeche.kartenfluss.verschoben'),
        duplicated: t('oberflaeche.kartenfluss.dupliziert'),
        removed: t('oberflaeche.kartenfluss.geloescht'),
      }}
    />
  );
}

export function Kartenkatalog({
  titel,
  einleitung,
  suchen,
  gruppen,
  vorschlaege,
  waehle,
  schliessen,
}: {
  titel: string;
  einleitung?: ReactNode;
  /** Platzhalter im Suchfeld. */
  suchen: string;
  gruppen: readonly AuswahlGruppe[];
  vorschlaege?: readonly AuswahlEintrag[];
  waehle: (eintrag: AuswahlEintrag) => void;
  schliessen: () => void;
}) {
  return (
    <CardCatalog
      title={titel}
      intro={einleitung}
      groups={gruppen}
      suggestions={vorschlaege}
      onPick={waehle}
      onClose={schliessen}
      locale={gebietsschema()}
      dialogTexts={{ ...DIALOG_TEXTS_DE, close: t('oberflaeche.fenster.schliessen') }}
      pickerTexts={auswahlTexte(titel, suchen)}
    />
  );
}
