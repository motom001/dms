import { useState } from 'react';
import { rollenWert } from '../../api/aufgaben';
import { Feld } from '../../bausteine';
import { t } from '../../sprache';
import { BenutzerWahl } from '../Aufgaben';

/**
 * Rolle löschen (#2244): wer ihre offenen Aufgaben und ihre neue Post bekommt – eine Person oder eine andere Rolle. Die Wahl
 * steht in `wahl` (wie der Grund fürs Löschprotokoll), weil die Rückfrage nur Ja oder Nein zurückgibt.
 */
export function Nachfolge({ rolle, offen, wahl }: { rolle: string; offen: { aufgaben: number; post: number }; wahl: { an: string } }) {
  const [an, setAn] = useState(wahl.an);
  return (
    <>
      <p>
        {[
          offen.aufgaben > 0 && t('ablage.rolle-loeschen.aufgaben', { anzahl: offen.aufgaben }),
          offen.post > 0 && t('ablage.rolle-loeschen.post', { anzahl: offen.post }),
        ]
          .filter(Boolean)
          .join(' ')}
      </p>
      <Feld beschriftung={t('ablage.rolle-loeschen.an')} optional hinweis={t('ablage.rolle-loeschen.hinweis')}>
        {(v) => (
          <BenutzerWahl
            id={v.id}
            label={t('ablage.rolle-loeschen.an')}
            wert={an}
            setze={(x) => {
              setAn(x);
              wahl.an = x;
            }}
            ohne={rollenWert(rolle)}
            rollen
          />
        )}
      </Feld>
    </>
  );
}
