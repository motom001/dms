import { useEffect, useState } from 'react';
import { kontoApi } from './api/konto';
import { ApiFehler } from './api/anfrage';
import { Marke } from './Marke';
import { t } from './sprache';

/**
 * Anmelden am PC (#1960) auf `/pc/anmelden#<wert>`: Das Ablago-Symbol in der Taskleiste öffnet den Browser mit einem
 * Einmal-Link. Der Wert steht hinter „#“ (geht in keinen Verlauf des Servers und keinen Referer); die Seite nimmt ihn
 * sofort aus der Adresse, löst ihn ein und geht zur Startseite. Gilt er nicht mehr, sagt sie, wie es weitergeht.
 */
export function PcAnmeldung() {
  const [fehler, setFehler] = useState<string | null>(null);
  useEffect(() => {
    const wert = location.hash.slice(1);
    history.replaceState(null, '', location.pathname);
    document.title = t('anmeldung.pc.titel');
    kontoApi.anmeldenAmPc(wert).then(
      () => location.replace('/'),
      (e: unknown) => setFehler(e instanceof ApiFehler ? e.message : t('anmeldung.pc.fehler.verbindung')),
    );
  }, []);
  return (
    <div className="kartenseite">
      <div className="karte">
        <div className="marke gross">
          <Marke logo={null} schriftzug="Ablago" gross />
        </div>
        {fehler ? (
          <>
            <h1>{t('anmeldung.pc.fehler.titel')}</h1>
            <p className="fehlertext" role="alert">
              {fehler}
            </p>
            <p>{t('anmeldung.pc.text')}</p>
          </>
        ) : (
          <>
            <h1>{t('anmeldung.pc.titel')}</h1>
            <p role="status">{t('anmeldung.pc.melde-an')}</p>
          </>
        )}
      </div>
    </div>
  );
}
