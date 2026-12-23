import { useEffect, useState } from 'react';
import { t } from '../../sprache';
import { Knopf } from '../../bausteine';
import { HilfeVerweis } from '../../Hilfe';
import { betriebApi } from '../../api/betrieb';
import { ApiFehler } from '../../api/anfrage';
import { useKonto } from '../../konto';
import { darfBereich, hatGesamt } from '../../../../shared/src/verwaltungsrecht';
import { DARF_VORGABE, PAKETE_GRENZEN, SELBST_STUFEN, ueberHoechstwert, type Darf, type DarfStand } from '../../../../shared/src/darf';
import type { UebersichtZustand } from './zustand';
import { DarfFrage } from './DarfFrage';
import { Feinabstimmung } from './Feinabstimmung';
import { ZuordnenAusnahmen } from './ZuordnenAusnahmen';

/** Paket über der neuen Grenze, wie der Server es beim Senken nennt (#1562, #1563). */
interface Betroffen {
  id: string;
  name: string;
  grund: string;
}

/**
 * Karte „Was Ablago darf“ (#1562) ganz oben in der Übersicht: die beiden gewählten Antworten als zwei Sätze, dazu
 * „Ändern …“ mit denselben zwei Fragen. Je Frage eine Knopfreihe, darunter nur die Erklärung der gewählten Antwort
 * (#2385); „Was passt zu uns?“ führt zur Entscheidungshilfe. Antworten über dem Höchstwert des Anbieters sind gesperrt.
 * Keine Stufennummern – nur Antworten in Worten. Bei „Auch Helfer, die Dienste im Netz nutzen“ darunter aufklappbar die
 * Feinabstimmung (#1635): welche Mappentypen an Dienste im Netz gehen dürfen. Gibt es Mappentypen mit „Hier nie automatisch
 * zuordnen“, stehen sie darunter mit „Alle angleichen“ (#1639).
 */
export function WasAblagoDarf({ u }: { u: UebersichtZustand }) {
  const d = u.stand?.darf;
  // Ältere Server ohne „Was Ablago darf“: keine Karte.
  return d ? <DarfKarte d={d} u={u} /> : null;
}

function DarfKarte({ d, u }: { d: DarfStand; u: UebersichtZustand }) {
  const { ich } = useKonto();
  const [offen, setOffen] = useState(false);
  // Gerade auf „Alles erledigen“ gewechselt (#2186): die Post, die schon da war, nachbearbeiten anbieten.
  const [nachher, setNachher] = useState(false);
  return (
    <section id="was-ablago-darf" className="blatt darf-karte" aria-labelledby="was-ablago-darf-titel" data-anker="werkbank.darf">
      <h2 id="was-ablago-darf-titel" className="h3">
        {t('werkbank.darf.titel')}
      </h2>
      {offen ? (
        <DarfAendern
          d={d}
          u={u}
          schliessen={(neu) => {
            setOffen(false);
            setNachher(neu?.selbst === 'alles' && d.selbst !== 'alles');
          }}
        />
      ) : (
        <>
          {nachher && <PostNachbearbeiten />}
          <p>
            {t.frei(`werkbank.darf.pakete.${d.pakete}.satz`)} {t.frei(`werkbank.darf.selbst.${d.selbst}.satz`)}
          </p>
          {hatGesamt(ich) && (
            <div className="knoepfe">
              <Knopf groesse="klein" onClick={() => setOffen(true)}>
                {t('werkbank.darf.aendern')}
              </Knopf>
            </div>
          )}
          {darfBereich(ich, 'typen') && <ZuordnenAusnahmen u={u} />}
          {d.pakete === 'netz' && hatGesamt(ich) && <Feinabstimmung />}
        </>
      )}
    </section>
  );
}

