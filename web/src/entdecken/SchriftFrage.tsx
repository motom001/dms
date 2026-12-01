import { useState } from 'react';
import type { RundgangSchritt } from '../../../shared/src/entdecken';
import { Umschalter } from '../bausteine';
import { leseSchrift, merkeSchriftGefragt, schriftGefragt, SCHRIFTEN, setzeSchrift, type Schrift } from '../design';
import { t } from '../sprache';

/**
 * Schriftgröße vor dem ersten Rundgang (#1737): Startet ein Rundgang von selbst und wurde auf diesem Gerät noch nicht
 * gefragt, ist der erste Schritt die Frage nach der Schrift – mit dem Umschalter aus Mein Konto → Darstellung, jede Wahl in
 * ihrer eigenen Größe. Die Wahl wirkt sofort, auch auf den Rundgang. Wer weiterklickt, überspringt oder schließt, wird
 * auf diesem Gerät nicht wieder gefragt.
 */
export const SCHRIFT_SCHRITT = 'ablago:schrift';

export function schriftSchritt(benutzer: string | undefined, vonSelbst: boolean): RundgangSchritt | null {
  if (!benutzer || !vonSelbst || schriftGefragt(benutzer)) return null;
  return {
    schluessel: SCHRIFT_SCHRITT,
    ziel: [],
    fuer: 'lesen',
    titel: t('entdecken.schrift.titel'),
    text: t('entdecken.schrift.text'),
  };
}

export function SchriftFrage({ benutzer }: { benutzer: string }) {
  const [schrift, setSchrift] = useState<Schrift>(() => leseSchrift(benutzer));
  return (
    <>
      <Umschalter
        beschriftung={t('entdecken.schrift.beschriftung')}
        wert={schrift}
        setze={(k) => {
          setSchrift(k);
          setzeSchrift(benutzer, k);
          merkeSchriftGefragt(benutzer);
        }}
        wahlen={(Object.keys(SCHRIFTEN) as Schrift[]).map((k) => ({
          wert: k,
          text: <span style={{ fontSize: `${13 * SCHRIFTEN[k].skala}px` }}>{SCHRIFTEN[k].name}</span>,
        }))}
      />
      <p className="rg-ort">{t('entdecken.schrift.spaeter')}</p>
    </>
  );
}
