import { useState, type ReactNode } from 'react';
import { t } from '../../sprache';
import { Etikett } from '../etikett/Etikett';
import { Umschalter } from './Umschalter';
import s from '../muster.module.css';

/** Umschalter auf der Musterseite (#1002): zwei Wahlen wie über dem Feld der Startseite, drei Wahlen wie bei einer Ansicht,
 * lange Wahlen wie bei „Wohin gehört das?“ (#1217), am Handy untereinander. */

function Karte({ zustand, titel, children }: { zustand: string; titel: string; children: ReactNode }) {
  return (
    <div className={s.karte} data-zustand={zustand}>
      <h3 className={s.zustand}>{titel}</h3>
      {children}
    </div>
  );
}

export function UmschalterMuster() {
  const [zwei, setZwei] = useState<'fragen' | 'suchen'>('fragen');
  const [drei, setDrei] = useState<'liste' | 'monat' | 'jahr'>('monat');
  const [gross, setGross] = useState<'fragen' | 'suchen' | 'liste'>('suchen');
  const [lang, setLang] = useState<'neu' | 'vorhanden' | 'erledigen'>('neu');
  return (
    <div className={s.raster}>
      <Karte zustand="umschalter-zwei" titel={t('oberflaeche.muster.umschalter.zwei')}>
        <Umschalter
          wert={zwei}
          setze={setZwei}
          beschriftung={t('oberflaeche.muster.umschalter.zwei.beschriftung')}
          wahlen={[
            { wert: 'fragen', text: t('oberflaeche.muster.umschalter.fragen') },
            { wert: 'suchen', text: t('oberflaeche.muster.umschalter.suchen') },
          ]}
        />
      </Karte>
      <Karte zustand="umschalter-drei" titel={t('oberflaeche.muster.umschalter.drei')}>
        <Umschalter
          wert={drei}
          setze={setDrei}
          beschriftung={t('oberflaeche.muster.umschalter.drei.beschriftung')}
          wahlen={[
            { wert: 'liste', text: t('oberflaeche.muster.umschalter.liste') },
            { wert: 'monat', text: t('oberflaeche.muster.umschalter.monat') },
            { wert: 'jahr', text: t('oberflaeche.muster.umschalter.jahr') },
          ]}
        />
      </Karte>
      <Karte zustand="umschalter-lang" titel={t('oberflaeche.muster.umschalter.lang')}>
        <Umschalter
          wert={lang}
          setze={setLang}
          beschriftung={t('oberflaeche.muster.umschalter.lang.beschriftung')}
          schmalUntereinander
          wahlen={[
            { wert: 'neu', text: t('oberflaeche.muster.umschalter.neu') },
            { wert: 'vorhanden', text: t('oberflaeche.muster.umschalter.vorhanden') },
            { wert: 'erledigen', text: t('oberflaeche.muster.umschalter.erledigen') },
          ]}
        />
      </Karte>
      <Karte zustand="umschalter-gross" titel={t('oberflaeche.muster.umschalter.gross')}>
        <Umschalter
          wert={gross}
          setze={setGross}
          beschriftung={t('oberflaeche.muster.umschalter.gross')}
          schmalUntereinander
          gross
          wahlen={[
            { wert: 'fragen', text: t('oberflaeche.muster.umschalter.fragen') },
            {
              wert: 'suchen',
              text: t('oberflaeche.muster.umschalter.suchen'),
              zusatz: <Etikett klein>{t('werkbank.darf.empfohlen')}</Etikett>,
            },
            { wert: 'liste', text: t('oberflaeche.muster.umschalter.liste'), gesperrt: true },
          ]}
        />
      </Karte>
    </div>
  );
}
