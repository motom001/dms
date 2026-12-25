import { useEffect, useRef, useState } from 'react';
import { t } from '../../sprache';
import { HakenFeld, Knopf, KnopfLink } from '../../bausteine';
import { betriebApi } from '../../api/betrieb';
import type { Darf } from '../../../../shared/src/darf';
import { neuMoeglich, type NachholArt, type NachholErgebnis, type NachholPunkt } from '../../../../shared/src/nachholen';
import type { UebersichtZustand } from './zustand';

/** Stand eines Punkts, sobald es losgeht. */
type Lauf = { zustand: 'wartet' | 'laeuft' } | { zustand: 'fertig'; erg: NachholErgebnis } | { zustand: 'fehler'; text: string };
type Laeufe = Partial<Record<NachholArt, Lauf>>;

/** Die Liste laden, ankreuzen und nacheinander abarbeiten. */
function useNachholen(u: UebersichtZustand) {
  const [punkte, setPunkte] = useState<NachholPunkt[] | null>(null);
  const [aus, setAus] = useState<NachholArt[]>([]);
  const [lauf, setLauf] = useState<Laeufe | null>(null);
  const [fertig, setFertig] = useState(false);
  const [fehler, setFehler] = useState<string>();
  useEffect(() => {
    betriebApi.nachholbar().then(setPunkte, (e: Error) => setFehler(e.message));
  }, []);
  const gewaehlt = (punkte ?? []).filter((p) => !aus.includes(p.art));
  const waehle = (art: NachholArt, an: boolean) => setAus((l) => (an ? l.filter((x) => x !== art) : [...l, art]));
  const los = async () => {
    const stand: Laeufe = Object.fromEntries(gewaehlt.map((p) => [p.art, { zustand: 'wartet' }]));
    const setze = (art: NachholArt, l: Lauf) => {
      stand[art] = l;
      setLauf({ ...stand });
    };
    for (const { art } of gewaehlt) {
      setze(art, { zustand: 'laeuft' });
      try {
        setze(art, { zustand: 'fertig', erg: await betriebApi.holeNach(art) });
      } catch (e) {
        setze(art, { zustand: 'fehler', text: (e as Error).message });
      }
    }
    setFertig(true);
    // Erledigte Hinweise darunter verschwinden gleich mit.
    await u.laden();
  };
  return { punkte, gewaehlt, waehle, lauf, fertig, fehler, los };
}
type Zustand = ReturnType<typeof useNachholen>;

/**
 * Nach dem Lockern von „Was Ablago darf“ (#2487), oder jederzeit über „Nachsehen, was zu tun ist“: was jetzt neu möglich
 * ist (nur nach einer Änderung) und was Ablago gleich erledigen könnte – zum Ankreuzen, alles vorausgewählt. Die Punkte
 * laufen nacheinander; an jedem steht, ob er wartet, läuft, fertig ist oder was nicht ging.
 */
export function Nachholen({ alt, neu, u, schliessen }: { alt?: Darf; neu: Darf; u: UebersichtZustand; schliessen(): void }) {
  const z = useNachholen(u);
  const titel = useRef<HTMLHeadingElement>(null);
  // Der Knopf, der hierher führte, ist weg: Der Fokus geht zur Überschrift.
  useEffect(() => titel.current?.focus(), []);
  const moeglich = alt ? neuMoeglich(alt, neu) : [];
  return (
    <div className="hinweis nachholen">
      <h3 ref={titel} tabIndex={-1}>
        {alt ? t('werkbank.darf.nachholen.titel') : t('werkbank.darf.nachholen.titel-spaeter')}
      </h3>
      {moeglich.length > 0 && (
        <>
          <p>{t('werkbank.darf.nachholen.neu')}</p>
          <ul>
            {moeglich.map((m) => (
              <li key={m}>{t(`werkbank.darf.nachholen.neu.${m}`)}</li>
            ))}
          </ul>
        </>
      )}
      <Liste z={z} selbst={neu.selbst} />
      <Knoepfe z={z} selbst={neu.selbst} schliessen={schliessen} />
    </div>
  );
}

