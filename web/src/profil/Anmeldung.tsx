import { useEffect, useState } from 'react';
import { kontoApi } from '../api/konto';
import { useKonto } from '../konto';
import { Hilfe } from '../Hilfe';
import { t, tn } from '../sprache';
import { hatGesamt } from '../../../shared/src/verwaltungsrecht';
import { HINWEIS_MAX } from '../../../shared/src/schutzart';
import { Feld, Knopf } from '../bausteine';
import { Link } from '../ort';

/**
 * Mein Konto → Konto → Anmeldung (#1963): wie ihr euch anmeldet – seit #2200 nur zum Ansehen. Die Einstellung gilt für
 * die ganze Installation und steht deshalb in der Werkbank (Anmeldeschutz); wer sie ändern darf, bekommt den Weg dorthin.
 */
export function AnmeldungBlatt() {
  const { ich, schutzart } = useKonto();
  const wahl = schutzart === 'voll' || schutzart === 'passwort' ? schutzart : null;
  return (
    <section className="blatt stapel" id="anmeldung">
      <h2 className="h3">{tn('profil.anmeldung.titel', { hilfe: <Hilfe ort="profil.anmeldung" /> })}</h2>
      {schutzart === 'ohne' ? (
        <div className="hinweis warn">
          <p>
            <strong>{t('profil.anmeldung.ohne.titel')}</strong> {t('profil.anmeldung.abschalten.warnung')}
          </p>
        </div>
      ) : (
        wahl && (
          <p>
            <strong>{t(`einrichtung.konto.schutzart.${wahl}`)}</strong>
            <br />
            <span className="leise">{t(`einrichtung.konto.schutzart.${wahl}.text`)}</span>
          </p>
        )
      )}
      <p className="leise">
        {hatGesamt(ich)
          ? tn('profil.anmeldung.aendern-werkbank', {
              link: (
                <Link to="/werkbank/benutzerregeln#anmeldeart" className="verweis">
                  {t('profil.anmeldung.aendern-werkbank-link')}
                </Link>
              ),
            })
          : t('profil.anmeldung.nur-verwaltung')}
      </p>
    </section>
  );
}

/** Kennworthinweis (#1963) unter Sicherheit → Passwort: nur in der Schutzart „Nur ein Passwort“. */
export function KennworthinweisBlatt() {
  const { ich, schutzart, vertretung } = useKonto();
  const [hinweis, setHinweis] = useState<string | null>(null);
  const [pw, setPw] = useState('');
  const [meldung, setMeldung] = useState<string>();
  useEffect(() => {
    if (schutzart !== 'passwort') return;
    kontoApi
      .schutzart()
      .then((s) => setHinweis(s.hinweis))
      .catch(() => setHinweis(''));
  }, [schutzart]);
  if (schutzart !== 'passwort' || vertretung || hinweis === null) return null;
  return (
    <form className="blatt" onSubmit={(e) => e.preventDefault()}>
      <h2 className="h3">{t('profil.anmeldung.hinweis.titel')}</h2>
      <p className="leise">{t('einrichtung.konto.hinweis.hilfe')}</p>
      <input type="email" value={ich.email} autoComplete="username" readOnly hidden />
      <div className="raster">
        <Feld beschriftung={t('profil.anmeldung.hinweis.feld')}>
          <input value={hinweis} onChange={(e) => setHinweis(e.target.value)} maxLength={HINWEIS_MAX} autoComplete="off" />
        </Feld>
        <Feld beschriftung={t('profil.profil.aktuelles-passwort')}>
          <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" />
        </Feld>
      </div>
      {meldung && (
        <p className="gutertext" role="status">
          {meldung}
        </p>
      )}
      <div className="knoepfe">
        <Knopf
          art="haupt"
          gesperrt={!pw}
          onClick={async () => {
            const r = await kontoApi.kennworthinweis(hinweis, pw);
            setHinweis(r.hinweis);
            setPw('');
            setMeldung(r.hinweis ? t('profil.anmeldung.hinweis.gespeichert') : t('profil.anmeldung.hinweis.entfernt'));
          }}>
          {t('profil.anmeldung.hinweis.speichern')}
        </Knopf>
      </div>
    </form>
  );
}
