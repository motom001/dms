/**
 * Seiten der Probedatei beim Ausprobieren (dms #1275): Ein Paket fragt sie genauso ab wie bei einem gespeicherten
 * Dokument – Seitenzahl, Seite als Bild, Wortpositionen. Die Datei liegt nur im Arbeitsspeicher; geschrieben wird nichts
 * außer den Zwischendateien des Rasterns, die gleich wieder weg sind. Grenzen wie bei `…/seiten/{nr}/scan` (graubild.ts).
 */
import { Fachfehler } from '../grundlagen/fehler';
import { seitenInfo, textebeneWoerter } from '../pdf';
import { t } from '../sprache/sprache';
import { wortSeiten } from './archivfassung';
import { bildGroesse } from './dateiumwandlung';
import { bildGraubild, graubild } from './graubild';

interface Datei {
  id: string;
  name: string;
  typ: string;
  daten: string;
}

const istBild = (typ: string) => typ === 'image/jpeg' || typ === 'image/png';

/**
 * Antwort auf `GET /dokumente/<probe>/<teil>`: `seiten`, `seiten/<nr>/scan` oder `wortpositionen`; null = gibt es nicht.
 * Wirft einen Fachfehler wie die API (z. B. 422 bei zu großen Seiten).
 */
export async function liesProbedatei(p: Datei, teil: string, query: URLSearchParams): Promise<Buffer | object | null> {
  const scan = /^seiten\/(\d{1,5})\/scan$/.exec(teil);
  if (!scan && teil !== 'seiten' && teil !== 'wortpositionen') return null;
  const pdf = p.typ === 'application/pdf';
  if (!pdf && !istBild(p.typ)) throw new Fachfehler(422, t('meldungen.dienst.ist-weder-pdf-noch-2', { name: p.name }));
  const inhalt = Buffer.from(p.daten, 'base64');
  if (scan) {
    const nr = Number(scan[1]);
    const farbe = query.get('farbe') === '1' || query.get('farbe') === 'true';
    if (pdf) return graubild(inhalt, nr, Number(query.get('dpi') ?? 300), farbe);
    if (nr !== 1) throw new Fachfehler(404, t('meldungen.dienst.seite-gibt-es-nicht', { nr }));
    return (await bildGraubild(inhalt, p.typ, farbe)).bild;
  }
  if (teil === 'seiten') return { id: p.id, name: p.name, ...(pdf ? await seitenInfo(inhalt) : { anzahl: 1, drehungen: [0] }) };
  // Nur die Textebene des PDFs: Eine Texterkennung ist zur Probedatei nicht gelaufen (Scans: quelle „keine“).
  // `textebeneWoerter` liefert null, wenn sich das PDF nicht lesen lässt; dann nennt `seitenInfo` den Grund.
  const ebene = pdf ? await textebeneWoerter(inhalt) : null;
  const anzahl = pdf ? (ebene?.length ?? (await seitenInfo(inhalt)).anzahl) : 1;
  const seiten = wortSeiten(anzahl, ebene, null, pdf ? null : bildGroesse(inhalt, p.typ));
  return { dokument: p.id, quelle: 'original', mime: p.typ, vollstaendig: seiten.every((s) => s.quelle !== 'keine'), seiten };
}
