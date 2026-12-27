import { useState } from 'react';
import { istTag } from '../../../shared/src/kalender';
import { EXTRA, JEMAND, kennenlernText, type Zeile } from '../../../shared/src/kennenlernen';
import { texteAus, ungewoehnlich, zeilenAus } from '../../../shared/src/kennenlernen-ablauf';
import { anbieterName, antwortText, nummerName, zeilenName, zeilenVon } from '../../../shared/src/kennenlernen-folgen';
import { LISTE_MAX, MEHR_MAX } from '../../../shared/src/kennenlernen-stand';
import { sprache } from '../../../shared/src/sprache';
import { DatumEingabe, Feld, Knopf } from '../bausteine';
import { t } from '../sprache';
import { heuteHier } from '../bausteine/datum/Datum';
import type { FrageProps } from './texte';
import g from './Kennenlernen.module.css';
import s from './Themen.module.css';

/** Fragen, die es nur in den Themen gibt (#2522): Datum, freie Liste, Menschen und „Wer kümmert sich darum?“. */

const frageText = ({ f, titel }: FrageProps) => kennenlernText(f, 'text', sprache()) || titel;

/**
 * Datum: Was Ablago nicht lesen kann, sagt es am Feld – aber erst, wenn die Person es verlässt, nicht beim Tippen
 * (#2620). Weiter geht es immer; ein ungewöhnliches Datum ist nur eine Rückfrage wert.
 */
export function DatumFrage(p: FrageProps) {
  const { f, setze } = p;
  const wert = typeof p.wert === 'string' ? p.wert : '';
  const [tippt, setTippt] = useState(false);
  const unlesbar = !!wert && !istTag(wert);
  const seltsam = ungewoehnlich(f, wert, heuteHier());
  return (
    <div onFocus={() => setTippt(true)} onBlur={() => setTippt(false)}>
      <Feld
        beschriftung={frageText(p)}
        className={g.eingabe}
        fehler={!tippt && unlesbar && t(f.genau ? 'entdecken.kennenlernen.datum.monat' : 'entdecken.kennenlernen.datum.tag')}
        hinweis={!tippt && seltsam ? t(`entdecken.kennenlernen.datum.${seltsam}`, { datum: antwortText(f, wert, sprache()) }) : undefined}>
        <DatumEingabe
          wert={wert}
          setze={(w) => setze(w || undefined)}
          nurMonat={!!f.genau}
          monatstag={f.genau === 'monatsanfang' ? 'erster' : undefined}
        />
      </Feld>
    </div>
  );
}

export function ListeFrage(p: FrageProps) {
  const { f, wert, setze } = p;
  const da = Array.isArray(wert) ? (wert as string[]) : [];
  const zeilen = da.length ? da : [''];
  const name = frageText(p);
  const beispiel = kennenlernText(f, 'beispiel', sprache());
  const plus = kennenlernText(f, 'plus', sprache()) || t('entdecken.kennenlernen.liste.plus');
  const voll = !zeilen.at(-1)?.trim() || zeilen.length >= LISTE_MAX;
  const dazu = (feld: HTMLElement | null) => {
    if (voll) return;
    setze([...zeilen, '']);
    // Der Zeiger steht gleich in der neuen Zeile.
    const gruppe = feld?.closest('[role="group"]');
    requestAnimationFrame(() => [...(gruppe?.querySelectorAll('input') ?? [])].at(-1)?.focus());
  };
  return (
    <div role="group" aria-label={name}>
      {kennenlernText(f, 'text', sprache()) && <h3>{name}</h3>}
      {zeilen.map((z, i) => (
        <div key={i} className={s.reihe}>
          <Feld beschriftung={t('entdecken.kennenlernen.liste.zeile', { name, nr: i + 1 })} beschriftungVerbergen className={s.breit}>
            <input
              value={z}
              placeholder={i === 0 ? beispiel : ''}
              autoComplete="off"
              maxLength={120}
              onChange={(e) => setze(zeilen.map((x, k) => (k === i ? e.target.value : x)))}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                e.preventDefault();
                dazu(e.currentTarget);
              }}
            />
          </Feld>
          {zeilen.length > 1 && (
            <Knopf groesse="klein" onClick={() => setze(zeilen.filter((_, k) => k !== i))}>
              <span className="sr">{z || i + 1}: </span>
              {t('entdecken.kennenlernen.leute.entfernen')}
            </Knopf>
          )}
        </div>
      ))}
      <Knopf groesse="klein" gesperrt={voll} onClick={(e) => dazu(e.currentTarget)}>
        {plus}
      </Knopf>
    </div>
  );
}

const Chip = ({ an, text, tippe }: { an: boolean; text: string; tippe(): void }) => (
  <Knopf art="eigen" className={s.chip} aria-pressed={an} onClick={tippe}>
    {text}
  </Knopf>
);

