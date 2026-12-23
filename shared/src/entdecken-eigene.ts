/**
 * Felder, die nur Ablagos eigene Tipps haben (`shared/entdecken/tipps.yaml`): Recht, Bedingung, Issue, Überschrift
 * und `handy`. Pakete und eigene Tipps bekommen dafür eine Meldung.
 */

/** Meldet einen Fehler in der Datei, mit dem Feld, zu dem er gehört. */
export type Melde = (text: string, feld?: string) => void;

/** Was die Prüfungen hier von der Quelle wissen müssen (Teil von `TippPruefung`). */
interface Quelle {
  herkunft: string;
  texte?: (schluessel: string) => string | undefined;
}

/** Worauf ein Tipp warten kann (`wenn`, #2398): nachsehen = unter „Zum Nachsehen“ liegt etwas für die Person. */
const TIPP_WENN = ['nachsehen'] as const;
export type TippWenn = (typeof TIPP_WENN)[number];

/** Überschrift einer Karte (#2405): passt am Handy in eine Zeile. */
const TIPP_TITEL_MAX = 40;

/** `recht` (#2399): nur an Ablagos eigenen Tipps fürs Verwalten. */
export function tippRecht(recht: unknown, fuer: string, o: Quelle, o2: string, m: Melde) {
  if (recht === undefined) return;
  if (o.herkunft !== 'ablago' || fuer !== 'verwalten' || typeof recht !== 'string')
    m(`${o2}: „recht“ (Bereich der Werkbank) gibt es nur an Ablagos eigenen Tipps mit „fuer: verwalten“.`, 'recht');
}

/** `wenn` und `issue` (#2398): nur an Ablagos eigenen Tipps. */
export function tippVorstellen(x: Record<string, unknown>, o: Quelle, o2: string, m: Melde) {
  if (x.wenn !== undefined && (o.herkunft !== 'ablago' || !TIPP_WENN.includes(x.wenn as TippWenn)))
    m(`${o2}: „wenn“ gibt es nur an Ablagos eigenen Tipps, möglich: ${TIPP_WENN.join(', ')}.`, 'wenn');
  if (x.issue !== undefined && (o.herkunft !== 'ablago' || !Number.isInteger(x.issue) || Number(x.issue) < 1))
    m(`${o2}: „issue“ gibt es nur an Ablagos eigenen Tipps und ist eine Nummer.`, 'issue');
}

/** Überschrift und `handy` (#2405): nur an Ablagos eigenen Tipps; die Überschrift steht in jeder Sprachdatei. */
export function tippTitel(x: Record<string, unknown>, textSchluessel: string, o: Quelle, o2: string, m: Melde): string | undefined {
  if (o.herkunft !== 'ablago') {
    if (x.handy !== undefined) m(`${o2}: „handy“ gibt es nur an Ablagos eigenen Tipps.`, 'handy');
    return undefined;
  }
  if (x.handy !== undefined && x.handy !== true) m(`${o2}: „handy“ ist true oder fehlt.`, 'handy');
  const titel = o.texte?.(textSchluessel);
  if (o.texte && !titel) m(`${o2}: Überschrift „${textSchluessel}“ fehlt in der Sprachdatei.`);
  else if (titel && titel.length > TIPP_TITEL_MAX)
    m(`${o2}: Die Überschrift ist ${titel.length} Zeichen lang, höchstens ${TIPP_TITEL_MAX}.`);
  return titel;
}
