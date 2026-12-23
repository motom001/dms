import { dateitypName } from '../../../../shared/src/dateiumwandlung';
import type { Dokument, OcrStand } from '../../../../shared/src/model';
import { angebotAnDatei, dateiOhneText } from '../../../../shared/src/paketangebot';
import { t } from '../../sprache';
import { PaketAngebotHinweis, usePaketangebote } from '../PaketAngebot';
import { Zustand } from './teile';

/** Ergänzung an einem Dokument (#2403), das ohne sie weder Vorschau noch Volltext hat. */
export function useAngebotAnDatei(dokumente: Dokument[], bearbeitbar: boolean, standVon: (x: Dokument) => OcrStand | undefined) {
  const liste = usePaketangebote(bearbeitbar && dokumente.some((x) => dateiOhneText(x, standVon(x))));
  return angebotAnDatei(dokumente, standVon, liste);
}

/** Zustand nur, wenn etwas nicht stimmt (#1211): ruhige Zeile mit Ausweg. Fehlt für die Datei ein Paket, steht dort das Angebot. */
export function ZustandOderAngebot({
  angebot,
  x,
  s,
  erneut,
}: {
  angebot: ReturnType<typeof angebotAnDatei>;
  x: Dokument;
  s?: OcrStand;
  erneut(): void;
}) {
  const y = angebot?.dokument === x.id ? angebot : null;
  const text = y?.vorschau ? 'ablage.paketangebot.vorschau' : 'ablage.paketangebot.volltext';
  return (
    <>
      {y && <PaketAngebotHinweis a={y.a} satz={t(text, { typ: dateitypName(y.mime), paket: y.a.name })} />}
      <Zustand s={y ? undefined : s} archiv={x.archivfassung} erneut={erneut} />
    </>
  );
}
