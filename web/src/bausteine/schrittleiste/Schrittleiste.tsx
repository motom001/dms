import { useState } from 'react';
import { Symbol } from '../../Symbol';
import { t } from '../../sprache';
import { Knopf } from '../knopf/Knopf';

/**
 * Baustein Schrittleiste (#1515): die Leiste mit Nummer, Name und Haken über einem Ablauf in Schritten – Einrichtung,
 * „Paket erstellen“ und „Paket installieren“ nutzen genau diese. Erledigte Schritte sind anklickbar (zurück), der aktuelle
 * ist markiert (`aria-current="step"`), spätere sind gesperrt und nennen auf Klick den Grund (Leitsatz 6). Die Leiste
 * sagt Screenreadern „Schritt 2 von 3: Rechte“. Schrittnamen kurz, je ein Wort; „fertig“ ist kein eigener Schritt.
 * Ausgelassene Schritte (#1996, z. B. „Code“ aus dem Heimnetz) fehlen ganz – in der Leiste, in der Nummer und in der Zählung.
 * Aussehen: `.assistent-schritte` (stile/gemeinsam-seiten.css). Anleitung: Entwicklerhandbuch „Gestaltung und Bausteine“.
 */
export interface SchrittleisteProps {
  schritte: readonly string[];
  aktiv: number;
  /** Erledigt (mit Haken); ohne Angabe: alle vor dem aktuellen. */
  erledigt?(i: number): boolean;
  /** Was ein Klick auf Schritt i tut; null = nicht anklickbar. Ohne Angabe ist kein Schritt anklickbar. */
  klick?(i: number): (() => void) | null;
  /** Grund, warum Schritt i gesperrt ist (Leitsatz 6); null = kein Grund zu zeigen. */
  gesperrt?(i: number): string | null;
  /** Kommt in diesem Ablauf nicht vor (#1996): nicht zeigen, nicht mitzählen. Der aktuelle Schritt wird immer gezeigt. */
  ausgelassen?(i: number): boolean;
}

export function Schrittleiste({ schritte, aktiv, erledigt, klick, gesperrt, ausgelassen }: SchrittleisteProps) {
  const [grund, setGrund] = useState<string | null>(null);
  const istErledigt = (i: number) => i !== aktiv && (erledigt ? erledigt(i) : i < aktiv);
  // Index im Ablauf → Nummer in der Leiste; ausgelassene Schritte bekommen keine.
  const sichtbar = schritte.map((_, i) => i).filter((i) => i === aktiv || !ausgelassen?.(i));
  return (
    <>
      <ol
        className="assistent-schritte"
        aria-label={t('oberflaeche.schrittleiste.leiste', {
          nr: sichtbar.indexOf(aktiv) + 1 || aktiv + 1,
          von: sichtbar.length,
          name: schritte[aktiv] ?? '',
        })}>
        {sichtbar.map((i, nr) => {
          const s = schritte[i]!;
          const inhalt = (
            <>
              <span className="nr" aria-hidden="true">
                {istErledigt(i) ? <Symbol name="haken" /> : nr + 1}
              </span>
              <span className="name">{s}</span>
            </>
          );
          const gehe = i === aktiv || !klick ? null : klick(i);
          const sperre = !gehe && i !== aktiv ? (gesperrt?.(i) ?? null) : null;
          const aktion = gehe
            ? () => {
                setGrund(null);
                gehe();
              }
            : sperre
              ? () => setGrund(sperre)
              : null;
          return (
            <li
              key={s}
              className={istErledigt(i) ? 'erledigt' : i === aktiv ? 'aktiv' : ''}
              aria-current={i === aktiv ? 'step' : undefined}>
              {aktion ? (
                <Knopf
                  art="eigen"
                  className="schrittknopf"
                  onClick={aktion}
                  title={gehe ? t('oberflaeche.schrittleiste.zu', { name: s }) : t('oberflaeche.schrittleiste.gesperrt', { name: s })}>
                  {inhalt}
                </Knopf>
              ) : (
                inhalt
              )}
            </li>
          );
        })}
      </ol>
      {grund && (
        <div className="hinweis info klein" role="status">
          <p>
            <Symbol name="schloss" /> {grund}
          </p>
        </div>
      )}
    </>
  );
}
