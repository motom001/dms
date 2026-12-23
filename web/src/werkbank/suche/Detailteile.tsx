import type { MouseEvent } from 'react';
import { markiere } from '../../../../shared/src/listensuche';
import { bereichVon, type Suchabsicht } from '../../../../shared/src/werkbank-detailsuche';
import { Etikett, Hervorgehoben, Knopf } from '../../bausteine';
import { useHandbuch } from '../../Hilfe';
import { t } from '../../sprache';
import { AnsichtSymbol } from '../../Symbol';
import { WERKBANK_SYMBOLE } from '../bereichsymbole';
import s from './Detailsuche.module.css';
import { GRUPPEN, ZEILEN_MAX, type Detailtreffer, type Filter, type Gruppenliste, type Treffer, type Zeile } from './detailtreffer';

/* Teile der ausführlichen Suche der Werkbank (#2409): Filter, Trefferliste, „Nichts gefunden“ und Fußleiste. */

/** Alles · Einstellungen · Einträge · Handbuch, je mit Anzahl. */
export function Filterleiste({ ergebnis, filter, setze }: { ergebnis: Detailtreffer; filter: Filter; setze(f: Filter): void }) {
  const wahlen: Array<[Filter, string, number]> = [
    ['alles', t('werkbank.detailsuche.filter.alles'), ergebnis.anzahl],
    ...GRUPPEN.map((g): [Filter, string, number] => [g, t(`werkbank.detailsuche.gruppe.${g}`), ergebnis.gruppen[g].length]),
  ];
  return (
    <div className={s.kopf}>
      <div className={s.filter} role="group" aria-label={t('werkbank.detailsuche.filter')}>
        {wahlen
          .filter(([, , n]) => n > 0)
          .map(([f, name, n]) => (
            <Knopf key={f} art="eigen" className={s.filterwahl} aria-pressed={filter === f} onClick={() => setze(f)}>
              {name} {n}
            </Knopf>
          ))}
      </div>
      <span className={`leise klein ${s.suchtin}`}>{t('werkbank.detailsuche.sucht-in')}</span>
    </div>
  );
}

/** Der aktuelle Wert als Etikett: „aus“ in Gelb, alles andere leise. */
export function Wert({ x }: { x: Treffer }) {
  if (x.wert === undefined) return null;
  return (
    <Etikett art={x.aus ? 'warn' : 'leise'} className={s.wert} title={x.wert}>
      {x.wert}
    </Etikett>
  );
}

function Trefferzeile({ x, marken }: { x: Treffer; marken: readonly string[] }) {
  const unter = x.geheim ? t('werkbank.detailsuche.geheim') : undefined;
  return (
    <>
      <AnsichtSymbol name={x.ziel ? WERKBANK_SYMBOLE[bereichVon(x.ziel)] : 'book-open'} className={s.symbol} />
      <span className={s.text}>
        <span className={s.pfad}>
          {x.weg.map((w, i) => (
            <span key={i}>
              <Hervorgehoben teile={markiere(w, marken)} text={w} />
              {' › '}
            </span>
          ))}
          <strong>
            <Hervorgehoben teile={markiere(x.name, marken)} text={x.name} />
          </strong>
        </span>
        <span className={`leise klein ${s.unter}`}>
          {x.art}
          {x.art && (unter ?? x.ausschnitt) && ' · '}
          {unter ?? (x.ausschnitt && <Hervorgehoben teile={x.ausschnitt} text="" />)}
        </span>
      </span>
      <Wert x={x} />
    </>
  );
}

interface ListeProps {
  id: string;
  gruppen: readonly Gruppenliste[];
  marken: readonly string[];
  gewaehlt: Zeile | undefined;
  zeilenId(i: number): string;
  waehle(i: number): void;
  klick(z: Zeile, i: number): void;
}

/** Die Treffer je Gruppe. Der Fokus bleibt im Suchfeld (`aria-activedescendant`); Zeigen und Pfeiltasten wählen. */
export function Trefferliste({ id, gruppen, marken, gewaehlt, zeilenId, waehle, klick }: ListeProps) {
  const handbuch = useHandbuch();
  if (!gruppen.length) return null;
  let nr = 0;
  const zeile = (z: Zeile) => {
    const i = nr++;
    const gemeinsam = {
      id: zeilenId(i),
      role: 'option',
      tabIndex: -1,
      'aria-selected': z === gewaehlt,
      onPointerMove: () => z !== gewaehlt && waehle(i),
    };
    if (z.art === 'mehr')
      return (
        <div key="mehr" {...gemeinsam} className={s.mehr} onClick={() => klick(z, i)}>
          {t('werkbank.detailsuche.alle-zeigen', { anzahl: z.anzahl })}
        </div>
      );
    const x = z.treffer;
    // Ein echter Link: Mittelklick und „in neuem Tab öffnen“ gehen wie überall.
    const los = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      klick(z, i);
    };
    return (
      <a
        key={x.schluessel}
        {...gemeinsam}
        className={s.treffer}
        href={x.handbuch ? handbuch(x.handbuch.welches, x.handbuch.adresse) : x.ziel}
        onClick={los}>
        <Trefferzeile x={x} marken={marken} />
      </a>
    );
  };
  return (
    <div id={id} role="listbox" aria-label={t('werkbank.detailsuche.treffer')}>
      {gruppen.map((g) => (
        <div key={g.gruppe} role="group" aria-label={t(`werkbank.detailsuche.gruppe.${g.gruppe}`)} className={s.gruppe}>
          <div className={s.gruppentitel} aria-hidden="true">
            {t(`werkbank.detailsuche.gruppe.${g.gruppe}`)} <span>{g.anzahl}</span>
          </div>
          {g.zeilen.map(zeile)}
          {g.anzahl > ZEILEN_MAX && g.zeilen.length === ZEILEN_MAX && (
            <p className={`leise klein ${s.zeile}`}>{t('werkbank.detailsuche.gekuerzt', { anzahl: ZEILEN_MAX })}</p>
          )}
        </div>
      ))}
    </div>
  );
}

/** Kein Treffer: im Bereich oder überall, mit „Meintest du …“. */
export function Nichts({ name, meintest, setze }: { name: string; meintest: string | null; setze(x: string): void }) {
  return (
    <div className={s.nichts}>
      <p>{name ? t('werkbank.detailsuche.nichts-bereich', { name }) : t('werkbank.detailsuche.nichts')}</p>
      {meintest && (
        <Knopf groesse="klein" onClick={() => setze(meintest)}>
          {t('werkbank.suche.meintest', { vorschlag: meintest })}
        </Knopf>
      )}
    </div>
  );
}

/** Tasten und, wenn sie die Suche gedeutet hat, wie. */
export function Fussleiste({ absicht }: { absicht: Suchabsicht }) {
  const verstanden = [...new Set([...absicht.woerter, ...absicht.begriffe])].join(', ');
  return (
    <div className={`leise klein ${s.fuss}`}>
      <span className={s.tasten} aria-hidden="true">
        <kbd>↑</kbd>
        <kbd>↓</kbd> {t('werkbank.detailsuche.taste.waehlen')}
        <kbd>↵</kbd> {t('werkbank.detailsuche.taste.hin')}
        <kbd>Esc</kbd> {t('werkbank.detailsuche.taste.zu')}
      </span>
      {absicht.gedeutet && <span className={s.verstanden}>{t('werkbank.detailsuche.verstanden', { woerter: verstanden })}</span>}
    </div>
  );
}
