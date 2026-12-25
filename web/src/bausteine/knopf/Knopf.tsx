import { useMemo, type ButtonHTMLAttributes, type MouseEvent, type ReactNode, type Ref } from 'react';
import {
  ActionButton,
  ResultBlock,
  buttonLook,
  type ActionButtonTexts,
  type ActionKind,
  type ActionOutcome,
  type ButtonLock,
  type LookKind,
} from '@basis-app/ui';
import { geheZu } from '../../ort';
import { Symbol, type SymbolName } from '../../Symbol';
import { t } from '../../sprache';
import { hinweis, rueckfrage as stelleRueckfrage, type Rueckfrage } from '../../rueckfrage';
import { mitGrund } from '../rueckfrage/Loeschgrund';
import type { LoeschAnlass, Loeschgrund } from '../../../../shared/src/loeschprotokoll';

/**
 * Gesperrt aus einem Grund (#1210, Leitsatz 6): die Erklärung am Knopf. Vorbild ist die Lösch-Erklärung der Mappe
 * (#423, #424): Grund, Liste der betroffenen Einträge, „Stattdessen“ mit Knöpfen.
 */
export interface KnopfSperre {
  /** Der Grund in einem Satz: „Drei Verträge verweisen auf diese Mappe.“ */
  grund: string;
  /** Fett vor dem Grund; Vorgabe „Geht gerade nicht:“. */
  titel?: string;
  /** Betroffene Einträge (z. B. Verweise als Links), als Liste unter dem Grund. */
  eintraege?: ReactNode[];
  /** Weitere Einträge, die die Liste nicht zeigt („und 4 weitere“). */
  weitere?: number;
  /** Wege, die trotzdem gehen – als Knöpfe (z. B. „Mit verknüpften Mappen löschen …“), nie als Links. */
  stattdessen?: ReactNode;
}

/**
 * Baustein Knopf (#968, nachgeschärft #1210): feste Arten, gleiche Zustände, `aria` eingebaut. Anleitung im
 * Entwicklerhandbuch, „Gestaltung und Bausteine → Knopf“; die Leitsätze dort unter „Leitsätze“.
 *
 * - Arten: `haupt` (blau – Speichern, Anlegen nach dem Ausfüllen, Weiter, Übernehmen; höchstens einer je Bereich),
 *   `anlegen` (grün, nur „etwas Neues anfangen“: die Beschriftung beginnt mit „+“), `neben` (Rand – alles Übrige, auch
 *   „Verwerfen“), `gefahr` (wie `neben` mit Pflicht-Symbol, Schrift und Rand erst bei Hover und Fokus rot; stellt
 *   seine Rückfrage selbst), `eigen` (Sonderform: Spaltenkopf, Aufklapper, Menüpunkt, Stern, Griff, Kachel … – das
 *   Aussehen kommt ganz aus `className`, nie wie ein Verweis; eigene Bausteine dafür folgen in #1270).
 * - Links sind Wege, Knöpfe sind Handlungen (#1277, Musterkatalog C8): Eine Art `link` gibt es nur an `KnopfLink`.
 * - Gesperrt in zwei Formen (Leitsatz 6): `gesperrt` (true) = blass, nichts zu tun; `gesperrt` mit Grund (Text oder
 *   `KnopfSperre`) = gestrichelt mit Schloss und ⓘ, bleibt erreichbar, Klick öffnet die Erklärung am Knopf.
 * - „läuft“ (`aria-busy`, kein zweiter Klick, Breite bleibt), Ergebnis am Knopf.
 * - Asynchrone Handler (#1011): `onClick` darf ein Promise liefern. Solange es läuft, zeigt der Knopf „läuft“;
 *   ein Fehler wird abgefangen und direkt am Knopf angezeigt, statt in der Konsole zu verschwinden. Liefert das Promise
 *   ein `KnopfErgebnis`, steht es ebenso am Knopf (#986, Muster B2: Ergebnis an der Stelle des Knopfs, nichts springt).
 *
 * Benannte Varianten statt Schalter: `Knopf` (ein `<button>`) und `KnopfLink` (ein Weg, der wie ein Knopf oder ein
 * Verweis aussieht: innerhalb von Ablago `to`, z. B. „+ Neu“ → `/…/neu`; eine Datei zum Herunterladen oder eine Adresse
 * außerhalb `href`, #1269). Für `<summary>` und fremde Elemente gibt `knopfAussehen()` Klassen und Datenattribut. Den rot
 * gefüllten Bestätigungsknopf gibt es nur in der Rückfrage (`BestaetigenKnopf`, nicht in index.ts).
 *
 * Verhalten und Aussehen kommen aus `@basis-app/ui` (`ActionButton`, `buttonLook`); hier stehen Ablagos Arten, Texte, die
 * Rückfrage samt Löschgrund und die Pflicht dazu. Ein Bereich passt einen Knopf über `[data-knopf="…"]` an, nie über eine
 * Klasse `ba-…`.
 */

