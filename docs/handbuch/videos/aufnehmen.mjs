/**
 * Nimmt die Videos auf (#2028) – einmal pro Woche im Workflow „Videos“, alle zusammen auf einem frischen Ablago.
 *
 *   ABLAGO_URL=http://localhost:3000 ABLAGO_EINGANG=<Eingangsordner> ABLAGO_DEMODATEN=<Ordner> node aufnehmen.mjs <zielordner> [id …]
 *
 * ABLAGO_SPRACHE=en nimmt die englische Fassung auf: Der Browser spricht Englisch, die Einrichtung wählt Englisch, die
 * Schrittbalken kommen aus videos.json (en). Dafür braucht es ein eigenes, frisches Ablago.
 *
 * Erwartet ein Ablago mit angebundener, leerer Datenbank (ABLAGO_DATABASE_URL), das noch nicht eingerichtet ist:
 * Das erste Video geht den Einrichtungsassistenten durch. ABLAGO_DEMODATEN ist die entpackte ZIP „markus-m3-auto“ aus den
 * Demo-Daten (Releases von motom001/dms-grundlagen, alles erfunden). Daraus kommen nach „Paket installieren“ das Auto mit
 * seinen Rechnungen, der Versicherung und den HU-Berichten in die Ablage und vor „Neue Post ablegen“ eine
 * Werkstattrechnung in den Eingangsordner. Pakete bringen selbst keine Beispiel-Mappen mehr mit (dms-registry#328).
 * Ergebnis je Video: <zielordner>/roh/<id>.webm und <id>.json (Startzeit jedes Schritts in Sekunden).
 * Danach kürzt nachbearbeiten.py Wartezeiten heraus und macht MP4 und Vorschaubild.
 * Mit ids nimmt es nur diese auf; die vorigen laufen trotzdem (ohne Aufnahme), weil jedes auf dem vorigen aufbaut.
 * Mit ABLAGO_AB=<id> beginnt es erst bei diesem Video – nur für ein Ablago, das die vorigen schon gesehen hat –, mit
 * ABLAGO_BIS=<id> hört es nach diesem auf. Beides hilft beim Bauen eines neuen Videos.
 *
 * Die Videos zum Kennenlernen (`ablage` in videos.json) spielen je in einem eigenen, frischen Ablago, weil das Gespräch
 * beim ersten Besuch beginnt: ABLAGO_URL_ZUHAUSE und ABLAGO_URL_BETRIEB. Eingerichtet wird es davor ohne Aufnahme. Fehlt
 * die Adresse, entfällt das Video. Ihr Papier kommt aus den Sätzen „lena-l10-fahrrad“ und „brandt-t3-formatkreissaege“,
 * entpackt in denselben Ordner ABLAGO_DEMODATEN.
 *
 * Personen: Lena richtet ein; „Personen einladen“ legt Tom und Jonas an. Alle melden sich nur mit Passwort an (Kacheln
 * auf der Anmeldeseite), alle mit demselben Passwort. Videos mit Benutzerwechsel melden sich im Bild ab und an; danach
 * meldet dieses Skript Lena für das nächste Video wieder an.
 */
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request } from '../../../web/rauchtest/playwright.mjs';
import { BREITE, HOEHE, starte } from './hilfe.mjs';
import { filme as filmeDerFamilie, nachher, vorher } from './filme.mjs';
import { filme as filmeKennenlernen, vorabEinrichten } from './kennenlernen.mjs';

const filme = { ...filmeDerFamilie, ...filmeKennenlernen };

