import { useEffect, useRef } from 'react';
import { Fenster } from '../bausteine';
import { geheZu } from '../ort';
import { t } from '../sprache';
import { Profil } from './Profil';
import { letzteAblage } from './rueckweg';

/**
 * Mein Konto als großes Fenster über der Ablage (#2198): Die Ablage bleibt verschwommen darunter stehen, ✕ oben rechts und
 * Esc schließen es und führen zurück an die Stelle der Ablage, an der man war (#1302). Am Handy füllt es den Bildschirm.
 *
 * Die Adresse bleibt /profil/…: Jeder Schritt im Konto ist ein Eintrag im Verlauf, die Zurück-Taste geht ihn zurück und
 * schließt das Fenster, sobald sie wieder in der Ablage ankommt. Ein Link auf /profil/… öffnet das Fenster direkt.
 */
/** Der Rundgang „Mein Konto“ zeigt auf das ✕ (früher „Zurück zur Ablage“). */
const SCHLIESSEN = { anker: 'konto.zurueck' } as const;

export function KontoFenster({ teile }: { teile: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  // Das ✕ kommt aus basis-app; den Anker für den Rundgang setzt Ablago selbst.
  useEffect(() => {
    ref.current?.closest('dialog')?.querySelector('.ba-dialog__close')?.setAttribute('data-anker', SCHLIESSEN.anker);
  }, []);
  return (
    <Fenster
      titel={t('oberflaeche.app.mein-konto')}
      groesse="gross"
      klasse="kontofenster"
      verlauf={false}
      schliessen={() => geheZu(letzteAblage())}>
      <div ref={ref} className="kontofenster-inhalt">
        <Profil teile={teile} />
      </div>
    </Fenster>
  );
}
