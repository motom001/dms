/**
 * Registrierbare Domain eines Hosts (#2164) nach der Public Suffix List (eingebaute Kopie, `public-suffix-liste.ts`):
 * `p42-caldav.icloud.com` → `icloud.com`, `cloud.example.co.uk` → `example.co.uk`. Der Paket-Läufer erlaubt einem Paket
 * damit Hosts derselben Domain wie die Adresse, die ein Benutzer eingetragen hat (Weiterleitungen beim Anbieter).
 *
 * Regeln wie auf publicsuffix.org: die längste passende Regel gilt, eine Ausnahme (`!www.ck`) vor allen, ohne passende
 * Regel gilt `*` (die letzte Stelle). Eine Domain unter einer Endung aus dem privaten Teil der Liste (`*.github.io`,
 * `*.duckdns.org`) gehört dort oft jemand anderem – sie bekommt keine registrierbare Domain (null).
 */
import { isIP } from 'node:net';
import { PSL_ICANN, PSL_PRIVAT } from './public-suffix-liste';

type Art = 'icann' | 'privat';
let regeln: Map<string, Art> | null = null;

function lade(): Map<string, Art> {
  if (regeln) return regeln;
  const m = new Map<string, Art>();
  for (const [text, art] of [
    [PSL_ICANN, 'icann'],
    [PSL_PRIVAT, 'privat'],
  ] as const)
    for (const r of text.split('\n')) if (r) m.set(r, art);
  regeln = m;
  return m;
}

/** Endung (Public Suffix) eines Hosts in Kleinbuchstaben und ASCII, mit der Art der Regel. */
export function oeffentlicheEndung(host: string): { endung: string; art: Art } | null {
  const h = host.toLowerCase().replace(/\.$/, '');
  if (!h || isIP(h.replace(/^\[|\]$/g, '')) || h.split('.').some((l) => !l)) return null;
  const r = lade();
  const labels = h.split('.');
  // Ausnahmen zuerst: `!city.kawasaki.jp` macht `kawasaki.jp` zur Endung, nicht `city.kawasaki.jp`.
  for (let i = 0; i < labels.length; i++) {
    const art = r.get(`!${labels.slice(i).join('.')}`);
    if (art) return { endung: labels.slice(i + 1).join('.'), art };
  }
  for (let i = 0; i < labels.length; i++) {
    const rest = labels.slice(i).join('.');
    const genau = r.get(rest);
    if (genau) return { endung: rest, art: genau };
    const stern = i + 1 < labels.length ? r.get(`*.${labels.slice(i + 1).join('.')}`) : undefined;
    if (stern) return { endung: rest, art: stern };
  }
  return { endung: labels[labels.length - 1], art: 'icann' };
}

/**
 * Registrierbare Domain (Endung plus ein Teil davor); null bei IP-Adressen, wenn der Host selbst eine Endung ist oder
 * die Endung aus dem privaten Teil der Liste kommt.
 */
export function registrierbareDomain(host: string): string | null {
  const e = oeffentlicheEndung(host);
  if (!e || e.art === 'privat') return null;
  const h = host.toLowerCase().replace(/\.$/, '');
  if (h === e.endung) return null;
  const vorne = h.slice(0, h.length - e.endung.length - 1).split('.');
  return `${vorne[vorne.length - 1]}.${e.endung}`;
}
