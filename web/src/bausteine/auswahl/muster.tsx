import { useState } from 'react';
import { t } from '../../sprache';
import { Auswahl } from './Auswahl';
import s from '../muster.module.css';

/** Auswahl auf der Musterseite (#2206): Ansichten mit Gruppen, Einrückung und Vorschlägen; Organisation mit „+ … anlegen“. */
export function AuswahlMuster() {
  const [ansicht, setAnsicht] = useState('vertraege');
  const [org, setOrg] = useState<string>();
  const [neu, setNeu] = useState<string[]>([]);
  const orgs = [t('oberflaeche.muster.auswahl.org1'), t('oberflaeche.muster.auswahl.org2'), ...neu];
  return (
    <div className={s.raster}>
      <div className={s.karte} data-zustand="auswahl-liste">
        <Auswahl
          inline
          beschriftung={t('oberflaeche.muster.auswahl.ansicht')}
          value={ansicht}
          waehle={(e) => setAnsicht(e.id)}
          vorschlaege={[{ id: 'fahrzeuge', label: t('oberflaeche.muster.auswahl.fahrzeuge') }]}
          gruppen={[
            {
              title: t('oberflaeche.muster.auswahl.ablage'),
              items: [
                { id: 'vertraege', label: t('oberflaeche.muster.auswahl.vertraege') },
                { id: 'versicherungen', label: t('oberflaeche.muster.auswahl.versicherungen'), depth: 1 },
                { id: 'fahrzeuge', label: t('oberflaeche.muster.auswahl.fahrzeuge') },
              ],
            },
          ]}
        />
      </div>
      <div className={s.karte} data-zustand="auswahl-anlegen">
        <p>{t('oberflaeche.muster.auswahl.gewaehlt', { name: org ?? '–' })}</p>
        <Auswahl
          beschriftung={t('oberflaeche.muster.auswahl.organisation')}
          value={org}
          waehle={(e) => setOrg(e.label)}
          onCreate={(text) => {
            setNeu([...neu, text]);
            setOrg(text);
          }}
          gruppen={[{ title: t('oberflaeche.muster.auswahl.organisationen'), items: orgs.map((name) => ({ id: name, label: name })) }]}
        />
      </div>
    </div>
  );
}
