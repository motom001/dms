import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { kennenlernText, WEISS_NICHT, type Kontoname, type Mensch, type MenschArt } from '../../../shared/src/kennenlernen';
import { NAME_MAX, waehle } from '../../../shared/src/kennenlernen-stand';
import { sprache } from '../../../shared/src/sprache';
import { Feld, Knopf } from '../bausteine';
import { t } from '../sprache';
import { DatumFrage, ListeFrage, PersonenFrage, ZeilenFrage } from './FragenListen';
import { benenneMichUm } from './stand';
import s from './Kennenlernen.module.css';
import { mitNamen, type FrageProps } from './texte';

function AuswahlFrage({ f, wert, setze, titel, ich, stelle }: FrageProps) {
  const gewaehlt = Array.isArray(wert) ? (wert as unknown[]) : [];
  const text = mitNamen(kennenlernText(f, 'text', sprache()), ich, stelle);
  return (
    <>
      {text && <h3>{text}</h3>}
      {f.mehrere && <p className="leise">{t('entdecken.kennenlernen.mehreres')}</p>}
      <div role="group" aria-label={text || titel} className={f.dicht || f.aus ? `${s.antworten} ${s.dicht}` : s.antworten}>
        {f.antworten?.map((a) => {
          const an = gewaehlt.includes(a.schluessel);
          return (
            <Knopf
              key={a.schluessel}
              art="eigen"
              className={s.antwort}
              aria-pressed={an}
              onClick={() => setze(waehle(f, wert, a.schluessel), an ? '' : kennenlernText(a, 'sagt', sprache()))}>
              {kennenlernText(a, 'text', sprache())}
            </Knopf>
          );
        })}
      </div>
    </>
  );
}

const EingabeFrage = ({ f, wert, setze, titel, ich, stelle }: FrageProps) => (
  <Feld beschriftung={mitNamen(kennenlernText(f, 'text', sprache()), ich, stelle) || titel} className={s.eingabe}>
    <input
      value={typeof wert === 'string' ? wert : ''}
      placeholder={kennenlernText(f, 'beispiel', sprache())}
      autoComplete="off"
      maxLength={300}
      onChange={(e) => setze(e.target.value)}
    />
  </Feld>
);

/** Der eigene Name (#2625), vorbelegt mit dem des Kontos. Nennt die Person sich um, ziehen ihre Antworten nach. */
function NameFrage({ konto, ...p }: FrageProps & { konto: Kontoname }) {
  const { f, wert, ich } = p;
  const vorgabe = (!konto.offen && f.ich && konto[f.ich]) || '';
  // Wie die Person bis eben hieß; umbenannt wird erst, wenn der Name fertig getippt ist.
  const bisher = useRef(ich);
  const jetzt = useRef(ich);
  const istVorname = f.ich === 'vorname';
  const fertig = useCallback(() => {
    if (istVorname) benenneMichUm(bisher.current, jetzt.current);
    bisher.current = jetzt.current;
  }, [istVorname]);
  useEffect(() => {
    jetzt.current = ich;
  }, [ich]);
  // Auch „Später weiter“ mitten im Tippen lässt nichts liegen.
  useEffect(() => fertig, [fertig]);
  return (
    <div onBlur={fertig}>
      <EingabeFrage {...p} wert={typeof wert === 'string' ? wert : vorgabe} />
    </div>
  );
}

function ZahlFrage({ f, wert, setze, titel }: FrageProps) {
  const n = typeof wert === 'number' ? wert : undefined;
  return (
    <div className={s.zahl}>
      <Feld beschriftung={kennenlernText(f, 'text', sprache()) || titel}>
        <input
          inputMode="numeric"
          value={n ?? ''}
          autoComplete="off"
          onChange={(e) => {
            const z = e.target.value.replace(/\D/g, '').slice(0, 4);
            setze(z ? Number(z) : undefined);
          }}
        />
      </Feld>
      <Knopf nurSymbol={t('entdecken.kennenlernen.zahl.weniger')} gesperrt={!n} onClick={() => setze(Math.max(0, (n ?? 0) - 1))}>
        −
      </Knopf>
      <Knopf nurSymbol={t('entdecken.kennenlernen.zahl.mehr')} onClick={() => setze(Math.min(9999, (n ?? 0) + 1))}>
        +
      </Knopf>
    </div>
  );
}