export type KnopfArt = 'anlegen' | 'haupt' | 'neben' | 'gefahr' | 'eigen';
/** Arten eines Wegs (`KnopfLink`): wie ein Knopf oder wie ein Verweis (`link`) – nie Gefahr, nie Sonderform. */
type KnopfLinkArt = 'anlegen' | 'haupt' | 'neben' | 'link';
export type KnopfGroesse = 'normal' | 'klein';
/** Aussehen samt Verweis (nur `KnopfLink`) und Bestätigungsknopf der Rückfrage (`entscheidung`, rot gefüllt – nur dort). */
type Aussehen = KnopfArt | 'link' | 'entscheidung';

/** Ergebnis einer Handlung, angezeigt direkt am Knopf – im Stil der Hinweise (B1/B6): ruhig, Ursache und Ausweg. */
export interface KnopfErgebnis {
  art: 'gut' | 'info' | 'warn' | 'schlecht';
  text: ReactNode;
}

/**
 * Rückfrage eines Gefahr-Knopfs (Leitsatz 5): Titel als Frage, Folgen, Verb auf dem Bestätigungsknopf.
 * `mitGrund` (#1211): Löschen mit Grund fürs Löschprotokoll (#470) – die Rückfrage fragt Grund und Anmerkung ab
 * (Vorschlag: der angegebene Grund, bei `true` „nicht mehr nötig“), `onClick` bekommt den Anlass als zweites Argument.
 */
export type GefahrRueckfrage = Omit<Rueckfrage, 'gefahr'> & { mitGrund?: Loeschgrund | true };

/**
 * Gesperrt: `true` = nichts zu tun (blass, ohne Erklärung); ein Grund (Text oder `KnopfSperre`) = gesperrt aus einem
 * Grund (gestrichelt, Schloss, ⓘ, Erklärung am Knopf). `false`, `''`, `null` = nicht gesperrt.
 */
type KnopfGesperrt = boolean | string | KnopfSperre | null | undefined;

// Gefahr sieht auf der Seite aus wie Neben (Leitsatz 4); rot gefüllt nur die Entscheidung in der Rückfrage.
const ART: Record<Aussehen, LookKind> = {
  anlegen: 'create',
  haupt: 'primary',
  neben: 'secondary',
  gefahr: 'danger',
  entscheidung: 'decision',
  link: 'link',
  // Sonderform: ohne Fläche und Rand; Form und Farbe legt die Klasse ihres Besitzers fest (`[data-knopf="eigen"].x`).
  eigen: 'own',
};
const TON = { gut: 'good', info: 'info', warn: 'warn', schlecht: 'bad' } as const;

const klassen = (...k: Array<string | false | undefined | null>) => k.filter(Boolean).join(' ');

/**
 * Aussehen eines Knopfs für Elemente, die kein `<button>` sind (z. B. `<summary>` einer Aufklappform): Klassen und
 * `data-knopf`. Die Rauchtests erkennen Anlege-Knöpfe an `data-knopf="anlegen"`.
 */