/** Menschen aus dem Haushalt; mit `mehrere` auch „Uns allen“. */
export function PersonenFrage(p: FrageProps) {
  const { f, d, wert, setze, ich } = p;
  const wahl = d.waehlbar(f);
  const da = texteAus(wert).filter((x) => wahl.includes(x));
  const nimm = (name: string) => {
    if (!f.mehrere) return setze(da.includes(name) ? undefined : [name]);
    setze(da.includes(name) ? da.filter((x) => x !== name) : wahl.filter((x) => x === name || da.includes(x)));
  };
  const alle = da.length === wahl.length;
  return (
    <>
      <h3>{frageText(p)}</h3>
      <div role="group" aria-label={frageText(p)} className={s.chips}>
        {wahl.map((name) => (
          <Chip key={name} an={da.includes(name)} text={name === ich ? t('entdecken.kennenlernen.ich') : name} tippe={() => nimm(name)} />
        ))}
        {f.mehrere && (
          <Chip
            an={alle}
            text={wahl.length > 2 ? t('entdecken.kennenlernen.uns-allen') : t('entdecken.kennenlernen.uns-beiden')}
            tippe={() => setze(alle ? undefined : wahl)}
          />
        )}
      </div>
    </>
  );
}

/** Je Vertrag eine Zeile: Wer kümmert sich? Nur für eigene fragt Ablago nach Anbieter und Nummer. */
export function ZeilenFrage(p: FrageProps) {
  const { f, d, wert, setze, stelle, ich } = p;
  const zeilen = zeilenVon(d, f, wert, stelle);
  const alle = zeilenAus(wert);
  const gleich = (a: Zeile, b: Zeile) => a.zeile === b.zeile && (a.nr ?? 1) === (b.nr ?? 1);
  const aendere = (z: Zeile, neu: Partial<Zeile>) => {
    const x = { ...z, ...neu };
    setze(alle.some((y) => gleich(y, z)) ? alle.map((y) => (gleich(y, z) ? x : y)) : [...alle, x]);
  };
  const extra = kennenlernText(f, 'extra', sprache());
  const nummer = nummerName(f, sprache());
  const erste = zeilen.find((x) => x.zeile.wer === ich)?.zeile;
  const wer = [
    ...d.waehlbar(f).map((name) => [name, name === ich ? t('entdecken.kennenlernen.ich') : name]),
    ...(extra ? [[EXTRA, extra]] : []),
    [JEMAND, t('entdecken.kennenlernen.jemand')],
  ];
  return zeilen.map(({ text, zeile: z }) => {
    const nr = z.nr ?? 1;
    const letzte = Math.max(...zeilen.filter((y) => y.zeile.zeile === z.zeile).map((y) => y.zeile.nr ?? 1));
    const name = zeilenName(text, z);
    return (
      <fieldset key={`${z.zeile} ${nr}`} className={s.zeile}>
        <legend>{name}</legend>
        <div role="group" aria-label={t('entdecken.kennenlernen.zeile.wer', { name })} className={s.chips}>
          {wer.map(([k, beschriftung]) => (
            <Chip key={k} an={z.wer === k} text={beschriftung} tippe={() => aendere(z, { wer: z.wer === k ? undefined : k })} />
          ))}
        </div>
        {z.wer === ich && (
          <div className={s.angaben}>
            <Feld beschriftung={anbieterName()}>
              <input
                value={z.anbieter ?? ''}
                autoComplete="off"
                maxLength={120}
                onChange={(e) => aendere(z, { anbieter: e.target.value })}
              />
            </Feld>
            <Feld beschriftung={nummer}>
              <input value={z.nummer ?? ''} autoComplete="off" maxLength={120} onChange={(e) => aendere(z, { nummer: e.target.value })} />
            </Feld>
          </div>
        )}
        {z === erste && <p className="klein leise">{t('entdecken.kennenlernen.zeile.leer')}</p>}
        <div className={s.dazu}>
          {z.wer && z.wer !== JEMAND && z.wer !== EXTRA && nr === letzte && nr < MEHR_MAX && (
            <Knopf groesse="klein" onClick={() => setze([...alle, { zeile: z.zeile, nr: nr + 1 }])}>
              <span className="sr">{text}: </span>
              {kennenlernText(f, 'weitere', sprache()) || t('entdecken.kennenlernen.zeile.weitere')}
            </Knopf>
          )}
          {nr > 1 && nr === letzte && (
            <Knopf groesse="klein" onClick={() => setze(alle.filter((y) => !gleich(y, z)))}>
              <span className="sr">{name}: </span>
              {t('entdecken.kennenlernen.leute.entfernen')}
            </Knopf>
          )}
        </div>
      </fieldset>
    );
  });
}
