/**
 * „Hinspringen“ aus der ausführlichen Suche (#2409): Seite öffnen, die Einstellung ins Bild rollen und kurz hervorheben.
 * Gesucht wird sie an ihrer sichtbaren Beschriftung, zuerst im Abschnitt der Sprungmarke. Ist sie nicht zu finden (etwa,
 * weil sie nur bei einer anderen Wahl erscheint), bleibt es beim Abschnitt, zu dem die Werkbank ohnehin springt.
 */
import { geheZu } from '../../ort';

/** So oft und in diesem Abstand sucht er nach dem Öffnen: Die Seite lädt ihre Werte erst. */
const VERSUCHE = 30;
const ABSTAND_MS = 150;
/** So lange wartet er auf den Wechsel der Seite, falls erst „Änderungen verwerfen?“ zu beantworten ist. */
const WARTEN_MS = 60_000;
const LEUCHTEN_MS = 2_400;

const BESCHRIFTUNGEN = 'label, legend, dt, th, h2, h3, h4, [role="switch"], [id$="-beschriftung"]';

const glatt = (x: string | null | undefined) => (x ?? '').replace(/\s+/g, ' ').trim().toLocaleLowerCase();

/** Was hervorgehoben wird: die ganze Zeile der Beschriftung, nicht nur ihr Wort. */
function finde(name: string, marke: string): HTMLElement | null {
  const seite = document.querySelector<HTMLElement>('.spalte.mappe');
  const gesucht = glatt(name);
  for (const wo of [marke ? document.getElementById(marke) : null, seite]) {
    const alle = [...(wo?.querySelectorAll<HTMLElement>(BESCHRIFTUNGEN) ?? [])];
    const da = alle.find((x) => glatt(x.textContent) === gesucht) ?? alle.find((x) => glatt(x.textContent).startsWith(gesucht));
    if (da) return da;
  }
  return null;
}

function zeige(el: HTMLElement) {
  for (let d = el.closest('details'); d; d = d.parentElement?.closest('details') ?? null) d.open = true;
  const zeile = el.matches('label, [role="switch"]') ? (el.parentElement?.parentElement ?? el) : el;
  const ziel = zeile.offsetHeight > 0 && zeile.offsetHeight < 200 ? zeile : el;
  ziel.scrollIntoView({ block: 'center' });
  if (typeof ziel.animate !== 'function') return;
  // Ruhig verblassen statt blinken: So stört es auch bei „weniger Bewegung“ nicht.
  const an = { backgroundColor: 'var(--warn-zart)', boxShadow: '0 0 0 6px var(--warn-zart)' };
  ziel.animate([an, { ...an, offset: 0.7 }, { backgroundColor: 'transparent', boxShadow: '0 0 0 6px transparent' }], LEUCHTEN_MS);
}

let laufend: ReturnType<typeof setInterval> | undefined;

/** Öffnet `ziel`; `name` ist die Beschriftung der Einstellung, null: nur öffnen. */
export function springeHin(ziel: string, name: string | null) {
  clearInterval(laufend);
  geheZu(ziel);
  if (!name) return;
  const url = new URL(ziel, location.origin);
  const marke = decodeURIComponent(url.hash.slice(1));
  const bis = Date.now() + WARTEN_MS;
  let versuche = 0;
  laufend = setInterval(() => {
    if (location.pathname !== url.pathname) {
      if (Date.now() > bis) clearInterval(laufend);
      return;
    }
    versuche++;
    const el = finde(name, marke);
    // Einen Takt warten: Zuerst rollt die Seite selbst zur Sprungmarke.
    if (el && versuche > 1) {
      clearInterval(laufend);
      zeige(el);
    } else if (versuche > VERSUCHE) clearInterval(laufend);
  }, ABSTAND_MS);
}
