/**
 * Schriften zum Rendern (#1329): PDFs, die ihre Schriften nicht einbetten (oft die Standardschriften Helvetica, Times,
 * Courier und Arial), rendert poppler (`pdftoppm`) mit Ersatzschriften aus dem System. Fehlen die, lässt poppler den
 * Text weg („Couldn't find a font for 'Helvetica'“) – Seitenbilder, Vorschaubilder und die Archivfassung (PDF/A) wären
 * leer. Das Image bringt deshalb freie, metrisch passende Ersatzschriften mit (Liberation, DejaVu).
 *
 * - `pruefeSchriften()`: rendert ein kleines, hier erzeugtes PDF mit nicht eingebetteter Helvetica und Arial und
 *   sieht nach, ob poppler Ersatz fand – Teil der eingebauten Werkzeuge (#1189), Hinweis in der Werkbank.
 * - `merkeSchriftfehler()`: Meldet poppler beim Rendern „Couldn't find a font“, gilt das ebenso (bis „Erneut prüfen“).
 * - `nichtEingebettet()`: Hat ein PDF Schriften, die es nicht einbettet? (`pdffonts`) – für die einmalige Reparatur
 *   des Bestands nach dem Update (`DokumentArchivfassung.schriftNachlauf` in `dokumente/archivfassung.ts`).
 * - `renderKopie()` (#1697): Vor jedem Rendern bekommen nicht eingebettete Schriften, deren Ersatz viel breiter wäre als
 *   das Original, Glyphen in der Breite des Originals (`pdf/ersatzbreiten.ts`) – sonst überdeckt etwa eine breite „1“
 *   den folgenden Punkt. Die Ersatzschriften (Liberation) sucht `ersatzDateien()` mit fontconfig.
 */
import { execFile, werkzeugOrdner, schreibeWerkzeugDatei } from '../prozesse/hintergrund';
import { createHash } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { protokoll } from '../protokoll/protokoll';
import { AUSGABE_KLEIN } from '../grundlagen/grenzen';
import { passeErsatzBreitenAn, type ErsatzDateien, type ErsatzSchnitt } from '../pdf';

// Rendern von Seiten- und Vorschaubildern: im Protokoll beim Modul „vorschau“.
const log = protokoll.modul('vorschau');

/** So meldet poppler eine Schrift, für die es keinen Ersatz findet. */
const SCHRIFT_FEHLT = /Couldn't find a font/i;

/**
 * Kleines PDF mit nicht eingebetteten Standardschriften (eine Seite je Schrift, nur Text, erfundener Inhalt) – von Hand
 * geschrieben, damit die Prüfung keine Datei und keine Bibliothek braucht.
 */