/** Menschen im Haushalt: Vorname, dann ein Tipp auf „Erwachsen“ oder „Kind“. */
function HaushaltFrage({ d, wert, setze, ich, offen, setzeOffen }: FrageProps & HaushaltProps) {
  const id = useId();
  const leute = (Array.isArray(wert) ? wert : []) as Mensch[];
  const [meldung, setMeldung] = useState('');
  const [nachname, setNachname] = useState(d.stand.nachname ?? '');
  const dazu = (art: MenschArt) => {
    const name = offen.trim();
    if (!name) return setMeldung(t('entdecken.kennenlernen.leute.ohne-name'));
    if ([ich, ...leute.map((m) => m.name)].some((x) => x.toLowerCase() === name.toLowerCase()))
      return setMeldung(t('entdecken.kennenlernen.leute.schon-da', { name }));
    setMeldung('');
    setzeOffen('');
    setze([...leute, { name, art, nachname: nachname.trim() }], t('entdecken.kennenlernen.leute.dabei', { name }));
    document.getElementById(id)?.focus();
  };
  return (
    <>
      <ul className={s.liste}>
        <li>
          <strong>{ich}</strong>
          <span className="leise">{t('entdecken.kennenlernen.leute.du')}</span>
        </li>
        {leute.map((m) => (
          <li key={m.name}>
            <strong>{[m.name, m.nachname].filter(Boolean).join(' ')}</strong>
            <span className="leise">{t.frei(`entdecken.kennenlernen.leute.${m.art}`)}</span>
            <Knopf groesse="klein" onClick={() => setze(leute.filter((x) => x !== m))}>
              <span className="sr">{m.name}: </span>
              {t('entdecken.kennenlernen.leute.entfernen')}
            </Knopf>
          </li>
        ))}
      </ul>
      <form
        className={s.dazu}
        onSubmit={(e) => {
          e.preventDefault();
          dazu('erwachsen');
        }}>
        <Feld beschriftung={t('entdecken.kennenlernen.leute.wer')} id={id}>
          <input
            id={id}
            value={offen}
            placeholder={t('entdecken.kennenlernen.leute.beispiel')}
            autoComplete="off"
            maxLength={NAME_MAX}
            onChange={(e) => {
              setzeOffen(e.target.value);
              setMeldung('');
            }}
          />
        </Feld>
        <Feld beschriftung={t('entdecken.kennenlernen.leute.nachname')}>
          <input value={nachname} autoComplete="off" maxLength={NAME_MAX} onChange={(e) => setNachname(e.target.value)} />
        </Feld>
        <Knopf type="submit">{t('entdecken.kennenlernen.leute.erwachsen')}</Knopf>
        <Knopf onClick={() => dazu('kind')}>{t('entdecken.kennenlernen.leute.kind')}</Knopf>
      </form>
      {d.stand.nachname && <p className={`leise ${s.hinweis}`}>{t('entdecken.kennenlernen.leute.nachname-hinweis')}</p>}
      <p role="status" className={s.meldung}>
        {meldung}
      </p>
    </>
  );
}

interface HaushaltProps {
  /** Vorname, der noch im Feld steht; „Weiter“ fragt dann nach, statt ihn zu verlieren. */
  offen: string;
  setzeOffen(x: string): void;
  konto: Kontoname;
}

const ARTEN = {
  auswahl: AuswahlFrage,
  eingabe: EingabeFrage,
  zahl: ZahlFrage,
  datum: DatumFrage,
  liste: ListeFrage,
  personen: PersonenFrage,
  zeilen: ZeilenFrage,
};

export function Frage(p: FrageProps & HaushaltProps) {
  const { offen: _offen, setzeOffen: _setzeOffen, konto, ...einfach } = p;
  const Art = p.f.art === 'haushalt' ? null : ARTEN[p.f.art];
  const hinweis = kennenlernText(p.f, 'hinweis', sprache());
  return (
    <div className={s.frage} data-schmal={p.f.schmal ? '' : undefined}>
      {!Art ? <HaushaltFrage {...p} /> : p.f.ich ? <NameFrage {...einfach} konto={konto} /> : <Art {...einfach} />}
      {p.f.nachsehen && (
        <div className={s.nachsehen} data-gefuellt={typeof p.wert === 'string' && p.wert ? '' : undefined}>
          <Knopf
            groesse="klein"
            aria-pressed={p.wert === WEISS_NICHT}
            onClick={() =>
              p.wert === WEISS_NICHT ? p.setze(undefined, '') : p.setze(WEISS_NICHT, t('entdecken.kennenlernen.weiss-nicht.gemerkt'))
            }>
            {t('entdecken.kennenlernen.weiss-nicht')}
          </Knopf>
          {p.wert === WEISS_NICHT && <span className="klein leise">{t('entdecken.kennenlernen.weiss-nicht.steht')}</span>}
        </div>
      )}
      {hinweis && <p className={`leise ${s.hinweis}`}>{hinweis}</p>}
    </div>
  );
}
