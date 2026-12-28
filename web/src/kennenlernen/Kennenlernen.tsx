import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import {
  antwortSchluessel,
  kennenlernText,
  type BildName,
  type FrageAngabe,
  type GespraechStand,
  type Kennenlernen as Fragen,
  type Kontoname,
} from '../../../shared/src/kennenlernen';
import { texteAus, themenAus, werIch, type Durchgang, type Schritt } from '../../../shared/src/kennenlernen-ablauf';
import { SEITE_DANK, SEITE_THEMEN, SEITE_VORSCHLAG, type Gefragt, type KennenlernenStand } from '../../../shared/src/kennenlernen-stand';
import { sprache } from '../../../shared/src/sprache';
import { HakenFeld, Knopf } from '../bausteine';
import { HilfeVerweis } from '../Hilfe';
import { useDaten } from '../daten';
import { useKonto } from '../konto';
import { t } from '../sprache';
import { Frage } from './Fragen';
import { MeinstDu } from './NamensEingabe';
import { GefragtEnde, Wohin } from './Gefragt';
import { ANFANG, ort, useGespraech, type Lauf } from './gespraech';
import { NochEine, Seitenmappe } from './Mappenseite';
import { merke, pausiere, schliesseKennenlernen, useKennenlernen } from './stand';
import { Szene } from './Szene';
import { seitenText } from './texte';
import { Dank, Themenwahl } from './Themen';
import { Vorschlag } from './Vorschlag';
import { FrageIch, MehrWeiss } from './Weiter';
import { Zettel } from './Zettel';
import s from './Kennenlernen.module.css';

/**
 * Das Kennenlernen (#2518, #2520): Ablago stellt sich beim ersten Besuch der Ablage vor und stellt ein paar kurze
 * Fragen aus einem Paket – eine Seite je Frage, Antworten zum Antippen, jede überspringbar. ✕ gibt es bewusst nicht:
 * „Später weiter“ und Esc schließen und merken sich die Stelle. Das Fenster behält seine Größe.
 */
export function Kennenlernen() {
  const { gespraech, gefragt, fremd, offen, fehler, anfang } = useKennenlernen(true);
  useNeueMappen();
  if (!offen) return null;
  if (fremd)
    return (
      gefragt && (
        <Gespraech
          key="gefragt"
          fragen={gefragt.fragen}
          stand={gefragt.stand}
          fehler={fehler}
          anfang={gefragt.stand.seite ?? ANFANG}
          gefragt={gefragt}
        />
      )
    );
  return gespraech && <Gespraech key={gespraech.paket} fragen={gespraech.fragen} stand={gespraech.stand} fehler={fehler} anfang={anfang} />;
}

/** Was im Hintergrund entstand (#2656), soll überall gleich zu sehen sein. */
function useNeueMappen() {
  const { neuLaden } = useDaten();
  const laeuft = useKennenlernen(true).lauf?.zustand === 'laeuft';
  const lief = useRef(false);
  useEffect(() => {
    if (lief.current && !laeuft) void neuLaden();
    lief.current = laeuft;
  }, [laeuft, neuLaden]);
}

/** So lange dauert der Auftritt. */
const AUFTRITT_MS = 5600;
/** Gegenstände auf dem Tisch: von allem, was gerade gewählt ist. */
function bilder(d: Durchgang): BildName[] {
  const aus = new Set<BildName>();
  for (const x of d.schritte)
    for (const f of x.fragen) {
      const a = texteAus(d.lies(f.schluessel, x));
      for (const y of f.antworten ?? []) if (y.bild && a.includes(y.schluessel)) aus.add(y.bild);
    }
  return [...aus];
}

/** Kommt ein Tipp so schnell nach dem vorigen, war es ein doppelter. */
const DOPPELT_MS = 400;

/**
 * Ein Doppelklick auf „Weiter“ blättert eine Seite weiter, nicht zwei (#2589): Der zweite Klick träfe sonst schon den
 * Knopf der nächsten Seite. Mit dem Finger zählt die Zeit, weil nicht jeder Browser doppelte Tipps als `detail` meldet.
 */
function useOhneDoppelte() {
  const zuletzt = useRef(-DOPPELT_MS);
  return (e: MouseEvent<HTMLElement>) => {
    if (!(e.target as Element).closest(`.${s.fuss}, .${s.wege}`)) return;
    const schnell = (e.nativeEvent as PointerEvent).pointerType === 'touch' && e.timeStamp - zuletzt.current < DOPPELT_MS;
    zuletzt.current = e.timeStamp;
    if (e.detail > 1 || schnell) e.stopPropagation();
  };
}

