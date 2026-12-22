import type { CardPlace, FlowCard, FlowLane } from '@basis-app/ui';
import { useState, type ReactNode } from 'react';
import {
  AUTOMATISIERUNG_GRENZEN,
  istAufruf,
  platzhalterFuer,
  type DannKarte,
  type Kontextdaten,
  type UndKarte,
  type WennKarte,
} from '../../../../shared/src/automatisierung';
import type { Mappentyp } from '../../../../shared/src/model';
import { Feld, Kartenfluss } from '../../bausteine';
import { useDaten } from '../../daten';
import { t } from '../../sprache';
import { Symbol } from '../../Symbol';
import { AufrufAdresse } from '../AutomatisierungAufruf';
import { dupliziere, entferne, ersetze, fuegeEin, gruppenBereich, istUnd, kartenProblem, verschiebe, wennProblem } from './ablauf-zustand';
import type { EditorZustand } from './editor-zustand';
import { dannName, ereignisName, ohneMappeWenn } from './hilfen';
import { kartenSymbol, Kartenwahl, type KatalogBereich } from './katalog';
import { neueDann, neueUnd, neueWenn } from './neu';
import { dannHindernis, dannSatz, dannZusatz } from './saetze/dann';
import type { Teil, Umfeld } from './saetze/satz';
import { undKarte } from './saetze/und';
import { wennSatz, wennZusatz } from './saetze/wenn';
import type { TestZustand } from './testen';
import type { AutomatisierungenZustand } from './zustand';

/**
 * Der Ablauf einer Automatisierung (#2310): Wenn, Und, Dann und Sonst untereinander, jede Karte ein Satz. Karten kommen
 * aus dem Katalog; was nicht stimmt und was ein Test ergab, steht an der Karte.
 */

/** Eine Aufforderung im Satz („welches Feld?“) sagt schon, was fehlt – dann keine zweite Meldung darunter. */
const problemText = (satz: readonly Teil[], problem: string) =>
  problem && !satz.some((x) => typeof x === 'object' && x.empty) ? problem : undefined;

/** Was der Auslöser weitergibt. Ein Zeitplan für alle hat keine Mappe – Titel und Mappentyp blieben leer. */
const gibtWeiter = (w: WennKarte, typ: Mappentyp | null) =>
  platzhalterFuer(w, typ)
    .filter((p) => !(w.art === 'zeitplan' && !w.jeBenutzer && ['titel', 'mappentyp'].includes(p.key)))
    .map((p) => p.label);

const Hindernis = ({ text }: { text: string }) => (
  <div className="hinweis warn klein" role="status">
    <p>{text}</p>
  </div>
);

