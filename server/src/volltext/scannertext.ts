/**
 * Schlechter Text vom Scanner (#2335): welche Seiten eines PDFs Scans sind und was mit ihrem Text geschieht. Wie gut ein
 * Text ist, misst shared/src/scantext.ts.
 */
import { schlechtGelesen } from '../../../shared/src/scantext';
import { INFO_SCANTEXT, INFO_TEXTEBENE } from '../../../shared/src/volltext';
import { protokoll } from '../protokoll/protokoll';
import { t } from '../sprache/sprache';

const log = protokoll.modul('texterkennung');

/** Startet ein Werkzeug mit Zeitgrenze (ms) – aus texterkennung.ts. */
type Starte = (cmd: string, args: string[], ms: number, signal?: AbortSignal) => Promise<{ stdout: string }>;

/** Ab diesem Anteil der Seitenfläche ist eine Seite ein ganzes Bild (Scan), auch in Streifen zerlegt. */
const BILDSEITE_ANTEIL = 0.85;

/** Seiten (ab 1), die ganz aus einem Bild bestehen (#2335) – nach der Liste von `pdfimages` und den Maßen aus `pdfinfo`. */
export function bildseitenAus(liste: string, masse: string): Set<number> {
  const flaeche = new Map<number, number>();
  for (const m of masse.matchAll(/^Page\s+(\d+)\s+size:\s+([\d.]+)\s+x\s+([\d.]+)/gm))
    flaeche.set(Number(m[1]), Number(m[2]) * Number(m[3]));
  const bild = new Map<number, number>();
  for (const zeile of liste.split('\n')) {
    // page num type width height color comp bpc enc interp object ID x-ppi y-ppi size ratio
    const s = zeile.trim().split(/\s+/);
    const [seite, breite, hoehe, xppi, yppi] = [s[0], s[3], s[4], s[12], s[13]].map(Number);
    if (!seite || !(xppi > 0) || !(yppi > 0) || !/^(image|stencil)$/.test(s[2])) continue;
    bild.set(seite, (bild.get(seite) ?? 0) + ((breite / xppi) * 72 * hoehe * 72) / yppi);
  }
  return new Set([...bild].filter(([nr, f]) => f >= BILDSEITE_ANTEIL * (flaeche.get(nr) ?? Infinity)).map(([nr]) => nr));
}

export async function bildseiten(starte: Starte, pfad: string, seiten: number, signal?: AbortSignal): Promise<Set<number>> {
  const bereich = ['-f', '1', '-l', String(seiten)];
  try {
    const [liste, masse] = await Promise.all([
      starte('pdfimages', ['-list', ...bereich, pfad], 60_000, signal),
      starte('pdfinfo', [...bereich, pfad], 30_000, signal),
    ]);
    return bildseitenAus(liste.stdout, masse.stdout);
  } catch (e) {
    if (signal?.aborted) throw e;
    log.warn('Bilder im PDF nicht gelesen – Text vom Scanner bleibt', { fehler: (e as Error).message });
    return new Set();
  }
}

/**
 * Schlecht gelesene Seiten: Mit Paket gelten sie wie Seiten ohne Text – es liest sie, der bessere Text bleibt
 * (schreibeVolltext). Ohne Paket bleibt der Text, und der Hinweis am Dokument sagt, woran es liegt.
 */
export function mitSchlechtenSeiten<T extends { info: string; ohneText?: number[]; schlecht?: number[] }>(r: T, mitPaket: boolean): T {
  const schlecht = r.schlecht ?? [];
  if (!schlecht.length) return r;
  return mitPaket
    ? { ...r, ohneText: [...(r.ohneText ?? []), ...schlecht].sort((a, b) => a - b) }
    : { ...r, schlecht: [], info: `${r.info} – ${INFO_SCANTEXT}` };
}

/** Schlechter Text aus einer Textebene, etwa vom gleichen Inhalt an anderer Stelle: nicht übernehmen, neu lesen. */
export const textVomScanner = (x: { info?: string | null; text?: string | null } | null | undefined) =>
  !!x?.info?.includes(INFO_TEXTEBENE) && schlechtGelesen(x.text ?? '');

/** Text eines Dokuments mit gleichem Inhalt übernehmen, mit seinen Sprachen. */
export const uebernommen = <S, W, P>(x: {
  text: string;
  seiten: number | null;
  info?: string | null;
  sprache?: S;
  weitere?: W;
  seitensprachen?: P;
}) => ({
  stand: 'fertig' as const,
  text: x.text,
  seiten: x.seiten,
  info: t('meldungen.texterkennung.uebernommen-gleicher-inhalt', { wert: x.info ?? '' }).trim(),
  sprache: x.sprache ?? null,
  weitere: x.weitere ?? null,
  seitensprachen: x.seitensprachen ?? null,
});
