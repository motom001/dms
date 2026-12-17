/**
 * Link zum Weitergeben (#1593): `<Adresse von Ablago>/#einrichtungscode=<Code>`. Der Code steht im Fragment, das
 * Browser nie an Server oder Proxy schicken – er landet so in keinem Zugriffsprotokoll und in keinem Referer. Die
 * Oberfläche übernimmt ihn beim Laden und nimmt ihn sofort aus der Adresse (und damit aus dem Verlauf).
 */
const SCHLUESSEL = 'einrichtungscode';

/** Code aus dem Fragment und das Fragment ohne ihn; null, wenn keiner darin steht. */
export function codeAusFragment(fragment: string): { code: string; rest: string } | null {
  const teile = fragment.replace(/^#/, '').split('&');
  const i = teile.findIndex((x) => x.startsWith(`${SCHLUESSEL}=`));
  if (i < 0) return null;
  let code: string;
  try {
    code = decodeURIComponent(teile[i].slice(SCHLUESSEL.length + 1)).trim();
  } catch {
    code = '';
  }
  const rest = teile.filter((_, j) => j !== i).join('&');
  return /^[A-Za-z0-9-]{12,80}$/.test(code) ? { code, rest: rest ? `#${rest}` : '' } : { code: '', rest: rest ? `#${rest}` : '' };
}

/** Beim Laden: Code aus der Adresse nehmen (auch einen unbrauchbaren) und zurückgeben. */
export function nimmCodeAusAdresse(): string | null {
  try {
    const x = codeAusFragment(location.hash);
    if (!x) return null;
    history.replaceState(history.state, '', `${location.pathname}${location.search}${x.rest}`);
    return x.code || null;
  } catch {
    return null;
  }
}
