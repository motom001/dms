import { Knopf, Knopfleiste } from '../../bausteine';
import { t } from '../../sprache';
import { AblaufMeldung } from './auswahl';

/** Ohne eigene Auswahl (#2645): bis der Plan da ist – oder warum er nicht kommt, mit „Nochmal versuchen“. */
export function PlanWarten({
  laeuft,
  meldung,
  nochmal,
  abbrechen,
}: {
  laeuft: boolean;
  meldung?: { text: string; gruende?: string[] };
  nochmal(): void;
  abbrechen(): void;
}) {
  return (
    <div className="stapel">
      {meldung ? (
        <AblaufMeldung m={meldung} />
      ) : (
        <p className="leise laedt" role="status">
          {t('pakete.ablauf.pruefe')}
        </p>
      )}
      <Knopfleiste>
        <Knopf onClick={abbrechen}>{t('werkbank.pakete.abbrechen')}</Knopf>
        {meldung && (
          <Knopf art="haupt" laeuft={laeuft} onClick={nochmal}>
            {t('pakete.ablauf.ausgelassen.nochmal')}
          </Knopf>
        )}
      </Knopfleiste>
    </div>
  );
}
