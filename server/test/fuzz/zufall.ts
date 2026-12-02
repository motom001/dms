/**
 * Zufall mit Startwert für die Fuzz-Tests (#823, Erkennung): wiederholbar, ohne Abhängigkeit (mulberry32). Ein Fund
 * nennt Startwert und Fall; mit beidem lässt er sich genau so wieder erzeugen.
 */
export function zufall(seed: number) {
  let a = seed >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { r, n: (max: number) => Math.floor(r() * max), aus: <T>(l: readonly T[]) => l[Math.floor(r() * l.length)] };
}
export type Zufall = ReturnType<typeof zufall>;