export function knopfAussehen({
  art = 'neben',
  groesse = 'normal',
  className,
}: { art?: Exclude<KnopfArt, 'gefahr' | 'eigen'>; groesse?: KnopfGroesse; className?: string } = {}) {
  return aussehen(art, groesse, className);
}

/** Klassen und `data-knopf` für jedes Aussehen (auch Gefahr und Entscheidung, die nur der Baustein selbst setzt). */
function aussehen(art: Aussehen, groesse: KnopfGroesse = 'normal', className?: string) {
  const klein = groesse === 'klein';
  return {
    className: buttonLook({ kind: ART[art], small: klein, className: klassen(klein && 'klein', className) }).className,
    'data-knopf': art,
  };
}

/** Grund einer Sperre, sonst null (`true` ist „nichts zu tun“ und hat keinen Grund). */
export function sperreAus(g: KnopfGesperrt): KnopfSperre | null {
  if (typeof g === 'string') return g ? { grund: g } : null;
  return g && typeof g === 'object' ? g : null;
}

/** Ist das ein KnopfErgebnis? (Ein Handler darf auch anderes liefern, etwa `true` – das zeigt der Knopf nicht an.) */
export function istKnopfErgebnis(x: unknown): x is KnopfErgebnis {
  return (
    !!x &&
    typeof x === 'object' &&
    'art' in x &&
    'text' in x &&
    ['gut', 'info', 'warn', 'schlecht'].includes(String((x as KnopfErgebnis).art))
  );
}

/** Text eines abgefangenen Fehlers – wie die übrigen Meldungen der Oberfläche (die API liefert lesbare Texte). */
export function fehlerText(x: unknown): string {
  if (x instanceof Error && x.message) return x.message;
  if (typeof x === 'string' && x) return x;
  return t('oberflaeche.knopf.fehler');
}

/**
 * Asynchroner Ereignis-Handler ohne Knopf (#1011) – für `onSubmit`, `onChange`, Ereignisse am Fenster und Ähnliches:
 * React bekommt kein Promise zurück, und ein Fehler geht an `zeige` (die Meldung, die die Seite ohnehin hat, z. B.
 * `setFehler` oder `text => setMeldung({ art: 'schlecht', text })`), statt still in der Konsole zu landen. Hat die
 * Stelle keine eigene Meldung, kommt der Fehler als Hinweisfenster (`hinweis`). Der Handler läuft sofort an –
 * `e.preventDefault()` am Anfang wirkt also wie gewohnt. Für Knöpfe den Baustein `Knopf` nehmen: Der zeigt „läuft“ und
 * den Fehler selbst am Knopf.
 */
export function abfangen<A extends unknown[]>(
  fn: (...a: A) => Promise<unknown> | void,
  zeige: (text: string) => void = alsHinweis,
): (...a: A) => void {
  return (...a: A) => {
    try {
      const r = fn(...a);
      if (r) r.then(undefined, (x: unknown) => zeige(fehlerText(x)));
    } catch (x) {
      zeige(fehlerText(x));
    }
  };
}

/** Fehler ohne eigene Meldung an der Stelle: als Hinweisfenster, wie andere Rückmeldungen ohne festen Platz. */
function alsHinweis(text: string) {
  void hinweis({ titel: t('oberflaeche.knopf.fehler'), text });
}

/** Texte des Knopfs in der Sprache der Person. */
const texte = (): ActionButtonTexts => ({
  busy: t('oberflaeche.knopf.laeuft'),
  why: t('oberflaeche.knopf.warum'),
  notNow: t('oberflaeche.knopf.geht-nicht'),
  more: t('oberflaeche.knopf.und-weitere', { wert: '{count}' }),
  instead: t('oberflaeche.knopf.stattdessen'),
  error: t('oberflaeche.knopf.fehler'),
});

const alsOutcome = (e: KnopfErgebnis): ActionOutcome => ({ tone: TON[e.art], text: e.text });

const alsLock = (g: KnopfGesperrt): boolean | ButtonLock => {
  const x = sperreAus(g);
  return x ? { reason: x.grund, title: x.titel, entries: x.eintraege, more: x.weitere, instead: x.stattdessen } : g === true;
};

