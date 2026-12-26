/** Erkennung (#1278 aus erkennung.ts): Abgleich mit vorhandenen Mappen und einfacher Typ-Vorschlag. */
import { artVon, type Erkennungsart, merkmalsfelder, MERKMAL, wiederfindenArt, istGeteiltesMerkmal } from './arten';

import { FREIE_MAILDIENSTE, type Sicherheit, ausschnitt, alleBetraege, ohneSatzzeichenAmEnde } from './angaben';
import type { Mappentyp, Feld } from '../model';
import { zieleVon, zielErlaubt } from '../verweisziele';
import { teileVon } from '../zusammengesetzt';
import { maskiertGefunden } from './maskiert';

/* ---------- Abgleich mit vorhandenen Mappen ---------- */

/** Regulärer Ausdruck für einen Wert im Text: Leerzeichen, Punkte, Bindestriche und / dazwischen dürfen fehlen oder anders sein. */
export function wertMuster(wert: string, art: Erkennungsart): RegExp | null {
  const w = art === 'name' ? ohneSatzzeichenAmEnde(wert.trim()) : wert.trim();
  if (!w) return null;
  if (art === 'email') return new RegExp(`(?<![\\w.+-])${esc(w)}(?![\\w-])`, 'i');
  if (art === 'internet') {
    const dom = domainVon(w);
    return dom ? new RegExp(`(?<![\\w-])(?:www\\.)?${esc(dom)}(?![\\w-])|@${esc(dom)}(?![\\w-])`, 'i') : null;
  }
  if (art === 'telefon' || art === 'mobil' || art === 'fax') {
    const kern = telefonKern(w);
    if (kern === null) return null;
    // +49 statt 0 und beliebige Trennzeichen zwischen den Ziffern.
    return new RegExp(`(?:\\+49[\\s()/-]*(?:\\(0\\))?[\\s()/-]*|0[\\s()/-]*)${kern.split('').map(esc).join('[\\s()/.\\-]*')}(?!\\d)`);
  }
  const zeichen = w
    .replace(/\s+/g, '')
    .split('')
    .filter((c) => !/[.\-/]/.test(c));
  if (art === 'name') {
    if (w.replace(/\s/g, '').length < 4) return null;
    return new RegExp(`(?<![\\wÄÖÜäöüß])${w.split(/\s+/).map(esc).join('\\s+')}(?![\\wÄÖÜäöüß])`, 'i');
  }
  if (zeichen.length < (art === 'nummer' ? 4 : 6) || (art === 'nummer' && !/\d/.test(w))) return null;
  return new RegExp(`(?<![A-Za-z0-9])${zeichen.map(esc).join('[\\s.\\-/]?')}(?![A-Za-z0-9])`, 'i');
}
/** Ziffern einer Telefonnummer ohne Vorwahl 0 bzw. +49; null, wenn es zu wenige sind. */
function telefonKern(w: string): string | null {
  const ziffern = w.replace(/^\+49/, '0').replace(/\D/g, '');
  return ziffern.length < 6 ? null : ziffern.replace(/^0/, '');
}

/** Ohne Trennzeichen und in Großbuchstaben: So vergleicht {@link kannStehen} – `wertMuster` erlaubt dazwischen nichts anderes. */
export const kompakt = (s: string) => s.replace(/[\s().\-/]+/g, '').toUpperCase();

/**
 * Vorprüfung ohne regulären Ausdruck (#2319): Kann der Wert in einem Text stehen, dessen {@link kompakt}e Fassung `k` ist?
 * Nein heißt sicher nein, ja prüft `wertMuster` genau. Bei großen Ablagen vergleicht jede erkannte Post Zehntausende Werte;
 * ein Ausdruck je Wert hielt den Server sekundenlang an.
 */
export function kannStehen(k: string, wert: string, art: Erkennungsart): boolean {
  const w = art === 'name' ? ohneSatzzeichenAmEnde(wert.trim()) : wert.trim();
  const kern = art === 'internet' ? domainVon(w) : art === 'telefon' || art === 'mobil' || art === 'fax' ? telefonKern(w) : w;
  return !!kern && k.includes(kompakt(kern));
}
export const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Domain aus E-Mail-Adresse oder Internetseite, ohne www.; freie Maildienste zählen nicht. */
export function domainVon(s: string): string | null {
  const t = s
    .trim()
    .toLowerCase()
    .replace(/^mailto:/, '');
  const d = (t.includes('@') ? t.split('@')[1] : t.replace(/^[a-z]+:\/\//, '').split(/[/?#]/)[0]).replace(/^www\./, '').replace(/\.$/, '');
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d) || FREIE_MAILDIENSTE.has(d)) return null;
  return d;
}

/** Eine Mappe, die sich vielleicht im Text wiederfindet. */
export interface Vergleichsmappe {
  id: string;
  typId: string;
  werte: Record<string, unknown>;
  geaendert?: string;
}
export interface Treffer {
  mappeId: string;
  typId: string;
  /** stark = an einem eindeutigen Merkmal (Kundennummer, IBAN, E-Mail …) erkannt. */
  stark: boolean;
  punkte: number;
  /** Begründung je Merkmal, z. B. „Kundennummer 100-4711“. */
  gruende: string[];
  /** Nur an IBAN oder Umsatzsteuer-Id erkannt (#2472) – die können sich Firmen eines Konzerns teilen. */
  nurGeteilt?: true;
  /** Im Briefkopf steht diese andere Firma (#2472): der Treffer ist nicht sicher. */
  widerspruch?: string;
}

/**
 * Welche Mappen finden sich im Text wieder (Werte ihrer markierten Felder)? Beste zuerst. Mit `teilweise` (#1731) zählt
 * auch eine gekürzte IBAN oder Nummer („DE12 #### … ##34 56“) – schwach, und nur, wenn genau eine Mappe zu der Stelle passt.
 */
