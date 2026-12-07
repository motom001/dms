/**
 * Positionen aus dem Text (#1899): Arzt-, Zahnarzt- und Klinikrechnungen nach GOÄ/GOZ führen je Leistung eine Zeile mit
 * Datum, Ziffer, Leistung, Faktor, Anzahl und Betrag. Ohne E-Rechnung blieben die Positionen leer. Gelesen wird nur, was
 * eindeutig wie eine solche Tabelle aussieht: Jede Zeile braucht Ziffer, Faktor und Betrag; die Tabelle braucht „Faktor“,
 * „GOÄ“ oder „GOZ“ im Text und mindestens zwei Zeilen (oder eine, wenn ihr Betrag der Rechnungsbetrag ist).
 * Ein Datum gilt für die folgenden Zeilen ohne eigenes Datum (so drucken es die Abrechnungsstellen).
 */
import type { ERechnung, ERechnungPosition } from '../erechnung';
import { alleBetraege } from './angaben';

/** Höchstens so viele Positionen (wie bei E-Rechnungen sinnvoll; danach `weiterePositionen`). */
export const TEXT_POSITIONEN_MAX = 100;
/** Summe der Positionen darf so weit vom Betrag abweichen (Rundung je Zeile). */
const TOLERANZ = 0.02;

const DATUM = String.raw`(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})`;
const ZIFFER = String.raw`(?:(GO[ÄAZ]|Nr\.?)\s*)?([A-ZÄ]?\d{1,4}[a-z]?)`;
const FAKTOR = String.raw`(\d,\d{1,4})`;
const BETRAG = String.raw`(-?\d{1,3}(?:\.\d{3})*,\d{2})`;
/** Datum? Ziffer Leistung Anzahl? Faktor Anzahl? Betrag (€)? – Anzahl vor oder hinter dem Faktor, auch als „1x“. */
const ANZAHL = String.raw`(?:(\d{1,3})\s*x?\s+)?`;
const ZEILE = new RegExp(
  String.raw`^\s*(?:${DATUM}\s+)?${ZIFFER}\s+(\S.*?)\s+${ANZAHL}${FAKTOR}\s+(?:x\s*)?${ANZAHL}${BETRAG}\s*(?:€|EUR)?\s*$`,
  'u',
);

/** Zahl in deutscher Schreibweise. */
const zahl = (s: string) => Number(s.replace(/\./g, '').replace(',', '.'));

/** ISO-Datum aus Tag, Monat, Jahr (zweistellig = 20xx); null bei unmöglichem Datum. */
function isoDatum(t: string, m: string, j: string): string | null {
  const jahr = j.length === 2 ? 2000 + Number(j) : Number(j);
  const d = new Date(Date.UTC(jahr, Number(m) - 1, Number(t)));
  if (d.getUTCMonth() !== Number(m) - 1 || jahr < 1990 || jahr > 2099) return null;
  return d.toISOString().slice(0, 10);
}

/** Eine Zeile als Position; `datum` ist das Datum der vorigen Zeile. */
function zeileLesen(z: string, datum: string | undefined, ordnungText: string | null): ERechnungPosition | null {
  const m = ZEILE.exec(z);
  if (!m) return null;
  const [, t, mo, j, art, ziffer, leistung, anzahlVor, faktor, anzahlNach, betrag] = m;
  const anzahl = anzahlVor ?? anzahlNach;
  const f = zahl(faktor);
  // Faktor der Gebührenordnung: 0,5 bis 7,0 (Analog- und Schwellenwerte); alles andere ist eine andere Tabelle.
  if (!(f >= 0.5 && f <= 7) || !/\p{L}{3}/u.test(leistung)) return null;
  const menge = anzahl ? Number(anzahl) : 1;
  const gesamt = zahl(betrag);
  if (!menge || !Number.isFinite(gesamt)) return null;
  const d = t ? isoDatum(t, mo, j) : (datum ?? null);
  const ordnung = art && /^GO/i.test(art) ? art.toUpperCase().replace('GOA', 'GOÄ') : /^[A-ZÄ]/.test(ziffer) ? null : ordnungText;
  return {
    beschreibung: leistung.trim(),
    artikelnummer: ordnung ? `${ordnung} ${ziffer}` : ziffer,
    menge,
    einzelpreis: Math.round((gesamt / menge) * 100) / 100,
    gesamt,
    faktor: f,
    ...(d ? { datum: d } : {}),
  };
}

/** Positionen einer GOÄ/GOZ-Rechnung aus dem Text; null, wenn der Text keine solche Tabelle hat. */
export function positionenAusText(text: string): { positionen: ERechnungPosition[]; summe: number; weitere: number } | null {
  if (!/Faktor|(?<!\p{L})GO[ÄZ](?!\p{L})|Steigerungssatz/iu.test(text)) return null;
  const positionen: ERechnungPosition[] = [];
  let datum: string | undefined;
  // Nennt der Text genau eine Gebührenordnung, gilt sie für Ziffern ohne eigene („1“ → „GOÄ 1“).
  const ordnungen = new Set([...text.matchAll(/(?<!\p{L})(GO[ÄZ])(?!\p{L})/gu)].map((m) => m[1]));
  const ordnungText = ordnungen.size === 1 ? [...ordnungen][0] : null;
  for (const z of text.split(/\r?\n/)) {
    const p = zeileLesen(z, datum, ordnungText);
    if (!p) continue;
    datum = p.datum;
    positionen.push(p);
  }
  if (!positionen.length) return null;
  const summe = Math.round(positionen.reduce((s, p) => s + (p.gesamt ?? 0), 0) * 100) / 100;
  // Eine einzelne Zeile nur, wenn ihr Betrag auch als Rechnungsbetrag dasteht (sonst ist es zu wenig Beleg).
  if (positionen.length === 1 && alleBetraege(text).filter((b) => Math.abs(b.wert.betrag - summe) <= TOLERANZ).length < 2) return null;
  const weitere = Math.max(0, positionen.length - TEXT_POSITIONEN_MAX);
  return { positionen: positionen.slice(0, TEXT_POSITIONEN_MAX), summe, weitere };
}

/** Die Positionen als E-Rechnung ohne Kopf – damit sie denselben Weg wie die einer E-Rechnung gehen. */
export function textRechnung(p: { positionen: ERechnungPosition[]; weitere: number }): ERechnung {
  return {
    syntax: 'cii',
    gutschrift: false,
    waehrung: 'EUR',
    verkaeufer: {},
    kaeufer: {},
    positionen: p.positionen,
    ...(p.weitere ? { weiterePositionen: p.weitere } : {}),
  };
}

/** Steht die Summe der Positionen als Betrag im Text? Dann ist sie der Rechnungsbetrag (Plausibilität, #1693). */
export function positionsSumme(text: string): number | null {
  const p = positionenAusText(text);
  if (!p || p.positionen.length < 2) return null;
  return alleBetraege(text).some((b) => Math.abs(b.wert.betrag - p.summe) <= TOLERANZ) ? p.summe : null;
}
