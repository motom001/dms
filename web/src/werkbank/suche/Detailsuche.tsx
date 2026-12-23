import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { bereichName } from '../../../../shared/src/werkbankansicht';
import { Knopf, KopfSuche } from '../../bausteine';
import { useHandbuch } from '../../Hilfe';
import { t } from '../../sprache';
import { useWerkbankSchmal } from '../rahmen/schmal';
import s from './Detailsuche.module.css';
import { Filterleiste, Fussleiste, Nichts, Trefferliste } from './Detailteile';
import { gruppenlisten, type Detailtreffer, type Filter, type Zeile } from './detailtreffer';
import type { SucheBereich } from './eintraege';
import { springeHin } from './hervorheben';
import { Vorschau } from './Vorschau';
import { useDetailtreffer } from './zustand';

/** Bereiche, in denen es etwas zu durchsuchen gibt; dort beginnt die Suche mit dem Chip „in: …“. */
const MIT_INHALT = new Set([
  'benutzer',
  'typen',
  'sichten',
  'pakete',
  'postfaecher',
  'region',
  'sicherung',
  'betrieb',
  'webdav',
  'papierkorb',
]);

/** Das Fenster reicht höchstens bis kurz über den unteren Rand – auch, wenn die Bildschirmtastatur offen ist. */
function useHoehe() {
  const fenster = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const messen = () => {
      const el = fenster.current;
      if (!el) return;
      const hoehe = visualViewport?.height ?? innerHeight;
      el.style.maxHeight = `${Math.max(240, hoehe - el.getBoundingClientRect().top - 16)}px`;
    };
    messen();
    addEventListener('resize', messen);
    visualViewport?.addEventListener('resize', messen);
    return () => {
      removeEventListener('resize', messen);
      visualViewport?.removeEventListener('resize', messen);
    };
  }, []);
  return fenster;
}

/** Nächste Zeile mit den Pfeiltasten; am Ende wieder vorn. */
function naechste(taste: string, jetzt: number, anzahl: number): number {
  if (taste === 'ArrowDown') return (jetzt + 1) % anzahl;
  if (taste === 'ArrowUp') return (jetzt - 1 + anzahl) % anzahl;
  return -1;
}

/** Was gerade gesucht, gefiltert und gewählt ist, und was Tasten und Klicks daran ändern. */
function useSteuerung(bereich: string | null, bereiche: readonly SucheBereich[]) {
  const schmal = useWerkbankSchmal();
  const handbuch = useHandbuch();
  const id = useId();
  const [text, setText] = useState('');
  const [nurHier, setNurHier] = useState(!!bereich && MIT_INHALT.has(bereich));
  const [offen, setOffen] = useState(false);
  const [filter, setFilter] = useState<Filter>('alles');
  const [wahl, setWahl] = useState(0);
  const [schritt, setSchritt] = useState(false);
  const hier = nurHier ? bereich : null;
  const { ergebnis, absicht, laedt } = useDetailtreffer(bereiche, text, hier);
  const gruppen = useMemo(() => (ergebnis ? gruppenlisten(ergebnis, filter) : []), [ergebnis, filter]);
  const zeilen = gruppen.flatMap((g) => g.zeilen);
  const jetzt = Math.min(wahl, zeilen.length - 1);
  const zeilenId = (i: number) => `${id}-z${i}`;

  const vonVorn = () => {
    setFilter('alles');
    setWahl(0);
    setSchritt(false);
  };
  const setze = (x: string) => {
    setText(x);
    setOffen(true);
    vonVorn();
  };
  const ganz = () => {
    setNurHier(false);
    vonVorn();
  };
  const filtern = (f: Filter) => {
    setFilter(f);
    setWahl(0);
  };
  const oeffne = (z: Zeile) => {
    if (z.art === 'mehr') return filtern(z.gruppe);
    const x = z.treffer;
    if (x.handbuch) {
      window.open(handbuch(x.handbuch.welches, x.handbuch.adresse), '_blank', 'noopener,noreferrer');
      return;
    }
    (document.activeElement as HTMLElement | null)?.blur();
    setText('');
    vonVorn();
    setOffen(false);
    if (x.ziel) springeHin(x.ziel, x.hervorheben);
  };
  /** Klick auf eine Zeile: am Rechner hinspringen, am Handy erst die Vorschau. */
  const klick = (z: Zeile, i: number) => {
    setWahl(i);
    if (schmal && z.art === 'treffer') setSchritt(true);
    else oeffne(z);
  };
  /** Esc: aus der Vorschau zurück zur Liste, sonst das Fenster zu. */
  const zurueck = () => {
    if (schritt) setSchritt(false);
    else setOffen(false);
  };
  const waehlen = (e: KeyboardEvent): boolean => {
    if (!zeilen.length) return false;
    if (e.key === 'Enter') {
      oeffne(zeilen[jetzt]);
      return true;
    }
    const n = naechste(e.key, jetzt, zeilen.length);
    if (n < 0) return false;
    setWahl(n);
    document.getElementById(zeilenId(n))?.scrollIntoView({ block: 'nearest' });
    return true;
  };
  const taste = (e: KeyboardEvent): boolean => {
    if (e.nativeEvent.isComposing || !offen || !ergebnis) return false;
    if (e.key !== 'Escape') return waehlen(e);
    zurueck();
    return true;
  };
  return {
    text,
    setze,
    hier,
    name: hier ? bereichName(hier) : '',
    ganz,
    filter,
    filtern,
    ergebnis: offen ? ergebnis : null,
    absicht,
    laedt,
    gruppen,
    gewaehlt: zeilen.at(jetzt),
    jetzt,
    setWahl,
    zeilenId,
    listenId: `${id}-liste`,
    schmal,
    vorschauAllein: schmal && schritt,
    zurueck,
    oeffne,
    klick,
    taste,
    setOffen,
  };
}
type Steuerung = ReturnType<typeof useSteuerung>;

