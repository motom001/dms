/**
 * Prüfstand: den KI-Assistenten (Paket ki_assistent) als zweite Stufe mitmessen. Alle Einstellungen kommen aus
 * Umgebungsvariablen (KI_*), damit ein Lauf auf dem eigenen Rechner oder NAS reproduzierbar ist und der Schlüssel nie in
 * einer Datei, einem Bericht oder einem Protokoll steht. Ohne KI_MODELL bleibt alles wie bisher.
 *
 * Kostenkontrolle über Ablago selbst (Werkbank → Systemzustand → KI-Kosten): Preise je 1 Mio. Token und ein hartes
 * Budget. Ist es erreicht, pausiert Ablago den Dienst; der Prüfstand bricht den Lauf dann ab, statt mit „KI aus“ weiterzumessen.
 */

export const KI_PAKET = 'ki_assistent';
import { execFileSync } from 'node:child_process';
import { isIP } from 'node:net';

const CLAUDE = 'Claude (Anthropic)';
const OPENAI = 'OpenAI-kompatibel';

/** Listenpreise in US-Dollar je 1 Mio. Token (Stand Dezember 2026); andere Modelle über KI_PREIS_EIN/KI_PREIS_AUS. */
export const PREISE = {
  'claude-haiku-5-5': { ein: 0.1, aus: 0.5 },
  'claude-sonnet-5-5': { ein: 2, aus: 10 },
  'claude-opus-5-5': { ein: 4, aus: 20 },
};
/** Ohne KI_BUDGET: höchstens so viel je Lauf (US-Dollar). */
export const BUDGET_STANDARD = 5;

const janein = (v, standard) => {
  if (v === undefined || v === '') return standard;
  if (/^(ja|j|true|1|an|yes|y)$/i.test(v)) return true;
  if (/^(nein|n|false|0|aus|no)$/i.test(v)) return false;
  throw new Error(`Ja/Nein erwartet, bekommen: ${v}`);
};
const zahl = (name, v, min, max) => {
  if (v === undefined || v === '') return undefined;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(`${name} muss zwischen ${min} und ${max} liegen`);
  return n;
};

/** Einstellungen aus der Umgebung; null ohne KI_MODELL. Wirft bei falschen Werten, bevor irgendetwas startet. */
export function kiAusUmgebung(env = process.env) {
  const modell = env.KI_MODELL?.trim();
  if (!modell) return null;
  const roh = (env.KI_ANBIETER ?? '').trim().toLowerCase();
  const claude = roh === '' ? /^claude-/.test(modell) : /claude|anthropic/.test(roh);
  if (roh && !claude && !/openai|ollama|kompatibel/.test(roh)) throw new Error(`KI_ANBIETER „${env.KI_ANBIETER}“: claude oder openai`);
  const schluessel = (env.KI_SCHLUESSEL || (claude ? env.ANTHROPIC_API_KEY : '') || '').trim();
  if (claude && !schluessel) throw new Error('Für Claude fehlt KI_SCHLUESSEL (API-Schlüssel aus der Claude Console)');
  const dienst = (env.KI_DIENST?.trim() || (claude ? 'https://api.anthropic.com/v1' : '')).replace(/\/+$/, '');
  if (!dienst) throw new Error('KI_DIENST fehlt (Adresse des Dienstes, z. B. http://ollama:11434/v1)');
  const listenpreis = PREISE[modell];
  const preis = {
    ein: zahl('KI_PREIS_EIN', env.KI_PREIS_EIN, 0, 1000) ?? listenpreis?.ein ?? 0,
    aus: zahl('KI_PREIS_AUS', env.KI_PREIS_AUS, 0, 1000) ?? listenpreis?.aus ?? 0,
  };
  // Ohne Preis keine Kostengrenze: nur für einen ausdrücklich kostenlosen Dienst (z. B. Ollama im eigenen Netz).
  const kostenlos = janein(env.KI_KOSTENLOS, false);
  if (!preis.ein && !preis.aus && !kostenlos)
    throw new Error(
      `Preis für ${modell} unbekannt: KI_PREIS_EIN und KI_PREIS_AUS (US-Dollar je 1 Mio. Token) angeben – oder KI_KOSTENLOS=ja für einen Dienst ohne Kosten`,
    );
  // Wann die Vorberechnung den Dienst fragt (#1933): nur bei unsicheren Briefen (Vorgabe in Ablago) oder bei jedem.
  const wann = env.KI_WANN?.trim().toLowerCase() || undefined;
  if (wann && wann !== 'unsicher' && wann !== 'immer') throw new Error(`KI_WANN „${env.KI_WANN}“: unsicher oder immer`);
  const budget = zahl('KI_BUDGET', env.KI_BUDGET, 0.01, 10000) ?? (preis.ein || preis.aus ? BUDGET_STANDARD : null);
  return {
    anbieter: claude ? CLAUDE : OPENAI,
    dienst,
    modell,
    schluessel,
    antwortlaenge: zahl('KI_ANTWORTLAENGE', env.KI_ANTWORTLAENGE, 64, 4096),
    kontext: zahl('KI_KONTEXT', env.KI_KONTEXT, 2048, 131072),
    zeitgrenze: zahl('KI_ZEITGRENZE', env.KI_ZEITGRENZE, 10, 55),
    hinweisAusfuellen: env.KI_HINWEIS_AUSFUELLEN?.trim() || undefined,
    hinweisWohin: env.KI_HINWEIS_WOHIN?.trim() || undefined,
    klassifizieren: janein(env.KI_KLASSIFIZIEREN, true),
    dienstZeigen: janein(env.KI_DIENST_ZEIGEN, true),
    ausfuellen: janein(env.KI_AUSFUELLEN, true),
    ...(wann ? { wann } : {}),
    preis,
    budget,
  };
}

