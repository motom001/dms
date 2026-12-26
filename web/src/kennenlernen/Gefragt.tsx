import { useEffect, useState } from 'react';
import { antwortSchluessel } from '../../../shared/src/kennenlernen';
import { istGefuellt } from '../../../shared/src/kennenlernen-ablauf';
import { folgenAus } from '../../../shared/src/kennenlernen-folgen';
import { vorschlaege, type Gefragt, type KennenlernenEingerichtet } from '../../../shared/src/kennenlernen-stand';
import { sprache } from '../../../shared/src/sprache';
import { Bitten } from '../ablage/FehlendesPaket';
import { kontoApi } from '../api/konto';
import { Knopf } from '../bausteine';
import { useDaten } from '../daten';
import { useKonto } from '../konto';
import { t } from '../sprache';
import type { Lauf } from './gespraech';
import { gefragtSpaeter, lehneAb, oeffneGefragt, pausiere, richteGefragtEin, useKennenlernen } from './stand';
import { aufzaehlung, weiterListe } from './texte';
import { ARTEN, Blatt, Gruppe } from './Vorschlag';
import s from './Kennenlernen.module.css';
import w from './Weiter.module.css';

/** Die Seite der gefragten Person (#2523): ein ruhiger Hinweis, nur die weitergegebenen Fragen und ein eigener Schluss. */

const vorname = (name: string) => name.split(/\s+/)[0];

/** Wohin die Antwort geht und wer die Mappe sieht – steht da, bevor jemand etwas tippt. */
export function Wohin({ gefragt: { sehen, selbst, von } }: { gefragt: Gefragt }) {
  const teile = [
    selbst ? '' : t('entdecken.kennenlernen.gefragt.als-vorschlag', { name: vorname(von.name) }),
    sehen?.length ? t('entdecken.kennenlernen.gefragt.sehen', { liste: aufzaehlung(sehen), anzahl: sehen.length }) : '',
    sehen && !sehen.length ? t('entdecken.kennenlernen.gefragt.sehen.niemand') : '',
  ].filter(Boolean);
  return teile.length ? <p className={w.wohin}>{teile.join(' ')}</p> : null;
}

/** Hinweis auf der Startseite: kein Fenster, keine E-Mail, und ein Nein genügt. */
export function GefragtHinweis() {
  const { gefragt, offen } = useKennenlernen(true);
  const { ich } = useKonto();
  const [fehler, setFehler] = useState('');
  if (!gefragt || offen) return null;
  const angaben = gefragt.fragen.seiten.flatMap((x) => (x.weiter ? [x.weiter] : []));
  const ueber = weiterListe(angaben, 'ueber');
  const begonnen = gefragt.stand.zustand === 'pause';
  const nein = () => lehneAb(gefragt).catch((x: Error) => setFehler(t('entdecken.kennenlernen.fehler', { meldung: x.message })));
  return (
    <section className={s.angebot} aria-label={t('entdecken.kennenlernen.gefragt')}>
      <div>
        <h2>
          {begonnen
            ? t('entdecken.kennenlernen.gefragt.noch', { ueber })
            : t('entdecken.kennenlernen.gefragt.hinweis', { name: vorname(ich.name || ich.email), von: vorname(gefragt.von.name), ueber })}
        </h2>
        <Wohin gefragt={gefragt} />
        {fehler && <p role="alert">{fehler}</p>}
      </div>
      <Knopf art="haupt" onClick={oeffneGefragt}>
        {begonnen ? t('entdecken.kennenlernen.weitermachen.knopf') : t('entdecken.kennenlernen.gefragt.klar')}
      </Knopf>
      {!begonnen && <Knopf onClick={gefragtSpaeter}>{t('entdecken.kennenlernen.spaeter')}</Knopf>}
      <Knopf onClick={() => void nein()}>{t('entdecken.kennenlernen.gefragt.nein')}</Knopf>
    </section>
  );
}

interface EndeProps {
  gefragt: Gefragt;
  x: Lauf;
  titelRef: React.RefObject<HTMLHeadingElement | null>;
}

