import { useEffect, useSyncExternalStore } from 'react';
import { HANDBUCH_VERWEIS, type EntdeckenStand, type Rundgang, type TippAnzeige, type TippWenn } from '../../../shared/src/entdecken';
import { handbuchUrl, type Handbuch } from '../../../shared/src/hilfe';
import { kontoApi } from '../api/konto';
import { geheZu } from '../ort';
import { t } from '../sprache';
import { ankerSelektor } from './ankerziel';

/**
 * Ablago entdecken (#831, #832) in der Oberfläche: ein gemeinsamer Stand für Startseite, Seite „Ablago entdecken“ und
 * den Rundgang. Der Server filtert nach der Person; hier wird nur angezeigt und gemerkt, was sie tut.
 */
let stand: EntdeckenStand | null = null;
let laden: Promise<void> | null = null;
let fehler = false;
const hoerer = new Set<() => void>();
const melde = () => {
  for (const h of hoerer) h();
};

export function ladeEntdecken(): Promise<void> {
  laden ??= kontoApi
    .entdecken()
    .then(
      (s) => {
        stand = s;
        fehler = false;
      },
      () => {
        fehler = true;
      },
    )
    .finally(() => {
      laden = null;
      melde();
    });
  return laden;
}

/**
 * Stand für Komponenten; lädt beim ersten Mal. `null`, solange nichts da ist. `frisch`: beim Erscheinen neu holen
 * (Startseite, „Ablago entdecken“) – z. B. nach dem Ein- oder Ausschalten der Tipps in Mein Konto.
 */
export function useEntdecken(frisch = false): { stand: EntdeckenStand | null; fehler: boolean } {
  const s = useSyncExternalStore(
    (h) => {
      hoerer.add(h);
      return () => {
        hoerer.delete(h);
      };
    },
    () => stand,
  );
  useEffect(() => {
    if ((frisch || !stand) && !laden) void ladeEntdecken();
  }, [frisch]);
  return { stand: s, fehler };
}

/**
 * Handlung an einem Tipp; danach den Stand neu holen. Gesehen ist er sofort in der offenen Seite (#2399): Er stellt
 * sich nicht noch einmal vor, während der Server antwortet.
 */
export async function tippHandlung(schluessel: string, aktion: 'gezeigt' | 'erledigt' | 'ausblenden' | 'einblenden') {
  if (aktion !== 'einblenden' && stand?.tipp?.schluessel === schluessel && !stand.tipp.gesehen) {
    stand = { ...stand, tipp: { ...stand.tipp, gesehen: true } };
    melde();
  }
  try {
    await kontoApi.tippHandlung(schluessel, aktion);
  } catch {
    /* nur ein Merker – die Seite geht weiter */
  }
  if (aktion !== 'gezeigt') await ladeEntdecken();
}

/** Ist dieser Tipp des Tages in der offenen Seite schon gesehen? Auch, wenn er keiner (mehr) ist. */
export const tippGesehen = (schluessel: string) => stand?.tipp?.schluessel !== schluessel || stand.tipp.gesehen;

/** Eine Funktion hat jetzt etwas zu zeigen (#2398): Wartet ein Tipp darauf, den Stand neu holen – er stellt sie dann vor. */
export function funktionZeigtEtwas(wenn: TippWenn) {
  if (stand?.tipps.some((x) => x.wartet === wenn)) void ladeEntdecken();
}

/* ---------- Rundgang starten (von selbst, aus einem Tipp, von „Ablago entdecken“) ---------- */

/** Laufender Rundgang; `probe`: „Ausprobieren“ in der Werkbank (#941) – ungespeichert, nichts wird gemerkt. */
let aktiv: { rundgang: Rundgang; vonSelbst: boolean; probe?: { pfad: string | null } } | null = null;
const rundgangHoerer = new Set<() => void>();

export function starteRundgang(schluessel: string, vonSelbst = false) {
  const r = stand?.rundgaenge.find((x) => x.schluessel === schluessel);
  if (!r) {
    console.debug(`Rundgang „${schluessel}“ gibt es für diese Person nicht.`);
    return;
  }
  aktiv = { rundgang: r, vonSelbst };
  for (const h of rundgangHoerer) h();
}

/** „Ausprobieren“ (#941): diesen Rundgang sofort zeigen, nur für mich; `pfad`: was er vorher öffnet. */
export function probiereRundgang(rundgang: Rundgang, pfad: string | null) {
  aktiv = { rundgang, vonSelbst: false, probe: { pfad } };
  for (const h of rundgangHoerer) h();
}

export function beendeRundgang(stand2: 'gesehen' | 'spaeter' | null) {
  const a = aktiv;
  aktiv = null;
  for (const h of rundgangHoerer) h();
  if (a && stand2 && !a.probe)
    void kontoApi
      .rundgangMerken(a.rundgang.schluessel, stand2)
      .catch(() => {})
      .then(() => ladeEntdecken());
}

export const useAktiverRundgang = () =>
  useSyncExternalStore(
    (h) => {
      rundgangHoerer.add(h);
      return () => {
        rundgangHoerer.delete(h);
      };
    },
    () => aktiv,
  );

