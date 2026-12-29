import type { ShortEntry, ShortState } from '@basis-app/server/sign-in';
import type { KurzEintrag, Kurzzustand } from './kurzzustand';

const eintrag = (x: KurzEintrag): ShortEntry => ({ key: x.schluessel, count: x.anzahl, value: x.wert, until: x.bis });

/**
 * Der Kurzzustand, wie ihn die Bausteine aus basis-app erwarten. `arten` übersetzt ihre Namen in die von Ablago, damit
 * laufende Einträge (Sperren, Zähler) nach einem Update weiter gelten.
 */
export function alsShortState(k: Kurzzustand, arten: Record<string, string> = {}): ShortState {
  const art = (kind: string) => arten[kind] ?? kind;
  return {
    async count(kind, key, windowMs, o = {}) {
      const { anzahl, bis } = await k.zaehle(art(kind), key, windowMs, { gleitend: o.sliding, um: o.by });
      return { count: anzahl, until: bis };
    },
    add: (kind, key, by) => k.erhoehe(art(kind), key, by),
    async get(kind, key) {
      const x = await k.lies(art(kind), key);
      return x && eintrag(x);
    },
    list: async (kind, prefix, max) => (await k.liste(art(kind), prefix, max)).map(eintrag),
    set: (kind, key, value, until, count) => k.setze(art(kind), key, value, until, count),
    claim: (kind, key, ttlMs, value) => k.belege(art(kind), key, ttlMs, value),
    async take(kind, key) {
      const x = await k.nimm(art(kind), key);
      return x && eintrag(x);
    },
    delete: (kind, key, o) => k.loesche(art(kind), key, o?.prefix ? { praefix: true } : undefined),
    cleanUp: () => k.raeumeAuf(),
  };
}
