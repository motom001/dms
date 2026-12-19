import { useState } from 'react';
import { t } from '../../sprache';
import { Knopf } from '../knopf/Knopf';
import { Fenster, FensterSchritt, FensterSchritte } from './Fenster';
import s from '../muster.module.css';

/** Fenster auf der Musterseite (#2213): „Alle aktualisieren“ mit einem Schritt, der die Person braucht. */
export function FensterMuster() {
  const [offen, setOffen] = useState(false);
  const [erlaubt, setErlaubt] = useState(false);
  const zu = () => setOffen(false);
  return (
    <div className={s.raster}>
      <div className={`${s.karte} ${s.breit}`} data-zustand="fenster-schritte">
        <Knopf art="haupt" onClick={() => setOffen(true)}>
          {t('oberflaeche.muster.fenster.oeffnen')}
        </Knopf>
        {offen && (
          <Fenster
            titel={t('oberflaeche.muster.fenster.fenstertitel')}
            einleitung={t('oberflaeche.muster.fenster.einleitung')}
            schliessen={zu}
            verlauf={false}
            hinweis={t(erlaubt ? 'oberflaeche.muster.fenster.hinweis-ja' : 'oberflaeche.muster.fenster.hinweis-nein')}
            knoepfe={
              <>
                <Knopf onClick={zu}>{t('oberflaeche.muster.fenster.abbrechen')}</Knopf>
                <Knopf art="haupt" onClick={zu}>
                  {t(erlaubt ? 'oberflaeche.muster.fenster.alle' : 'oberflaeche.muster.fenster.einige')}
                </Knopf>
              </>
            }>
            <FensterSchritte>
              <FensterSchritt zustand="fertig" titel={t('oberflaeche.muster.fenster.ruhig')}>
                {t('oberflaeche.muster.fenster.ruhig-mehr')}
              </FensterSchritt>
              <FensterSchritt zustand="frage" nr={1} titel={t('oberflaeche.muster.fenster.frage')}>
                <p>{t('oberflaeche.muster.fenster.frage-mehr')}</p>
                <label>
                  <input type="checkbox" checked={erlaubt} onChange={(e) => setErlaubt(e.target.checked)} />{' '}
                  {t('oberflaeche.muster.fenster.erlauben')}
                </label>
              </FensterSchritt>
            </FensterSchritte>
          </Fenster>
        )}
      </div>
    </div>
  );
}
