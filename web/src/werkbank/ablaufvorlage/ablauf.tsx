import { duplicateCard, insertCard, moveCard, removeCard, type CardLanes } from '@basis-app/rules';
import type { FlowCard, FlowLane } from '@basis-app/ui';
import { useState } from 'react';
import {
  empfaengerText,
  FRAGEN,
  fragtDatum,
  VORLAGEN_GRENZEN,
  VORLAGEN_PLATZHALTER,
  type AblaufWann,
  type Frage,
  type VorlagenEmpfaenger,
  type VorlagenKarte,
} from '../../../../shared/src/ablaufvorlagen';
import { zeigtAufPersonen } from '../../../../shared/src/automatisierung';
import { feldLabel } from '../../../../shared/src/beschriftung';
import { jedeMappe, zieleVon, type Mappentyp } from '../../../../shared/src/model';
import { FeldGruppe, HakenFeld, Kartenfluss, Kartenkatalog, type PlatzhalterGruppe } from '../../bausteine';
import { t } from '../../sprache';
import { Symbol } from '../../Symbol';
import { neueId, vorratName } from '../automatisierungen/hilfen';
import { kartenSymbol } from '../automatisierungen/katalog';
import { eingabeWert, HakenListe, satz, TextEingabe, wahlWert, zitat, type Option, type Teil } from '../automatisierungen/saetze/satz';
import { TypenWahl } from '../TypenWahl';
import { DatumFrage, datumGrund, WannEditor } from './EditorTeile';
import type { Entwurf } from './zustand';

/**
 * Der Ablauf einer Automatisierungsvorlage als Karten, die sich wie Sätze lesen (#2310) – wie bei den Automatisierungen:
 * „Wenn“ ist das Anwenden an einer Mappe (Mappentypen, Zeitpunkt, Fragen), „Dann“ sind Aufgaben und Benachrichtigungen.
 */

/** Verweisfelder auf Benutzer in den gewählten Mappentypen – als Empfänger wählbar. */
function benutzerFelder(typen: Mappentyp[], gewaehlt: string[]): Array<{ key: string; label: string }> {
  const inFrage = typen.filter((x) => gewaehlt.includes(x.id));
  if (!inFrage.length) return [];
  const felder = inFrage[0].felder.filter(
    (f) => f.typ === 'referenz' && ((!zieleVon(f).length && !jedeMappe(f)) || zeigtAufPersonen(f, typen)),
  );
  return felder.filter((f) => inFrage.every((ty) => ty.felder.some((g) => g.key === f.key))).map((f) => ({ key: f.key, label: f.label }));
}

/**
 * Platzhalter einer Ablaufvorlage (#1177): „Allgemein“ (Eingabe, Person, Empfänger, Mappe, Datum) und je gewähltem
 * Mappentyp seine Felder unter dessen Namen. Ein Feld steht einmal – beim ersten Typ, der es hat; fehlt es in einem
 * anderen gewählten Typ, steht „nur bei …“ daran. Ohne gewählten Typ (= alle Mappentypen) gibt es nur „Allgemein“.
 */
function vorlagenPlatzhalter(typen: Mappentyp[], gewaehlt: string[]): PlatzhalterGruppe[] {
  const allgemein = [...VORLAGEN_PLATZHALTER, 'titel', 'mappentyp', 'heute', 'datum'].map((key) => ({
    key,
    text: t.frei(`automatisierung.vorlage.ui.platz.${key}`),
  }));
  const inFrage = typen.filter((x) => gewaehlt.includes(x.id));
  const schon = new Set<string>();
  return [
    { name: t('automatisierung.ui.platzhalter.allgemein'), eintraege: allgemein },
    ...inFrage.map((ty) => ({
      name: ty.name,
      eintraege: ty.felder
        .filter((f) => f.typ !== 'passwort' && !schon.has(f.key))
        .map((f) => {
          schon.add(f.key);
          const bei = inFrage.filter((x) => x.felder.some((g) => g.key === f.key));
          return {
            key: f.key,
            text: feldLabel(f),
            ...(bei.length < inFrage.length
              ? { zusatz: t('automatisierung.vorlage.ui.platz.nur-bei', { typen: bei.map((x) => x.name).join(', ') }) }
              : {}),
          };
        }),
    })),
  ];
}

/* ---------- Wenn ---------- */

const wannWort = (w: AblaufWann, aenderbar: boolean) => {
  const wann = t.frei(
    `automatisierung.satz.vorlage.wann.${w.art === 'in' ? `in.${w.einheit}` : w.art}`,
    w.art === 'in' ? { anzahl: w.anzahl } : {},
  );
  return aenderbar ? t('automatisierung.satz.vorlage.wann.aenderbar', { wann }) : wann;
};

