import { useEffect, useState } from 'react';
import { sucheApi } from '../../api/suche';
import { HakenFeld } from '../../bausteine';
import { t } from '../../sprache';

/**
 * Fehlendes Paket anbieten (#1920): Passt ein Brief sicher zu einem Mappentyp aus einem Paket, das nicht installiert ist,
 * sagt „Wohin gehört das?“ es. Hier lässt es sich abschalten; gespeichert wird sofort. Bei „Was Ablago darf: nichts von
 * sich aus“ ist es ohnehin aus.
 */
export function PaketVorschlag() {
  const [an, setAn] = useState<boolean | null>(null);
  const [meldung, setMeldung] = useState('');
  useEffect(() => {
    sucheApi.erkennungStand().then(
      (s) => setAn(s.paketvorschlag !== false),
      (x: Error) => setMeldung(x.message),
    );
  }, []);
  const setze = (wert: boolean) => {
    setMeldung('');
    setAn(wert);
    sucheApi.erkennungPaketvorschlag(wert).then(
      (s) => setAn(s.paketvorschlag !== false),
      (x: Error) => {
        setAn(!wert);
        setMeldung(x.message);
      },
    );
  };
  return (
    <section className="blatt" id="paketvorschlag">
      <h2 className="h3">{t('werkbank.texterkennung.paketvorschlag.titel')}</h2>
      <HakenFeld beschriftung={t('werkbank.texterkennung.paketvorschlag')} hinweis={t('werkbank.texterkennung.paketvorschlag.hilfe')}>
        <input type="checkbox" checked={an ?? true} disabled={an === null} onChange={(e) => setze(e.target.checked)} />
      </HakenFeld>
      {meldung && (
        <p className="fehlertext" role="alert">
          {meldung}
        </p>
      )}
    </section>
  );
}
