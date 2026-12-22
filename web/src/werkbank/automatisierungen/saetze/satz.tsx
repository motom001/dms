import { CardChoices, type CardValue } from '@basis-app/ui';
import { sentenceParts } from '@basis-app/rules';
import type { ReactNode } from 'react';
import type { AutomatisierungAnsicht, Kontextdaten, WennKarte } from '../../../../../shared/src/automatisierung';
import type { Mappentyp } from '../../../../../shared/src/model';
import { Auswahl, Feld, FeldGruppe, Platzhalter, usePlatzhalterEinsetzen, type PlatzhalterGruppe } from '../../../bausteine';
import { t } from '../../../sprache';

/**
 * Karten als Sätze (#2310): Ein Satz steht als Ganzes in der Sprachdatei („Gib die {als} {text} an {empfaenger}.“); die
 * Platzhalter sind Werte, die man im Satz anklickt und direkt daneben ändert (`CardValue` aus `@basis-app/ui`). Hier der
 * Zusammenbau und die üblichen Eingaben; die Sätze der Karten stehen in wenn.tsx, und.tsx und dann.tsx.
 */

export type Teil = string | CardValue;
/** Was an die Stelle eines Platzhalters kommt; `null` lässt ihn weg. */
type Einsatz = Teil | readonly Teil[] | null;

/** Was die Karten von der Automatisierung wissen müssen. */
export interface Umfeld {
  wenn: WennKarte;
  typ: Mappentyp | null;
  k: Kontextdaten;
  /** Gespeicherter Stand; fehlt bei einer neuen Automatisierung. */
  a?: AutomatisierungAnsicht;
  /** Titel gewählter Mappen in Bedingungen. */
  titel: Record<string, string>;
  titelVon(id: string): string;
  merke(id: string, text: string): void;
}

/** Der Satz `automatisierung.satz.<schluessel>` mit seinen Werten. */
export const satz = (schluessel: string, werte: Readonly<Record<string, Einsatz>> = {}): Teil[] =>
  sentenceParts(t.frei(`automatisierung.satz.${schluessel}`)).flatMap((p): readonly Teil[] => {
    if ('text' in p) return [p.text];
    const w = werte[p.value] ?? [];
    return typeof w === 'object' && !('id' in w) ? w : [w];
  });

/** Mehrere Teilsätze mit Komma dazwischen. */
export const aufzaehlung = (teile: readonly (readonly Teil[])[]): Teil[] => teile.flatMap((x, i) => (i ? [', ', ...x] : [...x]));

const LAENGE = 140;
/** Ein Text mit Platzhaltern, wie er im Satz steht: mit den verständlichen Namen, gekürzt. */
export function lesbar(text: string, gruppen: readonly PlatzhalterGruppe[] = []): string {
  const namen = new Map(gruppen.flatMap((g) => g.eintraege.map((e) => [e.key, e.text] as const)));
  const voll = text
    .replace(/\{([A-Za-z0-9_]+)\}/g, (ganz, key: string) => (namen.has(key) ? `{${namen.get(key)}}` : ganz))
    .replace(/\s+/g, ' ')
    .trim();
  return voll.length > LAENGE ? `${voll.slice(0, LAENGE).trimEnd()} …` : voll;
}

export interface Option {
  id: string;
  label: string;
  /** Wie der Wert im Satz steht, wenn anders als in der Auswahl. */
  text?: string;
  hint?: string;
}

/** Ab so vielen Einträgen mit Suche. */
const MIT_SUCHE_AB = 9;

/** Einer aus einer Liste: kurze Listen als Knöpfe, lange oder gruppierte mit Suche. */
export function wahlWert(w: {
  id: string;
  label: string;
  optionen?: readonly Option[];
  gruppen?: ReadonlyArray<{ titel: string; optionen: readonly Option[] }>;
  wert: string | null | undefined;
  setze: (id: string) => void;
  /** Aufforderung, solange nichts gewählt ist („welches Feld?“). */
  leer?: string;
  /** Text im Satz, z. B. für einen Wert, den es nicht mehr gibt. */
  text?: string;
  hinweis?: ReactNode;
  /** Unter der Liste, z. B. „Entfernen“. */
  fuss?: (zu: () => void) => ReactNode;
}): CardValue {
  const gruppen = w.gruppen ?? [{ titel: '', optionen: w.optionen ?? [] }];
  const alle = gruppen.flatMap((g) => g.optionen);
  const jetzt = alle.find((o) => o.id === (w.wert ?? ''));
  const text = jetzt?.text ?? jetzt?.label ?? w.text;
  return {
    id: w.id,
    label: w.label,
    text: text || (w.leer ?? '–'),
    empty: !text,
    edit: (zu) => {
      const waehle = (id: string) => {
        w.setze(id);
        zu();
      };
      return (
        <>
          {alle.length < MIT_SUCHE_AB && !w.gruppen ? (
            <CardChoices options={alle} value={w.wert ?? ''} onPick={waehle} />
          ) : (
            <Auswahl
              inline
              beschriftung={w.label}
              value={w.wert ?? ''}
              waehle={(e) => waehle(e.id)}
              gruppen={gruppen.map((g) => ({
                ...(g.titel ? { title: g.titel } : {}),
                items: g.optionen.map((o) => ({ id: o.id, label: o.label, ...(o.hint ? { hint: o.hint } : {}) })),
              }))}
            />
          )}
          {w.hinweis && <p className="leise klein">{w.hinweis}</p>}
          {w.fuss?.(zu)}
        </>
      );
    },
  };
}

