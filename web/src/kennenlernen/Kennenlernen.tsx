import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  antwortSchluessel,
  folgenAus,
  haushalt,
  kennenlernText,
  seitenJetzt,
  type Antwort,
  type BildName,
  type GespraechSeite,
  type GespraechStand,
  type Kennenlernen as Fragen,
} from '../../../shared/src/kennenlernen';
import type { KennenlernenStand } from '../../../shared/src/kennenlernen-stand';
import { sprache } from '../../../shared/src/sprache';
import { HakenFeld, Knopf } from '../bausteine';
import { useKonto } from '../konto';
import { t } from '../sprache';
import { Frage } from './Fragen';
import { merke, schliesseKennenlernen, useKennenlernen } from './stand';
import { Szene } from './Szene';
import s from './Kennenlernen.module.css';

/**
 * Das Kennenlernen (#2518, #2520): Ablago stellt sich beim ersten Besuch der Ablage vor und stellt ein paar kurze
 * Fragen aus einem Paket – eine Seite je Frage, Antworten zum Antippen, jede überspringbar. ✕ gibt es bewusst nicht:
 * „Später weiter“ und Esc schließen und merken sich die Stelle. Das Fenster behält seine Größe.
 */
export function Kennenlernen() {
  const { gespraech, offen, fehler } = useKennenlernen(true);
  if (!offen || !gespraech) return null;
  return <Gespraech key={gespraech.paket} fragen={gespraech.fragen} stand={gespraech.stand} fehler={fehler} />;
}

/** So lange dauert der Auftritt. */
const AUFTRITT_MS = 5600;
const DANK = 'dank';
const ort = (x: GespraechSeite) => antwortSchluessel(x.seite.schluessel, x.person);

/** Setzt den Vornamen in einen Text des Pakets ein. */
const mitNamen = (text: string, name: string, person?: string) => text.replaceAll('{name}', name).replaceAll('{person}', person ?? name);

function seitenText({ seite, person }: GespraechSeite, name: string, mehrere: boolean) {
  const spr = sprache();
  const text = (feld: 'titel' | 'wozu') => {
    const fuerAndere = person && seite.andere ? kennenlernText(seite.andere, feld, spr) : '';
    const viele = mehrere ? kennenlernText(seite, `${feld}_mehrere`, spr) : '';
    return mitNamen(fuerAndere || viele || kennenlernText(seite, feld, spr), name, person);
  };
  return { titel: text('titel'), wozu: text('wozu') };
}

/** Gegenstände auf dem Tisch: von allem, was gerade gewählt ist. */
function bilder(seiten: GespraechSeite[], antworten: Record<string, Antwort>): BildName[] {
  const aus = new Set<BildName>();
  for (const { fragen, person } of seiten)
    for (const f of fragen) {
      const a = antworten[antwortSchluessel(f.schluessel, person)];
      for (const x of f.antworten ?? []) if (x.bild && Array.isArray(a) && (a as unknown[]).includes(x.schluessel)) aus.add(x.bild);
    }
  return [...aus];
}

type TitelRef = React.RefObject<HTMLHeadingElement | null>;

/** Wo das Gespräch steht (null = Begrüßung), was die Figur sagt und was die Knöpfe unten tun. */
function useGespraech(fragen: Fragen, stand: KennenlernenStand, g: GespraechStand) {
  // Wer schon angefangen hat, macht ohne Auftritt dort weiter.
  const [wo, setWo] = useState<string | null>(stand.zustand === 'fertig' ? null : (stand.seite ?? null));
  const [sagt, setSagt] = useState({ text: '', nr: 0 });
  const [offenerName, setOffenerName] = useState('');
  const [nachfrage, setNachfrage] = useState('');
  const seiten = seitenJetzt(fragen, g);
  const i = Math.max(
    0,
    seiten.findIndex((x) => ort(x) === wo),
  );
  const geheZuSeite = (k: string | null) => {
    setWo(k);
    setSagt((x) => ({ ...x, text: '' }));
    setNachfrage('');
    if (k !== DANK) merke({ seite: k ?? undefined });
  };
  return {
    wo,
    seiten,
    nr: i,
    jetzt: wo === null || wo === DANK ? null : seiten[i],
    sagt,
    nachfrage,
    offenerName,
    setzeOffen: (x: string) => {
      setOffenerName(x);
      setNachfrage('');
    },
    beginnen: () => geheZuSeite(ort(seiten[0])),
    /** `ohne`: überspringen – ein angefangener Vorname fällt dann weg. */
    weiter: (ohne = false) => {
      const rest = offenerName.trim();
      if (rest && !ohne) return setNachfrage(t('entdecken.kennenlernen.leute.art-waehlen', { name: rest }));
      setOffenerName('');
      geheZuSeite(seiten[i + 1] ? ort(seiten[i + 1]) : DANK);
    },
    zurueck: () => {
      if (wo === DANK) geheZuSeite(ort(seiten[seiten.length - 1]));
      else geheZuSeite(i > 0 ? ort(seiten[i - 1]) : null);
    },
    antworte: (k: string, a: Antwort | undefined, text?: string) => {
      const { [k]: _alt, ...rest } = stand.antworten;
      merke({ antworten: a === undefined ? rest : { ...rest, [k]: a } });
      if (text) setSagt((x) => ({ text, nr: x.nr + 1 }));
    },
  };
}

