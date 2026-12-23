import { useEffect, useState } from 'react';
import { paketeApi } from '../../api/pakete';
import { sucheApi } from '../../api/suche';
import { HakenFeld, Knopf } from '../../bausteine';
import { t } from '../../sprache';

/**
 * Fehlendes Paket anbieten (#1920): Passt ein Brief sicher zu einem Mappentyp aus einem Paket, das nicht installiert ist,
 * sagt „Wohin gehört das?“ es. Hier lässt es sich abschalten; gespeichert wird sofort. Bei „Was Ablago darf: nichts von
 * sich aus“ ist es ohnehin aus. Darunter Ergänzungen, die jemand „nicht mehr anbieten“ ließ (#2403), mit dem Weg zurück.
 */
export function PaketVorschlag() {
  const [an, setAn] = useState<boolean | null>(null);
  const [meldung, setMeldung] = useState('');
  const [weg, setWeg] = useState<Array<{ id: string; name: string }>>([]);
  useEffect(() => {
    sucheApi.erkennungStand().then(
      (s) => setAn(s.paketvorschlag !== false),
      (x: Error) => setMeldung(x.message),
    );
    paketeApi.nichtMehrAnbieten().then(setWeg, () => undefined);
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
      {weg.length > 0 && (
        <>
          <p className="leise">{t('werkbank.texterkennung.paketvorschlag.weg')}</p>
          <ul>
            {weg.map((x) => (
              <li key={x.id}>
                {x.name}{' '}
                <Knopf
                  groesse="klein"
                  aria-label={t('werkbank.texterkennung.paketvorschlag.wieder-name', { paket: x.name })}
                  onClick={() => void paketeApi.setzeNichtMehrAnbieten(x.id, false).then(setWeg, (f: Error) => setMeldung(f.message))}>
                  {t('werkbank.texterkennung.paketvorschlag.wieder')}
                </Knopf>
              </li>
            ))}
          </ul>
        </>
      )}
      {meldung && (
        <p className="fehlertext" role="alert">
          {meldung}
        </p>
      )}
    </section>
  );
}
