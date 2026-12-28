/**
 * Einträge dynamischer Ansichten (#2652) für die Oberfläche: aus den Werten vom Server werden Ansichten unter ihrer
 * Ansicht. Baum, Suche, Auswahl am Handy, Liste und „+ Neu“ behandeln sie damit wie jede andere.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Mappentyp } from '../../shared/src/model';
import { eintragSicht, jeFeldVon, teileEintragId, type Sicht, type Sichteintrag } from '../../shared/src/sichten';
import { werkbankApi } from './api/werkbank';

/**
 * `anlass`: Kommen neue Zahlen der Ansichten, kommen auch die Einträge neu – ein neuer Wert steht dann von selbst da.
 * Ohne dynamische Ansichten fragt niemand.
 */
export function useAnsichtEintraege(sichten: Sicht[], typen: Mappentyp[], anlass: unknown) {
  const [roh, setRoh] = useState<Record<string, Sichteintrag[]>>({});
  const nr = useRef(0);
  const dynamisch = sichten.some((s) => s.jeFeld);
  useEffect(() => {
    if (!dynamisch) return;
    const meine = ++nr.current;
    werkbankApi.sichtEintraege().then(
      (r) => meine === nr.current && setRoh(r),
      // Nicht erreichbar: Die alten bleiben stehen, wie die Zahlen.
      () => {},
    );
  }, [dynamisch, sichten, anlass]);
  // Titel bleiben gemerkt: Verliert der offene Eintrag seine letzte Mappe, behält er seinen Namen.
  const titel = useRef(new Map<string, string>());
  return useMemo(() => {
    const typNachId = new Map(typen.map((x) => [x.id, x] as const));
    const zahlen: Record<string, number> = {};
    const eintraege = sichten.flatMap((s) => {
      const feld = jeFeldVon(s, typNachId);
      if (!feld) return [];
      return (roh[s.id] ?? []).map((e, stelle) => {
        const x = eintragSicht(s, feld, e.wert, { titel: e.titel, stelle });
        zahlen[x.id] = e.anzahl;
        if (e.titel) titel.current.set(x.id, e.titel);
        return x;
      });
    });
    const mit = eintraege.length ? [...sichten, ...eintraege] : sichten;
    const nachId = new Map(mit.map((s) => [s.id, s] as const));
    /** Eine Ansicht oder ein Eintrag; ein Eintrag auch, solange er noch lädt oder keine Mappen mehr hat. */
    const sicht = (id: string | undefined): Sicht | undefined => {
      const da = id ? nachId.get(id) : undefined;
      const x = da ? null : teileEintragId(id);
      const s = x ? nachId.get(x.sichtId) : undefined;
      const feld = s && jeFeldVon(s, typNachId);
      return da ?? (x && s && feld ? eintragSicht(s, feld, x.wert, { titel: titel.current.get(id!) }) : undefined);
    };
    const mitSicht = (id?: string): Sicht[] => {
      const s = !id || nachId.has(id) ? undefined : sicht(id);
      return s ? [...mit, s] : mit;
    };
    return { zahlen, sicht, mitSicht };
  }, [sichten, typen, roh]);
}