function Gespraech({ fragen, stand, fehler }: { fragen: Fragen; stand: KennenlernenStand; fehler: boolean }) {
  const { ich } = useKonto();
  const name = ich.name?.split(/\s+/)[0] || ich.email;
  const dialog = useRef<HTMLDialogElement>(null);
  const titel = useRef<HTMLHeadingElement>(null);
  const g: GespraechStand = { ich: name, antworten: stand.antworten, andere: stand.andere };
  const x = useGespraech(fragen, stand, g);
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
        schliesseKennenlernen(x.wo === DANK ? 'fertig' : 'pause');
      }}>
      <Buehne x={x} fragen={fragen} stand={g} />
      <div className={s.tafel}>
        {auftritt && <Auftritt fragen={fragen} titel={titel} beginnen={x.beginnen} />}
        {x.jetzt && <Blatt key={ort(x.jetzt)} x={x} jetzt={x.jetzt} fragen={fragen} name={name} stand={stand} titelRef={titel} />}
        {x.wo === DANK && <Dank fragen={fragen} stand={g} titel={titel} name={name} />}
        {!auftritt && fehler && (
          <p role="alert" className={s.fehler}>
            {t('entdecken.kennenlernen.nicht-gemerkt')}
          </p>
        )}
        {!auftritt && <Fuss x={x} />}
      </div>
    </dialog>
  );
}

type Lauf = ReturnType<typeof useGespraech>;

