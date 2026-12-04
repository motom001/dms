import { feldLabel } from '../../../../shared/src/beschriftung';
import type { DannAuskunft } from '../../../../shared/src/automatisierung';
import type { Feld as FeldDef, Mappentyp } from '../../../../shared/src/model';
import { Feld } from '../../bausteine';
import { t } from '../../sprache';

/**
 * Dann-Karte „Auskunftsanfrage melden“ (#669): melden oder zurückziehen, dazu das Verweisfeld der Person, das Datumsfeld
 * des Eingangs (leer = heute) und das Feld des Kanals. Was zurückkommt, steht als Wenn-Karte „Zustand einer Auskunft
 * geändert“ bereit.
 */
function FeldWahl({
  beschriftung,
  felder,
  wert,
  leer,
  setze,
}: {
  beschriftung: string;
  felder: FeldDef[];
  wert: string | null | undefined;
  leer: string;
  setze: (v: string) => void;
}) {
  return (
    <Feld beschriftung={beschriftung}>
      <select value={wert ?? ''} onChange={(x) => setze(x.target.value)}>
        <option value="">{leer}</option>
        {felder.map((f) => (
          <option key={f.key} value={f.key}>
            {feldLabel(f)}
          </option>
        ))}
      </select>
    </Feld>
  );
}

export function AuskunftKarte({ karte, typ, setze }: { karte: DannAuskunft; typ: Mappentyp | null; setze: (k: DannAuskunft) => void }) {
  const felder = typ?.felder ?? [];
  const ohne = (k: 'eingang' | 'kanal', v: string): DannAuskunft => {
    const neu = { ...karte, [k]: v };
    if (!v) delete neu[k];
    return neu;
  };
  return (
    <div className="karte offen stapel">
      {!typ && <p className="fehlertext klein">{t('automatisierung.ui.karte.dann.auskunft.ohne-typ')}</p>}
      <Feld beschriftung={t('automatisierung.ui.karte.dann.auskunft.was')}>
        <select
          value={karte.was}
          onChange={(x) => setze({ ...karte, was: x.target.value === 'zurueckziehen' ? 'zurueckziehen' : 'melden' })}>
          <option value="melden">{t('automatisierung.ui.karte.dann.auskunft.was.melden')}</option>
          <option value="zurueckziehen">{t('automatisierung.ui.karte.dann.auskunft.was.zurueckziehen')}</option>
        </select>
      </Feld>
      <FeldWahl
        beschriftung={t('automatisierung.ui.karte.dann.auskunft.person')}
        felder={felder.filter((f) => f.typ === 'referenz')}
        wert={karte.person}
        leer={t('automatisierung.ui.karte.dann.auskunft.person.waehlen')}
        setze={(v) => setze({ ...karte, person: v })}
      />
      {karte.was === 'melden' && (
        <>
          <FeldWahl
            beschriftung={t('automatisierung.ui.karte.dann.auskunft.eingang')}
            felder={felder.filter((f) => f.typ === 'datum')}
            wert={karte.eingang}
            leer={t('automatisierung.ui.karte.dann.auskunft.eingang.heute')}
            setze={(v) => setze(ohne('eingang', v))}
          />
          <FeldWahl
            beschriftung={t('automatisierung.ui.karte.dann.auskunft.kanal')}
            felder={felder.filter((f) => f.typ !== 'passwort' && f.typ !== 'tabelle')}
            wert={karte.kanal}
            leer={t('automatisierung.ui.karte.dann.auskunft.kanal.ohne')}
            setze={(v) => setze(ohne('kanal', v))}
          />
        </>
      )}
      <p className="leise klein">{t.frei(`automatisierung.ui.karte.dann.auskunft.text.${karte.was}`)}</p>
    </div>
  );
}
