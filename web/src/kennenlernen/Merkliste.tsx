import { useState } from 'react';
import { darfPostAnlegen } from '../../../shared/src/model';
import { PostKnopf } from '../ablage/Post';
import { Knopf, KnopfLink } from '../bausteine';
import { useDaten } from '../daten';
import { t } from '../sprache';
import { entferne, useKennenlernen } from './stand';
import { Weitergaben } from './Weitergaben';
import s from './Kennenlernen.module.css';

/** So viele Punkte je Gruppe stehen ohne Aufklappen auf der Startseite. */
const KURZ = 3;

/** „Fehlt noch“ und „Als Nächstes“ aus dem Kennenlernen (#2521), ruhig auf der Startseite; jeder Punkt lässt sich entfernen. */
export function KennenlernenMerkliste() {
  const { liste, offen } = useKennenlernen(true);
  const [alle, setAlle] = useState(false);
  const darfAblegen = darfPostAnlegen(useDaten().typen.find((x) => x.system === 'post'));
  const punkte = liste.filter((x) => x.art !== 'notiz');
  if (offen) return null;
  if (!punkte.length) return <Weitergaben />;
  const je = (art: string) => punkte.filter((x) => x.art === art);
  const mehr = !alle && (je('fehlt').length > KURZ || je('naechstes').length > KURZ);
  return (
    <>
      <section className={s.merkliste} aria-label={t('entdecken.kennenlernen.liste')}>
        <h2>{t('entdecken.kennenlernen.liste')}</h2>
        {(['fehlt', 'naechstes'] as const).map((art) => {
          const teil = alle ? je(art) : je(art).slice(0, KURZ);
          if (!teil.length) return null;
          return (
            <div key={art}>
              <h3>{t.frei(`entdecken.kennenlernen.art.${art}`)}</h3>
              <ul>
                {teil.map((x) => (
                  <li key={x.paket + (x.von ?? '') + x.schluessel}>
                    <span>{x.text}</span>
                    <span className={s.aktionen}>
                      {/* Papier lässt sich gleich ablegen; Mappen, die nicht entstehen konnten, nicht (#2589). */}
                      {x.schluessel.startsWith('fehlt:') && darfAblegen && <PostKnopf fuer={x.text} />}
                      {x.wohin && (
                        <KnopfLink groesse="klein" to={`/werkbank/${x.wohin}`}>
                          <span className="sr">{x.text}: </span>
                          {t('entdecken.kennenlernen.liste.oeffnen')}
                        </KnopfLink>
                      )}
                      <Knopf groesse="klein" onClick={() => entferne(x.paket, x.schluessel, x.von)}>
                        <span className="sr">{x.text}: </span>
                        {t('entdecken.kennenlernen.liste.erledigt')}
                      </Knopf>
                      {art === 'fehlt' && (
                        <Knopf groesse="klein" onClick={() => entferne(x.paket, x.schluessel, x.von)}>
                          <span className="sr">{x.text}: </span>
                          {t('entdecken.kennenlernen.liste.weg')}
                        </Knopf>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
        {mehr && (
          <div className={s.mehr}>
            <Knopf groesse="klein" onClick={() => setAlle(true)}>
              {t('entdecken.kennenlernen.liste.alle', { anzahl: punkte.length })}
            </Knopf>
          </div>
        )}
      </section>
      <Weitergaben />
    </>
  );
}
