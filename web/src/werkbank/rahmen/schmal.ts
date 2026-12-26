import { useEffect, useState } from 'react';
import { parseLocation, PHONE_UP_TO } from '@basis-app/workbench/areas';
import { LISTE } from '../../../../shared/src/werkbankansicht';

/**
 * Bis zu welcher Breite die Werkbank den Handy-Aufbau zeigt (#1204): nach Breite, nicht nach Gerät. Das iPad hoch
 * (ab 768 px) und quer bekommt die volle Werkbank wie der Rechner – für Petra mit iPhone und iPad ist das Tablet der
 * Rechner. Die übrige Oberfläche (Ablage, Kopfzeile) bricht weiter bei 820 px um. Dieselbe Grenze steht in den
 * Stylesheets der Werkbank als `(max-width: 767px)` bzw. `(min-width: 768px)`.
 */
export const WERKBANK_SCHMAL = PHONE_UP_TO;

/**
 * Schmal wie die Werkbank am Handy (bis 767 px)? Folgt dem Drehen und dem Ändern der Fenstergröße. Auch für Seiten, die
 * am Handy das Wichtigste zuerst zeigen (#1291: Systemzustand, Wartung) oder ihre Einleitung kürzen (`Kopf`).
 */
export function useWerkbankSchmal() {
  const abfrage = `(max-width: ${WERKBANK_SCHMAL}px)`;
  const [an, setAn] = useState(() => typeof matchMedia === 'function' && matchMedia(abfrage).matches);
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const m = matchMedia(abfrage);
    const f = () => setAn(m.matches);
    f();
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, [abfrage]);
  return an;
}

/**
 * Werkbank am Handy (#1204): schmal? Stehen die Bereiche gerade als eigener Schritt da (`/werkbank?bereiche`)? `handy`
 * für die Navigation, mit der Gruppe aus `?bereiche=<gruppe>`; am Rechner und Tablet `null`.
 */
export function useWerkbankHandy(bereich: string) {
  const schmal = useWerkbankSchmal();
  const ort = parseLocation(LISTE, location.pathname, location.search);
  return {
    schmal,
    bereiche: schmal && bereich === 'uebersicht' && ort.areas,
    handy: schmal ? { gruppe: ort.group } : null,
  };
}
