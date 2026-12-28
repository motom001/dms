import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { kennenlernText, type GespraechStand, type Kennenlernen as Fragen } from '../../../shared/src/kennenlernen';
import { Durchgang } from '../../../shared/src/kennenlernen-ablauf';
import { folgenAus } from '../../../shared/src/kennenlernen-folgen';
import { mitPaketen, paketeMitTeilen, type KennenlernenPakete } from '../../../shared/src/kennenlernen-pakete';
import { vorschlaege, type KennenlernenEingerichtet, type KennenlernenStand } from '../../../shared/src/kennenlernen-stand';
import { sprache } from '../../../shared/src/sprache';
import { kontoApi } from '../api/konto';
import { HakenFeld, Knopf } from '../bausteine';
import { useDaten } from '../daten';
import { useKonto } from '../konto';
import { t } from '../sprache';
import { imVerwaltungsmodus } from '../verwaltungsmodus';
import { Eingerichtet, Laeuft } from './Fertig';
import { mitAnbieternIm, VorgeschlageneMappen } from './Mappen';
import { AndereLaender } from './AndereLaender';
import { fuerMappen, noetigePakete, Pakete } from './Pakete';
import { laufVorbei, pausiere, richteEin, richteImHintergrundEin, schalteUm, schliesseKennenlernen, useKennenlernen } from './stand';
import { mitNamen } from './texte';
import { weitergegebenes, WeitergegebenListe } from './Weiter';
import s from './Kennenlernen.module.css';

/**
 * Nach der letzten Frage (#2521, #2656): Dank, dann was Ablago vorbereiten würde – jeder Punkt abwählbar – und welche Pakete
 * dafür kommen. Erst „So einrichten“ holt sie und legt danach die Mappen an.
 */
export const ARTEN = ['mappe', 'fehlt', 'naechstes', 'notiz'] as const;

interface VorschlagProps {
  fragen: Fragen;
  stand: KennenlernenStand;
  g: GespraechStand;
  /** Ohne Themen steht der Dank gleich hier. */
  dank: boolean;
  titelRef: React.RefObject<HTMLHeadingElement | null>;
  zurueck(): void;
}

/** Der Vorschlag ist lang, der Knopf steht darunter fest: Die Meldung kommt von selbst ins Bild (#2584). */
const insBild = (p: HTMLElement | null) => p?.scrollIntoView({ block: 'nearest' });

export function Vorschlag({ fragen, stand, g, dank, titelRef, zurueck }: VorschlagProps) {
  const x = useEinrichten(fragen, stand, g);
  const { ich } = g;
  // Was von einem früheren Mal noch wartet, steht der neuen Zusammenfassung nicht im Weg.
  const lauf = x.lauf?.zustand === 'wartet' && !x.begonnen ? undefined : x.lauf;
  const erg = lauf?.ergebnis?.eingerichtet ?? x.ergebnis;
  const imHintergrund = x.lauf?.zustand === 'laeuft';
  const seite = imHintergrund ? 'laeuft' : erg ? 'fertig' : 'wahl';
  useEffect(() => titelRef.current?.focus({ preventScroll: true }), [seite, titelRef]);
  const titel = (text: string) => (
    <h2 ref={titelRef} tabIndex={-1}>
      {text}
    </h2>
  );
  if (imHintergrund) return <Laeuft lauf={x.lauf} titel={titel} Blatt={Blatt} />;
  if (erg && !x.laeuft) return <Eingerichtet e={erg} lauf={lauf} titel={titel} Blatt={Blatt} nochmal={x.starte} />;
  const etwas = vorschlaege(x.folgen).length + weitergegebenes(x.d).length > 0;
  return (
    <>
      <Blatt>
        <Liste x={x} fragen={fragen} stand={stand} ich={ich} dank={dank} titel={titel} />
        {x.fehler && (
          <p role="alert" ref={insBild}>
            {x.fehler}
          </p>
        )}
      </Blatt>
      <div className={s.fuss}>
        <Knopf onClick={zurueck}>{t('entdecken.kennenlernen.zurueck')}</Knopf>
        {etwas && <Knopf onClick={pausiere}>{t('entdecken.kennenlernen.spaeter-weiter')}</Knopf>}
        {etwas ? (
          <Knopf art="haupt" className={s.vor} laeuft={x.laeuft} onClick={x.starte}>
            {t('entdecken.kennenlernen.einrichten')}
          </Knopf>
        ) : (
          <Knopf art="haupt" className={s.vor} onClick={() => schliesseKennenlernen('fertig')}>
            {t('entdecken.kennenlernen.fertig')}
          </Knopf>
        )}
      </div>
    </>
  );
}

interface ListeProps extends Pick<VorschlagProps, 'fragen' | 'stand' | 'dank'> {
  x: ReturnType<typeof useEinrichten>;
  ich: string;
  titel(text: string): ReactNode;
}

