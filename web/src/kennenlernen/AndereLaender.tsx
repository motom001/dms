import { useId, useState } from 'react';
import { landname } from '../../../shared/src/laender';
import { beiWem, type Folgen } from '../../../shared/src/kennenlernen-folgen';
import { andereLaender, type KennenlernenPakete } from '../../../shared/src/kennenlernen-pakete';
import type { KennenlernenStand } from '../../../shared/src/kennenlernen-stand';
import { Aufklapper, Feld } from '../bausteine';
import { t } from '../sprache';
import { mitAnbieter } from './Mappen';
import { setzeLand } from './stand';
import s from './Kennenlernen.module.css';

interface Props {
  folgen: Folgen;
  stand: KennenlernenStand;
  /** Schlüssel, die es schon gibt: Bei denen steht das Land an der Mappe. */
  da: readonly string[];
  wissen: KennenlernenPakete | null;
}

/** „Ist etwas davon in einem anderen Land?“ (#2641): nur für Mappen, zu denen es den Teil eines anderen Landes gibt. */
export function AndereLaender({ folgen, stand, da, wissen }: Props) {
  const { ohne = [], laender = {} } = stand;
  const [offen, setOffen] = useState(Object.keys(laender).length > 0);
  const id = useId();
  if (!wissen) return null;
  const mappen = folgen.mappen
    .filter((m) => !da.includes(m.schluessel) && !ohne.includes(m.schluessel))
    .map((m) => ({ ...m, wahl: andereLaender(m.typ, wissen.pakete, wissen.land) }))
    .filter((m) => m.wahl.length);
  if (!mappen.length) return null;
  return (
    <div className={s.laender}>
      <Aufklapper form="zeile" offen={offen} umschalten={() => setOffen(!offen)} steuert={id}>
        {t('entdecken.kennenlernen.laender')}
      </Aufklapper>
      <div id={id} hidden={!offen}>
        <p className="leise">{t('entdecken.kennenlernen.laender.text')}</p>
        {mappen.map((m) => (
          <Feld key={m.schluessel} beschriftung={mitAnbieter(m.name, beiWem(folgen, m))}>
            <select
              value={laender[m.schluessel] ?? wissen.land}
              onChange={(e) => setzeLand(m.schluessel, andersAls(wissen.land, e.target.value))}>
              {[wissen.land, ...m.wahl].map((x) => (
                <option key={x} value={x}>
                  {landname(x)}
                </option>
              ))}
            </select>
          </Feld>
        ))}
      </div>
    </div>
  );
}

const andersAls = (ablage: string, land: string) => (land === ablage ? null : land);
