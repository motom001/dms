import { useSyncExternalStore } from 'react';
import { t } from './sprache';

/**
 * Fertige Aufträge ruhig melden (#2181). Wer in der Werkbank einen Auftrag anstößt – Jetzt sichern, Vollexport, Nummern
 * nachträglich vergeben … – und die Seite verlässt, erfährt still, wenn er fertig ist:
 *
 * 1. eine leise Zeile oben, wo man gerade ist („Fertig: Vollexport · Ansehen“), dazu „fertig“ am Eintrag der
 *    Werkbank-Leiste, bis man den Bereich einmal geöffnet hat. Ein Fehlschlag ist gelb und bleibt stehen;
 * 2. der Punkt im Tab (#922, Stufe 1), solange die Zeile steht;
 * 3. die Benachrichtigung des Browsers (#922, Stufe 2), wenn sie auf diesem Gerät an ist – ohne Inhalt der Ablage.
 *
 * Gemeldet wird nur dem, der den Auftrag in diesem Tab angestoßen hat, und nur, wenn er länger als `MELDEN_AB_MS`
 * lief: Kürzere sieht man ohnehin auf der Seite. Der Stand liegt im `sessionStorage` des Tabs – er übersteht ein
 * Neuladen, geht aber nicht an andere Tabs oder Geräte. Kein Server-Zustand, kein Push-Dienst Dritter.
 *
 * Dieses Modul hält nur den Stand; nachgefragt wird in `AuftragFertig.tsx`.
 */

/** Ab dieser Dauer meldet Ablago das Ende eines Auftrags. */
export const MELDEN_AB_MS = 30_000;

/** Woher der Stand kommt: allgemeiner Auftrag (`GET /api/werkbank/auftrag`) oder die Sicherung (`…/sicherung/lauf`). */
type Quelle = 'auftrag' | 'sicherung';

/** Ein angestoßener Auftrag, auf dessen Ende dieser Tab wartet. `pfad`: die Seite, auf der er angestoßen wurde. */
export interface Wache {
  quelle: Quelle;
  /** Kennung des Auftrags; bei der Sicherung der Zeitpunkt des Starts. */
  id: string;
  titel: string;
  pfad: string;
}

/** Ein fertiger Auftrag, den dieser Tab meldet. */
export interface Fertig extends Wache {
  gut: boolean;
  fehler?: string;
  /** Bereich der Werkbank, an dessen Eintrag „fertig“ steht – bis er geöffnet wird. */
  bereich: string | null;
  /** Die Zeile oben steht noch (sonst nur noch die Markierung am Bereich). */
  zeile: boolean;
}

interface Stand {
  wachen: Wache[];
  fertig: Fertig[];
}

const SCHLUESSEL = 'dms:auftrag-fertig';
const LEER: Stand = { wachen: [], fertig: [] };

function lies(): Stand {
  try {
    const s = JSON.parse(sessionStorage.getItem(SCHLUESSEL) ?? 'null') as Stand | null;
    return s && Array.isArray(s.wachen) && Array.isArray(s.fertig) ? s : LEER;
  } catch {
    return LEER;
  }
}

let stand: Stand = lies();
const hoerer = new Set<() => void>();

function setze(neu: Stand) {
  stand = neu;
  try {
    if (neu.wachen.length || neu.fertig.length) sessionStorage.setItem(SCHLUESSEL, JSON.stringify(neu));
    else sessionStorage.removeItem(SCHLUESSEL);
  } catch {
    /* nur für jetzt */
  }
  for (const h of hoerer) h();
}

/** Der Stand für Tests und Nachfragen. */
export const auftragStand = (): Stand => stand;

/** Stand neu aus dem Speicher (nur Tests). */
export function auftragStandNeu() {
  stand = lies();
}

/** Stand in React. */
export function useAuftragFertig(): Stand {
  return useSyncExternalStore(
    (h) => {
      hoerer.add(h);
      return () => hoerer.delete(h);
    },
    () => stand,
  );
}

