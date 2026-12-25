#!/usr/bin/env node
/**
 * Risikosteckbrief der Abhängigkeiten, einmal im Quartal halb automatisch (#1469, Vorlage #1413).
 *
 * Grundlage sind die Bestandteile des neuesten Releases (ablago-bestandteile.csv, #1412; nicht `:stabil`, #1819): alles
 * im Betrieb, mit Ebene und Herkunft. Die Kopfzeile nennt zusätzlich die Version, die gerade `:stabil` ist. Je Paket der Ebene 1 kommen dazu:
 *   npm:    npm-Registry (Versionen, Daten, Pflegende, „deprecated“, Herkunftsnachweis), OSV, OpenSSF-Scorecard
 *   Alpine: APKINDEX des Alpine-Zweigs (dasselbe wie pkgs.alpinelinux.org), OSV (Alpine), Upstream-Version über
 *           release-monitoring.org; für Programme, die fremde Dateien lesen, zusätzlich die Version in Debian
 *   Node.js und Alpine-Basis: endoflife.date
 * Von den mitgebrachten Paketen (Ebene 2+) nennt der Steckbrief nur die auffälligen.
 *
 * Automatisch markiert: als veraltet markiert, neue Major-Version (bei Kalender-Versionen: Abstand in Monaten), neu im
 * Baum, Wechsel der Pflegenden, feste Auslöser (FESTE_AUSLOESER, FREMDE_DATEIEN). Zeitgrenzen („24 Monate ohne
 * Version“, „12 Monate ohne Version“) markieren nur in dem Steckbrief, in dem sie überschritten werden; danach steht das
 * Alter nur noch in der Zeile, die Bewertung bleibt (#1819). Bewertung und Vorschlag kommen aus
 * .github/risikosteckbrief.json (letzter Stand von Hand); wo etwas markiert ist oder die Bewertung fehlt, steht
 * „neu bewerten“. Ob eine Meldung **unsere** Version betrifft, steht bewusst nicht im Steckbrief (öffentliches Issue):
 * das zeigen der Sicherheits-Reiter (#1417) und die Dependabot-Hinweise. Gezählt werden nur veröffentlichte Meldungen
 * zum Paket insgesamt.
 *
 * Aufruf (risikosteckbrief.yml):
 *   node .github/werkzeuge/risikosteckbrief.mjs --csv <release.csv> --tag v1.2.3 [--stabil-tag v1.1.5]
 *        [--vorher-csv <älteres.csv> --vorher-tag v1.1.0 --vorher-datum <ISO>] --aus <steckbrief.md>
 * Ohne Netz zu einer Quelle steht dort „nicht abrufbar“, und die Quelle steht unter „Grenzen“.
 *
 * Tests: node --test .github/werkzeuge/risikosteckbrief.test.mjs
 */
import { gunzipSync } from 'node:zlib';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ausCsv, imBetrieb } from './bestandteile.mjs';
import { apkVergleich, upstreamVersion } from './upstream-abgleich.mjs';

export const QUELLEN = {
  npm: 'https://registry.npmjs.org',
  osv: 'https://api.osv.dev/v1/query',
  scorecard: 'https://api.securityscorecards.dev/projects',
  alpine: 'https://dl-cdn.alpinelinux.org/alpine',
  anitya: 'https://release-monitoring.org/api/v2/projects/',
  debian: 'https://sources.debian.org/api/src',
  eol: 'https://endoflife.date/api',
};
const BEWERTUNG = join(import.meta.dirname, '..', 'risikosteckbrief.json');

/** Feste Auslöser (#1413, #1469): so viele Monate ohne Version → neu bewerten. */
export const FESTE_AUSLOESER = { postgres: 12, 'pdf-lib': 12 };
/** Programme und Pakete, die fremde Dateien lesen (Herkunftsname bei Alpine): jede neue Meldung → neu bewerten. */
export const FREMDE_DATEIEN = ['poppler', 'qpdf', 'mailparser', 'pdf-lib', 'yaml'];
/**
 * Projekte bei release-monitoring.org, wo die Namenssuche mehrere Treffer hat: feste Projekt-ID (#1819). Beim Namen
 * „qpdf“ steht dort zuerst das gleichnamige R-Paket (1.4.1), bei „poppler“ auch das Ruby-Gem.
 */
export const ANITYA_ID = { qpdf: 5542, poppler: 3686 };
/** Upstream zählt nach Jahr.Monat (25.12 → 26.11): kein Major-Vergleich, sondern Abstand in Monaten (#1819). */
export const KALENDER_VERSION = { poppler: 12 };
/** Schriftpakete brauchen keine neuen Bauten: kein „kein Paketbau“ (#1819). */
const istSchrift = (name) => name.startsWith('font-');
/** Upstream-Namen bei release-monitoring.org, wo der Alpine-Herkunftsname abweicht. */
const UPSTREAM = {
  'util-linux': 'util-linux',
  postgresql18: 'postgresql',
  'font-liberation': 'liberation-fonts',
  'font-dejavu': 'dejavu-fonts',
};

