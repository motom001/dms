/**
 * Werkbank-Suche über alle Einstellungen (#2204): Bereiche, Abschnitte und Felder mit Pfad und aktuellem Wert, auch in
 * Benutzern, Paketen und Mappentypen. Hier nur das Suchen selbst (rein, ohne Oberfläche): mehrere Wörter mit UND über
 * Pfad, Name und Wert, Wortanfang reicht, Wörter aus dem Glossar (`andere_sagen`), „Meintest du …“ und Vervollständigen.
 * Die Einträge baut die Oberfläche (`web/src/werkbank/suche`), die Daten dazu liefert `GET /api/werkbank/sucheintraege`.
 */
import { andereSagen, begriffsstamm } from './andere-sagen';
import type { Hilfeort } from './hilfe';
import { AEHNLICH_AB, aehnlichkeit, falte, TIPPFEHLER_MIN } from './suche';

/** Nach so vielen Millisekunden Tipp-Pause sucht die Werkbank (Akzeptanzkriterium: etwa eine Drittelsekunde). */
export const SUCHE_PAUSE_MS = 330;
/** Höchstens so viele Treffer zeigt die Liste; der Rest steht als Zahl darunter. */
export const TREFFER_MAX = 40;

/** Art eines Felds, wie die Trefferliste sie nennt. */
export type FeldArt = 'schalter' | 'zahl' | 'text' | 'auswahl' | 'datum' | 'uhrzeit' | 'geheim' | 'liste' | 'verweis';

export interface SuchEintrag {
  /** Weg dorthin, vom Bereich bis zum Eintrag selbst: „Benutzer › Jonas Becker › Vertretung › Abwesenheit“. */
  pfad: readonly string[];
  art: 'bereich' | 'abschnitt' | 'feld';
  /** Bei Feldern: welche Art, in Worten („Schalter“, „Datum“, „Geheimnis“). */
  artText?: string;
  /** Aktueller Wert, fertig zum Anzeigen; bei Geheimnissen nie der Wert selbst, nur „gesetzt“. */
  wert?: string;
  /** Adresse in der Werkbank, mit Anker des Abschnitts (`#vertretung`), wo es einen gibt. */
  ziel: string;
  /** Weitere Wörter, unter denen der Eintrag gefunden wird: alte Namen, „Wann brauche ich das?“. */
  auch?: readonly string[];
  /** Bei Abschnitten: die Felder, die er enthält. */
  felder?: readonly string[];
  /* Nur für die ausführliche Suche in der Kopfzeile (#2409, `werkbank-detailsuche.ts`): */
  /** Erklärung (Hilfetext, Beschreibung); wird mit durchsucht und in der Vorschau gezeigt. */
  hilfe?: string;
  /** Etwas selbst Angelegtes oder Installiertes, mit seiner Art in Worten („Benutzer“, „Paket“, „Postfach“). */
  eintrag?: string;
  /** Hauptschalter seines Abschnitts („E-Mail-Versand › Eingeschaltet“): Dort steht der Abschnitt mit diesem Wert. */
  haupt?: true;
  /** Geheimnis: `wert` sagt nur „gesetzt“ und wird nicht durchsucht. */
  geheim?: true;
  /** Passende Stelle im Handbuch; sonst die des Bereichs. */
  handbuch?: Hilfeort;
}

export interface SuchErgebnis {
  treffer: SuchEintrag[];
  /** Treffer über {@link TREFFER_MAX} hinaus. */
  mehr: number;
  /** Ohne Treffer: dieselbe Suche mit dem ähnlichsten bekannten Wort, wenn sie etwas findet. */
  meintest: string | null;
  /** Die Suche mit dem letzten Wort vervollständigt („Abwes“ → „Abwesenheit“), wenn es dazu ein Wort gibt. */
  ergaenzung: string | null;
}

const TRENNER = /[^\p{L}\p{N}]+/u;
export const zerlege = (s: string) => s.split(TRENNER).filter(Boolean);

interface Vorbereitet {
  /** Gefaltete Wörter aus Pfad, Wert, weiteren Wörtern und Feldern. */
  woerter: string[];
  /** Dieselben als Text mit Leerzeichen davor: für Glossarwörter aus mehreren Wörtern. */
  text: string;
  /** Gefaltete Wörter des Namens (letzter Teil des Pfads). */
  name: string[];
}

const VORBEREITET = new WeakMap<SuchEintrag, Vorbereitet>();

