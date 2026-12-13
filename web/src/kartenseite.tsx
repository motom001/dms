import type { ReactNode } from 'react';
import { Marke } from './Marke';

/** Logo und Schriftzug des Standard-Designs für Anmeldung und Passwortseiten (#72). */
let MARKE: { schriftzug: string | null; logo: string | null } = { schriftzug: null, logo: null };
export const setzeMarke = (m: typeof MARKE) => {
  MARKE = m;
};

/** Eine Karte mitten auf der Seite mit Logo und Schriftzug: Anmeldung, Passwort setzen, Fehler ohne Verbindung. */
export function Karte({ titel, unter, children }: { titel: string; unter?: string; children: ReactNode }) {
  return (
    <div className="kartenseite">
      <div className="karte">
        <div className="marke gross">
          <Marke logo={MARKE.logo} schriftzug={MARKE.schriftzug ?? 'Ablago'} gross />
        </div>
        <h1>{titel}</h1>
        {unter && <p className="leise">{unter}</p>}
        {children}
      </div>
    </div>
  );
}
