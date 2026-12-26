import { kennenlernText, type Kennenlernen, type ThemaAngabe } from '../../../shared/src/kennenlernen';
import { themenAus, type Durchgang, type Schritt } from '../../../shared/src/kennenlernen-ablauf';
import { antwortText, folgenAus } from '../../../shared/src/kennenlernen-folgen';
import { SEITE_THEMEN, SEITE_VORSCHLAG, vorschlaege, type KennenlernenStand } from '../../../shared/src/kennenlernen-stand';
import { sprache } from '../../../shared/src/sprache';
import { Knopf } from '../bausteine';
import { t } from '../sprache';
import { ort, type Lauf } from './gespraech';
import { Haken } from './Haken';
import { pausiere } from './stand';
import { mitNamen } from './texte';
import { kurz } from './Zettel';
import g from './Kennenlernen.module.css';
import s from './Themen.module.css';

interface Props {
  x: Lauf;
  fragen: Kennenlernen;
  stand: KennenlernenStand;
  titelRef: React.RefObject<HTMLHeadingElement | null>;
}

/** So viele Mappen nennt der Dank, der Rest steht als Zahl dahinter. */
const DANK_MAX = 6;

/** Nach den kurzen Fragen (#2522): Dank, was schon geht, und das Angebot, in Ruhe weiterzureden. */
export function Dank({ x, fragen, stand, titelRef }: Props) {
  const text = (feld: 'titel' | 'text') => mitNamen(kennenlernText(fragen.dank, feld, sprache()), x.d.stand.ich);
  const mappen = vorschlaege(folgenAus(fragen, x.d.stand, sprache())).filter(
    (v) => (v.art === 'mappe' || v.art === 'fehlt') && !stand.ohne?.includes(v.schluessel),
  );
  const beruflich = fragen.fuer === 'beruflich';
  return (
    <>
      <div className={g.ringe} />
      <div className={g.blatt}>
        <p className={g.wo}>{t('entdecken.kennenlernen.geschafft')}</p>
        <h2 ref={titelRef} tabIndex={-1}>
          {text('titel')}
        </h2>
        <p className={g.wozu}>{text('text')}</p>
        {mappen.length > 0 && (
          <div className={g.gemerkt}>
            <h3>{beruflich ? t('entdecken.kennenlernen.vorschlag.titel.beruflich') : t('entdecken.kennenlernen.vorschlag.titel')}</h3>
            <ul className={s.hat}>
              {mappen.slice(0, DANK_MAX).map((v) => (
                <li key={v.schluessel}>
                  <Haken />
                  <span>{v.text}</span>
                </li>
              ))}
            </ul>
            {mappen.length > DANK_MAX && (
              <p className="leise">{t('entdecken.kennenlernen.dank.weitere', { anzahl: mappen.length - DANK_MAX })}</p>
            )}
          </div>
        )}
        <div className={s.angebot}>
          <h3>{beruflich ? t('entdecken.kennenlernen.mehr.titel.beruflich') : t('entdecken.kennenlernen.mehr.titel')}</h3>
          <p>{beruflich ? t('entdecken.kennenlernen.mehr.text.beruflich') : t('entdecken.kennenlernen.mehr.text')}</p>
        </div>
      </div>
      <div className={g.fuss}>
        <Knopf onClick={x.zurueck}>{t('entdecken.kennenlernen.zurueck')}</Knopf>
        <Knopf className={g.vor} onClick={() => x.geheZu(SEITE_VORSCHLAG)}>
          {t('entdecken.kennenlernen.mehr.nein')}
        </Knopf>
        <Knopf art="haupt" onClick={() => x.geheZu(SEITE_THEMEN)}>
          {beruflich ? t('entdecken.kennenlernen.ja.beruflich') : t('entdecken.kennenlernen.ja')}
        </Knopf>
      </div>
    </>
  );
}