function vorbereitet(e: SuchEintrag): Vorbereitet {
  let v = VORBEREITET.get(e);
  if (!v) {
    const roh = [...e.pfad, e.wert ?? '', ...(e.auch ?? []), ...(e.felder ?? [])];
    const woerter = roh.flatMap((x) => zerlege(falte(x)));
    v = { woerter, text: ` ${woerter.join(' ')}`, name: zerlege(falte(e.pfad.at(-1) ?? '')) };
    VORBEREITET.set(e, v);
  }
  return v;
}

/** Wörter einer Suche, gefaltet; Satzzeichen trennen wie Leerzeichen. */
const suchwoerter = (suche: string) => zerlege(falte(suche));

/** Ab so vielen Zeichen zählt ein Suchwort auch mitten im Wort („sicherung“ in „Datensicherung“). */
export const TEILWORT_AB = 4;

/** Passt ein Suchwort direkt: als Anfang eines Worts, ab {@link TEILWORT_AB} Zeichen auch darin (zusammengesetzte Wörter)? */
const direkt = (v: Vorbereitet, w: string) => v.woerter.some((x) => x.startsWith(w) || (w.length >= TEILWORT_AB && x.includes(w)));

/** Glossarwörter (#1917) eines Suchworts als gefaltete Stämme: „urlaub“ → „abwesenheit“ (Stamm „abwesenheit“). */
export function glossar(wort: string, spr?: string): string[] {
  return andereSagen(wort, spr).map((b) => zerlege(falte(begriffsstamm(b))).join(' '));
}

/**
 * Grober Stamm eines Suchworts für andere Wortformen: „abwesend“ → „abwes“ (findet „Abwesenheit“), „gesicherte“ →
 * „gesichert“. Nur bei längeren Wörtern, damit vom Wort genug übrig bleibt.
 */
export function suchstamm(w: string): string {
  if (w.length < 6) return w;
  const m = /^(.{5,}?)(?:ende|end|ungen|ung|en|er|e|t|d|s)$/u.exec(w);
  return m ? m[1] : w;
}

/** Passt ein Suchwort: direkt, über seinen Stamm oder über ein Glossarwort? */
function passt(v: Vorbereitet, w: string, glossarwoerter: string[]) {
  const st = suchstamm(w);
  return direkt(v, w) || (st !== w && direkt(v, st)) || glossarwoerter.some((g) => v.text.includes(` ${g}`));
}

/** Tiefster Treffer zuerst; bei Gleichstand der, dessen Name das letzte Wort enthält; sonst wie geliefert. */
function sortiere(liste: SuchEintrag[], letztes: string): SuchEintrag[] {
  const imNamen = (e: SuchEintrag) => (vorbereitet(e).name.some((x) => x.startsWith(letztes)) ? 0 : 1);
  return liste
    .map((e, i) => ({ e, i, tiefe: e.pfad.length, name: imNamen(e) }))
    .sort((a, b) => b.tiefe - a.tiefe || a.name - b.name || a.i - b.i)
    .map((x) => x.e);
}

function finde(eintraege: readonly SuchEintrag[], woerter: string[], spr?: string): SuchEintrag[] {
  const gl = woerter.map((w) => glossar(w, spr));
  return eintraege.filter((e) => {
    const v = vorbereitet(e);
    return woerter.every((w, i) => passt(v, w, gl[i]));
  });
}

/** Alle bekannten Wörter (gefaltet → wie geschrieben, das erste gewinnt), für „Meintest du“ und Vervollständigen. */
function wortschatz(eintraege: readonly SuchEintrag[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const e of eintraege)
    for (const x of [...e.pfad, ...(e.felder ?? [])])
      for (const w of zerlege(x)) {
        const f = falte(w);
        if (!m.has(f)) m.set(f, w);
      }
  return m;
}

/** Ähnlichstes bekanntes Wort zu einem Tippfehler („papierkrob“ → „Papierkorb“), oder null. */
function aehnlichstes(wort: string, schatz: Map<string, string>): string | null {
  if (wort.length < TIPPFEHLER_MIN) return null;
  let best: string | null = null;
  let wert = AEHNLICH_AB;
  for (const [f, w] of schatz) {
    const a = aehnlichkeit(wort, f);
    if (a >= wert && f !== wort) [best, wert] = [w, a];
  }
  return best;
}

function meintestDu(eintraege: readonly SuchEintrag[], woerter: string[], schatz: Map<string, string>, spr?: string): string | null {
  let geaendert = false;
  const neu = woerter.map((w) => {
    const st = suchstamm(falte(w));
    if (eintraege.some((e) => direkt(vorbereitet(e), falte(w)) || direkt(vorbereitet(e), st)) || glossar(w, spr).length) return w;
    const a = aehnlichstes(w, schatz);
    if (a) geaendert = true;
    return a ?? w;
  });
  if (!geaendert) return null;
  return finde(eintraege, neu.map(falte), spr).length ? neu.join(' ') : null;
}

