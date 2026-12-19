/**
 * Sicherung als ZIP herunterladen (#1721): Name der ZIP – Server (Content-Disposition) und Werkbank (Hinweis nach dem
 * Herunterladen) nennen denselben. Sprechend: Name der Sicherung (Datum, Uhrzeit, Art), dazu „Wozu?“ und die Version,
 * z. B. `2026-11-27_0819-manuell-Vor-dem-Umzug-0.334.0.zip`. So findet man die richtige schon in der Dateiliste.
 */

/** „Wozu?“ für einen Dateinamen: nur Buchstaben, Ziffern und Bindestriche, Umlaute umschrieben, höchstens 40 Zeichen. */
function fuerDateinamen(text: string): string {
  return text
    .replace(/Ä/g, 'Ae')
    .replace(/Ö/g, 'Oe')
    .replace(/Ü/g, 'Ue')
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, 40)
    .replace(/-+$/, '');
}

/** Dateiname der ZIP zu einer Sicherung; ohne Angaben nur der Name der Sicherung. */
export function huellenDateiname(name: string, m?: { wozu?: string; umgebung?: { dms?: string } } | null): string {
  const teile = [name];
  const wozu = m?.wozu ? fuerDateinamen(m.wozu) : '';
  if (wozu) teile.push(wozu);
  const version = /^\d+\.\d+\.\d+/.exec(m?.umgebung?.dms ?? '')?.[0];
  if (version) teile.push(version);
  return `${teile.join('-')}.zip`;
}
