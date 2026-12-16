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
 */
import { copyFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { BREITE, HOEHE, starte } from './hilfe.mjs';

/** Text wörtlich in einem regulären Ausdruck. */
const woertlich = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
import { filme } from './filme.mjs';

const BASIS = process.env.ABLAGO_URL ?? 'http://localhost:3000';
const ZIEL = process.argv[2] ?? 'ausgabe';
const NUR = process.argv.slice(3);
const EINGANG = process.env.ABLAGO_EINGANG;
const POST = process.env.ABLAGO_POST;
const POST_NAME = 'werkstatt-rechnung';
const SPRACHE = process.env.ABLAGO_SPRACHE === 'en' ? 'en' : 'de';
const PASSWORT = 'video-passwort-1';

const videos = JSON.parse(await readFile(new URL('./videos.json', import.meta.url), 'utf8'));
const ROH = join(ZIEL, 'roh');
await mkdir(ROH, { recursive: true });
const SITZUNG = join(ROH, 'sitzung.json');

async function api(pfad, sitzung, optionen = {}) {
  const cookie = JSON.parse(await readFile(sitzung, 'utf8'))
    .cookies.map((c) => `${c.name}=${c.value}`)
    .join('; ');
  const r = await fetch(`${BASIS}${pfad}`, { ...optionen, headers: { 'x-dms': '1', cookie, 'content-type': 'application/json' } });
  if (!r.ok && r.status !== 204) throw new Error(`${pfad}: ${r.status}`);
  return r.status === 204 ? null : r.json().catch(() => null);
}

/** Alle Rundgänge als gesehen markieren, damit kein Fenster das Video verdeckt. */
async function rundgaengeGesehen(ctx) {
  await ctx.storageState({ path: SITZUNG });
  const st = await api('/api/entdecken', SITZUNG);
  const schluessel = new Set(
    [...(st?.rundgaenge ?? []).map((r) => r.schluessel), ...(st?.beimBesuch ?? []).map((b) => b.schluessel), st?.starten].filter(Boolean),
  );
  for (const k of ['ablago', 'werkbank', 'mappe', 'konto', 'dienste_im_netz', 'eigene_ansicht']) schluessel.add(k);
  for (const k of schluessel) {
    await api(`/api/entdecken/rundgaenge/${encodeURIComponent(k)}`, SITZUNG, {
      method: 'POST',
      body: JSON.stringify({ stand: 'gesehen' }),
    }).catch(() => {});
  }
}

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
for (const v of videos) {
  const lauf = filme[v.id];
  if (!lauf) throw new Error(`Kein Ablauf für ${v.id} in filme.mjs`);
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
    rundgaengeGesehen: () => rundgaengeGesehen(h.ctx),
  });
  const beginn = Date.now();
  const vorher = fehler;
  try {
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
  if (aufnehmen && pfad && fehler === vorher) {
    await rename(pfad, join(ROH, `${v.id}.webm`));
    await writeFile(join(ROH, `${v.id}.json`), JSON.stringify({ schritte: h.marken.map((m) => m[1]) }));
    console.log(`✓ ${v.id} (${Math.round((Date.now() - beginn) / 1000)} s, ${h.marken.length} Schritte)`);
  }
  // Jedes Video baut auf dem vorigen auf; nach einem Fehler hätten die folgenden nur Folgefehler.
  if (fehler) break;
}
process.exit(fehler ? 1 : 0);