const MONAT = 30.44 * 24 * 3600e3;
const monate = (von, bis) => (bis - von) / MONAT;
const datum = (ms) => (Number.isFinite(ms) ? new Date(ms).toISOString().slice(0, 10) : '–');
const monatJahr = (ms) =>
  Number.isFinite(ms) ? `${String(new Date(ms).getUTCMonth() + 1).padStart(2, '0')}/${new Date(ms).getUTCFullYear()}` : '–';
const zelle = (s) =>
  String(s ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\|/g, '\\|')
    .replace(/\n/g, ' ');

/**
 * Versionen aus fremden Quellen nur in dieser Form ins Issue (Prüfung Sicherheit, #1469): kein Text, keine Links,
 * keine @-Erwähnungen. Sonst null.
 */
export function versionOderNull(v) {
  return typeof v === 'string' && /^[\w.+~:-]{1,40}$/.test(v) ? v : null;
}

/** Quartal eines Zeitpunkts: „Q1/2027“. */
export function quartal(ms) {
  const d = new Date(ms);
  return `Q${Math.floor(d.getUTCMonth() / 3) + 1}/${d.getUTCFullYear()}`;
}

/** Hauptversion einer Version („^1.2.3“, „v26.1.0“, „25.12.0-r1“); bei 0.x zählt die zweite Stelle mit. */
export function major(v) {
  const m = /(\d+)(?:\.(\d+))?/.exec(String(v ?? ''));
  if (!m) return null;
  return m[1] === '0' ? `0.${m[2] ?? 0}` : m[1];
}
const majorNeuer = (a, b) => {
  const [x, y] = [major(a), major(b)];
  if (x === null || y === null) return false;
  const z = (s) => s.split('.').map(Number);
  const [p, q] = [z(x), z(y)];
  return p[0] > q[0] || (p[0] === q[0] && (p[1] ?? 0) > (q[1] ?? 0));
};

/** Abstand in Monaten zweier Kalender-Versionen („25.12.0-r1“, „26.11.0“), sonst null. */
export function monatsAbstand(neu, alt) {
  const m = (v) => /^(\d{2,4})\.(\d{1,2})(?:\D|$)/.exec(String(v ?? ''));
  const [a, b] = [m(neu), m(alt)];
  if (!a || !b) return null;
  const n = (x) => (Number(x[1]) % 100) * 12 + Number(x[2]);
  return n(a) - n(b);
}

/**
 * Zeitgrenze „mehr als `grenze` Monate ohne Version“: nur markieren, wenn sie seit dem letzten Steckbrief (`seit`)
 * überschritten wurde. War sie schon damals überschritten, ist die Zeile bewertet und bleibt es (#1819).
 */
export const grenzeNeuUeberschritten = (letzte, grenze, { jetzt, seit }) =>
  monate(letzte, jetzt) > grenze && !(monate(letzte, seit) > grenze);

/**
 * Fenster für die Zeitgrenzen: mindestens 3,5 Monate zurück. `seit` ist das Datum des Vergleichsreleases (80 bis
 * 86 Tage alt), die Läufe liegen 90 bis 92 Tage auseinander; ohne Zuschlag fiele, was in der Lücke über die Grenze
 * geht, durch beide Läufe (Prüfung Sicherheit, #1830). Doppelt markiert ist harmlos, gar nicht markiert nicht.
 */
export const zeitfensterSeit = (seit, jetzt) => Math.min(seit, jetzt - 3.5 * MONAT);

// ---------------------------------------------------------------------------------------------------------------
// Quellen auswerten (reine Funktionen, getestet)

