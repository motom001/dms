import { useEffect, useRef, useState } from 'react';
import {
  antwortSchluessel,
  type Antwort,
  type FrageAngabe,
  type GespraechStand,
  type Kennenlernen,
} from '../../../shared/src/kennenlernen';
import { Durchgang, themenAus, type Schritt } from '../../../shared/src/kennenlernen-ablauf';
import { SEITE_DANK, SEITE_THEMEN, SEITE_VORSCHLAG, type KennenlernenStand } from '../../../shared/src/kennenlernen-stand';
import { folgenAus } from '../../../shared/src/kennenlernen-folgen';
import { bekannteFuer, fastGleich, genannte, namenIn, namensfeld, type Bekannt } from '../../../shared/src/kennenlernen-namen';
import { sprache } from '../../../shared/src/sprache';
import { kontoApi } from '../api/konto';
import { t } from '../sprache';
import { merke } from './stand';

/** Stelle, die es nicht gibt: Es geht mit der ersten Frage los, ohne Begrüßung. */
export const ANFANG = 'anfang';

export const ort = (x: Schritt) => antwortSchluessel(x.seite.schluessel, x);

/** Die Seiten, zwischen denen „Zurück“ und „Weiter“ gerade blättern: die kurzen Fragen oder die eines Themas. */
const nachbarn = (d: Durchgang, jetzt: Schritt | undefined) => d.schritte.filter((x) => x.thema === jetzt?.thema);

/** Wohin „Zurück“ führt; null ist die Begrüßung. */
function davor(d: Durchgang, wo: string, jetzt: Schritt | undefined): string | null {
  const kurze = d.schritte.filter((x) => !x.thema);
  if (wo === SEITE_VORSCHLAG) return themenAus(d).length ? SEITE_THEMEN : SEITE_DANK;
  if (wo === SEITE_THEMEN) return SEITE_DANK;
  if (!jetzt) return ort(kurze[kurze.length - 1]);
  const l = nachbarn(d, jetzt);
  const vor = l[l.indexOf(jetzt) - 1];
  if (vor) return ort(vor);
  return jetzt.thema ? SEITE_THEMEN : null;
}

/** Wer sich für ein Feld vorschlagen lässt (#2658): Mappen, die die Person sieht, und wen sie schon genannt hat. */
function useNamen(fragen: Kennenlernen, g: GespraechStand, d: Durchgang, jetzt: Schritt | undefined) {
  const [ablage, setAblage] = useState<Bekannt[]>([]);
  useEffect(() => {
    let da = true;
    // Ohne Antwort bleibt es bei einfachen Feldern.
    kontoApi.kennenlernenBekannte().then(
      (l) => da && setAblage(l.map((x) => ({ ...x, da: true }))),
      () => undefined,
    );
    return () => {
      da = false;
    };
  }, []);
  let alle: Bekannt[] | undefined;
  return (f: FrageAngabe): Bekannt[] => {
    const feld = jetzt && namensfeld(d, jetzt, f);
    if (!feld) return [];
    alle ??= [...ablage, ...genannte(folgenAus(fragen, g, sprache()))];
    return bekannteFuer(feld, alle);
  };
}

/** „Meinst du …?“ (#2658): ein Name, der fast so heißt wie jemand, den Ablago schon kennt. */
export interface Doppelt {
  name: string;
  /** Es ist dieselbe Firma oder Person bzw. eine andere; danach geht es weiter. */
  antworte(dieselbe: boolean): void;
}

