/**
 * Mehrere aus einer festen Liste wählen (#2650), z. B. die Optionen eines Auswahlfelds: wenige als Haken, viele mit
 * Suchfeld und dem Gewählten darunter. Beschriftung, Hinweis und Fehler wie an `FeldGruppe`.
 */
import { useState, type ComponentProps } from 'react';
import { FeldGruppe, Mehrfachauswahl } from './bausteine';
import { t } from './sprache';

/** Bis zu so vielen Einträgen bleiben es Haken: Sie passen in ein paar Zeilen, und alle sind auf einen Blick zu sehen. */
export const HAKEN_MAX = 8;

export interface HakenWahlProps extends Omit<ComponentProps<typeof FeldGruppe>, 'beschriftung' | 'children'> {
  beschriftung: string;
  optionen: ReadonlyArray<{ id: string; label: string }>;
  gewaehlt: readonly string[];
  setze(ids: string[]): void;
}

export function HakenWahl({ optionen, gewaehlt, setze, ...gruppe }: HakenWahlProps) {
  return (
    <FeldGruppe {...gruppe}>
      {optionen.length > HAKEN_MAX ? (
        <SuchWahl name={gruppe.beschriftung} optionen={optionen} gewaehlt={gewaehlt} setze={setze} />
      ) : (
        optionen.map((o) => (
          <label key={o.id} className="haken klein">
            <input
              type="checkbox"
              checked={gewaehlt.includes(o.id)}
              onChange={(x) => setze(x.target.checked ? [...gewaehlt, o.id] : gewaehlt.filter((y) => y !== o.id))}
            />
            <span>{o.label}</span>
          </label>
        ))
      )}
    </FeldGruppe>
  );
}

function SuchWahl({ name, optionen, gewaehlt, setze }: Pick<HakenWahlProps, 'optionen' | 'gewaehlt' | 'setze'> & { name: string }) {
  const [eingabe, setEingabe] = useState('');
  const [offen, setOffen] = useState(false);
  const q = eingabe.trim().toLowerCase();
  const text = (id: string) => optionen.find((o) => o.id === id)?.label ?? id;
  return (
    <Mehrfachauswahl
      name={name}
      eingabeLabel={name}
      platzhalter={t('felder.auswahl.suchen')}
      eingabe={eingabe}
      setEingabe={setEingabe}
      offen={offen}
      setOffen={setOffen}
      vorschlaege={optionen
        .filter((o) => !gewaehlt.includes(o.id) && (!q || o.label.toLowerCase().includes(q)))
        .map((o) => ({ id: o.id, text: o.label }))}
      leerText={t('felder.auswahl.keine-weitere')}
      waehle={(id) => {
        setze([...gewaehlt, id]);
        setEingabe('');
      }}
      gewaehlt={gewaehlt.map((id) => ({ id, inhalt: text(id), entfernenText: t('felder.auswahl.entfernen', { name: text(id) }) }))}
      entferne={(id) => setze(gewaehlt.filter((x) => x !== id))}
    />
  );
}