type TitelRef = React.RefObject<HTMLHeadingElement | null>;

interface GespraechProps {
  fragen: Fragen;
  stand: KennenlernenStand;
  fehler: boolean;
  anfang?: string;
  /** Weitergegebene Fragen (#2523): ohne Begrüßung, mit eigenem Schluss. */
  gefragt?: Gefragt;
}

function Gespraech({ fragen, stand, fehler, anfang, gefragt }: GespraechProps) {
  const { ich } = useKonto();
  const [erster = ich.email, ...rest] = ich.name?.trim().split(/\s+/).filter(Boolean) ?? [];
  const { konto = { vorname: erster, nachname: rest.join(' ') } } = useKennenlernen(true);
  const dialog = useRef<HTMLDialogElement>(null);
  const titel = useRef<HTMLHeadingElement>(null);
  const g: GespraechStand = {
    ...werIch(fragen, stand.antworten, konto),
    antworten: stand.antworten,
    andere: stand.andere,
    mehr: stand.mehr,
    weiter: stand.weiter,
    leute: gefragt?.leute,
  };
  const x = useGespraech(fragen, stand, g, anfang);
  const [spiel, setSpiel] = useState(x.wo === null);
  const beruflich = fragen.fuer === 'beruflich';
  const auftritt = x.wo === null;
  const ohneDoppelte = useOhneDoppelte();

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
    const z = setTimeout(() => setSpiel(false), AUFTRITT_MS);
    return () => clearTimeout(z);
  }, []);
  useEffect(() => titel.current?.focus({ preventScroll: true }), [x.wo]);

  return (
    <dialog
      ref={dialog}
      className={`${s.fenster} ${beruflich ? s.beruflich : ''}`}
      aria-label={t('entdecken.kennenlernen.titel')}
      {...(auftritt ? { 'data-gross': '', ...(spiel ? { 'data-spiel': '' } : {}) } : { 'data-gespraech': '' })}
      // Ein Klick überspringt den Auftritt; für die Tastatur sind die Knöpfe von Anfang an da.
      onClick={() => setSpiel(false)}
      onClickCapture={ohneDoppelte}
      onCancel={(e) => {
        e.preventDefault();
        pausiere();
      }}>
      <Buehne x={x} fragen={fragen} ohne={stand.ohne} />
      <div className={s.tafel}>
        {auftritt && <Auftritt fragen={fragen} titel={titel} beginnen={x.beginnen} />}
        {x.jetzt && (
          <Blatt key={ort(x.jetzt)} x={x} jetzt={x.jetzt} name={g.ich} konto={konto} stand={stand} titelRef={titel} gefragt={gefragt} />
        )}
        {!auftritt && !x.jetzt && <OhneFrage x={x} fragen={fragen} stand={stand} g={g} titelRef={titel} gefragt={gefragt} />}
        {!auftritt && fehler && (
          <p role="alert" className={s.fehler}>
            {t('entdecken.kennenlernen.nicht-gemerkt')}
          </p>
        )}
        {x.jetzt && <Fuss x={x} anfang={!!gefragt && x.nr === 0} />}
      </div>
    </dialog>
  );
}

interface OhneFrageProps {
  x: Lauf;
  fragen: Fragen;
  stand: KennenlernenStand;
  g: GespraechStand;
  titelRef: TitelRef;
  gefragt?: Gefragt;
}

/** Nach den Fragen: Dank, Wahl der Themen und Vorschlag. Ohne Themen steht der Dank gleich beim Vorschlag. */
function OhneFrage({ x, fragen, stand, g, titelRef, gefragt }: OhneFrageProps) {
  if (gefragt) return <GefragtEnde gefragt={gefragt} x={x} titelRef={titelRef} />;
  if (x.wo === SEITE_THEMEN) return <Themenwahl x={x} fragen={fragen} stand={stand} titelRef={titelRef} />;
  const mitThemen = themenAus(x.d).length > 0;
  if (x.wo === SEITE_DANK && mitThemen) return <Dank x={x} fragen={fragen} stand={stand} titelRef={titelRef} />;
  return <Vorschlag fragen={fragen} stand={stand} g={g} titelRef={titelRef} zurueck={x.zurueck} dank={!mitThemen} />;
}

