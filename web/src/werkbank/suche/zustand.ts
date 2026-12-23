import { useMemo, useState } from 'react';
import { handbuchSuchverzeichnisUrl } from '../../../../shared/src/hilfe';
import { verstehe, type Suchabsicht } from '../../../../shared/src/werkbank-detailsuche';
import { useDaten } from '../../daten';
import { useHandbuchVerzeichnis } from '../../handbuchverzeichnis';
import { useKonto } from '../../konto';
import { t } from '../../sprache';
import { detailEintraege } from './detaileintraege';
import { detailtreffer, type Detailtreffer, type Verzeichnis } from './detailtreffer';
import type { SucheBereich } from './eintraege';
import { useSuchdaten, useTipppause } from './suchdaten';

function useVerzeichnisse(an: boolean): Verzeichnis[] {
  const { ich } = useKonto();
  const admin = useHandbuchVerzeichnis(an ? handbuchSuchverzeichnisUrl('admin') : null);
  const entwickler = useHandbuchVerzeichnis(an && ich.entwicklermodus ? handbuchSuchverzeichnisUrl('entwickler') : null);
  return useMemo(
    () => [
      ...(admin?.abschnitte ? [{ welches: 'admin' as const, abschnitte: admin.abschnitte }] : []),
      ...(entwickler?.abschnitte ? [{ welches: 'entwickler' as const, abschnitte: entwickler.abschnitte }] : []),
    ],
    [admin, entwickler],
  );
}

export interface Detailsuchergebnis {
  /** Null, solange nichts gesucht ist. */
  ergebnis: Detailtreffer | null;
  absicht: Suchabsicht;
  laedt: boolean;
}

/** Suchen (#2409): Einträge, Werte und Handbuch laden beim ersten Suchen; gerechnet wird im Browser. */
export function useDetailtreffer(bereiche: readonly SucheBereich[], suche: string, bereich: string | null): Detailsuchergebnis {
  const d = useDaten();
  const gesucht = useTipppause(suche);
  const [benutzt, setBenutzt] = useState(false);
  if (suche.trim() && !benutzt) setBenutzt(true);
  const { daten, laedt } = useSuchdaten(!!suche.trim());
  const verzeichnisse = useVerzeichnisse(benutzt);
  const eintraege = useMemo(
    () => (benutzt ? detailEintraege({ bereiche, daten, typen: d.typen, sichten: d.sichten }) : []),
    [benutzt, bereiche, daten, d.typen, d.sichten],
  );
  const absicht = useMemo(() => verstehe(gesucht, t('werkbank.detailsuche.fuellwoerter').split('|')), [gesucht]);
  const ergebnis = useMemo(
    () => (gesucht.trim() ? detailtreffer(eintraege, verzeichnisse, gesucht, absicht, bereich) : null),
    [eintraege, verzeichnisse, gesucht, absicht, bereich],
  );
  return { ergebnis, absicht, laedt };
}
