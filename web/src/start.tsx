import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { DatenProvider } from './daten';
import { KontoProvider } from './konto';
import { starteSammler } from './diagnose';
import { starteErreichbarkeit } from './erreichbar';
import { Rueckfragen } from './bausteine';
import { Abrufseite } from './abruf';
import { Hochladeseite } from './hochladen';
import { Notfallseite } from './notfall';
import { PcAnmeldung } from './pc';
import { Fehlergrenze } from './Fehlergrenze';
import { teilenAnmelden } from './ablage/teilen-speicher';

/**
 * Musterseite der Bausteine (#967): nur im Entwicklungsmodus und im Testbau (VITE_MUSTER=1). Vite setzt beide Werte
 * beim Bauen fest ein; im Produktivbau ist die Bedingung immer falsch und der Code samt Musterseite fällt heraus.
 */
const MUSTER = import.meta.env.DEV || import.meta.env.VITE_MUSTER === '1';

/** Erstes Bild, nachdem die Sprache feststeht (main.tsx, #729). */
export function zeige() {
  const wurzel = createRoot(document.getElementById('root')!);
  if (MUSTER && location.pathname === '/muster') {
    void import('./bausteine/muster').then((m) => m.zeigeMuster(wurzel));
  } else if (location.pathname === '/abruf') {
    // Öffentliche Abrufseite einer Auskunft (#455): eigenständig – ohne Anmeldung, Kontostatus und Diagnose.
    wurzel.render(
      <StrictMode>
        <Fehlergrenze>
          <Abrufseite />
        </Fehlergrenze>
      </StrictMode>,
    );
  } else if (location.pathname === '/hochladen') {
    // Öffentliche Hochladeseite eines Hochlade-Links (#2004): eigenständig – ohne Anmeldung, Kontostatus und Diagnose.
    wurzel.render(
      <StrictMode>
        <Fehlergrenze>
          <Hochladeseite />
        </Fehlergrenze>
      </StrictMode>,
    );
  } else if (location.pathname === '/pc/anmelden') {
    // Am PC (#1960): Einmal-Link vom Ablago-Symbol einlösen, dann zur Startseite.
    wurzel.render(
      <StrictMode>
        <Fehlergrenze>
          <PcAnmeldung />
        </Fehlergrenze>
      </StrictMode>,
    );
  } else if (location.pathname === '/notfall') {
    // Notfallzugang mit dem Notfallcode vom Notfallblatt (#815): eigenständig – ohne Anmeldung, Kontostatus und Diagnose.
    wurzel.render(
      <StrictMode>
        <Fehlergrenze>
          <Notfallseite />
        </Fehlergrenze>
      </StrictMode>,
    );
  } else {
    // Teilen → Ablago (#2002): Der Service Worker nimmt Dateien an, die Android an die installierte App teilt.
    teilenAnmelden();
    starteSammler();
    starteErreichbarkeit();
    wurzel.render(
      <StrictMode>
        {/* Fehlergrenze (#881): Ein Fehler beim Zeichnen zeigt eine Meldung statt einer leeren Seite. */}
        <Fehlergrenze>
          <KontoProvider>
            <DatenProvider>
              <App />
            </DatenProvider>
          </KontoProvider>
          {/* Rückfragen (#355) – außerhalb der Anmeldung, damit auch Einrichtung und Wiederherstellen sie haben. */}
          <Rueckfragen />
        </Fehlergrenze>
      </StrictMode>,
    );
  }
}
