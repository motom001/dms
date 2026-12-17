/**
 * Erkennung nach Feldkennung (#1717): Amtliche Formulare wie Zulassungsbescheinigung Teil I/II oder CoC tragen kurze
 * Kennungen vor ihren Feldern (`B`, `2.1`, `K`, `P.2/P.4`, beim CoC `0.2`). Ein Feld nennt seine Kennung
 * (`erkennung.kennung`), und die Erkennung nimmt den Wert rechts neben oder unter ihr.
 *
 * Gearbeitet wird mit dem Text in Zeilen, wie ihn die Textebene (`pdftotext -layout`) bzw. die Texterkennung liefert:
 * Die Spalten bleiben über Leerzeichen erhalten. Im Raster steht die Kennung klein oben im Kästchen, der Wert darunter –
 * im Text also eine Zeile mit Kennungen und darunter eine Zeile mit den Werten an denselben Spalten. Kurze Kennungen wie
 * „K“ sind nur im Zusammenhang eindeutig: Die Erkennung nutzt sie nur für den Mappentyp, der schon feststeht.
 */
import { ausschnitt } from './angaben';

/** Ab dieser Version kennt Ablago `erkennung.kennung` und `abgleich` (#1717); ältere übergehen beides. */
export const DMS_KENNUNG_AB = '0.355.0';
/** Höchstens so viele Kennungen je Feld (Alternativen, etwa ältere und neuere Nummerierung beim CoC). */
export const KENNUNGEN_MAX = 5;
/** Eine Kennung: kurz, ohne Leerzeichen („K“, „2.1“, „P.2/P.4“, „C.1.3“, „0.2.1“). */
export const KENNUNG = /^[\p{L}\p{N}][\p{L}\p{N}./*-]{0,11}$/u;
/** Höchstens dieser Teil eines zusammengesetzten Werts („85/6000“: 1 = Leistung, 2 = Drehzahl). */
export const KENNUNG_TEIL_MAX = 9;

/**
 * So sieht eine amtliche Kennung aus, auch wenn das Paket sie nicht nennt: ein Großbuchstabe, ggf. mit Nummer („D.1“,
 * „P.2/P.4“). Kennungen aus Ziffern („15.1“) sehen aus wie Werte („06.23“) und zählen nur, wenn ein Feld sie nennt.
 */
const KENNUNGSFORM = /^\p{Lu}(?:\.\d{1,2}[a-z]?)*(?:\/\p{Lu}(?:\.\d{1,2}[a-z]?)*)?$/u;
/** Kennung aus Ziffern („12“, „15.1“, „0.2.1“) – nur in einer Reihe mit anderen Kennungen. */
const ZAHLKENNUNG = /^\d{1,2}(?:\.\d{1,2}[a-z]?)*$/;
/** Ohne Wert: leer, Strich oder Sternchen. */
const PLATZHALTER = /^[-–—*]+$/;
/** So weit reicht ein Kästchen nach rechts, wenn in derselben Zeile keine weitere Kennung folgt. */
const BREITE = 45;
/** So viele Zeilen unter der Kennung sucht die Erkennung nach dem Wert. */
const ZEILEN_DARUNTER = 4;

interface Zeile {
  text: string;
  ab: number;
  marken: Marke[];
  /** Anteil der Kennungen an allen Wörtern: ab 0,5 ist es eine Zeile mit Kennungen, keine mit Werten. */
  kennungen: number;
}
interface Marke {
  roh: string;
  wort: string;
  spalte: number;
  ende: number;
  kennung: boolean;
}

/** Wort ohne Klammern und Doppelpunkt: „(2.1)“ → „2.1“, „B:“ → „B“. */
const bloss = (w: string) => w.replace(/^\(+/, '').replace(/[):]+$/, '');

function zeilenVon(text: string, bekannt: ReadonlySet<string>): Zeile[] {
  const z: Zeile[] = [];
  let ab = 0;
  for (const roh of text.split('\n')) {
    const marken = [...roh.matchAll(/\S+/g)].map((m) => {
      const wort = bloss(m[0]);
      return { roh: m[0], wort, spalte: m.index!, ende: m.index! + m[0].length, kennung: bekannt.has(wort) || KENNUNGSFORM.test(wort) };
    });
    // In einer Reihe von Kennungen („D.1   12   13   Q“) sind auch kurze Zahlen Kennungen, die kein Feld nennt.
    const erste = marken.findIndex((m) => m.kennung);
    const rest = erste < 0 ? [] : marken.slice(erste);
    if (rest.length && rest.filter((m) => m.kennung).length / rest.length >= 0.5)
      for (const m of rest) if (ZAHLKENNUNG.test(m.wort)) m.kennung = true;
    const n = marken.filter((m) => m.kennung).length;
    z.push({ text: roh, ab, marken, kennungen: marken.length ? n / marken.length : 0 });
    ab += roh.length + 1;
  }
  return z;
}

/** Abschnitte einer Zeile: Text zwischen Lücken aus mindestens zwei Leerzeichen, mit Spalte. */
function abschnitte(zeile: string): Array<{ text: string; spalte: number }> {
  return [...zeile.matchAll(/\S+(?: \S+)*/g)].map((m) => ({ text: m[0], spalte: m.index! }));
}

/** Teil eines zusammengesetzten Werts (ab 1): getrennt an „/“, sonst an Leerzeichen; „KCA00012 4“, Teil 1 → „KCA00012“. */
export function teilVon(wert: string, teil: number | undefined): string {
  if (!teil) return wert;
  const teile = (wert.includes('/') ? wert.split('/') : wert.split(/\s+/)).map((x) => x.trim()).filter(Boolean);
  return teile[teil - 1] ?? '';
}

export interface KennungFund {
  wert: string;
  fundstelle: string;
}

/**
 * Wert hinter bzw. unter einer der `kennungen`. `bekannt`: alle Kennungen des Mappentyps – sie grenzen die Kästchen
 * gegeneinander ab. `passt`: ob ein gelesener Wert zum Feld passt. 'leer' = Kennung gefunden, das Kästchen ist leer
 * (oder nichts darin passt); null = keine Kennung im Text.
 */
export function wertBeiKennung(
  text: string,
  kennungen: readonly string[],
  o: { bekannt?: ReadonlySet<string>; teil?: number; passt?: (wert: string) => boolean } = {},
): KennungFund | 'leer' | null {
  if (!kennungen.length || !text) return null;
  const zeilen = zeilenVon(text, new Set([...(o.bekannt ?? []), ...kennungen]));
  const gesucht = new Set(kennungen);
  // Zuerst Stellen in einer Reihe von Kennungen: „K“ steht auch als Wert in Feld 17.
  const stellen = zeilen
    .flatMap((z, i) => z.marken.filter((m) => gesucht.has(m.wort)).map((m) => ({ i, m, reihe: kennungsAnteil(z, m.spalte) > 0.5 })))
    .sort((a, b) => Number(b.reihe) - Number(a.reihe));
  if (!stellen.length) return null;
  const lauf = { ...o, text };
  for (const s of stellen) {
    const f = wertAn(zeilen, s, lauf);
    // Sicher leer nur an einer Kennung in ihrer Reihe; „Teil I“ im Fließtext sagt nichts über Feld I.
    if (f && (f !== 'leer' || s.reihe)) return f;
  }
  return 'leer';
}

/** Anteil der Kennungen an den Wörtern ab dieser Spalte – links stehen oft Angaben einer anderen Spalte. */
function kennungsAnteil(z: Zeile, ab: number): number {
  const rest = z.marken.filter((x) => x.spalte >= ab - 2);
  return rest.length ? rest.filter((x) => x.kennung).length / rest.length : 0;
}

type Lauf = { text: string; teil?: number; passt?: (wert: string) => boolean };
type Nimm = (zeile: Zeile, roh: string, spalte: number) => KennungFund | 'leer' | null;

/**
 * Wert an einer Fundstelle der Kennung: im Kästchen rechts daneben oder in den Zeilen darunter. 'leer' = das Kästchen
 * ist sicher leer (Strich oder gleich die nächste Reihe von Kennungen); null = hier nichts Passendes.
 */
function wertAn(zeilen: Zeile[], s: { i: number; m: Marke; reihe: boolean }, o: Lauf): KennungFund | 'leer' | null {
  const { i, m } = s;
  const z = zeilen[i];
  const naechste = z.marken.find((x) => x.spalte > m.spalte && x.kennung && z.kennungen >= 0.5);
  const bis = Math.min(naechste?.spalte ?? Infinity, m.ende + BREITE);
  // Ohne Kästchen rechts daneben reicht ein Wert bis zum Ende seines Abschnitts (Feld 22, Bemerkungen).
  const ende = naechste ? bis : Infinity;
  const nimm: Nimm = (zeile, roh, spalte) => {
    const wert = teilVon(roh.trim(), o.teil);
    if (!wert || PLATZHALTER.test(roh.trim())) return 'leer';
    if (o.passt && !o.passt(wert)) return null;
    const pos = zeile.ab + spalte + Math.max(0, roh.indexOf(wert));
    return { wert, fundstelle: ausschnitt(o.text, pos, wert.length) };
  };
  // Daneben: bis zur nächsten Lücke. Nach einem Doppelpunkt gilt nur, was danach kommt („I Datum: 09.03.2022“).
  const rechts = z.text.slice(m.ende, bis).split(/ {3,}/)[0];
  const doppelpunkt = m.roh.endsWith(':') ? 0 : rechts.lastIndexOf(':') + 1;
  const nachDp = rechts.slice(doppelpunkt);
  const mitDp = doppelpunkt > 0 || m.roh.endsWith(':');
  const daneben = nachDp.trim() ? nimm(z, nachDp, m.ende + doppelpunkt) : null;
  if (daneben && typeof daneben === 'object') {
    // Mit Doppelpunkt gilt der Wert daneben. Ohne nur in einer Reihe von Kennungen und mit Ziffer – sonst ist es die
    // Beschreibung („A Amtliches Kennzeichen“) oder die Kennung selbst ein Wert („K 1846203“: Feld 17 und 16).
    if (mitDp || (s.reihe && /\d/.test(daneben.wert))) return daneben;
  } else if (mitDp) return daneben;
  return darunter(zeilen, i, { von: m.spalte, bis, ende }, nimm);
}

function darunter(zeilen: Zeile[], i: number, { von, bis, ende }: { von: number; bis: number; ende: number }, nimm: Nimm) {
  for (const z of zeilen.slice(i + 1, i + 1 + ZEILEN_DARUNTER)) {
    const im = abschnitte(z.text).filter((a) => a.spalte >= von - 2 && a.spalte < bis);
    if (!im.length) continue;
    // Die nächste Reihe von Kennungen: Das Kästchen war leer.
    const a = im[0];
    if (reiheVonKennungen(z, von, bis) || beginntMitKennung(z, a)) return 'leer';
    return nimm(z, z.text.slice(a.spalte, Math.min(ende, a.spalte + a.text.length)), a.spalte);
  }
  return null;
}

/**
 * Ist der Abschnitt das nächste Feld mit Beschreibung („C.1.3 Anschrift“)? Kennung mit Buchstaben oder Punkt, danach nur
 * Wörter ohne Ziffern. Ein Wert wie „K“, „K 1846203“ oder „O.1: 1500 BIS 12 %“ (Feld 22) bleibt ein Wert.
 */
function beginntMitKennung(z: Zeile, a: { text: string; spalte: number }): boolean {
  const m = z.marken.find((x) => x.spalte === a.spalte);
  if (!m?.kennung || m.roh.endsWith(':') || !(KENNUNGSFORM.test(m.wort) || m.wort.includes('.'))) return false;
  const rest = a.text.slice(m.roh.length).trim();
  return !!rest && !/\d/.test(rest);
}

/**
 * Beginnt hier die nächste Reihe von Kennungen? Ab der Spalte mehr Kennungen als Werte, und im Kästchen eine Kennung
 * mit Buchstaben oder Punkt („V.7“, „15.1“) oder mehrere Kennungen. Eine einzelne Zahl („6“) kann auch ein Wert sein,
 * ebenso „K“ vor einer Nummer („K 1846203“: Feld 17 und 16).
 */
function reiheVonKennungen(z: Zeile, von: number, bis: number): boolean {
  const im = z.marken.filter((x) => x.kennung && x.spalte >= von - 2 && x.spalte < bis);
  if (!im.length || kennungsAnteil(z, von) <= 0.5) return false;
  return (
    im.some((x) => KENNUNGSFORM.test(x.wort) || x.wort.includes('.')) ||
    z.marken.filter((x) => x.kennung && x.spalte >= von - 2).length >= 2
  );
}

/** Kennungen am Feld lesen (Werkbank, API, Paket): Text oder Liste, getrimmt, gültig, ohne Doppelte. */
export function liesKennungen(v: unknown): string[] {
  const roh = typeof v === 'string' ? [v] : Array.isArray(v) ? v : [];
  const erg: string[] = [];
  for (const x of roh) {
    const k = typeof x === 'string' ? x.trim() : '';
    if (KENNUNG.test(k) && !erg.includes(k)) erg.push(k);
    if (erg.length >= KENNUNGEN_MAX) break;
  }
  return erg;
}
