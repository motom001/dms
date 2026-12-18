import { useEffect, useState } from 'react';
import { mappenApi } from '../../api/mappen';
import { t } from '../../sprache';
import { titelOder } from '../../seiten';
import { Auswahl } from '../../bausteine';
import { formatiere, type Mappe, type Mappentyp } from '../../../../shared/src/model';
import { falte } from '../../../../shared/src/suche';
import { gebietsschema } from '../../../../shared/src/sprache';

/** Steht ein Suchwort nicht im Titel, das erste Feld, in dem es vorkommt („Firma: Muster GmbH“, #667). */
function grundVon(typ: Mappentyp | undefined, m: Mappe, eingabe: string): string | null {
  const woerter = falte(eingabe).split(/\s+/).filter(Boolean);
  if (!typ || !woerter.length || woerter.every((w) => falte(m.titel ?? '').includes(w))) return null;
  for (const f of typ.felder) {
    if (f.typ === 'passwort' || f.typ === 'referenz') continue;
    const text = formatiere(f, m.werte[f.key]);
    if (text && woerter.some((w) => falte(text).includes(w))) return `${f.label}: ${text}`;
  }
  return null;
}

/**
 * Person wählen wie in einem Verweisfeld (#667): gemeinsame Auswahl aus #602, Suche beim Tippen über alle
 * Mappentypen, die eine Person betreffen; je Treffer der Mappentyp und – wenn nicht der Name trifft – das Feld.
 */
export function PersonWahl({ typen, waehle }: { typen: Mappentyp[]; waehle(m: { id: string; typId: string; titel: string }): void }) {
  const [eingabe, setEingabe] = useState('');
  const [treffer, setTreffer] = useState<Mappe[] | null>(null);
  const [gesamt, setGesamt] = useState(0);
  const ids = typen.map((mappentyp) => mappentyp.id).join(',');
  useEffect(() => {
    let aktuell = true;
    const timer = setTimeout(() => {
      Promise.all(ids.split(',').map((id) => mappenApi.seite(`typ:${id}`, 0, 20, eingabe.trim())))
        .then((r) => {
          if (!aktuell) return;
          setTreffer(r.flatMap((x) => x.mappen).slice(0, 20));
          setGesamt(r.reduce((n, x) => n + x.gesamt, 0));
        })
        .catch(() => aktuell && setTreffer([]));
    }, 200);
    return () => {
      aktuell = false;
      clearTimeout(timer);
    };
  }, [eingabe, ids]);
  // Gruppen je Mappentyp (#2193), wie die Auswahl „Für“ in der Ablage: Überschrift = Typ, dahinter leise das Feld, in dem
  // das Suchwort steht. Gesucht wird auf dem Server, darum zeigt das Feld die Treffer so, wie sie kommen.
  const gruppen = typen
    .map((mappentyp) => ({
      title: mappentyp.name,
      items: (treffer ?? [])
        .filter((m) => m.typId === mappentyp.id)
        .map((m) => {
          const grund = grundVon(mappentyp, m, eingabe);
          return { id: m.id, label: titelOder(m.titel), ...(grund ? { hint: grund } : {}) };
        }),
    }))
    .filter((g) => g.items.length > 0);
  return (
    <Auswahl
      id="auskunft-person"
      beschriftung={t('werkbank.datenschutz.1-person-die-nach')}
      platzhalter={t('werkbank.datenschutz.suchen', { map: typen.map((mappentyp) => mappentyp.name).join(', ') })}
      gruppen={gruppen}
      filter={false}
      query={eingabe}
      onQueryChange={setEingabe}
      busy={treffer === null}
      foot={
        treffer?.length === 0
          ? eingabe
            ? undefined
            : t('werkbank.datenschutz.noch-keine-mappe-dieser')
          : gesamt > (treffer?.length ?? 0)
            ? t('werkbank.datenschutz.insgesamt-tippe-um-einzugrenzen', { gesamt: gesamt.toLocaleString(gebietsschema()) })
            : undefined
      }
      waehle={(e) => {
        const m = treffer?.find((x) => x.id === e.id);
        if (m) waehle({ id: m.id, typId: m.typId, titel: m.titel ?? '' });
      }}
    />
  );
}
