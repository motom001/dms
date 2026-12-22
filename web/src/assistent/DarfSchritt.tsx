import { useState } from 'react';
import { DARF_VORGABE, PAKETE_GRENZEN, SELBST_STUFEN, ueberHoechstwert, type Darf } from '../../../shared/src/darf';
import { t } from '../sprache';
import { FeldGruppe } from '../bausteine';
import { HilfeVerweis } from '../Hilfe';
import { DarfFrage } from '../werkbank/uebersicht/DarfFrage';
import { Navigation, Probleme, pruefeSchritt, useSenden, weiterVon, zurueckVon } from './ablauf';
import { NR, Rahmen, type Leiste } from './rahmen';
import { ausfuehrlich, setzeSammlung, type Sammlung } from './stand';

/**
 * „Was darf Ablago?“ (#1566) vor den Paketen: die beiden Fragen aus #1562 mit demselben Bedienelement wie die Karte in
 * der Werkbank-Übersicht – je Frage eine Knopfreihe, darunter nur die Erklärung der gewählten Antwort (#2385).
 * Vorausgewählt sind die empfohlenen Antworten; Höchstwerte des Anbieters aus der Konfigurationsdatei sperren, was
 * darüber liegt. Gespeichert wird erst mit „Jetzt einrichten“. Ändert sich die Antwort auf Frage 1, wählt Ablago die
 * Pakete im nächsten Schritt neu.
 *
 * Mit einem Klick (#1997): Oben steht „Empfohlen“ mit einem Satz, was das heißt; erst „Anpassen“ klappt die beiden Fragen
 * auf. Mit „Empfohlen“ gelten die Rechte der Pakete innerhalb der Grenze als erteilt (Schritt „Pakete“ fragt nicht noch
 * einmal). Wer die Werkbank auf „Alles“ stellt, sieht die Fragen gleich offen.
 */
export function DarfSchritt({ s, zurWahl, leiste }: { s: Sammlung; zurWahl: () => void; leiste: Leiste }) {
  const hoechstens = s.darf?.hoechstens ?? {};
  // Vorgabe, aber nie über dem Höchstwert des Anbieters.
  const gedeckelt = (d: Darf): Darf => ({
    pakete: hoechstens.pakete && ueberHoechstwert(hoechstens, { pakete: d.pakete }) ? hoechstens.pakete : d.pakete,
    selbst: hoechstens.selbst && ueberHoechstwert(hoechstens, { selbst: d.selbst }) ? hoechstens.selbst : d.selbst,
  });
  const empfohlen = gedeckelt(DARF_VORGABE);
  const [wahl, setWahl] = useState<Darf>(() =>
    gedeckelt({ pakete: s.darf?.pakete ?? DARF_VORGABE.pakete, selbst: s.darf?.selbst ?? DARF_VORGABE.selbst }),
  );
  const [anpassen, setAnpassen] = useState<boolean>(() => ausfuehrlich(s));
  const [probleme, setProbleme] = useState<string[] | undefined>(s.probleme.darf);
  const x = useSenden();
  const merke = () =>
    setzeSammlung((a) => {
      const anders = !!a.pakete && (a.darf?.pakete ?? DARF_VORGABE.pakete) !== (anpassen ? wahl : empfohlen).pakete;
      return {
        ...a,
        darf: { ...(anpassen ? wahl : empfohlen), ...(Object.keys(hoechstens).length ? { hoechstens } : {}) },
        darfAnpassen: anpassen,
        // Andere Grenze: Die bisherige Auswahl passt vielleicht nicht mehr – Ablago wählt im nächsten Schritt neu.
        ...(anders ? { pakete: null, paketeAuswahl: undefined, besucht: a.besucht.filter((b) => b !== 'pakete') } : {}),
      };
    });
  return (
    <Rahmen aktiv={NR.darf} titel={t('einrichtung.darf.titel')} unter={t('einrichtung.darf.unter')} leiste={leiste}>
      <form className="stapel" onSubmit={(e) => e.preventDefault()}>
        <Probleme liste={probleme} />
        <FeldGruppe beschriftung={t('einrichtung.darf.wie')}>
          <div className="wahlkarten">
            {[false, true].map((ja) => (
              <label key={String(ja)} className={`wahlkarte${anpassen === ja ? ' gewaehlt' : ''}`}>
                <input
                  type="radio"
                  name="darf-art"
                  checked={anpassen === ja}
                  onChange={() => {
                    setAnpassen(ja);
                    if (!ja) setWahl(empfohlen);
                  }}
                />
                <span className="wahlkarte-text">
                  <strong>{t(ja ? 'einrichtung.darf.anpassen' : 'einrichtung.darf.empfohlen')}</strong>
                  <span className="leise klein">
                    {ja
                      ? t('einrichtung.darf.anpassen.text')
                      : `${t.frei(`werkbank.darf.pakete.${empfohlen.pakete}.satz`)} ${t.frei(`werkbank.darf.selbst.${empfohlen.selbst}.satz`)} ${t('einrichtung.darf.empfohlen.text')}`}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </FeldGruppe>
        {anpassen && (
          <>
            <p className="klein">
              <HilfeVerweis ort="werkbank.darf.entscheiden">{t('werkbank.darf.entscheiden')}</HilfeVerweis>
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
              zusatz={wahl.selbst === 'alles' && wahl.pakete === 'netz' ? t('werkbank.darf.selbst.alles.netz') : undefined}
              setze={(selbst) => setWahl((w) => ({ ...w, selbst }))}
            />
          </>
        )}
        <p className="leise klein">{t('einrichtung.darf.spaeter')}</p>
        <Navigation
          sendet={x.sendet}
          fehler={x.fehler}
          zurueck={() => {
            merke();
            zurueckVon('darf', zurWahl);
          }}
          weiter={() =>
            void x.los(async () => {
              merke();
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