function wennSatz(e: Entwurf, setE: (e: Entwurf) => void, typen: Mappentyp[]): Teil[] {
  const gefragt = FRAGEN.filter((f) => (f === 'datum' ? fragtDatum(e) : e.fragen.includes(f)));
  return satz('vorlage.wenn', {
    typen: eingabeWert({
      id: 'typen',
      label: t('automatisierung.vorlage.ui.typen'),
      text: e.typen.map((id) => typen.find((x) => x.id === id)?.name ?? id).join(', ') || t('automatisierung.satz.beliebig'),
      breit: true,
      eingabe: () => (
        <TypenWahl
          id="vorlage-typen"
          beschriftung={t('automatisierung.vorlage.ui.typen')}
          typen={typen}
          gewaehlt={e.typen}
          setze={(x) => setE({ ...e, typen: x })}
          darunter={!e.typen.length && <p className="leise klein">{t('automatisierung.vorlage.ui.typen.text')}</p>}
        />
      ),
    }),
    wann: eingabeWert({
      id: 'wann',
      label: t('automatisierung.vorlage.ui.wann'),
      text: wannWort(e.wann, e.wann.art === 'in' && fragtDatum(e)),
      breit: true,
      eingabe: () => <WannEditor wann={e.wann} setze={(wann) => setE({ ...e, wann })} />,
    }),
    fragen: eingabeWert({
      id: 'fragen',
      label: t('automatisierung.vorlage.ui.fragen'),
      text: gefragt.map((f) => t.frei(`automatisierung.vorlage.ui.frage.${f}`)).join(', ') || t('automatisierung.satz.vorlage.ohne-fragen'),
      breit: true,
      eingabe: () => <Fragen e={e} setE={setE} />,
    }),
  });
}

/** Was beim Anwenden gefragt wird: Empfänger, Datum (#1180), Text. */
function Fragen({ e, setE }: { e: Entwurf; setE: (e: Entwurf) => void }) {
  const frage = (f: Frage, an: boolean) => setE({ ...e, fragen: an ? [...new Set([...e.fragen, f])] : e.fragen.filter((x) => x !== f) });
  return (
    <FeldGruppe
      beschriftung={t('automatisierung.vorlage.ui.fragen')}
      beschriftungVerbergen
      hinweis={
        <>
          {t('automatisierung.vorlage.ui.fragen.text')} {t('automatisierung.vorlage.ui.frage.datum.hinweis', { grund: datumGrund(e) })}
        </>
      }>
      <HakenFeld beschriftung={t('automatisierung.vorlage.ui.frage.empfaenger')}>
        <input type="checkbox" checked={e.fragen.includes('empfaenger')} onChange={(x) => frage('empfaenger', x.target.checked)} />
      </HakenFeld>
      <DatumFrage e={e} setze={(an) => frage('datum', an)} />
      <HakenFeld beschriftung={t('automatisierung.vorlage.ui.frage.text')}>
        <input type="checkbox" checked={e.fragen.includes('text')} onChange={(x) => frage('text', x.target.checked)} />
      </HakenFeld>
    </FeldGruppe>
  );
}

/* ---------- Dann ---------- */

const schluessel = (e: VorlagenEmpfaenger) => (e.art === 'feld' ? `feld:${e.feld}` : e.art);
const ausSchluessel = (s: string): VorlagenEmpfaenger =>
  s.startsWith('feld:') ? { art: 'feld', feld: s.slice(5) } : { art: s as 'frage' | 'selbst' | 'ersteller' };

