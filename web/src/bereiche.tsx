import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { useKonto } from './konto';
import { t } from './sprache';
import { Symbol } from './Symbol';
import { Knopf } from './bausteine';

/**
 * Verschiebbare und einklappbare Bereiche der Dreiteilung (#23).
 *
 * Zwei Griffe sitzen auf halber Höhe rechts an den Trennlinien, neben der Bildlaufleiste (#2393); ziehen lässt sich auch die ganze Linie über die volle Höhe (#1949):
 *   links:  zwischen Ansichten und Liste – ziehen ändert die Breite der Ansichten, kurz klicken klappt sie ein
 *   rechts: zwischen Liste und Mappe     – ziehen ändert die Breite der Liste,     kurz klicken klappt die Mappe ein
 * Der Pfeil im Griff zeigt, wohin die Spalte verschwindet (#536). Eingeklappt bleibt am Rand eine schmale,
 * beschriftete Lasche („Ansichten“, „Mappe“ bzw. der Titel der geöffneten Mappe); ein Klick darauf öffnet
 * die Spalte wieder. Gemerkt wird je Benutzer und Gerät (localStorage mit der Benutzer-Id im Schlüssel);
 * eine neu geöffnete Mappe klappt die rechte Spalte aber immer auf.
 * Tastatur am Griff: Pfeile ändern die Breite (mit Umschalt in größeren Schritten), Pos1 stellt die Standardbreite her,
 * Ende die größte; Enter oder Leertaste klappen ein.
 * Auf schmalen Bildschirmen (Handy) bleibt die Einzelansicht ohne Griffe und Linien.
 */
/**
 * `uebernehmen` (#934): Seite „Dokument übernehmen“ – eigene Breiten, die Mitte (das Dokument) ist breiter.
 * `konto` (#1826): Mein Konto. `entdecken` (#2405): Ablago entdecken.
 */
export type Ort = 'ablage' | 'werkbank' | 'uebernehmen' | 'konto' | 'entdecken';
interface Stand {
  l: number;
  m: number;
  linksZu: boolean;
  rechtsZu: boolean;
}

const SCHMAL = 820;
const MIN_L = 140,
  MAX_L = 420,
  MIN_M = 240,
  MIN_RECHTS = 320;
/** Breite der Lasche einer eingeklappten Spalte (#536). */
const LASCHE = 32;
/** Längster Titel auf der Lasche; länger wird mit „…“ gekürzt. */
const TITEL_MAX = 40;
const RESET = 'dms:bereiche-zurueckgesetzt';
const schluessel = (ort: Ort, benutzer: string) => `dms:bereiche:${ort}:${benutzer}`;

/**
 * iPad hoch in der Werkbank (#1204, Entscheidung Thomas 18.11.2026 nach Vorschlag von Qualität): Von 768 px – ab dort ist
 * sie dreiteilig – bis zum früheren Umbruch bei 820 px (`SCHMAL`) beginnt die Leiste eingeklappt, damit Liste und Seite
 * Platz haben. Wer sie aufklappt, behält das wie jede gemerkte Wahl (`lies`).
 */
const WERKBANK_IPAD_HOCH = { von: 768, bis: SCHMAL };
const ipadHoch = (ort?: Ort) =>
  ort === 'werkbank' && typeof innerWidth === 'number' && innerWidth >= WERKBANK_IPAD_HOCH.von && innerWidth <= WERKBANK_IPAD_HOCH.bis;

function standard(ort?: Ort): Stand {
  const mittel = typeof innerWidth === 'number' && innerWidth <= 1100;
  const l = mittel ? 180 : 220;
  // Dokument übernehmen (#934): Dokument und Mappe teilen sich den Rest etwa zur Hälfte.
  if (ort === 'uebernehmen' && typeof innerWidth === 'number')
    return { l, m: Math.max(MIN_M, Math.round((innerWidth - l) * 0.5)), linksZu: false, rechtsZu: false };
  return { l, m: mittel ? 280 : 340, linksZu: ipadHoch(ort), rechtsZu: false };
}
function lies(k: string, ort?: Ort): Stand {
  try {
    const s = JSON.parse(localStorage.getItem(k) ?? 'null') as Partial<Stand> | null;
    if (s) return { ...standard(ort), ...s };
  } catch {
    /* Speicher nicht verfügbar */
  }
  return standard(ort);
}

