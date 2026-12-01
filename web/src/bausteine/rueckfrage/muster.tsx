import type { ReactNode } from 'react';
import { t } from '../../sprache';
import { GrundWahl } from './Loeschgrund';
import { RueckfrageVorschau } from './Rueckfrage';
import s from '../muster.module.css';

/**
 * Rückfrage auf der Musterseite (#1825): jede Form einmal, stehend ohne Fenster (`RueckfrageVorschau`) – bei Gefahr
 * mit rot gefülltem Bestätigungsknopf, ohne Gefahr blau, mit Wort zum Eintippen, mit Grund fürs Löschprotokoll und
 * als reiner Hinweis mit einem Knopf. Die Rauchtests fotografieren diesen Bereich (web/rauchtest/muster.mjs).
 */

function Karte({ zustand, titel, children }: { zustand: string; titel: string; children: ReactNode }) {
  return (
    <div className={s.karte} data-zustand={`rueckfrage-${zustand}`}>
      <h3 className={s.zustand}>{titel}</h3>
      {children}
    </div>
  );
}

export function RueckfrageMuster() {
  const gefahr = {
    titel: t('oberflaeche.muster.knopf.frage.titel'),
    text: t('oberflaeche.muster.knopf.frage.text'),
    ja: t('oberflaeche.muster.knopf.art.gefahr'),
    gefahr: true,
  };
  return (
    <div className={s.raster}>
      <Karte zustand="gefahr" titel={t('oberflaeche.muster.rueckfrage.gefahr')}>
        <RueckfrageVorschau r={gefahr} />
      </Karte>
      <Karte zustand="normal" titel={t('oberflaeche.muster.rueckfrage.normal')}>
        <RueckfrageVorschau
          r={{
            titel: t('oberflaeche.muster.rueckfrage.normal.titel'),
            text: t('oberflaeche.muster.rueckfrage.normal.text'),
            ja: t('oberflaeche.muster.rueckfrage.normal.ja'),
          }}
        />
      </Karte>
      <Karte zustand="eintippen" titel={t('oberflaeche.muster.rueckfrage.eintippen')}>
        <RueckfrageVorschau
          r={{
            titel: t('oberflaeche.muster.rueckfrage.eintippen.titel'),
            text: t('oberflaeche.muster.rueckfrage.eintippen.text'),
            ja: t('oberflaeche.muster.rueckfrage.eintippen.ja'),
            gefahr: true,
            bestaetigeMit: t('oberflaeche.muster.rueckfrage.eintippen.wort'),
          }}
        />
      </Karte>
      <Karte zustand="grund" titel={t('oberflaeche.muster.rueckfrage.grund')}>
        <RueckfrageVorschau
          r={{
            ...gefahr,
            text: (
              <>
                <p>{gefahr.text}</p>
                <GrundWahl wahl={{ grund: 'nicht_noetig', text: '' }} />
              </>
            ),
          }}
        />
      </Karte>
      <Karte zustand="hinweis" titel={t('oberflaeche.muster.rueckfrage.hinweis')}>
        <RueckfrageVorschau
          r={{
            titel: t('oberflaeche.muster.rueckfrage.hinweis.titel'),
            text: t('oberflaeche.muster.rueckfrage.hinweis.text'),
            ja: t('oberflaeche.rueckfrage.verstanden'),
            nurHinweis: true,
          }}
        />
      </Karte>
    </div>
  );
}
