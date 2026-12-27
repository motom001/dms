import { useEffect, useRef, useState } from 'react';
import { DARF_VORGABE, PAKETE_GRENZEN, SELBST_STUFEN, ueberHoechstwert, type Darf } from '../../../shared/src/darf';
import { t } from '../sprache';
import { HilfeVerweis } from '../Hilfe';
import { DarfFrage } from '../werkbank/uebersicht/DarfFrage';
import { Navigation, Probleme, pruefeSchritt, useSenden, weiterVon, zurueckVon } from './ablauf';
import { NR, Rahmen, type Leiste } from './rahmen';
import { ausfuehrlich, darfUnbestaetigt, empfohlenesDarf, gedeckelt, holeStand, setzeSammlung, type Sammlung } from './stand';

/**
 * „Was darf Ablago?“ (#1566) vor den Paketen: die beiden Fragen aus #1562 mit demselben Bedienelement wie die Karte in
 * der Werkbank-Übersicht – je Frage eine Knopfreihe, darunter nur die Erklärung der gewählten Antwort (#2385).
 * Vorausgewählt sind die empfohlenen Antworten; Höchstwerte des Anbieters aus der Konfigurationsdatei sperren, was
 * darüber liegt. Gespeichert wird erst mit „Jetzt einrichten“. Ändert sich die Antwort auf Frage 1, wählt Ablago die
 * Pakete im nächsten Schritt neu.
 *
 * Eine Ebene (#2385): Die empfohlenen Antworten sind gewählt, „Weiter“ genügt. Mit ihnen gelten die Rechte der Pakete als
 * erteilt; bei anderen Antworten zeigt der Schritt „Pakete“ sie einzeln (#1997, `ausfuehrlich`). Das steht unter den Fragen.
 *
 * „Alles erledigen“ (#2618) nimmt der Server nur mit Bestätigung an, wie in der Werkbank: Der Schritt zeigt, was Ablago
 * dann selbst tut, und „Verstanden und weiter“ bestätigt genau das. „Zurück“ bestätigt nichts.
 */
export function DarfSchritt({ s, zurWahl, leiste }: { s: Sammlung; zurWahl: () => void; leiste: Leiste }) {
  const hoechstens = s.darf?.hoechstens ?? {};
  const [wahl, setWahl] = useState<Darf>(() => {
    const vorgabe = empfohlenesDarf(hoechstens);
    return {
      pakete: gedeckelt('pakete', s.darf?.pakete ?? vorgabe.pakete, hoechstens),
      selbst: gedeckelt('selbst', s.darf?.selbst ?? vorgabe.selbst, hoechstens),
    };
  });
  const darf = { ...wahl, ...(Object.keys(hoechstens).length ? { hoechstens } : {}) };
  const [probleme, setProbleme] = useState<string[] | undefined>(s.probleme.darf);
  const x = useSenden();
  const alles = wahl.selbst === 'alles';
  // „Ändern“ nach dem Abbruch wegen der fehlenden Bestätigung: gleich dorthin, wo sie steht.
  const folgen = useRef<HTMLDivElement>(null);
  const [dorthin] = useState(() => !!holeStand().aendern && darfUnbestaetigt(s));
  useEffect(() => {
    if (!dorthin) return;
    folgen.current?.focus({ preventScroll: true });
    folgen.current?.scrollIntoView({ block: 'center' });
  }, [dorthin]);
  const merke = (bestaetigt: boolean) =>
    setzeSammlung((a) => {
      const anders = !!a.pakete && (a.darf?.pakete ?? DARF_VORGABE.pakete) !== wahl.pakete;
      const neu: Sammlung = {
        ...a,
        darf,
        ...(bestaetigt || !alles ? { darfBestaetigt: alles ? wahl.pakete : undefined } : {}),
        // Andere Grenze: Die bisherige Auswahl passt vielleicht nicht mehr – Ablago wählt im nächsten Schritt neu.
        ...(anders ? { pakete: null, paketeAuswahl: undefined, besucht: a.besucht.filter((b) => b !== 'pakete') } : {}),
      };
      return darfUnbestaetigt(neu) ? { ...neu, besucht: neu.besucht.filter((b) => b !== 'darf') } : neu;
    });
  return (
    <Rahmen aktiv={NR.darf} titel={t('einrichtung.darf.titel')} unter={t('einrichtung.darf.unter')} leiste={leiste}>
      <form className="stapel" onSubmit={(e) => e.preventDefault()}>
        <Probleme liste={probleme} />
        <p className="klein">
          {t('einrichtung.darf.empfohlen')} <HilfeVerweis ort="werkbank.darf.entscheiden">{t('werkbank.darf.entscheiden')}</HilfeVerweis>
        </p>
        <DarfFrage
          frage={t('werkbank.darf.frage.pakete')}
          antworten={PAKETE_GRENZEN}
          bereich="pakete"
          wert={wahl.pakete}
          vorgabe={DARF_VORGABE.pakete}
          gesperrt={(a) => ueberHoechstwert(hoechstens, { pakete: a })}
          setze={(pakete) => setWahl((w) => ({ ...w, pakete }))}
        />
        <DarfFrage
          frage={t('werkbank.darf.frage.selbst')}
          antworten={SELBST_STUFEN}
          bereich="selbst"
          wert={wahl.selbst}
          vorgabe={DARF_VORGABE.selbst}
          gesperrt={(a) => ueberHoechstwert(hoechstens, { selbst: a })}
          zusatz={alles && wahl.pakete === 'netz' ? t('werkbank.darf.selbst.alles.netz') : undefined}
          setze={(selbst) => setWahl((w) => ({ ...w, selbst }))}
        />
        {alles && (
          <div className="hinweis info" ref={folgen} tabIndex={-1} role="group" aria-labelledby="darf-folgen">
            <p id="darf-folgen">
              <strong>{t('einrichtung.darf.folgen')}</strong>
            </p>
            <ul>
              <li>{t('einrichtung.darf.folgen.ablago')}</li>
              {wahl.pakete !== 'keine' && (
                <>
                  <li>{t('einrichtung.darf.folgen.pakete')}</li>
                  <li>{t(`werkbank.darf.selbst.alles.pakete.${wahl.pakete}`)}</li>
                </>
              )}
            </ul>
          </div>
        )}
        <p className="leise klein" aria-live="polite">
          {t(ausfuehrlich({ ...s, darf }) ? 'einrichtung.darf.rechte.einzeln' : 'einrichtung.darf.rechte.erteilt')}{' '}
          {t('einrichtung.darf.spaeter')}
        </p>
        <Navigation
          sendet={x.sendet}
          fehler={x.fehler}
          zurueck={() => {
            // Beim Ändern nach einem Fehler verwirft „Zurück zum Einrichten“ die Änderung.
            if (!holeStand().aendern) merke(false);
            zurueckVon('darf', zurWahl);
          }}
          weiterText={alles ? t(holeStand().aendern ? 'einrichtung.darf.verstanden.lauf' : 'einrichtung.darf.verstanden') : undefined}
          weiter={() =>
            void x.los(async () => {
              merke(true);
              const p = await pruefeSchritt('darf');
              setProbleme(p);
              if (!p.length) weiterVon('darf');
            })
          }
        />
      </form>
    </Rahmen>
  );
}
