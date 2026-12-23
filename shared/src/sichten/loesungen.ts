/**
 * Lösungswege für Bedingungen, die nicht passen (#2386): warum es klemmt, was hilft, und – wo eindeutig ist, was gemeint
 * war – die berichtigte Bedingung. Was falsch ist, sagt `bedingungsProblem`.
 */
import { feldtypName, type Mappentyp } from '../model/basis';
import { t } from '../texte';
import { OPERATOREN, type Bedingung, type Feldbedingung } from './bedingungen';
import { bedingungsfelder, bedingungsProblem, operatorenFuer, type Bedingungsfeld } from './felder';

const JA = [true, 'true', 'ja'];
const NEIN = [false, 'false', 'nein'];

function umgeschrieben(b: Feldbedingung, f: Bedingungsfeld): Feldbedingung | null {
  if (b.wert?.art !== 'fest') return null;
  const w = b.wert.wert;
  const basis = { art: 'feld', feld: b.feld } as const;
  if (f.art === 'janein' && b.op === 'gleich' && !Array.isArray(w)) {
    if (JA.includes(w as string | boolean)) return { ...basis, op: 'ja' };
    return NEIN.includes(w as string | boolean) ? { ...basis, op: 'nein' } : null;
  }
  // Nur Werte, die es in der Liste gibt: Sonst fände die Ansicht danach gar nichts mehr.
  if (f.art === 'auswahl' && b.op === 'gleich' && typeof w === 'string' && f.feld?.optionen?.includes(w))
    return { ...basis, op: 'einerVon', wert: { art: 'fest', wert: [w] } };
  // Das Feld war früher eine Auswahlliste.
  if (f.art === 'text' && b.op === 'einerVon' && Array.isArray(w) && w.length === 1)
    return { ...basis, op: 'gleich', wert: { art: 'fest', wert: w[0] } };
  return null;
}

/** Dieselbe Bedingung in der Schreibweise, die zum Feld passt; null = sie passt schon, oder es ist nicht eindeutig. */
export function berichtigteBedingung(b: Bedingung, typen: Mappentyp[]): Feldbedingung | null {
  if (b.art !== 'feld' || !bedingungsProblem(b, typen)) return null;
  const f = bedingungsfelder(typen).find((x) => x.key === b.feld);
  const neu = f ? umgeschrieben(b, f) : null;
  return neu && !bedingungsProblem(neu, typen) ? neu : null;
}

/** Alle eindeutigen Fälle berichtigt; die übrigen Bedingungen bleiben, wie sie sind. */
export const berichtigteBedingungen = (alle: Bedingung[], typen: Mappentyp[]): Bedingung[] =>
  alle.map((b) => berichtigteBedingung(b, typen) ?? b);

/** Fehlt etwas nur bei manchen Mappentypen, nennt der Lösungsweg sie; fehlt es überall, wurde es gelöscht oder umbenannt. */
function fehltWeg(typen: Mappentyp[], hat: (typ: Mappentyp) => boolean, ueberall: string): string {
  const ohne = typen.filter((x) => !hat(x));
  if (ohne.length === typen.length) return ueberall;
  return ohne.length
    ? t('gemeinsam.sichten.loesung.fehlt-bei', { typen: ohne.map((x) => `„${x.name}“`).join(', ') })
    : t('gemeinsam.sichten.loesung.verschieden');
}

function feldWeg(b: Feldbedingung, typen: Mappentyp[]): string {
  const f = bedingungsfelder(typen).find((x) => x.key === b.feld);
  if (!f) {
    const eigenes = typen.length === 1 ? typen[0].felder.find((x) => x.key === b.feld) : undefined;
    if (eigenes) return t('gemeinsam.sichten.loesung.nicht-abfragbar', { art: feldtypName(eigenes.typ) });
    return fehltWeg(typen, (x) => x.felder.some((y) => y.key === b.feld), t('gemeinsam.sichten.loesung.feld-weg'));
  }
  const moeglich = operatorenFuer(f);
  if (!moeglich.includes(b.op) && b.op !== 'zeigtAufTyp')
    return t(f.feld ? 'gemeinsam.sichten.loesung.vergleich' : 'gemeinsam.sichten.loesung.vergleich-system', {
      label: f.label,
      art: f.feld ? feldtypName(f.feld.typ) : '',
      moeglich: moeglich.map((o) => `„${OPERATOREN[o]}“`).join(', '),
    });
  return t(b.wert ? 'gemeinsam.sichten.loesung.wert-passt-nicht' : 'gemeinsam.sichten.loesung.wert-fehlt');
}

/** Warum die Bedingung nicht passt und was hilft; null = sie passt. */
export function bedingungsLoesung(b: Bedingung, typen: Mappentyp[]): string | null {
  if (!bedingungsProblem(b, typen)) return null;
  if (b.art === 'feld') return feldWeg(b, typen);
  if (b.art === 'frist') {
    const feld = b.feld;
    return feld && typen.length
      ? fehltWeg(typen, (x) => x.felder.some((y) => y.key === feld && y.typ === 'datum'), t('gemeinsam.sichten.loesung.datumsfeld-weg'))
      : t('gemeinsam.sichten.loesung.frist');
  }
  if ((b.art === 'dokumente' || b.art === 'verknuepfungen') && typen.length)
    return fehltWeg(
      typen,
      (x) => x.register.some((r) => r.key === b.register && r.art === b.art),
      t('gemeinsam.sichten.loesung.register-weg'),
    );
  return t('gemeinsam.sichten.loesung.wert-passt-nicht');
}
