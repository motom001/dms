import { useEffect, useMemo, useRef, useState } from 'react';
import { falte } from '../../../../shared/src/suche';
import {
  SUCHE_PAUSE_MS,
  werkbankSuche,
  type SuchEintrag,
  type SuchErgebnis,
  type WerkbankSucheDaten,
} from '../../../../shared/src/werkbank-suche';
import { werkbankApi } from '../../api/werkbank';
import { Knopf } from '../../bausteine';
import { useDaten } from '../../daten';
import { Link } from '../../ort';
import { t } from '../../sprache';
import { sucheEintraege, type SucheBereich } from './eintraege';

/** So lange gelten geladene Daten; eine neue Suche danach lädt frisch (Werte können sich geändert haben). */
const FRISCH_MS = 60_000;
/** So viele Felder nennt ein Abschnitt in der Trefferliste. */
const FELDER_ZEIGEN = 6;

export interface WerkbankSucheZustand {
  /** Ergebnis zur Suche nach der Tipp-Pause; null bei leerer Suche. */
  ergebnis: SuchErgebnis | null;
  /** Die Daten (Benutzer, Pakete, Einstellungen) kommen noch. */
  laedt: boolean;
  /** Tab im Suchfeld: vervollständigt, wenn es passt (true = behandelt). */
  ergaenze(): boolean;
}

/**
 * Werkbank-Suche (#2204): sucht nach etwa einer Drittelsekunde Tipp-Pause. Die Daten mit Werten lädt sie beim ersten
 * Suchen (und wieder, wenn sie älter als eine Minute sind); Bereiche und Mappentypen gehen schon vorher.
 */
export function useWerkbankSuche(bereiche: readonly SucheBereich[], suche: string, setze: (s: string) => void): WerkbankSucheZustand {
  const d = useDaten();
  const [gesucht, setGesucht] = useState(suche);
  const [daten, setDaten] = useState<WerkbankSucheDaten | null>(null);
  const [laedt, setLaedt] = useState(false);
  const geladen = useRef(0);
  const leer = !suche.trim();

  useEffect(() => {
    if (leer) {
      setGesucht('');
      return;
    }
    const z = setTimeout(() => setGesucht(suche), SUCHE_PAUSE_MS);
    return () => clearTimeout(z);
  }, [suche, leer]);

  useEffect(() => {
    if (leer || laedt || Date.now() - geladen.current < FRISCH_MS) return;
    setLaedt(true);
    geladen.current = Date.now();
    werkbankApi
      .suche()
      .then(setDaten, (e: unknown) => {
        // Ohne Daten bleibt die Suche über Bereiche und Mappentypen – sie ist dann nur nicht vollständig.
        geladen.current = 0;
        console.warn('Werkbank-Suche: Daten nicht geladen', e);
      })
      .finally(() => setLaedt(false));
  }, [leer, laedt]);

  const eintraege = useMemo(() => sucheEintraege(bereiche, daten, d.typen), [bereiche, daten, d.typen]);
  const ergebnis = useMemo(() => (gesucht.trim() ? werkbankSuche(eintraege, gesucht) : null), [eintraege, gesucht]);
  const ergaenze = () => {
    const e = ergebnis?.ergaenzung;
    // Nur, solange das Getippte noch dazu passt (die Ergänzung gilt für die Suche nach der Pause).
    if (!e || !falte(e).startsWith(falte(suche.trim())) || falte(e) === falte(suche.trim())) return false;
    setze(`${e} `);
    return true;
  };
  return { ergebnis: leer ? null : ergebnis, laedt, ergaenze };
}

/** Pfad mit Trennern; der letzte Teil (der Name) hervorgehoben. */
function Pfad({ pfad }: { pfad: readonly string[] }) {
  return (
    <span className="wbs-pfad">
      {pfad.slice(0, -1).map((p, i) => (
        <span key={i} className="wbs-teil">
          {p}
          {' › '}
        </span>
      ))}
      <strong>{pfad.at(-1)}</strong>
    </span>
  );
}

/** Zweite Zeile: Art und Wert bei Feldern, enthaltene Felder bei Abschnitten, die Gruppe bei Bereichen. */
function Unterzeile({ e, gruppe }: { e: SuchEintrag; gruppe?: string }) {
  if (e.art === 'feld')
    return (
      <span className="wbs-unter leise klein">
        {e.artText}
        {e.wert !== undefined && (
          <>
            {e.artText && ' · '}
            <span className="wbs-wert">{e.wert}</span>
          </>
        )}
      </span>
    );
  if (e.art === 'abschnitt') {
    const f = e.felder ?? [];
    const liste = f.slice(0, FELDER_ZEIGEN).join(', ') + (f.length > FELDER_ZEIGEN ? ' …' : '');
    return (
      <span className="wbs-unter leise klein">
        {t('werkbank.suche.art.abschnitt')}
        {f.length > 0 && ` · ${t('werkbank.suche.enthaelt', { felder: liste })}`}
      </span>
    );
  }
  return <span className="wbs-unter leise klein">{[t('werkbank.suche.art.bereich'), gruppe].filter(Boolean).join(' · ')}</span>;
}

/**
 * Trefferliste der Werkbank-Suche (#2204) in der Leiste: je Treffer Pfad (Sprung dorthin) und darunter Art und Wert.
 * Ohne Treffer „Meintest du …“, wenn ein ähnliches Wort etwas findet. `gruppeVon` nennt die Gruppe eines Bereichs.
 */
export function WerkbankSucheTreffer({
  z,
  setze,
  gruppeVon,
}: {
  z: WerkbankSucheZustand;
  setze(s: string): void;
  gruppeVon(ziel: string): string | undefined;
}) {
  const r = z.ergebnis;
  if (!r) return null;
  return (
    <div className="wbgruppe wbs" aria-busy={z.laedt || undefined}>
      <p className="sr" role="status">
        {r.treffer.length ? t('werkbank.suche.treffer', { anzahl: r.treffer.length + r.mehr }) : t('werkbank.suche.nichts')}
      </p>
      {r.treffer.map((e) => (
        <Link key={`${e.ziel}|${e.pfad.join('|')}`} to={e.ziel} className={`sicht wbs-treffer wbs-${e.art}`}>
          <Pfad pfad={e.pfad} />
          <Unterzeile e={e} gruppe={e.art === 'bereich' ? gruppeVon(e.ziel) : undefined} />
        </Link>
      ))}
      {!r.treffer.length && <p className="leise klein">{t('werkbank.suche.nichts')}</p>}
      {r.meintest && (
        <p className="klein">
          <Knopf groesse="klein" onClick={() => setze(r.meintest!)}>
            {t('werkbank.suche.meintest', { vorschlag: r.meintest })}
          </Knopf>
        </p>
      )}
      {r.mehr > 0 && <p className="leise klein">{t('werkbank.suche.mehr', { anzahl: r.mehr })}</p>}
      {r.ergaenzung && r.treffer.length > 0 && (
        <p className="leise klein wbs-tab">{t('werkbank.suche.ergaenzen', { wort: r.ergaenzung })}</p>
      )}
      {z.laedt && <p className="leise klein">{t('werkbank.suche.laedt')}</p>}
    </div>
  );
}
