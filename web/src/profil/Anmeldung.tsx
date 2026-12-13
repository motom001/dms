import { useCallback, useEffect, useState } from 'react';
import { kontoApi, type SchutzartStand } from '../api/konto';
import { useKonto } from '../konto';
import { Hilfe } from '../Hilfe';
import { t, tn } from '../sprache';
import { hatGesamt } from '../../../shared/src/verwaltungsrecht';
import { HINWEIS_MAX } from '../../../shared/src/schutzart';
import { FeldGruppe, Feld, HakenFeld, Knopf, fehlerText } from '../bausteine';

const WAHL = ['passwort', 'voll'] as const;

/**
 * Mein Konto → Konto → Anmeldung (#1963, #1964): wie Ablago beim Anmelden fragt. Die Schutzart gilt für die ganze
 * Installation – ändern darf sie nur, wer „Gesamte Verwaltung“ hat (der Server verlangt den Verwaltungsmodus und fragt
 * ihn bei Bedarf ab). Darunter: Passwort abschalten, solange es genau ein Konto gibt – mit Warnung.
 */
export function AnmeldungBlatt() {
  const { ich, vertretung, aktualisieren } = useKonto();
  const [stand, setStand] = useState<SchutzartStand | null>(null);
  const [meldung, setMeldung] = useState<{ art: 'gut' | 'schlecht'; text: string }>();
  const laden = useCallback(async () => {
    try {
      setStand(await kontoApi.schutzart());
    } catch (e) {
      setMeldung({ art: 'schlecht', text: fehlerText(e) });
    }
  }, []);
  useEffect(() => {
    void laden();
  }, [laden]);
  const darf = hatGesamt(ich) && !vertretung;
  const nach = async (s: SchutzartStand, text: string) => {
    setStand(s);
    setMeldung({ art: 'gut', text });
    await aktualisieren();
  };

  return (
    <section className="blatt stapel" id="anmeldung">
      <h2 className="h3">{tn('profil.anmeldung.titel', { hilfe: <Hilfe ort="profil.anmeldung" /> })}</h2>
      {!stand ? (
        <p className="leise">{t('profil.anmeldung.lade')}</p>
      ) : stand.schutzart === 'ohne' ? (
        <OhnePasswort darf={darf} nach={nach} />
      ) : (
        <>
          <FeldGruppe
            beschriftung={t('profil.anmeldung.frage')}
            hinweis={darf ? t('profil.anmeldung.fuer-alle') : t('profil.anmeldung.nur-verwaltung')}>
            <div className="wahlkarten">
              {WAHL.map((a) => (
                <label key={a} className={`wahlkarte${stand.schutzart === a ? ' gewaehlt' : ''}`}>
                  <input
                    type="radio"
                    name="schutzart"
                    value={a}
                    checked={stand.schutzart === a}
                    disabled={!darf}
                    onChange={() =>
                      void kontoApi
                        .schutzartSetzen(a)
                        .then((s) => nach(s, t('profil.anmeldung.gespeichert')))
                        .catch((e: unknown) => setMeldung({ art: 'schlecht', text: fehlerText(e) }))
                    }
                  />
                  <span className="wahlkarte-text">
                    <strong>{t(`einrichtung.konto.schutzart.${a}`)}</strong>
                    <span className="leise klein">{t(`einrichtung.konto.schutzart.${a}.text`)}</span>
                  </span>
                </label>
              ))}
            </div>
          </FeldGruppe>
          {stand.ohneEmail.length > 0 && stand.schutzart === 'passwort' && (
            <p className="leise klein">{t('profil.anmeldung.ohne-email', { namen: stand.ohneEmail.join(', ') })}</p>
          )}
          {darf && (
            <div className="stapel">
              <h3 className="h3">{t('profil.anmeldung.abschalten.titel')}</h3>
              {stand.konten === 1 ? (
                <>
                  <p className="leise">{t('profil.anmeldung.abschalten.text')}</p>
                  <div className="knoepfe">
                    <Knopf
                      art="gefahr"
                      symbol="warnung"
                      rueckfrage={{
                        titel: t('profil.anmeldung.abschalten.frage'),
                        text: t('profil.anmeldung.abschalten.warnung'),
                        ja: t('profil.anmeldung.abschalten.knopf'),
                      }}
                      onClick={async () => nach(await kontoApi.passwortAbschalten(), t('profil.anmeldung.abschalten.erledigt'))}>
                      {t('profil.anmeldung.abschalten.knopf')}
                    </Knopf>
                  </div>
                </>
              ) : (
                <p className="leise">{t('profil.anmeldung.abschalten.mehrere', { anzahl: stand.konten })}</p>
              )}
            </div>
          )}
        </>
      )}
      {meldung && (
        <p className={meldung.art === 'gut' ? 'gutertext' : 'fehlertext'} role="status">
          {meldung.text}
        </p>
      )}
    </section>
  );
}

/** Passwort abgeschaltet (#1964): Warnung und „Passwort wieder einschalten“, auf Wunsch mit neuem Passwort. */
function OhnePasswort({ darf, nach }: { darf: boolean; nach: (s: SchutzartStand, text: string) => Promise<void> }) {
  const [neu, setNeu] = useState(false);
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [hinweis, setHinweis] = useState('');
  const einschalten = async () => {
    if (neu && pw !== pw2) throw new Error(t('einrichtung.konto.passwort.ungleich'));
    await nach(await kontoApi.passwortEinschalten(neu ? { passwort: pw, hinweis } : {}), t('profil.anmeldung.einschalten.erledigt'));
  };
  return (
    <>
      <div className="hinweis warn">
        <p>
          <strong>{t('profil.anmeldung.ohne.titel')}</strong> {t('profil.anmeldung.abschalten.warnung')}
        </p>
      </div>
      {darf && (
        <>
          <HakenFeld beschriftung={t('profil.anmeldung.einschalten.neu')}>
            <input type="checkbox" checked={neu} onChange={(e) => setNeu(e.target.checked)} />
          </HakenFeld>
          {neu && (
            <div className="raster">
              <Feld beschriftung={t('profil.profil.neues-passwort')}>
                <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />
              </Feld>
              <Feld beschriftung={t('profil.profil.neues-passwort-wiederholen')}>
                <input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" />
              </Feld>
              <Feld beschriftung={t('einrichtung.konto.hinweis')} hinweis={t('einrichtung.konto.hinweis.hilfe')}>
                <input value={hinweis} onChange={(e) => setHinweis(e.target.value)} maxLength={HINWEIS_MAX} autoComplete="off" />
              </Feld>
            </div>
          )}
          <div className="knoepfe">
            <Knopf art="haupt" onClick={einschalten} gesperrt={neu && !pw}>
              {t('profil.anmeldung.einschalten.knopf')}
            </Knopf>
          </div>
        </>
      )}
    </>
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