/**
 * Vervollständigen: das häufigste Wort der Treffer, das mit dem letzten Suchwort beginnt und länger ist (bei Gleichstand
 * das kürzere). Die vorderen Wörter bleiben, wie sie getippt sind.
 */
function ergaenze(suche: string, treffer: SuchEintrag[]): string | null {
  if (!suche || /\s$/.test(suche)) return null;
  const teile = suche.trimStart().split(/\s+/);
  const letztes = falte(teile.at(-1) ?? '');
  if (!letztes) return null;
  const zahl = new Map<string, { w: string; n: number }>();
  for (const e of treffer)
    for (const x of [...e.pfad, ...(e.felder ?? [])])
      for (const w of zerlege(x)) {
        const f = falte(w);
        if (f.length <= letztes.length || !f.startsWith(letztes)) continue;
        const z = zahl.get(f) ?? { w, n: 0 };
        z.n++;
        zahl.set(f, z);
      }
  const best = [...zahl.values()].sort((a, b) => b.n - a.n || a.w.length - b.w.length || a.w.localeCompare(b.w))[0];
  return best ? [...teile.slice(0, -1), best.w].join(' ') : null;
}

/**
 * Sucht in den Einträgen der Werkbank (#2204). Leere Suche: keine Treffer. `spr`: Sprache für die Glossarwörter, sonst
 * die aktuelle.
 */
export function werkbankSuche(eintraege: readonly SuchEintrag[], suche: string, spr?: string): SuchErgebnis {
  const woerter = suchwoerter(suche);
  if (!woerter.length) return { treffer: [], mehr: 0, meintest: null, ergaenzung: null };
  const alle = sortiere(finde(eintraege, woerter, spr), woerter.at(-1)!);
  return {
    treffer: alle.slice(0, TREFFER_MAX),
    mehr: Math.max(0, alle.length - TREFFER_MAX),
    meintest: alle.length ? null : meintestDu(eintraege, woerter, wortschatz(eintraege), spr),
    ergaenzung: ergaenze(suche, alle),
  };
}

/* ---------- Daten vom Server (GET /api/werkbank/sucheintraege) ---------- */

/** Ein Wert, wie ihn der Server liefert; die Oberfläche macht daraus Text („an“, „gesetzt“ …). */
export type SuchWert = string | number | boolean | readonly string[] | { gesetzt: boolean } | null;

interface SucheBenutzer {
  id: string;
  name: string;
  email: string;
  aktiv: boolean;
  /** Verwaltet die Werkbank mit (ganz oder in Bereichen). */
  verwaltet: boolean;
  rollen: string[];
  abwesenheit: { an: boolean; von: string | null; bis: string | null; vertreter: string | null } | null;
}

export interface SuchePaketFeld {
  name: string;
  art: FeldArt;
  wert: SuchWert;
  /** Hilfetext des Felds (#2409). */
  hilfe?: string;
}

export interface SuchePaket {
  id: string;
  name: string;
  abschnitte: Array<{ titel: string; felder: SuchePaketFeld[] }>;
}

/** Ein Postfach (#2409), ohne Passwort: nur, ob eins gespeichert ist. */
export interface SuchePostfach {
  id: string;
  name: string;
  aktiv: boolean;
  server: string;
  port: number;
  benutzer: string;
  passwort: boolean;
  ordner: string;
  abstand: number;
}

/** Einstellungen des Haushalts mit Wert (eine Auswahl; jeder Bereich ist darüber hinaus selbst auffindbar). */
export interface SucheEinstellungen {
  region?: { land: string; bundesland: string | null; zeitzone: string };
  sicherung?: { aktiv: boolean; uhrzeit: string | null };
  mail?: { aktiv: boolean; server: string; port: number | null; benutzer: string; passwort: boolean; absender: string };
  webdav?: { aktiv: boolean; nurLesend: boolean; aufbau: 'ansichten' | 'zugehoerigkeit' };
  papierkorb?: { tage: number | null };
}

/** Antwort von `GET /api/werkbank/sucheintraege`: nur, was die Person verwalten darf. */
export interface WerkbankSucheDaten {
  benutzer?: SucheBenutzer[];
  pakete?: SuchePaket[];
  postfaecher?: SuchePostfach[];
  einstellungen: SucheEinstellungen;
}