/** Zum Ankreuzen, danach der Stand je Punkt. */
function Liste({ z, selbst }: { z: Zustand; selbst: Darf['selbst'] }) {
  if (z.fehler)
    return (
      <p className="fehlertext" role="alert">
        {z.fehler}
      </p>
    );
  if (!z.punkte?.length) return <p role="status">{z.punkte ? t('werkbank.darf.nachholen.nichts') : t('werkbank.darf.nachholen.sucht')}</p>;
  if (z.lauf)
    return (
      <>
        <p>{t('werkbank.darf.nachholen.stand')}</p>
        <ul aria-live="polite">
          {z.gewaehlt.map((p) => (
            <li key={p.art}>
              <Fortschritt p={p} lauf={z.lauf?.[p.art]} selbst={selbst} />
            </li>
          ))}
        </ul>
      </>
    );
  return (
    <>
      <p>{t('werkbank.darf.nachholen.frage')}</p>
      {z.punkte.map((p) => (
        <HakenFeld key={p.art} beschriftung={titelVon(p)} hinweis={textVon(p, selbst)}>
          <input type="checkbox" checked={z.gewaehlt.includes(p)} onChange={(e) => z.waehle(p.art, e.target.checked)} />
        </HakenFeld>
      ))}
    </>
  );
}

function Knoepfe({ z, selbst, schliessen }: { z: Zustand; selbst: Darf['selbst']; schliessen(): void }) {
  if (z.lauf && !z.fertig) return null;
  const zurWahl = !z.lauf && !!z.punkte?.length;
  return (
    <div className="knoepfe">
      {zurWahl && (
        <Knopf groesse="klein" art="haupt" gesperrt={!z.gewaehlt.length} onClick={() => void z.los()}>
          {t('werkbank.darf.nachholen.los')}
        </Knopf>
      )}
      {selbst === 'alles' && z.lauf?.post && (
        <KnopfLink groesse="klein" to="/ablage/nachsehen">
          {t('werkbank.darf.nachholen.zum-nachsehen')}
        </KnopfLink>
      )}
      <Knopf groesse="klein" onClick={schliessen}>
        {zurWahl ? t('werkbank.darf.nachholen.nein') : t('werkbank.darf.nachholen.schliessen')}
      </Knopf>
    </div>
  );
}

const titelVon = (p: NachholPunkt) => t(`werkbank.darf.nachholen.${p.art}`, { anzahl: p.anzahl });
/** Was dabei geschieht: bei Paketen die Namen, bei Post je nach Antwort zuordnen oder nur vorlegen. */
const textVon = (p: NachholPunkt, selbst: Darf['selbst']) =>
  p.art === 'post'
    ? t(selbst === 'alles' ? 'werkbank.darf.nachholen.post.alles' : 'werkbank.darf.nachholen.post.vorschlag')
    : p.art === 'texterkennung'
      ? t('werkbank.darf.nachholen.texterkennung.text')
      : (p.namen ?? []).join(', ');

function Fortschritt({ p, lauf, selbst }: { p: NachholPunkt; lauf: Lauf | undefined; selbst: Darf['selbst'] }) {
  return (
    <>
      <strong>{titelVon(p)}:</strong>{' '}
      {lauf?.zustand === 'fertig' ? (
        <Ergebnis art={p.art} erg={lauf.erg} selbst={selbst} />
      ) : lauf?.zustand === 'fehler' ? (
        <span className="fehlertext">{lauf.text}</span>
      ) : (
        t(lauf?.zustand === 'laeuft' ? 'werkbank.darf.nachholen.laeuft' : 'werkbank.darf.nachholen.wartet')
      )}
    </>
  );
}

function Ergebnis({ art, erg, selbst }: { art: NachholArt; erg: NachholErgebnis; selbst: Darf['selbst'] }) {
  return (
    <>
      {ergebnisText(art, erg, selbst)}
      {erg.nicht.map((x) => (
        <span key={x.name} className="fehlertext">
          {' '}
          {t('werkbank.darf.nachholen.nicht', x)}
        </span>
      ))}
    </>
  );
}

/** Texterkennung und Post laufen im Hintergrund weiter; bei Paketen steht, wie viele es geschafft haben. */
function ergebnisText(art: NachholArt, erg: NachholErgebnis, selbst: Darf['selbst']) {
  if (erg.nicht.length) return t('werkbank.darf.nachholen.teilweise', { anzahl: erg.anzahl, gesamt: erg.anzahl + erg.nicht.length });
  if (erg.anzahl && art === 'texterkennung') return t('werkbank.darf.nachholen.texterkennung.fertig');
  if (erg.anzahl && art === 'post')
    return t(selbst === 'alles' ? 'werkbank.darf.nachholen.post.fertig' : 'werkbank.darf.nachholen.post.fertig-vorschlag');
  return t('werkbank.darf.nachholen.fertig');
}