/** Steckbrief-Daten aus dem vollständigen Dokument der npm-Registry. */
export function ausNpm(doc, version, { jetzt, vorherVersion = null }) {
  const zeit = doc.time ?? {};
  const latest = versionOderNull(doc['dist-tags']?.latest) ?? version;
  const latestZeit = Date.parse(zeit[latest]);
  const veroeffentlicht = Object.entries(zeit)
    .filter(([v]) => v !== 'created' && v !== 'modified' && doc.versions?.[v] && !/-/.test(v))
    .map(([v, t]) => ({ v, t: Date.parse(t) }));
  const letzte = Math.max(...veroeffentlicht.map((x) => x.t).filter(Number.isFinite), latestZeit);
  const konten = (v) => doc.versions?.[v]?.maintainers ?? [];
  const jetztKonten = konten(latest).length ? konten(latest) : (doc.maintainers ?? []);
  const vorherKonten = konten(vorherVersion ?? version);
  const namen = (k) => k.map((m) => m.name).sort();
  const jetztPflege = namen(jetztKonten);
  const vorher = namen(vorherKonten);
  // Umbenanntes Konto (gleiche E-Mail, z. B. feedic → fb55 bei htmlparser2) ist kein Wechsel (#1819).
  const mails = new Set(vorherKonten.map((m) => String(m.email ?? '').toLowerCase()).filter(Boolean));
  const gleichePerson = jetztKonten.some((m) => m.email && mails.has(String(m.email).toLowerCase()));
  // Veröffentlicht über GitHub Actions (Trusted Publishing) mit Herkunftsnachweis: eine Verbesserung (#1819).
  const ueberActions = Boolean(doc.versions?.[latest]?._npmUser?.trustedPublisher && doc.versions?.[latest]?.dist?.attestations);
  const schonDabei = (m) => vorher.includes(m.name) || (m.email && mails.has(String(m.email).toLowerCase()));
  const ohneUeberschneidung = vorher.length > 0 && jetztPflege.length > 0 && !jetztPflege.some((n) => vorher.includes(n)) && !gleichePerson;
  // Major-Sprünge in 3 Jahren: Hauptversionen, deren erste Version in diesem Zeitraum erschien (außer der allerersten).
  const erste = new Map();
  for (const x of [...veroeffentlicht].sort((a, b) => a.t - b.t)) if (!erste.has(major(x.v))) erste.set(major(x.v), x.t);
  const urMajor = [...erste.keys()][0];
  const majorSpruenge = [...erste].filter(([m, t]) => m !== urMajor && monate(t, jetzt) <= 36).length;
  const repo = typeof doc.repository === 'string' ? doc.repository : (doc.repository?.url ?? doc.versions?.[latest]?.repository?.url ?? '');
  return {
    version,
    latest,
    letzteVersion: letzte,
    versionen24: veroeffentlicht.filter((x) => monate(x.t, jetzt) <= 24).length,
    majors36: majorSpruenge,
    pflegende: jetztPflege,
    gewechselt: ohneUeberschneidung && !ueberActions ? vorher : null,
    // Kein Wechsel gezählt, aber genannt: andere Konten, neueste Version über Actions mit Herkunftsnachweis. Die
    // neuen Konten markieren trotzdem („neu Pflegende“): der Nachweis belegt, wo gebaut wurde, nicht wer (#1830).
    jetztMitNachweis: ohneUeberschneidung && ueberActions,
    // Neu ist jedes Konto, dessen Name und E-Mail vorher nicht dabei waren, auch neben einem umbenannten (#1830).
    neuePflegende: vorher.length ? namen(jetztKonten.filter((m) => !schonDabei(m))) : [],
    veraltet: doc.versions?.[version]?.deprecated || doc.versions?.[latest]?.deprecated || '',
    nachweis: Boolean(doc.versions?.[version]?.dist?.attestations),
    github: githubVon(repo),
  };
}

