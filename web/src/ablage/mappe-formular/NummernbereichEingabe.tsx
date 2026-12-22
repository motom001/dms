import { useEffect, useState, type ReactNode } from 'react';
import { schreibeNummernbereich } from '../../../../shared/src/nummernbereich';
import { werkbankApi, type NummernkreisWahl } from '../../api/werkbank';
import { Feld, type FeldProps } from '../../bausteine';
import { t } from '../../sprache';

/** Eingabe zerlegen – auch, solange erst eine der beiden Nummern eingetippt ist. */
function teile(wert: string) {
  const [kreis = '', von = '', bis = ''] = wert.trim().split(/\s+/);
  return { kreis, von, bis };
}

/**
 * „Archivnummern“ am Ablageort (#2283): Nummernkreis wählen, dazu erste und letzte Nummer – ohne Nummern gehört der ganze
 * Kreis hierher. Gespeichert als ein Text (shared/src/nummernbereich.ts).
 */
export function NummernbereichEingabe({
  rahmen,
  wert,
  setze,
  unter,
}: {
  rahmen: Omit<FeldProps, 'children'>;
  wert: string;
  setze(v: string): void;
  unter: ReactNode;
}) {
  const [kreise, setKreise] = useState<NummernkreisWahl[] | null>(null);
  const [x, setX] = useState(() => teile(wert));
  useEffect(() => {
    let aktuell = true;
    werkbankApi.nummernkreisAuswahl().then(
      (l) => aktuell && setKreise(l),
      () => aktuell && setKreise([]),
    );
    return () => {
      aktuell = false;
    };
  }, []);
  // Von außen geändert (Verwerfen, Vorschlag): neu zerlegen; die eigene Eingabe bleibt, wie sie getippt ist.
  useEffect(() => {
    setX((y) => (schreibeNummernbereich(y) === wert ? y : teile(wert)));
  }, [wert]);
  const aendere = (neu: Partial<typeof x>) => {
    const y = { ...x, ...neu };
    setX(y);
    setze(schreibeNummernbereich(y));
  };
  const kreis = kreise?.find((k) => k.schluessel === x.kreis);
  return (
    <Feld {...rahmen}>
      {(v) => (
        <>
          <div className="nummernbereich">
            <select
              {...v}
              value={x.kreis}
              onChange={(e) => aendere(e.target.value ? { kreis: e.target.value } : { kreis: '', von: '', bis: '' })}>
              <option value="">{t('ablage.nummernbereich.keine')}</option>
              {x.kreis && !kreis && <option value={x.kreis}>{x.kreis}</option>}
              {kreise?.map((k) => (
                <option key={k.schluessel} value={k.schluessel}>
                  {k.name}
                </option>
              ))}
            </select>
            {x.kreis &&
              (['von', 'bis'] as const).map((k) => (
                <input
                  key={k}
                  aria-label={t(`ablage.nummernbereich.${k}`)}
                  aria-invalid={v['aria-invalid']}
                  placeholder={t(`ablage.nummernbereich.${k}`)}
                  value={x[k]}
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  onChange={(e) => aendere({ [k]: e.target.value })}
                />
              ))}
          </div>
          {x.kreis && (
            <p className="leise klein">
              {x.von || x.bis ? '' : `${t('ablage.nummernbereich.ganzer-kreis')} `}
              {kreis ? t('ablage.nummernbereich.naechste', { nummer: kreis.naechste }) : ''}
            </p>
          )}
          {unter}
        </>
      )}
    </Feld>
  );
}
