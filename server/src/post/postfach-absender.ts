/** Passt der Absender zum Filter (Adresse genau oder Domain samt Subdomains)? */
export function absenderPasst(adresse: string, filter: string[]): boolean {
  if (!filter.length) return true;
  const a = adresse.toLowerCase();
  const domain = a.split('@')[1] ?? '';
  return filter.some((f) => (f.includes('@') ? a === f : domain === f || domain.endsWith(`.${f}`)));
}
