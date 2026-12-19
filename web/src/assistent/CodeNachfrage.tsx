import { useState, useSyncExternalStore } from 'react';
import { einrichtungscodeVerlangt, setzeEinrichtungscode } from '../api/anfrage';
import { einrichtungApi } from '../api/einrichtung';
import { Feld, Knopf } from '../bausteine';
import { t } from '../sprache';

/**
 * Code im aktuellen Schritt (#2265): Lehnt der Server eine Anfrage ab, weil der Einrichtungscode fehlt – das Zeitfenster
 * nach dem Start ist vorbei und dieser Browser hat keinen Ausweis (anderer Browser, Sitzung weg) –, steht das Feld für den
 * Code hier im Schritt, statt dass man nicht weiterkommt. Der Schritt bleibt, wie er ist: keine Eingabe geht verloren.
 * Nach einem richtigen Code klickt man noch einmal auf „Weiter“.
 */
export function CodeNachfrage() {
  const verlangt = useSyncExternalStore(einrichtungscodeVerlangt.abonniere, einrichtungscodeVerlangt.lies, einrichtungscodeVerlangt.lies);
  const [code, setCode] = useState('');
  const [sendet, setSendet] = useState(false);
  const [fehler, setFehler] = useState<string>();
  const [fertig, setFertig] = useState(false);
  if (!verlangt && !fertig) return null;
  if (!verlangt)
    return (
      <p className="gutertext" role="status">
        {t('einrichtung.code.nachfrage.danke')}
      </p>
    );
  return (
    <div className="hinweis warn" role="alert">
      <form
        className="stapel"
        onSubmit={(e) => {
          e.preventDefault();
          setSendet(true);
          setFehler(undefined);
          setzeEinrichtungscode(code.trim());
          einrichtungApi
            .einrichtungCode()
            .then(() => setFertig(true))
            .catch((x: unknown) => {
              setzeEinrichtungscode(null);
              setFehler((x as Error).message);
            })
            .finally(() => setSendet(false));
        }}>
        <p>
          <strong>{t('einrichtung.code.nachfrage.titel')}</strong>
        </p>
        <p>{t('einrichtung.code.nachfrage.text')}</p>
        <p className="klein">{t('einrichtung.code.nachfrage.wo', { datei: '/data/geheim/EINRICHTUNGSCODE' })}</p>
        <Feld beschriftung={t('einrichtung.assistent.einrichtungscode')} fehler={fehler}>
          <input
            className="mono"
            value={code}
            onChange={(x) => setCode(x.target.value)}
            placeholder="XXXX-XXXX-XXXX"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            autoFocus
            required
          />
        </Feld>
        <div className="knoepfe">
          <Knopf art="haupt" type="submit" laeuft={sendet} laeuftText={t('einrichtung.assistent.pruefe')} gesperrt={!code.trim()}>
            {t('einrichtung.code.nachfrage.knopf')}
          </Knopf>
        </div>
      </form>
    </div>
  );
}