/* ---------- Anker finden und hervorheben ---------- */

/** Sichtbares Element mit diesem Anker (`data-anker`), sonst null. */
export function findeAnker(anker: string): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(ankerSelektor(anker))) {
    if (el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden') return el;
  }
  return null;
}

/**
 * Ein Tipp oder Rundgang sucht diese Anker (#1002). Seiten, die eine Stelle erst zeigen, wenn man umschaltet, hören
 * darauf und schalten um – z. B. der Assistent unten rechts (#1219): `startseite.fragen` öffnet ihn bei „Fragen“. Nur für den
 * Moment; gemerkt wird nichts.
 */
const ANKER_GESUCHT = 'ablago:anker-gesucht';
export function ankerGesucht(anker: readonly string[]) {
  window.dispatchEvent(new CustomEvent<readonly string[]>(ANKER_GESUCHT, { detail: anker }));
}
/** Hört auf gesuchte Anker (siehe `ankerGesucht`); liefert die Funktion zum Abmelden (für useEffect). */
export function beiAnkerGesucht(f: (anker: readonly string[]) => void): () => void {
  const h = (e: Event) => f((e as CustomEvent<readonly string[]>).detail);
  window.addEventListener(ANKER_GESUCHT, h);
  return () => window.removeEventListener(ANKER_GESUCHT, h);
}

/** Wartet bis zu `ms`, bis einer der Anker sichtbar ist; liefert den ersten sichtbaren (in der Reihenfolge der Liste). */
export async function warteAufAnker(anker: readonly string[], ms = 2500): Promise<{ anker: string; el: HTMLElement } | null> {
  const ende = Date.now() + ms;
  for (;;) {
    for (const a of anker) {
      const el = findeAnker(a);
      if (el) return { anker: a, el };
    }
    // Noch nicht sichtbar: Bescheid sagen – vielleicht steht die Stelle hinter einem Umschalter (oder die Seite lädt noch).
    ankerGesucht(anker);
    if (Date.now() > ende) return null;
    await new Promise((r) => setTimeout(r, 100));
  }
}

export const wenigBewegung = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Handyfassung: dieselbe Grenze wie die Dreiteilung (bereiche.tsx). */
export const istSchmal = () => typeof innerWidth === 'number' && innerWidth <= 820;

/**
 * Ziel eines Tipps: Seite öffnen, Stelle in den Blick holen und kurz hervorheben (ruhig: ein Rahmen, keine Bewegung).
 * Fehlt die Stelle (z. B. am Handy ausgeblendet), bleibt es bei der Seite – ohne Fehlermeldung.
 */
/** Seite im mitgelieferten Handbuch zu einem Verweis wie benutzer/knoepfe/ (#1524), sonst null. */
export function handbuchSeite(verweis: string | undefined): string | null {
  if (!verweis || !HANDBUCH_VERWEIS.test(verweis)) return null;
  const [h, ...rest] = verweis.split('/');
  return handbuchUrl(h as Handbuch, null, rest.join('/'));
}

export async function zeigeZiel(x: TippAnzeige) {
  const handbuch = handbuchSeite(x.handbuch);
  if (handbuch) {
    // Handbuchseite (#1524): in einem neuen Fenster, wie jeder Verweis ins Handbuch.
    window.open(handbuch, '_blank', 'noopener');
    return;
  }
  if (x.rundgang) {
    starteRundgang(x.rundgang);
    return;
  }
  if (!x.ziel) return;
  // Ziel in einer Mappe (Tipp mit Mappentyp, #832): erst die erste Mappe öffnen, die die Person lesen darf.
  const seite =
    x.ziel.seite ??
    (await kontoApi.tippOeffnen(x.schluessel).then(
      (r) => r.pfad,
      () => null,
    ));
  if (!seite) {
    console.debug(`Tipp „${x.schluessel}“: keine Mappe vom Typ „${x.ziel.typ ?? ''}“ zum Zeigen.`);
    // Kein Sprung ins Leere (#1307): ein Satz im Fenster des Rundgangs, gemerkt wird nichts.
    probiereRundgang(
      {
        schluessel: x.schluessel,
        herkunft: x.herkunft,
        titel: t('entdecken.fuehrung.ohne-mappe.titel'),
        beschreibung: '',
        start: 'manuell',
        fuer: 'lesen',
        oeffne: { mappe: x.ziel.typ ?? '*' },
        ersatz: t('entdecken.fuehrung.ohne-mappe.text'),
        schritte: [],
      },
      null,
    );
    return;
  }
  if (location.pathname !== seite) geheZu(seite);
  // Eine Mappe lädt erst ihre Daten (#1307): dort länger auf die Stelle warten.
  const z = await warteAufAnker([x.ziel.anker], x.ziel.seite ? undefined : 8000);
  if (!z) {
    console.debug(`Tipp „${x.schluessel}“: Anker „${x.ziel.anker}“ ist hier nicht sichtbar.`);
    return;
  }
  z.el.scrollIntoView({ block: 'center', behavior: wenigBewegung() ? 'auto' : 'smooth' });
  z.el.classList.add('anker-hervor');
  setTimeout(() => z.el.classList.remove('anker-hervor'), 4000);
}