/** Ein Wert mit eigener Eingabe. */
export const eingabeWert = (w: {
  id: string;
  label: string;
  text: string;
  /** Noch nichts eingetragen: Aufforderung statt eines leeren Werts. */
  leer?: string;
  breit?: boolean;
  eingabe: (zu: () => void) => ReactNode;
}): CardValue => ({
  id: w.id,
  label: w.label,
  text: w.text || (w.leer ?? '–'),
  empty: !w.text,
  wide: w.breit,
  edit: (zu) => <div className="satz-eingabe">{w.eingabe(zu)}</div>,
});

export const zahlWert = (w: {
  id: string;
  label: string;
  text: string;
  wert: number | null | undefined;
  min: number;
  max: number;
  setze: (n: number | null) => void;
  hinweis?: ReactNode;
  daneben?: ReactNode;
}): CardValue =>
  eingabeWert({
    ...w,
    eingabe: () => (
      <span className="zeile">
        <Feld beschriftung={w.label} beschriftungVerbergen hinweis={w.hinweis}>
          <input
            type="number"
            min={w.min}
            max={w.max}
            value={w.wert ?? ''}
            onChange={(x) => w.setze(x.target.value === '' ? null : Number(x.target.value))}
          />
        </Feld>
        {w.daneben}
      </span>
    ),
  });

export const uhrzeitWert = (uhrzeit: string, setze: (u: string) => void, schritt?: number): CardValue =>
  eingabeWert({
    id: 'uhrzeit',
    label: t('automatisierung.ui.wenn.uhrzeit'),
    text: uhrzeit,
    eingabe: () => (
      <Feld beschriftung={t('automatisierung.ui.wenn.uhrzeit')} beschriftungVerbergen>
        <input type="time" step={schritt} value={uhrzeit} onChange={(x) => setze(x.target.value || '07:00')} />
      </Feld>
    ),
  });

/** Haken untereinander: mehrere aus einer Liste. */
export function HakenListe({
  label,
  optionen,
  gewaehlt,
  setze,
  hinweis,
}: {
  label: string;
  optionen: readonly Option[];
  gewaehlt: readonly string[];
  setze: (ids: string[]) => void;
  hinweis?: ReactNode;
}) {
  return (
    <FeldGruppe beschriftung={label} beschriftungVerbergen hinweis={hinweis}>
      {optionen.map((o) => (
        <label key={o.id} className="haken klein">
          <input
            type="checkbox"
            checked={gewaehlt.includes(o.id)}
            onChange={(x) => setze(x.target.checked ? [...gewaehlt, o.id] : gewaehlt.filter((y) => y !== o.id))}
          />
          <span>{o.label}</span>
        </label>
      ))}
    </FeldGruppe>
  );
}

/** Text mit Platzhaltern zum Anklicken (#1177), an der Schreibmarke. */
export function TextEingabe({
  label,
  wert,
  setze,
  gruppen,
  max,
  zeilen = 3,
  hinweis,
  beispiel,
}: {
  label: string;
  wert: string;
  setze: (x: string) => void;
  gruppen: PlatzhalterGruppe[];
  max?: number;
  /** 1 = einzeilig. */
  zeilen?: number;
  hinweis?: ReactNode;
  beispiel?: string;
}) {
  const ein = usePlatzhalterEinsetzen();
  const gemeinsam = {
    ...ein.feld('text', wert, setze),
    value: wert,
    maxLength: max,
    placeholder: beispiel,
    onChange: (x: { target: { value: string } }) => setze(x.target.value),
  };
  return (
    <>
      <Feld beschriftung={label} beschriftungVerbergen hinweis={hinweis}>
        {zeilen === 1 ? <input {...gemeinsam} /> : <textarea rows={zeilen} {...gemeinsam} />}
      </Feld>
      <Platzhalter einsetzen={ein.einsetzen} gruppen={gruppen} />
    </>
  );
}

/** Text im Satz in Anführungszeichen; leer steht die Aufforderung da. */
export const zitat = (text: string, gruppen: readonly PlatzhalterGruppe[]) =>
  text.trim() ? t('automatisierung.satz.zitat', { text: lesbar(text, gruppen) }) : '';
