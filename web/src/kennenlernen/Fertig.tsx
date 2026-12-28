import type { ReactNode } from 'react';
import type { KennenlernenLauf, KennenlernenLaufErgebnis } from '../../../shared/src/kennenlernen-pakete';
import { SEITE_VORSCHLAG, type KennenlernenEingerichtet } from '../../../shared/src/kennenlernen-stand';
import { Knopf } from '../bausteine';
import { t } from '../sprache';
import { FortschrittAnzeige } from '../werkbank/PaketFortschritt';
import { EingerichteteMappen } from './Mappen';
import { laufVorbei, oeffneKennenlernen, schliesseKennenlernen, useKennenlernen } from './stand';
import { aufzaehlung } from './texte';
import { OhneZugang } from './Weiter';
import s from './Kennenlernen.module.css';

/** Nach „So einrichten“ (#2521, #2656): wie weit es ist und was dabei herauskam – im Fenster und auf der Startseite. */

const ergebnisTitel = (e: KennenlernenEingerichtet) =>
  e.offen.length ? t('entdecken.kennenlernen.eingerichtet.teils') : t('entdecken.kennenlernen.eingerichtet');

type Pakete = Pick<KennenlernenLaufErgebnis, 'installiert' | 'nicht'>;

function Was({ e, pakete, geoeffnet }: { e: KennenlernenEingerichtet; pakete?: Pakete; geoeffnet(): void }) {
  return (
    <>
      {e.mappen.length + e.offen.length === 0 && <p>{t('entdecken.kennenlernen.vorschlag.leer')}</p>}
      {e.mappen.length > 0 && (
        <div className={s.gemerkt}>
          <h3>{t('entdecken.kennenlernen.eingerichtet.mappen')}</h3>
          <EingerichteteMappen mappen={e.mappen} geoeffnet={geoeffnet} />
          {!!pakete?.installiert.length && (
            <p className="leise">
              {t('entdecken.kennenlernen.eingerichtet.pakete', { liste: aufzaehlung(pakete.installiert.map((p) => p.name)) })}
            </p>
          )}
        </div>
      )}
      <OhneZugang />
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
        </div>
      )}
      {!!pakete?.nicht.length && (
        <div className={s.gemerkt} role="alert">
          <h3>{t('entdecken.kennenlernen.eingerichtet.pakete.nicht')}</h3>
          <ul>
            {pakete.nicht.map((p) => (
              <li key={p.id}>
                <strong>{p.name}</strong>: {p.grund}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

interface FensterProps {
  titel(text: string): ReactNode;
  /** Rahmen einer Seite im Fenster. */
  Blatt: React.ComponentType<{ children: ReactNode }>;
}

export function Eingerichtet({
  e,
  pakete,
  titel,
  Blatt,
  nochmal,
}: FensterProps & { e: KennenlernenEingerichtet; pakete?: Pakete; nochmal(): void }) {
  const zu = () => {
    laufVorbei();
    schliesseKennenlernen('fertig');
  };
  return (
    <>
      <Blatt>
        {titel(ergebnisTitel(e))}
        <p className={s.wozu}>{t('entdecken.kennenlernen.eingerichtet.text')}</p>
        <Was e={e} pakete={pakete} geoeffnet={zu} />
      </Blatt>
      <div className={s.fuss}>
        {e.offen.length > 0 && <Knopf onClick={nochmal}>{t('entdecken.kennenlernen.nochmal')}</Knopf>}
        <Knopf art="haupt" className={s.vor} onClick={zu}>
          {t('entdecken.kennenlernen.zur-ablage')}
        </Knopf>
      </div>
    </>
  );
}

/** Das Fenster darf zugehen: Es läuft auf dem Server weiter. */
export function Laeuft({ lauf, titel, Blatt }: FensterProps & { lauf?: KennenlernenLauf }) {
  return (
    <>
      <Blatt>
        {titel(t('entdecken.kennenlernen.laeuft'))}
        {lauf && (
          <>
            <p className={s.wozu}>{t('entdecken.kennenlernen.laeuft.text')}</p>
            <FortschrittAnzeige stand={lauf.fortschritt ?? null} />
          </>
        )}
      </Blatt>
      {lauf && (
        <div className={s.fuss}>
          <Knopf art="haupt" className={s.vor} onClick={() => schliesseKennenlernen('fertig')}>
            {t('entdecken.kennenlernen.zur-ablage')}
          </Knopf>
        </div>
      )}
    </>
  );
}

/** Dasselbe auf der Startseite, wenn das Fenster zu ist: erst der Stand, dann das Ergebnis, bis es jemand wegräumt. */
export function KennenlernenLaufHinweis() {
  const { lauf, offen } = useKennenlernen(true);
  if (!lauf || offen) return null;
  const { zustand, fortschritt, ergebnis, fehler } = lauf;
  return (
    <section className={s.merkliste} aria-label={t('entdecken.kennenlernen.titel')}>
      {zustand === 'laeuft' && (
        <>
          <h2>{t('entdecken.kennenlernen.laeuft')}</h2>
          <FortschrittAnzeige stand={fortschritt ?? null} />
        </>
      )}
      {ergebnis && (
        <>
          <h2>{ergebnisTitel(ergebnis.eingerichtet)}</h2>
          <Was e={ergebnis.eingerichtet} pakete={ergebnis} geoeffnet={laufVorbei} />
        </>
      )}
      {fehler && (
        <>
          <h2>{t('entdecken.kennenlernen.eingerichtet.offen')}</h2>
          <p role="alert">{fehler}</p>
        </>
      )}
      {zustand !== 'laeuft' && (
        <div className={`${s.aktionen} ${s.mehr}`}>
          {(fehler || !!ergebnis?.eingerichtet.offen.length) && (
            <Knopf
              onClick={() => {
                laufVorbei();
                oeffneKennenlernen(SEITE_VORSCHLAG);
              }}>
              {t('entdecken.kennenlernen.nochmal')}
            </Knopf>
          )}
          <Knopf onClick={laufVorbei}>{t('entdecken.kennenlernen.liste.erledigt')}</Knopf>
        </div>
      )}
    </section>
  );
}