/** Für das Profil: gemerkte Breiten dieses Benutzers auf diesem Gerät löschen. */
export function bereicheZuruecksetzen(benutzer: string) {
  for (const ort of ['ablage', 'werkbank', 'uebernehmen', 'konto', 'entdecken'] as Ort[]) {
    try {
      localStorage.removeItem(schluessel(ort, benutzer));
    } catch {
      /* egal */
    }
  }
  dispatchEvent(new Event(RESET));
}

export function Dreiteilung({
  ort,
  ebene,
  offen,
  mitte = true,
  rechts = true,
  schmalBis = SCHMAL,
  children,
}: {
  ort: Ort;
  ebene: string;
  /** Was rechts geöffnet ist; wechselt es, wird ein eingeklappter rechter Bereich wieder gezeigt. */
  offen?: string;
  /** Ohne Mitte (#366): links die Bereiche, rechts die ganze Seite – ohne rechten Griff. */
  mitte?: boolean;
  /**
   * Ohne rechten Bereich (#429, Startseite ohne geöffnete Mappe): die Mitte nimmt die ganze
   * restliche Breite – gleiche Regel wie #366, nur von der anderen Seite. Am Handy unverändert.
   */
  rechts?: boolean;
  /**
   * Bis zu dieser Breite (px) die Einzelansicht ohne Griffe; die Werkbank schon ab 768 px dreiteilig (#1204: iPad hoch
   * wie der Rechner), sonst bis 820 px.
   */
  schmalBis?: number;
  children: [ReactNode, ReactNode, ReactNode];
}) {
  const { ich } = useKonto();
  const k = schluessel(ort, ich.id);
  const [s, setS] = useState<Stand>(() => lies(k, ort));
  const [breit, setBreit] = useState(() => innerWidth > schmalBis);
  const rahmen = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setS(lies(k, ort));
  }, [k]); // eslint-disable-line react-hooks/exhaustive-deps -- k enthält ort schon (schluessel(ort, …))
  useEffect(() => {
    const f = () => setS(lies(k, ort));
    addEventListener(RESET, f);
    return () => removeEventListener(RESET, f);
  }, [k]);
  useEffect(() => {
    const f = () => setBreit(innerWidth > schmalBis);
    f();
    addEventListener('resize', f);
    return () => removeEventListener('resize', f);
  }, [schmalBis]);

  const merke = useCallback(
    (n: Stand) => {
      setS(n);
      try {
        localStorage.setItem(k, JSON.stringify(n));
      } catch {
        /* nur für diese Sitzung */
      }
    },
    [k],
  );

  // Eine Mappe (oder ein Eintrag) wird geöffnet, während rechts eingeklappt ist: wieder einblenden.
  const vorher = useRef(offen);
  useEffect(() => {
    if (offen && offen !== vorher.current && s.rechtsZu) merke({ ...s, rechtsZu: false });
    vorher.current = offen;
  }, [offen]); // eslint-disable-line react-hooks/exhaustive-deps -- nur beim Wechsel des offenen Eintrags, nicht bei jeder Änderung des Stands
  // Auch dieselbe Mappe noch einmal aus der Liste öffnen klappt rechts auf (#536): Die Adresse ändert sich
  // dann nicht, deshalb zählt hier jeder Klick auf einen Link in der Mitte.
  const linkInMitte = (e: MouseEvent<HTMLDivElement>) => {
    if (!s.rechtsZu || !(e.target instanceof Element)) return;
    const a = e.target.closest('a[href]');
    if (a && a.closest('.spalte.liste')) merke({ ...s, rechtsZu: false });
  };

  const rechtsZu = s.rechtsZu && mitte && rechts;
  // Titel der geöffneten Mappe für die Lasche (#536): aus der Überschrift der rechten Spalte, die eingeklappt
  // weiter da ist (nur unsichtbar) und ihre Daten selbst nachlädt.
  const [titel, setTitel] = useState('');
  useEffect(() => {
    const spalte = rahmen.current?.querySelector('.spalte.mappe');
    if (!rechtsZu || !offen || !spalte) {
      setTitel('');
      return;
    }
    const lies = () => setTitel((spalte.querySelector('h1')?.textContent ?? '').trim());
    lies();
    const beobachter = new MutationObserver(lies);
    beobachter.observe(spalte, { childList: true, subtree: true, characterData: true });
    return () => beobachter.disconnect();
  }, [rechtsZu, offen]);

  // Liste nie so breit, dass für die Mappe weniger als MIN_RECHTS bleibt.
  const gesamt = rahmen.current?.clientWidth ?? innerWidth;
  const l = s.linksZu ? LASCHE : Math.min(MAX_L, Math.max(MIN_L, s.l));
  const m = Math.max(MIN_M, Math.min(s.m, gesamt - l - MIN_RECHTS));
  const spalten =
    !mitte || !rechts
      ? t('oberflaeche.bereiche.px-minmax-0-1fr', { l })
      : rechtsZu
        ? t('oberflaeche.bereiche.px-minmax-0-1fr-2', { l, LASCHE })
        : t('oberflaeche.bereiche.px-px-minmax-0', { l, m });
  const style = breit ? ({ gridTemplateColumns: spalten } as CSSProperties) : undefined;
  const name = (seite: 'links' | 'rechts') => t.frei(`spalten.name.${ort}.${seite}`);

  return (
    <div
      ref={rahmen}
      className={`drei ${breit && s.linksZu ? 'links-zu' : ''} ${rechtsZu ? 'rechts-zu' : ''} ${mitte ? '' : 'ohne-mitte'} ${rechts ? '' : 'ohne-rechts'}`}
      data-ebene={ebene}
      style={style}
      onClickCapture={linkInMitte}>
      {children[0]}
      {mitte && children[1]}
      {(rechts || !mitte) && children[2]}
      {breit && (
        <>
          {s.linksZu ? (
            <Lasche seite="links" name={name('links')} oeffnen={() => merke({ ...s, linksZu: false })} />
          ) : (
            <Trenner
              seite="links"
              x={l}
              wert={l}
              min={MIN_L}
              max={MAX_L}
              name={name('links')}
              ziehe={(dx, start) => merke({ ...s, l: Math.min(MAX_L, Math.max(MIN_L, start + dx)) })}
              start={() => l}
              einklappen={() => merke({ ...s, linksZu: true })}
              zuruecksetzen={() => merke({ ...s, linksZu: false, l: standard(ort).l })}
            />
          )}
          {mitte &&
            rechts &&
            (rechtsZu ? (
              <Lasche seite="rechts" name={name('rechts')} titel={titel} oeffnen={() => merke({ ...s, rechtsZu: false })} />
            ) : (
              <Trenner
                seite="rechts"
                x={l + m}
                wert={m}
                min={MIN_M}
                max={Math.max(MIN_M, gesamt - l - MIN_RECHTS)}
                name={name('rechts')}
                ziehe={(dx, start) => merke({ ...s, m: Math.max(MIN_M, Math.min(start + dx, gesamt - l - MIN_RECHTS)) })}
                start={() => m}
                einklappen={() => merke({ ...s, rechtsZu: true })}
                zuruecksetzen={() => merke({ ...s, rechtsZu: false, m: standard(ort).m })}
              />
            ))}
        </>
      )}
    </div>
  );
}