export function findeMappen(
  text: string,
  typen: Array<Pick<Mappentyp, 'id' | 'felder'>>,
  mappen: Vergleichsmappe[],
  o: { teilweise?: boolean } = {},
): Treffer[] {
  const t = (text ?? '').replace(/ /g, ' ');
  const felderJe = new Map(typen.map((x) => [x.id, merkmalsfelder(x)]));
  // Felder mit dem Ort (#2191): Ein Name, der nur der Ort ist („Musterstadt“ als Niederlassung), zählt nicht.
  const orteJe = new Map(typen.map((x) => [x.id, x.felder.filter((f) => artVon(f) === 'ort').map((f) => f.key)]));
  const erg: Treffer[] = [];
  const k = kompakt(t);
  const gekuerzt = o.teilweise ? gekuerzteFunde(t, felderJe, mappen) : new Map<string, GekuerzterFund>();
  for (const m of mappen) {
    const felder = felderJe.get(m.typId);
    if (!felder?.length) continue;
    const gruende: string[] = [];
    let punkte = 0;
    let stark = false;
    let nurGeteilt = true;
    for (const { feld, art } of felder) {
      const f = feldTreffer({ t, k }, m, feld, art, { gekuerzt: gekuerzt.get(m.id), orte: orteJe.get(m.typId) ?? [] });
      if (!f) continue;
      punkte += f.gewicht;
      if (f.gewicht === 3) {
        stark = true;
        if (!istGeteiltesMerkmal(art)) nurGeteilt = false;
      }
      gruende.push(f.grund);
    }
    if (punkte) erg.push({ mappeId: m.id, typId: m.typId, stark, punkte, gruende, ...(stark && nurGeteilt ? { nurGeteilt } : {}) });
  }
  return erg.sort((a, b) => b.punkte - a.punkte || Number(b.stark) - Number(a.stark));
}

/**
 * Der erste Wert eines Merkmalsfelds, der im Text steht: Gewicht 3 (starkes Merkmal) oder 1. Gekürzt (#1731, nur mit
 * `gekuerzt` dieser Mappe und diesem Feld) schwach, mit der Stelle, wie sie im Dokument steht.
 */
function feldTreffer(
  { t, k }: { t: string; k: string },
  m: Vergleichsmappe,
  feld: Feld,
  art: Erkennungsart,
  { gekuerzt, orte }: { gekuerzt: GekuerzterFund | undefined; orte: readonly string[] },
): { gewicht: number; grund: string } | null {
  const roh = m.werte[feld.key];
  for (const w of (Array.isArray(roh) ? roh : [roh]).filter((x): x is string | number => typeof x === 'string' || typeof x === 'number')) {
    if (kannStehen(k, String(w), art) && (art === 'name' ? nameImText(t, String(w), m, orte) : wertMuster(String(w), art)?.test(t)))
      return { gewicht: MERKMAL[art] === 'stark' ? 3 : 1, grund: `${feld.label} ${String(w).trim()}` };
    if (gekuerzt?.feldKey === feld.key) return { gewicht: 1, grund: `${feld.label} ${gekuerzt.sichtbar}` };
  }
  return null;
}

/** Vergleichbarer Ortsname: klein, Leerzeichen zusammengefasst. */
const ortNorm = (s: string) => s.toLocaleLowerCase('de-DE').replace(/\s+/g, ' ').trim();
/** Vor dem Namen steht eine Postleitzahl („12345 Musterstadt“): Dort ist er ein Ort, kein Absender. */
const NACH_PLZ = /(?:^|[^\d])\d{4,5}[ \t]+$/;

/**
 * Steht der Name einer Mappe im Text (#2191)? Nicht, wenn er nur ihr Ort ist (eine Niederlassung „Musterstadt“ in
 * Musterstadt) und nicht, wo er hinter einer Postleitzahl steht („12345 Musterstadt“ in einer beliebigen Anschrift) –
 * ein Ort allein ist kein Grund für einen Absender.
 */
function nameImText(t: string, name: string, m: Vergleichsmappe, orte: readonly string[]): boolean {
  const muster = wertMuster(name, 'name');
  if (!muster) return false;
  const n = ortNorm(name);
  if (orte.some((k) => [m.werte[k]].flat().some((o) => typeof o === 'string' && ortNorm(o) === n))) return false;
  const alle = new RegExp(muster.source, `${muster.flags}g`);
  for (const x of t.matchAll(alle)) if (!NACH_PLZ.test(t.slice(Math.max(0, x.index - 12), x.index))) return true;
  return false;
}

/** Der eine Absender, wenn er eindeutig ist: genau ein Treffer mit starkem Merkmal. */
export function eindeutigerTreffer(treffer: Treffer[]): Treffer | null {
  const stark = treffer.filter((x) => x.stark);
  return stark.length === 1 ? stark[0] : null;
}

/* ---------- Abgleich mit vorhandenen Mappen (#938) ---------- */

