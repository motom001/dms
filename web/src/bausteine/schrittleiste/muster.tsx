import { useState, type ReactNode } from 'react';
import { t } from '../../sprache';
import { Knopf } from '../knopf/Knopf';
import { Knopfleiste } from './Knopfleiste';
import { Schrittleiste } from './Schrittleiste';
import s from '../muster.module.css';

/** Schrittleiste auf der Musterseite (#1515): mitten im Ablauf (erster Schritt erledigt, dritter gesperrt) und am Anfang. */

function Karte({ zustand, titel, children }: { zustand: string; titel: string; children: ReactNode }) {
  return (
    <div className={s.karte} data-zustand={`schrittleiste-${zustand}`}>
      <h3 className={s.zustand}>{titel}</h3>
      {children}
    </div>
  );
}

export function SchrittleisteMuster() {
  const schritte = [
    t('oberflaeche.muster.schrittleiste.paket'),
    t('oberflaeche.muster.schrittleiste.rechte'),
    t('oberflaeche.muster.schrittleiste.automatisierungen'),
  ];
  const [aktiv, setAktiv] = useState(1);
  return (
    <div className={s.raster}>
      <Karte zustand="mitte" titel={t('oberflaeche.muster.schrittleiste.mitte')}>
        <Schrittleiste
          schritte={schritte}
          aktiv={aktiv}
          klick={(i) => (i < aktiv ? () => setAktiv(i) : null)}
          gesperrt={(i) => (i > aktiv ? t('oberflaeche.muster.schrittleiste.grund') : null)}
        />
        <Knopfleiste fehlt={[t('oberflaeche.muster.schrittleiste.grund')]}>
          <Knopf gesperrt={aktiv === 0} onClick={() => setAktiv(aktiv - 1)}>
            {t('oberflaeche.muster.schrittleiste.zurueck')}
          </Knopf>
          <Knopf art="haupt" gesperrt>
            {t('oberflaeche.muster.schrittleiste.weiter')}
          </Knopf>
        </Knopfleiste>
      </Karte>
      <Karte zustand="anfang" titel={t('oberflaeche.muster.schrittleiste.anfang')}>
        <Schrittleiste schritte={schritte} aktiv={0} gesperrt={() => t('oberflaeche.muster.schrittleiste.grund')} />
      </Karte>
    </div>
  );
}
