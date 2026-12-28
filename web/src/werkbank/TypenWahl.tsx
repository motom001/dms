/**
 * Mappentypen wählen (#2650): überall in der Werkbank dieselbe Mehrfachauswahl statt vieler Haken – Suchfeld mit
 * Vorschlägen, Gewähltes darunter mit Symbol und ✕. Mit `pakete` stehen die Vorschläge nach Paket gruppiert.
 */
import { useState, type ReactNode } from 'react';
import { typName } from '../../../shared/src/beschriftung';
import { EINGEBAUT } from '../../../shared/src/listensuche';
import type { Mappentyp } from '../../../shared/src/model';
import type { InstalliertesPaket } from '../../../shared/src/pakete';
import { TypSymbol } from '../ablage/TypMarke';
import { Feld, Mehrfachauswahl, type Vorschlag } from '../bausteine';
import { t } from '../sprache';
import { herkunftTyp, paketWahl } from './listensuche';

/** Vorschläge nach Name; mit Paketen erst die eigenen Mappentypen, dann je Paket, zuletzt die eingebauten. */
export function typVorschlaege(typen: readonly Mappentyp[], pakete?: readonly InstalliertesPaket[]): Array<Vorschlag & { text: string }> {
  const sortiert = [...typen].sort((a, b) => typName(a).localeCompare(typName(b)));
  if (!pakete) return sortiert.map((x) => ({ id: x.id, text: typName(x) }));
  const mitHerkunft = sortiert.map((x) => ({ x, p: herkunftTyp(x, pakete) }));
  const ids = [...new Set(mitHerkunft.flatMap(({ p }) => p ?? []))];
  const gruppen: Array<{ id: string | null; name: string }> = [
    { id: null, name: t('oberflaeche.suche.paket.eigene') },
    ...paketWahl(ids, pakete).sort((a, b) => Number(a.id === EINGEBAUT) - Number(b.id === EINGEBAUT)),
  ];
  return gruppen.flatMap((g) => mitHerkunft.filter(({ p }) => p === g.id).map(({ x }) => ({ id: x.id, text: typName(x), gruppe: g.name })));
}

export function TypenWahl({
  id,
  beschriftung,
  typen,
  gewaehlt,
  setze,
  pakete,
  darunter,
}: {
  id: string;
  beschriftung: string;
  /** Mappentypen, die zur Wahl stehen. */
  typen: readonly Mappentyp[];
  gewaehlt: readonly string[];
  setze(ids: string[]): void;
  /** Installierte Pakete: Dann stehen die Vorschläge nach Paket gruppiert. */
  pakete?: readonly InstalliertesPaket[];
  darunter?: ReactNode;
}) {
  const [eingabe, setEingabe] = useState('');
  const [offen, setOffen] = useState(false);
  const q = eingabe.trim().toLowerCase();
  const name = (x: string) => {
    const typ = typen.find((y) => y.id === x);
    return typ ? typName(typ) : t('werkbank.sichten.typ-fehlt');
  };
  const passt = (v: Vorschlag & { text: string }) =>
    !gewaehlt.includes(v.id) && (!q || v.text.toLowerCase().includes(q) || !!v.gruppe?.toLowerCase().includes(q));
  return (
    <Feld beschriftung={beschriftung} beschriftungVerbergen id={id}>
      {(v) => (
        <Mehrfachauswahl
          id={v.id}
          name={beschriftung}
          platzhalter={t('suche.typen.suchen')}
          eingabe={eingabe}
          setEingabe={setEingabe}
          offen={offen}
          setOffen={setOffen}
          vorschlaege={typVorschlaege(typen, pakete).filter(passt)}
          leerText={t('suche.typen.keine')}
          waehle={(x) => {
            setze([...gewaehlt, x]);
            setEingabe('');
          }}
          gewaehlt={gewaehlt.map((x) => ({
            id: x,
            inhalt: (
              <>
                <TypSymbol typId={x} />
                {name(x)}
              </>
            ),
            entfernenText: t('suche.typen.entfernen', { name: name(x) }),
          }))}
          entferne={(x) => setze(gewaehlt.filter((y) => y !== x))}
          darunter={darunter}
        />
      )}
    </Feld>
  );
}
