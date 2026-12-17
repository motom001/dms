/**
 * Fundort (#1716): Wo eine Angabe auf dem Papier steht. Das Datum des Schreibens und Nummern stehen meist oben auf der
 * ersten Seite, der Betrag unten auf der letzten, eine Auswahl (Art, Tarif) auf der ersten. Ein Treffer in der Fußzeile
 * oder unter „Erläuterungen“, „Hinweise“ oder in Bedingungen meint selten die Angabe selbst.
 *
 * Der Fundort ist eine Rangfolge, kein Filter: Er entscheidet nur zwischen Treffern, die sonst gleich gut wären, und
 * wertet Treffer im Kleingedruckten ab. Die Lage kommt aus dem Text: Seiten trennt der Seitenvorschub, die Höhe auf der
 * Seite ist die Zeile unter allen nicht leeren Zeilen der Seite – so für die Textebene eines PDFs wie für die
 * Texterkennung, ohne Rahmen. Ein Paket kann den Fundort je Feld setzen (`erkennung.fundort`).
 */
import type { Erkennungsart } from '../model/basis';

/** Wo eine Angabe zuerst gesucht wird. `ueberall`: ohne Vorzug und ohne Abwertung. */
export const FUNDORTE = ['kopf', 'ende', 'erste', 'ueberall'] as const;
export type Fundort = (typeof FUNDORTE)[number];

/** Ohne Angabe am Feld: je Art der Erkennung. */
export const FUNDORT_STANDARD: Partial<Record<Erkennungsart, Fundort>> = {
  datum: 'kopf',
  nummer: 'kopf',
  betrag: 'ende',
  auswahl: 'erste',
};

/** Die Lage einer Stelle: Seite (ab 1), Zahl der Seiten, Höhe auf der Seite (0 oben … 1 unten), Kleingedrucktes. */
export interface Lage {
  seite: number;
  seiten: number;
  y: number;
  /** In der Fußzeile: unter den letzten Zeilen einer Seite mit genug Zeilen. */
  fuss: boolean;
  /** Unter einer Überschrift wie „Erläuterungen“, „Hinweise“ oder „Allgemeine Geschäftsbedingungen“ auf derselben Seite. */
  erlaeuterung: boolean;
}

/** So viele letzte Zeilen einer Seite gelten als Fußzeile – nur auf Seiten mit wenigstens FUSS_AB Zeilen. */
const FUSS_ZEILEN = 4;
const FUSS_AB = 20;
/** Überschriften, unter denen Erläuterungen und Kleingedrucktes stehen – allein auf ihrer Zeile. */
const ERLAEUTERUNG =
  /^[ \t]*(?:\d+\.?[ \t]+)?(?:Erläuterungen?|Hinweise?|Wichtige[ \t]+Hinweise|Allgemeine[ \t]+(?:Geschäfts|Versicherungs|Vertrags|Liefer)bedingungen|AGB|Rechtsbehelfsbelehrung|Widerrufsbelehrung|Datenschutz(?:hinweise|information(?:en)?)?|Informationen[ \t]+zu[ \t].{3,40}|Kleingedrucktes|Fußnoten?)[ \t]*:?[ \t]*$/imu;

/** Lage jeder Stelle eines Texts – einmal gerechnet, dann je Stelle nachgeschlagen. */
export function seitenlage(text: string): (i: number) => Lage {
  const seiten = text.split('\f');
  const zeilen: Array<{ a: number; e: number; seite: number; nr: number; von: number; erl: boolean }> = [];
  let a = 0;
  let erl = false;
  seiten.forEach((s, si) => {
    const roh = s.split('\n');
    const voll = roh.filter((z) => z.trim()).length;
    let nr = 0;
    // Erläuterungen gelten bis zum Ende ihrer Seite.
    erl = false;
    for (const z of roh) {
      if (z.trim()) {
        if (ERLAEUTERUNG.test(z)) erl = true;
        nr++;
      }
      zeilen.push({ a, e: a + z.length, seite: si + 1, nr, von: voll, erl });
      a += z.length + 1;
    }
  });
  return (i: number) => {
    let lo = 0;
    let hi = zeilen.length - 1;
    while (lo < hi) {
      const m = (lo + hi + 1) >> 1;
      if (zeilen[m].a <= i) lo = m;
      else hi = m - 1;
    }
    const z = zeilen[lo] ?? { seite: 1, nr: 1, von: 1, erl: false };
    return {
      seite: z.seite,
      seiten: seiten.length,
      y: z.von > 1 ? (z.nr - 1) / (z.von - 1) : 0,
      fuss: z.von >= FUSS_AB && z.nr > z.von - FUSS_ZEILEN,
      erlaeuterung: z.erl,
    };
  };
}

/**
 * Punkte für den Fundort: bis +0,5 am bevorzugten Ort, −1 im Kleingedruckten (Fußzeile, Erläuterungen). Klein genug,
 * dass eine passende Bezeichnung („Gesamtbetrag“, „Rechnungsdatum“) immer vorgeht.
 */
export function fundortPunkte(l: Lage, f: Fundort | undefined): number {
  if (!f || f === 'ueberall') return 0;
  if (l.fuss || l.erlaeuterung) return -1;
  switch (f) {
    case 'kopf':
      return l.seite === 1 ? (l.y <= 0.4 ? 0.5 : 0.25) : 0;
    case 'ende':
      return l.seite === l.seiten ? (l.y >= 0.5 ? 0.5 : 0.25) : 0;
    case 'erste':
      return l.seite === 1 ? 0.5 : 0;
  }
}

/** Fundort eines Felds: aus dem Paket, sonst je Art der Erkennung. */
export const fundortVon = (f: { erkennung?: { fundort?: Fundort } | null }, art: Erkennungsart): Fundort | undefined =>
  f.erkennung?.fundort ?? FUNDORT_STANDARD[art];
