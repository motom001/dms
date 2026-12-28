import { istPrivat } from '../datenschutz/abruf';
import { eigeneProxys, type EigeneProxys } from './eigene-proxys';
import { eigeneGateways, normaleAdresse, type Gateways } from './gateway';
import { ausdruecklichVertraut, stehtInListe, type ProxyVertrauen } from './proxy';

/** Köpfe, mit denen ein Reverse-Proxy die Adresse des Geräts weitergibt. */
const WEITERGELEITET = ['x-forwarded-for', 'forwarded', 'x-real-ip'];

export interface AdressHerkunft {
  /** Adresse, die Ablago selbst oder ein genannter Proxy gesehen hat; null, wenn sie nur gemeldet ist. */
  gesehen: string | null;
  /** Gegenstelle, die Adressen meldet, aber nicht genannt ist – für „Das ist mein Proxy“. */
  unbestaetigt: string | null;
}

/**
 * Woher weiß Ablago die Adresse dieser Anfrage? Geht die Kette der gemeldeten Adressen von der direkten Gegenstelle
 * aus rückwärts, solange jede Station ein genannter Proxy ist. Die erste andere Adresse hat ein genannter Proxy selbst
 * gesehen; was davor steht, hat nur jemand behauptet.
 */
export function adressHerkunft(
  a: { peer?: string; kopf: (name: string) => string | undefined },
  vertrauen: ProxyVertrauen | undefined,
  gateways: Gateways = eigeneGateways,
  proxys: Pick<EigeneProxys, 'ist'> = eigeneProxys,
): AdressHerkunft {
  const automatisch = typeof vertrauen === 'function';
  const genannt = (x: string) => {
    if (automatisch) return proxys.ist(x);
    if (!Array.isArray(vertrauen)) return false;
    // Ein Gateway muss selbst dastehen, ein benannter Bereich wie `uniquelocal` genügt nicht (#1355).
    return gateways.ist(x) ? ausdruecklichVertraut(vertrauen, x) : stehtInListe(vertrauen, x);
  };
  const angebot = (x: string) => (automatisch && istPrivat(x) ? x : null);

  const peer = normaleAdresse(a.peer);
  if (!peer) return { gesehen: null, unbestaetigt: null };
  // Auch ohne Meldung verdeckt ein Gateway, wer dahinter anfragt.
  const alsGeraet = (x: string) => (gateways.ist(x) && !genannt(x) ? null : x);
  if (!WEITERGELEITET.some((k) => a.kopf(k)?.trim())) return { gesehen: alsGeraet(peer), unbestaetigt: null };
  if (!genannt(peer)) return { gesehen: null, unbestaetigt: a.kopf('x-forwarded-for')?.trim() ? angebot(peer) : null };

  const kette = (a.kopf('x-forwarded-for') ?? '')
    .split(',')
    .map((x) => normaleAdresse(x))
    .filter(Boolean)
    .reverse();
  for (const [i, x] of kette.entries()) {
    if (genannt(x)) continue;
    const weitere = i < kette.length - 1;
    return { gesehen: alsGeraet(x), unbestaetigt: weitere ? angebot(x) : null };
  }
  return { gesehen: null, unbestaetigt: null };
}
