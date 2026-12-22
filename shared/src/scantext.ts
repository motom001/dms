/**
 * Güte einer Textebene (#2335): Viele Scanner schreiben ihren eigenen Text ins PDF, und der ist oft schlecht – „lhre“
 * statt „Ihre“, zerrissene Wörter („Renteni nformation“), Zeichensalat aus Rand, Briefkopf und Strichcode. Dieses Modul
 * misst das je Seite allein am Text, ohne Wörterbuch, Sprachmodell oder Netz. Ob die Seite überhaupt ein Scan ist, prüft
 * der Aufrufer; Text aus Programmen wird nie danach beurteilt.
 */
import type { Dokument } from './model';
import { erkenneSprache, schriftVon } from './textsprache';
import { volltextHerkunft } from './volltext';

export interface Textguete {
  /** Wörter mit mindestens zwei Buchstaben. */
  woerter: number;
  /** Lesefehler: Verwechslungen (l/I, 0/O, 1/l), zerrissene Wörter, Zeichensalat; „lhre“ zählt doppelt. */
  fehler: number;
}

/** Kleines l statt großem I am Wortanfang: So beginnt kein deutsches oder englisches Wort. */
const L_STATT_I = /^(l[hnm]\p{Ll}{1,}|lch|lst|lBAN|lNHALT|lT)$/u;
/** Ziffer mitten in Kleinbuchstaben: „Vers1cherung“, „K0nto“. */
const ZIFFER_IM_WORT = /\p{L}*\p{Ll}[01]\p{Ll}{2,}/u;
/** Mit diesen zwei Mitlauten kann ein deutsches oder englisches Wort beginnen; mit anderen ist es ein abgerissener Rest. */
const ANFANG = new Set(
  (
    'bl br ch cl cr cy dr dw dy fl fr fj gh gl gm gn gr gy hy kh kl kn kr kw ky ly my ny ph pf phy pl pn pr ps pt py qu rh ry sc sch sh sk sl sm sn sp sq sr st sv sw sy sz ' +
    'th tr ts tw ty vl vr wh wr xy zl zw zy'
  ).split(' '),
);
const MITLAUTE = /^[bcdfghjklmnpqrstvwxz]{2}/;
/** Übliche Abkürzungen ohne Selbstlaut am Anfang – kein Lesefehler. */
const ABKUERZUNG =
  /^(bzgl|bzw|ggfs?|gem|gez|vgl|lfd|mtl|tgl|zzgl|zzt|bspw|jhrl|rspk|gmbh|html|https?|www|sms|xml|pdf|stck|std|str|nr|tsd|mwst|ltd|mr|mrs|dr|fwd|cts|pcs|hrsg|bvgl|mfg)$/;
/** Zeichen, die in Briefen vorkommen; alles andere ist Salat. */
const SALAT = /[^\p{L}\p{M}\p{N}\p{Sc}\s.,;:!?()[\]/\\\-–—−‐‑'’‘‚´`"„“”«»‹›&@+*=%‰§°º²³#<>_…•·●○▪■□☐☑☒✓✔✗→←↑↓©®™×½¼¾|{}~^\u00ad]/u;
/** Kurzes Stück, das nur aus Satz- und Sonderzeichen besteht, darunter solche, die nie allein stehen: „~|·“, „}_“. */
const NUR_ZEICHEN = /^(?=.*[\\^~{}|_<>`´])[^\p{L}\p{N}]{2,}$/u;
/** Linien und Tabellenränder: „____“, „|---|“. */
const LINIE = /^(?:(.)\1+|[|:+-]+)$/u;

const zerrissen = (wort: string) => {
  const w = wort.toLowerCase();
  return w.length >= 4 && wort === w && MITLAUTE.test(w) && !ANFANG.has(w.slice(0, 2)) && !ABKUERZUNG.test(w);
};

/**
 * So viele Lesefehler braucht eine Seite mindestens: Einer allein kann ein Eigenname oder Kürzel sein. „lhre“ gibt es
 * nicht und zählt deshalb gleich so viel.
 */
const FEHLER_MIN = 2;

/** Güte eines Seitentexts. Nur Text in lateinischer Schrift lässt sich beurteilen; sonst null. */
export function textguete(text: string): Textguete | null {
  if (schriftVon(text) !== 'latein') return null;
  const sprache = erkenneSprache(text)?.sprache;
  // Wortanfänge anderer Sprachen (z. B. Polnisch „wszystko“) kennt die Prüfung nicht: Dort zählt nur der Zeichensalat.
  const bekannt = !sprache || sprache === 'deu' || sprache === 'eng';
  let woerter = 0;
  let fehler = 0;
  for (const stueck of text.split(/\s+/)) {
    if (!stueck) continue;
    if (SALAT.test(stueck) || (NUR_ZEICHEN.test(stueck) && !LINIE.test(stueck))) {
      fehler++;
      continue;
    }
    // Adressen, Dateinamen und Kennungen sind keine Wörter.
    if (/[@/\\_]|\p{L}\.\p{L}/u.test(stueck)) continue;
    const wort = stueck.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
    if (!/\p{L}{2}/u.test(wort)) continue;
    woerter++;
    if (!bekannt) continue;
    if (L_STATT_I.test(wort)) fehler += FEHLER_MIN;
    else if (ZIFFER_IM_WORT.test(wort) || zerrissen(wort)) fehler++;
  }
  return { woerter, fehler };
}

/** Ab diesem Anteil an den Wörtern gilt der Text als schlecht. */
const ANTEIL_MIN = 0.005;

const anteil = (g: Textguete) => g.fehler / Math.max(1, g.woerter);

/** Ist dieser Seitentext schlecht gelesen? */
export function schlechtGelesen(text: string): boolean {
  const g = textguete(text);
  return !!g && g.fehler >= FEHLER_MIN && anteil(g) >= ANTEIL_MIN;
}

/** Der bessere zweier Texte derselben Seite: der neue, außer er ist schlechter gelesen oder nur ein Bruchstück. */
export function bessererText(alt: string, neu: string): 'alt' | 'neu' {
  const a = textguete(alt);
  const n = textguete(neu);
  if (!a) return 'neu';
  if (!n || n.woerter < a.woerter / 2) return 'alt';
  return anteil(n) > anteil(a) ? 'alt' : 'neu';
}

/** Text aus der Textebene eines PDFs, der schlecht gelesen ist. Ob die Seite ein Scan ist, prüft erst das Neulesen. */
export const textVomScannerSchlecht = (d: Pick<Dokument, 'mime' | 'ocr'>, text: string) =>
  d.mime === 'application/pdf' && volltextHerkunft(d.ocr)?.art === 'pdf' && schlechtGelesen(text);
