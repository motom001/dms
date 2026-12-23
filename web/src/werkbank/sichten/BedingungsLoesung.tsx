import type { Mappentyp } from '../../../../shared/src/model';
import {
  bedingungsLoesung,
  berichtigteBedingung,
  beschreibeBedingung,
  type Bedingung,
  type Feldbedingung,
} from '../../../../shared/src/sichten';
import { Knopf } from '../../bausteine';
import { t } from '../../sprache';

/** Unter einer Bedingung, die nicht passt (#2386): Grund und Lösungsweg, bei eindeutigen Fällen ein Knopf, der es behebt. */
export function BedingungsLoesung({ b, typen, setze }: { b: Bedingung; typen: Mappentyp[]; setze: (b: Feldbedingung) => void }) {
  const weg = bedingungsLoesung(b, typen);
  if (!weg) return null;
  const neu = berichtigteBedingung(b, typen);
  return (
    <>
      <p className="klein">{weg}</p>
      {neu && (
        <div className="knoepfe">
          <Knopf groesse="klein" onClick={() => setze(neu)}>
            {t('werkbank.sichten.loesung.umstellen', { bedingung: beschreibeBedingung(neu, typen) })}
          </Knopf>
        </div>
      )}
    </>
  );
}
