import { useEffect, useRef, useState } from 'react';
import { stufenVon, type LasttestStand } from '../../../shared/src/lasttest';
import { t } from '../sprache';
import { browserMeldungErlaubnis, setzeTabSymbol } from '../tabzeichen';

/**
 * Der Tab der Lasttest-Seite (#2320): Der Test läuft bis zu einer Stunde, meist in einem Tab im Hintergrund. Der Titel
 * nennt Stufe und Restdauer, am Ende das Ergebnis; das Symbol trägt dann einen Punkt, und wer es erlaubt hat, bekommt
 * eine Benachrichtigung des Browsers.
 */

type Zustand = LasttestStand['zustand'];

/** Titel des Tabs: „Lasttest · mittel · noch 12 min – Ablago“, am Ende „✓ Lasttest fertig – Ablago“. */
export function lasttestTabTitel(stand: Pick<LasttestStand, 'stufe' | 'wahl'>, zustand: Zustand, rest: [number, number] | null): string {
  if (zustand === 'fertig') return t('lasttest.tab.fertig');
  if (zustand === 'abbruch' || zustand === 'fehler') return t('lasttest.tab.abbruch');
  if (zustand === 'beendet') return t('lasttest.tab.beendet');
  const stufe = stand.stufe ?? stufenVon(stand.wahl)[0];
  // Die Seite nennt „von–bis“; im Tab ist nur Platz für eine Zahl: die Mitte.
  return t('lasttest.tab.laeuft', {
    stufe: t.frei(`lasttest.stufe.name.${stufe}`),
    rest: rest ? t('lasttest.tab.noch', { min: Math.round((rest[0] + rest[1]) / 2) }) : t('lasttest.tab.gleich'),
  });
}

/** Ist der Test eben zu Ende gegangen? Nicht, wenn die Seite ihn schon beendet vorfindet, und nicht nach dem Knopf. */
export const ebenZuEnde = (vorher: Zustand | undefined, jetzt: Zustand | undefined): boolean =>
  vorher === 'laeuft' && (jetzt === 'fertig' || jetzt === 'abbruch' || jetzt === 'fehler');

function melde(titel: string) {
  if (browserMeldungErlaubnis() !== 'granted') return;
  try {
    const n = new Notification(titel, { body: t('lasttest.tab.meldung'), tag: 'ablago-lasttest' });
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch {
    // Manche Browser (Android) melden nur über einen Service Worker – Titel und Punkt im Tab bleiben.
  }
}

/** Titel, Punkt und Benachrichtigung nachführen; der Punkt geht weg, sobald man die Seite ansieht. */
export function useLasttestTab(stand: LasttestStand | null, zustand: Zustand | undefined, rest: [number, number] | null) {
  const titel = stand && zustand ? lasttestTabTitel(stand, zustand, rest) : null;
  const vorher = useRef<Zustand>(undefined);
  useEffect(() => {
    if (titel) document.title = titel;
  }, [titel]);
  useEffect(() => {
    const ende = ebenZuEnde(vorher.current, zustand);
    vorher.current = zustand;
    if (!ende || document.visibilityState !== 'hidden') return;
    void setzeTabSymbol(null, true);
    melde(document.title);
  }, [zustand]);
  useEffect(() => {
    const gesehen = () => {
      if (document.visibilityState !== 'hidden') void setzeTabSymbol(null, false);
    };
    document.addEventListener('visibilitychange', gesehen);
    return () => document.removeEventListener('visibilitychange', gesehen);
  }, []);
}

/** „Benachrichtigen, wenn fertig“: nur solange der Browser fragen kann (über `http://` im Heimnetz bietet er es nicht an). */
export function useMeldungErlauben() {
  const [stand, setStand] = useState(browserMeldungErlaubnis);
  return {
    stand,
    erlauben: async () => {
      await Notification.requestPermission();
      setStand(browserMeldungErlaubnis());
    },
  };
}
