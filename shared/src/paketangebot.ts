/** Welche Ergänzung eine Stelle anbietet (#2403): je Mappe bzw. Dokumentliste höchstens eine. */
import { kernTyp } from './dateiumwandlung';
import { artVon } from './erkennung';
import type { Dokument, Feld, OcrStand } from './model';
import type { PaketAngebot } from './pakete';

/** Was an dieser Mappe fehlt: höchstens eine Ergänzung, erst die zum Mappentyp, dann das Lesen von Codes. */
export function passendesAngebot(
  liste: readonly PaketAngebot[],
  lage: { typId: string; felder: readonly Feld[]; leer(f: Feld): boolean; neu: boolean; ausgefuellt: boolean },
): { a: PaketAngebot; aktion?: string; felder: Feld[] } | null {
  const codeFeld = (f: Feld) => artVon(f) === 'code';
  const codes = liste.find((a) => a.codes);
  for (const a of liste) {
    const x = a.typen?.find((y) => y.typId === lage.typId);
    if (!x) continue;
    const felder = x.felder.flatMap((k) => lage.felder.find((f) => f.key === k) ?? []);
    // Es braucht eine dieser Angaben; liest noch kein Paket Codes, kann sie am neuen Brief auch deshalb fehlen.
    if (!x.felder.length || felder.some((f) => !lage.leer(f) || (lage.neu && !!codes && codeFeld(f))))
      return { a, aktion: x.aktion, felder };
  }
  const leer = lage.felder.filter((f) => codeFeld(f) && lage.leer(f));
  return codes && lage.ausgefuellt && leer.length ? { a: codes, felder: leer } : null;
}

type Datei = Pick<Dokument, 'id' | 'mime'>;

/** Ein Dokument, das Ablago nicht selbst liest und das weder Text hat noch auf ihn wartet. */
export const dateiOhneText = (x: Pick<Dokument, 'mime'>, s?: OcrStand) =>
  !kernTyp(x.mime.toLowerCase()) && !['fertig', 'wartet', 'laeuft', 'paket'].includes(s?.stand ?? '');

/** Das erste Dokument, dem ein Paket fehlt – eins je Liste, damit zehn Bilder nicht zehnmal dasselbe sagen. */
export function angebotAnDatei<D extends Datei>(
  dokumente: readonly D[],
  standVon: (x: D) => OcrStand | undefined,
  liste: readonly PaketAngebot[],
): { dokument: string; mime: string; a: PaketAngebot; vorschau: boolean } | null {
  for (const x of dokumente) {
    const mime = x.mime.toLowerCase();
    if (!dateiOhneText(x, standVon(x))) continue;
    const sicht = liste.find((a) => a.umwandeln?.includes(mime));
    const a = sicht ?? liste.find((y) => y.volltext?.includes(mime));
    if (a) return { dokument: x.id, mime, a, vorschau: !!sicht };
  }
  return null;
}
