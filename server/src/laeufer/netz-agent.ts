/**
 * Geprüfte Verbindungen des Paket-Läufers (#1628, #2164; aus prozess.ts): öffentliche Ziele für Manifest- und
 * Benutzer-Adressen, Heimnetz nur für Hosts, die der Admin für Benutzer-Adressen freigegeben hat.
 */
import { isIP } from 'node:net';
import { adresseErlaubt, dnsAlle, pruefendesLookup, type Aufloesen } from '../grundlagen/netzadressen';

/**
 * Verbindungen für Manifest-Adressen (#1628): wie „URL aufrufen“ ohne Heimnetz (`pruefendesLookup`) – jede aufgelöste
 * Adresse wird beim Verbinden geprüft, private, Loopback- und Link-Local-Adressen sind gesperrt, kein zweites Auflösen.
 * `fetch` von Node nimmt dafür einen eigenen Dispatcher; dessen Klasse (Agent aus dem in Node eingebauten undici) holen
 * wir vom globalen Dispatcher (`agentKlasse`), damit keine Abhängigkeit dazukommt. Fehlt sie, ist das Netz für Manifest-Adressen zu
 * (lieber kein Abruf als einer ohne Prüfung) – der Test `laeufer-manifest-netz` hält fest, dass es sie gibt.
 */
let oeffentlich: unknown = null;

type AgentKlasse = new (o: unknown) => unknown;
const DISPATCHER_SCHLUESSEL = /^undici\.globalDispatcher\.(\d+)$/;

/**
 * Die Klasse `Agent` des in Node eingebauten undici – vom globalen Dispatcher. Der Schlüssel dafür wechselt mit der
 * undici-Version (Node 22: `…globalDispatcher.1`, ab Node 26 `…globalDispatcher.2`, unter `.1` dann nur eine Hülle);
 * genommen wird der höchste, dessen Wert ein `Agent` ist. Nichts gefunden → null (Netz für Manifest-Adressen zu).
 */
function agentKlasse(): AgentKlasse | null {
  const g = globalThis as unknown as Record<symbol, { constructor?: unknown } | undefined>;
  const kandidaten = Object.getOwnPropertySymbols(g)
    .map((s) => ({ s, nr: Number(DISPATCHER_SCHLUESSEL.exec(s.description ?? '')?.[1] ?? NaN) }))
    .filter((k) => Number.isFinite(k.nr))
    .sort((x, y) => y.nr - x.nr);
  for (const { s } of kandidaten) {
    const k = g[s]?.constructor;
    if (typeof k === 'function' && k.name === 'Agent') return k as AgentKlasse;
  }
  return null;
}

export async function oeffentlichesNetz(aufloesen: Aufloesen = dnsAlle): Promise<unknown> {
  if (oeffentlich && aufloesen === dnsAlle) return oeffentlich;
  const d = await pruefenderAgent(false, aufloesen);
  if (aufloesen === dnsAlle) oeffentlich = d;
  return d;
}

/** Agent mit geprüftem `lookup` (#1628); null ohne Agent-Klasse (dann bleibt das Netz zu). */
async function pruefenderAgent(heimnetz: boolean, aufloesen: Aufloesen): Promise<unknown> {
  // Der globale Dispatcher entsteht erst beim ersten Abruf.
  if (!agentKlasse())
    await fetch('data:,').catch(() => {
      // Nur damit der globale Dispatcher entsteht; scheitert das, fehlt unten die Klasse und das Netz bleibt zu.
    });
  const Agent = agentKlasse();
  return Agent ? new Agent({ connect: { lookup: pruefendesLookup(heimnetz, aufloesen) } }) : null;
}

/**
 * Verbindungen zu einem Host, den der Admin für Benutzer-Adressen im Heimnetz freigegeben hat (#2164): Heimnetz
 * erlaubt, Metadaten-Adressen und „dieses Netz“ weiter nie – geprüft beim Verbinden wie bei `oeffentlichesNetz`.
 */
let heimnetz: unknown = null;
export async function heimnetzNetz(aufloesen: Aufloesen = dnsAlle): Promise<unknown> {
  if (heimnetz && aufloesen === dnsAlle) return heimnetz;
  const d = await pruefenderAgent(true, aufloesen);
  if (aufloesen === dnsAlle) heimnetz = d;
  return d;
}

/** Steht im Host einer Manifest-Adresse gleich eine IP, gibt es nichts aufzulösen – sie wird hier geprüft (#1628). */
export function manifestHostGesperrt(url: string): boolean {
  const host = new URL(url).hostname.replace(/^\[|\]$/g, '');
  return isIP(host) !== 0 && !adresseErlaubt(host, false);
}
