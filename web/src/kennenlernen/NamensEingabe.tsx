import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { gibtEs, istBekannt, namensVorschlaege, type Bekannt } from '../../../shared/src/kennenlernen-namen';
import { Auswahl, beschriftungVon, Feld, Knopf } from '../bausteine';
import { t } from '../sprache';
import type { Doppelt } from './gespraech';
import s from './Kennenlernen.module.css';

interface NamensEingabeProps {
  beschriftung: string;
  beschriftungVerbergen?: boolean;
  className?: string;
  wert: string;
  setze(x: string): void;
  beispiel?: string;
  max: number;
  namen: Bekannt[];
  /** Enter, wenn gerade kein Vorschlag gewählt ist. */
  weiter?(feld: HTMLElement): void;
}

/** Zeile „… neu anlegen“ unter den Vorschlägen. */
const NEU = 'neu';

/**
 * Textfeld, das Firmen und Personen vorschlägt, die Ablago schon kennt (#2658). Der Name bleibt einfach Text: Weitertippen
 * geht immer, „… neu anlegen“ schließt nur die Liste. Ohne Vorschläge ist es ein gewöhnliches Feld.
 */
export function NamensEingabe({ namen, wert, setze, max, beispiel, weiter, ...feld }: NamensEingabeProps) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const andere = namen.filter((x) => !istBekannt(wert, [x]));
  const hatNamen = andere.length > 0;
  const [mitAuswahl, setMitAuswahl] = useState(hatNamen);
  // Kommen die Vorschläge erst beim Tippen, wechselt das Feld nicht unter den Fingern.
  const wechsle = () => hatNamen && !box.current?.contains(document.activeElement) && setMitAuswahl(true);
  useEffect(() => void wechsle(), [hatNamen]); // eslint-disable-line react-hooks/exhaustive-deps -- nur, wenn Vorschläge dazukommen
  // Das Auswahlfeld leert nach der Wahl seinen Suchtext; hier ist er die Antwort und bleibt.
  const gewaehlt = useRef(false);
  const neu = gibtEs(wert, namen) ? '' : wert.trim();
  const tasten = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== 'Enter' || e.defaultPrevented || !weiter) return;
    e.preventDefault();
    weiter(e.target as HTMLElement);
  };
  return (
    <div
      ref={box}
      className={feld.className}
      onKeyDown={tasten}
      onKeyDownCapture={(e) => {
        // Ist die Liste zu, gehört Esc dem Fenster; das Auswahlfeld würde den Namen löschen.
        if (e.key === 'Escape' && (e.target as HTMLElement).getAttribute('aria-expanded') === 'false') e.stopPropagation();
      }}
      onBlur={() => requestAnimationFrame(wechsle)}>
      <Feld beschriftung={feld.beschriftung} beschriftungVerbergen={feld.beschriftungVerbergen} id={id}>
        {mitAuswahl ? (
          <Auswahl
            id={id}
            className={s.namen}
            beschriftung={feld.beschriftung}
            labelledBy={beschriftungVon(id)}
            platzhalter={beispiel ?? ''}
            nichts={t('entdecken.kennenlernen.namen.unbekannt')}
            gruppen={[{ items: namensVorschlaege(wert, andere).map(({ name }) => ({ id: `name:${name}`, label: name })) }]}
            actions={neu ? [{ id: NEU, label: t('entdecken.kennenlernen.namen.neu', { name: neu }) }] : []}
            filter={false}
            query={wert}
            onQueryChange={(x) => {
              if (gewaehlt.current) gewaehlt.current = false;
              else setze(x.slice(0, max));
            }}
            waehle={(e) => {
              gewaehlt.current = true;
              setze(e.id === NEU ? neu : e.label);
            }}
          />
        ) : (
          <input id={id} value={wert} placeholder={beispiel} autoComplete="off" maxLength={max} onChange={(e) => setze(e.target.value)} />
        )}
      </Feld>
    </div>
  );
}

/** Ein fast gleicher Name: Ablago fragt einmal nach, ob es derselbe ist. */
export function MeinstDu({ name, antworte }: Doppelt) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.scrollIntoView({ block: 'nearest' });
  }, []);
  return (
    <div ref={box} role="alert" className={s.meinstDu}>
      <p>{t('entdecken.kennenlernen.namen.meinst-du', { name })}</p>
      <Knopf onClick={() => antworte(true)}>{t('entdecken.kennenlernen.namen.ja')}</Knopf>
      <Knopf onClick={() => antworte(false)}>{t('entdecken.kennenlernen.namen.nein')}</Knopf>
    </div>
  );
}
