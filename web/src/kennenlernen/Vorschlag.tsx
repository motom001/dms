import { useEffect, useState, type ReactNode } from 'react';
import { kennenlernText, type GespraechStand, type Kennenlernen as Fragen } from '../../../shared/src/kennenlernen';
import { Durchgang } from '../../../shared/src/kennenlernen-ablauf';
import { folgenAus } from '../../../shared/src/kennenlernen-folgen';
import { vorschlaege, type KennenlernenEingerichtet, type KennenlernenStand } from '../../../shared/src/kennenlernen-stand';
import { sprache } from '../../../shared/src/sprache';
import { darfBereich } from '../../../shared/src/verwaltungsrecht';
import { paketeApi } from '../api/pakete';
import { kontoApi } from '../api/konto';
import { HakenFeld, Knopf } from '../bausteine';
import { useDaten } from '../daten';
import { useKonto } from '../konto';
import { t } from '../sprache';
import { verwaltungBeginnen } from '../verwaltungsmodus';
import { PaketeDazuholen } from '../werkbank/PaketeDazuholen';
import { merke, pausiere, richteEin, schliesseKennenlernen } from './stand';
import { mitNamen } from './texte';
import { OhneZugang, weitergegebenes, WeitergegebenListe } from './Weiter';
import s from './Kennenlernen.module.css';

/**
 * Nach der letzten Frage (#2521): Dank, dann was Ablago vorbereiten würde – jeder Punkt abwählbar. Erst „So einrichten“
 * holt fehlende Pakete auf dem gewohnten Weg (mit der Bestätigung ihrer Rechte) und legt danach die Mappen an.
 */
type Schritt = { art: 'wahl' } | { art: 'pakete'; fehlen: string[] } | { art: 'laeuft' } | { art: 'fertig'; e: KennenlernenEingerichtet };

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
  const { schritt } = x;
  useEffect(() => titelRef.current?.focus({ preventScroll: true }), [schritt.art, titelRef]);
  const titel = (text: string) => (
    <h2 ref={titelRef} tabIndex={-1}>
      {text}
    </h2>
  );
  if (schritt.art === 'pakete')
    return (
      <Blatt buendig>
        {titel(t('entdecken.kennenlernen.pakete.titel'))}
        <p className={s.wozu}>{t('entdecken.kennenlernen.pakete.text')}</p>
        <PaketeDazuholen
          nur={schritt.fehlen}
          start={schritt.fehlen}
          empfohlen={[]}
          ohneBeispielfrage
          weiter={x.anlegen}
          ueberspringen={x.anlegen}
        />
      </Blatt>
    );
  if (schritt.art === 'laeuft') return <Blatt>{titel(t('entdecken.kennenlernen.laeuft'))}</Blatt>;
  if (schritt.art === 'fertig') return <Eingerichtet e={schritt.e} titel={titel} nochmal={x.starte} />;
  const alle = vorschlaege(x.folgen);
  const schonDa = alle.filter((v) => stand.ergebnis?.mappen[v.schluessel]);
  const gefragt = weitergegebenes(x.d);
  const etwas = alle.length + gefragt.length > 0;
  const ueber =
    fragen.fuer === 'beruflich' ? t('entdecken.kennenlernen.vorschlag.titel.beruflich') : t('entdecken.kennenlernen.vorschlag.titel');
  return (
    <>
      <Blatt>
        <p className={s.wo}>{dank ? t('entdecken.kennenlernen.geschafft') : t('entdecken.kennenlernen.zusammenfassung')}</p>
        {titel(dank ? mitNamen(kennenlernText(fragen.dank, 'titel', sprache()), ich) : ueber)}
        {dank && <p className={s.wozu}>{mitNamen(kennenlernText(fragen.dank, 'text', sprache()), ich)}</p>}
        {etwas ? (
          <section className={s.vorschlag}>
            {dank && <h3>{ueber}</h3>}
            <p className="leise">{t('entdecken.kennenlernen.vorschlag.text')}</p>
            {schonDa.length > 0 && (
              <p>{t('entdecken.kennenlernen.vorschlag.schon-da', { liste: schonDa.map((v) => v.text).join(', ') })}</p>
            )}
            {ARTEN.map((art) => (
              <Gruppe key={art} art={art} liste={alle.filter((v) => v.art === art && !schonDa.includes(v))} ohne={stand.ohne ?? []} />
            ))}
            <WeitergegebenListe liste={gefragt} />
          </section>
        ) : (
          <p>{t('entdecken.kennenlernen.vorschlag.leer')}</p>
        )}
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
          <Knopf art="haupt" className={s.vor} onClick={x.starte}>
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
          <input
            type="checkbox"
            checked={!ohne.includes(v.schluessel)}
            onChange={(e) => merke({ ohne: e.target.checked ? ohne.filter((o) => o !== v.schluessel) : [...ohne, v.schluessel] })}
          />
        </HakenFeld>
      ))}
    </fieldset>
  );
}

