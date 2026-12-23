import { Fenster } from '../bausteine';
import { geheZu } from '../ort';
import { vorEntdecken } from '../profil/rueckweg';
import { t } from '../sprache';
import { Entdecken } from './Entdecken';

/**
 * Ablago entdecken als großes Fenster über der Ablage (#2405), gebaut wie „Mein Konto“ (KontoFenster.tsx, #2198): Die
 * Adresse bleibt /entdecken/…, ein Link öffnet das Fenster direkt, ✕ und Esc führen dorthin zurück, wo man war.
 */
export function EntdeckenFenster({ teile }: { teile: string[] }) {
  return (
    <Fenster titel={t('entdecken.menue')} groesse="gross" klasse="kontofenster" verlauf={false} schliessen={() => geheZu(vorEntdecken())}>
      <div className="kontofenster-inhalt">
        <Entdecken teile={teile} />
      </div>
    </Fenster>
  );
}
