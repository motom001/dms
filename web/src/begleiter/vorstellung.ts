import { useEffect, useState } from 'react';
import { stelltVor, type TippAnzeige } from '../../../shared/src/entdecken';
import { useDaten } from '../daten';
import { tippGesehen, tippHandlung, useAktiverRundgang, useEntdecken } from '../entdecken/stand';
import { useOrt } from '../ort';

/** So lange steht der Tipp im Blick, bis er als gesehen gilt. */
const GESEHEN_NACH_MS = 3000;

/**
 * Tipp des Tages, der etwas vorstellt – Neues nach einem Update oder eine Funktion, die zum ersten Mal etwas zeigt
 * (#2398) – und den die Person noch nicht gesehen hat (#2399). Nicht neben einem Rundgang und nicht, wenn Tipps aus sind.
 */
function useNeuerTipp(): TippAnzeige | null {
  const d = useDaten();
  const { stand } = useEntdecken();
  const rundgang = useAktiverRundgang();
  const tipp = stand?.tipp;
  if (!tipp || tipp.gesehen || !stand.tippsAn || d.einstellungen.tipps === false) return null;
  if (rundgang || stand.starten || stand.beimBesuch?.some((x) => x.seite === 'ablage')) return null;
  return stand.tipps.find((x) => x.schluessel === tipp.schluessel && stelltVor(x)) ?? null;
}

/**
 * Welchen Tipp stellt der Assistent gerade von selbst vor? Jeden nur einmal: Nach {@link GESEHEN_NACH_MS} gilt er als
 * gesehen. Er bleibt stehen, bis die Person ihn schließt, den Assistenten benutzt oder auf eine andere Seite geht.
 */
export function useVorstellung(offen: boolean): { tipp: TippAnzeige | null; weg(): void } {
  const neu = useNeuerTipp();
  const rundgang = useAktiverRundgang();
  const { pfad } = useOrt();
  const [zeigt, setZeigt] = useState<{ tipp: TippAnzeige; pfad: string } | null>(null);
  // Noch nicht gesehen: zeigen und mitgehen; danach bleibt er nur auf der Seite, auf der er gesehen wurde. Wer die
  // Funktion selbst gefunden hat, die gerade etwas zeigt, braucht den Tipp nicht mehr.
  useEffect(() => {
    if (neu?.gilt && neu.ziel?.seite === pfad) {
      setZeigt(null);
      void tippHandlung(neu.schluessel, 'gezeigt');
    } else if (neu && !offen) setZeigt({ tipp: neu, pfad });
  }, [neu, offen, pfad]);
  const steht = !!zeigt && !offen && !rundgang && zeigt.pfad === pfad;
  useEffect(() => {
    if (zeigt && !steht && !neu) setZeigt(null);
  }, [zeigt, steht, neu]);

  const schluessel = steht && neu ? neu.schluessel : null;
  useEffect(() => {
    if (!schluessel) return;
    let uhr: ReturnType<typeof setTimeout> | undefined;
    const stelle = () => {
      clearTimeout(uhr);
      if (document.visibilityState === 'visible') uhr = setTimeout(() => void tippHandlung(schluessel, 'gezeigt'), GESEHEN_NACH_MS);
    };
    stelle();
    document.addEventListener('visibilitychange', stelle);
    return () => {
      clearTimeout(uhr);
      document.removeEventListener('visibilitychange', stelle);
    };
  }, [schluessel]);
  const weg = () => {
    if (zeigt && !tippGesehen(zeigt.tipp.schluessel)) void tippHandlung(zeigt.tipp.schluessel, 'gezeigt');
    setZeigt(null);
  };
  return { tipp: steht ? zeigt.tipp : null, weg };
}