/** Text wörtlich in einem regulären Ausdruck. */
const woertlich = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const HAUPT = process.env.ABLAGO_URL ?? 'http://localhost:3000';
const EIGENE = { zuhause: process.env.ABLAGO_URL_ZUHAUSE, betrieb: process.env.ABLAGO_URL_BETRIEB };
// Das Ablago des laufenden Videos.
let BASIS = HAUPT;
const ZIEL = process.argv[2] ?? 'ausgabe';
const NUR = process.argv.slice(3);
const AB = process.env.ABLAGO_AB ?? '';
const BIS = process.env.ABLAGO_BIS ?? '';
const EINGANG = process.env.ABLAGO_EINGANG;
const DEMODATEN = process.env.ABLAGO_DEMODATEN;
const LEBENSLAUF = 'markus/m3-auto';
// Diese Rechnung kommt als neue Post; ihre Mappe entsteht erst im Video und fehlt darum in den geladenen Demo-Daten.
const POST = '10-inspektion-2024.pdf';
const POST_MAPPE = 're_m3_10';
const POST_NAME = 'werkstatt-rechnung';
const SPRACHE = process.env.ABLAGO_SPRACHE === 'en' ? 'en' : 'de';
// Videos, deren Abläufe in filme.mjs schon englische Namen kennen (t(de, en)). Die übrigen zeigt die englische Seite
// vorerst in der deutschen Aufnahme.
const ENGLISCH = [
  'einrichten',
  'kennenlernen-zuhause',
  'kennenlernen-betrieb',
  'paket-installieren',
  'neue-post-ablegen',
  'fahrzeug-mappe',
];
const PASSWORT = 'video-passwort-1';

const videos = JSON.parse(await readFile(new URL('./videos.json', import.meta.url), 'utf8'));
const ROH = join(ZIEL, 'roh');
await mkdir(ROH, { recursive: true });
const sitzungVon = (ablage) => join(ROH, ablage ? `sitzung-${ablage}.json` : 'sitzung.json');
const SITZUNG = sitzungVon();

/**
 * Alle Rundgänge als gesehen markieren und die Tipps, mit denen sich der Assistent von selbst öffnet (#2398), damit kein
 * Fenster das Video verdeckt. `r` ist ein angemeldeter Request-Kontext
 * (der eines Browsers kennt keine Basisadresse, darum die volle Adresse).
 */
async function rundgaengeGesehen(r) {
  const st = await (await r.get(`${BASIS}/api/entdecken`, { headers: { 'x-dms': '1' } })).json().catch(() => null);
  const schluessel = new Set(
    [...(st?.rundgaenge ?? []).map((x) => x.schluessel), ...(st?.beimBesuch ?? []).map((b) => b.schluessel), st?.starten].filter(Boolean),
  );
  for (const k of ['ablago', 'werkbank', 'mappe', 'konto', 'dienste_im_netz', 'eigene_ansicht']) schluessel.add(k);
  for (const k of schluessel)
    await r
      .post(`${BASIS}/api/entdecken/rundgaenge/${encodeURIComponent(k)}`, { headers: { 'x-dms': '1' }, data: { stand: 'gesehen' } })
      .catch(() => {});
  for (const x of (st?.tipps ?? []).filter((y) => y.neu || y.gilt || y.wartet))
    await r
      .post(`${BASIS}/api/entdecken/tipps/${encodeURIComponent(x.schluessel)}`, { headers: { 'x-dms': '1' }, data: { aktion: 'gezeigt' } })
      .catch(() => {});
  // Das Kennenlernen (#2518) hat eigene Videos; hier fragt Ablago nicht danach, auch nicht auf der Startseite.
  const { gespraech } = (await (await r.get(`${BASIS}/api/kennenlernen`, { headers: { 'x-dms': '1' } })).json().catch(() => null)) ?? {};
  if (gespraech)
    await r.put(`${BASIS}/api/kennenlernen/${gespraech.paket}`, {
      headers: { 'x-dms': '1' },
      data: { ...gespraech.stand, zustand: 'allein' },
    });
}

/** Konten der Anmeldeseite (Id und Name). Bei genau einem Konto steht dort keiner – dann ist es Lena. */
async function kontenDerAnmeldung() {
  const r = await request.newContext({ baseURL: BASIS });
  const st = await (await r.get('/api/konto/status', { headers: { 'x-dms': '1' } })).json();
  await r.dispose();
  return (st.anmeldeKonten ?? []).map((k) => ({ id: k.id, name: k.name || 'Lena' }));
}

/** Meldet eine Person über die API an (Anmeldung nur mit Passwort) und gibt den Request-Kontext zurück. */
async function anmelden(name) {
  const k = (await kontenDerAnmeldung()).find((x) => x.name === name);
  if (!k) throw new Error(`Kein Konto „${name}“ auf der Anmeldeseite`);
  const r = await request.newContext({ baseURL: BASIS, extraHTTPHeaders: { 'x-dms': '1' } });
  const a = await r.post('/api/konto/anmelden', { data: { konto: k.id, passwort: PASSWORT } });
  if (!a.ok()) throw new Error(`Anmelden als ${name}: ${a.status()}`);
  return r;
}