function dannSatz(karte: VorlagenKarte, e: Entwurf, typen: Mappentyp[], setze: (k: VorlagenKarte) => void): Teil[] {
  const gruppen = vorlagenPlatzhalter(typen, e.typen);
  const wahl: Option[] = [
    ...(['frage', 'selbst', 'ersteller'] as const).map((art) => ({ id: art, label: empfaengerText({ art }) })),
    ...benutzerFelder(typen, e.typen).map((f) => ({ id: `feld:${f.key}`, label: t('automatisierung.vorlage.ui.feld', { feld: f.label }) })),
  ];
  const text = t('automatisierung.vorlage.ui.text');
  return satz(`vorlage.dann.${karte.als}`, {
    als: wahlWert({
      id: 'als',
      label: t('automatisierung.satz.frage.als'),
      wert: karte.als,
      optionen: (['aufgabe', 'benachrichtigung'] as const).map((id) => ({
        id,
        label: t.frei(`automatisierung.karte.aufgabe.als-${id}`),
        hint: t.frei(`automatisierung.satz.als.${id}`),
      })),
      setze: (x) => setze({ ...karte, als: x === 'aufgabe' ? 'aufgabe' : 'benachrichtigung' }),
    }),
    empfaenger: eingabeWert({
      id: 'empfaenger',
      label: t('automatisierung.satz.frage.wer-bekommt'),
      text: karte.empfaenger
        .map((x) => t.frei(`automatisierung.satz.vorlage.an.${x.art}`, { name: x.art === 'feld' ? empfaengerText(x, typen) : '' }))
        .join(', '),
      leer: t('automatisierung.satz.leer.an-wen'),
      eingabe: () => (
        <HakenListe
          label={t('automatisierung.satz.frage.wer-bekommt')}
          optionen={wahl}
          gewaehlt={karte.empfaenger.map(schluessel)}
          setze={(ids) => setze({ ...karte, empfaenger: ids.map(ausSchluessel) })}
        />
      ),
    }),
    text: eingabeWert({
      id: 'text',
      label: text,
      text: zitat(karte.text, gruppen),
      leer: t('automatisierung.satz.leer.text'),
      breit: true,
      eingabe: () => (
        <TextEingabe
          label={text}
          wert={karte.text}
          setze={(x) => setze({ ...karte, text: x })}
          max={VORLAGEN_GRENZEN.text}
          gruppen={gruppen}
          hinweis={e.typen.length ? undefined : t('automatisierung.vorlage.ui.platzhalter.ohne-typ')}
        />
      ),
    }),
  });
}

const ARTEN = ['aufgabe', 'benachrichtigung'] as const;

export function VorlagenAblauf({
  e,
  setE,
  waehlbar,
  typen,
}: {
  e: Entwurf;
  setE: (e: Entwurf) => void;
  waehlbar: Mappentyp[];
  typen: Mappentyp[];
}) {
  const [katalog, setKatalog] = useState(false);
  const bereiche: CardLanes<VorlagenKarte> = { dann: e.karten };
  const setze = (b: CardLanes<VorlagenKarte>) => setE({ ...e, karten: [...b.dann] });
  const karten = e.karten.map((k): FlowCard => ({
    id: k.id,
    name: vorratName({ bereich: 'dann', art: k.als }),
    icon: kartenSymbol(k.als),
    sentence: dannSatz(k, e, typen, (n) => setE({ ...e, karten: e.karten.map((x) => (x.id === k.id ? n : x)) })),
  }));
  const lanes: FlowLane[] = [
    {
      id: 'wenn',
      title: t('automatisierung.ui.wenn'),
      icon: <Symbol name="stoppuhr" />,
      cards: [
        {
          id: 'wenn',
          name: t('automatisierung.satz.vorlage.wenn.karte'),
          icon: <Symbol name="dokument" />,
          own: false,
          sentence: wennSatz(e, setE, waehlbar),
          outputs: vorlagenPlatzhalter(typen, e.typen).flatMap((g) => g.eintraege.map((p) => p.text)),
        },
      ],
    },
    {
      id: 'dann',
      title: t('automatisierung.vorlage.ui.karten'),
      icon: <Symbol name="pfeil-rechts" />,
      empty: t('automatisierung.vorlage.ui.karten.leer'),
      cards: karten,
      add: t('automatisierung.ui.karte.hinzu'),
      full: e.karten.length >= VORLAGEN_GRENZEN.karten,
    },
  ];
  return (
    <>
      <Kartenfluss
        beschriftung={t('automatisierung.vorlage.ui.ablauf')}
        bereiche={lanes}
        onAdd={() => setKatalog(true)}
        onMove={(von, nach) => setze(moveCard(bereiche, von, nach))}
        onDuplicate={(stelle) => setze(duplicateCard(bereiche, stelle, (k) => ({ ...k, id: neueId() })))}
        onRemove={(stelle) => setze(removeCard(bereiche, stelle))}
      />
      {katalog && (
        <Kartenkatalog
          titel={t('automatisierung.katalog.dann.titel')}
          einleitung={t('automatisierung.vorlage.ui.karten.text')}
          suchen={t('automatisierung.katalog.suchen')}
          gruppen={[
            {
              items: ARTEN.map((art) => ({
                id: art,
                label: vorratName({ bereich: 'dann', art }),
                hint: t.frei(`automatisierung.katalog.hilfe.dann.${art}`),
                icon: kartenSymbol(art),
              })),
            },
          ]}
          waehle={(x) => {
            setKatalog(false);
            const als = x.id === 'benachrichtigung' ? 'benachrichtigung' : 'aufgabe';
            const neu: VorlagenKarte = { id: neueId(), art: 'aufgabe', als, empfaenger: [{ art: 'selbst' }], text: '' };
            setze(insertCard(bereiche, { lane: 'dann', index: Infinity }, neu));
          }}
          schliessen={() => setKatalog(false)}
        />
      )}
    </>
  );
}
