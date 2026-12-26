import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  antwortSchluessel,
  kennenlernText,
  type BildName,
  type GespraechStand,
  type Kennenlernen as Fragen,
} from '../../../shared/src/kennenlernen';
import { texteAus, themenAus, type Durchgang, type Schritt } from '../../../shared/src/kennenlernen-ablauf';
import { SEITE_DANK, SEITE_THEMEN, SEITE_VORSCHLAG, type KennenlernenStand } from '../../../shared/src/kennenlernen-stand';
import { sprache } from '../../../shared/src/sprache';
import { HakenFeld, Knopf } from '../bausteine';
import { useKonto } from '../konto';
import { t } from '../sprache';
import { Frage } from './Fragen';
import { ort, useGespraech, type Lauf } from './gespraech';
import { NochEine, Seitenmappe } from './Mappenseite';
import { merke, pausiere, schliesseKennenlernen, useKennenlernen } from './stand';
import { Szene } from './Szene';
import { seitenText } from './texte';
import { Dank, Themenwahl } from './Themen';
import { Vorschlag } from './Vorschlag';
import { Zettel } from './Zettel';
import s from './Kennenlernen.module.css';

/**
 * Das Kennenlernen (#2518, #2520): Ablago stellt sich beim ersten Besuch der Ablage vor und stellt ein paar kurze
 * Fragen aus einem Paket – eine Seite je Frage, Antworten zum Antippen, jede überspringbar. ✕ gibt es bewusst nicht:
 * „Später weiter“ und Esc schließen und merken sich die Stelle. Das Fenster behält seine Größe.
 */
export function Kennenlernen() {
  const { gespraech, offen, fehler, anfang } = useKennenlernen(true);
  if (!offen || !gespraech) return null;
  return <Gespraech key={gespraech.paket} fragen={gespraech.fragen} stand={gespraech.stand} fehler={fehler} anfang={anfang} />;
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

type TitelRef = React.RefObject<HTMLHeadingElement | null>;

interface GespraechProps {
  fragen: Fragen;
  stand: KennenlernenStand;
  fehler: boolean;
  anfang?: string;
}

function Gespraech({ fragen, stand, fehler, anfang }: GespraechProps) {
  const { ich } = useKonto();
  const name = ich.name?.split(/\s+/)[0] || ich.email;
  const dialog = useRef<HTMLDialogElement>(null);
  const titel = useRef<HTMLHeadingElement>(null);
  const nachname = ich.name?.trim().split(/\s+/).slice(1).join(' ');
  const g: GespraechStand = { ich: name, nachname, antworten: stand.antworten, andere: stand.andere, mehr: stand.mehr };
  const x = useGespraech(fragen, stand, g, anfang);
  const mitThemen = themenAus(x.d).length > 0;
  const [spiel, setSpiel] = useState(x.wo === null);
  const beruflich = fragen.fuer === 'beruflich';
  const auftritt = x.wo === null;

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
      onCancel={(e) => {
        e.preventDefault();
        pausiere();
      }}>
      <Buehne x={x} fragen={fragen} ohne={stand.ohne} />
      <div className={s.tafel}>
        {auftritt && <Auftritt fragen={fragen} titel={titel} beginnen={x.beginnen} />}
        {x.jetzt && <Blatt key={ort(x.jetzt)} x={x} jetzt={x.jetzt} name={name} stand={stand} titelRef={titel} />}
        {x.wo === SEITE_DANK && mitThemen && <Dank x={x} fragen={fragen} stand={stand} titelRef={titel} />}
        {x.wo === SEITE_THEMEN && <Themenwahl x={x} fragen={fragen} stand={stand} titelRef={titel} />}
        {(x.wo === SEITE_VORSCHLAG || (x.wo === SEITE_DANK && !mitThemen)) && (
          <Vorschlag fragen={fragen} stand={stand} g={g} titelRef={titel} zurueck={x.zurueck} dank={!mitThemen} />
        )}
        {!auftritt && fehler && (
          <p role="alert" className={s.fehler}>
            {t('entdecken.kennenlernen.nicht-gemerkt')}
          </p>
        )}
        {x.jetzt && <Fuss x={x} />}
      </div>
    </dialog>
  );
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

function Fuss({ x }: { x: Lauf }) {
  return (
    <div className={s.fuss}>
      <Knopf onClick={x.zurueck}>{t('entdecken.kennenlernen.zurueck')}</Knopf>
      <Knopf onClick={() => x.weiter(true)}>{t('entdecken.kennenlernen.ueberspringen')}</Knopf>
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

interface BlattProps {
  x: Lauf;
  jetzt: Schritt;
  name: string;
  stand: KennenlernenStand;
  titelRef: TitelRef;
}

function Blatt({ x, jetzt, name, stand, titelRef }: BlattProps) {
  const { seite, person, thema } = jetzt;
  const { leute } = x.d;
  const erwachsene = leute.filter((m) => m.art === 'erwachsen').map((m) => m.name);
  const { titel, wozu } = seitenText(jetzt, name, leute.length > 0);
  const fragen = jetzt.fragen.map((f) => {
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
      />
    );
  });
  return (
    <>
      <div className={s.ringe} />
      <div className={s.blatt}>
        {!thema && <Kopf x={x} jetzt={jetzt} name={name} />}
        <p className={s.wo}>{woran(x, jetzt)}</p>
        <h2 ref={titelRef} tabIndex={-1}>
          {titel}
        </h2>
        <p className={s.wozu}>{wozu}</p>
        {seite.mappe ? (
          <Seitenmappe mappe={seite.mappe} jetzt={jetzt} d={x.d} name={name}>
            {fragen}
          </Seitenmappe>
        ) : (
          fragen
        )}
        {x.nachfrage && <p role="alert">{x.nachfrage}</p>}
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
