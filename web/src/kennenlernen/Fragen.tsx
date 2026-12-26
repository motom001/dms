import { useId, useState } from 'react';
import { kennenlernText, type Antwort, type FrageAngabe, type Mensch, type MenschArt } from '../../../shared/src/kennenlernen';
import { NAME_MAX, waehle } from '../../../shared/src/kennenlernen-stand';
import { sprache } from '../../../shared/src/sprache';
import { Feld, Knopf } from '../bausteine';
import { t } from '../sprache';
import s from './Kennenlernen.module.css';

/** Was eine Frage braucht: die bisherige Antwort und wohin die neue geht; `sagt`: Erwiderung der Figur. */
interface FrageProps {
  f: FrageAngabe;
  wert: Antwort | undefined;
  setze(a: Antwort | undefined, sagt?: string): void;
  /** Name der Gruppe, wenn die Frage keinen eigenen Text hat: der Titel der Seite. */
  titel: string;
}

function AuswahlFrage({ f, wert, setze, titel }: FrageProps) {
  const gewaehlt = Array.isArray(wert) ? (wert as unknown[]) : [];
  const text = kennenlernText(f, 'text', sprache());
  return (
    <>
      {text && <h3>{text}</h3>}
      {f.mehrere && <p className="leise">{t('entdecken.kennenlernen.mehreres')}</p>}
      <div role="group" aria-label={text || titel} className={s.antworten}>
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

const EingabeFrage = ({ f, wert, setze, titel }: FrageProps) => (
  <Feld beschriftung={kennenlernText(f, 'text', sprache()) || titel} className={s.eingabe}>
    <input
      value={typeof wert === 'string' ? wert : ''}
      placeholder={kennenlernText(f, 'beispiel', sprache())}
      autoComplete="off"
      maxLength={300}
      onChange={(e) => setze(e.target.value)}
    />
  </Feld>
);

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
      <Knopf aria-label={t('entdecken.kennenlernen.zahl.weniger')} gesperrt={!n} onClick={() => setze(Math.max(0, (n ?? 0) - 1))}>
        −
      </Knopf>
      <Knopf aria-label={t('entdecken.kennenlernen.zahl.mehr')} onClick={() => setze(Math.min(9999, (n ?? 0) + 1))}>
        +
      </Knopf>
    </div>
  );
}

/** Menschen im Haushalt: Vorname, dann ein Tipp auf „Erwachsen“ oder „Kind“. */
function HaushaltFrage({ wert, setze, ich, offen, setzeOffen }: FrageProps & HaushaltProps) {
  const id = useId();
  const leute = (Array.isArray(wert) ? wert : []) as Mensch[];
  const [meldung, setMeldung] = useState('');
  const dazu = (art: MenschArt) => {
    const name = offen.trim();
    if (!name) return setMeldung(t('entdecken.kennenlernen.leute.ohne-name'));
    if ([ich, ...leute.map((m) => m.name)].some((x) => x.toLowerCase() === name.toLowerCase()))
      return setMeldung(t('entdecken.kennenlernen.leute.schon-da', { name }));
    setMeldung('');
    setzeOffen('');
    setze([...leute, { name, art }], t('entdecken.kennenlernen.leute.dabei', { name }));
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
            <strong>{m.name}</strong>
            <span className="leise">{t.frei(`entdecken.kennenlernen.leute.${m.art}`)}</span>
            <Knopf
              groesse="klein"
              aria-label={t('entdecken.kennenlernen.leute.entfernen-name', { name: m.name })}
              onClick={() => setze(leute.filter((x) => x !== m))}>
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
        <Knopf type="submit">{t('entdecken.kennenlernen.leute.erwachsen')}</Knopf>
        <Knopf onClick={() => dazu('kind')}>{t('entdecken.kennenlernen.leute.kind')}</Knopf>
      </form>
      <p role="status" className={s.meldung}>
        {meldung}
      </p>
    </>
  );
}

interface HaushaltProps {
  ich: string;
  /** Vorname, der noch im Feld steht; „Weiter“ fragt dann nach, statt ihn zu verlieren. */
  offen: string;
  setzeOffen(x: string): void;
}

const ARTEN = { auswahl: AuswahlFrage, eingabe: EingabeFrage, zahl: ZahlFrage };

export function Frage(p: FrageProps & HaushaltProps) {
  const { ich: _ich, offen: _offen, setzeOffen: _setzeOffen, ...einfach } = p;
  const Art = p.f.art === 'haushalt' ? null : ARTEN[p.f.art];
  const hinweis = kennenlernText(p.f, 'hinweis', sprache());
  return (
    <div className={s.frage}>
      {Art ? <Art {...einfach} /> : <HaushaltFrage {...p} />}
      {hinweis && <p className={`leise ${s.hinweis}`}>{hinweis}</p>}
    </div>
  );
}