/**
 * Ausführliches Ergebnis unter einem Knopf, das kein einzelner Satz ist (z. B. eine Prüfliste oder Text mit
 * Einzelheiten): steht immer im Dokument (`aria-live`), rollt sanft ins Bild, wenn sich `anlass` ändert und es nicht
 * ganz zu sehen ist (nicht schon beim ersten Zeichnen). Für einfache Ergebnisse genügt der Knopf selbst (Rückgabe `KnopfErgebnis`).
 */
export function ErgebnisBlock({ anlass, className, children }: { anlass: unknown; className?: string; children?: ReactNode }) {
  return (
    <ResultBlock cause={anlass} className={className}>
      {children}
    </ResultBlock>
  );
}

type Grundlage = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'disabled' | 'children' | 'aria-label'>;

interface KnopfBasis extends Grundlage {
  groesse?: KnopfGroesse;
  /** Beschriftung. Bei `nurSymbol` das Symbol. */
  children: ReactNode;
  /** Gesperrt in zwei Formen (Leitsatz 6), siehe `KnopfGesperrt`. */
  gesperrt?: KnopfGesperrt;
  /** „läuft“ von außen (z. B. ein Auftrag im Hintergrund oder ein Formular, das gerade sendet). */
  laeuft?: boolean;
  /** Text während „läuft“; Vorgabe „Läuft …“. */
  laeuftText?: string;
  /** Ergebnis von außen (z. B. wenn ein Auftrag im Hintergrund fertig ist). Ein Klick blendet es aus. */
  ergebnis?: KnopfErgebnis | null;
  /** Knopf nur mit Symbol: Pflicht ist dann eine Beschriftung für Screenreader (und als Tooltip). */
  nurSymbol?: string;
  /** Symbol vor der Beschriftung (Lucide über `<Symbol>`); bei Gefahr Pflicht. */
  symbol?: SymbolName;
  /** Erklärung einer Sperre schon offen (nur für Musterseite und Bilder). */
  erklaerungOffen?: boolean;
  ref?: Ref<HTMLButtonElement>;
  /**
   * Darf ein Promise liefern: „läuft“, Fehler und Ergebnis zeigt der Knopf (siehe oben). Bei Gefahr erst nach „Ja“;
   * mit `rueckfrage.mitGrund` kommt der Anlass fürs Löschprotokoll als zweites Argument.
   */
  onClick?: (e: MouseEvent<HTMLButtonElement>, anlass?: LoeschAnlass) => void | Promise<unknown>;
}

/**
 * Art `gefahr` (Leitsatz 4 und 5) nur mit Symbol und Rückfrage – ohne beides lässt die Typprüfung sie nicht zu. Der
 * Baustein stellt die Rückfrage selbst (Fokus startet auf „Abbrechen“) und ruft `onClick` erst nach „Ja“ auf.
 */
export type KnopfProps = KnopfBasis &
  ({ art?: Exclude<KnopfArt, 'gefahr'>; rueckfrage?: undefined } | { art: 'gefahr'; symbol: SymbolName; rueckfrage: GefahrRueckfrage });

/** Die Rückfrage eines Gefahr-Knopfs: `null` = abgebrochen, sonst der Anlass fürs Löschprotokoll oder `true`. */
async function frage({ mitGrund: grund, ...r }: GefahrRueckfrage): Promise<LoeschAnlass | true | null> {
  if (grund) return (await mitGrund({ ...r, gefahr: true }, grund === true ? undefined : grund)) ?? null;
  return (await stelleRueckfrage({ ...r, gefahr: true })) ? true : null;
}

