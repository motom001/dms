import { useCallback, useEffect, useState } from 'react';
import { paketeDerThemen, THEMEN, type Thema, type ThemenAngebot } from '../../../shared/src/kennenlernen-pakete';
import { darfVerwalten } from '../../../shared/src/verwaltungsrecht';
import { kontoApi } from '../api/konto';
import { HakenFeld, Knopf } from '../bausteine';
import { useDaten } from '../daten';
import { useKonto } from '../konto';
import { t } from '../sprache';
import { imVerwaltungsmodus } from '../verwaltungsmodus';
import { noetigePakete, Pakete } from './Pakete';
import { oeffneKennenlernen, starteThemen, useKennenlernen } from './stand';
import s from './Kennenlernen.module.css';

/**
 * „Worum soll sich Ablago kümmern?“ (#2637): Themen zum Ankreuzen für alle, die das Kennenlernen übersprungen haben oder für
 * deren Land es keine Fragen gibt. Der Server bietet sie nur denen an, die Pakete verwalten, und nur, solange noch kein Paket mit
 * Mappentypen da ist.
 */
const AUS = 'themen_aus';

const titel = (x: Thema) => t(`entdecken.themen.${x}`);

/**
 * Was es anzubieten gibt; `null`, solange das Gespräch läuft, etwas entsteht oder die Person die Karte ausgeblendet hat.
 * `sonstPakete`: Statt der Karte passt ein Verweis auf die Pakete, weil die Person sie verwaltet und gerade keine kommen.
 */
export function useThemenAngebot(): { angebot: ThemenAngebot | null; sonstPakete: boolean } {
  const { ich } = useKonto();
  const { geladen, offen, gespraech, lauf } = useKennenlernen(true);
  const { einstellungen, stand } = useDaten();
  const [angebot, setAngebot] = useState<ThemenAngebot | null>(null);
  const zustand = gespraech?.stand.zustand;
  const uebersprungen = !gespraech || zustand === 'allein' || (zustand === 'pause' && !gespraech.stand.seite);
  const zeigen = geladen && !offen && !lauf && uebersprungen && !einstellungen[AUS];
  const lade = useCallback(async () => {
    const x = zeigen ? await kontoApi.themen().catch(() => null) : null;
    return x?.themen.length ? x : null;
  }, [zeigen]);
  useEffect(() => {
    let aktuell = true;
    void lade().then((x) => aktuell && setAngebot(x));
    return () => {
      aktuell = false;
    };
  }, [lade, stand]);
  const gezeigt = zeigen ? angebot : null;
  return { angebot: gezeigt, sonstPakete: !gezeigt && !lauf && (ich.rolle === 'admin' || darfVerwalten(ich)) };
}

export function ThemenKarte({ angebot }: { angebot: ThemenAngebot }) {
  const { gespraech } = useKennenlernen(true);
  const { setzeEinstellung } = useDaten();
  const { verwaltungsmodus, aktualisieren } = useKonto();
  const [gewaehlt, setGewaehlt] = useState<Thema[]>([]);
  const [zugestimmt, setZugestimmt] = useState<string[]>([]);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState('');
  const { themen, wissen } = angebot;
  const noetig = noetigePakete(paketeDerThemen(gewaehlt), wissen, zugestimmt);
  const fuer = ({ id }: { id: string }) => {
    const x = gewaehlt.filter((y) => (THEMEN[y].pakete as readonly string[]).includes(id));
    return x.length ? x.map(titel) : undefined;
  };
  const starte = async () => {
    setFehler('');
    setLaeuft(true);
    try {
      if (await imVerwaltungsmodus(!!verwaltungsmodus?.aktiv, () => starteThemen(gewaehlt, zugestimmt))) await aktualisieren();
    } catch (f) {
      setFehler(t('entdecken.kennenlernen.fehler', { meldung: (f as Error).message }));
    } finally {
      setLaeuft(false);
    }
  };
  return (
    <section className={s.merkliste} aria-labelledby="themen-titel">
      <h2 id="themen-titel">{t('entdecken.themen')}</h2>
      <p className="leise">{t('entdecken.themen.text')}</p>
      <fieldset className={s.themenwahl} aria-labelledby="themen-titel">
        {themen.map((x) => (
          <HakenFeld key={x} beschriftung={titel(x)}>
            <input
              type="checkbox"
              checked={gewaehlt.includes(x)}
              onChange={(e) => setGewaehlt(e.target.checked ? [...gewaehlt, x] : gewaehlt.filter((y) => y !== x))}
            />
          </HakenFeld>
        ))}
      </fieldset>
      {gewaehlt.length > 0 && (
        <div className={s.vorschlag}>
          <Pakete fuer={fuer} wissen={wissen} noetig={noetig} zugestimmt={zugestimmt} stimmeZu={setZugestimmt} klick={false} />
        </div>
      )}
      {fehler && <p role="alert">{fehler}</p>}
      <div className={`${s.aktionen} ${s.mehr}`}>
        {noetig.kommen.length > 0 && (
          <Knopf art="haupt" laeuft={laeuft} onClick={() => void starte()}>
            {t('entdecken.kennenlernen.einrichten')}
          </Knopf>
        )}
        {gespraech && <Knopf onClick={() => oeffneKennenlernen()}>{t('entdecken.themen.kennenlernen')}</Knopf>}
        <Knopf onClick={() => setzeEinstellung(AUS, true)}>{t('entdecken.kennenlernen.nachtrag.aus')}</Knopf>
      </div>
    </section>
  );
}
