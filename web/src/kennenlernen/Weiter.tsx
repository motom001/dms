import { useState } from 'react';
import { antwortSchluessel, type Kennenlernen } from '../../../shared/src/kennenlernen';
import type { Durchgang, Schritt } from '../../../shared/src/kennenlernen-ablauf';
import type { KennenlernenStand, Nutzer } from '../../../shared/src/kennenlernen-stand';
import { Feld, Knopf } from '../bausteine';
import { geheZu } from '../ort';
import { t } from '../sprache';
import { ort } from './gespraech';
import { merke, pausiere, useKennenlernen } from './stand';
import { aufzaehlung, weiterText } from './texte';
import k from './Kennenlernen.module.css';
import s from './Weiter.module.css';

/** Fragen an andere weitergeben (#2523): „Mehr weiß …“ unter der Frage und was danach dort steht. */

const NAME_LAENGE = 60;
const vorname = (n: Nutzer) => n.name.split(/\s+/)[0].toLowerCase();
const passend = (nutzer: Nutzer[], name: string) => nutzer.filter((n) => vorname(n) === name.trim().split(/\s+/)[0].toLowerCase());

/** Wer im Haushalt mehr wissen kann; Kinder erst, wenn sie einen Zugang haben. */
function imHaushalt(d: Durchgang, { person }: Schritt, stand: KennenlernenStand, nutzer: Nutzer[]): string[] {
  if (person) return [person];
  return d.leute.filter((m) => m.art === 'erwachsen' || stand.konten?.[m.name] || passend(nutzer, m.name).length).map((m) => m.name);
}

/** „Mehr weiß Jonas“: nur auf Seiten, die das Paket freigibt, und nie auf der eigenen Seite über einen selbst. */
export function MehrWeiss({ jetzt, d, stand }: { jetzt: Schritt; d: Durchgang; stand: KennenlernenStand }) {
  const { nutzer = [] } = useKennenlernen(true);
  const [anders, setAnders] = useState('');
  const { seite, person } = jetzt;
  if (!seite.weiter || (seite.teil === 'ich' && !person)) return null;
  const beruflich = d.k.fuer === 'beruflich';
  const gib = (name: string, id?: string) =>
    merke({
      weiter: { ...stand.weiter, [antwortSchluessel(seite.schluessel, jetzt)]: name },
      ...(id ? { konten: { ...stand.konten, [name]: id } } : {}),
    });
  const wahl: Array<{ name: string; id?: string }> = beruflich ? nutzer : imHaushalt(d, jetzt, stand, nutzer).map((name) => ({ name }));
  if (!wahl.length && !beruflich) return null;
  return (
    <div role="group" aria-label={t('entdecken.kennenlernen.weitergeben')} className={s.weiter}>
      <span>{t('entdecken.kennenlernen.weitergeben')}</span>
      {wahl.map(({ name, id }) => (
        <Knopf key={id ?? name} onClick={() => gib(name, id)}>
          {name}
        </Knopf>
      ))}
      {beruflich && (
        <span className={s.anders}>
          <Feld beschriftung={t('entdecken.kennenlernen.weitergeben.anders')} beschriftungVerbergen>
            <input
              value={anders}
              placeholder={t('entdecken.kennenlernen.weitergeben.anders')}
              autoComplete="off"
              maxLength={NAME_LAENGE}
              onChange={(e) => setAnders(e.target.value)}
            />
          </Feld>
          {anders.trim() && <Knopf onClick={() => gib(anders.trim())}>{t('entdecken.kennenlernen.weitergeben.nehmen')}</Knopf>}
        </span>
      )}
    </div>
  );
}

