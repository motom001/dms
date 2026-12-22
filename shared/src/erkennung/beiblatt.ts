/**
 * Beiblätter (#2188): Geschäftsbedingungen, Widerrufsbelehrung, Datenschutzhinweise, Erläuterungen, Preislisten oder die
 * Rückseite eines Kontoauszugs hängen an vielen Briefen. Sie nennen Wörter wie „Sicherheitsprüfung“, „Kündigungsfrist“
 * oder Beträge, die nicht zu diesem Brief gehören. Ablago erkennt solche Seiten an ihrer Überschrift, vielen §, einer
 * Fußzeile „Stand …“ und „Seite 1 von 1“ mitten im Dokument – und sucht dort nur, wenn der Rest nichts liefert.
 *
 * Nie ein Beiblatt: die erste Seite (dort steht der Brief) und eine Rechtsbehelfsbelehrung (sie nennt eine Frist).
 * Reine Funktionen über den Volltext mit Seitenvorschub.
 */

import { type Angaben, findeAngaben } from './angaben';

/** Seitenvorschub wie `SEITENVORSCHUB` in seitensprachen.ts (hier ohne Import, wie in abgleich.ts). */
const SEITE = '\f';
/** Überschriften von Beiblättern, in den ersten Zeilen einer Seite. */
const UEBERSCHRIFT =
  /(?<![\p{L}])(?:Allgemeine\s+(?:Geschäfts|Versicherungs|Vertrags|Liefer)?bedingungen|AGB|Besondere\s+Bedingungen|Widerrufsbelehrung|Widerrufsrecht|Muster-Widerrufsformular|Datenschutz(?:hinweise|information(?:en)?|erklärung)|Hinweise\s+zum\s+Datenschutz|Informationen?\s+(?:nach|gemäß)\s+Art\.?\s*1[34]|(?:Allgemeine\s+)?Erläuterungen|Produktinformationsblatt|Merkblatt|Preis(?:liste|-?\s+und\s+Leistungsverzeichnis|aushang)|Kleingedruckte?s?)(?![\p{L}])/iu;
/** Fußzeile mit Stand („Stand: 01/2026“, „Stand Januar 2026“, „Stand 01.01.2026“). */
const STAND = /(?<![\p{L}])Stand\s*:?\s*(?:\d{1,2}[./]\s?\d{4}|\d{1,2}\.\d{1,2}\.\d{2,4}|\p{L}+\s+\d{4})/u;
/** Rechtsbehelfsbelehrung: nennt eine Frist – nie ein Beiblatt. */
const AUSNAHME = /Rechtsbehelfsbelehrung|Rechtsmittelbelehrung/i;
/** So viele Zeilen oben auf der Seite zählen für die Überschrift. */
const KOPFZEILEN = 6;
/** Ab so vielen Punkten ist eine Seite ein Beiblatt. */
const AB = 2;

/** Ein Beiblatt: Seite (ab 1) und das Merkmal, an dem Ablago es erkannt hat. */
export interface Beiblatt {
  seite: number;
  grund: string;
}

/** Punkte und erster Grund einer Seite. */
function bewerte(seite: string): { punkte: number; grund: string } {
  if (AUSNAHME.test(seite)) return { punkte: 0, grund: '' };
  const kopf = seite
    .split('\n')
    .filter((z) => z.trim())
    .slice(0, KOPFZEILEN)
    .join('\n');
  const gruende: string[] = [];
  let punkte = 0;
  const u = UEBERSCHRIFT.exec(kopf);
  if (u) {
    punkte += 2;
    gruende.push(u[0].replace(/\s+/g, ' '));
  }
  const paragraphen = (seite.match(/§/g) ?? []).length;
  if (paragraphen >= 3) {
    punkte += paragraphen >= 8 ? 2 : 1;
    gruende.push(`${paragraphen} × §`);
  }
  const stand = STAND.exec(seite);
  if (stand) {
    punkte += 1;
    gruende.push(stand[0]);
  }
  if (/Seite\s+1\s+von\s+1(?!\d)/i.test(seite)) {
    punkte += 1;
    gruende.push('Seite 1 von 1');
  }
  return { punkte, grund: gruende[0] ?? '' };
}

/** Die Beiblätter eines Texts mit Seitenvorschub (#2188); die erste Seite ist nie eins. */
export function beiblaetter(text: string): Beiblatt[] {
  const seiten = text.split(SEITE);
  if (seiten.length < 2) return [];
  return seiten.flatMap((s, i) => {
    if (i === 0) return [];
    const b = bewerte(s);
    return b.punkte >= AB ? [{ seite: i + 1, grund: b.grund }] : [];
  });
}

/** Nur die Seiten der Beiblätter, null ohne – so steht es am Dokument (#2231, Spalte `beiblaetter`). */
export function beiblattSeiten(text: string | null | undefined): number[] | null {
  const b = beiblaetter(text ?? '');
  return b.length ? b.map((x) => x.seite) : null;
}

/** Der Text ohne die Beiblätter: ihre Seiten leer, die Seitenvorschübe bleiben – so stimmen die Seitenzahlen weiter. */
export function ohneBeiblaetter(text: string, b: readonly Beiblatt[]): string {
  if (!b.length) return text;
  const weg = new Set(b.map((x) => x.seite));
  return text
    .split(SEITE)
    .map((s, i) => (weg.has(i + 1) ? '' : s))
    .join(SEITE);
}

/** Seite (ab 1), auf der eine Fundstelle steht; null, wenn sie nicht im Text steht. */
export function seiteVon(text: string, fundstelle: string): number | null {
  const kern = fundstelle.replace(/^…\s*|\s*…$/g, '').trim();
  if (!kern) return null;
  const i = text.indexOf(kern);
  return i < 0 ? null : text.slice(0, i).split(SEITE).length;
}

/**
 * Angaben (Datum, Betrag, Nummern, Briefkopf …) ohne die Beiblätter (#2188); was dort fehlt, ergänzen die Beiblätter
 * – Datum und Betrag dann höchstens „unsicher“.
 */
export function angabenOhneBeiblaetter(text: string, opt: Parameters<typeof findeAngaben>[1] = {}): Angaben {
  const bb = beiblaetter(text);
  if (!bb.length) return findeAngaben(text, opt);
  const a = findeAngaben(ohneBeiblaetter(text, bb), opt);
  const voll = findeAngaben(text, opt);
  const unsicher = <T extends { sicherheit: string }>(x: T | null): T | null => (x ? { ...x, sicherheit: 'niedrig' } : null);
  return { ...a, datum: a.datum ?? unsicher(voll.datum), betrag: a.betrag ?? unsicher(voll.betrag) };
}
