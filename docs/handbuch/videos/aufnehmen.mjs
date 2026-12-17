/**
 * Nimmt die Videos auf (#2028) – einmal pro Woche im Workflow „Videos“, alle zusammen auf einem frischen Ablago.
 *
 *   ABLAGO_URL=http://localhost:3000 ABLAGO_EINGANG=<Eingangsordner> ABLAGO_POST=<pdf> node aufnehmen.mjs <zielordner> [id …]
 *
 * ABLAGO_SPRACHE=en nimmt die englische Fassung auf: Der Browser spricht Englisch, die Einrichtung wählt Englisch, die
 * Schrittbalken kommen aus videos.json (en). Dafür braucht es ein eigenes, frisches Ablago.
 *
 * Erwartet ein Ablago mit angebundener, leerer Datenbank (ABLAGO_DATABASE_URL), das noch nicht eingerichtet ist:
 * Das erste Video geht den Einrichtungsassistenten durch. ABLAGO_POST ist ein Beispielschreiben (erfundene Daten),
 * das vor dem Video „Neue Post ablegen“ in den Eingangsordner kommt.
 * Ergebnis je Video: <zielordner>/roh/<id>.webm und <id>.json (Startzeit jedes Schritts in Sekunden).
 * Danach kürzt nachbearbeiten.py Wartezeiten heraus und macht MP4 und Vorschaubild.
 * Mit ids nimmt es nur diese auf; die vorigen laufen trotzdem (ohne Aufnahme), weil jedes auf dem vorigen aufbaut.
 * Mit ABLAGO_AB=<id> beginnt es erst bei diesem Video – nur für ein Ablago, das die vorigen schon gesehen hat –, mit
 * ABLAGO_BIS=<id> hört es nach diesem auf. Beides hilft beim Bauen eines neuen Videos.
 *
 * Personen: Lena richtet ein; „Personen einladen“ legt Tom und Jonas an. Alle melden sich nur mit Passwort an (Kacheln
 * auf der Anmeldeseite), alle mit demselben Passwort. Videos mit Benutzerwechsel melden sich im Bild ab und an; danach
 * meldet dieses Skript Lena für das nächste Video wieder an.
 */
import { copyFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { request } from '../../../web/rauchtest/playwright.mjs';
import { BREITE, HOEHE, starte } from './hilfe.mjs';
import { filme, nachher, vorher } from './filme.mjs';

/** Text wörtlich in einem regulären Ausdruck. */
const woertlich = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const BASIS = process.env.ABLAGO_URL ?? 'http://localhost:3000';
const ZIEL = process.argv[2] ?? 'ausgabe';
const NUR = process.argv.slice(3);
const AB = process.env.ABLAGO_AB ?? '';
const BIS = process.env.ABLAGO_BIS ?? '';
const EINGANG = process.env.ABLAGO_EINGANG;
const POST = process.env.ABLAGO_POST;
const POST_NAME = 'werkstatt-rechnung';
const SPRACHE = process.env.ABLAGO_SPRACHE === 'en' ? 'en' : 'de';
// Videos, deren Abläufe in filme.mjs schon englische Namen kennen (t(de, en)). Die übrigen zeigt die englische Seite
// vorerst in der deutschen Aufnahme.
const ENGLISCH = ['einrichten', 'paket-installieren', 'neue-post-ablegen', 'fahrzeug-mappe'];
const PASSWORT = 'video-passwort-1';

const videos = JSON.parse(await readFile(new URL('./videos.json', import.meta.url), 'utf8'));
const ROH = join(ZIEL, 'roh');
await mkdir(ROH, { recursive: true });
const SITZUNG = join(ROH, 'sitzung.json');

/**
 * Alle Rundgänge als gesehen markieren, damit kein Fenster das Video verdeckt. `r` ist ein angemeldeter Request-Kontext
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
  async api(name, methode, pfad, data) {
    const r = await anmelden(name);
    try {
      const a = await r.fetch(pfad, { method: methode, ...(data === undefined ? {} : { data }) });
      if (!a.ok()) throw new Error(`${methode} ${pfad} als ${name}: ${a.status()} ${(await a.text()).slice(0, 200)}`);
      return a.status() === 204 ? null : await a.json().catch(() => null);
    } finally {
      await r.dispose();
    }
  },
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
  if (!EINGANG || !POST) throw new Error('ABLAGO_EINGANG und ABLAGO_POST fehlen');
  const datei = join(EINGANG, `${POST_NAME}.pdf`);
  await copyFile(POST, datei);
  for (let i = 0; i < 90; i++) {
    await new Promise((f) => setTimeout(f, 2000));
    if (!existsSync(datei)) break;
  }
  if (existsSync(datei)) throw new Error('Ablago hat das Beispielschreiben nicht aus dem Eingangsordner geholt');
  // Texterkennung und Vorschlag brauchen danach noch einen Moment.
  await new Promise((f) => setTimeout(f, 8000));
}

let fehler = 0;
const ab = AB ? videos.findIndex((v) => v.id === AB) : 0;
if (ab < 0) throw new Error(`ABLAGO_AB: kein Video ${AB}`);
for (const v of videos.slice(ab)) {
  const lauf = filme[v.id];
  if (!lauf) throw new Error(`Kein Ablauf für ${v.id} in filme.mjs`);
  if (SPRACHE === 'en' && !ENGLISCH.includes(v.id)) continue;
  const aufnehmen = NUR.length === 0 || NUR.includes(v.id);
  if (v.id === 'neue-post-ablegen') await postEinwerfen();
  const h = await starte({
    aufnahme: aufnehmen ? ROH : null,
    sitzung: v.id === 'einrichten' ? null : SITZUNG,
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
  // Jedes Video baut auf dem vorigen auf; nach einem Fehler hätten die folgenden nur Folgefehler.
  if (fehler) break;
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