/** Statt der Fragen: wer gefragt wird, und der Weg zurück. */
export function FrageIch({ an, jetzt, fragen, stand }: { an: string; jetzt: Schritt; fragen: Kennenlernen; stand: KennenlernenStand }) {
  const selbst = () => {
    const { [ort(jetzt)]: _weg, ...weiter } = stand.weiter ?? {};
    merke({ weiter });
  };
  return (
    <div className={s.frageich}>
      <p role="status">
        <strong>{t('entdecken.kennenlernen.weitergeben.frage-ich', { name: an })}</strong> {t('entdecken.kennenlernen.weitergeben.wann')}
      </p>
      {fragen.fuer === 'privat' && (
        <Zugang name={an} konten={stand.konten} waehle={(id) => merke({ konten: { ...stand.konten, [an]: id } })} />
      )}
      <Knopf onClick={selbst}>{t('entdecken.kennenlernen.weitergeben.selbst')}</Knopf>
    </div>
  );
}

interface ZugangProps {
  name: string;
  konten?: Record<string, string>;
  waehle(id: string): void;
  /** Auf der Startseite steht der Weg zum Einladen schon daneben. */
  ohneKeiner?: boolean;
}

/** „Welcher Zugang gehört Jonas?“ – einmal bestätigt, gilt es für alle weitergegebenen Fragen. */
export function Zugang({ name, konten = {}, waehle, ohneKeiner }: ZugangProps) {
  const { nutzer = [] } = useKennenlernen(true);
  if (konten[name] !== undefined) return konten[name] ? null : <p>{t('entdecken.kennenlernen.weitergeben.ohne-zugang', { name })}</p>;
  const vergeben = Object.values(konten);
  const frei = nutzer.filter((n) => !vergeben.includes(n.id));
  if (!frei.length) return <p>{t('entdecken.kennenlernen.weitergeben.ohne-zugang', { name })}</p>;
  const gut = passend(frei, name);
  const frage = t('entdecken.kennenlernen.weitergeben.konto', { name });
  return (
    <div role="group" aria-label={frage} className={s.weiter}>
      <span>{frage}</span>
      {[...gut, ...frei.filter((n) => !gut.includes(n))].map((n) => (
        <Knopf key={n.id} onClick={() => waehle(n.id)}>
          {n.name}
        </Knopf>
      ))}
      {!ohneKeiner && <Knopf onClick={() => waehle('')}>{t('entdecken.kennenlernen.weitergeben.konto.keiner')}</Knopf>}
    </div>
  );
}

/** Was weitergegeben ist, je Person. */
export function weitergegebenes(d: Durchgang): Array<{ name: string; was: string }> {
  const je = new Map<string, string[]>();
  for (const x of d.schritte) if (x.an) je.set(x.an, [...(je.get(x.an) ?? []), weiterText(x.seite, 'kurz')]);
  return [...je].map(([name, l]) => ({ name, was: aufzaehlung(l) }));
}

/** Im Vorschlag: wen Ablago nach „So einrichten“ fragt. */
export function WeitergegebenListe({ liste }: { liste: ReturnType<typeof weitergegebenes> }) {
  if (!liste.length) return null;
  return (
    <fieldset>
      <legend>{t('entdecken.kennenlernen.weitergeben.titel')}</legend>
      {liste.map((x) => (
        <span key={x.name}>{t('entdecken.kennenlernen.weitergeben.zeile', x)}</span>
      ))}
    </fieldset>
  );
}

/** Nach dem Einrichten: Wer keinen Zugang hat, wird eingeladen – von der Verwaltung, nie von Ablago selbst. */
export function OhneZugang() {
  const { weiter = [] } = useKennenlernen(true);
  const namen = [...new Set(weiter.filter((x) => x.zustand === 'zugang').map((x) => x.name))];
  if (!namen.length) return null;
  const einladen = () => {
    pausiere();
    geheZu(NEUER_BENUTZER);
  };
  return (
    <div className={`${k.gemerkt} ${s.ohnezugang}`}>
      <h3>{t('entdecken.kennenlernen.weitergeben.einladen.titel', { liste: aufzaehlung(namen) })}</h3>
      <p>{t('entdecken.kennenlernen.weitergeben.einladen.text')}</p>
      <Knopf onClick={einladen}>{t('entdecken.kennenlernen.weitergeben.einladen')}</Knopf>
    </div>
  );
}
export const NEUER_BENUTZER = '/werkbank/benutzer/neu';
