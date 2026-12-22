/**
 * Kennung einer Rolle (#2244): Name ihres Ordners im Eingangsordner (`rolle-<kennung>`). Kleinbuchstaben, Ziffern und
 * Bindestrich, 2–40 Zeichen, eindeutig. Ablago bildet sie aus dem Namen; beim Umbenennen bleibt sie.
 */
export const ROLLENKENNUNG_MAX = 40;
export const istRollenkennung = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])$/.test(v);

/** Kennung aus dem Namen: „Steuern und Finanzen“ → `steuern-und-finanzen`; schon vergeben → mit Zahl dahinter. */
export function rollenkennungAus(name: string, vergeben: Iterable<string> = []): string {
  const da = new Set(vergeben);
  const roh = name
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-');
  const kurz = (s: string, n: number) => s.slice(0, n).replace(/^-+|-+$/g, '');
  const basis = kurz(roh.replace(/^-+/, ''), ROLLENKENNUNG_MAX);
  const erste = basis.length >= 2 ? basis : basis ? `rolle-${basis}` : 'rolle';
  if (!da.has(erste)) return erste;
  for (let n = 2; ; n++) {
    const k = `${kurz(erste, ROLLENKENNUNG_MAX - `-${n}`.length)}-${n}`;
    if (!da.has(k)) return k;
  }
}
