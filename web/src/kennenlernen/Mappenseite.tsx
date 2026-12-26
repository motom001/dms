import type { ReactNode } from 'react';
import { antwortSchluessel, kennenlernText, type FrageAngabe, type SeiteAngabe } from '../../../shared/src/kennenlernen';
import { istGefuellt, type Durchgang, type Schritt } from '../../../shared/src/kennenlernen-ablauf';
import { antwortText, einsetzen } from '../../../shared/src/kennenlernen-folgen';
import { MEHR_MAX, type KennenlernenStand } from '../../../shared/src/kennenlernen-stand';
import { sprache } from '../../../shared/src/sprache';
import { HakenFeld } from '../bausteine';
import { t } from '../sprache';
import { Haken } from './Haken';
import { merke } from './stand';
import { mitNamen } from './texte';
import s from './Themen.module.css';

interface SeitenmappeProps {
  mappe: NonNullable<SeiteAngabe['mappe']>;
  jetzt: Schritt;
  d: Durchgang;
  name: string;
  children: ReactNode;
}

/** Seite, auf der eine Mappe entsteht (#2522): links die Fragen, rechts die Mappe, die sich füllt. */
export function Seitenmappe({ mappe, jetzt, d, name, children }: SeitenmappeProps) {
  const text = (k: string) => antwortText(d.frage(k), d.lies(k, jetzt), sprache());
  const titel = einsetzen(mappe.name, (k) => (k === 'person' ? (jetzt.person ?? name) : text(k)));
  const zeile = (f: FrageAngabe): { text: string; da: boolean } => {
    const da = istGefuellt(d.lies(f.schluessel, jetzt));
    const vorlage = kennenlernText(f, da ? 'voll' : 'leer', sprache());
    return { da, text: vorlage.replaceAll('{wert}', text(f.schluessel)) };
  };
  return (
    <div className={s.zwei}>
      <div>{children}</div>
      <section className={s.mappe} aria-label={t('entdecken.kennenlernen.mappe')}>
        <span className={s.reiter}>{kennenlernText(mappe, 'reiter', sprache())}</span>
        <div>
          <strong>{titel ?? mitNamen(kennenlernText(mappe, 'leer', sprache()), name, jetzt)}</strong>
          {titel ? (
            <p className={s.reicht}>
              <Haken />
              {t('entdecken.kennenlernen.mappe.reicht')}
            </p>
          ) : (
            <p className="leise">{t('entdecken.kennenlernen.mappe.spaeter')}</p>
          )}
          <ul className={s.hat}>
            {jetzt.fragen
              .map((f) => ({ ...zeile(f), k: f.schluessel }))
              .filter((z) => z.text)
              .map((z) => (
                <li key={z.k} data-offen={z.da ? undefined : ''}>
                  {z.da ? <Haken /> : <i />}
                  <span>{z.text}</span>
                </li>
              ))}
          </ul>
        </div>
      </section>
    </div>
  );
}

/** „Es gibt noch ein weiteres …“: hängt dieselbe Seite noch einmal an, bis der Haken fehlt. */
export function NochEine({ jetzt, mehr, stand }: { jetzt: Schritt; mehr: NonNullable<SeiteAngabe['mehr']>; stand: KennenlernenStand }) {
  const k = antwortSchluessel(jetzt.seite.schluessel, { person: jetzt.person });
  const nr = jetzt.nr ?? 1;
  const da = stand.mehr?.[k] ?? 0;
  if (nr > MEHR_MAX) return null;
  return (
    <HakenFeld beschriftung={kennenlernText(mehr, 'text', sprache())}>
      <input type="checkbox" checked={da >= nr} onChange={(e) => merke({ mehr: { ...stand.mehr, [k]: e.target.checked ? nr : nr - 1 } })} />
    </HakenFeld>
  );
}
