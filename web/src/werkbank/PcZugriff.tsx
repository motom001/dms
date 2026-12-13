import { useEffect, useState } from 'react';
import { kontoApi } from '../api/konto';
import { anfrage } from '../api/anfrage';
import { abfangen, FeldGruppe, Knopf } from '../bausteine';
import { t } from '../sprache';

type Stufe = 1 | 2 | 3;
const STUFEN: Stufe[] = [1, 2, 3];

/**
 * Zugriff am PC (#1960): wer Ablago auf diesem PC erreicht. Nur, wenn Ablago als Programm auf dem PC läuft (sonst
 * meldet /api/pc `stufe: null`). Nach dem Speichern startet Ablago neu (anderer Adressbereich); die Seite wartet und lädt neu.
 */
export function PcZugriff() {
  const [stufe, setStufe] = useState<Stufe | null>(null);
  const [wahl, setWahl] = useState<Stufe>(1);
  const [fehler, setFehler] = useState<string>();
  const [neustart, setNeustart] = useState(false);
  const [sendet, setSendet] = useState(false);
  useEffect(() => {
    anfrage<{ stufe: Stufe | null }>('GET', '/api/pc').then(
      (r) => {
        setStufe(r.stufe);
        if (r.stufe) setWahl(r.stufe);
      },
      () => setStufe(null),
    );
  }, []);
  if (stufe === null) return null;

  const speichern = abfangen(async () => {
    setFehler(undefined);
    setSendet(true);
    try {
      const r = await kontoApi.pcZugriff(wahl);
      setStufe(wahl);
      if (r.neustart) {
        setNeustart(true);
        await wartenAufNeustart();
        location.reload();
      }
    } catch (e) {
      setFehler((e as Error).message);
    } finally {
      setSendet(false);
    }
  });

  return (
    <section className="blatt" id="zugriff">
      <h2 className="h3">{t('werkbank.betrieb.zugriff.titel')}</h2>
      <FeldGruppe beschriftung={t('werkbank.betrieb.zugriff.frage')} fehler={fehler}>
        {STUFEN.map((s) => (
          <label key={s} className="wahl-zeile">
            <input type="radio" name="pc-zugriff" checked={wahl === s} onChange={() => setWahl(s)} disabled={neustart} />
            <span>
              <strong>{t(`werkbank.betrieb.zugriff.stufe-${s}`)}</strong>
              {s === 1 && <span className="leise klein"> {t('werkbank.betrieb.zugriff.vorgabe')}</span>}
              <br />
              <span className="leise">{t(`werkbank.betrieb.zugriff.stufe-${s}-text`)}</span>
            </span>
          </label>
        ))}
      </FeldGruppe>
      {neustart ? (
        <p className="hinweis" role="status">
          {t('werkbank.betrieb.zugriff.neustart')}
        </p>
      ) : (
        <Knopf art="haupt" onClick={speichern} laeuft={sendet} gesperrt={wahl === stufe}>
          {t('werkbank.betrieb.zugriff.speichern')}
        </Knopf>
      )}
    </section>
  );
}

/** Erst warten, bis Ablago weg ist, dann, bis es wieder antwortet (höchstens zwei Minuten). */
async function wartenAufNeustart() {
  const antwortet = () =>
    fetch('/api/gesundheit', { cache: 'no-store' }).then(
      (r) => r.ok,
      () => false,
    );
  const pause = () => new Promise((ok) => setTimeout(ok, 500));
  const bis = Date.now() + 120_000;
  let weg = false;
  while (Date.now() < bis) {
    const da = await antwortet();
    if (!da) weg = true;
    else if (weg) return;
    await pause();
  }
}