/** Was entsteht, jeder Punkt abwählbar, und was dafür installiert wird. */
function Liste({ x, fragen, stand, ich, dank, titel }: ListeProps) {
  const alle = vorschlaege(x.folgen);
  const schonDa = alle.filter((v) => stand.ergebnis?.mappen[v.schluessel]);
  const gefragt = weitergegebenes(x.d);
  const ohne = stand.ohne ?? [];
  const ueber =
    fragen.fuer === 'beruflich' ? t('entdecken.kennenlernen.vorschlag.titel.beruflich') : t('entdecken.kennenlernen.vorschlag.titel');
  return (
    <>
      <p className={s.wo}>{dank ? t('entdecken.kennenlernen.geschafft') : t('entdecken.kennenlernen.zusammenfassung')}</p>
      {titel(dank ? mitNamen(kennenlernText(fragen.dank, 'titel', sprache()), ich) : ueber)}
      {dank && <p className={s.wozu}>{mitNamen(kennenlernText(fragen.dank, 'text', sprache()), ich)}</p>}
      {alle.length + gefragt.length > 0 ? (
        <section className={s.vorschlag}>
          {dank && <h3>{ueber}</h3>}
          <p className="leise">{t('entdecken.kennenlernen.vorschlag.text')}</p>
          {schonDa.length > 0 && <p>{t('entdecken.kennenlernen.vorschlag.schon-da', { liste: schonDa.map((v) => v.text).join(', ') })}</p>}
          <VorgeschlageneMappen folgen={x.folgen} da={schonDa.map((v) => v.schluessel)} ohne={ohne} wissen={x.pakete.wissen} />
          <AndereLaender folgen={x.folgen} stand={stand} da={schonDa.map((v) => v.schluessel)} wissen={x.pakete.wissen} />
          {ARTEN.filter((art) => art !== 'mappe').map((art) => (
            <Gruppe
              key={art}
              art={art}
              liste={alle.filter((v) => v.art === art).map((v) => ({ ...v, text: mitAnbieternIm(v.text, x.folgen) }))}
              ohne={ohne}
            />
          ))}
          <WeitergegebenListe liste={gefragt} />
          {x.pakete.wissen && <Pakete fuer={fuerMappen(x.folgen, stand)} {...x.pakete} wissen={x.pakete.wissen} />}
        </section>
      ) : (
        <p>{t('entdecken.kennenlernen.vorschlag.leer')}</p>
      )}
    </>
  );
}

export const Blatt = ({ children, buendig }: { children: ReactNode; buendig?: boolean }) => (
  <>
    <div className={s.ringe} />
    <div className={buendig ? `${s.blatt} ${s.buendig}` : s.blatt}>{children}</div>
  </>
);

export function Gruppe({ art, liste, ohne }: { art: (typeof ARTEN)[number]; liste: ReturnType<typeof vorschlaege>; ohne: string[] }) {
  if (!liste.length) return null;
  return (
    <fieldset>
      <legend>{t.frei(`entdecken.kennenlernen.art.${art}`)}</legend>
      {liste.map((v) => (
        <HakenFeld key={v.schluessel} beschriftung={v.text}>
          <input type="checkbox" checked={!ohne.includes(v.schluessel)} onChange={(e) => schalteUm(v.schluessel, e.target.checked)} />
        </HakenFeld>
      ))}
    </fieldset>
  );
}

/**
 * Die Schritte nach „So einrichten“ (#2656): Fehlen Pakete und darf die Person sie installieren, läuft alles im Hintergrund,
 * sonst entstehen die Mappen gleich.
 */
function useEinrichten(fragen: Fragen, stand: KennenlernenStand, g: GespraechStand) {
  const d = useDaten();
  const { gespraech, lauf } = useKennenlernen(true);
  const { verwaltungsmodus, aktualisieren } = useKonto();
  const [laeuft, setLaeuft] = useState(false);
  const [begonnen, setBegonnen] = useState(false);
  const [ergebnis, setErgebnis] = useState<KennenlernenEingerichtet | null>(null);
  const [fehler, setFehler] = useState('');
  const [wissen, setWissen] = useState<KennenlernenPakete | null>(null);
  const [zugestimmt, setZugestimmt] = useState<string[]>([]);
  const folgen = folgenAus(fragen, g, sprache());
  const ids = paketeMitTeilen(folgen, stand, wissen?.pakete ?? []);
  const noetig = noetigePakete(ids, wissen, zugestimmt);
  const paket = gespraech?.paket ?? '';

  const frage = useCallback(async () => {
    const x = await kontoApi.kennenlernenPakete(paket);
    setWissen(x);
    return x;
  }, [paket]);
  // Schlägt es fehl, fragt „So einrichten“ noch einmal und zeigt dann den Fehler.
  useEffect(() => void frage().catch(() => undefined), [frage]);

  const starte = async () => {
    setFehler('');
    laufVorbei();
    setLaeuft(true);
    try {
      const x = wissen ?? (await frage());
      const { kommen } = noetigePakete(paketeMitTeilen(folgen, stand, x.pakete), x, zugestimmt);
      if (kommen.length && x.darf) {
        if (!(await imVerwaltungsmodus(!!verwaltungsmodus?.aktiv, () => richteImHintergrundEin(zugestimmt)))) return;
        setBegonnen(true);
      } else {
        const e = await richteEin();
        await d.neuLaden();
        setErgebnis(e && mitPaketen(e, x.pakete));
      }
      await aktualisieren();
    } catch (f) {
      setFehler(t('entdecken.kennenlernen.fehler', { meldung: (f as Error).message }));
    } finally {
      setLaeuft(false);
    }
  };
  return {
    folgen,
    d: new Durchgang(fragen, g, sprache()),
    pakete: { wissen, noetig, zugestimmt, stimmeZu: setZugestimmt },
    lauf: lauf?.paket === paket ? lauf : undefined,
    laeuft,
    begonnen,
    ergebnis,
    fehler: fehler || (lauf?.fehler ? t('entdecken.kennenlernen.fehler', { meldung: lauf.fehler }) : ''),
    starte: () => void starte(),
  };
}