/** „Ändern …“: beide Fragen, Speichern und Abbrechen; beim Senken vorher die Pakete, die nicht mehr passen. */
function DarfAendern({ d, u, schliessen }: { d: DarfStand; u: UebersichtZustand; schliessen(neu?: Darf): void }) {
  const [wahl, setWahl] = useState<Darf>({ pakete: d.pakete, selbst: d.selbst });
  const [sendet, setSendet] = useState(false);
  const [fehler, setFehler] = useState<string>();
  const [betroffen, setBetroffen] = useState<Betroffen[] | null>(null);
  // „Alles erledigen“ (#1568): erst die Liste dessen, was dann direkt ändert, dann mit Bestätigung speichern.
  const [direkt, setDirekt] = useState<string[] | null>(null);
  const speichern = async () => {
    setSendet(true);
    setFehler(undefined);
    try {
      // Senken (#1563): erst die Liste, dann mit Bestätigung anhalten und speichern.
      await betriebApi.darfSetzen({ ...wahl, ...(betroffen || direkt ? { bestaetigt: true } : {}) });
      await u.laden();
      schliessen(wahl);
    } catch (e) {
      const d = e instanceof ApiFehler ? (e.details as { betroffen?: Betroffen[]; direkt?: string[] } | undefined) : undefined;
      if (d?.betroffen?.length) setBetroffen(d.betroffen);
      else if (d?.direkt?.length) setDirekt(d.direkt);
      else setFehler((e as Error).message);
    } finally {
      setSendet(false);
    }
  };
  return (
    <form
      className="stapel"
      onSubmit={(e) => {
        e.preventDefault();
        void speichern();
      }}>
      <p className="leise klein">
        {t('werkbank.darf.unter')} <HilfeVerweis ort="werkbank.darf.entscheiden">{t('werkbank.darf.entscheiden')}</HilfeVerweis>
      </p>
      <DarfFrage
        frage={t('werkbank.darf.frage.pakete')}
        antworten={PAKETE_GRENZEN}
        bereich="pakete"
        wert={wahl.pakete}
        vorgabe={DARF_VORGABE.pakete}
        gesperrt={(a) => ueberHoechstwert(d.hoechstens, { pakete: a })}
        setze={(pakete) => {
          setBetroffen(null);
          setDirekt(null);
          setWahl((w) => ({ ...w, pakete }));
        }}
      />
      <DarfFrage
        frage={t('werkbank.darf.frage.selbst')}
        antworten={SELBST_STUFEN}
        bereich="selbst"
        wert={wahl.selbst}
        vorgabe={DARF_VORGABE.selbst}
        gesperrt={(a) => ueberHoechstwert(d.hoechstens, { selbst: a })}
        zusatz={wahl.selbst === 'alles' && wahl.pakete === 'netz' ? t('werkbank.darf.selbst.alles.netz') : undefined}
        folge={wahl.selbst === 'alles' && wahl.pakete !== 'keine' ? t(`werkbank.darf.selbst.alles.pakete.${wahl.pakete}`) : undefined}
        setze={(selbst) => {
          setDirekt(null);
          setWahl((w) => ({ ...w, selbst }));
        }}
      />
      {direkt && (
        <div className="hinweis" role="alert">
          <p>
            <strong>{t('werkbank.darf.direkt.titel')}</strong>
          </p>
          <ul>
            {direkt.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
      )}
      {betroffen && (
        <div className="hinweis warn" role="alert">
          <p>
            <strong>{t('werkbank.darf.senken.titel')}</strong>
          </p>
          <ul>
            {betroffen.map((x) => (
              <li key={x.id}>{x.grund}</li>
            ))}
          </ul>
          <p>{t('werkbank.darf.senken.anhalten')}</p>
        </div>
      )}
      {fehler && <p className="fehlertext">{fehler}</p>}
      <div className="knoepfe">
        <Knopf art="haupt" type="submit" laeuft={sendet}>
          {betroffen
            ? t('werkbank.darf.senken.bestaetigen')
            : direkt
              ? t('werkbank.darf.direkt.bestaetigen')
              : t('werkbank.darf.speichern')}
        </Knopf>
        <Knopf onClick={() => schliessen()}>{t('werkbank.darf.abbrechen')}</Knopf>
      </div>
    </form>
  );
}

/**
 * Nach dem Wechsel auf „Alles erledigen“ (#2186): Post, die vorher kam, wurde nur vorgelegt. Ablago bietet an, sie
 * jetzt so zu behandeln wie neue Post – mit Zahl; was dabei geschieht, steht danach unter „Zum Nachsehen“.
 */
function PostNachbearbeiten() {
  const [anzahl, setAnzahl] = useState<number | null>(null);
  const [gestartet, setGestartet] = useState<number | null>(null);
  const [sendet, setSendet] = useState(false);
  const [fehler, setFehler] = useState<string>();
  useEffect(() => {
    betriebApi.postNachbearbeitenZahl().then(
      (r) => setAnzahl(r.anzahl),
      () => setAnzahl(0),
    );
  }, []);
  if (gestartet != null)
    return (
      <p className="hinweis gut" role="status">
        {t('werkbank.darf.nachbearbeiten.laeuft', { anzahl: gestartet })}
      </p>
    );
  if (!anzahl) return null;
  return (
    <div className="hinweis" role="status">
      <p>{t('werkbank.darf.nachbearbeiten.frage', { anzahl: anzahl })}</p>
      {fehler && <p className="fehlertext">{fehler}</p>}
      <div className="knoepfe">
        <Knopf
          groesse="klein"
          art="haupt"
          laeuft={sendet}
          onClick={async () => {
            setSendet(true);
            setFehler(undefined);
            try {
              setGestartet((await betriebApi.postNachbearbeiten()).anzahl);
            } catch (e) {
              setFehler((e as Error).message);
            } finally {
              setSendet(false);
            }
          }}>
          {t('werkbank.darf.nachbearbeiten.knopf', { anzahl: anzahl })}
        </Knopf>
        <Knopf groesse="klein" onClick={() => setAnzahl(0)}>
          {t('werkbank.darf.nachbearbeiten.nein')}
        </Knopf>
      </div>
    </div>
  );
}
