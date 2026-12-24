import { useMemo, useState } from 'react';
import { Knopf, KnopfLink } from '../../bausteine';
import {
  ergaenzungenZuInstallierten,
  OFFIZIELLER_KATALOG,
  passendeErgaenzungen,
  type ErgaenzungenZu,
  type PassendeErgaenzung,
} from '../../../../shared/src/pakete';
import { useKonto } from '../../konto';
import { t } from '../../sprache';
import type { PaketeZustand } from '../paketeZustand';

/**
 * Neue Ergänzungen zu installierten Paketen (#1720): Nach „Nach neuen Versionen suchen“ steht oben ein Hinweis wie
 * „Neu für Fahrzeuge: Abruf beim KBA“, mit Knopf zum Installieren. Nichts wird von selbst installiert – Ergänzungen mit
 * Netz sollen bewusst nicht mit dem Hauptpaket kommen. Zusatzsprachen (#2382) stehen nur da, wenn Dokumente in dieser
 * Sprache vorliegen; bei „Alles erledigen, ich prüfe danach“ installiert der Server sie beim Abruf, und das steht hier. „Ausblenden“ merkt sich der Browser je Benutzer (reiner Komfort,
 * wie der Expertenmodus); kommt später eine weitere Ergänzung dazu, steht sie wieder da.
 */

/** Ausgeblendete Ergänzungen (Ids), im Browser je Benutzer gemerkt. */
function useAusgeblendet(): [ReadonlySet<string>, (ids: string[]) => void] {
  const { ich } = useKonto();
  const schluessel = `dms:pakete-ergaenzungen-ausgeblendet:${ich.id}`;
  const [aus, setAus] = useState<ReadonlySet<string>>(() => {
    try {
      const roh: unknown = JSON.parse(localStorage.getItem(schluessel) ?? '[]');
      return new Set(Array.isArray(roh) ? roh.filter((x): x is string => typeof x === 'string') : []);
    } catch {
      return new Set();
    }
  });
  const ausblenden = (ids: string[]) => {
    const neu = new Set([...aus, ...ids]);
    setAus(neu);
    try {
      localStorage.setItem(schluessel, JSON.stringify([...neu]));
    } catch {
      /* nur für diese Sitzung */
    }
  };
  return [aus, ausblenden];
}

/** Die neuen Ergänzungen nach dem Abruf (ohne ausgeblendete) und wie man sie ausblendet. */
export function useNeueErgaenzungen(z: PaketeZustand) {
  const [aus, ausblenden] = useAusgeblendet();
  const liste = useMemo(
    () =>
      z.kataloge && z.stand
        ? passendeErgaenzungen(
            ergaenzungenZuInstallierten(z.stand.installiert, z.kataloge.liste, z.stand.dms, aus, z.stand.land),
            z.kataloge.sprachen ?? { erkannt: {}, entfernt: [] },
          )
        : [],
    [z.kataloge, z.stand, aus],
  );
  return {
    liste,
    vonSelbst: z.kataloge?.sprachen?.installiert ?? [],
    anzahl: liste.reduce((n, g) => n + g.ergaenzungen.length, 0),
    ausblenden,
  };
}
export type NeueErgaenzungenZustand = ReturnType<typeof useNeueErgaenzungen>;

/** „Fahrzeuge – Abruf beim KBA“ → „Abruf beim KBA“ (wie bei „Dazu passend“). */
const kurz = (name: string) => (name.includes(' – ') ? name.slice(name.lastIndexOf(' – ') + 3) : name);

/** Name im Hinweis; bei Zusatzsprachen mit der Zahl der Dokumente: „Zusatzsprache Französisch (12 Dokumente)“. */
const mitAnzahl = (name: string, anzahl: number | undefined) =>
  anzahl ? t('werkbank.pakete.ergaenzungen-neu.dokumente', { name: kurz(name), anzahl }) : kurz(name);
const benannt = (e: PassendeErgaenzung) => mitAnzahl(e.name, e.dokumente);

/** Wohin der Knopf führt: eine Ergänzung auf ihre Seite, mehrere zum Hauptpaket („Dazu passend“, mit Häkchen). */
function ziel(g: ErgaenzungenZu): string {
  const quelle = g.quelle === OFFIZIELLER_KATALOG ? '' : `?quelle=${encodeURIComponent(g.quelle)}`;
  return g.ergaenzungen.length === 1 ? `/werkbank/pakete/${g.ergaenzungen[0].id}${quelle}` : `/werkbank/pakete/${g.haupt.id}`;
}

/** Bei „Alles erledigen, ich prüfe danach“ (#2382): welche Zusatzsprachen Ablago beim Abruf selbst installiert hat. */
export function VonSelbstInstalliert({ n }: { n: NeueErgaenzungenZustand }) {
  if (!n.vonSelbst.length) return null;
  return (
    <section className="hinweis gut stapel" role="status">
      <p>
        {t('werkbank.pakete.ergaenzungen-neu.von-selbst', {
          namen: n.vonSelbst.map((e) => mitAnzahl(e.name, e.anzahl)).join(', '),
        })}
      </p>
      <div className="knoepfe">
        <KnopfLink to="/werkbank/pakete/texterkennung" groesse="klein">
          {t('werkbank.pakete.ergaenzungen-neu.von-selbst-ansehen')}
        </KnopfLink>
      </div>
    </section>
  );
}

export function NeueErgaenzungen({ n }: { n: NeueErgaenzungenZustand }) {
  if (!n.liste.length) return null;
  return (
    <section
      className="hinweis info stapel"
      aria-label={t('werkbank.pakete.ergaenzungen-neu.titel')}
      data-anker="werkbank.pakete.ergaenzungen-neu">
      <p>
        <strong>{t('werkbank.pakete.ergaenzungen-neu.titel')}</strong> – {t('werkbank.pakete.ergaenzungen-neu.text')}
      </p>
      <ul className="stapel">
        {n.liste.map((g) => {
          const namen = g.ergaenzungen.slice(0, 3).map(benannt);
          const mehr = g.ergaenzungen.length - namen.length;
          return (
            <li key={`${g.quelle}|${g.haupt.id}`}>
              <p>
                {t('werkbank.pakete.ergaenzungen-neu.zeile', {
                  haupt: g.haupt.name,
                  namen:
                    mehr > 0
                      ? t('werkbank.pakete.ergaenzungen-neu.und-weitere', { namen: namen.join(', '), anzahl: mehr })
                      : namen.join(', '),
                })}
              </p>
              <div className="knoepfe">
                <KnopfLink to={ziel(g)} groesse="klein">
                  {t('werkbank.pakete.ergaenzungen-neu.installieren', { anzahl: g.ergaenzungen.length })}
                </KnopfLink>
                <Knopf groesse="klein" onClick={() => n.ausblenden(g.ergaenzungen.map((e) => e.id))}>
                  {t('werkbank.pakete.ergaenzungen-neu.ausblenden')}
                </Knopf>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