/** Ein Beleg „Woran Ablago das erkennt“: ein Wert eines Wiederfinden-Felds, der im Dokument steht. */
export interface Beleg {
  /** Mappe, an der der Wert steht, und ihr Typ. */
  mappeId: string;
  typId: string;
  /** Feld mit dem Haken „Zum Wiederfinden nutzen“ und seine Bezeichnung (Ausgangstext). */
  feldKey: string;
  feld: string;
  /** Der Wert, wie er in der Mappe steht. */
  wert: string;
  /** Fundstelle im Dokument. */
  fundstelle: string;
  /** stark = ein eindeutiges Merkmal (Nummer, IBAN, E-Mail …); schwach = etwa nur der Name. */
  stark: boolean;
  /** Über einen Verweis (z. B. Vertrag → Vertragspartner): das Verweisfeld der vorgeschlagenen Mappe. */
  ueber?: { feldKey: string; feld: string };
  /** Nur gekürzt im Dokument (#1731, „DE12 #### … ##34 56“): eindeutig, aber höchstens Sicherheit mittel. */
  teilweise?: true;
}
/** Eine vorhandene Mappe, die das Dokument betrifft, mit ihren Belegen. */
export interface Abgleichtreffer {
  mappeId: string;
  typId: string;
  belege: Beleg[];
  /** hoch: ein starker Beleg und weitere; mittel: ein starker; niedrig: nur schwache. */
  sicherheit: Sicherheit;
  /** Nur schwache Belege (z. B. nur der Name) – so zeigen, nicht vorauswählen. */
  unsicher: boolean;
  punkte: number;
  /** Im Briefkopf steht diese andere Firma (#2472), und nur IBAN oder Umsatzsteuer-Id sprechen für die Mappe. */
  widerspruch?: string;
}
export interface Abgleich {
  /** Alle wiedergefundenen Mappen, beste zuerst. */
  treffer: Abgleichtreffer[];
  /** Je Verweisfeld des Zieltyps die passenden Mappen, beste zuerst (z. B. Aussteller → Vertragspartner, Vertrag → Vertrag). */
  verweise: Record<string, Abgleichtreffer[]>;
  /** Mappen des Zieltyps, die es schon gibt: Alle ihre Werte zum Wiederfinden stehen im Dokument (z. B. dieselbe Rechnungsnummer). */
  doppelt: Abgleichtreffer[];
  /**
   * Gehört dazu (#1043): Mappen anderer Typen, die im Dokument stehen und über ein leeres Verweisfeld zu einer Mappe des
   * Zieltyps gehören könnten – etwa der Lieferschein, dessen Nummer auf der Rechnung steht (Lieferschein → „Gehört zu
   * Rechnung“). Nur mit eigenem starkem Beleg (nicht nur über einen Verweis geerbt), beste zuerst.
   */
  dazu?: Array<Abgleichtreffer & { feldKey: string; feld: string }>;
  /** Treffer, die eigene Organisationen oder Personen des Haushalts sind (#1043) – setzt der Server. */
  eigene?: string[];
}
/** Höchstens so viele Vorschläge je Verweisfeld. */
export const ABGLEICH_JE_FELD = 5;

const sicherheitAus = (belege: Beleg[]): Sicherheit => {
  const stark = belege.some((b) => b.stark);
  // Eine gekürzte Nummer (#1731) allein macht nie „hoch“ – sie kann sich mit einer anderen Mappe die Stellen teilen.
  const voll = belege.some((b) => b.stark && !b.teilweise);
  return voll && belege.length >= 2 ? 'hoch' : stark ? 'mittel' : belege.length >= 2 ? 'mittel' : 'niedrig';
};

/** Eine gekürzte Nummer im Text, die zu genau einer Mappe passt (#1731). */
interface GekuerzterFund {
  feldKey: string;
  index: number;
  laenge: number;
  /** Die Stelle, wie sie im Dokument steht. */
  sichtbar: string;
}

/**
 * Gekürzte IBANs und Nummern (#1731): je Mappe der erste Wert eines Wiederfinden-Felds, der gekürzt im Text steht. Passt
 * dieselbe Stelle zu mehr als einer Mappe, zählt sie für keine – die sichtbaren Stellen reichen dann nicht.
 */
