/**
 * Systemzustand → Version und Updates: „Was ist neu“ seit der vorigen Version und der Verlauf der Updates (#2384). Die
 * Release-Notizen bringt Ablago mit; es gibt sie bisher nur auf Deutsch.
 */
import { useCallback, useEffect, useState } from 'react';
import type { Neuigkeit, NeuigkeitenAbschnitt, NeuigkeitenStand, UpdateEintrag } from '../../../shared/src/neuigkeiten';
import { NEUIGKEITEN_HINWEIS } from '../../../shared/src/neuigkeiten';
import { gebietsschema, sprache } from '../../../shared/src/sprache';
import { Formatiert } from '../ablage/Formatiert';
import { betriebApi } from '../api/betrieb';
import { Aufklapper, Knopf } from '../bausteine';
import { useEntdecken, zeigeZiel } from '../entdecken/stand';
import { Link } from '../ort';
import { t } from '../sprache';
import s from './Neuigkeiten.module.css';

/** Gleich offen: was man wissen muss, und das Neue. */
const OFFEN: NeuigkeitenAbschnitt[] = ['sicherheit', 'beachten', 'neu'];
/** So viele Änderungen je Abschnitt und Zeilen im Verlauf, bevor „Alle zeigen“ kommt. */
const ZUERST = 10;

const zahl = (n: number) => n.toLocaleString(gebietsschema());
const zeit = (iso: string) => new Date(iso).toLocaleString(gebietsschema(), { dateStyle: 'medium', timeStyle: 'short' });

function useNeuigkeiten() {
  const [stand, setStand] = useState<NeuigkeitenStand | null>(null);
  const [fehler, setFehler] = useState<string>();
  const laden = useCallback(async () => {
    try {
      setStand(await betriebApi.neuigkeiten());
      setFehler(undefined);
    } catch (e) {
      setFehler((e as Error).message);
    }
  }, []);
  useEffect(() => {
    void laden();
  }, [laden]);
  return { stand, fehler, laden };
}

export function NeuigkeitenAbschnitte() {
  const { stand, fehler, laden } = useNeuigkeiten();
  return (
    <>
      <section className="blatt" id="neu" aria-labelledby="neu-titel">
        <h2 className="h3" id="neu-titel">
          {t('werkbank.neuigkeiten.titel')}
        </h2>
        {fehler && (
          <div className="hinweis schlecht">
            <p>{fehler}</p>
          </div>
        )}
        {!stand ? !fehler && <p className="leise">{t('werkbank.technik.lade')}</p> : <WasIstNeu stand={stand} laden={laden} />}
      </section>
      <section className="blatt" id="update-verlauf" aria-labelledby="update-verlauf-titel">
        <h2 className="h3" id="update-verlauf-titel">
          {t('werkbank.neuigkeiten.verlauf')}
        </h2>
        {stand && <Verlauf stand={stand} />}
      </section>
    </>
  );
}

function WasIstNeu({ stand, laden }: { stand: NeuigkeitenStand; laden: () => Promise<void> }) {
  const { seit, versionen, abschnitte } = stand;
  if (!abschnitte.length) return <p className="leise">{t('werkbank.neuigkeiten.keine')}</p>;
  return (
    <>
      <p>
        {seit
          ? t('werkbank.neuigkeiten.seit', { anzahl: versionen.length, zahl: zahl(versionen.length), seit, version: versionen[0] })
          : t('werkbank.neuigkeiten.diese', { version: versionen[0] })}
      </p>
      {sprache() !== 'de' && <p className="leise">{t('werkbank.neuigkeiten.nur-deutsch')}</p>}
      {abschnitte.map((a) => (
        <Abschnitt key={a.art} art={a.art} punkte={a.punkte} mitVersion={versionen.length > 1} />
      ))}
      {stand.offen && (
        <div className="knoepfe">
          <Knopf
            onClick={async () => {
              await betriebApi.meldungErledigt(NEUIGKEITEN_HINWEIS);
              await laden();
            }}>
            {t('werkbank.neuigkeiten.gelesen')}
          </Knopf>
        </div>
      )}
    </>
  );
}

