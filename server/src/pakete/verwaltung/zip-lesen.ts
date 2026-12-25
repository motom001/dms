/**
 * ZIP lesen (gespeichert oder Deflate) mit Obergrenzen gegen ZIP-Bomben. Das Lesen macht `@basis-app/packages` (#2498);
 * hier stehen Ablagos Grenzen und Meldungen.
 */
import { readZip, ZipError, zipNames, type ZipPart } from '@basis-app/packages/archive';
import { CODE_MAX, PAKET_MAX, inMB } from '../../../../shared/src/pakete';
import { Fachfehler } from '../../grundlagen/fehler';
import { t } from '../../sprache/sprache';
import { ARCHIV_MAX, ENTPACKT_MAX, MB } from '../../grundlagen/grenzen';
import { basisText } from '../../sprache/basistexte';

export { ARCHIV_MAX };

const DATEIEN_MAX = 500;

/** Obergrenzen beim Entpacken; budget wird über mehrere Archive geteilt (Sammeldatei, #461). */
export interface ZipGrenzen {
  dateien: number;
  entpackt: number;
  budget?: { rest: number };
}

export const PAKET_GRENZEN: ZipGrenzen = { dateien: DATEIEN_MAX, entpackt: ENTPACKT_MAX };

/**
 * Zählen nicht zu `entpackt`: Code (genau prüft ihn liesCode, #403) und die Dateien der Beispiel-Dokumente (#878), auch
 * mit einem Ordner davor (selbst gepacktes ZIP, Paket erstellen).
 */
const TEILE: readonly ZipPart[] = [
  { path: /^code\//, max: 2 * CODE_MAX, key: 'code' },
  { path: /^(?:[^/]+\/)?inhalt\/beispiele\//, max: PAKET_MAX, key: 'beispiele' },
];

function meldung({ key, values: w }: ZipError): string {
  switch (key) {
    case 'zip.broken':
      return t('meldungen.pakete.das-archiv-ist-kein');
    case 'zip.tooManyFiles':
      return t('meldungen.pakete.das-archiv-enthaelt-mehr', { max: w.max });
    case 'zip.encrypted':
      return t('meldungen.pakete.verschluesselte-archive-gehen-nicht');
    case 'zip.badName':
      return t('meldungen.pakete.ungueltiger-dateiname-im-archiv', { name: w.name });
    case 'zip.twice':
      return t('meldungen.pakete.die-datei-steht-zweimal', { name: w.name });
    case 'zip.tooLarge':
      return t('meldungen.pakete.das-archiv-ist-entpackt');
    case 'zip.budget':
      return t('meldungen.pakete.die-pakete-der-sammeldatei');
    case 'zip.method':
      return t('meldungen.pakete.kompression-wird-nicht-unterstuetzt', { methode: w.method });
    case 'code':
      return t('meldungen.pakete.die-dateien-unter-code', { wert: CODE_MAX / MB });
    case 'beispiele':
      return t('meldungen.pakete.beispiel-dokumente-zu-gross', { max: inMB(PAKET_MAX) });
    default:
      return basisText(key, w);
  }
}

function mitMeldung<T>(lies: () => T): T {
  try {
    return lies();
  } catch (e) {
    throw e instanceof ZipError ? new Fachfehler(422, meldung(e)) : e;
  }
}

/** Dateinamen eines ZIP-Archivs, ohne zu entpacken (z. B. um eine Sammeldatei zu erkennen, #461). */
export const zipNamen = (buf: Buffer, max = DATEIEN_MAX): string[] => mitMeldung(() => zipNames(buf, max));

/** Liest ein ZIP-Archiv (gespeichert oder Deflate) mit Obergrenzen gegen ZIP-Bomben. */
export function liesZip(buf: Buffer, { dateien, entpackt, budget }: ZipGrenzen = PAKET_GRENZEN): Map<string, Buffer> {
  const dateienImZip = mitMeldung(() => readZip(buf, { files: dateien, unpacked: entpackt, budget, parts: TEILE }));
  return new Map([...dateienImZip].map(([name, d]) => [name, Buffer.from(d.buffer, d.byteOffset, d.byteLength)]));
}
