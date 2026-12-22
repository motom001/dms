import type { FlowCard } from '@basis-app/ui';
import type { UndKarte } from '../../../../../shared/src/automatisierung';
import { bedingungsfelder, beschreibeBedingung, OPERATOREN_JE_ART, type Bedingung } from '../../../../../shared/src/sichten';
import { t } from '../../../sprache';
import { FeldBedingung } from '../../Sichten';
import { sichtenFuer } from '../hilfen';
import { einEmpfaenger } from './empfaenger';
import { eingabeWert, satz, wahlWert, type Teil, type Umfeld } from './satz';

/** Eine Und-Karte als Satz (#675, #1032, #2310): „Nur wenn gilt: Status ist „läuft““. */

type Setze = (u: UndKarte) => void;

/** Umkehren steht am Anfang jedes Satzes: „Nur wenn gilt“ oder „Nur wenn nicht gilt“. */
const nichtWert = (karte: UndKarte, setze: Setze) =>
  wahlWert({
    id: 'nicht',
    label: t('automatisierung.satz.frage.nicht'),
    wert: karte.nicht ? 'nicht' : '',
    optionen: [
      { id: '', label: t('automatisierung.satz.gilt') },
      { id: 'nicht', label: t('automatisierung.satz.gilt-nicht') },
    ],
    setze: (x) => setze({ ...karte, nicht: x ? true : undefined }),
  });

/** Bedingung an einem Feld: Feld wählen, dann Vergleich und Wert wie in den Ansichten. */
function feldSatz(karte: Extract<UndKarte, { art: 'bedingung' }>, b: Extract<Bedingung, { art: 'feld' }>, u: Umfeld, setze: Setze): Teil[] {
  const felder = bedingungsfelder(u.typ ? [u.typ] : []);
  const feld = felder.find((f) => f.key === b.feld);
  const name = feld?.label ?? b.feld;
  const ganz = beschreibeBedingung(b, u.typ ? [u.typ] : [], u.titelVon);
  return satz('und.feld', {
    nicht: nichtWert(karte, setze),
    feld: wahlWert({
      id: 'feld',
      label: t('automatisierung.ui.und.feld'),
      leer: t('automatisierung.satz.leer.feld'),
      wert: b.feld,
      text: b.feld,
      optionen: felder.map((f) => ({ id: f.key, label: f.label })),
      setze: (key) => {
        const f = felder.find((x) => x.key === key);
        if (f) setze({ ...karte, bedingung: { art: 'feld', feld: f.key, op: OPERATOREN_JE_ART[f.art][0] } });
      },
    }),
    bedingung: eingabeWert({
      id: 'bedingung',
      label: t('automatisierung.satz.frage.bedingung', { feld: name }),
      text: ganz.startsWith(`${name} `) ? ganz.slice(name.length + 1) : ganz,
      eingabe: () =>
        feld ? (
          <FeldBedingung b={b} feld={feld} setze={(n) => setze({ ...karte, bedingung: n })} titel={u.titel} merke={u.merke} />
        ) : (
          <p className="fehlertext klein">{t('automatisierung.satz.feld-fehlt')}</p>
        ),
    }),
  });
}

function undSatz(karte: UndKarte, u: Umfeld, setze: Setze): Teil[] {
  const nicht = nichtWert(karte, setze);
  if (karte.art === 'ansicht')
    return satz('und.ansicht', {
      nicht,
      ansicht: wahlWert({
        id: 'ansicht',
        label: t('automatisierung.satz.frage.ansicht'),
        leer: t('automatisierung.satz.leer.ansicht'),
        wert: karte.sicht,
        text: karte.sicht,
        optionen: sichtenFuer(u.k, u.typ).map((s) => ({ id: s.id, label: s.name })),
        setze: (sicht) => setze({ ...karte, sicht }),
      }),
    });
  if (karte.art === 'favorit') return satz('und.favorit', { nicht, von: einEmpfaenger(karte.von, u, (von) => setze({ ...karte, von })) });
  if (karte.art === 'gruppe')
    return satz('und.gruppe', {
      nicht,
      modus: wahlWert({
        id: 'modus',
        label: t('automatisierung.ui.und.modus'),
        wert: karte.modus,
        optionen: (['alle', 'eine'] as const).map((id) => ({ id, label: t.frei(`automatisierung.satz.gruppe.${id}`) })),
        setze: (x) => setze({ ...karte, modus: x === 'alle' ? 'alle' : 'eine' }),
      }),
    });
  if (karte.bedingung.art === 'feld') return feldSatz(karte, karte.bedingung, u, setze);
  return satz('und.merkmal', { nicht, merkmal: beschreibeBedingung(karte.bedingung, [], u.titelVon) });
}

const UND_ART = (karte: UndKarte) => (karte.art === 'bedingung' && karte.bedingung.art === 'merkmal' ? 'merkmal' : karte.art);

/** Name und Satz einer Und-Karte; die Karten einer Gruppe legt der Ablauf in ihren eigenen Bereich. */
export const undKarte = (karte: UndKarte, u: Umfeld, setze: Setze): Pick<FlowCard, 'name' | 'sentence'> & { art: string } => ({
  art: UND_ART(karte),
  name: t.frei(`automatisierung.ui.karte.und.${UND_ART(karte)}`),
  sentence: undSatz(karte, u, setze),
});