/** Bereich der Werkbank aus einer Adresse: `/werkbank/sicherung/…` → `sicherung`; außerhalb der Werkbank `null`. */
export function bereichVon(pfad: string): string | null {
  const [a, b] = (pfad.split(/[?#]/)[0] ?? '').split('/').filter(Boolean);
  return a === 'werkbank' ? (b ?? 'uebersicht') : null;
}

/** Ist man gerade auf der Seite des Auftrags? Dann zeigt sie das Ende selbst. */
export const aufSeite = (pfad: string, w: Pick<Wache, 'pfad'>) =>
  pfad === w.pfad || (bereichVon(w.pfad) !== null && bereichVon(pfad) === bereichVon(w.pfad));

/** Sieht eine Antwort des Servers aus wie ein gerade gestarteter Auftrag (`shared/src/auftrag.ts`)? */
export function istNeuerAuftrag(x: unknown): x is { id: string; titel: string } {
  if (!x || typeof x !== 'object') return false;
  const a = x as Record<string, unknown>;
  return (
    typeof a.id === 'string' && typeof a.art === 'string' && typeof a.titel === 'string' && a.status === 'laeuft' && Array.isArray(a.phasen)
  );
}

const PFADE = 'dms:auftrag-pfade';
const PFADE_MAX = 20;

/** Von welcher Seite aus dieser Tab Aufträge angestoßen hat (#2507): Kennung → Adresse, neueste zuletzt. */
export function auftragPfade(): Record<string, string> {
  try {
    return (JSON.parse(sessionStorage.getItem(PFADE) ?? 'null') as Record<string, string> | null) ?? {};
  } catch {
    return {};
  }
}
function merkePfad(id: string, pfad: string) {
  try {
    const alle = Object.entries({ ...auftragPfade(), [id]: pfad }).slice(-PFADE_MAX);
    sessionStorage.setItem(PFADE, JSON.stringify(Object.fromEntries(alle)));
  } catch {
    /* dann führt der Auftrag zur Seite seiner Art */
  }
}

/** Auf das Ende warten. Es läuft immer nur ein Auftrag je Quelle – ein neuer ersetzt die vorige Wache. */
export function beobachte(w: Wache) {
  if (stand.wachen.some((x) => x.quelle === w.quelle && x.id === w.id)) return;
  merkePfad(w.id, w.pfad);
  setze({ ...stand, wachen: [...stand.wachen.filter((x) => x.quelle !== w.quelle), w] });
}

/** Nicht mehr warten, ohne Meldung (Auftrag verschwunden, abgebrochen, kein Zugriff mehr). */
export function verwerfe(w: Pick<Wache, 'quelle' | 'id'>) {
  setze({ ...stand, wachen: stand.wachen.filter((x) => !(x.quelle === w.quelle && x.id === w.id)) });
}

/**
 * Der Auftrag ist zu Ende. Gemeldet wird nur, wenn er lange genug lief und man nicht gerade auf seiner Seite ist –
 * dann kommt der Eintrag zurück (für die Benachrichtigung), sonst `null`.
 */
export function beende(w: Wache, e: { gut: boolean; fehler?: string; dauerMs: number }, hier: boolean): Fertig | null {
  const wachen = stand.wachen.filter((x) => !(x.quelle === w.quelle && x.id === w.id));
  if (wachen.length === stand.wachen.length) return null;
  if (e.dauerMs < MELDEN_AB_MS || hier) {
    setze({ ...stand, wachen });
    return null;
  }
  const f: Fertig = { ...w, gut: e.gut, ...(e.fehler ? { fehler: e.fehler } : {}), bereich: bereichVon(w.pfad), zeile: true };
  setze({ wachen, fertig: [...stand.fertig.filter((x) => !(x.quelle === w.quelle && x.id === w.id)), f] });
  return f;
}

/** Die Zeile schließen; „fertig“ am Bereich bleibt, bis man ihn öffnet. */
export function schliesse(f: Pick<Fertig, 'quelle' | 'id'>) {
  setze({
    ...stand,
    fertig: stand.fertig.flatMap((x) => (x.quelle === f.quelle && x.id === f.id ? (x.bereich ? [{ ...x, zeile: false }] : []) : [x])),
  });
}

/** Man ist auf der Seite eines fertigen Auftrags angekommen: Zeile und Markierung sind erledigt. */
export function besucht(pfad: string) {
  const bleibt = stand.fertig.filter((x) => !aufSeite(pfad, x));
  if (bleibt.length !== stand.fertig.length) setze({ ...stand, fertig: bleibt });
}

/** Dauer aus den Zeiten des Servers; ohne Ende bis jetzt. */
export function dauerMs(gestartet: string | undefined, beendet: string | undefined, jetzt = Date.now()): number {
  const a = gestartet ? Date.parse(gestartet) : NaN;
  const b = beendet ? Date.parse(beendet) : jetzt;
  return Number.isFinite(a) && Number.isFinite(b) ? b - a : 0;
}

/**
 * Text der Benachrichtigung des Browsers: nur, dass etwas fertig ist – kein Titel, kein Name, kein Fehlertext. Ein
 * Auftrag kann eine Person nennen („Auskunft für …“); die Meldung erscheint auf Sperrbildschirm und gekoppelten Geräten.
 */
export function meldungstext(f: Pick<Fertig, 'quelle' | 'gut'>): string {
  if (f.quelle === 'sicherung')
    return f.gut ? t('oberflaeche.auftrag-fertig.meldung.sicherung-fertig') : t('oberflaeche.auftrag-fertig.meldung.sicherung-fehler');
  return f.gut ? t('oberflaeche.auftrag-fertig.meldung.auftrag-fertig') : t('oberflaeche.auftrag-fertig.meldung.auftrag-fehler');
}