/** Links die Szene, davor der Spickzettel und was die Figur gerade sagt. Abgewähltes steht nicht mehr darauf. */
function Buehne({ x, fragen, ohne }: { x: Lauf; fragen: Fragen; ohne?: string[] }) {
  return (
    <div className={s.buehne}>
      <Szene
        beruflich={fragen.fuer === 'beruflich'}
        dinge={bilder(x.d)}
        tassen={1 + x.d.leute.length}
        nick={x.sagt.nr}
        winkt={x.wo === SEITE_DANK || x.wo === SEITE_VORSCHLAG}
      />
      {x.wo !== null && <Zettel fragen={fragen} d={x.d} ohne={ohne} />}
      <div role="status">
        {x.sagt.text && (
          <p key={x.sagt.nr} className={s.sagt}>
            {x.sagt.text}
          </p>
        )}
      </div>
    </div>
  );
}

/** `anfang`: Davor gibt es nichts. */
function Fuss({ x, anfang }: { x: Lauf; anfang: boolean }) {
  return (
    <div className={s.fuss}>
      {!anfang && <Knopf onClick={x.zurueck}>{t('entdecken.kennenlernen.zurueck')}</Knopf>}
      {!x.jetzt?.an && <Knopf onClick={() => x.weiter(true)}>{t('entdecken.kennenlernen.ueberspringen')}</Knopf>}
      <Knopf onClick={pausiere}>{t('entdecken.kennenlernen.spaeter-weiter')}</Knopf>
      <Knopf art="haupt" className={s.vor} onClick={() => x.weiter()}>
        {t('entdecken.kennenlernen.weiter')}
      </Knopf>
    </div>
  );
}

/** Die Begrüßung: Ablago stellt sich vor und fragt, ob es passt. */
function Auftritt({ fragen, titel, beginnen }: { fragen: Fragen; titel: TitelRef; beginnen(): void }) {
  const v = fragen.vorstellung;
  return (
    <div className={s.auftritt}>
      <h2 ref={titel} tabIndex={-1}>
        {kennenlernText(v, 'titel', sprache())}
      </h2>
      <p>
        {kennenlernText(v, 'text', sprache())} <strong>{kennenlernText(v, 'bitte', sprache())}</strong>
      </p>
      <div className={s.wege}>
        <Knopf art="haupt" onClick={beginnen}>
          {fragen.fuer === 'beruflich' ? t('entdecken.kennenlernen.ja.beruflich') : t('entdecken.kennenlernen.ja')}
        </Knopf>
        <Knopf onClick={() => schliesseKennenlernen('pause')}>{t('entdecken.kennenlernen.spaeter')}</Knopf>
        <Knopf onClick={() => schliesseKennenlernen('allein')}>
          {fragen.fuer === 'beruflich' ? t('entdecken.kennenlernen.allein.beruflich') : t('entdecken.kennenlernen.allein')}
        </Knopf>
      </div>
    </div>
  );
}

/** Felder mit `neben` stehen in einer Zeile mit dem davor. */
function zeilenweise(fragen: FrageAngabe[]): FrageAngabe[][] {
  const aus: FrageAngabe[][] = [];
  for (const f of fragen) {
    if (f.neben && aus.length) aus[aus.length - 1].push(f);
    else aus.push([f]);
  }
  return aus;
}

interface BlattProps {
  x: Lauf;
  jetzt: Schritt;
  name: string;
  konto: Kontoname;
  stand: KennenlernenStand;
  titelRef: TitelRef;
  gefragt?: Gefragt;
}