/** Nach der letzten Frage: selbst anlegen oder die Antwort als Vorschlag weiterreichen. */
export function GefragtEnde({ gefragt, x, titelRef }: EndeProps) {
  const daten = useDaten();
  const [erg, setErg] = useState<{ e: KennenlernenEingerichtet; abgegeben: boolean } | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState('');
  useEffect(() => titelRef.current?.focus({ preventScroll: true }), [erg, titelRef]);
  const von = vorname(gefragt.von.name);
  const los = async (abgeben: boolean) => {
    setFehler('');
    setLaeuft(true);
    try {
      const e = await richteGefragtEin(gefragt, abgeben);
      if (e.mappen.length) await daten.neuLaden();
      setErg({ e, abgegeben: abgeben });
    } catch (f) {
      setFehler(t('entdecken.kennenlernen.fehler', { meldung: (f as Error).message }));
    }
    setLaeuft(false);
  };
  if (erg) return <Ergebnis {...erg} von={von} titelRef={titelRef} abgeben={() => void los(true)} />;
  const alle = vorschlaege(folgenAus(gefragt.fragen, x.d.stand, sprache()));
  const gesagt = x.d.schritte.some((y) => y.fragen.some((f) => istGefuellt(x.d.stand.antworten[antwortSchluessel(f.schluessel, y)])));
  const text = !gesagt
    ? t('entdecken.kennenlernen.gefragt.nichts')
    : gefragt.selbst
      ? t('entdecken.kennenlernen.vorschlag.text')
      : t('entdecken.kennenlernen.gefragt.abgeben.text', { name: von });
  return (
    <>
      <Blatt>
        <p className={s.wo}>{t('entdecken.kennenlernen.geschafft')}</p>
        <h2 ref={titelRef} tabIndex={-1}>
          {t('entdecken.kennenlernen.gefragt.danke', { name: x.d.stand.ich })}
        </h2>
        <p className={s.wozu}>{text}</p>
        {gesagt && (
          <section className={s.vorschlag}>
            {ARTEN.map((art) => (
              <Gruppe key={art} art={art} liste={alle.filter((v) => v.art === art)} ohne={gefragt.stand.ohne ?? []} />
            ))}
          </section>
        )}
        {fehler && <p role="alert">{fehler}</p>}
      </Blatt>
      <div className={s.fuss}>
        <Knopf onClick={x.zurueck}>{t('entdecken.kennenlernen.zurueck')}</Knopf>
        <Knopf onClick={pausiere}>{t('entdecken.kennenlernen.spaeter-weiter')}</Knopf>
        {gesagt && (
          <Knopf art="haupt" className={s.vor} laeuft={laeuft} onClick={() => void los(!gefragt.selbst)}>
            {gefragt.selbst ? t('entdecken.kennenlernen.einrichten') : t('entdecken.kennenlernen.gefragt.abgeben', { name: von })}
          </Knopf>
        )}
      </div>
    </>
  );
}

interface ErgebnisProps {
  e: KennenlernenEingerichtet;
  abgegeben: boolean;
  von: string;
  titelRef: EndeProps['titelRef'];
  abgeben(): void;
}

function Ergebnis({ e, abgegeben, von, titelRef, abgeben }: ErgebnisProps) {
  const pakete = [...new Set(e.offen.flatMap((x) => (x.paket ? [x.paket] : [])))];
  const titel = abgegeben
    ? t('entdecken.kennenlernen.gefragt.abgegeben', { name: von })
    : e.offen.length
      ? t('entdecken.kennenlernen.eingerichtet.teils')
      : t('entdecken.kennenlernen.eingerichtet');
  return (
    <>
      <Blatt>
        <h2 ref={titelRef} tabIndex={-1}>
          {titel}
        </h2>
        {e.mappen.length > 0 && (
          <div className={s.gemerkt}>
            <h3>{t('entdecken.kennenlernen.eingerichtet.mappen')}</h3>
            <ul>
              {e.mappen.map((m) => (
                <li key={m.id}>{m.text}</li>
              ))}
            </ul>
          </div>
        )}
        {e.offen.length > 0 && (
          <div className={s.gemerkt} role="alert">
            <h3>{t('entdecken.kennenlernen.eingerichtet.offen')}</h3>
            <ul>
              {e.offen.map((m) => (
                <li key={m.text}>
                  <strong>{m.text}</strong>: {m.grund}
                </li>
              ))}
            </ul>
            <p>{t('entdecken.kennenlernen.gefragt.gemerkt')}</p>
            {pakete.map((paket) => (
              <Bitten key={paket} bitte={() => kontoApi.melde({ anlass: 'paket', text: '', paket })} />
            ))}
          </div>
        )}
      </Blatt>
      <div className={s.fuss}>
        {e.offen.length > 0 && !pakete.length && (
          <Knopf onClick={abgeben}>{t('entdecken.kennenlernen.gefragt.abgeben', { name: von })}</Knopf>
        )}
        <Knopf art="haupt" className={s.vor} onClick={pausiere}>
          {t('entdecken.kennenlernen.zur-ablage')}
        </Knopf>
      </div>
    </>
  );
}
