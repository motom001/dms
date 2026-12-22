import { useCallback, useEffect, useState } from 'react';
import { kontoApi, type SchutzartStand } from '../api/konto';
import { useKonto } from '../konto';
import { Hilfe } from '../Hilfe';
import { t } from '../sprache';
import { hatGesamt } from '../../../shared/src/verwaltungsrecht';
import { HINWEIS_MAX, SCHUTZART_WAHL } from '../../../shared/src/schutzart';
import { abschaltenZeigen, anmeldeartHinweis } from './anmeldeart-wahl';
import { Bereich, FeldGruppe, Feld, HakenFeld, Knopf, fehlerText, type Klappe } from '../bausteine';
import { usePasswortPruefung } from '../passwort-felder';

/**
 * Werkbank → Einstellungen → Benutzer → Anmeldeart (#1963, #1964, #2200; seit #2305 hier statt beim Anmeldeschutz): wie Ablago beim
 * Anmelden fragt. Gilt für die ganze Installation – ändern darf es nur, wer „Gesamte Verwaltung“ hat. Wer hier ist, ist
 * schon im Verwaltungsmodus; nur das Lockern aus „E-Mail-Adresse und Passwort“ fragt einmal nach dem Passwort (frische
 * Anmeldung), und das sagt der Hinweis. Darunter: Passwort abschalten, solange es genau ein Konto gibt – mit Warnung.
 */
export function Anmeldeart({ klappe }: { klappe: Klappe }) {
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
  const abschalten = stand ? abschaltenZeigen(darf, stand.konten) : null;
  const nach = async (s: SchutzartStand, text: string) => {
    setStand(s);
    setMeldung({ art: 'gut', text });
    await aktualisieren();
  };

  return (
    <Bereich
      id="anmeldeart"
      anker="werkbank.anmeldeart"
      titel={t('werkbank.benutzerregeln.anmeldeart')}
      hilfe={<Hilfe ort="werkbank.anmeldeart" />}
      kurz={stand && stand.schutzart !== 'ohne' ? t(`einrichtung.konto.schutzart.${stand.schutzart}`) : undefined}
      klappe={klappe}>
      {!stand ? (
        <p className="leise">{t('profil.anmeldung.lade')}</p>
      ) : stand.schutzart === 'ohne' ? (
        <OhnePasswort darf={darf} nach={nach} />
      ) : (
        <>
          <FeldGruppe beschriftung={t('profil.anmeldung.frage')} hinweis={t(anmeldeartHinweis(darf, stand.schutzart))}>
            <div className="wahlkarten">
              {SCHUTZART_WAHL.map((a) => (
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
          {/* #2200: keine Überschrift ohne Aktion – mit mehreren Konten nur ein leiser Satz, warum es nicht geht. */}
          {abschalten &&
            (abschalten === 'knopf' ? (
              <div className="stapel">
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
              </div>
            ) : (
              <p className="leise klein">{t('profil.anmeldung.abschalten.mehrere', { anzahl: stand.konten })}</p>
            ))}
        </>
      )}
      {meldung && (
        <p className={meldung.art === 'gut' ? 'gutertext' : 'fehlertext'} role="status">
          {meldung.text}
        </p>
      )}
    </Bereich>
  );
}

/** Passwort abgeschaltet (#1964): Warnung und „Passwort wieder einschalten“, auf Wunsch mit neuem Passwort. */
function OhnePasswort({ darf, nach }: { darf: boolean; nach: (s: SchutzartStand, text: string) => Promise<void> }) {
  const [neu, setNeu] = useState(false);
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [hinweis, setHinweis] = useState('');
  // #2246: beim Tippen prüfen, nur das betroffene Feld markieren.
  const p = usePasswortPruefung({ passwort: pw, wiederholung: pw2, hinweis });
  const einschalten = async () => {
    if (neu && !p.pruefen()) return;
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
              <Feld beschriftung={t('profil.profil.neues-passwort')} fehler={p.fehler('passwort')} kopfZusatz={p.haken('passwort')}>
                <input
                  type="password"
                  value={pw}
                  onChange={(e) => setPw(e.target.value)}
                  autoComplete="new-password"
                  {...p.eingabe('passwort')}
                />
              </Feld>
              <Feld
                beschriftung={t('profil.profil.neues-passwort-wiederholen')}
                fehler={p.fehler('wiederholung')}
                kopfZusatz={p.haken('wiederholung')}>
                <input
                  type="password"
                  value={pw2}
                  onChange={(e) => setPw2(e.target.value)}
                  autoComplete="new-password"
                  {...p.eingabe('wiederholung')}
                />
              </Feld>
              <Feld
                beschriftung={t('einrichtung.konto.hinweis')}
                hinweis={t('einrichtung.konto.hinweis.hilfe')}
                fehler={p.fehler('hinweis')}>
                <input
                  value={hinweis}
                  onChange={(e) => setHinweis(e.target.value)}
                  maxLength={HINWEIS_MAX}
                  autoComplete="off"
                  {...p.eingabe('hinweis')}
                />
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