function Blatt({ x, jetzt, name, konto, stand, titelRef, gefragt }: BlattProps) {
  const { seite, person, thema, an } = jetzt;
  const { leute } = x.d;
  const erwachsene = leute.filter((m) => m.art === 'erwachsen').map((m) => m.name);
  const { titel, wozu } = seitenText(jetzt, name, leute.length > 0);
  const frage = (f: FrageAngabe) => {
    const k = antwortSchluessel(f.schluessel, jetzt);
    return (
      <Frage
        key={k}
        f={f}
        d={x.d}
        stelle={jetzt}
        titel={titel}
        wert={stand.antworten[k]}
        setze={(a, sagt) => x.antworte(k, a, sagt)}
        ich={name}
        offen={x.offenerName}
        setzeOffen={x.setzeOffen}
        konto={konto}
        namen={x.namen(f)}
      />
    );
  };
  const fragen = zeilenweise(jetzt.fragen).map((l) => {
    const kontoOffen = konto.offen && l.some((f) => f.ich);
    if (l.length === 1 && !kontoOffen) return frage(l[0]);
    return (
      <div key={l[0].schluessel} className={s.felder}>
        {l.map(frage)}
        {kontoOffen && <p className="leise klein">{t('entdecken.kennenlernen.konto-name', { name: konto.vorname })}</p>}
      </div>
    );
  });
  return (
    <>
      <div className={s.ringe} />
      <div className={s.blatt}>
        {!thema && !gefragt && <Kopf x={x} jetzt={jetzt} name={name} />}
        <p className={s.wo}>{woran(x, jetzt)}</p>
        <h2 ref={titelRef} tabIndex={-1}>
          {titel}
        </h2>
        <p className={s.wozu}>
          {wozu}
          {seite.rechte && !gefragt && (
            <>
              {' '}
              <HilfeVerweis ort="kennenlernen.rechte">{t('entdecken.kennenlernen.rechte')}</HilfeVerweis>
            </>
          )}
        </p>
        {gefragt && <Wohin gefragt={gefragt} />}
        {an ? (
          <FrageIch an={an} jetzt={jetzt} fragen={x.d.k} stand={stand} />
        ) : seite.mappe ? (
          <Seitenmappe mappe={seite.mappe} jetzt={jetzt} d={x.d} name={name}>
            {fragen}
          </Seitenmappe>
        ) : (
          fragen
        )}
        {x.nachfrage && <p role="alert">{x.nachfrage}</p>}
        {x.doppelt && <MeinstDu key={x.doppelt.name} {...x.doppelt} />}
        {!an && !gefragt && <MehrWeiss jetzt={jetzt} d={x.d} stand={stand} />}
        {seite.mehr && <NochEine jetzt={jetzt} mehr={seite.mehr} stand={stand} />}
        {seite.andere && !person && erwachsene.length > 0 && <FuerAndere seite={seite.schluessel} leute={erwachsene} stand={stand} />}
      </div>
    </>
  );
}

/** „Frage 3 von 7“ bzw. „Fahrzeuge, Seite 1 von 2“. Seiten für andere zählen nicht als eigene Frage. */
function woran({ seiten, nr }: Lauf, { thema, person, seite }: Schritt): string {
  if (thema) {
    const titel = kennenlernText(thema, 'titel', sprache());
    return seiten.length > 1 ? t('entdecken.kennenlernen.thema-seite', { titel, nr: nr + 1, anzahl: seiten.length }) : titel;
  }
  const eigene = (l: Schritt[]) => l.filter((y) => !y.person).length;
  const zahlen = { nr: eigene(seiten.slice(0, nr + 1)), anzahl: eigene(seiten) };
  return person && seite.andere
    ? t('entdecken.kennenlernen.frage-fuer', { ...zahlen, name: person })
    : t('entdecken.kennenlernen.frage-von', zahlen);
}

/** Bei den kurzen Fragen, sobald mehrere im Haushalt sind: in welchem Teil wir stehen. */
function Kopf({ x: { d, seiten, nr }, jetzt, name }: { x: Lauf; jetzt: Schritt; name: string }) {
  const teil = (welcher: 'alle' | 'ich') => seiten.findIndex((y) => y.seite.teil === welcher);
  if (!d.leute.length || teil('ich') < 0 || teil('alle') < 0) return null;
  return (
    <>
      <Teile ich={jetzt.seite.teil === 'ich'} name={name} person={jetzt.person} />
      {nr === teil('ich') && (
        <div className={s.wechsel}>
          <strong>{t('entdecken.kennenlernen.wechsel', { name })}</strong>
          <span className="leise">{t('entdecken.kennenlernen.wechsel.text')}</span>
        </div>
      )}
    </>
  );
}

/** Zwei Teile, sobald mehrere im Haushalt sind: erst was alle betrifft, dann nur die Person selbst. */
function Teile({ ich, name, person }: { ich: boolean; name: string; person?: string }) {
  const teil = (an: boolean, text: ReactNode) => <li aria-current={an ? 'step' : undefined}>{text}</li>;
  return (
    <ol className={s.teile} aria-label={t('entdecken.kennenlernen.teile')}>
      {teil(!ich, t('entdecken.kennenlernen.teil.alle'))}
      {teil(ich, person ? t('entdecken.kennenlernen.teil.person', { name: person }) : t('entdecken.kennenlernen.teil.ich', { name }))}
    </ol>
  );
}

function FuerAndere({ seite, leute, stand }: { seite: string; leute: string[]; stand: KennenlernenStand }) {
  const da = stand.andere[seite] ?? [];
  return (
    <fieldset className={s.andere}>
      <legend>{t('entdecken.kennenlernen.andere')}</legend>
      {leute.map((n) => (
        <HakenFeld key={n} beschriftung={n}>
          <input
            type="checkbox"
            checked={da.includes(n)}
            onChange={(e) => merke({ andere: { ...stand.andere, [seite]: e.target.checked ? [...da, n] : da.filter((x) => x !== n) } })}
          />
        </HakenFeld>
      ))}
    </fieldset>
  );
}