export function Knopf({
  art = 'neben',
  groesse,
  children,
  gesperrt,
  laeuft,
  laeuftText,
  ergebnis,
  nurSymbol,
  symbol,
  rueckfrage,
  erklaerungOffen,
  onClick,
  className,
  ...rest
}: KnopfProps) {
  const klein = groesse === 'klein';
  const outcome = useMemo(() => ergebnis && alsOutcome(ergebnis), [ergebnis]);
  return (
    <ActionButton<LoeschAnlass | true>
      {...rest}
      data-knopf={art}
      kind={ART[art] as ActionKind}
      small={klein}
      className={klassen(klein && 'klein', className)}
      icon={symbol && <Symbol name={symbol} />}
      iconOnly={nurSymbol}
      locked={alsLock(gesperrt)}
      lockOpen={erklaerungOffen}
      busy={laeuft}
      busyText={laeuftText}
      outcome={outcome}
      confirm={rueckfrage && (() => frage(rueckfrage))}
      texts={texte()}
      onClick={
        onClick &&
        ((e, antwort) => {
          const r = onClick(e, antwort === true ? undefined : antwort);
          return r instanceof Promise ? r.then((x) => (istKnopfErgebnis(x) ? alsOutcome(x) : undefined)) : undefined;
        })
      }>
      {children}
    </ActionButton>
  );
}

/**
 * Bestätigungsknopf der Rückfrage (#1210, Leitsatz 5): rot gefüllt bei Gefahr, sonst blau. Nur für den Baustein
 * `Rueckfragen` – nicht in index.ts, damit es auf der Seite nichts Rotes gibt.
 */
export function BestaetigenKnopf({
  gefahr,
  children,
  gesperrt,
  ref,
}: {
  gefahr?: boolean;
  children: ReactNode;
  gesperrt?: boolean;
  ref?: Ref<HTMLButtonElement>;
}) {
  return (
    <button ref={ref} type="submit" disabled={gesperrt} {...aussehen(gefahr ? 'entscheidung' : 'haupt')}>
      {children}
    </button>
  );
}

interface KnopfLinkBasis {
  /** `link` sieht aus wie ein Verweis (z. B. „Zur Liste“, „Herunterladen“ in einer Zeile), sonst wie ein Knopf. */
  art?: KnopfLinkArt;
  groesse?: KnopfGroesse;
  className?: string;
  title?: string;
  id?: string;
  'aria-label'?: string;
  /** Sprungziel für Rundgänge und Tests (`data-anker`), wie bei `Link`. */
  anker?: string;
  children: ReactNode;
}

/**
 * Ziel eines Wegs: innerhalb von Ablago `to` (ohne Neuladen der Seite); eine Datei zum Herunterladen oder eine Adresse
 * außerhalb `href` (#1269) – mit `download` als Datei, mit `neuesFenster` in einem neuen Fenster. `onClick` nur bei
 * `href` und nur als Nachsorge (z. B. die Liste nach dem Herunterladen neu laden); der Weg selbst bleibt der Link.
 */
type KnopfLinkZiel =
  | { to: string; href?: undefined; download?: undefined; neuesFenster?: undefined; onClick?: undefined }
  | {
      href: string;
      to?: undefined;
      download?: boolean | string;
      neuesFenster?: boolean;
      onClick?: (e: MouseEvent<HTMLAnchorElement>) => void;
    };

export type KnopfLinkProps = KnopfLinkBasis & KnopfLinkZiel;

/**
 * Ein Weg, der wie ein Knopf (oder mit `art="link"` wie ein Verweis) aussieht – z. B. „+ Neu“, das die Seite zum
 * Anlegen öffnet, „Als PDF herunterladen“ oder die Anmeldung beim Anbieter.
 */
export function KnopfLink(props: KnopfLinkProps) {
  const { art = 'neben', groesse = 'normal', className, title, id, anker, children } = props;
  const gemeinsam = { id, title, 'aria-label': props['aria-label'], 'data-anker': anker, ...aussehen(art, groesse, className) };
  if (props.href !== undefined) {
    const { href, download, neuesFenster, onClick } = props;
    const fenster = neuesFenster ? { target: '_blank', rel: 'noreferrer' } : {};
    return (
      <a href={href} download={download === true ? '' : download || undefined} onClick={onClick} {...fenster} {...gemeinsam}>
        {children}
      </a>
    );
  }
  const to = props.to;
  const klick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    geheZu(to);
  };
  return (
    <a href={to} onClick={klick} {...gemeinsam}>
      {children}
    </a>
  );
}
