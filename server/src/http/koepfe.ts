/**
 * Sicherheits-Header für alle Antworten (#239): Schutz gegen Einbetten (Clickjacking),
 * MIME-Raten, verräterische Referrer; HSTS bei HTTPS; für die Oberfläche eine
 * Content-Security-Policy. Ein Reverse-Proxy muss dieselben Header nicht noch einmal setzen.
 *
 * Einbetten in fremde Seiten (z. B. ein Dashboard): ABLAGO_EINBETTEN mit erlaubten Ursprüngen,
 * durch Leerzeichen oder Komma getrennt, z. B. „https://ha.example.org https://nas:8123“.
 */

export interface Einbetten {
  urspruenge: string[];
  fehler: string | null;
}

const URSPRUNG = /^https?:\/\/[a-z0-9.-]+(:\d{1,5})?$/i;

export function einbettenAus(wert: string | undefined): Einbetten {
  const teile = (wert ?? '')
    .split(/[\s,]+/)
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  const gut = teile.filter((t) => URSPRUNG.test(t));
  const schlecht = teile.filter((t) => !URSPRUNG.test(t));
  return {
    urspruenge: gut,
    fehler: schlecht.length
      ? `ABLAGO_EINBETTEN: ${schlecht.join(', ')} ist kein Ursprung wie https://example.org oder http://nas:8123 – ignoriert.`
      : null,
  };
}

/**
 * Strenge Richtlinie für die Oberfläche: nur eigene Skripte; Inline-Styles erlaubt (Designs, React). Technische Werte
 * stehen hier im Code, nie in den Sprachdateien (#1264): Eine Übersetzung darf keine Sicherheitsregel ändern.
 */
const OBERFLAECHE = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "frame-src 'self' blob:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
];
/**
 * Handbücher unter /hilfe (mkdocs, offline im Image): Material for MkDocs braucht eigene Inline-Skripte (Einstellungen,
 * Farbschema), daher 'unsafe-inline' bei Skripten – sonst so eng wie die Oberfläche: nichts von fremden Servern, keine
 * Plugins, kein fremdes Formularziel. Die Seiten sind statisch aus dem Image, ohne Inhalte von Nutzern (die nachgeladene Fassung: SANDBOX unten). Vorher stand
 * hier nur frame-ancestors (Fund des Web-Scanners, #1841).
 */
const HILFE = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
];
/**
 * Die nachgeladene Fassung mit Bildern (#2115) kommt vom Admin (Download oder hochgeladene Datei), nicht aus dem Image.
 * Damit Skripte darin nie mit der Anmeldung von Ablago laufen, liefert der Server sie in einer Sandbox ohne
 * allow-same-origin aus: eigener, leerer Ursprung, kein Zugriff auf Cookies, Speicher oder die API. Seiten, Bilder und
 * Navigation gehen; die Suche (liest localStorage und sitemap.xml) bleibt in dieser Fassung leer.
 */
const SANDBOX = 'sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox allow-downloads';

/** Schnittstellen des Browsers, die Ablago nie braucht (#1264: Konstante, nicht aus den Sprachdateien). */
const BERECHTIGUNGEN = 'geolocation=(), microphone=(), payment=(), usb=()';

export interface Antwort {
  pfad: string;
  https: boolean;
  html: boolean;
  csp: boolean;
}

function vorfahrenAus(e: Einbetten) {
  return `frame-ancestors 'self'${e.urspruenge.map((u) => ` ${u}`).join('')}`;
}

/** Richtlinie für jede Datei der nachgeladenen Fassung mit Bildern (HTML, SVG, alles andere). */
export function hilfeNachgeladenCsp(e: Einbetten): string {
  return [...HILFE, vorfahrenAus(e), SANDBOX].join('; ');
}

export function sicherheitsKoepfe(a: Antwort, e: Einbetten): Record<string, string> {
  const vorfahren = vorfahrenAus(e);
  const k: Record<string, string> = {
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'same-origin',
    'permissions-policy': BERECHTIGUNGEN,
  };
  // X-Frame-Options kennt keine Liste – mit erlaubten Ursprüngen gilt nur frame-ancestors.
  if (!e.urspruenge.length) k['x-frame-options'] = 'SAMEORIGIN';
  if (a.https) k['strict-transport-security'] = 'max-age=31536000';
  if (!a.csp) {
    // Die Handbücher (/hilfe, mkdocs) brauchen eigene Inline-Skripte: eigene Richtlinie (HILFE).
    if (a.html)
      k['content-security-policy'] = [...(a.pfad === '/hilfe' || a.pfad.startsWith('/hilfe/') ? HILFE : OBERFLAECHE), vorfahren].join('; ');
    else k['content-security-policy'] = vorfahren;
  }
  return k;
}
