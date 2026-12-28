import type { ReactNode } from 'react';
import { typName } from '../../../shared/src/beschriftung';
import { beiWem, type Folgen } from '../../../shared/src/kennenlernen-folgen';
import type { KennenlernenPakete } from '../../../shared/src/kennenlernen-pakete';
import type { EingerichteteMappe } from '../../../shared/src/kennenlernen-stand';
import { HakenFeld } from '../bausteine';
import { useDaten } from '../daten';
import { Link } from '../ort';
import { t } from '../sprache';
import { PaketSymbol } from '../werkbank/PaketSymbol';
import { schalteUm } from './stand';
import s from './Kennenlernen.module.css';

/** Mappen nach Mappentyp (#2656), im Vorschlag und danach: Fünf Verträge stehen unter „Vertrag“, jeder mit seinem Anbieter. */

/** „Handy (2)“ heißt mit Anbieter nur „Handy“: Der Anbieter unterscheidet sie schon. */
export const kurz = (name: string, bei?: string) => (bei ? name.replace(/ \(\d+\)$/, '') : name);

/** „Vertrag Handy (2)“ heißt „Vertrag Handy (Birke Mobil)“. */
export function mitAnbieternIm(text: string, f: Folgen): string {
  for (const m of f.mappen) {
    const bei = beiWem(f, m);
    const name = kurz(m.name, bei);
    if (name !== m.name && text.includes(m.name)) return text.replace(m.name, `${name} (${bei})`);
  }
  return text;
}

export const mitAnbieter = (name: string, bei?: string) => (bei && bei !== name ? `${kurz(name, bei)} · ${bei}` : name);

function nachTyp<T extends { typ: string }>(liste: readonly T[]): Array<[string, T[]]> {
  const aus = new Map<string, T[]>();
  for (const x of liste) aus.set(x.typ, [...(aus.get(x.typ) ?? []), x]);
  return [...aus];
}

function Kopf({ symbol, name, anzahl }: { symbol: ReactNode; name: string; anzahl: number }) {
  return (
    <>
      {symbol}
      <span>{name}</span>
      {anzahl > 1 && <span className={s.anzahl}>{anzahl}</span>}
    </>
  );
}

interface VorgeschlagenProps {
  folgen: Folgen;
  /** Schlüssel, die es schon gibt: Die stehen nicht mehr zur Wahl. */
  da: readonly string[];
  ohne: readonly string[];
  wissen: KennenlernenPakete | null;
}

export function VorgeschlageneMappen({ folgen, da, ohne, wissen }: VorgeschlagenProps) {
  const mappen = folgen.mappen.filter((m) => !da.includes(m.schluessel));
  if (!mappen.length) return null;
  return (
    <>
      <h3>{t('entdecken.kennenlernen.vorschlag.mappen')}</h3>
      {nachTyp(mappen).map(([typ, liste]) => {
        const paket = wissen?.pakete.find((p) => p.id === typ.split(':')[0]);
        const name = wissen?.typen[typ] ?? t('entdecken.kennenlernen.art.mappe');
        return (
          <fieldset key={typ}>
            <legend className={s.typ}>
              <Kopf
                symbol={paket && <PaketSymbol symbol={paket.symbol} kuerzel={paket.kuerzel} name={paket.name} />}
                name={name}
                anzahl={liste.length}
              />
            </legend>
            {liste.map((m) => (
              <HakenFeld key={m.schluessel} beschriftung={mitAnbieter(m.name, beiWem(folgen, m))}>
                <input type="checkbox" checked={!ohne.includes(m.schluessel)} onChange={(e) => schalteUm(m.schluessel, e.target.checked)} />
              </HakenFeld>
            ))}
          </fieldset>
        );
      })}
    </>
  );
}

/** Jede lässt sich öffnen; `geoeffnet` räumt vorher auf, etwa das Fenster. */
export function EingerichteteMappen({ mappen, geoeffnet }: { mappen: EingerichteteMappe[]; geoeffnet(): void }) {
  const d = useDaten();
  return nachTyp(mappen).map(([typ, liste]) => {
    const { typId, aus } = liste[0];
    const da = d.typ(typId);
    return (
      <div key={typ} className={s.typgruppe}>
        <h4 className={s.typ}>
          <Kopf
            symbol={aus && <PaketSymbol {...aus} />}
            name={da ? typName(da) : t('entdecken.kennenlernen.art.mappe')}
            anzahl={liste.length}
          />
        </h4>
        <ul>
          {liste.map((m) => (
            <li key={m.id}>
              <Link to={`/ablage/${typId}/${m.id}`} className="verweis" onClick={geoeffnet}>
                {mitAnbieter(m.text, m.bei)}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    );
  });
}