function gekuerzteFunde(
  t: string,
  felderJe: Map<string, Array<{ feld: Feld; art: Erkennungsart }>>,
  mappen: Vergleichsmappe[],
): Map<string, GekuerzterFund> {
  if (!/[#*•xX]{2}/.test(t)) return new Map();
  const jeStelle = new Map<number, Array<{ mappeId: string; fund: GekuerzterFund }>>();
  for (const m of mappen) {
    for (const { feld, art } of felderJe.get(m.typId) ?? []) {
      const roh = m.werte[feld.key];
      const werte = (Array.isArray(roh) ? roh : [roh]).filter((x): x is string => typeof x === 'string');
      const f = werte.map((w) => maskiertGefunden(t, w, art)).find(Boolean);
      if (!f) continue;
      const fund = {
        feldKey: feld.key,
        index: f.index,
        laenge: f.laenge,
        sichtbar: t.slice(f.index, f.index + f.laenge).replace(/\s+/g, ' '),
      };
      jeStelle.set(f.index, [...(jeStelle.get(f.index) ?? []).filter((x) => x.mappeId !== m.id), { mappeId: m.id, fund }]);
      break;
    }
  }
  const erg = new Map<string, GekuerzterFund>();
  for (const liste of jeStelle.values()) if (liste.length === 1) erg.set(liste[0].mappeId, liste[0].fund);
  return erg;
}

/**
 * Abgleich im Kern, ohne KI (#938): Welche vorhandenen Mappen finden sich im Text wieder – über die Werte ihrer Felder
 * mit „Zum Wiederfinden nutzen“? Jeder Fund ist ein Beleg mit Feld und Fundstelle. Eine Mappe, deren Verweisfeld mit
 * dem Haken auf eine wiedergefundene Mappe zeigt, erbt deren Belege (Vertrag → Vertragspartner, über die Kundennummer).
 * Mehrere Belege stärken einen Treffer; ein einzelner schwacher (nur der Name) bleibt „unsicher“.
 *
 * Mit `ziel` (dem gewählten Mappentyp) kommen Vorschläge für seine Verweisfelder und die Warnung vor Doppelten dazu.
 * `mappen` sind nur die, die die Person lesen darf – das prüft der Aufrufer. Reine Funktion.
 */
export function gleicheAb(
  text: string,
  typen: Array<Pick<Mappentyp, 'id' | 'felder'>>,
  mappen: Vergleichsmappe[],
  ziel?: Pick<Mappentyp, 'id' | 'felder'>,
): Abgleich {
  const t = (text ?? '').replace(/\u00a0/g, ' ');
  const typVon = new Map(typen.map((x) => [x.id, x]));
  const merkmale = new Map(typen.map((x) => [x.id, merkmalsfelder(x)]));
  // 1. Direkte Belege: Werte der Wiederfinden-Felder, die im Text stehen – gekürzt (#1731) nur bei genau einer Mappe.
  const direkt = direkteBelege(t, merkmale, mappen);
  // 1b. Zusammengesetzt (#1050): Ein Beleg nur, wenn die ganze Kombination im Dokument steht.
  for (const m of mappen) {
    const typ = typVon.get(m.typId);
    for (const f of typ?.felder.filter((x) => x.wiederfinden && x.typ === 'zusammengesetzt') ?? []) {
      const b = kombinationsbeleg(t, typ!, f, m, direkt);
      if (b) direkt.set(m.id, [...(direkt.get(m.id) ?? []), b]);
    }
  }
  // 2. Über Verweise: Verweisfelder mit dem Haken, die auf eine wiedergefundene Mappe zeigen.
  const belegeJe = new Map<string, Beleg[]>(direkt);
  for (const m of mappen) {
    const typ = typVon.get(m.typId);
    for (const f of typ?.felder.filter((x) => x.wiederfinden && x.typ === 'referenz') ?? []) {
      const ziele = (Array.isArray(m.werte[f.key]) ? (m.werte[f.key] as unknown[]) : [m.werte[f.key]]).filter(
        (x): x is string => typeof x === 'string',
      );
      for (const z of ziele) {
        if (z === m.id) continue;
        const geerbt = (direkt.get(z) ?? []).map((b) => ({ ...b, ueber: { feldKey: f.key, feld: f.label || f.key } }));
        if (geerbt.length) belegeJe.set(m.id, [...(belegeJe.get(m.id) ?? []), ...geerbt]);
      }
    }
  }
  const punkteVon = (belege: Beleg[]) => belege.reduce((n, b) => n + (b.ueber ? (b.stark ? 2 : 1) : b.teilweise ? 2 : b.stark ? 3 : 1), 0);
  const treffer: Abgleichtreffer[] = [...belegeJe.entries()]
    .map(([mappeId, belege]) => {
      const sicherheit = sicherheitAus(belege);
      return {
        mappeId,
        typId: mappen.find((m) => m.id === mappeId)!.typId,
        belege,
        sicherheit,
        unsicher: sicherheit === 'niedrig',
        punkte: punkteVon(belege),
      };
    })
    .sort((a, b) => b.punkte - a.punkte || b.belege.length - a.belege.length);
  const verweise: Record<string, Abgleichtreffer[]> = {};
  const doppelt: Abgleichtreffer[] = [];
  if (ziel) {
    // Mehrere Zieltypen (#1036): Treffer jedes erlaubten Typs; „jede Mappe“ (Systemfelder) bleibt außen vor.
    for (const f of ziel.felder.filter((x) => x.typ === 'referenz' && zieleVon(x).length)) {
      const passend = treffer.filter((x) => zielErlaubt(f, x.typId)).slice(0, ABGLEICH_JE_FELD);
      if (passend.length) verweise[f.key] = passend;
    }
    // Doppelt: jede gefüllte Angabe zum Wiederfinden der vorhandenen Mappe steht im Dokument, mindestens eine stark –
    // ein zusammengesetztes Feld (#1050) als Ganzes.
    const felder = [
      ...merkmalsfelder(ziel),
      ...ziel.felder.filter((x) => x.wiederfinden && x.typ === 'zusammengesetzt').map((feld) => ({ feld })),
    ];
    for (const x of treffer.filter((y) => y.typId === ziel.id)) {
      const m = mappen.find((y) => y.id === x.mappeId)!;
      const eigene = x.belege.filter((b) => !b.ueber);
      const gefuellt = felder.filter(({ feld }) => {
        const w = m.werte[feld.key];
        return w != null && w !== '' && !(Array.isArray(w) && !w.length);
      });
      if (eigene.some((b) => b.stark && !b.teilweise) && gefuellt.every(({ feld }) => eigene.some((b) => b.feldKey === feld.key)))
        doppelt.push(x);
    }
    const dazu = gehoertDazu(treffer, typVon, mappen, ziel.id);
    if (dazu.length) return { treffer, verweise, doppelt, dazu };
  }
  return { treffer, verweise, doppelt };
}

/** Direkte Belege (#938): je Mappe die Werte ihrer Wiederfinden-Felder, die im Text stehen; gekürzt (#1731) nur eindeutig. */
function direkteBelege(
  t: string,
  merkmale: Map<string, Array<{ feld: Feld; art: Erkennungsart }>>,
  mappen: Vergleichsmappe[],
): Map<string, Beleg[]> {
  const direkt = new Map<string, Beleg[]>();
  const k = kompakt(t);
  const gekuerzt = gekuerzteFunde(t, merkmale, mappen);
  const neu = (
    m: Vergleichsmappe,
    feld: Feld,
    w: string | number,
    s: { index: number; laenge: number; stark: boolean; teilweise?: true },
  ) => {
    const b: Beleg = {
      mappeId: m.id,
      typId: m.typId,
      feldKey: feld.key,
      feld: feld.label || feld.key,
      wert: String(w).trim(),
      fundstelle: ausschnitt(t, s.index, s.laenge),
      stark: s.stark,
      ...(s.teilweise ? { teilweise: s.teilweise } : {}),
    };
    direkt.set(m.id, [...(direkt.get(m.id) ?? []), b]);
  };
  for (const m of mappen) {
    for (const { feld, art } of merkmale.get(m.typId) ?? []) {
      const roh = m.werte[feld.key];
      for (const w of (Array.isArray(roh) ? roh : [roh]).filter(
        (x): x is string | number => typeof x === 'string' || typeof x === 'number',
      )) {
        const fund = kannStehen(k, String(w), art) ? wertMuster(String(w), art)?.exec(t) : null;
        const g = fund ? undefined : gekuerzt.get(m.id);
        if (fund) neu(m, feld, w, { index: fund.index, laenge: fund[0].length, stark: MERKMAL[art] === 'stark' });
        else if (g?.feldKey === feld.key) neu(m, feld, w, { index: g.index, laenge: g.laenge, stark: true, teilweise: true });
        else continue;
        break;
      }
    }
  }
  return direkt;
}

/**
 * Mahnung zu einer vorhandenen Rechnung (#1901): Steht die Mahnstufe als Überschrift im Brief (`mahnstufe` – Auswahl mit
 * `erkennung.ueberschrift`, siehe `ueberschriftOption`), sind Mappen des Zieltyps desselben Ausstellers (`von`), deren
 * Betrag im Brief steht, wohl die gemahnte Rechnung – auch ohne Rechnungsnummer im Brief. Wie „gibt es schon“ (#938) mit
 * „Stattdessen dorthin legen“, aber nur Sicherheit mittel: Gleich hohe Rechnungen desselben Ausstellers gibt es.
 * `mahnung` sagt, ob die Überschrift gefunden ist; `vonId` ist der sichere Aussteller. Höchstens 3, neueste zuerst.
 */
export function gemahnteRechnungen(
  text: string,
  ziel: Pick<Mappentyp, 'id' | 'felder'>,
  mappen: Vergleichsmappe[],
  vonId: string,
): Abgleichtreffer[] {
  const t = (text ?? '').replace(/\u00a0/g, ' ');
  const betragFeld = ziel.felder.find((f) => f.key === 'betrag' && f.typ === 'betrag');
  const vonFeld = ziel.felder.find((f) => f.key === 'von' && f.typ === 'referenz');
  if (!betragFeld || !vonFeld) return [];
  const betraege = alleBetraege(t);
  const cent = (x: number) => Math.round(Math.abs(x) * 100);
  const erg: Abgleichtreffer[] = [];
  const kandidaten = mappen
    .filter((m) => m.typId === ziel.id && [m.werte.von].flat().includes(vonId))
    .sort((a, b) => (b.geaendert ?? '').localeCompare(a.geaendert ?? ''));
  for (const m of kandidaten) {
    const b = m.werte[betragFeld.key] as { betrag?: unknown } | null | undefined;
    if (typeof b?.betrag !== 'number' || !b.betrag) continue;
    const fund = betraege.find((x) => cent(x.wert.betrag) === cent(b.betrag as number));
    if (!fund) continue;
    erg.push({
      mappeId: m.id,
      typId: m.typId,
      belege: [
        {
          mappeId: m.id,
          typId: m.typId,
          feldKey: betragFeld.key,
          feld: betragFeld.label || betragFeld.key,
          wert: t.slice(fund.i, fund.i + fund.laenge).trim(),
          fundstelle: ausschnitt(t, fund.i, fund.laenge),
          stark: true,
        },
      ],
      sicherheit: 'mittel',
      unsicher: false,
      punkte: 3,
    });
    if (erg.length >= 3) break;
  }
  return erg;
}

/** Gehört dazu (#1043): Treffer anderer Typen mit eigenem starkem Beleg und einem leeren Verweisfeld auf den Zieltyp. */
function gehoertDazu(
  treffer: Abgleichtreffer[],
  typVon: Map<string, Pick<Mappentyp, 'id' | 'felder'>>,
  mappen: Vergleichsmappe[],
  zielId: string,
): NonNullable<Abgleich['dazu']> {
  const dazu: NonNullable<Abgleich['dazu']> = [];
  for (const x of treffer) {
    if (x.typId === zielId || !x.belege.some((b) => b.stark && !b.ueber && !b.teilweise)) continue;
    const m = mappen.find((y) => y.id === x.mappeId)!;
    const f = typVon.get(x.typId)?.felder.find((y) => y.typ === 'referenz' && zieleVon(y).length > 0 && zielErlaubt(y, zielId));
    const w = f ? m.werte[f.key] : null;
    if (!f || (w != null && w !== '' && !(Array.isArray(w) && !w.length))) continue;
    dazu.push({ ...x, feldKey: f.key, feld: f.label || f.key });
    if (dazu.length >= ABGLEICH_JE_FELD) break;
  }
  return dazu;
}

/**
 * Beleg für ein zusammengesetztes Feld mit „Zum Wiederfinden nutzen“ (#1050): Jeder gefüllte Teil aus Text oder Zahl steht
 * im Text (als Nummer bzw. in seiner Merkmalsart), jeder gefüllte Verweis zeigt auf eine Mappe, die sich schon
 * wiedergefunden hat (`direkt`). Andere Teile (Datum, Auswahl …) zählen nicht mit. Mindestens ein Teil aus Text oder Zahl.
 */
function kombinationsbeleg(
  text: string,
  typ: Pick<Mappentyp, 'felder'>,
  f: Feld,
  m: Vergleichsmappe,
  direkt: Map<string, Beleg[]>,
): Beleg | null {
  const werte: string[] = [];
  let fundstelle = '';
  for (const q of teileVon(typ.felder, f)) {
    const roh = m.werte[q.key];
    if (roh == null || roh === '' || (Array.isArray(roh) && !roh.length)) continue;
    if (q.typ === 'referenz') {
      if (!(Array.isArray(roh) ? roh : [roh]).some((z) => typeof z === 'string' && z !== m.id && direkt.has(z))) return null;
      continue;
    }
    if (q.typ !== 'text' && q.typ !== 'zahl') continue;
    const w = String(roh).trim();
    const fund = wertMuster(w, wiederfindenArt(q))?.exec(text);
    if (!fund) return null;
    if (!fundstelle) fundstelle = ausschnitt(text, fund.index, fund[0].length);
    werte.push(w);
  }
  if (!werte.length) return null;
  return { mappeId: m.id, typId: m.typId, feldKey: f.key, feld: f.label || f.key, wert: werte.join(' · '), fundstelle, stark: true };
}

/* ---------- Wohin gehört das? Einfacher Typ-Vorschlag ohne KI (#934) ---------- */

/** Ein Mappentyp, dessen Name im Dokument steht (z. B. „Rechnung“ oben im Brief). */
export interface TypFund {
  typId: string;
  wort: string;
  fundstelle: string;
  /** Kein Typ steht als Überschrift; der Name steht nur als Teil eines Worts oder in einer kurzen Zeile (#1794). */
  schwach?: true;
}

/** So viele Zeichen vom Anfang des Texts durchsucht `typAusText` immer (bis #1713 das ganze Fenster). */
export const TYP_FUND_ZEICHEN = 1500;
/**
 * Ohne Seitenangabe gilt als erste Seite (#1713): der Text bis zu so vielen Wörtern, Wasserzeichen-Wörter nicht
 * mitgezählt – etwa eine volle Briefseite. Wörter statt Zeichen, weil die Textebene (pdftotext -layout) zweispaltige
 * Köpfe mit langen Leerraum-Strecken auffüllt.
 */
export const TYP_FUND_WOERTER = 400;
/** Ein Wasserzeichen-Wort (#1713) steht in mindestens diesem Anteil der Zeilen, bei mindestens `WZ_ZEILEN` Zeilen. */
const WZ_ANTEIL = 0.6;
const WZ_ZEILEN = 10;
/** Höchstens so viele Zeichen der ersten Seite (mit Seitenvorschub) bzw. für die Suche nach Wasserzeichen. */
const SEITE_MAX = 20_000;
/** Seitenvorschub wie `SEITENVORSCHUB` in seitensprachen.ts – hier ohne Import, damit die Erkennung die Spracherkennung nicht mitzieht. */
const VORSCHUB = '\f';

/**
 * Wasserzeichen (#1713): Die Texterkennung liest z. B. den Namen einer Prüforganisation über die ganze Seite mit, sodass
 * dasselbe Wort in fast jeder Zeile steht. Solche Wörter (ab 4 Buchstaben, klein geschrieben) sollen das Suchfenster
 * nicht verbrauchen und eine Überschrift am Zeilenanfang nicht verdecken.
 */
function wasserzeichen(seite: string): Set<string> {
  const zeilen = seite.split('\n').filter((z) => z.trim());
  if (zeilen.length < WZ_ZEILEN) return new Set();
  const zaehler = new Map<string, number>();
  for (const z of zeilen) for (const w of new Set(z.toLowerCase().match(/\p{L}{4,}/gu) ?? [])) zaehler.set(w, (zaehler.get(w) ?? 0) + 1);
  return new Set([...zaehler].filter(([, n]) => n >= zeilen.length * WZ_ANTEIL).map(([w]) => w));
}

/** Endet der Bereich ohne Seitenangabe nach `TYP_FUND_WOERTER` Wörtern ohne Wasserzeichen (#1713). */
function nachWoertern(t: string, wz: ReadonlySet<string>): number {
  let woerter = 0;
  for (const m of t.matchAll(/\S+/g)) {
    // „PRÜFDIENST·“ oder „(Prüfdienst)“ zählen wie das Wasserzeichen-Wort selbst.
    const w = m[0].toLowerCase().match(/\p{L}{4,}/u)?.[0];
    if (w && wz.has(w) && w.length >= m[0].length - 2) continue;
    if (++woerter >= TYP_FUND_WOERTER) return m.index + m[0].length;
  }
  return t.length;
}

/**
 * Der Bereich, in dem `typAusText` Überschriften sucht (#1713): die erste Seite mit Text (Seiten getrennt durch
 * Seitenvorschub \f, wie bei pdftotext und Paketen), ohne Seitenangabe die ersten `TYP_FUND_WOERTER` Wörter ohne
 * Wasserzeichen – mindestens aber die ersten `TYP_FUND_ZEICHEN` Zeichen wie bisher, damit kein früherer Fund wegfällt.
 * Fund und Gegenanzeichen „Überschrift fehlt“ nutzen beide `typAusText`, also denselben Bereich.
 */
function fundbereich(text: string): { bereich: string; wz: Set<string> } {
  const t = text.replace(/\u00a0/g, ' ');
  const seiten = t.includes(VORSCHUB) ? t.split(VORSCHUB) : null;
  // Leere Seiten vorn (Deckblatt, Scan ohne Text) überspringen; der Bereich beginnt trotzdem am Anfang des Texts.
  const n = seiten
    ? Math.max(
        0,
        seiten.findIndex((s) => s.replace(/\s/g, '').length >= 20),
      )
    : -1;
  const seite1 = seiten ? seiten.slice(0, n + 1).join(VORSCHUB) : null;
  const wz = wasserzeichen((seite1 ?? t).slice(0, SEITE_MAX));
  const ende = seite1 != null ? Math.min(seite1.length, SEITE_MAX) : nachWoertern(t, wz);
  return { bereich: t.slice(0, Math.max(ende, TYP_FUND_ZEICHEN)), wz };
}

/**
 * „Wohin gehört das?“ (#934) ohne KI: Der Mappentyp, dessen Name (oder eine Übersetzung) als Überschrift im Text steht –
 * am Anfang einer Zeile oder nach „Betreff:“, als eigenes Wort: „Rechnung“, „Rechnungen“, nicht aber „Rechnungsnummer“
 * und nicht „Ihr Vertrag …“ mitten im Satz. Es zählt die früheste Stelle auf der ersten Seite (#1713, `fundbereich`);
 * Wasserzeichen-Wörter vor dem Namen am Zeilenanfang stören nicht. Kürzere Namen als 4 Zeichen nie. Nur ein Vorschlag
 * mit Fundstelle – die Klassifizierung aus Paketen (#939) ersetzt ihn später. Reine Funktion.
 *
 * Mit `schwach` (#1794): Steht kein Typ als Überschrift, zählt auch der Name am Ende eines zusammengesetzten Worts am
 * Zeilenanfang („Geburtsurkunde“ für „Urkunde“) oder als eigenes Wort in einer kurzen, überschriftartigen Zeile („Ihr
 * Freistellungsauftrag wurde angepasst“) – als schwacher Fund. Fließtext und Tabellenzeilen zählen weiter nicht.
 */
export function typAusText(
  text: string,
  /** `dokumentart` (#2012): eine Dokumentart aus „Woran man ihn erkennt“ – sie zählt auch mit „Ihre“ davor (`IHR`). */
  typen: Array<Pick<Mappentyp, 'id' | 'name' | 'beschriftungen'> & { dokumentart?: boolean }>,
  /** `streng` (#2012): Auch in den ersten `TYP_FUND_ZEICHEN` Zeichen nie als Fortsetzung eines Satzes (`wieUeberschrift`). */
  o: { schwach?: boolean; streng?: boolean } = {},
): TypFund | null {
  const { bereich: kopf, wz } = fundbereich(text ?? '');
  // Am Zeilenanfang dürfen Wasserzeichen-Wörter (mit Satzzeichen dazwischen) vor dem Namen stehen (#1713).
  const vor = wz.size ? `(?:(?:${[...wz].map(esc).join('|')})[^\\p{L}\\p{N}\\n]*)*` : '';
  const namenJeTyp = typen.map((x) => ({
    id: x.id,
    ihr: !!x.dokumentart,
    namen: [
      ...new Set(
        [x.name, ...Object.values(x.beschriftungen ?? {}).map((b) => (b as { name?: string } | undefined)?.name ?? '')]
          .map((n) => n.trim())
          .filter((n) => n.length >= 4),
      ),
    ],
  }));
  const suche = (finde: (n: string, ihr: boolean) => { i: number; wort: string } | null): TypFund | null => {
    let best: (TypFund & { i: number; n: number }) | null = null;
    for (const x of namenJeTyp)
      for (const n of x.namen) {
        const f = finde(n, x.ihr);
        // Früheste Stelle; an derselben Stelle der längere Name („Nebenkostenabrechnung“ vor „Rechnung“).
        if (f && (!best || f.i < best.i || (f.i === best.i && n.length > best.n)))
          best = { typId: x.id, wort: f.wort, fundstelle: ausschnitt(kopf, f.i, f.wort.length), i: f.i, n: n.length };
      }
    return best ? { typId: best.typId, wort: best.wort, fundstelle: best.fundstelle } : null;
  };
  const stark = suche((n, ihr) => ersterFund(kopf, n, vor, { streng: o.streng, ihr }));
  if (stark || !o.schwach) return stark;
  const schwach = suche((n) => schwacherFund(kopf, n, vor));
  return schwach ? { ...schwach, schwach: true } : null;
}

/**
 * Das erste der Wörter, das als Überschrift auf der ersten Seite steht (#1901) – am Zeilenanfang oder nach „Betreff:“,
 * wie der Name eines Mappentyps bei `typAusText`. Früheste Stelle, dort das längere Wort. Reine Funktion.
 */
export function ueberschriftFund(text: string, woerter: readonly string[]): { i: number; wort: string; fundstelle: string } | null {
  const { bereich, wz } = fundbereich(text ?? '');
  const vor = wz.size ? `(?:(?:${[...wz].map(esc).join('|')})[^\\p{L}\\p{N}\\n]*)*` : '';
  let best: { i: number; wort: string } | null = null;
  for (const w of woerter) {
    const f = w.trim().length >= 3 ? ersterFund(bereich, w.trim(), vor) : null;
    if (f && (!best || f.i < best.i || (f.i === best.i && f.wort.length > best.wort.length))) best = f;
  }
  return best ? { ...best, fundstelle: ausschnitt(bereich, best.i, best.wort.length) } : null;
}

/** Höchstens so viele Wörter hat eine kurze, überschriftartige Zeile (bzw. Spalte einer Zeile) für den schwachen Fund. */
const KURZ_WOERTER = 8;

/**
 * Schwacher Fund (#1794): der Name am Ende eines zusammengesetzten Worts am Zeilenanfang oder nach „Betreff:“
 * („Geburtsurkunde“), sonst als eigenes Wort in einer kurzen Zeile bzw. Spalte (höchstens `KURZ_WOERTER` Wörter, durch
 * mindestens drei Leerzeichen getrennt wie bei pdftotext -layout). Wie bei der Überschrift nie im fortgesetzten Satz und
 * nie in einer Zeile mit Betrag am Ende (`wieUeberschrift`).
 */
function schwacherFund(kopf: string, n: string, vor: string): { i: number; wort: string } | null {
  let best: { i: number; wort: string } | null = null;
  const zusammen = new RegExp(
    `(^[ \\t]*${vor}|(?:betreff|betr\\.|subject|re)\\s*:\\s*)(\\p{L}{3,}${esc(n)}(?:en|e|n|s)?)(?![\\p{L}\\p{N}])`,
    'gimu',
  );
  for (const m of kopf.matchAll(zusammen)) {
    const i = m.index + m[1].length;
    // „…abrechnung“ ist keine Rechnung (Gehalts-, Jahres-, Zinsabrechnung); „Kundenkonto:“ ist ein Feldname, kein Titel.
    if (abgeleitet(m[2], n) || feldname(kopf, i + m[2].length)) continue;
    if (m[1].includes(':') || wieUeberschrift(kopf, i)) {
      best = { i, wort: m[2] };
      break;
    }
  }
  const wort = new RegExp(`(?<![\\p{L}\\p{N}])${esc(n)}(?:en|e|n|s)?(?![\\p{L}\\p{N}])`, 'iu');
  let pos = 0;
  for (const zeile of kopf.split('\n')) {
    if (best && pos > best.i) break;
    for (const z of zeile.matchAll(/\S+(?:[ \t]{1,2}\S+)*/g)) {
      if (z[0].split(/\s+/).length > KURZ_WOERTER || /[,;-]$/.test(z[0])) continue;
      const f = wort.exec(z[0]);
      const i = pos + z.index + (f?.index ?? 0);
      if (f && (!best || i < best.i) && !feldname(kopf, i + f[0].length) && wieUeberschrift(kopf, i)) {
        best = { i, wort: f[0] };
        break;
      }
    }
    pos += zeile.length + 1;
  }
  return best;
}

/**
 * Der Teil vor dem Namen macht ein anderes Wort daraus (#1794): „Ab|rechnung“ ist keine Rechnung (Gehalts-, Jahres-,
 * Zinsabrechnung). `wort` ist der ganze Fund, `n` der Name.
 */
function abgeleitet(wort: string, n: string): boolean {
  const i = wort.toLocaleLowerCase('de-DE').lastIndexOf(n.toLocaleLowerCase('de-DE'));
  return i > 0 && /ab$/iu.test(wort.slice(0, i));
}

/** Folgt auf das Wort ein Doppelpunkt („Kundenkonto: 98765“), ist es ein Feldname, keine Überschrift (#1794). */
function feldname(kopf: string, ende: number): boolean {
  return /^[ \t]*:/u.test(kopf.slice(ende, ende + 8));
}

/** Die früheste Stelle, an der `n` als Überschrift steht (Zeilenanfang oder nach „Betreff:“). */
function ersterFund(
  kopf: string,
  n: string,
  vor: string,
  { streng = false, ihr = false }: { streng?: boolean; ihr?: boolean } = {},
): { i: number; wort: string } | null {
  const re = new RegExp(
    `(^[ \\t]*${vor}(${IHR})?|(?:betreff|betr\\.|subject|re)\\s*:\\s*(${IHR})?)(${esc(n)}(?:en|e|n|s)?)(?![\\p{L}\\p{N}])`,
    'gimu',
  );
  for (let m = re.exec(kopf); m; m = re.exec(kopf)) {
    const i = m.index + m[1].length;
    // „Ihre Jahresabrechnung Erdgas“ (#2012): mit „Ihr“ davor nur eine Dokumentart und nur als kurze Zeile, nicht als Satz
    // („Ihr Vertrag endet am …“). Der Name des Typs allein zählt so nie: „Ihr Vertrag WV-1043“ steht auf jeder Rechnung.
    if ((m[2] || m[3]) && (!ihr || !kurzeZeile(kopf, i))) {
      re.lastIndex = m.index + 1;
      continue;
    }
    if ((i < TYP_FUND_ZEICHEN && !streng) || m[1].includes(':') || wieUeberschrift(kopf, i)) return { i, wort: m[4] };
    re.lastIndex = m.index + 1;
  }
  return null;
}

/** „Ihr“, „Ihre“, „Unsere“ … vor einer Dokumentart als Überschrift (#2012): „Ihre Jahresabrechnung Erdgas“, „Ihr Versicherungsbeitrag 2026“. */
const IHR = '(?:ihre?[nmrs]?|unsere?[nmrs]?|your|our)\\s+';
/** So viele Wörter hat eine Überschrift mit „Ihre“ davor höchstens. */
const IHR_WOERTER = 6;
/** Mit einem dieser Hilfsverben ist die Zeile ein Satz, keine Überschrift („Ihr Freistellungsauftrag wurde angepasst“). */
const HILFSVERB =
  /\s(?:wurde|wurden|wird|werden|ist|sind|war|waren|hat|haben|hatte|kann|können|muss|müssen|has|have|was|were|is|are)(?:\s|$)/iu;

/**
 * Ist die Zeile ab `i` (bzw. die Spalte, durch mindestens drei Leerzeichen getrennt) kurz wie eine Überschrift (#2012)?
 * Höchstens `IHR_WOERTER` Wörter ab dem Zeilenanfang, kein Satzzeichen am Ende und kein Hilfsverb – „Ihre
 * Jahresabrechnung Erdgas“ ja, „Ihr Vertrag verlängert sich um ein Jahr.“ und „Ihr Auftrag wurde angepasst“ nicht.
 */
function kurzeZeile(kopf: string, i: number): boolean {
  const anfang = kopf.lastIndexOf('\n', i - 1) + 1;
  const ende = kopf.indexOf('\n', i);
  const zeile = kopf
    .slice(anfang, ende < 0 ? kopf.length : ende)
    .split(/ {3,}|\t/)[0]
    .trim();
  return zeile.split(/\s+/).length <= IHR_WOERTER && !/[.,;!?]$/u.test(zeile) && !HILFSVERB.test(zeile);
}

/**
 * Hinter den ersten `TYP_FUND_ZEICHEN` Zeichen (#1713) steht mehr Fließtext und mehr Tabelle als oben im Brief. Dort zählt
 * ein Name am Zeilenanfang nur, wenn die Zeile davor keinen Satz fortsetzt („… nicht Bestandteil dieser⏎Rechnung.“) und
 * die Zeile nicht mit einem Betrag endet (Tabellenzeile „Fahrzeug und Ausstattung   29.450,00 €“). Davor bleibt alles
 * wie bisher.
 */
function wieUeberschrift(kopf: string, i: number): boolean {
  const anfang = kopf.lastIndexOf('\n', i - 1) + 1;
  const ende = kopf.indexOf('\n', i);
  if (/\d,\d{2}[ \t]*(?:€|EUR)?[ \t]*$/iu.test(kopf.slice(anfang, ende < 0 ? kopf.length : ende))) return false;
  const davor = kopf.slice(kopf.lastIndexOf('\n', anfang - 2) + 1, Math.max(0, anfang - 1)).trim();
  // Fließtext: lange Zeile ohne Spaltenlücke, die mit kleinem Buchstaben, Komma oder Bindestrich endet.
  return !(davor.length >= 40 && !/\S {3,}\S/.test(davor) && /[\p{Ll},;-]$/u.test(davor));
}
