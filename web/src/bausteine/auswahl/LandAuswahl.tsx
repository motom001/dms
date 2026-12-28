import { useMemo } from 'react';
import { andereLandnamen, laenderNamen } from '../../../../shared/src/laender';
import { t } from '../../sprache';
import { beschriftungVon } from '../feld/Feld';
import { Auswahl } from './Auswahl';

/**
 * Land wählen (#2616), in der Einrichtung und unter „Sprache und Region“: tippen statt blättern. Das Feld zeigt das gewählte
 * Land und findet jedes unter seinem Namen in der eingestellten Sprache, auf Englisch und in den Landessprachen –
 * „Deutschland“ wie „Germany“. Steht in einem `Feld` mit derselben `id`, nach dessen Beschriftung es sich nennt.
 */
export function LandAuswahl({ id, wert, setze }: { id: string; wert: string; setze(land: string): void }) {
  const gruppen = useMemo(
    () => [{ items: Object.entries(laenderNamen()).map(([k, name]) => ({ id: k, label: name, keywords: andereLandnamen(k) })) }],
    [],
  );
  return (
    <Auswahl
      id={id}
      className="land-auswahl"
      beschriftung={t('werkbank.region.land')}
      labelledBy={beschriftungVon(id)}
      platzhalter={t('oberflaeche.auswahl.land')}
      nichts={t('oberflaeche.auswahl.land.nichts')}
      gruppen={gruppen}
      value={wert}
      showValue
      waehle={(e) => {
        if (e.id !== wert) setze(e.id);
      }}
    />
  );
}