/**
 * Eingeklappte Spalte (#536): schmale Leiste am Rand über die ganze Höhe, mit Pfeil in die Richtung, in die
 * die Spalte aufgeht, und senkrechter Beschriftung. Klick, Enter oder Leertaste öffnen die Spalte wieder.
 */
function Lasche({ seite, name, titel, oeffnen }: { seite: 'links' | 'rechts'; name: string; titel?: string; oeffnen(): void }) {
  const kurz = titel && titel.length > TITEL_MAX ? `${titel.slice(0, TITEL_MAX - 1).trimEnd()} …` : titel;
  const text = titel ? t('spalten.lasche.aufklappen.titel', { name, titel }) : t('spalten.lasche.aufklappen', { name });
  return (
    // Baustein Knopf (#1215) im Aussehen der Lasche (.textknopf.spl-lasche); Name für Screenreader der ganze Text.
    <Knopf art="eigen" nurSymbol={text} className={`spl-lasche spl-lasche-${seite}`} onClick={oeffnen}>
      <Symbol name={seite === 'links' ? 'pfeil-rechts' : 'pfeil-links'} />
      <span className="spl-lasche-text">{kurz || name}</span>
    </Knopf>
  );
}

/** Schrittweite der Pfeiltasten am Griff; mit Umschalt größer (#1949). */
const SCHRITT = 20,
  SCHRITT_GROSS = 80;

/**
 * Ziehen mit Zeiger, gemeinsam für Griff und Trennlinie (#1949): erst ab 4 px Bewegung zählt es als Ziehen;
 * ein kurzer Klick ruft `klick` (am Griff: einklappen, an der Linie: nichts).
 */