/** Die Schritte nach „So einrichten“: fehlende Pakete holen (im Verwaltungsmodus), dann anlegen. */
function useEinrichten(fragen: Fragen, stand: KennenlernenStand, g: GespraechStand) {
  const d = useDaten();
  const { ich: person, verwaltungsmodus, aktualisieren } = useKonto();
  const [schritt, setSchritt] = useState<Schritt>({ art: 'wahl' });
  const [fehler, setFehler] = useState('');
  const [begonnen, setBegonnen] = useState(false);
  const folgen = folgenAus(fragen, g, sprache());
  const durchgang = new Durchgang(fragen, g, sprache());

  /** Pakete der gewählten Mappen, die es noch nicht gibt. Ohne gewählte Mappe zählen die genannten Pakete trotzdem. */
  async function fehlende(): Promise<string[]> {
    const gewaehlt = vorschlaege(folgen).filter((v) => v.art === 'mappe' && !stand.ohne?.includes(v.schluessel));
    const mappen = gewaehlt.map((v) => v.schluessel.split(':')[1]);
    const abgewaehlt = folgen.mappen.map((m) => m.typ.split(':')[0]).filter((p) => !mappen.includes(p));
    const da = new Set((await paketeApi.pakete()).installiert.map((p) => p.id));
    return folgen.pakete.filter((p) => !da.has(p) && !abgewaehlt.includes(p));
  }
  const anlegen = async () => {
    setSchritt({ art: 'laeuft' });
    try {
      const e = await richteEin();
      if (begonnen) await kontoApi.verwaltungBeenden();
      await Promise.all([d.neuLaden(), aktualisieren()]);
      if (e) setSchritt({ art: 'fertig', e });
    } catch (f) {
      setFehler(t('entdecken.kennenlernen.fehler', { meldung: (f as Error).message }));
      setSchritt({ art: 'wahl' });
    }
  };
  const starte = async () => {
    setFehler('');
    try {
      if (folgen.pakete.length && darfBereich(person, 'pakete')) {
        if (!verwaltungsmodus?.aktiv) {
          if (!(await verwaltungBeginnen())) return;
          setBegonnen(true);
        }
        const fehlen = await fehlende();
        if (fehlen.length) return setSchritt({ art: 'pakete', fehlen });
      }
      await anlegen();
    } catch (f) {
      setFehler(t('entdecken.kennenlernen.fehler', { meldung: (f as Error).message }));
    }
  };
  return { schritt, fehler, folgen, d: durchgang, anlegen: () => void anlegen(), starte: () => void starte() };
}

function Eingerichtet({ e, titel, nochmal }: { e: KennenlernenEingerichtet; titel(x: string): ReactNode; nochmal(): void }) {
  return (
    <>
      <Blatt>
        {titel(e.offen.length ? t('entdecken.kennenlernen.eingerichtet.teils') : t('entdecken.kennenlernen.eingerichtet'))}
        <p className={s.wozu}>{t('entdecken.kennenlernen.eingerichtet.text')}</p>
        {e.mappen.length + e.offen.length === 0 && <p>{t('entdecken.kennenlernen.vorschlag.leer')}</p>}
        {e.mappen.length > 0 && (
          <div className={s.gemerkt}>
            <h3>{t('entdecken.kennenlernen.eingerichtet.mappen')}</h3>
            <ul>
              {e.mappen.map((m) => (
                <li key={m.id}>{m.text}</li>
              ))}
            </ul>
          </div>
        )}
        <OhneZugang />
        {e.offen.length > 0 && (
          <div className={s.gemerkt} role="alert">
            <h3>{t('entdecken.kennenlernen.eingerichtet.offen')}</h3>
            <ul>
              {e.offen.map((m) => (
                <li key={m.text}>
                  <strong>{m.text}</strong>: {m.grund}
                </li>
              ))}
            </ul>
          </div>
        )}
      </Blatt>
      <div className={s.fuss}>
        {e.offen.length > 0 && <Knopf onClick={nochmal}>{t('entdecken.kennenlernen.nochmal')}</Knopf>}
        <Knopf art="haupt" className={s.vor} onClick={() => schliesseKennenlernen('fertig')}>
          {t('entdecken.kennenlernen.zur-ablage')}
        </Knopf>
      </div>
    </>
  );
}