export function Ablauf({ x, k, z, test }: { x: EditorZustand; k: Kontextdaten; z: AutomatisierungenZustand; test: TestZustand }) {
  const { e, setE, a, typ } = x;
  const d = useDaten();
  const [titel, setTitel] = useState<Record<string, string>>({});
  /** Bereich, in den die nächste Karte aus dem Katalog kommt. */
  const [katalog, setKatalog] = useState<string | null>(null);
  const u: Umfeld = {
    wenn: e.wenn,
    typ,
    k,
    a,
    titel,
    titelVon: (id) => titel[id] ?? d.person(id),
    merke: (id, text) => setTitel((y) => ({ ...y, [id]: text })),
  };
  const ohneMappe = ohneMappeWenn(e.wenn);
  const setze = (stelle: CardPlace, karte: UndKarte | DannKarte) => setE((alt) => ersetze(alt, stelle, karte));

  const undFluss = (karten: UndKarte[], bereich: string): FlowCard[] =>
    karten.map((karte, index) => {
      const s = undKarte(karte, u, (n) => setze({ lane: bereich, index }, n));
      return {
        id: `${bereich}-${index}`,
        name: s.name,
        icon: kartenSymbol(s.art),
        sentence: s.sentence,
        problem: karte.art === 'gruppe' ? undefined : problemText(s.sentence, kartenProblem(e, k, { und: karte })),
        lane: karte.art === 'gruppe' ? undBereich(gruppenBereich(index), karte.karten) : undefined,
      };
    });
  const undBereich = (id: string, karten: UndKarte[]): FlowLane => ({
    id,
    title: t(id === 'und' ? 'automatisierung.ui.und' : 'automatisierung.ui.gruppe'),
    icon: <Symbol name="haken" />,
    hint: id === 'und' ? undHinweis() : undefined,
    empty: t(
      id !== 'und' ? 'automatisierung.ui.gruppe.leer' : ohneMappe ? 'automatisierung.ui.und.ohne-mappe' : 'automatisierung.ui.und.leer',
    ),
    cards: undFluss(karten, id),
    add: t('automatisierung.ui.karte.hinzu'),
    moves: 'und',
    full: karten.length >= AUTOMATISIERUNG_GRENZEN.bedingungen,
  });
  const undHinweis = (): ReactNode => (
    <>
      {e.und.karten.length > 1 && (
        <Feld beschriftung={t('automatisierung.ui.und.modus')} beschriftungVerbergen className="klein">
          <select value={e.und.modus} onChange={(y) => setE({ ...e, und: { ...e.und, modus: y.target.value as 'alle' | 'eine' } })}>
            <option value="alle">{t('automatisierung.ui.und.alle')}</option>
            <option value="eine">{t('automatisierung.ui.und.eine')}</option>
          </select>
        </Feld>
      )}
      {test.ergebnis('und')?.text}
    </>
  );

  const dannBereich = (zweig: 'dann' | 'sonst'): FlowLane => ({
    id: zweig,
    title: t.frei(`automatisierung.ui.${zweig}`),
    icon: <Symbol name={zweig === 'dann' ? 'pfeil-rechts' : 'pfeil-unten'} />,
    hint: zweig === 'sonst' && e.sonst.length ? t('automatisierung.ui.sonst.hinweis') : undefined,
    empty: t.frei(`automatisierung.ui.${zweig}.leer`),
    cards: e[zweig].map((karte, index) => {
      const sentence = dannSatz(karte, u, (n) => setze({ lane: zweig, index }, n));
      const hindernis = dannHindernis(karte, u);
      return {
        id: karte.id,
        name: dannName(karte),
        icon: kartenSymbol(karte.art === 'aufgabe' ? karte.als : karte.art),
        sentence,
        problem: problemText(sentence, kartenProblem(e, k, { dann: karte })),
        result: test.ergebnis(zweig, karte.id),
        extra: (
          <>
            {hindernis && <Hindernis text={hindernis} />}
            {dannZusatz(karte, u)}
          </>
        ),
      };
    }),
    add: t('automatisierung.ui.karte.hinzu'),
    moves: 'dann',
    full: e[zweig].length >= AUTOMATISIERUNG_GRENZEN.karten,
  });

  const wenn = wennSatz(e.wenn, k, typ, (w) => setE({ ...e, wenn: w }));
  const bereiche: FlowLane[] = [
    {
      id: 'wenn',
      title: t('automatisierung.ui.wenn'),
      icon: <Symbol name="stoppuhr" />,
      add: t('automatisierung.ui.wenn.anderer'),
      cards: [
        {
          id: 'wenn',
          name: ereignisName(e.wenn.art),
          icon: kartenSymbol(e.wenn.art),
          own: false,
          sentence: wenn,
          outputs: gibtWeiter(e.wenn, typ),
          problem: problemText(wenn, wennProblem(e, k)),
          extra: (
            <>
              {wennZusatz(e.wenn, k)}
              {/* Aufruf von außen (#679): Adresse und Geheimnis erst an einer gespeicherten Karte. */}
              {istAufruf(e.wenn) &&
                (a && istAufruf(a.wenn) ? (
                  <AufrufAdresse a={a} parameter={e.wenn.parameter} nachher={z.laden} />
                ) : (
                  <p className="leise klein">{t('automatisierung.ui.aufruf.erst-speichern')}</p>
                ))}
            </>
          ),
        },
      ],
    },
    undBereich('und', e.und.karten),
    dannBereich('dann'),
    dannBereich('sonst'),
  ];

  function waehle(art: string) {
    const bereich = katalog!;
    setKatalog(null);
    if (bereich === 'wenn') setE({ ...e, wenn: neueWenn(art, e.wenn, typ, k) });
    else setE(fuegeEin(e, bereich, istUnd(bereich) ? neueUnd(art, typ) : neueDann(art, e.wenn, k)));
  }
  return (
    <>
      <Kartenfluss
        beschriftung={t('automatisierung.ui.ablauf')}
        bereiche={bereiche}
        onAdd={setKatalog}
        onMove={(von, nach) => {
          const neu = verschiebe(e, von, nach);
          setE(neu.e);
          return neu.stelle;
        }}
        onDuplicate={(stelle) => setE(dupliziere(e, stelle))}
        onRemove={(stelle) => setE(entferne(e, stelle))}
        onTestFrom={(stelle) => test.oeffne(e[stelle.lane as 'dann' | 'sonst'][stelle.index].id)}
        testable={(_, stelle) => !!a && (stelle.lane === 'dann' || stelle.lane === 'sonst')}
      />
      {katalog && (
        <Kartenwahl
          bereich={(katalog.startsWith('und.') ? 'und' : katalog) as KatalogBereich}
          inGruppe={katalog.startsWith('und.')}
          typ={typ}
          k={k}
          wenn={e.wenn}
          waehle={waehle}
          schliessen={() => setKatalog(null)}
        />
      )}
    </>
  );
}
