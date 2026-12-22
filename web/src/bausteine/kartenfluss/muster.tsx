import { duplicateCard, insertCard, moveCard, removeCard, sentenceParts, type CardLanes } from '@basis-app/rules';
import { CardChoices, type FlowCard } from '@basis-app/ui';
import { useState } from 'react';
import { t } from '../../sprache';
import { Symbol } from '../../Symbol';
import { Kartenfluss, Kartenkatalog } from './Kartenfluss';
import s from '../muster.module.css';

/** Kartenfluss auf der Musterseite (#2310): Sätze mit Werten, Karten zwischen „Dann“ und „Sonst“, Ergebnis an der Karte, Katalog. */
type Karte = { id: string; art: 'aufgabe' | 'mail'; wer: string };

export function KartenflussMuster() {
  const personen = [t('oberflaeche.muster.kartenfluss.person1'), t('oberflaeche.muster.kartenfluss.person2')];
  const [karten, setKarten] = useState<CardLanes<Karte>>({
    dann: [
      { id: 'k1', art: 'aufgabe', wer: personen[0] },
      { id: 'k2', art: 'mail', wer: '' },
    ],
    sonst: [],
  });
  const [katalog, setKatalog] = useState<string | null>(null);
  const neueId = () => `k${Date.now()}`;
  const name = (art: Karte['art']) => t.frei(`oberflaeche.muster.kartenfluss.${art}`);
  const symbol = (art: Karte['art']) => <Symbol name={art === 'aufgabe' ? 'aufgabe' : 'email'} />;
  const setzeWer = (id: string, wer: string) =>
    setKarten(Object.fromEntries(Object.entries(karten).map(([b, liste]) => [b, liste.map((k) => (k.id === id ? { ...k, wer } : k))])));
  const karte = (k: Karte): FlowCard => ({
    id: k.id,
    name: name(k.art),
    icon: symbol(k.art),
    sentence: sentenceParts(t.frei(`oberflaeche.muster.kartenfluss.${k.art}.satz`)).map((p) =>
      'text' in p
        ? p.text
        : {
            id: p.value,
            label: t('oberflaeche.muster.kartenfluss.wer'),
            text: k.wer || t('oberflaeche.muster.kartenfluss.wem'),
            empty: !k.wer,
            edit: (zu: () => void) => (
              <CardChoices
                options={personen.map((x) => ({ id: x, label: x }))}
                value={k.wer}
                onPick={(wer) => {
                  setzeWer(k.id, wer);
                  zu();
                }}
              />
            ),
          },
    ),
    ...(k.id === 'k1' ? { result: { tone: 'good' as const, text: t('oberflaeche.muster.kartenfluss.ergebnis') } } : {}),
  });
  const bereich = (id: 'dann' | 'sonst') => ({
    id,
    title: t.frei(`oberflaeche.muster.kartenfluss.${id}`),
    icon: <Symbol name={id === 'dann' ? 'pfeil-rechts' : 'pfeil-unten'} />,
    empty: t('oberflaeche.muster.kartenfluss.leer'),
    cards: karten[id].map(karte),
    add: t('oberflaeche.muster.kartenfluss.hinzu'),
    moves: 'dann',
  });
  return (
    <>
      <div className={s.karte} data-zustand="kartenfluss">
        <Kartenfluss
          beschriftung={t('oberflaeche.muster.kartenfluss.titel')}
          bereiche={[bereich('dann'), bereich('sonst')]}
          onAdd={setKatalog}
          onMove={(von, nach) => setKarten(moveCard(karten, von, nach))}
          onDuplicate={(stelle) => setKarten(duplicateCard(karten, stelle, (k) => ({ ...k, id: neueId() })))}
          onRemove={(stelle) => setKarten(removeCard(karten, stelle))}
        />
      </div>
      {katalog && (
        <Kartenkatalog
          titel={t('oberflaeche.muster.kartenfluss.katalog')}
          suchen={t('oberflaeche.muster.kartenfluss.suchen')}
          gruppen={[{ items: (['aufgabe', 'mail'] as const).map((art) => ({ id: art, label: name(art), icon: symbol(art) })) }]}
          waehle={(x) => {
            setKarten(insertCard(karten, { lane: katalog, index: Infinity }, { id: neueId(), art: x.id as Karte['art'], wer: '' }));
            setKatalog(null);
          }}
          schliessen={() => setKatalog(null)}
        />
      )}
    </>
  );
}