function Abschnitt({ art, punkte, mitVersion }: { art: NeuigkeitenAbschnitt; punkte: Neuigkeit[]; mitVersion: boolean }) {
  const [offen, setOffen] = useState(OFFEN.includes(art));
  const [alle, setAlle] = useState(false);
  // Tipps, die die Person sehen darf (#2398): Nennt einer das Issue der Änderung, führt „Zeig es mir“ dorthin.
  const tipps = useEntdecken().stand?.tipps ?? [];
  const id = `neuigkeiten-${art}`;
  const liste = alle ? punkte : punkte.slice(0, ZUERST);
  return (
    <section className="aufklappbereich">
      <Aufklapper offen={offen} steuert={id} umschalten={() => setOffen(!offen)}>
        <span>{t.frei(`werkbank.neuigkeiten.abschnitt.${art}`)}</span>
        <span className="leise klein">{zahl(punkte.length)}</span>
      </Aufklapper>
      {offen && (
        <div id={id} className="aufklappinhalt">
          <ul className={s.liste} lang="de">
            {liste.map((p, i) => {
              const tipp = tipps.find((x) => x.issue && p.issues?.includes(x.issue));
              return (
                <li key={`${p.version}-${i}`}>
                  <Formatiert text={p.text} />
                  {mitVersion && (
                    <span className="leise klein" lang={sprache()}>
                      {t('werkbank.neuigkeiten.ab-version', { version: p.version })}
                    </span>
                  )}
                  {tipp && (
                    <Knopf art="eigen" className="verweis" lang={sprache()} onClick={() => void zeigeZiel(tipp)}>
                      {t('oberflaeche.begleiter.tipps.zeigen')}
                    </Knopf>
                  )}
                </li>
              );
            })}
          </ul>
          {punkte.length > liste.length && (
            <Knopf onClick={() => setAlle(true)}>{t('werkbank.neuigkeiten.alle', { zahl: zahl(punkte.length) })}</Knopf>
          )}
        </div>
      )}
    </section>
  );
}

/** Geschütztes Leerzeichen vor dem Pfeil: am Handy bricht die Zeile danach um. */
const versionsText = (e: UpdateEintrag) => (e.von && e.nach && e.von !== e.nach ? `${e.von}\u00a0→ ${e.nach}` : (e.nach ?? e.von ?? '–'));

function Verlauf({ stand }: { stand: NeuigkeitenStand }) {
  const [alle, setAlle] = useState(false);
  const liste = alle ? stand.verlauf : stand.verlauf.slice(0, ZUERST);
  return (
    <>
      {liste.length ? (
        <div className="tabellenrahmen">
          <table className="tabelle">
            <thead>
              <tr>
                <th>{t('werkbank.neuigkeiten.wann')}</th>
                <th>{t('werkbank.neuigkeiten.was')}</th>
                <th>{t('werkbank.neuigkeiten.version')}</th>
              </tr>
            </thead>
            <tbody>
              {liste.map((e, i) => (
                <tr key={`${e.zeit}-${i}`}>
                  <td>{zeit(e.zeit)}</td>
                  <td>
                    {e.paket === null ? (
                      'Ablago'
                    ) : e.name ? (
                      <Link to={`/werkbank/pakete/${e.paket}`} className="verweis">
                        {e.name}
                      </Link>
                    ) : (
                      <span className="mono">{e.paket}</span>
                    )}
                    <div className="leise klein">{t.frei(`werkbank.neuigkeiten.aktion.${e.aktion}`)}</div>
                  </td>
                  <td className="mono">{versionsText(e)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="leise">{t('werkbank.neuigkeiten.verlauf.leer')}</p>
      )}
      {stand.verlauf.length > liste.length && <Knopf onClick={() => setAlle(true)}>{t('werkbank.neuigkeiten.verlauf.alle')}</Knopf>}
      {stand.datei && <p className="leise klein">{t('werkbank.neuigkeiten.datei', { datei: stand.datei })}</p>}
    </>
  );
}