/** Links die Szene, davor der Spickzettel und was die Figur gerade sagt. */
function Buehne({ x, fragen, stand }: { x: Lauf; fragen: Fragen; stand: GespraechStand }) {
  return (
    <div className={s.buehne}>
      <Szene
        beruflich={fragen.fuer === 'beruflich'}
        dinge={bilder(x.seiten, stand.antworten)}
        tassen={1 + haushalt(fragen, stand).length}
        nick={x.sagt.nr}
        winkt={x.wo === DANK}
      />
      {x.wo !== null && <Zettel fragen={fragen} stand={stand} seiten={x.seiten} />}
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
      {x.jetzt ? (
        <>
          <Knopf onClick={() => x.weiter(true)}>{t('entdecken.kennenlernen.ueberspringen')}</Knopf>
          <Knopf onClick={() => schliesseKennenlernen('pause')}>{t('entdecken.kennenlernen.spaeter-weiter')}</Knopf>
          <Knopf art="haupt" className={s.vor} onClick={() => x.weiter()}>
            {t('entdecken.kennenlernen.weiter')}
          </Knopf>
        </>
      ) : (
        <Knopf art="haupt" className={s.vor} onClick={() => schliesseKennenlernen('fertig')}>
          {t('entdecken.kennenlernen.fertig')}
        </Knopf>
      )}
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

function Blatt({
  x,
  jetzt,
  fragen: gespraech,
  name,
  stand,
  titelRef,
}: {
  x: Lauf;
  jetzt: GespraechSeite;
  fragen: Fragen;
  name: string;
  stand: KennenlernenStand;
  titelRef: TitelRef;
}) {
  const { seite, person, fragen } = jetzt;
  const { seiten } = x;
  const leute = haushalt(gespraech, { ich: name, antworten: stand.antworten });
  const erwachsene = leute.filter((m) => m.art === 'erwachsen').map((m) => m.name);
  const { titel, wozu } = seitenText(jetzt, name, leute.length > 0);
  // Seiten für andere zählen nicht als eigene Frage – es bleibt bei der versprochenen Zahl.
  const eigene = seiten.filter((y) => !y.person);
  const nr = seiten.slice(0, x.nr + 1).filter((y) => !y.person).length;
  const geteilt = leute.length > 0 && seiten.some((y) => y.seite.teil === 'ich') && seiten.some((y) => y.seite.teil === 'alle');
  const ersteIch = geteilt && x.nr === seiten.findIndex((y) => y.seite.teil === 'ich');
  const zahlen = { nr, anzahl: eigene.length };
  return (
    <>
      <div className={s.ringe} />
      <div className={s.blatt}>
        {geteilt && <Teile ich={seite.teil === 'ich'} name={name} person={person} />}
        {ersteIch && (
          <div className={s.wechsel}>
            <strong>{t('entdecken.kennenlernen.wechsel', { name })}</strong>
            <span className="leise">{t('entdecken.kennenlernen.wechsel.text')}</span>
          </div>
        )}
        <p className={s.wo}>
          {person ? t('entdecken.kennenlernen.frage-fuer', { ...zahlen, name: person }) : t('entdecken.kennenlernen.frage-von', zahlen)}
        </p>
        <h2 ref={titelRef} tabIndex={-1}>
          {titel}
        </h2>
        <p className={s.wozu}>{wozu}</p>
        {fragen.map((f) => {
          const k = antwortSchluessel(f.schluessel, person);
          return (
            <Frage
              key={k}
              f={f}
              titel={titel}
              wert={stand.antworten[k]}
              setze={(a, sagt) => x.antworte(k, a, sagt)}
              ich={name}
              offen={x.offenerName}
              setzeOffen={x.setzeOffen}
            />
          );
        })}
        {x.nachfrage && <p role="alert">{x.nachfrage}</p>}
        {seite.andere && !person && erwachsene.length > 0 && <FuerAndere seite={seite.schluessel} leute={erwachsene} stand={stand} />}
      </div>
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

/** Antworten in Kurzform: je Frage eine Zeile. */
function kurz(seiten: GespraechSeite[], stand: GespraechStand): string[] {
  const aus: string[] = [];
  for (const { fragen, person } of seiten)
    for (const f of fragen) {
      if (f.art === 'haushalt') continue;
      const a = stand.antworten[antwortSchluessel(f.schluessel, person)];
      const text = Array.isArray(a)
        ? (f.antworten ?? [])
            .filter((x) => (a as unknown[]).includes(x.schluessel) && !x.allein)
            .map((x) => kennenlernText(x, 'text', sprache()))
            .join(', ')
        : [f.art === 'zahl' && a !== undefined ? kennenlernText(f, 'text', sprache()) : '', String(a ?? '').trim()]
            .filter(Boolean)
            .join(' ');
      if (text) aus.push(person ? `${person}: ${text}` : text);
    }
  return aus;
}

/** Ablagos Spickzettel: was es bisher weiß. Nur zum Mitlesen, deshalb für Vorleseprogramme eine eigene Region. */
function Zettel({ fragen, stand, seiten }: { fragen: Fragen; stand: GespraechStand; seiten: GespraechSeite[] }) {
  const teile: Array<[string, string[]]> = [
    [t('entdecken.kennenlernen.zettel.leute'), haushalt(fragen, stand).map((m) => m.name)],
    [t('entdecken.kennenlernen.zettel.wissen'), kurz(seiten, stand)],
    [t('entdecken.kennenlernen.zettel.fehlt'), folgenAus(fragen, stand, sprache()).fehlt],
  ];
  const da = teile.filter(([, l]) => l.length);
  const beruflich = fragen.fuer === 'beruflich';
  const titel = beruflich ? t('entdecken.kennenlernen.zettel.beruflich') : t('entdecken.kennenlernen.zettel');
  const leer = beruflich ? t('entdecken.kennenlernen.zettel.leer.beruflich') : t('entdecken.kennenlernen.zettel.leer');
  return (
    <section className={s.zettel} aria-label={titel}>
      <h3>{titel}</h3>
      {!da.length && <p>{leer}</p>}
      {da.map(([abschnitt, l]) => (
        <div key={abschnitt}>
          <strong>{l.length > ZEILEN ? `${abschnitt} (${l.length})` : abschnitt}</strong>
          <ul>
            {l.slice(-ZEILEN).map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
/** So viele Zeilen je Abschnitt zeigt der Zettel; die neuesten zuletzt. */
const ZEILEN = 4;

function Dank({ fragen, stand, titel, name }: { fragen: Fragen; stand: GespraechStand; titel: TitelRef; name: string }) {
  const gemerkt = [...haushalt(fragen, stand).map((m) => m.name), ...kurz(seitenJetzt(fragen, stand), stand)];
  return (
    <>
      <div className={s.ringe} />
      <div className={s.blatt}>
        <p className={s.wo}>{t('entdecken.kennenlernen.geschafft')}</p>
        <h2 ref={titel} tabIndex={-1}>
          {mitNamen(kennenlernText(fragen.dank, 'titel', sprache()), name)}
        </h2>
        <p className={s.wozu}>{mitNamen(kennenlernText(fragen.dank, 'text', sprache()), name)}</p>
        {gemerkt.length > 0 && (
          <div className={s.gemerkt}>
            <h3>{t('entdecken.kennenlernen.dank.gemerkt')}</h3>
            <ul>
              {gemerkt.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </>
  );
}
