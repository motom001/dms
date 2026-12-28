import type { ReactNode } from 'react';
import type { KennenlernenLauf, KennenlernenLaufErgebnis } from '../../../shared/src/kennenlernen-pakete';
import { SEITE_VORSCHLAG, type KennenlernenEingerichtet } from '../../../shared/src/kennenlernen-stand';
import { Knopf } from '../bausteine';
import { t } from '../sprache';
import { FortschrittAnzeige } from '../werkbank/PaketFortschritt';
import { SAMMEL } from '../werkbank/pakete/pfade';
import { Link } from '../ort';
import { EingerichteteMappen, mitAnbieter } from './Mappen';
import { laufVorbei, oeffneKennenlernen, schliesseKennenlernen, useKennenlernen, warteNicht } from './stand';
import { aufzaehlung } from './texte';
import { OhneZugang } from './Weiter';
import s from './Kennenlernen.module.css';

/** Nach „So einrichten“ (#2521, #2656): wie weit es ist und was dabei herauskam – im Fenster und auf der Startseite. */

const ergebnisTitel = (e: KennenlernenEingerichtet, wartet: boolean) =>
  wartet
    ? t('entdecken.kennenlernen.wartet')
    : e.offen.length
      ? t('entdecken.kennenlernen.eingerichtet.teils')
      : t('entdecken.kennenlernen.eingerichtet');

type Pakete = Pick<KennenlernenLaufErgebnis, 'installiert' | 'nicht' | 'warten'>;

function Was({
  e,
  pakete,
  geoeffnet,
  gespraech = true,
}: {
  /** Ohne Gespräch gab es nur Themen und damit keine Mappen (#2637). */
  gespraech?: boolean;
  e: KennenlernenEingerichtet;
  pakete?: Pakete;
  geoeffnet(): void;
}) {
  const warten = pakete?.warten ?? [];
  const installiert = t('entdecken.kennenlernen.eingerichtet.pakete', { liste: aufzaehlung(pakete?.installiert.map((p) => p.name) ?? []) });
  const kommtNoch = e.offen.filter((m) => m.paket && warten.includes(m.paket));
  const offen = e.offen.filter((m) => !kommtNoch.includes(m));
  const nicht = pakete?.nicht.filter((p) => !warten.includes(p.id)) ?? [];
  return (
    <>
      {kommtNoch.length > 0 && (
        <div className={s.gemerkt}>
          <h3>{t('entdecken.kennenlernen.wartet.mappen')}</h3>
          <p>{aufzaehlung(kommtNoch.map((m) => mitAnbieter(m.text, m.bei)))}</p>
        </div>
      )}
      {gespraech && e.mappen.length + e.offen.length === 0 && <p>{t('entdecken.kennenlernen.vorschlag.leer')}</p>}
      {e.mappen.length > 0 && (
        <div className={s.gemerkt}>
          <h3>{t('entdecken.kennenlernen.eingerichtet.mappen')}</h3>
          <EingerichteteMappen mappen={e.mappen} geoeffnet={geoeffnet} />
          {!!pakete?.installiert.length && <p className="leise">{installiert}</p>}
        </div>
      )}
      {!gespraech && !!pakete?.installiert.length && (
        <>
          <p>{installiert}</p>
          <p className="leise">{t('entdecken.themen.fertig')}</p>
        </>
      )}
      <OhneZugang />
      {offen.length > 0 && (
        <div className={s.gemerkt} role="alert">
          <h3>{t('entdecken.kennenlernen.eingerichtet.offen')}</h3>
          <ul>
            {offen.map((m) => (
              <li key={m.text}>
                <strong>{mitAnbieter(m.text, m.bei)}</strong>: {m.grund}
              </li>
            ))}
          </ul>
        </div>
      )}
      {nicht.length > 0 && (
        <div className={s.gemerkt} role="alert">
          <h3>{t('entdecken.kennenlernen.eingerichtet.pakete.nicht')}</h3>
          <ul>
            {nicht.map((p) => (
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
  lauf,
  titel,
  Blatt,
  nochmal,
}: FensterProps & { e: KennenlernenEingerichtet; lauf?: KennenlernenLauf; nochmal(): void }) {
  const wartet = lauf?.zustand === 'wartet';
  const zu = () => {
    laufVorbei();
    schliesseKennenlernen('fertig');
  };
  return (
    <>
      <Blatt>
        {titel(ergebnisTitel(e, wartet))}
        {wartet ? <Wartet zu={zu} /> : <p className={s.wozu}>{t('entdecken.kennenlernen.eingerichtet.text')}</p>}
        <Was e={e} pakete={lauf?.ergebnis} geoeffnet={zu} />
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

/** Ohne Internet (#2639): Es geht von selbst weiter; wer nicht warten mag, nimmt eine Datei. */
function Wartet({ zu }: { zu(): void }) {
  return (
    <>
      <p className={s.wozu}>{t('entdecken.kennenlernen.wartet.text')}</p>
      <p>
        <Link to={`/werkbank/pakete/${SAMMEL}`} className="verweis" onClick={zu}>
          {t('entdecken.kennenlernen.wartet.datei')}
        </Link>
      </p>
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
  const wartet = zustand === 'wartet';
  return (
    <section className={s.merkliste} aria-label={t('entdecken.kennenlernen.titel')}>
      {zustand === 'laeuft' && (
        <>
          <h2>{t('entdecken.kennenlernen.laeuft')}</h2>
          <FortschrittAnzeige stand={fortschritt ?? null} />
        </>
      )}
      {(ergebnis || wartet) && <h2>{ergebnis ? ergebnisTitel(ergebnis.eingerichtet, wartet) : t('entdecken.kennenlernen.wartet')}</h2>}
      {wartet && <Wartet zu={laufVorbei} />}
      {ergebnis && <Was e={ergebnis.eingerichtet} pakete={ergebnis} geoeffnet={laufVorbei} gespraech={!!lauf.paket} />}
      {fehler && (
        <>
          <h2>{t('entdecken.kennenlernen.eingerichtet.offen')}</h2>
          <p role="alert">{fehler}</p>
        </>
      )}
      {zustand !== 'laeuft' && (
        <div className={`${s.aktionen} ${s.mehr}`}>
          {(fehler || !!ergebnis?.eingerichtet.offen.length || (!lauf.paket && !!ergebnis?.nicht.length)) && (
            <Knopf
              onClick={() => {
                laufVorbei();
                // Ohne Gespräch steht danach die Karte mit den Themen wieder da.
                if (lauf.paket) oeffneKennenlernen(SEITE_VORSCHLAG);
              }}>
              {t('entdecken.kennenlernen.nochmal')}
            </Knopf>
          )}
          {wartet ? (
            <Knopf onClick={warteNicht}>{t('entdecken.kennenlernen.wartet.nicht')}</Knopf>
          ) : (
            <Knopf onClick={laufVorbei}>{t('entdecken.kennenlernen.liste.erledigt')}</Knopf>
          )}
        </div>
      )}
    </section>
  );
}
