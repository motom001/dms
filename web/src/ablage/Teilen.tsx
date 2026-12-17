import { useEffect, useState } from 'react';
import { MAX_DATEIGROESSE } from '../../../shared/src/model';
import { Knopf, KnopfLink } from '../bausteine';
import { t } from '../sprache';
import { neuePost } from './NeuePost';
import { geteilteDateien, vergessen } from './teilen-speicher';
import s from './Teilen.module.css';

/**
 * Teilen → Ablago (#2002): Seite nach dem Teilen aus einer anderen App. Der Service Worker (`/teilen-sw.js`) hat die
 * Dateien im Speicher des Browsers abgelegt; hier sieht die angemeldete Person, was ankam, und legt es mit einem Tipp
 * in „Neue Post“. Erst dieser Tipp lädt hoch – auf demselben Weg wie „+ Neu → Post“ (doppelte Dateien, Größe, Recht).
 * So kann eine fremde Seite, die ein Formular an /teilen schickt, nichts ungefragt ablegen.
 */

export function Teilen() {
  const [dateien, setDateien] = useState<File[] | null>(null);
  const fehler = new URLSearchParams(location.search).has('fehler');
  useEffect(() => {
    geteilteDateien()
      .then(setDateien)
      .catch(() => setDateien([]));
  }, []);

  if (!dateien) return <p className={`leise ${s.seite}`}>{t('ablage.teilen.lade')}</p>;
  if (!dateien.length)
    return (
      <div className={`einspaltig schmal ${s.seite}`}>
        <div className="blatt" data-anker="teilen.leer">
          <h1 className="h3">{t('ablage.teilen.titel')}</h1>
          <p>{fehler ? t('ablage.teilen.fehler') : t('ablage.teilen.nichts')}</p>
          <div className="knoepfe">
            <KnopfLink to="/ablage">{t('ablage.teilen.zur-ablage')}</KnopfLink>
          </div>
        </div>
      </div>
    );
  const zuGross = dateien.filter((f) => f.size > MAX_DATEIGROESSE).length;
  return (
    <div className={`einspaltig schmal ${s.seite}`}>
      <div className="blatt" data-anker="teilen.seite">
        <h1 className="h3">{t('ablage.teilen.titel')}</h1>
        <p>{t('ablage.teilen.angekommen', { anzahl: dateien.length })}</p>
        <ul className={s.liste}>
          {dateien.map((f, i) => (
            <li key={i}>{f.name}</li>
          ))}
        </ul>
        {zuGross > 0 && <p className="leise">{t('ablage.teilen.zu-gross', { anzahl: zuGross })}</p>}
        <div className="knoepfe">
          <Knopf
            art="haupt"
            onClick={async () => {
              const alle = dateien;
              await vergessen();
              setDateien([]);
              // Wie „+ Neu → Post“: prüft doppelte Dateien, legt an und öffnet die neue Post.
              neuePost(alle);
            }}>
            {t('ablage.teilen.ablegen')}
          </Knopf>
          <Knopf
            onClick={async () => {
              await vergessen();
              setDateien([]);
            }}>
            {t('ablage.teilen.verwerfen')}
          </Knopf>
        </div>
        <p className="leise klein">{t('ablage.teilen.warum')}</p>
      </div>
    </div>
  );
}
