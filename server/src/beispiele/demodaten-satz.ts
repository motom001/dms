/**
 * Demo-Daten (#1918): eine ZIP aus dem Demo-Satz lesen (Aufbau wie `demodaten/` in motom001/dms-grundlagen, FORMAT.md).
 * Liefert die Mappen aus allen `lebenslauf.yaml` (Schlüssel → Typ und Werte) und die Dokumente in der Reihenfolge ihres
 * Datums, je mit Datei, Titel und der richtigen Mappe. Wirft bei einer ZIP, die keinen Lebenslauf enthält.
 */
import { parse } from 'yaml';
import { Fachfehler } from '../grundlagen/fehler';
import { t } from '../sprache/sprache';

export interface SatzMappe {
  schluessel: string;
  /** `paket:schluessel`, z. B. `vertraege:vertrag`. */
  typ: string;
  werte: Record<string, unknown>;
}

export interface SatzDokument {
  id: string;
  datum: string;
  titel: string;
  /** Dateiname, z. B. `03-rechnung-2025-05.pdf`. */
  name: string;
  datei: Buffer;
  /** Schlüssel der Mappe, in die das Dokument gehört; null bei `mappe: keine` (Werbung …). */
  mappe: string | null;
}

export interface Satz {
  mappen: Map<string, SatzMappe>;
  dokumente: SatzDokument[];
}

const ENDUNGEN = ['pdf', 'jpg', 'jpeg', 'png', 'eml', 'xml'];
const MIME: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  eml: 'message/rfc822',
  xml: 'application/xml',
};
export const mimeVon = (name: string) => MIME[name.slice(name.lastIndexOf('.') + 1).toLowerCase()] ?? 'application/octet-stream';

const istObjekt = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

/** YAML-Kopf eines Dokuments (zwischen den ersten beiden Zeilen `---`). */
function kopfVon(text: string): Record<string, unknown> | null {
  const teile = text.split(/^---\s*$/m);
  if (teile.length < 3 || teile[0].trim()) return null;
  const k: unknown = parse(teile[1]);
  return istObjekt(k) ? k : null;
}

/** Aus den Dateien der ZIP (Pfad → Inhalt) den Satz lesen. */
export function liesSatz(dateien: Map<string, Buffer>): Satz {
  const mappen = new Map<string, SatzMappe>();
  const dokumente: SatzDokument[] = [];
  const laeufe = [...dateien.keys()].filter((p) => /^[^/]+\/[^/]+\/lebenslauf\.yaml$/.test(p) && !p.startsWith('ausgabe/')).sort();
  if (!laeufe.length) throw new Fachfehler(422, t('meldungen.demodaten.kein-satz'));
  for (const pfad of laeufe) {
    const ordner = pfad.slice(0, -'lebenslauf.yaml'.length);
    const lauf: unknown = parse(dateien.get(pfad)!.toString('utf8'));
    const liste = istObjekt(lauf) && Array.isArray(lauf.mappen) ? lauf.mappen : [];
    for (const m of liste) {
      if (!istObjekt(m) || typeof m.schluessel !== 'string' || typeof m.typ !== 'string') continue;
      // Der erste gewinnt (wie im Prüfstand): Mappen, die mehrere Lebensläufe nennen, entstehen einmal.
      if (!mappen.has(m.schluessel))
        mappen.set(m.schluessel, { schluessel: m.schluessel, typ: m.typ, werte: istObjekt(m.werte) ? m.werte : {} });
    }
    for (const md of [...dateien.keys()].filter((p) => p.startsWith(ordner) && /^\d\d-[^/]+\.md$/.test(p.slice(ordner.length))).sort()) {
      const k = kopfVon(dateien.get(md)!.toString('utf8'));
      if (!k) continue;
      const stamm = `ausgabe/${md.slice(0, -3)}`;
      const name = ENDUNGEN.map((e) => `${stamm}.${e}`).find((p) => dateien.has(p));
      if (!name) continue;
      const e = istObjekt(k.erwartung) ? k.erwartung : {};
      dokumente.push({
        id: String(k.id ?? md),
        datum: String(k.datum ?? ''),
        titel: String(k.titel ?? '').slice(0, 250),
        name: name.slice(name.lastIndexOf('/') + 1),
        datei: dateien.get(name)!,
        mappe: typeof e.mappe === 'string' && e.mappe !== 'keine' ? e.mappe : null,
      });
    }
  }
  dokumente.sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : a.id < b.id ? -1 : 1));
  return { mappen, dokumente };
}
