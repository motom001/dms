import { useEffect, useState } from 'react';
import { kontoApi, type ProxyStand } from '../api/konto';
import { Knopf } from '../bausteine';
import { Hilfe } from '../Hilfe';
import { t, tn } from '../sprache';
import { gebietsschema } from '../../../shared/src/sprache';

/**
 * Reverse-Proxy (#2599) unter „Nie sperren“: Meldet die Gegenstelle dieser Anfrage Adressen, ohne genannt zu sein, fragt
 * Ablago, ob sie der eigene Proxy ist. Ohne Proxy oder mit `ABLAGO_TRUST_PROXY` steht hier nichts.
 */
export function EigenerProxy() {
  const [stand, setStand] = useState<ProxyStand | null>(null);
  const [fehler, setFehler] = useState<string>();
  const [sendet, setSendet] = useState(false);
  useEffect(() => {
    kontoApi
      .proxy()
      .then(setStand)
      .catch((x) => setFehler((x as Error).message));
  }, []);
  async function los(f: () => Promise<ProxyStand>) {
    setSendet(true);
    setFehler(undefined);
    try {
      setStand(await f());
    } catch (x) {
      setFehler((x as Error).message);
    } finally {
      setSendet(false);
    }
  }
  const offen = stand?.unbestaetigt;
  const netz = stand?.proxyNetz;
  if (!fehler && !offen && !netz && !stand?.bestaetigt.length) return null;
  const am = (iso: string) => new Date(iso).toLocaleDateString(gebietsschema(), { dateStyle: 'short' });
  return (
    <div className="blatt" id="proxy">
      <h2 className="h3">{t('werkbank.anmeldeschutz.proxy.titel')}</h2>
      {offen && (
        <div className="hinweis info hinweiszeile" id="proxy-frage">
          <p>
            {tn('werkbank.anmeldeschutz.proxy.frage', { code: <code>{offen}</code>, hilfe: <Hilfe ort="werkbank.anmeldeschutz.proxy" /> })}
          </p>
          <Knopf groesse="klein" laeuft={sendet} onClick={() => void los(() => kontoApi.proxyBestaetigen(offen))}>
            {t('werkbank.anmeldeschutz.proxy.ja')}
          </Knopf>
        </div>
      )}
      {netz && (
        <div className="hinweis warn" id="proxy-netz">
          <p>
            {tn('werkbank.anmeldeschutz.proxy.netz', {
              netz: netz.netz,
              code: <code>{netz.adresse}</code>,
              hilfe: <Hilfe ort="werkbank.anmeldeschutz.proxy" />,
            })}
          </p>
        </div>
      )}
      {stand?.bestaetigt.map((p) => (
        <div key={p.adresse} className="hinweiszeile">
          <p className="klein">
            {tn('werkbank.anmeldeschutz.proxy.eintrag', { code: <code>{p.adresse}</code>, von: p.von, am: am(p.am) })}
          </p>
          <Knopf groesse="klein" gesperrt={sendet} onClick={() => void los(() => kontoApi.proxyEntfernen(p.adresse))}>
            {t('werkbank.anmeldeschutz.proxy.entfernen')}
          </Knopf>
        </div>
      ))}
      {fehler && (
        <p className="fehlertext" role="alert">
          {fehler}
        </p>
      )}
    </div>
  );
}
