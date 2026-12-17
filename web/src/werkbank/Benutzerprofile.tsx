import { useCallback, useEffect, useState } from 'react';
import { Schalter } from '../bausteine';
import { kontoApi } from '../api/konto';
import { useKonto } from '../konto';
import { rueckfrage } from '../rueckfrage';
import { t } from '../sprache';
import type { ProfilbildRegeln } from '../../../shared/src/profilbild';
import { Kopf } from './Kopf';

/**
 * Werkbank → Benutzer und Sicherheit → Benutzerprofile (#431): was Benutzer an ihrem Konto zeigen und selbst ändern
 * dürfen – Profilbilder an oder aus, und ob jeder sein Bild selbst setzt. Beim Ausschalten fragt die Werkbank, ob die
 * gespeicherten Bilder gelöscht werden; sonst bleiben sie unsichtbar liegen und kommen beim Einschalten wieder.
 */
export function BenutzerprofilePanel() {
  const { aktualisieren } = useKonto();
  const [r, setR] = useState<ProfilbildRegeln>();
  const [fehler, setFehler] = useState<string>();
  const [meldung, setMeldung] = useState<{ art: 'gut' | 'schlecht'; text: string }>();
  const laden = useCallback(async () => {
    try {
      setR(await kontoApi.profilbildRegeln());
      setFehler(undefined);
    } catch (e) {
      setFehler((e as Error).message);
    }
  }, []);
  useEffect(() => void laden(), [laden]);

  async function setze(neu: Partial<ProfilbildRegeln>) {
    setMeldung(undefined);
    let loeschen = false;
    if (neu.an === false)
      loeschen = await rueckfrage({
        titel: t('werkbank.benutzerprofile.aus.frage'),
        text: t('werkbank.benutzerprofile.aus.text'),
        ja: t('werkbank.benutzerprofile.aus.loeschen'),
        nein: t('werkbank.benutzerprofile.aus.behalten'),
        gefahr: true,
      });
    try {
      const x = await kontoApi.profilbildRegelnSetzen({ ...neu, ...(loeschen ? { loeschen } : {}) });
      setR({ an: x.an, selbst: x.selbst });
      await aktualisieren();
      setMeldung({
        art: 'gut',
        text: x.geloescht ? t('werkbank.benutzerprofile.geloescht', { anzahl: x.geloescht }) : t('werkbank.benutzerprofile.gespeichert'),
      });
    } catch (e) {
      setMeldung({ art: 'schlecht', text: (e as Error).message });
    }
  }

  return (
    <div className="einspaltig">
      <Kopf titel={t('werkbank.bereich.benutzerprofile.name')} hilfe="werkbank.benutzerprofile">
        <p className="leise">{t('werkbank.benutzerprofile.einleitung')}</p>
      </Kopf>
      {!r ? (
        fehler ? (
          <div className="hinweis schlecht">
            <p>{fehler}</p>
          </div>
        ) : (
          <p className="leise">{t('werkbank.werkbank.lade')}</p>
        )
      ) : (
        <section className="blatt" id="profilbilder">
          <h2 className="h3">{t('werkbank.benutzerprofile.bilder')}</h2>
          <Schalter
            an={r.an}
            beschriftung={t('werkbank.benutzerprofile.an')}
            hinweis={t('werkbank.benutzerprofile.an.hinweis')}
            setze={(an) => void setze({ an })}
          />
          <Schalter
            an={r.selbst}
            gesperrt={!r.an}
            beschriftung={t('werkbank.benutzerprofile.selbst')}
            hinweis={t('werkbank.benutzerprofile.selbst.hinweis')}
            setze={(selbst) => void setze({ selbst })}
          />
          {meldung && (
            <p className={meldung.art === 'gut' ? 'gutertext' : 'fehlertext'} role="status">
              {meldung.text}
            </p>
          )}
        </section>
      )}
    </div>
  );
}
