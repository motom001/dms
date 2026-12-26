import { SEITE_THEMEN } from '../../../shared/src/kennenlernen-stand';
import { Knopf } from '../bausteine';
import { geheZu } from '../ort';
import { vorEntdecken } from '../profil/rueckweg';
import { t } from '../sprache';
import { oeffneKennenlernen, useKennenlernen } from './stand';
import s from './Themen.module.css';

/** Der bleibende Weg zurück ins Gespräch (#2522): im Fenster „Ablago entdecken“, auch wenn das Angebot ausgeblendet ist. */
export function KennenlernenImEntdecken() {
  const { gespraech } = useKennenlernen();
  if (!gespraech) return null;
  const { fragen, stand } = gespraech;
  const fertig = stand.zustand === 'fertig';
  if (fertig && !fragen.themen?.length) return null;
  const los = () => {
    // Erst dieses Fenster schließen, dann das Gespräch öffnen.
    geheZu(vorEntdecken());
    oeffneKennenlernen(fertig ? SEITE_THEMEN : undefined);
  };
  return (
    <section className={s.entdecken}>
      <p>{fragen.fuer === 'beruflich' ? t('entdecken.kennenlernen.immer.beruflich') : t('entdecken.kennenlernen.immer')}</p>
      <Knopf onClick={los}>
        {fertig
          ? t('entdecken.kennenlernen.nachtrag.knopf')
          : stand.seite
            ? t('entdecken.kennenlernen.weitermachen.knopf')
            : t('entdecken.kennenlernen.angebot.knopf')}
      </Knopf>
    </section>
  );
}
