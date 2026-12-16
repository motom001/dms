import { useEffect, useRef, useState } from 'react';
import { betriebApi, type HilfeBilderAnsicht } from '../api/betrieb';
import { t } from '../sprache';
import { Knopf } from '../bausteine';
import { zeitText } from '../../../shared/src/region';
import { platz } from './Speicherplatz';

/** Was gerade nachgeladen ist – oder dass es läuft. */
function zustandText(s: HilfeBilderAnsicht): string {
  if (s.laeuft) return t('werkbank.betrieb.hilfe-bilder.laeuft');
  if (!s.version) return t('werkbank.betrieb.hilfe-bilder.keins');
  if (!s.passt) return t('werkbank.betrieb.hilfe-bilder.alt', { version: s.version, eigene: s.eigeneVersion });
  return t('werkbank.betrieb.hilfe-bilder.da', {
    version: s.version,
    groesse: platz(s.bytes),
    am: s.am ? zeitText(new Date(s.am), { dateStyle: 'medium' }) : '',
  });
}

/** Herunterladen, Datei wählen, Entfernen. */
function Knoepfe({
  s,
  setS,
  setFehler,
  waehle,
}: {
  s: HilfeBilderAnsicht;
  setS: (x: HilfeBilderAnsicht) => void;
  setFehler: (f?: string) => void;
  waehle: () => void;
}) {
  const sperre = s.laeuft ? true : undefined;
  return (
    <div className="knoepfe">
      <Knopf
        art="haupt"
        symbol="herunterladen"
        laeuft={s.laeuft}
        laeuftText={t('werkbank.betrieb.hilfe-bilder.laeuft-kurz')}
        gesperrt={s.passt && !s.laeuft ? true : undefined}
        onClick={async () => {
          setFehler(undefined);
          setS(await betriebApi.hilfeBilderHerunterladen());
        }}>
        {t('werkbank.betrieb.hilfe-bilder.herunterladen')}
      </Knopf>
      <Knopf gesperrt={sperre} onClick={waehle}>
        {t('werkbank.betrieb.hilfe-bilder.datei-hochladen')}
      </Knopf>
      {s.version && (
        <Knopf
          art="gefahr"
          symbol="geloescht"
          gesperrt={sperre}
          rueckfrage={{
            titel: t('werkbank.betrieb.hilfe-bilder.entfernen-frage'),
            text: t('werkbank.betrieb.hilfe-bilder.entfernen-text'),
            ja: t('werkbank.betrieb.hilfe-bilder.entfernen'),
          }}
          onClick={async () => setS(await betriebApi.hilfeBilderEntfernen())}>
          {t('werkbank.betrieb.hilfe-bilder.entfernen')}
        </Knopf>
      )}
    </div>
  );
}

/**
 * Handbuch mit Bildern (#2115): Das eingebaute Handbuch hat keine Bildschirmfotos (#219). Hier lädt ein Admin die Fassung
 * mit Bildern nach – Ablago holt sie selbst vom Release, oder die Datei kommt von einem anderen Rechner (Netz ohne
 * Internet). Danach zeigt /hilfe/ an jedem Arbeitsplatz die Bilder. Herunterladen läuft im Hintergrund; solange es
 * läuft, fragt der Abschnitt alle drei Sekunden nach.
 */
export function HandbuchMitBildern() {
  const [s, setS] = useState<HilfeBilderAnsicht | null>(null);
  const [fehler, setFehler] = useState<string>();
  const wahl = useRef<HTMLInputElement>(null);

  const laden = () =>
    betriebApi.hilfeBilder().then(
      (x) => {
        setS(x);
        setFehler(undefined);
      },
      (e: Error) => setFehler(e.message),
    );
  useEffect(() => {
    void laden();
  }, []);
  useEffect(() => {
    if (!s?.laeuft) return;
    const uhr = setInterval(() => void laden(), 3000);
    return () => clearInterval(uhr);
  }, [s?.laeuft]);

  if (!s) return fehler ? <p className="fehlertext">{fehler}</p> : null;

  const hochladen = async (datei: File | undefined) => {
    if (!datei) return;
    setFehler(undefined);
    try {
      setS(await betriebApi.hilfeBilderHochladen(datei));
    } catch (e) {
      setFehler((e as Error).message);
    }
  };

  const meldung = fehler ?? (s.laeuft ? null : s.fehler);
  const veraltet = !!s.version && !s.passt;
  return (
    <div className="stapel" id="hilfe-bilder">
      <h3 className="h4">{t('werkbank.betrieb.hilfe-bilder')}</h3>
      <p className="leise">{t('werkbank.betrieb.hilfe-bilder.wozu')}</p>
      <p className={veraltet ? 'hinweis warn' : undefined} role="status">
        {zustandText(s)}
      </p>
      {veraltet && s.herkunft === 'heruntergeladen' && !s.laeuft && (
        <p className="leise">{t('werkbank.betrieb.hilfe-bilder.von-selbst')}</p>
      )}
      <Knoepfe s={s} setS={setS} setFehler={setFehler} waehle={() => wahl.current?.click()} />
      <input
        ref={wahl}
        type="file"
        accept=".tar.gz,.tgz,application/gzip"
        hidden
        aria-label={t('werkbank.betrieb.hilfe-bilder.datei-hochladen')}
        onChange={(e) => {
          void hochladen(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {meldung && (
        <p className="fehlertext" role="alert">
          {meldung}
        </p>
      )}
      <p className="leise klein">
        {t('werkbank.betrieb.hilfe-bilder.ohne-internet', { version: s.eigeneVersion })}{' '}
        <a className="verweis" href={s.adresse} rel="noreferrer">
          {t('werkbank.betrieb.hilfe-bilder.datei-adresse')}
        </a>
      </p>
    </div>
  );
}