export function probePdf(schriften: readonly string[] = ['Helvetica', 'Arial']): Buffer {
  const objekte: string[] = [];
  const seiten: number[] = [];
  // 1 Katalog, 2 Seitenbaum, danach je Schrift: Schrift, Inhalt, Seite.
  schriften.forEach((s, i) => {
    const f = 3 + i * 3;
    const text = `BT /F1 28 Tf 40 120 Td (Probe ${s} 0123 Ablago) Tj 0 -50 Td (Lena Jonas Markus Petra) Tj ET`;
    objekte[f] = `<< /Type /Font /Subtype /${s === 'Arial' ? 'TrueType' : 'Type1'} /BaseFont /${s} /Encoding /WinAnsiEncoding >>`;
    objekte[f + 1] = `<< /Length ${text.length} >>\nstream\n${text}\nendstream`;
    objekte[f + 2] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 200] /Resources << /Font << /F1 ${f} 0 R >> >> /Contents ${f + 1} 0 R >>`;
    seiten.push(f + 2);
  });
  objekte[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objekte[2] = `<< /Type /Pages /Kids [${seiten.map((n) => `${n} 0 R`).join(' ')}] /Count ${seiten.length} >>`;
  let pdf = '%PDF-1.3\n';
  const lage: number[] = [];
  for (let n = 1; n < objekte.length; n++) {
    lage[n] = pdf.length;
    pdf += `${n} 0 obj\n${objekte[n]}\nendobj\n`;
  }
  const xref = pdf.length;
  pdf += `xref\n0 ${objekte.length}\n0000000000 65535 f \n${lage
    .slice(1)
    .map((l) => `${String(l).padStart(10, '0')} 00000 n \n`)
    .join('')}`;
  pdf += `trailer\n<< /Size ${objekte.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}

/** Beim Rendern gesehen: poppler fand für eine Schrift keinen Ersatz (bis zur nächsten Prüfung). */
let gesehen: string | null = null;

/** Ausgabe von poppler (stderr) nach „Couldn't find a font“ durchsehen; einmal ins Protokoll. Liefert, ob es vorkam. */
export function merkeSchriftfehler(stderr: unknown, wo: string): boolean {
  const text = String(stderr ?? '');
  if (!SCHRIFT_FEHLT.test(text)) return false;
  if (!gesehen)
    log.warn(
      'Für eine Schrift im PDF fehlt der Ersatz: Der Text fehlt in Seiten- und Vorschaubildern. Das offizielle Image bringt die Schriften mit.',
      {
        wo,
        meldung: text
          .split('\n')
          .find((z) => SCHRIFT_FEHLT.test(z))
          ?.trim()
          .slice(0, 200),
      },
    );
  gesehen = wo;
  return true;
}

/** Hat poppler beim Rendern seit der letzten Prüfung eine Schrift vermisst? */
export const schriftfehlerGesehen = () => gesehen !== null;

/**
 * Findet poppler Ersatz für nicht eingebettete Schriften? Rendert `probePdf()` klein; true = ja, false = poppler
 * vermisst eine Schrift, undefined = pdftoppm fehlt (das meldet schon die Prüfung der Werkzeuge). Setzt das beim
 * Rendern Gesehene zurück.
 */
export async function pruefeSchriften(): Promise<boolean | undefined> {
  const dir = await werkzeugOrdner('dms-schriften-');
  try {
    await schreibeWerkzeugDatei(join(dir, 'probe.pdf'), probePdf());
    const stderr = await new Promise<string | null>((ok) => {
      execFile(
        'pdftoppm',
        ['-cropbox', '-r', '20', '-gray', join(dir, 'probe.pdf'), join(dir, 's')],
        { timeout: 20_000, maxBuffer: AUSGABE_KLEIN },
        (e, _o, err) => {
          ok(e && (e as NodeJS.ErrnoException).code === 'ENOENT' ? null : String(err ?? ''));
        },
      );
    });
    if (stderr === null) return undefined;
    gesehen = null;
    return !SCHRIFT_FEHLT.test(stderr);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/**
 * Schriften, die das PDF nicht einbettet (`pdffonts`, Spalte „emb“) – leer, wenn alle eingebettet sind; null, wenn
 * pdffonts fehlt oder das PDF nicht lesbar ist (z. B. mit Passwort geschützt).
 */
export async function nichtEingebettet(pdf: Buffer): Promise<string[] | null> {
  const dir = await werkzeugOrdner('dms-pdffonts-');
  try {
    await schreibeWerkzeugDatei(join(dir, 'datei.pdf'), pdf);
    const aus = await new Promise<string | null>((ok) => {
      execFile('pdffonts', [join(dir, 'datei.pdf')], { timeout: 30_000, maxBuffer: AUSGABE_KLEIN }, (e, out) => ok(e ? null : String(out)));
    });
    return aus === null ? null : leseFontliste(aus);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** Ausgabe von pdffonts: Spaltenbreiten aus der Strichzeile, „emb“ ist die vierte Spalte. Namen ohne Teilmengen-Präfix. */
export function leseFontliste(aus: string): string[] {
  const zeilen = aus.split('\n');
  const strich = zeilen.findIndex((z) => /^-+( -+)+\s*$/.test(z));
  if (strich < 0) return [];
  const spalten: Array<[number, number]> = [];
  for (const m of zeilen[strich].matchAll(/-+/g)) spalten.push([m.index, m.index + m[0].length]);
  if (spalten.length < 4) return [];
  const namen = new Set<string>();
  for (const z of zeilen.slice(strich + 1)) {
    if (!z.trim()) continue;
    const emb = z.slice(spalten[3][0], spalten[3][1]).trim();
    if (emb !== 'no') continue;
    namen.add(
      z
        .slice(spalten[0][0], spalten[0][1])
        .trim()
        .replace(/^[A-Z]{6}\+/, '') || '?',
    );
  }
  return [...namen];
}

/* ---------- Ersatzschriften in der Breite des Originals (#1697) ---------- */

/** fontconfig-Muster je Schnitt: die metrisch passenden Liberation-Schriften aus dem Image. */
const MUSTER: Record<ErsatzSchnitt, string> = {
  'sans-normal': 'Liberation Sans:style=Regular',
  'sans-fett': 'Liberation Sans:style=Bold',
  'sans-kursiv': 'Liberation Sans:style=Italic',
  'sans-fettkursiv': 'Liberation Sans:style=Bold Italic',
  'serif-normal': 'Liberation Serif:style=Regular',
  'serif-fett': 'Liberation Serif:style=Bold',
  'serif-kursiv': 'Liberation Serif:style=Italic',
  'serif-fettkursiv': 'Liberation Serif:style=Bold Italic',
  'mono-normal': 'Liberation Mono:style=Regular',
  'mono-fett': 'Liberation Mono:style=Bold',
  'mono-kursiv': 'Liberation Mono:style=Italic',
  'mono-fettkursiv': 'Liberation Mono:style=Bold Italic',
};

/** Eine Schriftdatei über fc-match; nur TrueType-Dateien der gesuchten Familie, sonst null. */
function fcMatch(muster: string): Promise<string | null> {
  return new Promise((ok) => {
    execFile('fc-match', ['-f', '%{file}\n%{family}', muster], { timeout: 10_000, maxBuffer: AUSGABE_KLEIN }, (e, out) => {
      const [datei, familie] = String(out ?? '').split('\n');
      ok(!e && /\.ttf$/i.test(datei ?? '') && (familie ?? '').includes(muster.split(':')[0]) ? datei : null);
    });
  });
}

let dateien: Promise<ErsatzDateien> | null = null;
/** Die Ersatzschriften je Schnitt, einmal je Prozess gesucht; leer ohne fontconfig oder ohne Liberation. */
export function ersatzDateien(): Promise<ErsatzDateien> {
  dateien ??= Promise.all(
    (Object.entries(MUSTER) as Array<[ErsatzSchnitt, string]>).map(async ([s, m]) => [s, await fcMatch(m)] as const),
  ).then((l) => Object.fromEntries(l.filter(([, d]) => d)) as ErsatzDateien);
  return dateien;
}

/** Größer wird keine Kopie zum Rendern angelegt – große PDFs sind fast immer Scans mit eingebetteten Schriften. */
const KOPIE_MAX_BYTES = 30 * 1024 * 1024;
/** Zuletzt angepasste PDFs (Archivfassung und Texterkennung rendern Seite für Seite). */
const kopien = new Map<string, Promise<Buffer>>();
const KOPIEN_MAX = 4;

/**
 * Das PDF, wie poppler es rendern soll: das Original oder – wenn Ersatzschriften dort zu breit wären – eine Kopie mit
 * Glyphen in der Breite des Originals. Scheitert die Anpassung, bleibt es beim Original.
 */
export function renderKopie(pdf: Buffer): Promise<Buffer> {
  // Ohne Schriften (reine Scans ohne Textebene) gibt es nichts anzupassen.
  if (pdf.length > KOPIE_MAX_BYTES || (!pdf.includes('/Font') && !pdf.includes('/ObjStm'))) return Promise.resolve(pdf);
  const sha = createHash('sha256').update(pdf).digest('hex');
  let p = kopien.get(sha);
  if (!p) {
    p = ersatzDateien()
      .then((d) => (d['sans-normal'] ? passeErsatzBreitenAn(pdf, d) : null))
      .then(
        (r) => {
          if (r?.ausgelassen.length)
            log.info('Ersatzschriften zu breit, aber nicht angepasst: Zeichen ohne passende Glyphe (#1697)', {
              schriften: r.ausgelassen.slice(0, 10),
            });
          if (!r?.pdf) return pdf;
          log.info('Ersatzschriften in der Breite des Originals gezeichnet (#1697)', { schriften: r.schriften.slice(0, 10) });
          return Buffer.from(r.pdf);
        },
        (e: Error) => {
          log.warn('Ersatzschriften nicht angepasst – gerendert wird das Original (#1697)', { fehler: e.message });
          return pdf;
        },
      );
    kopien.set(sha, p);
    while (kopien.size > KOPIEN_MAX) kopien.delete(kopien.keys().next().value!);
  }
  return p;
}

/**
 * Welche nicht eingebetteten Schriften des PDFs mit ihrem Ersatz zu breit gezeichnet würden (#1697) – leer, wenn keine;
 * null ohne Ersatzschriften oder wenn das PDF nicht lesbar ist. Für die einmalige Reparatur des Bestands.
 */
export async function breitenAbweichung(pdf: Buffer): Promise<string[] | null> {
  const d = await ersatzDateien();
  if (!d['sans-normal']) return null;
  const r = await passeErsatzBreitenAn(pdf, d);
  return r?.pdf ? r.schriften : [];
}
