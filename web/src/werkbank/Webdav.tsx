import { useCallback, useEffect, useState } from 'react';
import { Bereich, Etikett, etikettArt, Feld, HakenFeld, Schalter, useBereiche, type BereichListe, type Klappe } from '../bausteine';
import { eingaengeApi, type WebdavAufbau, type WebdavEinstellung, type WebdavStand } from '../api/eingaenge';
import { Speicherleiste, useEntwurf } from '../Speicherleiste';
import { t, tn } from '../sprache';
import { gebietsschema } from '../../../shared/src/sprache';
import { Kopf } from './Kopf';

/**
 * Werkbank → WebDAV-Laufwerk (#346, Stufe 1): an/aus (Standard aus), Stempel beim Lesen und „nur lesend“ (#722), Adresse zum Einbinden,
 * Stand und die letzten Zugriffe (nur im Arbeitsspeicher, nach einem Neustart leer).
 * Gegliedert wie die übrigen Seiten (#2307): Grunddaten, Verhalten, Stand mit den letzten Zugriffen (neueste oben).
 */

const zeit = (iso: string) => new Date(iso).toLocaleString(gebietsschema(), { dateStyle: 'short', timeStyle: 'medium' });

export function useWebdav(offen: boolean) {
  const [stand, setStand] = useState<WebdavStand | null>(null);
  const [fehler, setFehler] = useState<string>();
  const laden = useCallback(async () => {
    try {
      setStand(await eingaengeApi.webdav());
      setFehler(undefined);
    } catch (e) {
      setFehler((e as Error).message);
    }
  }, []);
  useEffect(() => {
    if (offen) void laden();
  }, [offen, laden]);
  useEffect(() => {
    if (!offen) return;
    const timer = setInterval(() => void laden(), 15_000);
    return () => clearInterval(timer);
  }, [offen, laden]);
  return { stand, fehler, laden, setStand };
}
export type WebdavZustand = ReturnType<typeof useWebdav>;

type WebdavBereich = 'grunddaten' | 'verhalten' | 'stand';
const webdavBereiche = (): BereichListe<WebdavBereich> => [
  ['grunddaten', t('werkbank.webdav.grunddaten')],
  ['verhalten', t('werkbank.webdav.verhalten')],
  ['stand', t('werkbank.webdav.stand')],
];

export function WebdavPanel({ z }: { z: WebdavZustand }) {
  if (z.stand) return <Seite z={z} s={z.stand} />;
  return z.fehler ? (
    <div className="hinweis schlecht">
      <p>{z.fehler}</p>
    </div>
  ) : (
    <p className="leise">{t('werkbank.webdav.lade')}</p>
  );
}

function Seite({ z, s }: { z: WebdavZustand; s: WebdavStand }) {
  const [e, setE] = useState<WebdavEinstellung>(s.einstellung);
  const [meldung, setMeldung] = useState<{ art: 'gut' | 'schlecht'; text: string }>();
  const [sendet, setSendet] = useState(false);
  const ent = useEntwurf(s.einstellung, e, {
    zuruecksetzen: () => {
      setE(s.einstellung);
      setMeldung(undefined);
    },
  });
  const b = useBereiche(webdavBereiche(), 'webdav', 'seite', { offen: true, marken: { zugriffe: 'stand' } });
  async function speichern() {
    setSendet(true);
    try {
      const n = await eingaengeApi.webdavSetzen(e);
      z.setStand(n);
      setE(n.einstellung);
      setMeldung({ art: 'gut', text: t('werkbank.webdav.gespeichert') });
    } catch (x) {
      setMeldung({ art: 'schlecht', text: (x as Error).message });
    } finally {
      setSendet(false);
    }
  }
  return (
    <div className="einspaltig">
      <Kopf titel={t('werkbank.webdav.webdav-laufwerk')} ueber={t('werkbank.webdav.werkbank')} hilfe="werkbank.webdav">
        <p className="leise">{t('werkbank.webdav.die-ablage-als-laufwerk')}</p>
      </Kopf>
      {meldung && (
        <div className={`hinweis ${meldung.art}`}>
          <p>{meldung.text}</p>
        </div>
      )}
      {!s.https && (
        <div className="hinweis warn">
          <p>{tn('werkbank.webdav.die-adresse-von-ablago', { code: <code>{'https://'}</code> })}</p>
        </div>
      )}
      {b.leiste(undefined, t('werkbank.webdav.bereiche'))}
      <form
        className="editorform"
        onSubmit={(x) => {
          x.preventDefault();
          void speichern();
        }}
        onKeyDown={ent.tasten}>
        <Bereich id="grunddaten" titel={t('werkbank.webdav.grunddaten')} klappe={b.klappe('grunddaten')}>
          {/* An/aus als Schalter (#1188); was „aus“ heißt, steht darunter. */}
          <Schalter
            id="webdav-aktiv"
            an={e.aktiv}
            setze={(an) => setE({ ...e, aktiv: an })}
            beschriftung={t('werkbank.webdav.schalter')}
            hinweis={tn('werkbank.webdav.ausgeschaltet-antwortet-mit-nicht', { code: <code>{'/webdav/'}</code> })}
          />
        </Bereich>
        <Bereich id="verhalten" titel={t('werkbank.webdav.verhalten')} klappe={b.klappe('verhalten')}>
          <Feld
            beschriftung={t('werkbank.webdav.aufbau')}
            hilfe="webdav.aufbau"
            hinweis={t(`werkbank.webdav.aufbau.${e.aufbau}.hinweis`)}>
            <select id="webdav-aufbau" value={e.aufbau} onChange={(x) => setE({ ...e, aufbau: x.target.value as WebdavAufbau })}>
              <option value="ansichten">{t('werkbank.webdav.aufbau.ansichten')}</option>
              <option value="zugehoerigkeit">{t('werkbank.webdav.aufbau.zugehoerigkeit')}</option>
            </select>
          </Feld>
          {e.aufbau !== s.einstellung.aufbau && s.einstellung.aktiv && (
            <div className="hinweis warn">
              <p>{t('werkbank.webdav.aufbau.wechsel')}</p>
            </div>
          )}
          {/* Stempel beim Lesen (#722): Vorgabe ist die mitgelieferte Vorlage; Pflicht-Stempel der Mappentypen gelten immer. */}
          <Feld beschriftung={t('werkbank.webdav.stempel')} hilfe="webdav.stempel" hinweis={t('werkbank.webdav.stempel.hinweis')}>
            <select id="webdav-stempel" value={e.stempel ?? ''} onChange={(x) => setE({ ...e, stempel: x.target.value || null })}>
              <option value="">{t('werkbank.webdav.stempel.aus')}</option>
              {s.vorlagen.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} – {v.text.split('\n').join(' / ')}
                </option>
              ))}
            </select>
          </Feld>
          <HakenFeld
            beschriftung={t('werkbank.webdav.nur-lesend')}
            hilfe="webdav.nurLesend"
            hinweis={t('werkbank.webdav.nur-lesend.hinweis')}>
            <input
              id="webdav-nur-lesend"
              type="checkbox"
              checked={e.nurLesend}
              onChange={(x) => setE({ ...e, nurLesend: x.target.checked })}
            />
          </HakenFeld>
        </Bereich>
        <WebdavStandBereich s={s} klappe={b.klappe('stand')} />
        <Speicherleiste ent={ent} gegenstand={t('werkbank.webdav.einstellungen')} sendet={sendet} />
      </form>
    </div>
  );
}

