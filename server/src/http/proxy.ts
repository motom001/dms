import { BlockList, isIP } from 'node:net';
import { t } from '../sprache/sprache';
import { istPrivat } from '../datenschutz/abruf';
import { eigeneGateways, type Gateways } from './gateway';
import { eigeneProxys } from './eigene-proxys';

/**
 * Wem das DMS die Angaben eines Reverse-Proxys glaubt (X-Forwarded-For/-Proto/-Host; #234).
 *
 * - nicht gesetzt oder `auto`: dem eigenen Rechner und privaten Netzen (Loopback, Link-Local,
 *   10/8, 172.16/12, 192.168/16, fc00::/7) – **außer den Gateways der eigenen Netze** (#1355). Über das Gateway
 *   des Docker-Netzes können in manchen Aufbauten (Userland-Proxy, Docker Desktop, Rootless Docker) auch Anfragen
 *   aus dem Internet ankommen; ein Gateway gilt deshalb nie von selbst als Proxy. Ein Reverse-Proxy auf dem Rechner
 *   selbst (er spricht über das Gateway mit dem Container) wird ausdrücklich eingetragen, z. B. `172.17.0.1`.
 * - `false`: niemandem, `true`: allen.
 * - sonst eine Liste von Adressen oder Netzen, durch Komma getrennt (z. B. `172.18.0.0/16`).
 */
export type ProxyVertrauen = boolean | string[] | ((adresse: string, hop: number) => boolean);

/** Benannte Netze, die ABLAGO_TRUST_PROXY als Liste annimmt (Fastify, proxy-addr). */
const PRIVATE_NETZE = ['loopback', 'linklocal', 'uniquelocal'];

const gueltig = (x: string) => {
  if (PRIVATE_NETZE.includes(x)) return true;
  const [ip, maske, ...rest] = x.split('/');
  if (rest.length || !isIP(ip)) return false;
  if (maske === undefined) return true;
  const max = isIP(ip) === 4 ? 32 : 128;
  return /^\d{1,3}$/.test(maske) && Number(maske) <= max;
};

/**
 * `auto` (#1355): private Gegenstellen, ein Gateway eines eigenen Netzes nur, wenn es in der Werkbank bestätigt ist
 * (#2599). Für Fastify (`trustProxy`); so gemeldete Adressen dienen zum Zählen, nicht für Ausnahmen (`adressHerkunft`).
 */
function automatischesVertrauen(gateways: Gateways = eigeneGateways): (adresse: string) => boolean {
  return (adresse) => istPrivat(adresse) && (!gateways.ist(adresse) || eigeneProxys.ist(adresse));
}

/**
 * Steht die Adresse in einer ausdrücklich gesetzten Liste `ABLAGO_TRUST_PROXY` – als Adresse oder Netz (#1355)? Nur dann
 * zählt ein Gateway als Proxy. Benannte Netze
 * (`uniquelocal` …) zählen nicht: Sie nennen das Gateway nicht ausdrücklich.
 */
export function ausdruecklichVertraut(vertrauen: ProxyVertrauen | undefined, adresse: string | undefined): boolean {
  if (!Array.isArray(vertrauen) || !adresse) return false;
  const a = adresse.replace(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i, '$1').replace(/%.*$/, '');
  const f = isIP(a);
  if (!f) return false;
  const liste = new BlockList();
  for (const x of vertrauen) {
    const [ip, m] = x.split('/');
    const g = isIP(ip);
    if (!g) continue;
    if (m === undefined) liste.addAddress(ip, g === 6 ? 'ipv6' : 'ipv4');
    else liste.addSubnet(ip, Number(m), g === 6 ? 'ipv6' : 'ipv4');
  }
  return liste.check(a, f === 6 ? 'ipv6' : 'ipv4');
}

/** Benannte Netze, wie Fastify (proxy-addr) sie auflöst. */
const BENANNT: Readonly<Record<string, readonly string[]>> = {
  loopback: ['127.0.0.1/8', '::1/128'],
  linklocal: ['169.254.0.0/16', 'fe80::/10'],
  uniquelocal: ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', 'fc00::/7'],
};

/** Deckt die Liste `ABLAGO_TRUST_PROXY` die Adresse ab – als Adresse, Netz oder benanntes Netz? */
export const stehtInListe = (vertrauen: string[], adresse: string): boolean =>
  ausdruecklichVertraut(
    vertrauen.flatMap((x) => BENANNT[x] ?? [x]),
    adresse,
  );

/**
 * Ein ganzes Netz statt der Adresse des Proxys (#1465): der erste Eintrag in einer Liste `ABLAGO_TRUST_PROXY`, der die Adresse
 * als **Netz** abdeckt – mit kürzerer Maske als eine einzelne Adresse oder als benanntes Netz (`uniquelocal` …). Eine
 * einzeln eingetragene Adresse (auch `/32` bzw. `/128`) zählt nicht. null: kein solcher Eintrag. Nur für den Hinweis;
 * wem Ablago glaubt, bestimmt allein `proxyVertrauen`.
 */
