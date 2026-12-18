import { useEffect, useState } from 'react';
import type { ERechnungDienstStatus, ERechnungEinstellung } from '../../../shared/src/erechnung-pruefung';
import { anfrage } from '../api/anfrage';
import { Feld, Knopf } from '../bausteine';
import { Hilfe } from '../Hilfe';
import { Speicherleiste, useEntwurf } from '../Speicherleiste';
import { t, tn } from '../sprache';

/**
 * Zusatzdienst E-Rechnung (#2140) auf der Seite „E-Rechnung lesen“ unter Werkbank → Pakete → Von Ablago: Adresse des
 * Dienstes (Beispiel in deploy/beispiele/e-rechnung), „Verbindung testen“, speichern. Leer = aus; dann bleibt alles
 * wie bisher (erkennen und vorbelegen ohne Dienst).
 */
const api = {
  lies: () => anfrage<ERechnungEinstellung>('GET', '/api/werkbank/erechnung'),
  setze: (e: ERechnungEinstellung) => anfrage<ERechnungEinstellung>('PUT', '/api/werkbank/erechnung', e),
  teste: (adresse: string) => anfrage<ERechnungDienstStatus>('POST', '/api/werkbank/erechnung/test', { adresse }),
};

export function ERechnungDienstPanel() {
  const [gespeichert, setGespeichert] = useState<ERechnungEinstellung | null>(null);
  const [e, setE] = useState<ERechnungEinstellung | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const [meldung, setMeldung] = useState<{ art: 'gut' | 'schlecht'; text: string }>();
  useEffect(() => {
    api.lies().then(
      (x) => {
        setGespeichert(x);
        setE(x);
      },
      (x: Error) => setMeldung({ art: 'schlecht', text: x.message }),
    );
  }, []);
  const zuruecksetzen = () => {
    setE(gespeichert);
    setMeldung(undefined);
  };
  const ent = useEntwurf(gespeichert, e, { aus: !e, zuruecksetzen });
  if (!e)
    return (
      <section className="blatt">
        <h2 className="h3">{t('werkbank.erechnung.titel')}</h2>
        <p className="leise">{meldung?.text ?? t('werkbank.erechnung.lade')}</p>
      </section>
    );
  async function speichern() {
    setLaeuft(true);
    setMeldung(undefined);
    try {
      const x = await api.setze(e!);
      setGespeichert(x);
      setE(x);
      setMeldung({ art: 'gut', text: x.adresse ? t('werkbank.erechnung.gespeichert') : t('werkbank.erechnung.aus') });
    } catch (x) {
      setMeldung({ art: 'schlecht', text: (x as Error).message });
    } finally {
      setLaeuft(false);
    }
  }
  async function testen() {
    setLaeuft(true);
    setMeldung(undefined);
    try {
      const s = await api.teste(e!.adresse);
      setMeldung({
        art: 'gut',
        text: t('werkbank.erechnung.test-gut', { konfiguration: s.konfiguration || '–', validator: s.validator || '–' }),
      });
    } catch (x) {
      setMeldung({ art: 'schlecht', text: (x as Error).message });
    } finally {
      setLaeuft(false);
    }
  }
  return (
    <form
      className="blatt"
      id="zusatzdienst"
      onSubmit={(x) => {
        x.preventDefault();
        void speichern();
      }}
      onKeyDown={ent.tasten}>
      <h2 className="h3">
        {t('werkbank.erechnung.titel')} <Hilfe ort="werkbank.erechnung" />
      </h2>
      <p>{t('werkbank.erechnung.text')}</p>
      <Feld
        beschriftung={t('werkbank.erechnung.adresse')}
        hinweis={tn('werkbank.erechnung.adresse-hinweis', { beispiel: <code>http://e-rechnung:8080</code> })}>
        <input
          type="text"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          placeholder="http://e-rechnung:8080"
          value={e.adresse}
          onChange={(x) => setE({ ...e, adresse: x.target.value })}
        />
      </Feld>
      <p>
        <Knopf groesse="klein" gesperrt={!e.adresse.trim()} laeuft={laeuft} onClick={() => testen()}>
          {t('werkbank.erechnung.testen')}
        </Knopf>
      </p>
      {meldung && (
        <p className={meldung.art === 'gut' ? 'gutertext' : 'fehlertext'} role="status">
          {meldung.text}
        </p>
      )}
      <Speicherleiste ent={ent} gegenstand={t('werkbank.erechnung.einstellung')} sendet={laeuft} />
    </form>
  );
}