function useZug(p: { ziehe(dx: number, start: number): void; start(): number; klick?(): void }) {
  const zug = useRef<{ x: number; start: number; bewegt: boolean } | null>(null);
  const [aktiv, setAktiv] = useState(false);
  const ende = () => {
    const z = zug.current;
    zug.current = null;
    setAktiv(false);
    document.body.classList.remove('zieht-bereich');
    return z;
  };
  return {
    aktiv,
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      zug.current = { x: e.clientX, start: p.start(), bewegt: false };
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const z = zug.current;
      if (!z) return;
      const dx = e.clientX - z.x;
      if (!z.bewegt && Math.abs(dx) < 4) return;
      if (!z.bewegt) {
        z.bewegt = true;
        setAktiv(true);
        document.body.classList.add('zieht-bereich');
      }
      p.ziehe(dx, z.start);
    },
    onPointerUp: () => {
      const z = ende();
      if (z && !z.bewegt) p.klick?.();
    },
    onPointerCancel: () => void ende(),
  };
}

interface GriffWerte {
  seite: 'links' | 'rechts';
  x: number;
  wert: number;
  min: number;
  max: number;
  name: string;
  ziehe(dx: number, start: number): void;
  start(): number;
  einklappen(): void;
  zuruecksetzen(): void;
}

/**
 * Trennlinie über die ganze Höhe (#1949): Nicht nur der kleine Griff, sondern die ganze Linie zwischen zwei Spalten
 * lässt sich ziehen – der Zeiger wird dort zum Doppelpfeil, die Linie färbt sich beim Überfahren. Für Tastatur und
 * Screenreader zählt allein der Griff (`role="separator"`); die Linie ist nur eine größere Zielfläche für die Maus.
 */
function Trennlinie(p: GriffWerte) {
  const zug = useZug({ ziehe: p.ziehe, start: p.start });
  return (
    <div
      className={`spl-linie spl-linie-${p.seite}${zug.aktiv ? ' zieht' : ''}`}
      style={{ left: p.x }}
      aria-hidden="true"
      title={t('spalten.linie.ziehen')}
      data-griff={p.seite}
      onPointerDown={zug.onPointerDown}
      onPointerMove={zug.onPointerMove}
      onPointerUp={zug.onPointerUp}
      onPointerCancel={zug.onPointerCancel}
      onDoubleClick={p.zuruecksetzen}
    />
  );
}

/** Griff und Trennlinie gehören zusammen: die Linie über die ganze Höhe, der Griff mittig darauf. */
function Trenner(p: GriffWerte) {
  return (
    <>
      <Trennlinie {...p} />
      <Griff {...p} />
    </>
  );
}

function Griff(p: GriffWerte) {
  const zug = useZug({ ziehe: p.ziehe, start: p.start, klick: p.einklappen });
  const taste = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const schritt = e.shiftKey ? SCHRITT_GROSS : SCHRITT;
      p.ziehe(e.key === 'ArrowLeft' ? -schritt : schritt, p.start());
    }
    if (e.key === 'Home') {
      e.preventDefault();
      p.zuruecksetzen();
    }
    if (e.key === 'End') {
      e.preventDefault();
      p.ziehe(p.max - p.wert, p.start());
    }
  };
  // Der Pfeil zeigt, wohin die Spalte beim Einklappen verschwindet (#536): links nach links, rechts nach rechts.
  return (
    // Baustein Knopf (#1215) im Aussehen des Griffs (.textknopf.griff).
    <Knopf
      art="eigen"
      className={`griff griff-${p.seite}${zug.aktiv ? ' zieht' : ''}`}
      style={{ left: p.x }}
      role="separator"
      aria-orientation="vertical"
      aria-valuenow={Math.round(p.wert)}
      aria-valuemin={Math.round(p.min)}
      aria-valuemax={Math.round(p.max)}
      aria-valuetext={t('spalten.griff.wert', { px: Math.round(p.wert) })}
      nurSymbol={t('spalten.griff.einklappen', { name: p.name })}
      title={t('spalten.griff.ziehen', { name: p.name })}
      onPointerDown={zug.onPointerDown}
      onPointerMove={zug.onPointerMove}
      onPointerUp={zug.onPointerUp}
      onPointerCancel={zug.onPointerCancel}
      onDoubleClick={p.zuruecksetzen}
      onKeyDown={taste}
      onClick={(e) => {
        if (e.detail === 0) p.einklappen();
      }}>
      <Symbol name={p.seite === 'links' ? 'pfeil-links' : 'pfeil-rechts'} />
    </Knopf>
  );
}