export function netzStattAdresse(vertrauen: ProxyVertrauen | undefined, adresse: string | undefined): string | null {
  if (!Array.isArray(vertrauen) || !adresse) return null;
  const a = adresse.replace(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i, '$1').replace(/%.*$/, '');
  const f = isIP(a);
  if (!f) return null;
  for (const eintrag of vertrauen) {
    const liste = new BlockList();
    for (const x of BENANNT[eintrag] ?? [eintrag]) {
      const [ip, m] = x.split('/');
      const g = isIP(ip);
      if (!g || m === undefined || Number(m) >= (g === 6 ? 128 : 32)) continue;
      liste.addSubnet(ip, Number(m), g === 6 ? 'ipv6' : 'ipv4');
    }
    if (liste.check(a, f === 6 ? 'ipv6' : 'ipv4')) return eintrag;
  }
  return null;
}

/**
 * Hinweis „Trage nur die Adresse deines Proxys ein“ (#1465): Kam in den letzten 24 Stunden eine Anfrage direkt vom
 * Gateway (`stand`), und deckt ein Netz in `ABLAGO_TRUST_PROXY` das Gateway ab, glaubt Ablago auch Anfragen, die nur über das
 * Gateway kommen (Userland-Proxy). Ohne solche Anfragen oder mit der einzelnen Adresse: null.
 */
export function proxyNetzHinweis(
  vertrauen: ProxyVertrauen | undefined,
  stand: { adresse: string; zuletzt: string } | null,
): { netz: string; adresse: string; zuletzt: string } | null {
  const netz = stand ? netzStattAdresse(vertrauen, stand.adresse) : null;
  return stand && netz ? { netz, adresse: stand.adresse, zuletzt: stand.zuletzt } : null;
}

export function proxyVertrauen(
  wert: string | undefined,
  gateways: Gateways = eigeneGateways,
): { trust: ProxyVertrauen; text: string; fehler?: string } {
  const w = (wert ?? '').trim();
  if (!w || w.toLowerCase() === 'auto')
    return { trust: automatischesVertrauen(gateways), text: t('meldungen.proxy.automatisch-eigener-rechner-und') };
  // „aus“ in den üblichen Schreibweisen (#1350).
  if (['false', '0', 'no', 'off', 'nein'].includes(w.toLowerCase())) return { trust: false, text: t('meldungen.proxy.aus') };
  if (w.toLowerCase() === 'true') return { trust: true, text: t('meldungen.proxy.alle-absender') };
  const liste = w
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
  const falsch = liste.filter((x) => !gueltig(x));
  // Ungültiger Wert (#1350): im Zweifel die strengere Einstellung – niemandem glauben, nicht „auto“.
  if (falsch.length || !liste.length) {
    return {
      trust: false,
      text: t('meldungen.proxy.aus'),
      fehler: t('meldungen.proxy.trust-proxy-ist-keine', { wert: falsch.join(', ') || w }),
    };
  }
  return { trust: liste, text: liste.join(', ') };
}

type Koepfe = Record<string, string | string[] | undefined>;
const ersterWert = (k: Koepfe, n: string) => {
  const v = k[n];
  return (Array.isArray(v) ? v[0] : v)?.split(',')[0]?.trim() || undefined;
};

/**
 * Schema und Host, mit denen Ablago Links baut, Cookies als `Secure` markiert, HSTS sendet und – ohne gepflegte Adresse –
 * OIDC-Rückleitung und Passkey-RP bestimmt (#1355).
 *
 * Bei `auto` glaubt Fastify dem Gateway nicht (`req.ip` und die Sperre je IP hängen daran). Ein Reverse-Proxy
 * auf demselben Rechner kommt aber genau über das Gateway; ohne `X-Forwarded-Proto` sähe Ablago dann `http` und bräche
 * die Anmeldung über einen Anbieter oder mit Passkey, bevor jemand den Hinweis in der Werkbank liest. Darum zählen hier –
 * und nur hier – `X-Forwarded-Proto` und `X-Forwarded-Host` einer Gateway-Gegenstelle, wie vor #1355. Das gibt keinem
 * Absender mehr, als er über den Kopf `Host` ohnehin bestimmt; über die Herkunft entscheidet es nichts.
 * Mit `ABLAGO_TRUST_PROXY=false` oder einer Liste gilt allein, was Fastify bestimmt hat.
 */
export function ursprungAus(
  req: { protocol: string; host: string; socket?: { remoteAddress?: string }; headers: Koepfe },
  vertrauen: ProxyVertrauen | undefined,
  gateways: Gateways = eigeneGateways,
): { https: boolean; ursprung: string } {
  let protokoll = req.protocol;
  let host = req.host;
  if (typeof vertrauen === 'function' && gateways.ist(req.socket?.remoteAddress)) {
    const p = ersterWert(req.headers, 'x-forwarded-proto')?.toLowerCase();
    if (p === 'https' || p === 'http') protokoll = p;
    const h = ersterWert(req.headers, 'x-forwarded-host');
    if (h && /^[a-z0-9.-]+(:\d{1,5})?$|^\[[0-9a-f:.]+\](:\d{1,5})?$/i.test(h)) host = h;
  }
  return { https: protokoll === 'https', ursprung: `${protokoll}://${host}` };
}