/** Was vor und nach einem Video über die API vorbereitet wird (vorher/nachher in filme.mjs). */
const werkzeug = {
  /** Anfrage als `name` (z. B. 'Tom'); gibt das JSON der Antwort zurück. */
  async api(name, methode, pfad, data, verwalten = false) {
    const r = await anmelden(name);
    try {
      // Die Werkbank braucht den Verwaltungsmodus (#819); direkt nach der Anmeldung ohne erneute Abfrage.
      if (verwalten) await r.post('/api/konto/verwaltung', { data: {} });
      const a = await r.fetch(pfad, { method: methode, ...(data === undefined ? {} : { data }) });
      if (!a.ok()) throw new Error(`${methode} ${pfad} als ${name}: ${a.status()} ${(await a.text()).slice(0, 200)}`);
      return a.status() === 204 ? null : await a.json().catch(() => null);
    } finally {
      await r.dispose();
    }
  },
  /** Anfrage als Lena an die Werkbank. */
  verwalte: (methode, pfad, data) => werkzeug.api('Lena', methode, pfad, data, true),
  /** Id eines Benutzers nach seinem Namen. */
  async benutzer(name) {
    const k = (await kontenDerAnmeldung()).find((x) => x.name === name);
    if (!k) throw new Error(`Kein Benutzer „${name}“`);
    return k.id;
  },
  /** Id der ersten lesbaren Mappe, deren Titel zum Ausdruck passt. */
  async mappe(titel, als = 'Lena') {
    const m = (await werkzeug.api(als, 'GET', '/api/mappen')).find((x) => titel.test(x.titel));
    if (!m) throw new Error(`Keine Mappe passt zu ${titel}`);
    return m.id;
  },
  /** Pfad eines Dokuments aus den Demo-Daten. */
  dokument(name) {
    if (!DEMODATEN) throw new Error('ABLAGO_DEMODATEN fehlt (Ordner mit der entpackten ZIP „markus-m3-auto“)');
    return join(DEMODATEN, 'ausgabe', LEBENSLAUF, name);
  },
  /** Lädt ein Dokument aus den Demo-Daten in eine Mappe hoch. */
  async hochladen(titel, name) {
    const id = await werkzeug.mappe(titel);
    const daten = await readFile(werkzeug.dokument(name));
    await werkzeug.api(
      'Lena',
      'POST',
      `/api/mappen/${id}/dokumente?register=dokumente&name=${encodeURIComponent(name)}&typ=application/pdf`,
      daten,
    );
  },
  /**
   * Lädt die Mappen zum Auto aus den Demo-Daten, wie „Demo-Daten“ in der Werkbank mit einer eigenen Datei. Ohne die
   * Dokumente: Sie lägen sonst alle in „Neue Post“, die in den Videos leer beginnt.
   */
  async demodaten() {
    werkzeug.dokument('');
    // Je Mappe ein Eintrag, der am Zeilenanfang mit „- typ:“ beginnt; der eine fällt weg, der Rest bleibt, wie er ist.
    const eintraege = (await readFile(join(DEMODATEN, LEBENSLAUF, 'lebenslauf.yaml'), 'utf8')).split(/^(?=- typ: )/m);
    const ohnePost = eintraege.filter((e) => !new RegExp(`^  schluessel: ${POST_MAPPE}$`, 'm').test(e));
    if (ohnePost.length !== eintraege.length - 1) throw new Error(`Demo-Daten: Mappe ${POST_MAPPE} nicht gefunden`);
    const ordner = await mkdtemp(join(tmpdir(), 'demodaten-'));
    await mkdir(join(ordner, LEBENSLAUF), { recursive: true });
    await writeFile(join(ordner, LEBENSLAUF, 'lebenslauf.yaml'), ohnePost.join(''));
    execFileSync('zip', ['-q', '-X', '-r', 'satz.zip', LEBENSLAUF], { cwd: ordner });
    const zip = await readFile(join(ordner, 'satz.zip'));
    await rm(ordner, { recursive: true, force: true });
    const pfad = '/api/werkbank/demodaten/datei';
    // Erst der Plan (welche Pakete noch fehlen), dann laden und den Plan damit bestätigen.
    const { plan } = await werkzeug.verwalte('POST', pfad, zip);
    const { ergebnis } = await werkzeug.verwalte('POST', `${pfad}?rechteStand=${encodeURIComponent(plan.rechteStand ?? '')}`, zip);
    console.log(`Demo-Daten: ${ergebnis.mappen} Mappen${ergebnis.pakete.length ? `, dazu die Pakete ${ergebnis.pakete.join(', ')}` : ''}`);
    for (const x of ergebnis.hinweise) console.log(`  ${x}`);
  },
  /** Setzt das Passwort über einen Einladungslink (…/passwort/<schlüssel>) und markiert die Rundgänge als gesehen. */
  async einladungAnnehmen(link) {
    const r = await request.newContext({ baseURL: BASIS, extraHTTPHeaders: { 'x-dms': '1' } });
    const schluessel = decodeURIComponent(new URL(link).pathname.replace(/^\/passwort\//, ''));
    const a = await r.post('/api/konto/passwort-setzen', { data: { schluessel, passwort: PASSWORT } });
    if (!a.ok()) throw new Error(`Einladung annehmen: ${a.status()}`);
    await rundgaengeGesehen(r);
    await r.dispose();
  },
  /** Erledigt alle offenen Aufgaben einer Person, damit ihr „Zu erledigen“ leer beginnt. */
  async allesErledigt(name) {
    for (const a of (await werkzeug.api(name, 'GET', '/api/aufgaben')) ?? [])
      await werkzeug.api(name, 'POST', `/api/aufgaben/${a.id}/erledigt`).catch(() => {});
  },
  /** Heute plus n Tage als JJJJ-MM-TT (Zeitzone Berlin wie im Browser). */
  tag(n = 0) {
    return new Date(Date.now() + n * 86400000).toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
  },
};

/** Legt das Beispielschreiben in den Eingangsordner und wartet, bis Ablago es übernommen hat (Datei ist weg). */
async function postEinwerfen() {
  if (!EINGANG) throw new Error('ABLAGO_EINGANG fehlt');
  const datei = join(EINGANG, `${POST_NAME}.pdf`);
  await copyFile(werkzeug.dokument(POST), datei);
  for (let i = 0; i < 90; i++) {
    await new Promise((f) => setTimeout(f, 2000));
    if (!existsSync(datei)) break;
  }
  if (existsSync(datei)) throw new Error('Ablago hat das Beispielschreiben nicht aus dem Eingangsordner geholt');
  // Texterkennung und Vorschlag brauchen danach noch einen Moment.
  await new Promise((f) => setTimeout(f, 8000));
}

/** Browser für ein Video samt dem, was die Abläufe aus filme.mjs und kennenlernen.mjs brauchen. */
async function starteFuer(v, { aufnahme = null, sitzung = null } = {}) {
  const h = await starte({
    aufnahme,
    sitzung,
    schritte: v[SPRACHE].schritte,
    sprache: SPRACHE,
  });
  Object.assign(h, {
    basis: BASIS,
    breite: BREITE,
    hoehe: HOEHE,
    passwort: PASSWORT,
    // Wer gerade angemeldet ist; wechsle() in filme.mjs ändert es und setzt gewechselt.
    wer: 'Lena',
    gewechselt: false,
    daten: {},
    /** Pfad eines Dokuments aus den Demo-Daten, z. B. lena/l10-fahrrad/02-rechnung-neues-rad.pdf. */
    dokument: (pfad) => {
      if (!DEMODATEN) throw new Error('ABLAGO_DEMODATEN fehlt');
      return join(DEMODATEN, 'ausgabe', pfad);
    },
    t: (de, en) => (SPRACHE === 'en' ? en : de),
    // Solange Ablago keinen besseren Titel kennt, steht das Eingangsdatum in der Liste, je nach Sprache anders geschrieben.
    postText: new RegExp(
      [
        POST_NAME,
        ...['de-DE', 'en-GB', 'en-US'].map((g) =>
          new Date().toLocaleDateString(g, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Berlin' }),
        ),
      ]
        .map(woertlich)
        .join('|'),
    ),
    rundgaengeGesehen: () => rundgaengeGesehen(h.ctx.request),
  });
  return h;
}

let fehler = 0;
const ab = AB ? videos.findIndex((v) => v.id === AB) : 0;
if (ab < 0) throw new Error(`ABLAGO_AB: kein Video ${AB}`);
for (const v of videos.slice(ab)) {
  const lauf = filme[v.id];
  if (!lauf) throw new Error(`Kein Ablauf für ${v.id} in filme.mjs oder kennenlernen.mjs`);
  if (SPRACHE === 'en' && !ENGLISCH.includes(v.id)) continue;
  const aufnehmen = NUR.length === 0 || NUR.includes(v.id);
  if (v.ablage && !aufnehmen) continue;
  if (v.id === 'neue-post-ablegen') await postEinwerfen();
  BASIS = v.ablage ? EIGENE[v.ablage] : HAUPT;
  if (!BASIS) {
    console.log(`– ${v.id}: ohne eigenes Ablago (ABLAGO_URL_${v.ablage.toUpperCase()}) keine Aufnahme`);
    continue;
  }
  const sitzung = sitzungVon(v.ablage);
  if (v.ablage) {
    const e = await starteFuer(v);
    const gescheitert = await vorabEinrichten(e, v.ablage).then(
      () => null,
      (x) => x,
    );
    if (gescheitert) await e.s.screenshot({ path: join(ROH, `${v.id}-fehler.png`) }).catch(() => {});
    else await e.ctx.storageState({ path: sitzung });
    await e.ende();
    if (gescheitert) {
      fehler++;
      console.error(`✗ ${v.id}, Einrichtung: ${gescheitert.message}`);
      continue;
    }
  }
  const h = await starteFuer(v, { aufnahme: aufnehmen ? ROH : null, sitzung: v.id === 'einrichten' ? null : sitzung });
  const beginn = Date.now();
  const vorFehlern = fehler;
  try {
    if (vorher[v.id]) h.daten = (await vorher[v.id](werkzeug)) ?? {};
    await lauf(h);
    if (v.id === 'einrichten') await h.ctx.storageState({ path: SITZUNG });
    if (h.marken.length !== v[SPRACHE].schritte.length)
      throw new Error(`${h.marken.length} von ${v[SPRACHE].schritte.length} Schritten gezeigt`);
  } catch (e) {
    fehler++;
    console.error(`✗ ${v.id}: ${e.message}`);
    // Was die Seite gerade zeigt, damit der Fehler auch ohne das Bild im Artefakt zu verstehen ist.
    const sichtbar = await h.s
      .locator('main, body')
      .first()
      .innerText()
      .catch(() => '');
    console.error(sichtbar.slice(0, 1500));
    await h.s.screenshot({ path: join(ROH, `${v.id}-fehler.png`) }).catch(() => {});
  }
  const pfad = await h.ende();
  if (aufnehmen && pfad && fehler === vorFehlern) {
    await rename(pfad, join(ROH, `${v.id}.webm`));
    await writeFile(join(ROH, `${v.id}.json`), JSON.stringify({ schritte: h.marken.map((m) => m[1]) }));
    console.log(`✓ ${v.id} (${Math.round((Date.now() - beginn) / 1000)} s, ${h.marken.length} Schritte)`);
  }
  // Jedes Video baut auf dem vorigen auf; nach einem Fehler hätten die folgenden nur Folgefehler. Die mit eigenem
  // Ablago stehen für sich.
  if (fehler > vorFehlern && !v.ablage) break;
  if (nachher[v.id]) await nachher[v.id](werkzeug, h.daten);
  // Hat das Video die Person gewechselt, ist Lenas Sitzung abgemeldet: für das nächste Video neu anmelden. Was der
  // Browser sonst gespeichert hat (localStorage), bleibt; nur die Cookies sind neu.
  if (h.gewechselt) {
    const r = await anmelden('Lena');
    const alt = JSON.parse(await readFile(SITZUNG, 'utf8'));
    await writeFile(SITZUNG, JSON.stringify({ ...alt, cookies: (await r.storageState()).cookies }));
    await r.dispose();
  }
  if (v.id === BIS) break;
}
process.exit(fehler ? 1 : 0);
