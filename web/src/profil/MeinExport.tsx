import { useCallback, useEffect, useState } from 'react';
import { kontoApi } from '../api/konto';
import { useKonto } from '../konto';
import { Hilfe } from '../Hilfe';
import { t, tn } from '../sprache';
import { gebietsschema } from '../../../shared/src/sprache';
import { HakenFeld, Knopf, KnopfLink } from '../bausteine';
import { heikelHerunterladen } from '../verwaltungsmodus';
import { darfBereich } from '../../../shared/src/verwaltungsrecht';
import { Link } from '../ort';

/**
 * Profil → Meine Daten exportieren (#255): eigene Daten im Format des Vollexports. Ist der Export aus (#2201), sagt die
 * Seite warum und zeigt den Weg: wer ihn einschalten darf, bekommt den Link in die Werkbank, alle anderen „Auskunft
 * anfragen“ (Art. 15 DSGVO) – eine Antwortfrist für die Verwaltung.
 */
export function MeinExport() {
  const { vertretung } = useKonto();
  const [s, setS] = useState<Awaited<ReturnType<typeof kontoApi.meinExport>> | null>(null);
  const [pw, setPw] = useState(false);
  const [pwOk, setPwOk] = useState(false);
  const [fehler, setFehler] = useState<string>();
  const laden = useCallback(async () => {
    try {
      setS(await kontoApi.meinExport());
    } catch (e) {
      setFehler((e as Error).message);
    }
  }, []);
  useEffect(() => {
    void laden();
  }, [laden]);
  useEffect(() => {
    if (!s?.laeuft) return;
    const timer = setInterval(() => void laden(), 2000);
    return () => clearInterval(timer);
  }, [s?.laeuft, laden]);
  if (!s) return null;
  return (
    <div className="blatt" id="export">
      <h2 className="h3">{tn('profil.meinexport.meine-daten-exportieren', { hilfe: <Hilfe ort="profil.export" /> })}</h2>
      {!s.erlaubt ? (
        <ExportAus auskunft={s.auskunft} geaendert={laden} />
      ) : (
        <>
          <p className="leise">{t('profil.meinexport.alle-mappen-die-du')}</p>
          <HakenFeld
            beschriftung={t('profil.meinexport.passwortfelder-die-ich-sehen')}
            hinweis={t('profil.meinexport.als-passwoerter-csv-fuer')}>
            <input
              type="checkbox"
              checked={pw}
              onChange={(e) => {
                setPw(e.target.checked);
                if (!e.target.checked) setPwOk(false);
              }}
            />
          </HakenFeld>
          {pw && (
            <HakenFeld className="einzug" beschriftung={t('profil.meinexport.mir-ist-klar-die')}>
              <input type="checkbox" checked={pwOk} onChange={(e) => setPwOk(e.target.checked)} />
            </HakenFeld>
          )}
          {s.laeuft && <p className="leise">{t('profil.meinexport.export-laeuft')}</p>}
          {s.fehler && <p className="fehlertext">{s.fehler}</p>}
          {fehler && <p className="fehlertext">{fehler}</p>}
          {s.fertig && !s.laeuft && (
            <p>
              {tn('profil.meinexport.fertig-am', {
                wert: s.fertig.erstellt
                  ? new Date(s.fertig.erstellt).toLocaleString(gebietsschema(), { dateStyle: 'medium', timeStyle: 'short' })
                  : '–',
                link: <ZipLink passwoerter={s.fertig.passwoerter} />,
                klein: (
                  <small className="hilfe">
                    {t('profil.export.bereit', {
                      datum: new Date(s.fertig.bis).toLocaleDateString(gebietsschema(), { dateStyle: 'medium' }),
                    })}
                  </small>
                ),
              })}
            </p>
          )}
          <div className="knoepfe">
            <Knopf
              gesperrt={s.laeuft || (pw && !pwOk) || !!vertretung}
              onClick={() => {
                setFehler(undefined);
                void kontoApi
                  .meinExportStarten(pw, pwOk)
                  .then(laden)
                  .catch((e) => setFehler((e as Error).message));
              }}>
              {s.fertig ? t('profil.meinexport.neu-exportieren') : t('profil.meinexport.export-erstellen')}
            </Knopf>
          </div>
        </>
      )}
    </div>
  );
}

/** Export aus (#2201): Verwalter sehen, wo sie ihn einschalten; alle anderen können um Auskunft bitten. */
function ExportAus({ auskunft, geaendert }: { auskunft?: { angefragt: string; bis: string } | null; geaendert: () => Promise<void> }) {
  const { ich, vertretung } = useKonto();
  const [fehler, setFehler] = useState<string>();
  const datum = (x: string) => new Date(x).toLocaleDateString(gebietsschema(), { dateStyle: 'medium' });
  if (darfBereich(ich, 'benutzer'))
    return (
      <p className="leise">
        {tn('profil.meinexport.aus-verwalter', {
          link: (
            <Link to="/werkbank/benutzerregeln#benutzer-duerfen" className="verweis">
              {t('profil.meinexport.aus-verwalter-link')}
            </Link>
          ),
        })}
      </p>
    );
  return (
    <>
      <p className="leise">{t('profil.meinexport.der-persoenliche-export-ist')}</p>
      {auskunft ? (
        <p role="status">{t('profil.meinexport.auskunft-angefragt', { am: datum(auskunft.angefragt), bis: datum(auskunft.bis) })}</p>
      ) : (
        <div className="knoepfe">
          <Knopf
            gesperrt={!!vertretung}
            onClick={async () => {
              setFehler(undefined);
              try {
                await kontoApi.auskunftAnfragen();
                await geaendert();
              } catch (e) {
                setFehler((e as Error).message);
              }
            }}>
            {t('profil.meinexport.auskunft-anfragen')}
          </Knopf>
        </div>
      )}
      {fehler && <p className="fehlertext">{fehler}</p>}
    </>
  );
}

/** Herunterladen; mit Passwörtern im Klartext (#1356) erst die erneute Bestätigung, wenn die Anmeldung nicht frisch ist. */
function ZipLink({ passwoerter }: { passwoerter: boolean }) {
  return (
    <KnopfLink
      href="/api/konto/export/zip"
      onClick={passwoerter ? (e) => void heikelHerunterladen(e, '/api/konto/export/zip') : undefined}
      groesse="klein">
      {t('profil.meinexport.herunterladen-zip')}
    </KnopfLink>
  );
}