/** Adressen aus dem eigenen Netz: privat, Loopback, Link-Local, ULA (IPv4 und IPv6). */
function heimnetzIp(host) {
  const h = host.replace(/^\[|\]$/g, '').toLowerCase();
  if (isIP(h) === 4) {
    const [a, b] = h.split('.').map(Number);
    return (
      a === 10 ||
      a === 127 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 169 && b === 254) ||
      (a === 100 && b >= 64 && b <= 127)
    );
  }
  if (isIP(h) === 6) return h === '::1' || /^f[cd]/.test(h) || /^fe[89ab]/.test(h) || /^::ffff:/.test(h);
  return false;
}

/**
 * Wie der Dienst im Bericht steht (#1698): nur der Hostname – ohne Schema, Port, Pfad und Zugangsdaten. Eine IP aus dem
 * eigenen Netz wird zu „eigenes Netz“; mit KI_DIENST_ZEIGEN=nein steht da nur „ausgeblendet“.
 */
export function dienstFuerBericht(dienst, zeigen = true) {
  if (!zeigen) return 'ausgeblendet';
  let host;
  try {
    host = new URL(dienst).hostname;
  } catch {
    return 'ausgeblendet';
  }
  return heimnetzIp(host) ? 'eigenes Netz' : host;
}

/**
 * Was in den Bericht darf: alles außer dem Schlüssel; der Dienst nur als Hostname (siehe oben); eigene Hinweise im
 * Wortlaut (sie sind Teil des Versuchs).
 */
export function kiBeschreibung(ki) {
  if (!ki) return null;
  const { schluessel: _, dienstZeigen, ...rest } = ki;
  return { ...rest, dienst: dienstFuerBericht(ki.dienst, dienstZeigen !== false) };
}