/** Stand: Adresse zum Einbinden, Anfragen, darunter die letzten Zugriffe mit fester Höhe (#366), neueste oben. */
function WebdavStandBereich({ s, klappe }: { s: WebdavStand; klappe: Klappe }) {
  return (
    <Bereich id="stand" titel={t('werkbank.webdav.stand')} klappe={klappe}>
      <dl className="eigenschaften">
        {/* Kein „Zustand: eingeschaltet“ mehr (#1188): Den zeigt der Schalter oben. */}
        <dt>{t('werkbank.webdav.stempel')}</dt>
        <dd>
          {s.einstellung.stempel
            ? (s.vorlagen.find((v) => v.id === s.einstellung.stempel)?.name ?? s.einstellung.stempel)
            : t('werkbank.webdav.stempel.aus')}
        </dd>
        <dt>{t('werkbank.webdav.adresse-zum-einbinden')}</dt>
        <dd>
          <code>{s.adresse}</code>
        </dd>
        <dt>{t('werkbank.webdav.anfragen-seit-dem-start')}</dt>
        <dd>{s.anfragen}</dd>
        <dt>{t('werkbank.webdav.grenze')}</dt>
        <dd>{t('werkbank.webdav.anfragen-je-benutzer-und', { grenze: s.grenze })}</dd>
      </dl>
      <p className="leise klein">{t('werkbank.webdav.benutzer-erzeugen-den-schluessel')}</p>
      <div id="zugriffe">
        <h3 className="h4">
          {t('werkbank.webdav.letzte-zugriffe')}
          {s.zugriffe.length > 0 && (
            <>
              {' '}
              <Etikett>{s.zugriffe.length}</Etikett>
            </>
          )}
        </h3>
        {!s.zugriffe.length ? (
          <p className="leise">{t('werkbank.webdav.seit-dem-letzten-start')}</p>
        ) : (
          <ul className="sitzungsliste festhoehe">
            {s.zugriffe.map((z, i) => (
              <li key={`${z.zeit}-${i}`}>
                <span>
                  <strong className="mono">{z.methode}</strong> <span className="mono umbrechen">{z.pfad}</span>
                  <span className="leise klein">
                    {' '}
                    – {zeit(z.zeit)} · {z.benutzer}
                  </span>
                </span>
                <Etikett art={etikettArt(z.status >= 400 ? 'schlecht' : '')} title={t('werkbank.webdav.http-status')}>
                  {z.status}
                </Etikett>
              </li>
            ))}
          </ul>
        )}
        <p className="leise klein">{t('werkbank.webdav.nur-im-arbeitsspeicher-nach')}</p>
      </div>
    </Bereich>
  );
}