/** Wo das Gespräch steht (null = Begrüßung), was die Figur sagt und was die Knöpfe unten tun. */
export function useGespraech(fragen: Kennenlernen, stand: KennenlernenStand, g: GespraechStand, anfang: string | undefined) {
  // Wer schon angefangen hat, macht ohne Auftritt dort weiter.
  const [wo, setWo] = useState<string | null>(anfang ?? (stand.zustand === 'fertig' ? null : (stand.seite ?? null)));
  const [sagt, setSagt] = useState({ text: '', nr: 0 });
  const [offenerName, setOffenerName] = useState('');
  const [nachfrage, setNachfrage] = useState('');
  const d = new Durchgang(fragen, g, sprache());
  const ohneFrage = wo === null || [SEITE_DANK, SEITE_THEMEN, SEITE_VORSCHLAG].includes(wo);
  const jetzt = ohneFrage ? undefined : (d.schritte.find((x) => ort(x) === wo) ?? d.schritte[0]);
  const seiten = nachbarn(d, jetzt);
  const i = jetzt ? seiten.indexOf(jetzt) : 0;
  const namen = useNamen(fragen, g, d, jetzt);
  const [doppelt, setDoppelt] = useState<Doppelt | null>(null);
  // Je Paar fragt Ablago nur einmal.
  const gefragt = useRef(new Set<string>());
  /** Der erste Name der Seite, nach dem noch zu fragen ist. */
  const fastGleiche = (antworten: GespraechStand['antworten']) => {
    for (const f of jetzt?.an ? [] : (jetzt?.fragen ?? [])) {
      const k = antwortSchluessel(f.schluessel, jetzt);
      const bekannte = namen(f);
      for (const x of bekannte.length ? namenIn(f, antworten[k], g.ich) : []) {
        const b = fastGleich(x.name, bekannte);
        if (b && !gefragt.current.has(`${x.name}|${b.name}`)) return { ...x, k, bekannt: b.name };
      }
    }
    return undefined;
  };
  const vor = () => {
    setOffenerName('');
    if (seiten[i + 1]) return geheZu(ort(seiten[i + 1]));
    if (!jetzt?.thema) return geheZu(SEITE_DANK);
    geheZu(SEITE_THEMEN, { themen: [...new Set([...(stand.themen ?? []), jetzt.thema.schluessel])] });
  };
  const frageOderVor = (antworten: GespraechStand['antworten']) => {
    const x = fastGleiche(antworten);
    if (!x) return vor();
    const erledigt = () => {
      gefragt.current.add(`${x.name}|${x.bekannt}`).add(`${x.bekannt}|${x.name}`);
    };
    setDoppelt({
      name: x.bekannt,
      antworte: (dieselbe) => {
        erledigt();
        const neu = dieselbe ? { ...antworten, [x.k]: x.statt(x.bekannt) } : antworten;
        if (dieselbe) merke({ antworten: neu });
        frageOderVor(neu);
      },
    });
  };
  const geheZu = (k: string | null, mehr: Partial<KennenlernenStand> = {}) => {
    setWo(k);
    setSagt((x) => ({ ...x, text: '' }));
    setNachfrage('');
    setDoppelt(null);
    merke({ seite: k ?? undefined, ...mehr });
  };
  return {
    wo,
    d,
    seiten,
    nr: i,
    jetzt,
    sagt,
    nachfrage,
    doppelt,
    namen,
    offenerName,
    setzeOffen: (x: string) => {
      setOffenerName(x);
      setNachfrage('');
    },
    geheZu,
    beginnen: () => geheZu(ort(d.schritte[0])),
    /** `ohne`: überspringen – ein angefangener Vorname fällt dann weg. */
    weiter: (ohne = false) => {
      const rest = offenerName.trim();
      if (rest && !ohne) return setNachfrage(t('entdecken.kennenlernen.leute.art-waehlen', { name: rest }));
      // Noch einmal „Weiter“, ohne die Frage zu beantworten, lässt den Namen stehen.
      if (ohne || doppelt) return vor();
      frageOderVor(stand.antworten);
    },
    zurueck: () => {
      if (wo !== null) geheZu(davor(d, wo, jetzt));
    },
    antworte: (k: string, a: Antwort | undefined, text?: string) => {
      setDoppelt(null);
      const { [k]: _alt, ...rest } = stand.antworten;
      merke({ antworten: a === undefined ? rest : { ...rest, [k]: a } });
      // Bei Vertraulichem bleibt die Figur still.
      if (text && !jetzt?.thema?.vertraulich) setSagt((x) => ({ text, nr: x.nr + 1 }));
    },
  };
}
export type Lauf = ReturnType<typeof useGespraech>;