const git = (wurzel, ...args) => {
  try {
    return execFileSync('git', ['-C', wurzel, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
};

/**
 * Nur der Demo-Satz geht an einen KI-Dienst (#1698): der Ordner `demodaten` in einem Klon von motom001/dms-grundlagen.
 * Ein anderer Satz – etwa eigene Post – wird abgelehnt, bevor Ablago aufgebaut wird. Schutz vor einem Versehen, kein
 * Schutz vor Absicht.
 */
export function pruefeDemoSatz(wurzel) {
  const quelle = git(wurzel, 'remote', 'get-url', 'origin');
  const teil = git(wurzel, 'rev-parse', '--show-prefix');
  if (!/github\.com[/:]motom001\/dms-grundlagen(\.git)?\/?$/.test(quelle) || teil !== 'demodaten/')
    throw new Error(
      `Mit --ki nur der Demo-Satz: der Ordner demodaten in einem Klon von motom001/dms-grundlagen (bekommen: ${wurzel}${quelle ? `, Quelle ${quelle}` : ', kein Git-Klon'})`,
    );
}

/**
 * „Was Ablago darf“, Frage 1: auch Helfer, die Dienste im Netz nutzen – sonst installiert Ablago den KI-Assistenten nicht.
 * Wie in der Werkbank nur mit frischer Anmeldung (der Prüfstand hat sich gerade angemeldet). Vor dem Installieren aufrufen.
 */
export async function erlaubeNetz(api) {
  const d = await api.json('GET', '/api/werkbank/darf');
  if (d?.pakete !== 'netz') await api.json('PUT', '/api/werkbank/darf', { body: { pakete: 'netz', selbst: d?.selbst ?? 'vorschlag' } });
}

/**
 * Paket einrichten wie ein Administrator in der Werkbank: Einstellungen (Adresse bestätigt), Preise und hartes Budget,
 * Standard für „Aus Dokument ausfüllen“ mit bestätigtem Datenabfluss (erst dann fragt Ablago das Paket bei „Wohin gehört
 * das?“). „Was die KI lesen darf“ steht in einer frischen Ablage auf „alle Bereiche“.
 */
export async function richteKiEin(api, ki, log) {
  const pfad = `/api/werkbank/pakete/${KI_PAKET}/einstellungen`;
  const alt = await api.json('GET', pfad);
  const werte = {
    ...(alt?.werte ?? {}),
    anbieter: ki.anbieter,
    dienst: ki.dienst,
    modell: ki.modell,
    schluessel: ki.schluessel || null,
    klassifizieren: ki.klassifizieren,
    erkennen: ki.ausfuellen,
    ...(ki.antwortlaenge !== undefined ? { antwortlaenge: ki.antwortlaenge } : {}),
    ...(ki.kontext !== undefined ? { kontext: ki.kontext } : {}),
    ...(ki.zeitgrenze !== undefined ? { erkennen_sekunden: ki.zeitgrenze } : {}),
    ...(ki.hinweisAusfuellen !== undefined ? { hinweis_erkennen: ki.hinweisAusfuellen } : {}),
    ...(ki.hinweisWohin !== undefined ? { hinweis_klassifizieren: ki.hinweisWohin } : {}),
  };
  await api.json('PUT', pfad, { body: { werte, adresseBestaetigt: true } });
  if (ki.preis.ein || ki.preis.aus)
    await api.json('PUT', '/api/werkbank/system/extern/kosten', {
      body: { preise: { [KI_PAKET]: ki.preis }, waehrung: 'USD', budget: ki.budget, hart: ki.budget !== null },
    });
  await api.json('PUT', '/api/werkbank/erkennung', { body: { paket: KI_PAKET, abfluss: true, ...(ki.wann ? { kiWann: ki.wann } : {}) } });
  // Verbindung testen: falscher Schlüssel oder Modellname fällt hier auf, nicht erst nach 582 Dokumenten.
  const t = await api
    .json('POST', `/api/werkbank/pakete/${KI_PAKET}/aktionen/verbindung_testen`)
    .catch((e) => ({ ok: false, text: e.message }));
  log(`KI-Assistent: ${ki.anbieter}, Modell ${ki.modell}${ki.budget ? `, Budget ${ki.budget} USD` : ''} – ${t?.text ?? '?'}`);
  if (t?.ok === false) throw new Error(`KI-Dienst nicht erreichbar: ${t.text}`);
}

/** Verbrauch des Pakets in diesem Lauf (frische Ablago: alle Aufrufe gehören dazu) und Stand des Budgets. */
export async function kiVerbrauch(api, ki) {
  const u = await api.json('GET', `/api/werkbank/pakete/${KI_PAKET}/extern?stunden=720`).catch(() => null);
  const s = await api.json('GET', '/api/werkbank/system/extern?stunden=1').catch(() => null);
  const zeilen = (u?.dienste ?? []).filter((d) => d.paket === KI_PAKET);
  const summe = (k) => zeilen.reduce((n, d) => n + (Number(d[k]) || 0), 0);
  const tokenEin = summe('tokenEin');
  const tokenAus = summe('tokenAus');
  return {
    aufrufe: summe('anzahl'),
    fehler: summe('fehler'),
    zeitueberschreitungen: summe('zeit'),
    tokenEin,
    tokenAus,
    kostenUsd: Math.round(((tokenEin * ki.preis.ein + tokenAus * ki.preis.aus) / 1_000_000) * 10_000) / 10_000,
    budgetErreicht: !!s?.budget?.erreicht,
  };
}