/** Was zu einem Thema schon notiert ist; Vertrauliches nur als Hinweis. */
function notiert(d: Durchgang, { thema, seiten }: Thema): string[] {
  const l = [...(thema.kennt ? [antwortText(ohneAllein(d, thema.kennt), d.lies(thema.kennt), sprache())] : []), ...kurz(d, seiten)].filter(
    Boolean,
  );
  return thema.vertraulich && l.length ? [t('entdecken.kennenlernen.thema.vertraulich')] : l;
}
const ohneAllein = (d: Durchgang, k: string) => {
  const f = d.frage(k);
  return f && { ...f, antworten: f.antworten?.filter((a) => !a.allein) };
};

interface Thema {
  thema: ThemaAngabe;
  seiten: Schritt[];
}

/** Die Wahl der Themen: beliebige Reihenfolge, eins genügt, und jedes lässt sich später ergänzen. */
export function Themenwahl({ x, fragen, stand, titelRef }: Props) {
  const themen = themenAus(x.d);
  const beruflich = fragen.fuer === 'beruflich';
  const teile = (['alle', 'ich'] as const).map((teil) => themen.filter((y) => y.thema.teil === teil)).filter((l) => l.length);
  const geteilt = teile.length > 1 && x.d.leute.length > 0;
  return (
    <>
      <div className={g.ringe} />
      <div className={g.blatt}>
        <p className={g.wo}>{t('entdecken.kennenlernen.themen')}</p>
        <h2 ref={titelRef} tabIndex={-1}>
          {beruflich ? t('entdecken.kennenlernen.themen.titel.beruflich') : t('entdecken.kennenlernen.themen.titel')}
        </h2>
        <p className={g.wozu}>{beruflich ? t('entdecken.kennenlernen.themen.text.beruflich') : t('entdecken.kennenlernen.themen.text')}</p>
        {(geteilt ? teile : [themen]).map((l) => (
          <section key={l[0].thema.teil} className={s.themen}>
            {geteilt && <h3>{t.frei(`entdecken.kennenlernen.themen.${l[0].thema.teil}`)}</h3>}
            <ul>
              {l.map((y) => (
                <Karte
                  key={y.thema.schluessel}
                  y={y}
                  d={x.d}
                  gesehen={!!stand.themen?.includes(y.thema.schluessel)}
                  los={() => x.geheZu(ort(y.seiten[0]))}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>
      <div className={g.fuss}>
        <Knopf onClick={x.zurueck}>{t('entdecken.kennenlernen.zurueck')}</Knopf>
        <Knopf onClick={pausiere}>{t('entdecken.kennenlernen.spaeter-weiter')}</Knopf>
        <Knopf art="haupt" className={g.vor} onClick={() => x.geheZu(SEITE_VORSCHLAG)}>
          {t('entdecken.kennenlernen.themen.fertig')}
        </Knopf>
      </div>
    </>
  );
}

function Karte({ y, d, gesehen, los }: { y: Thema; d: Durchgang; gesehen: boolean; los(): void }) {
  const { thema, seiten } = y;
  const da = notiert(d, y);
  const titel = kennenlernText(thema, 'titel', sprache());
  const minuten = thema.minuten ?? Math.max(1, Math.round(seiten.length * 0.6));
  const text = gesehen ? t('entdecken.kennenlernen.thema.nichts') : kennenlernText(thema, 'kurz', sprache());
  return (
    <li className={s.karte}>
      <div className={s.kopf}>
        <strong>{titel}</strong>
        {!gesehen && <span className="leise">{t('entdecken.kennenlernen.thema.dauer', { anzahl: minuten })}</span>}
      </div>
      {da.length ? (
        <ul className={s.hat}>
          {da.map((z) => (
            <li key={z}>
              <Haken />
              <span>{z}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="leise">{text}</p>
      )}
      <Knopf groesse="klein" onClick={los}>
        <span className="sr">{titel}: </span>
        {gesehen ? t('entdecken.kennenlernen.thema.ergaenzen') : t('entdecken.kennenlernen.thema.los')}
      </Knopf>
    </li>
  );
}
