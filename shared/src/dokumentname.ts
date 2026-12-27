/**
 * Passender Name für ein Dokument beim Zuordnen (#2598): Aus dem, was Ablago ohne KI liest – Datum des Schreibens, dann
 * die Betreffzeile, ohne sie die Art („Rechnung“ als Überschrift) und der Absender. Vorgeschlagen wird immer; von selbst
 * im Feld steht der Vorschlag nur, wenn das Dokument noch den Namen eines Scanners oder einer Kamera trägt. Reine
 * Funktionen für Server und Oberfläche.
 */
import { stammUndEndung } from './anlagen';

/** So lang ist der Teil nach dem Datum höchstens; gekürzt wird an einer Wortgrenze. */
const TITEL_MAX = 80;
/** Zeichen, die in Dateinamen stören (Windows, WebDAV, ZIP): werden zu „-“. */
const UNGUELTIG = /[\\/:*?"<>|]+/g;

/** Wörter, die Scanner, Kameras und Programme von selbst vergeben, auch mit Nummer dahinter („IMG0042“). */
const GERAETEWORT =
  /^(?:scan|scans|scanned|scanner|skmbt|skm|sdoc|kopie|copy|img|image|images|bild|foto|photo|picture|pxl|dsc|dscn|dscf|cam|camera|kamera|wa|whatsapp|screenshot|bildschirmfoto|dok|doc|docs|document|documents|dokument|dokumente|datei|file|unbenannt|untitled|namenlos|adobe|camscanner|pdf|page|seite|at|um|von|vom)\d*$/i;
const UUID = /^[0-9a-f]{8}(?:-?[0-9a-f]{4}){3}-?[0-9a-f]{12}$/i;
/** Kennungen: Hexadezimales und lange Folgen aus Buchstaben und Ziffern; ohne Ziffer („abcdef“) nur neben einem Gerätewort. */
const KENNUNG = /^(?=.*\d)(?:[0-9a-f]{6,}|[a-z\d]{16,})$/i;
const HEXWORT = /^[0-9a-f]{6,}$/i;
/** „AW:“ und „Fwd:“ gehören zur E-Mail, nicht zum Dokument. */
const ANTWORT = /^(?:(?:re|aw|wg|fwd?|betreff|betr\.|subject)\s*:\s*)+/i;
/** „Ihre Jahresabrechnung“ heißt in der Mappe „Jahresabrechnung“; vor einem kleinen Wort („Ihr neuer …“) bleibt es. */
const IHR = /^(?:[Ii]hre?[nmrs]?|[Uu]nsere?[nmrs]?|[Yy]our|[Oo]ur)\s+(?=[\p{Lu}\d])/u;
/** Das Datum am Ende steht schon vorn im Namen. */
const VOM_DATUM = /\s*,?\s+(?:vom|dated|of)\s+\d{1,2}[./]\s?\d{1,2}[./]\s?\d{2,4}$/iu;

/** Ein Text als Dateiname ohne Endung: störende Zeichen werden zu „-“, Leerraum und Punkte am Rand fallen weg. */
export function alsDateistamm(text: string): string {
  return text
    .replace(/\p{Cc}/gu, ' ')
    .replace(UNGUELTIG, '-')
    .replace(/\s+/g, ' ')
    .replace(/^[\s.-]+|[\s.-]+$/g, '')
    .slice(0, 180)
    .trim();
}

/**
 * Trägt die Datei noch den Namen, den ein Scanner, eine Kamera oder ein Programm vergeben hat („Scan_20260302_0001.pdf“,
 * „scan abcdef.pdf“, „IMG0042.jpg“, eine lange Kennung)? Sobald ein eigenes Wort darin steht, hat ihn jemand gewählt.
 */
export function istGeraetename(name: string): boolean {
  const [stamm] = stammUndEndung(name);
  if (UUID.test(stamm)) return true;
  const teile = stamm.split(/[^\p{L}\d]+/u).filter(Boolean);
  const geraet = teile.some((x) => GERAETEWORT.test(x));
  return teile.every((x) => /^\d+$/.test(x) || GERAETEWORT.test(x) || KENNUNG.test(x) || (geraet && HEXWORT.test(x)));
}

/** Was Ablago für den Namen gelesen hat; alles kann fehlen. */
export interface NamensAngaben {
  /** Datum des Schreibens, JJJJ-MM-TT. */
  datum?: string | null;
  betreff?: string | null;
  /** Art des Dokuments, wie sie als Überschrift darin steht („Rechnung“). */
  art?: string | null;
  absender?: string | null;
}

/** Der vorgeschlagene Name ohne Endung, etwa „2026-03-02 Jahresabrechnung Strom“; leer, wenn nur ein Datum bekannt ist. */
export function dokumentnameVorschlag({ datum, betreff, art, absender }: NamensAngaben): string {
  const zeile = grossWieImSatz((betreff ?? '').trim().replace(ANTWORT, '').replace(IHR, ''));
  const ohneDatum = datum ? zeile.replace(VOM_DATUM, '') : zeile;
  const titel = alsDateistamm(ohneDatum) || alsDateistamm([grossWieImSatz(art ?? ''), absender ?? ''].filter((x) => x.trim()).join(' '));
  return titel ? [datum ?? '', gekuerzt(titel)].filter(Boolean).join(' ') : '';
}

/** „RECHNUNG“ wird „Rechnung“; Abkürzungen („KFZ“, „AGB“) und gemischte Schreibung bleiben. */
const grossWieImSatz = (text: string): string =>
  /\p{Ll}/u.test(text) ? text : text.replace(/\p{Lu}{5,}/gu, (w) => w[0] + w.slice(1).toLocaleLowerCase('de-DE'));

function gekuerzt(titel: string): string {
  if (titel.length <= TITEL_MAX) return titel;
  const teil = titel.slice(0, TITEL_MAX + 1);
  const ende = teil.lastIndexOf(' ');
  return teil.slice(0, ende > TITEL_MAX / 2 ? ende : TITEL_MAX).replace(/[\s,;.–-]+$/u, '');
}
