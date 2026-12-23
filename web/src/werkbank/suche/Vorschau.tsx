import type { ReactNode } from 'react';
import { HILFE } from '../../../../shared/src/hilfe';
import { markiere } from '../../../../shared/src/listensuche';
import { Hervorgehoben, Knopf } from '../../bausteine';
import { HilfeVerweis } from '../../Hilfe';
import { t } from '../../sprache';
import { Symbol } from '../../Symbol';
import { Wert } from './Detailteile';
import s from './Detailsuche.module.css';
import type { Treffer } from './detailtreffer';

/** So viele Nachbarfelder nennt die Vorschau. */
const FELDER_ZEIGEN = 8;

function Angabe({ name, children }: { name: string; children: ReactNode }) {
  return (
    <>
      <dt>{name}</dt>
      <dd>{children}</dd>
    </>
  );
}

function Felder({ felder }: { felder: readonly string[] }) {
  return <>{felder.slice(0, FELDER_ZEIGEN).join(', ') + (felder.length > FELDER_ZEIGEN ? ' …' : '')}</>;
}

/**
 * Vorschau des gewählten Treffers (#2409): Pfad, Erklärung, aktueller Wert, was daneben steht, die Handbuchseite und
 * „Hinspringen“. Ändern lässt sich hier nichts – das geschieht auf der Seite selbst. Am Handy ein eigener Schritt mit
 * dem Weg zurück zur Liste (`zurueck`).
 */
export function Vorschau({
  treffer: x,
  marken,
  hin,
  zurueck,
}: {
  treffer: Treffer;
  marken: readonly string[];
  hin(): void;
  zurueck?: { anzahl: number; los(): void };
}) {
  return (
    <div className={s.vorschau}>
      {zurueck && (
        <Knopf art="eigen" className={s.zurueck} onClick={zurueck.los}>
          <Symbol name="pfeil-links" /> {t('werkbank.detailsuche.zurueck', { anzahl: zurueck.anzahl })}
        </Knopf>
      )}
      <p className="leise">{x.weg.length ? x.weg.join(' › ') : x.art}</p>
      <h2 className={s.titel}>{x.name}</h2>
      {x.text && (
        <p className={s.erklaerung}>
          <Hervorgehoben teile={markiere(x.text, marken)} text={x.text} />
        </p>
      )}
      <dl className={s.angaben}>
        {x.istFeld && (
          <Angabe name={t('werkbank.detailsuche.jetzt')}>
            {x.wert === undefined ? <span className="leise">{t('werkbank.detailsuche.leer')}</span> : <Wert x={x} />}
          </Angabe>
        )}
        {x.felder.length > 0 && (
          <Angabe name={x.istFeld ? t('werkbank.detailsuche.daneben') : t('werkbank.detailsuche.enthaelt')}>
            <Felder felder={x.felder} />
          </Angabe>
        )}
        {x.hilfe && (
          <Angabe name={t('werkbank.detailsuche.gruppe.handbuch')}>
            <HilfeVerweis ort={x.hilfe}>{HILFE[x.hilfe].titel}</HilfeVerweis>
          </Angabe>
        )}
      </dl>
      <Knopf art="haupt" className={s.hin} onClick={hin}>
        {x.handbuch ? (
          <>
            {t('werkbank.detailsuche.handbuch-oeffnen')} <Symbol name="extern" />
            <span className="sr"> ({t('werkbank.detailsuche.neuer-tab')})</span>
          </>
        ) : (
          <>
            {t('werkbank.detailsuche.hin')} {!zurueck && <span aria-hidden="true">↵</span>}
          </>
        )}
      </Knopf>
    </div>
  );
}
