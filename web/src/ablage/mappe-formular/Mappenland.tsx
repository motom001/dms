import { useState } from 'react';
import { laenderZurWahl } from '../../../../shared/src/laenderteile';
import { landname } from '../../../../shared/src/laender';
import type { Mappentyp } from '../../../../shared/src/model';
import { mappenApi, type MappeDetails } from '../../api/mappen';
import { Feld } from '../../bausteine';
import { t } from '../../sprache';

/**
 * Land einer Mappe (#2641) im Kopf, z. B. am Motorrad, das in Österreich zugelassen ist. Es steht nur da, wenn es etwas zu
 * wählen gibt oder die Mappe zu einem anderen Land gehört als die Ablage.
 */
export function Mappenland({ typ, details, neuLaden }: { typ: Mappentyp; details: MappeDetails; neuLaden: () => Promise<void> }) {
  const { mappe, rechte } = details;
  const [fehler, setFehler] = useState('');
  const [laeuft, setLaeuft] = useState(false);
  const wahl = laenderZurWahl(typ.laender, mappe.land);
  if (!wahl.length) return null;
  const land = mappe.land ?? typ.laender?.ablage ?? '';
  const setze = async (neu: string) => {
    setFehler('');
    setLaeuft(true);
    try {
      await mappenApi.land(mappe.id, neu);
      await neuLaden();
    } catch (f) {
      setFehler((f as Error).message);
    } finally {
      setLaeuft(false);
    }
  };
  return (
    <div>
      <dt>{t('ablage.mappeformular.land')}</dt>
      <dd>
        {rechte?.U === false ? (
          landname(land)
        ) : (
          <Feld beschriftung={t('ablage.mappeformular.land')} beschriftungVerbergen fehler={fehler}>
            <select
              title={t('ablage.mappeformular.land.titel')}
              value={land}
              disabled={laeuft}
              onChange={(e) => void setze(e.target.value)}>
              {wahl.map((x) => (
                <option key={x} value={x}>
                  {landname(x)}
                </option>
              ))}
            </select>
          </Feld>
        )}
      </dd>
    </div>
  );
}
