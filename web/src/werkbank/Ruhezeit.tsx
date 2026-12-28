import { useEffect, useState } from 'react';
import { kontoApi } from '../api/konto';
import { Feld, Knopf } from '../bausteine';
import { Hilfe } from '../Hilfe';
import { t } from '../sprache';
import { istRuhezeit, RUHEZEIT_MAX } from '../../../shared/src/ruhezeit';

/** Abmelden nach Ruhezeit (#2604): ein Wert in Tagen für das ganze Ablago. */
export function Ruhezeit() {
  const [tage, setTage] = useState<string | null>(null);
  const [gespeichert, setGespeichert] = useState<number>();
  const [meldung, setMeldung] = useState<{ art: 'gut' | 'schlecht'; text: string }>();
  const uebernimm = (n: number) => {
    setGespeichert(n);
    setTage(String(n));
  };
  useEffect(() => {
    kontoApi
      .ruhezeit()
      .then((r) => uebernimm(r.tage))
      .catch((x) => setMeldung({ art: 'schlecht', text: (x as Error).message }));
  }, []);
  async function speichere() {
    setMeldung(undefined);
    try {
      uebernimm((await kontoApi.ruhezeitSetzen(Number(tage))).tage);
      setMeldung({ art: 'gut', text: t('werkbank.anmeldeschutz.gespeichert') });
    } catch (x) {
      setMeldung({ art: 'schlecht', text: (x as Error).message });
    }
  }
  return (
    <div className="blatt" id="ruhezeit">
      <h2 className="h3">
        {t('werkbank.anmeldeschutz.ruhezeit.titel')} <Hilfe ort="werkbank.anmeldeschutz.ruhezeit" />
      </h2>
      <p className="leise">{t('werkbank.anmeldeschutz.ruhezeit.text')}</p>
      {tage !== null && (
        <>
          <Feld beschriftung={t('werkbank.anmeldeschutz.ruhezeit.tage')} hinweis={t('werkbank.anmeldeschutz.ruhezeit.hinweis')}>
            <input
              id="ruhezeit-tage"
              type="number"
              min={1}
              max={RUHEZEIT_MAX}
              step={1}
              value={tage}
              onChange={(x) => {
                setTage(x.target.value);
                setMeldung(undefined);
              }}
            />
          </Feld>
          <div>
            <Knopf gesperrt={!istRuhezeit(Number(tage)) || Number(tage) === gespeichert} onClick={speichere}>
              {t('werkbank.anmeldeschutz.ruhezeit.speichern')}
            </Knopf>
          </div>
        </>
      )}
      {meldung && (
        <p className={meldung.art === 'gut' ? 'gutertext' : 'fehlertext'} role="status">
          {meldung.text}
        </p>
      )}
    </div>
  );
}