/** Linke Spalte: Treffer oder „Nichts gefunden“, darunter der Weg in die ganze Werkbank. */
function Links({ z, ergebnis }: { z: Steuerung; ergebnis: Detailtreffer }) {
  return (
    <div className={s.links}>
      {ergebnis.anzahl === 0 && <Nichts name={z.name} meintest={ergebnis.meintest} setze={z.setze} />}
      <Trefferliste
        id={z.listenId}
        gruppen={z.gruppen}
        marken={z.absicht.marken}
        gewaehlt={z.gewaehlt}
        zeilenId={z.zeilenId}
        waehle={z.setWahl}
        klick={z.klick}
      />
      {z.laedt && <p className={`leise klein ${s.zeile}`}>{t('werkbank.suche.laedt')}</p>}
      {z.hier && ergebnis.ausserhalb > 0 && (
        <Knopf art="eigen" className={s.ausserhalb} onClick={z.ganz}>
          <span>{t('werkbank.detailsuche.ausserhalb', { anzahl: ergebnis.ausserhalb, name: z.name })}</span>
          <strong>{t('werkbank.detailsuche.ganz')}</strong>
        </Knopf>
      )}
    </div>
  );
}

/** Das Fenster unter dem Feld: Filter, Treffer mit Vorschau daneben, Fußleiste – am Handy Liste oder Vorschau. */
function Fensterinhalt({ z, ergebnis }: { z: Steuerung; ergebnis: Detailtreffer }) {
  const fenster = useHoehe();
  const { gewaehlt, absicht, vorschauAllein } = z;
  const vorschau = gewaehlt?.art === 'treffer' && (vorschauAllein || !z.schmal) && (
    <Vorschau
      treffer={gewaehlt.treffer}
      marken={absicht.marken}
      hin={() => z.oeffne(gewaehlt)}
      zurueck={vorschauAllein ? { anzahl: ergebnis.anzahl, los: z.zurueck } : undefined}
    />
  );
  return (
    <div ref={fenster} className={s.fenster} aria-busy={z.laedt || undefined}>
      <p className="sr" role="status">
        {ergebnis.anzahl ? t('werkbank.suche.treffer', { anzahl: ergebnis.anzahl }) : t('werkbank.suche.nichts')}
      </p>
      {vorschauAllein ? (
        vorschau
      ) : (
        <>
          {ergebnis.anzahl > 0 && <Filterleiste ergebnis={ergebnis} filter={z.filter} setze={z.filtern} />}
          <div className={s.mitte}>
            <Links z={z} ergebnis={ergebnis} />
            {vorschau}
          </div>
          <Fussleiste absicht={absicht} />
        </>
      )}
    </div>
  );
}

/**
 * Ausführliche Suche der Werkbank (#2409) in der Kopfzeile: dasselbe Feld wie in der Ablage, darunter ein breites Fenster
 * mit Treffern nach Gruppen und einer Vorschau. Sie sucht in Pfad, Erklärung und Wert und im Handbuch; in einem Bereich
 * mit Inhalt zuerst nur dort (Chip „in: Pakete“). Die Schnellsuche links in der Leiste (#2204) bleibt daneben.
 *
 * Pfeiltasten wählen, Enter springt hin, Esc schließt. Am Handy ist die Vorschau ein eigener Schritt.
 * Der Aufrufer gibt `key={bereich}`: Ein anderer Bereich beginnt leer und mit seinem Chip.
 */
export function Detailsuche({ bereich, bereiche }: { bereich: string | null; bereiche: readonly SucheBereich[] }) {
  const z = useSteuerung(bereich, bereiche);
  const { setOffen, name, ergebnis } = z;
  const schliessen = useCallback(() => setOffen(false), [setOffen]);
  return (
    <KopfSuche
      wert={z.text}
      setze={z.setze}
      beschriftung={t('werkbank.detailsuche.beschriftung')}
      platzhalter={z.hier ? t('werkbank.detailsuche.platzhalter-bereich', { name }) : t('werkbank.detailsuche.platzhalter')}
      bereich={z.hier ? { text: t('ablage.kopfsuche.chip', { name }), weg: z.ganz } : null}
      anker="werkbank.suche"
      onTaste={z.taste}
      onFokus={() => setOffen(true)}
      onDaneben={schliessen}
      kombi={{
        liste: z.listenId,
        offen: !!ergebnis && !!z.gewaehlt && !z.vorschauAllein,
        aktiv: z.zeilenId(z.jetzt),
      }}
      darunter={ergebnis ? <Fensterinhalt z={z} ergebnis={ergebnis} /> : null}
    />
  );
}