/** „owner/repo“ aus einer Repository-Angabe von npm (git+https, git@, github:…), sonst null. */
export function githubVon(url) {
  const m =
    /github\.com[/:]([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:[#/].*)?$/.exec(String(url)) ?? /^github:([\w.-]+)\/([\w.-]+)$/.exec(String(url));
  return m ? `${m[1]}/${m[2]}` : null;
}

/** Meldungen bei OSV: in den letzten 12 Monaten und seit dem letzten Steckbrief veröffentlicht (Paket insgesamt). */
export function osvZaehlung(vulns, { jetzt, seit }) {
  const zeiten = (vulns ?? []).filter((v) => !v.withdrawn).map((v) => Date.parse(v.published));
  return { jahr: zeiten.filter((t) => monate(t, jetzt) <= 12).length, seit: zeiten.filter((t) => t >= seit).length };
}

/** Dateien eines tar-Archivs (ustar, nur reguläre Dateien). */
export function tarDateien(buf) {
  const dateien = {};
  for (let o = 0; o + 512 <= buf.length;) {
    const kopf = buf.subarray(o, o + 512);
    if (kopf.every((b) => b === 0)) break;
    const name = kopf.subarray(0, 100).toString('latin1').replace(/\0.*$/s, '');
    const groesse = parseInt(kopf.subarray(124, 136).toString('latin1').replace(/\0.*$/s, '').trim() || '0', 8);
    const typ = String.fromCharCode(kopf[156]);
    if (typ === '0' || typ === '\0') dateien[name] = buf.subarray(o + 512, o + 512 + groesse);
    o += 512 + Math.ceil(groesse / 512) * 512;
  }
  return dateien;
}

/** APKINDEX.tar.gz (mehrere gzip-Glieder) → Map Paketname → { version, zeit, herkunft, pflege }. */
export function apkIndex(gz) {
  const text = tarDateien(gunzipSync(gz)).APKINDEX?.toString('utf8') ?? '';
  const pakete = new Map();
  for (const block of text.split(/\n\n+/)) {
    const f = Object.fromEntries(
      block
        .split('\n')
        .filter((z) => z[1] === ':')
        .map((z) => [z[0], z.slice(2)]),
    );
    if (!f.P) continue;
    const alt = pakete.get(f.P);
    if (alt && apkVergleich(alt.version, f.V) >= 0) continue;
    if (!versionOderNull(f.V)) continue;
    pakete.set(f.P, {
      version: f.V,
      zeit: Number(f.t) * 1000,
      herkunft: f.o || f.P,
      pflege: (f.m ?? '').split('<')[0].trim(),
    });
  }
  return pakete;
}

/** Neueste stabile Upstream-Version aus release-monitoring.org (Antwort von /api/v2/projects/?name=…). */
export function ausAnitya(antwort, name, id = ANITYA_ID[name]) {
  // Nur der exakte Name: Projekte auf release-monitoring.org kann jeder anlegen (Prüfung Sicherheit, #1469). Ist die
  // Projekt-ID bekannt, nur dieses Projekt (#1819).
  const p = (antwort?.items ?? []).find(
    (i) => typeof i.name === 'string' && i.name.toLowerCase() === name.toLowerCase() && (id === undefined || i.id === id),
  );
  return p ? versionOderNull(p.stable_versions?.[0] ?? p.latest_version) : null;
}

/** Neueste Version in Debian (sources.debian.org, /api/src/<paket>/) mit ihren Suiten. */
export function ausDebian(antwort) {
  const v = antwort?.versions?.[0];
  const version = versionOderNull(v?.version);
  if (!version) return null;
  const suiten = (Array.isArray(v.suites) ? v.suites : []).filter((x) => typeof x === 'string' && /^[a-z][a-z0-9-]{0,19}$/.test(x));
  return `${version} (${suiten.join(', ') || '–'})`;
}

/** Zyklus von endoflife.date zu einer Version: { zyklus, eol, latest }. */
export function ausEol(liste, version) {
  const passt = (c) => String(version).startsWith(`${c.cycle}.`) || String(version) === String(c.cycle);
  const c = (liste ?? []).filter(passt).sort((a, b) => String(b.cycle).length - String(a.cycle).length)[0];
  return c
    ? { zyklus: String(c.cycle), eol: typeof c.eol === 'string' ? Date.parse(c.eol) : null, latest: versionOderNull(c.latest) }
    : null;
}

/** Markierungen eines npm-Pakets. */
export function markierenNpm(n, { name, jetzt, seit, neu, meldungenSeit, fehlt = false }) {
  const m = [];
  if (fehlt) return ['npm nicht abrufbar'];
  if (n.veraltet) m.push('als veraltet markiert');
  const neuUeber = (grenze) => grenzeNeuUeberschritten(n.letzteVersion, grenze, { jetzt, seit });
  if (neuUeber(24)) m.push(`seit ${monatJahr(n.letzteVersion)} keine Version`);
  if (majorNeuer(n.latest, n.version)) m.push(`neue Major-Version ${n.latest}`);
  if (neu) m.push('neu im Baum');
  if (n.gewechselt) m.push('Pflegende gewechselt');
  else if (n.neuePflegende.length) m.push(`neu Pflegende: ${n.neuePflegende.join(', ')}`);
  if (FESTE_AUSLOESER[name] && neuUeber(FESTE_AUSLOESER[name])) m.push(`**fester Auslöser:** ${FESTE_AUSLOESER[name]} Monate ohne Version`);
  if (FREMDE_DATEIEN.includes(name) && meldungenSeit > 0) m.push('**fester Auslöser:** neue Meldung (fremde Dateien)');
  return m;
}

// ---------------------------------------------------------------------------------------------------------------
// Abrufen

/** fetch mit Zeitgrenze, zwei Wiederholungen und höchstens `parallel` gleichzeitigen Abfragen. */
export function holer({ fetchen = fetch, parallel = 6 } = {}) {
  let laufend = 0;
  const warte = [];
  const frei = () => (laufend < parallel ? Promise.resolve() : new Promise((r) => warte.push(r)));
  return async function hole(url, { art = 'json', methode = 'GET', inhalt } = {}) {
    await frei();
    laufend++;
    try {
      for (let versuch = 0; ; versuch++) {
        try {
          const r = await fetchen(url, {
            method: methode,
            headers: inhalt ? { 'content-type': 'application/json' } : {},
            body: inhalt ? JSON.stringify(inhalt) : undefined,
            signal: AbortSignal.timeout(30_000),
          });
          if (r.status === 404) return null;
          if (!r.ok) throw new Error(`${r.status}`);
          return art === 'json' ? await r.json() : Buffer.from(await r.arrayBuffer());
        } catch (e) {
          if (versuch >= 2) throw new Error(`${new URL(url).host}: ${e.message}`, { cause: e });
          await new Promise((r) => setTimeout(r, 1000 * (versuch + 1)));
        }
      }
    } finally {
      laufend--;
      warte.shift()?.();
    }
  };
}

/** Alle Meldungen zu einem Paket bei OSV (mit Seiten). */
async function osvAlle(hole, name, oekosystem) {
  const vulns = [];
  let seite;
  do {
    const a = await hole(QUELLEN.osv, {
      methode: 'POST',
      inhalt: { package: { name, ecosystem: oekosystem }, ...(seite ? { page_token: seite } : {}) },
    });
    vulns.push(...(a?.vulns ?? []));
    seite = a?.next_page_token;
  } while (seite);
  return vulns;
}

/** „v3.23“ aus der Quelle einer Alpine-Zeile (…&branch=v3.23). */
export const zweigVon = (quelle) => /[?&]branch=(v\d+\.\d+)/.exec(quelle ?? '')?.[1] ?? null;

/**
 * Alles sammeln. `hole(url, optionen)` liefert JSON bzw. Buffer, null bei 404, und wirft bei Fehlern.
 * Ergebnis: { npm, alpine, laufzeit, mitgebracht, fehler } für markdown().
 */
export async function sammeln({ bestandteile, vorher = null, hole, jetzt, seit }) {
  const zeitSeit = zeitfensterSeit(seit, jetzt);
  const betrieb = bestandteile.filter(imBetrieb);
  const fehler = new Set();
  const versuch = async (quelle, f) => {
    try {
      return await f();
    } catch {
      fehler.add(quelle);
      return undefined;
    }
  };
  const vorherNpm = new Map((vorher ?? []).filter((b) => b.art.startsWith('npm')).map((b) => [b.name, b.version]));
  const vorherNamen = new Set((vorher ?? []).map((b) => b.name));
  const neuImBaum = (b) => vorher !== null && !vorherNamen.has(b.name);

  // npm: Ebene 1 voll, Ebene 2+ nur Registry (für Auffälliges)
  const npmZeilen = betrieb.filter((b) => ['npm (Server)', 'npm (Oberfläche)', 'npm (eingebaut)'].includes(b.art));
  const eindeutig = [...new Map(npmZeilen.map((b) => [`${b.name}@${b.version}`, b])).values()];
  const npm = await Promise.all(
    eindeutig.map(async (b) => {
      const doc = await versuch('npm-Registry', () => hole(`${QUELLEN.npm}/${b.name.replace(/\//g, '%2F')}`));
      const n = doc ? ausNpm(doc, b.version, { jetzt, vorherVersion: vorherNpm.get(b.name) }) : null;
      const ebene1 = b.ebene === 1;
      const vulns = await versuch('OSV', () => osvAlle(hole, b.name, 'npm'));
      const osv = vulns ? osvZaehlung(vulns, { jetzt, seit }) : null;
      const score =
        ebene1 && n?.github ? await versuch('OpenSSF-Scorecard', () => hole(`${QUELLEN.scorecard}/github.com/${n.github}`)) : undefined;
      const mit = new Set(npmZeilen.filter((x) => x.durch.includes(b.name)).map((x) => x.name)).size;
      return {
        b,
        n,
        osv,
        score: score?.score ?? null,
        mit,
        markiert: n
          ? markierenNpm(n, { name: b.name, jetzt, seit: zeitSeit, neu: neuImBaum(b), meldungenSeit: osv?.seit ?? 0 })
          : ['npm nicht abrufbar'],
      };
    }),
  );

  // Alpine: Ebene 1 (eigens installiert)
  const alpineZeilen = betrieb.filter((b) => /Alpine/.test(b.art) && b.ebene === 1);
  const indizes = new Map();
  const index = (zweig, repo) => {
    const k = `${zweig}/${repo}`;
    if (!indizes.has(k))
      indizes.set(
        k,
        versuch('Alpine (APKINDEX)', async () =>
          apkIndex(await hole(`${QUELLEN.alpine}/${zweig}/${repo}/x86_64/APKINDEX.tar.gz`, { art: 'roh' })),
        ),
      );
    return indizes.get(k);
  };
  const alpine = await Promise.all(
    alpineZeilen.map(async (b) => {
      const zweig = zweigVon(b.quelle);
      const herkunft = b.herkunft || b.name;
      let neueste = null;
      if (zweig) for (const repo of ['main', 'community']) neueste ??= (await index(zweig, repo))?.get(b.name) ?? null;
      const vulns = zweig ? await versuch('OSV', () => osvAlle(hole, herkunft, `Alpine:${zweig}`)) : undefined;
      const osv = vulns ? osvZaehlung(vulns, { jetzt, seit }) : null;
      const upstreamName = UPSTREAM[herkunft] ?? UPSTREAM[b.name] ?? herkunft;
      const anitya = await versuch('release-monitoring.org', () => hole(`${QUELLEN.anitya}?name=${encodeURIComponent(upstreamName)}`));
      const upstream = anitya === undefined ? undefined : ausAnitya(anitya, upstreamName, ANITYA_ID[upstreamName]);
      const kalender = KALENDER_VERSION[herkunft];
      const abstand = kalender && upstream ? monatsAbstand(upstream, upstreamVersion(b.version)) : null;
      const fremd = FREMDE_DATEIEN.includes(herkunft);
      const debian = fremd
        ? await versuch('Debian (sources.debian.org)', async () => ausDebian(await hole(`${QUELLEN.debian}/${herkunft}/`)))
        : null;
      const m = [];
      if (neueste && apkVergleich(neueste.version, b.version) > 0) m.push(`Alpine hat ${neueste.version}`);
      // Feste Projekt-ID ohne Treffer oder unlesbare Kalender-Version: sichtbar statt still (Prüfung Sicherheit, #1830).
      const ohneZuordnung = anitya !== undefined && upstream === null && ANITYA_ID[upstreamName] !== undefined;
      if (ohneZuordnung) m.push('Upstream-Projekt nicht zuzuordnen');
      if (kalender && upstream) {
        if (abstand === null) m.push('Upstream-Version nicht lesbar');
        else if (abstand >= kalender) m.push(`upstream ${abstand} Monate neuer`);
      } else if (upstream && majorNeuer(upstream, upstreamVersion(b.version))) m.push(`neue Major-Version upstream ${upstream}`);
      if (neueste && !istSchrift(b.name) && grenzeNeuUeberschritten(neueste.zeit, 24, { jetzt, seit: zeitSeit }))
        m.push(`seit ${monatJahr(neueste.zeit)} kein Paketbau`);
      if (neuImBaum(b)) m.push('neu im Baum');
      if (fremd && (osv?.seit ?? 0) > 0) m.push('**fester Auslöser:** neue Meldung (fremde Dateien)');
      return { b, herkunft, zweig, neueste, osv, upstream, abstand, ohneZuordnung, debian, markiert: m };
    }),
  );

  // Laufzeit: Node.js und Alpine-Zweig
  const laufzeit = [];
  const node = betrieb.find((b) => b.art === 'Laufzeit' && b.name === 'node');
  const zweig = alpine.find((a) => a.zweig)?.zweig;
  for (const [produkt, name, version, wozu] of [
    ['nodejs', 'Node.js', node?.version, 'Laufzeit'],
    ['alpine', 'Alpine (Basis)', zweig?.slice(1), 'Basis des Images'],
  ]) {
    if (!version) continue;
    const eol = ausEol(await versuch('endoflife.date', () => hole(`${QUELLEN.eol}/${produkt}.json`)), version);
    const m = [];
    if (eol?.eol && monate(jetzt, eol.eol) < 6) m.push(`Pflege endet ${datum(eol.eol)}`);
    if (produkt === 'nodejs' && eol?.latest && eol.latest !== version) m.push(`${eol.latest} erschienen`);
    laufzeit.push({ name, version, wozu, eol, markiert: m });
  }

  const ebene1 = npm.filter((x) => x.b.ebene === 1);
  const tiefer = npm.filter((x) => x.b.ebene > 1);
  const auffaellig = {
    veraltet: tiefer.filter((x) => x.n?.veraltet),
    lange: tiefer.filter((x) => x.n && monate(x.n.letzteVersion, jetzt) > 24),
    gewechselt: tiefer.filter((x) => x.n?.gewechselt),
    mitNachweis: tiefer.filter((x) => x.n?.jetztMitNachweis),
    neu: tiefer.filter((x) => neuImBaum(x.b)),
    meldung: tiefer.filter((x) => (x.osv?.seit ?? 0) > 0),
    ohneNachweis: npm.filter((x) => x.n && !x.n.nachweis).length,
    gesamt: npm.length,
  };
  return { npm: ebene1, alpine, laufzeit, auffaellig, fehler: [...fehler].sort() };
}

// ---------------------------------------------------------------------------------------------------------------
// Ausgabe

/** Bewertung (Risiko, Vorschlag) des letzten Steckbriefs; „neu bewerten“, wenn markiert oder ohne Bewertung. */
export function bewertet(bewertung, name, markiert) {
  const b = bewertung?.pakete?.[name];
  const neu = markiert.length > 0 || !b;
  return {
    risiko: b ? `${b.risiko}${neu ? ' · **neu bewerten**' : ''}` : '**neu bewerten**',
    vorschlag: b?.vorschlag ?? '–',
  };
}

const namen = (liste) =>
  liste.length
    ? [...new Set(liste.map((x) => x.b.name))]
        .sort()
        .map((n) => `\`${n}\``)
        .join(', ')
    : 'keins';
const nichtAbrufbar = 'nicht abrufbar';

export function markdown({ daten, tag, stabilTag = null, vorherTag, jetzt, seit, bewertung }) {
  const z = [];
  z.push(`## Risikosteckbrief der Abhängigkeiten – ${quartal(jetzt)}`);
  z.push('');
  z.push(
    `Entwurf, erstellt am ${datum(jetzt)} vom Workflow „Risikosteckbrief“ (#1469) aus den Bestandteilen von **${tag}** (neuestes Release` +
      (stabilTag && stabilTag !== tag ? `; \`:stabil\` ist gerade **${stabilTag}**)` : stabilTag ? `, zugleich \`:stabil\`)` : ')') +
      (vorherTag ? `, verglichen mit **${vorherTag}** (Meldungen und Änderungen seit ${datum(seit)}).` : '.') +
      ` Vorlage und Begründungen: #1413. Bewertung und Vorschlag stammen aus dem letzten Steckbrief (${bewertung?.stand ?? '–'}); ` +
      'markierte Zeilen und Pakete ohne Bewertung sind **neu zu bewerten**.',
  );
  z.push('');
  z.push('### Ablauf');
  z.push('');
  z.push('- [ ] **Sicherheit** bewertet die Zeilen mit „neu bewerten“ (Risiko, Vorschlag, kurze Begründung als Kommentar).');
  z.push(
    '- [ ] **Sicherheit** gleicht offene Meldungen ab, die **unsere** Versionen betreffen: Sicherheits-Reiter (#1417) und Dependabot. Sie stehen bewusst nicht hier. Dazu die festen Auslöser „Meldung ohne Korrektur“ für `postgres` und `pdf-lib`, die der Entwurf nicht markiert.',
  );
  z.push('- [ ] **Thomas** entscheidet über die Vorschläge; jede Änderung bekommt ein eigenes Issue.');
  z.push('- [ ] Neue Bewertungen in `.github/risikosteckbrief.json` eintragen (Pull Request), dann dieses Issue schließen.');
  z.push('');
  z.push('### npm-Pakete (Ebene 1)');
  z.push('');
  z.push('| Paket | Version (neueste) | Wozu | Mitgebracht | Pflege | Sicherheit | Lizenz | Markiert | Risiko | Vorschlag |');
  z.push('| --- | --- | --- | ---: | --- | --- | --- | --- | --- | --- |');
  for (const x of [...daten.npm].sort((a, b) => a.b.name.localeCompare(b.b.name))) {
    const n = x.n;
    const pflege = n
      ? `letzte ${monatJahr(n.letzteVersion)}, ${n.versionen24} Versionen in 2 J., ${n.majors36} Major in 3 J., ${n.pflegende.length} Pflegende` +
        (n.jetztMitNachweis ? ', jetzt über GitHub Actions mit Herkunftsnachweis' : '')
      : nichtAbrufbar;
    const sicher = [
      x.osv ? `${x.osv.jahr} Meldungen in 12 Mon.` : `OSV ${nichtAbrufbar}`,
      x.score !== null ? `Scorecard ${x.score}` : 'Scorecard –',
      n ? `Herkunftsnachweis ${n.nachweis ? 'ja' : 'nein'}` : '',
    ].filter(Boolean);
    const bw = bewertet(bewertung, x.b.name, x.markiert);
    z.push(
      `| \`${x.b.name}\` | ${x.b.version} (${n?.latest ?? '?'}) | ${zelle(x.b.zweck || '–')} | ${x.mit} | ${pflege} | ${sicher.join(' · ')} | ${zelle(x.b.lizenz)} | ${zelle(x.markiert.join('; ') || '–')} | ${bw.risiko} | ${zelle(bw.vorschlag)} |`,
    );
  }
  z.push('');
  z.push('### Systemprogramme (Alpine) und Laufzeit');
  z.push('');
  z.push('| Programm | Version im Image | Alpine-Zweig (neueste) | Upstream | Debian | Sicherheit | Markiert | Risiko | Vorschlag |');
  z.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const a of [...daten.alpine].sort((p, q) => p.b.name.localeCompare(q.b.name))) {
    const bw = bewertet(bewertung, a.b.name, a.markiert);
    z.push(
      `| ${a.b.name}${a.herkunft !== a.b.name ? ` (${a.herkunft})` : ''}${a.b.varianten.length === 1 ? ` – nur ${a.b.varianten[0]}` : ''} | ${a.b.version} | ${a.zweig ?? '–'} (${a.neueste?.version ?? '?'}) | ${a.upstream === undefined ? nichtAbrufbar : `${a.upstream ?? (a.ohneZuordnung ? 'nicht zuzuordnen' : '–')}${a.abstand ? ` (${a.abstand} Mon. neuer)` : ''}`} | ${a.debian === undefined ? nichtAbrufbar : (a.debian ?? '–')} | ${a.osv ? `${a.osv.jahr} Meldungen in 12 Mon.` : `OSV ${nichtAbrufbar}`} | ${zelle(a.markiert.join('; ') || '–')} | ${bw.risiko} | ${zelle(bw.vorschlag)} |`,
    );
  }
  for (const l of daten.laufzeit) {
    const bw = bewertet(bewertung, l.name, l.markiert);
    z.push(
      `| ${l.name} | ${l.version} | ${l.eol ? `Zyklus ${l.eol.zyklus}, Pflege bis ${datum(l.eol.eol)}` : `endoflife.date ${nichtAbrufbar}`} | ${l.eol?.latest ?? '–'} | – | – | ${zelle(l.markiert.join('; ') || '–')} | ${bw.risiko} | ${zelle(bw.vorschlag)} |`,
    );
  }
  const a = daten.auffaellig;
  z.push('');
  z.push('### Auffällige mitgebrachte Pakete (Ebene 2+)');
  z.push('');
  z.push(`- **Als veraltet markiert:** ${namen(a.veraltet)}.`);
  z.push(`- **Pflegende gewechselt:** ${namen(a.gewechselt)}.`);
  if (a.mitNachweis.length)
    z.push(`- **Andere Konten, jetzt über GitHub Actions mit Herkunftsnachweis** (kein Wechsel gezählt): ${namen(a.mitNachweis)}.`);
  z.push(`- **Neu im Baum${vorherTag ? ` seit ${vorherTag}` : ''}:** ${vorherTag ? namen(a.neu) : 'kein Vergleich'}.`);
  z.push(`- **Neue Meldung seit ${datum(seit)}:** ${namen(a.meldung)}.`);
  z.push(`- **Länger als 24 Monate ohne Version** (meist klein und fertig, nur beobachten): ${namen(a.lange)}.`);
  z.push(`- **Herkunftsnachweis auf npm:** ${a.gesamt - a.ohneNachweis} von ${a.gesamt} Laufzeitpaketen.`);
  z.push('');
  z.push('### Grenzen');
  z.push('');
  z.push(
    '- Die Oberfläche zählt die Pakete im Bündel (#1470). „Pflegende“ sind Konten mit Veröffentlichungsrecht auf npm; ein Wechsel heißt: keins der Konten der früheren Version (nach Name oder E-Mail) steht bei der neuesten, und die neueste kam nicht über GitHub Actions mit Herkunftsnachweis. Größen im Image: siehe #1399.',
  );
  z.push('- Meldungen sind die bei OSV veröffentlichten zum Paket insgesamt, unabhängig von unserer Version.');
  z.push(
    `- „Keine Version“ und „kein Paketbau“ markieren nur, wenn die Grenze seit ${datum(zeitfensterSeit(seit, jetzt))} überschritten wurde; das Alter steht sonst in der Spalte „Pflege“. Schriftpakete (\`font-\`) bekommen keine Markierung „kein Paketbau“.`,
  );
  if (daten.fehler.length)
    z.push(
      `- **Nicht abrufbar in diesem Lauf:** ${daten.fehler.join(', ')}. Die Zellen dazu sind leer; der Lauf lässt sich von Hand wiederholen.`,
    );
  z.push('');
  z.push('### Quellen');
  z.push('');
  z.push(`- Bestandteile: \`ablago-bestandteile.csv\` von ${tag}${vorherTag ? ` und ${vorherTag}` : ''} (#1412).`);
  z.push(
    '- npm-Registry, [OSV](https://osv.dev), [OpenSSF-Scorecard](https://scorecard.dev), Alpine-APKINDEX (wie [pkgs.alpinelinux.org](https://pkgs.alpinelinux.org/)), [release-monitoring.org](https://release-monitoring.org), [sources.debian.org](https://sources.debian.org), [endoflife.date](https://endoflife.date).',
  );
  z.push('');
  return z.join('\n');
}

// ---------------------------------------------------------------------------------------------------------------

function argumente(argv) {
  const a = {};
  for (let i = 0; i < argv.length; i += 2) a[argv[i].replace(/^--/, '')] = argv[i + 1];
  return a;
}

export async function main(argv = process.argv.slice(2), hole = holer()) {
  const a = argumente(argv);
  if (!a.csv || !a.tag || !a.aus)
    throw new Error(
      'Aufruf: --csv <datei> --tag <tag> --aus <datei> [--stabil-tag <tag>] [--vorher-csv … --vorher-tag … --vorher-datum …]',
    );
  const bestandteile = ausCsv(readFileSync(a.csv, 'utf8'));
  if (!bestandteile) throw new Error(`${a.csv}: keine Liste der Bestandteile`);
  const vorher = a['vorher-csv'] ? ausCsv(readFileSync(a['vorher-csv'], 'utf8')) : null;
  const jetzt = Date.now();
  const seit = a['vorher-datum'] ? Date.parse(a['vorher-datum']) : jetzt - 3 * MONAT;
  const bewertung = JSON.parse(readFileSync(BEWERTUNG, 'utf8'));
  const daten = await sammeln({ bestandteile, vorher, hole, jetzt, seit });
  writeFileSync(
    a.aus,
    markdown({ daten, tag: a.tag, stabilTag: a['stabil-tag'] ?? null, vorherTag: vorher ? a['vorher-tag'] : null, jetzt, seit, bewertung }),
  );
  // Nur Zahlen ins öffentliche Protokoll.
  const markiert = [...daten.npm, ...daten.alpine, ...daten.laufzeit].filter((x) => x.markiert.length).length;
  console.log(
    `Risikosteckbrief ${quartal(jetzt)}: ${daten.npm.length} npm-Pakete, ${daten.alpine.length} Systemprogramme, ${markiert} markiert.`,
  );
  if (daten.fehler.length) console.log(`::warning title=Risikosteckbrief::nicht abrufbar: ${daten.fehler.join(', ')}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => {
    console.error(`::error::${e.message}`);
    process.exit(1);
  });
}
