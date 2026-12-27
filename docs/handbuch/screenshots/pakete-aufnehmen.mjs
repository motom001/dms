/**
 * Bildschirmfotos für den Paketkatalog: je Paket mit Mappentypen zwei Bilder – die Liste des ersten Mappentyps, zu dem
 * es Mappen gibt, und eine Mappe darin. Die Daten kommen aus dem Demo-Satz in motom001/dms-grundlagen (dms-registry
 * #328): je Paket die Persona, zu der es passt (PERSONA). Die Personas werden nacheinander geladen und wieder entfernt,
 * damit in jedem Bild nur eine Ablage steht. Ein Paket, zu dem der Demo-Satz nichts hat, nimmt seine eigenen
 * Beispiel-Mappen, wenn es welche mitbringt.
 *
 *   ABLAGO_URL=http://localhost:3000 ABLAGO_KATALOG=<Ordner mit katalog.json und archive/> \
 *     ABLAGO_DEMODATEN=<Ordner mit den ZIPs der Personas, z. B. lena.zip> \
 *     node docs/handbuch/screenshots/pakete-aufnehmen.mjs <zielordner>
 *
 * Erwartet ein frisch gestartetes Ablago mit Datenbank-Anbindung (ABLAGO_DB_PASSWORT), aber ohne Einrichtung. Die Pakete
 * kommen aus dem veröffentlichten Katalog (Branch gh-pages von dms-registry, je Paket das aktuelle Archiv unter
 * archive/) und werden wie eine Sammeldatei hochgeladen: Ablago selbst braucht kein Internet.
 *
 * Ergebnis in <zielordner>: <id>-liste.png, <id>.png und index.json (welche Pakete in welcher Version Bilder haben).
 * Veröffentlicht mit dem Benutzerhandbuch unter bilder/pakete/; die Katalog-Webseite liest index.json und zeigt die
 * Bilder auf der Seite des Pakets. Breites Fenster wie auf einem großen Bildschirm (2048 × 1024, Skalierung 125 %):
 * Liste, Mappe und Post haben Luft; die Bilder sind 2560 × 1280 Pixel groß.
 */
import { execFileSync } from 'node:child_process';
import { appendFile, copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '../../../web/rauchtest/playwright.mjs';

const BREITE = 2048;
const HOEHE = 1024;
const SCHAERFE = 1.25;
const BASIS = process.env.ABLAGO_URL ?? 'http://localhost:3000';
const KATALOG = process.env.ABLAGO_KATALOG;
const DEMODATEN = process.env.ABLAGO_DEMODATEN;
const ZIEL = process.argv[2] ?? 'bilder/pakete';
// Persona und Beispiel-Domain wie im Handbuch.
const ADMIN = { email: 'lena@example.org', name: 'Lena Becker', passwort: 'handbuch-passwort-1' };

/** Wessen Ablage ein Paket zeigt. Andere Pakete nehmen die erste Persona, die etwas dazu hat. */
const PERSONA = {
  aemter: 'lena',
  auskunft: 'brandt',
  basis: 'lena',
  compliance: 'brandt',
  fahrzeuge: 'markus',
  finanzen: 'lena',
  gesundheit: 'petra',
  haus: 'markus',
  haushalt: 'lena',
  kontierung: 'brandt',
  nachlass: 'petra',
  rechnung_bestellung: 'katrin',
  verfuegungen: 'petra',
  vermietung: 'oezdemir',
  vertraege: 'lena',
  vollmachten: 'petra',
};
const PERSONAS = ['lena', 'petra', 'markus', 'katrin', 'oezdemir', 'brandt', 'jonas'];

let cookie = '';
async function api(methode, pfad, body, roh) {
  const r = await fetch(BASIS + pfad, {
    method: methode,
    headers: {
      'x-dms': '1',
      ...(cookie ? { cookie } : {}),
      ...(body !== undefined ? { 'content-type': roh ? 'application/octet-stream' : 'application/json' } : {}),
    },
    body: body === undefined ? undefined : roh ? body : JSON.stringify(body),
  });
  const gesetzt = r.headers.get('set-cookie');
  if (gesetzt) cookie = gesetzt.split(';')[0];
  const text = await r.text();
  if (!r.ok) throw new Error(`${methode} ${pfad}: ${r.status} ${text.slice(0, 500)}`);
  return text ? JSON.parse(text) : null;
}

const warte = (ms) => new Promise((r) => setTimeout(r, ms));

async function warteAufServer() {
  for (let i = 0; i < 180; i++) {
    try {
      if ((await fetch(`${BASIS}/api/konto/status`)).ok) return;
    } catch {
      /* startet noch */
    }
    await warte(500);
  }
  throw new Error(`Ablago unter ${BASIS} antwortet nicht.`);
}

async function warteAufAuftrag() {
  for (let i = 0; i < 1200; i++) {
    const a = await api('GET', '/api/werkbank/auftrag');
    if (!a || a.status === 'fertig') return;
    if (a.status === 'fehler') throw new Error(a.fehler);
    await warte(300);
  }
  throw new Error('Auftrag wird nicht fertig');
}

async function einrichtungscode() {
  const datei = join(process.env.ABLAGO_DATENWURZEL ?? 'data', 'geheim', 'EINRICHTUNGSCODE');
  for (let i = 0; i < 60; i++) {
    try {
      return (await readFile(datei, 'utf8')).trim();
    } catch {
      await warte(500);
    }
  }
  throw new Error(`Einrichtungscode fehlt: ${datei}`);
}

async function einrichten() {
  const r = await fetch(`${BASIS}/api/konto/einrichten`, {
    method: 'POST',
    headers: { 'x-dms': '1', 'x-einrichtungscode': await einrichtungscode(), 'content-type': 'application/json' },
    body: JSON.stringify({ mandant: 'Familie Becker', name: ADMIN.name, email: ADMIN.email, passwort: ADMIN.passwort, sprache: 'de' }),
  });
  if (!r.ok) throw new Error(`Einrichten: ${r.status} ${await r.text()}`);
  cookie = '';
  await api('POST', '/api/konto/anmelden', { email: ADMIN.email, passwort: ADMIN.passwort });
  // Die Werkbank braucht den Verwaltungsmodus (#819); direkt nach der Anmeldung ohne erneute Abfrage.
  await api('POST', '/api/konto/verwaltung', {});
  // Einrichtung abschließen – sonst steht der Assistent vor jeder Seite („Einrichtung unterbrochen“, #2276).
  // Das geht erst, wenn das Notfallblatt geladen ist.
  await api('POST', '/api/werkbank/tresor/erzeugen');
  const blatt = await fetch(`${BASIS}/api/werkbank/notfallblatt`, { headers: { 'x-dms': '1', cookie } });
  await blatt.arrayBuffer();
  if (!blatt.ok) throw new Error(`Notfallblatt: ${blatt.status}`);
  await api('POST', '/api/werkbank/einrichtung/schritt', { schritt: 'fertig' });
}

/** Pakete mit Mappentypen und alles, was sie brauchen – je Paket die aktuelle Version aus dem Katalog. */
function auswahl(katalog) {
  const nachId = new Map(katalog.pakete.map((p) => [p.id, p]));
  const aktuell = (p) => p.versionen.find((v) => v.version === p.aktuell) ?? p.versionen[0];
  const mitBildern = katalog.pakete.filter((p) => {
    const v = aktuell(p);
    return (v.inhalt?.mappentypen?.length ?? 0) > 0;
  });
  const alle = new Map();
  const nimm = (id) => {
    if (alle.has(id)) return;
    const p = nachId.get(id);
    if (!p) throw new Error(`Abhängigkeit ${id} fehlt im Katalog`);
    const v = aktuell(p);
    alle.set(id, {
      id,
      name: p.name,
      version: v.version,
      spiegel: v.spiegel,
      sha256: v.sha256,
      groesse: v.groesse,
      code: v.code,
      inhalt: v.inhalt ?? {},
    });
    for (const d of Object.keys(v.abhaengigkeiten ?? {})) nimm(d);
  };
  for (const p of mitBildern) nimm(p.id);
  // Der Demo-Satz spielt in Deutschland: Ohne den Länderteil (z. B. aemter.de) fehlen Auswahlwerte und damit Mappen.
  // Dieselbe Regel wie in Ablago (istLaenderteil): nur Ergänzungen ohne Code.
  for (const p of katalog.pakete) {
    const v = aktuell(p);
    if (p.laender?.includes('DE') && !v.code && alle.has(v.ergaenzt?.paket)) nimm(p.id);
  }
  // Liest Mails und Office-Dateien des Demo-Satzes; fehlt es, sucht Ablago es beim Laden im Internet.
  if (nachId.has('office_email')) nimm('office_email');
  return { alle: [...alle.values()], mitBildern: mitBildern.map((p) => p.id) };
}

/**
 * Sammeldatei (#461) wie von der Katalog-Webseite: Verzeichnis, der signierte Katalog Byte für Byte und je Paket das
 * unveränderte Archiv. Mit gültiger Signatur gelten die Pakete als offiziell – auch ohne Internet.
 */
async function sammeldatei(pakete, gewaehlt) {
  const ordner = await mkdtemp(join(tmpdir(), 'sammel-'));
  await mkdir(join(ordner, 'pakete'));
  const eintraege = [];
  for (const p of pakete) {
    if (!p.spiegel) throw new Error(`${p.id} ${p.version}: kein Archiv auf der Katalog-Webseite`);
    const archiv = `pakete/${p.id}-${p.version}.zip`;
    await copyFile(join(KATALOG, p.spiegel), join(ordner, archiv));
    eintraege.push({
      id: p.id,
      version: p.version,
      name: p.name,
      archiv,
      sha256: p.sha256,
      groesse: p.groesse,
      gewaehlt: gewaehlt.includes(p.id),
    });
  }
  const verzeichnis = {
    format: 1,
    art: 'dms-sammeldatei',
    erstellt: new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
    quelle: 'https://github.com/motom001/dms-registry',
    katalog: 'https://catalog.ablago.app/katalog.json',
    dms: null,
    pakete: eintraege,
  };
  await writeFile(join(ordner, 'sammeldatei.json'), JSON.stringify(verzeichnis, null, 2) + '\n');
  await copyFile(join(KATALOG, 'katalog.json'), join(ordner, 'katalog.json'));
  await copyFile(join(KATALOG, 'katalog.sig'), join(ordner, 'katalog.sig'));
  execFileSync('zip', ['-q', '-X', '-0', '-r', 'sammel.zip', 'sammeldatei.json', 'katalog.json', 'katalog.sig', 'pakete'], { cwd: ordner });
  const daten = await readFile(join(ordner, 'sammel.zip'));
  await rm(ordner, { recursive: true, force: true });
  return daten;
}

async function installieren(pakete, gewaehlt, mitBeispielen) {
  const r = await api('POST', '/api/werkbank/pakete/hochladen', await sammeldatei(pakete, gewaehlt), true);
  if (!r.sammeldatei) throw new Error('Ablago hat die Sammeldatei nicht als solche erkannt');
  const pruefung = r.sammeldatei.datei.pruefung;
  console.log(`Sammeldatei: ${r.sammeldatei.pakete.length} Pakete, Herkunft ${JSON.stringify(pruefung)}`);
  const uploads = r.sammeldatei.pakete.map((p) => p.upload);
  const plan = await api('POST', '/api/werkbank/pakete/ablauf/plan', { uploads });
  if (plan.probleme?.length) throw new Error(`Pakete lassen sich nicht installieren: ${plan.probleme.join(' · ')}`);
  const ids = plan.pakete.map((p) => p.id);
  const erg = await api('POST', '/api/werkbank/pakete/ablauf/installieren', {
    uploads,
    beispiele: ids.filter((id) => mitBeispielen.includes(id)),
    bestaetigt: true,
    rechteStand: plan.rechte?.stand,
    spaeter: ids,
    adresseBestaetigt: true,
    herausgeberBestaetigt: true,
  });
  await warteAufAuftrag();
  const fehl = [...(erg.fehlgeschlagen ?? []), ...(erg.nichtInstalliert ?? [])];
  for (const f of fehl) console.log(`::warning title=Paketbilder::${f.id} nicht installiert: ${f.meldung ?? f.grund ?? ''}`);
  return new Set((erg.installiert ?? []).map((p) => p.id));
}

/** Eine Persona laden: die ZIP hochladen wie „ohne Internet“ – die Pakete sind schon da, es kommt keins mit. */
async function lade(persona) {
  const zip = await readFile(join(DEMODATEN, `${persona}.zip`));
  const { ergebnis } = await api('POST', '/api/werkbank/demodaten/datei?rechteStand=', zip, true);
  console.log(`${persona}: ${ergebnis.mappen} Mappen, ${ergebnis.post} Post`);
  for (const h of ergebnis.hinweise) console.log(`  ${h}`);
}

/** Auf dem Schirm steht etwas anderes als das Paket: Es bekommt keine Bilder. */
class FalscheSeite extends Error {}

async function main() {
  if (!KATALOG) throw new Error('ABLAGO_KATALOG fehlt (Ordner mit katalog.json und archive/)');
  if (!DEMODATEN) throw new Error('ABLAGO_DEMODATEN fehlt (Ordner mit den ZIPs der Personas)');
  await mkdir(ZIEL, { recursive: true });
  const katalog = JSON.parse(await readFile(join(KATALOG, 'katalog.json'), 'utf8'));
  const { alle, mitBildern } = auswahl(katalog);
  console.log(`${mitBildern.length} Pakete mit Mappentypen, ${alle.length} Pakete zu installieren`);

  await warteAufServer();
  await einrichten();
  // Eigene Beispiele nur von Paketen ohne feste Persona – sie bleiben während aller Personas in der Ablage.
  const installiert = await installieren(
    alle,
    mitBildern,
    mitBildern.filter((id) => !PERSONA[id]),
  );
  // Rundgänge beim ersten Besuch lägen sonst über jedem Bild – auch die der Pakete.
  const entdecken = await api('GET', '/api/entdecken').catch(() => null);
  const rundgaenge = new Set(['ablago', 'werkbank', 'mappe', 'konto']);
  for (const r of entdecken?.rundgaenge ?? []) if (r?.schluessel) rundgaenge.add(r.schluessel);
  for (const r of rundgaenge) await api('POST', `/api/entdecken/rundgaenge/${encodeURIComponent(r)}`, { stand: 'gesehen' }).catch(() => {});
  // Dasselbe für Tipps, mit denen sich der Assistent von selbst öffnet (#2398).
  for (const x of entdecken?.tipps ?? [])
    if (x.neu || x.gilt || x.wartet)
      await api('POST', `/api/entdecken/tipps/${encodeURIComponent(x.schluessel)}`, { aktion: 'gezeigt' }).catch(() => {});

  const typen = await api('GET', '/api/typen');
  // Datumsfelder richten sich unter Linux nach der Umgebung, nicht nur nach --lang (wie in aufnehmen.mjs).
  const browser = await chromium.launch({
    channel: 'chromium',
    args: ['--lang=de-DE'],
    env: { ...process.env, LANG: 'de_DE.UTF-8', LANGUAGE: 'de' },
  });
  const k = await browser.newContext({
    viewport: { width: BREITE, height: HOEHE },
    colorScheme: 'light',
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
    deviceScaleFactor: SCHAERFE,
  });
  const [name, wert] = cookie.split('=');
  await k.addCookies([{ name, value: wert, url: BASIS }]);
  // Was ein normaler Benutzer sieht: ohne den Hinweis auf den Verwaltungsmodus, ohne Assistent-Knopf im Bild.
  await k.addInitScript(() =>
    addEventListener('DOMContentLoaded', () => {
      const st = document.createElement('style');
      st.textContent = '.verwaltungsbalken{display:none!important}';
      document.head.appendChild(st);
    }),
  );
  const s = await k.newPage();
  const geheZu = async (pfad) => {
    await s.goto(BASIS + pfad);
    await s.waitForLoadState('networkidle');
    await s.waitForTimeout(300);
  };
  /**
   * Bild nur, wenn die erwartete Überschrift zu sehen ist (#2568). Sonst stand schon der Einrichtungsassistent auf
   * jedem Paketbild, ohne dass es jemand gemerkt hat.
   */
  const fotografiere = async (datei, wo, ueberschrift) => {
    try {
      await s.locator(wo).filter({ hasText: ueberschrift, visible: true }).first().waitFor({ timeout: 5000 });
    } catch {
      const gesehen = (await s.locator('h1').allInnerTexts()).map((x) => x.trim()).filter(Boolean);
      throw new FalscheSeite(`„${ueberschrift}“ erwartet, zu sehen: ${gesehen.map((x) => `„${x}“`).join(', ') || 'keine Überschrift'}`);
    }
    await s.screenshot({ path: join(ZIEL, datei) });
  };

  const index = { erstellt: new Date().toISOString(), breite: BREITE, hoehe: HOEHE, schaerfe: SCHAERFE, pakete: {} };
  // Was Pakete mit fester Persona schon mitbringen (z. B. Vertragsarten), ist kein gutes Bild – es zählt nur der Demo-Satz.
  const vorher = new Set();
  for (const t of typen) {
    if (!PERSONA[t.schluessel?.split(':')[0]]) continue;
    for (const m of await api('GET', `/api/mappen?typ=${encodeURIComponent(t.id)}`)) vorher.add(m.id);
  }

  /** Zwei Bilder eines Pakets; false, wenn gerade keine Mappe seiner Typen da ist. */
  const nimmAuf = async (id) => {
    const p = alle.find((x) => x.id === id);
    // Mappentypen in der Reihenfolge des Pakets; der erste, zu dem es Mappen gibt, kommt ins Bild.
    const kandidaten = (p.inhalt.mappentypen ?? []).map((m) => typen.find((t) => t.schluessel === `${id}:${m.schluessel}`)).filter(Boolean);
    for (const t of kandidaten) {
      // Die Mappe mit den meisten Werten zeigt am meisten.
      const mappen = (await api('GET', `/api/mappen?typ=${encodeURIComponent(t.id)}`)).filter((m) => !vorher.has(m.id));
      if (!mappen.length) continue;
      const werte = (m) => Object.values(m.werte ?? {}).filter((x) => x !== null && x !== '' && !(Array.isArray(x) && !x.length)).length;
      const mappe = [...mappen].sort((a, b) => werte(b) - werte(a))[0];
      await geheZu(`/ablage/${t.id}`);
      await fotografiere(`${id}-liste.png`, '.listenkopf h1', t.name);
      await geheZu(`/ablage/${t.id}/${mappe.id}`);
      await fotografiere(`${id}.png`, 'h1', mappe.titel);
      index.pakete[id] = { version: p.version, mappentyp: t.name, bilder: [`${id}.png`, `${id}-liste.png`] };
      console.log(`  ${id} ${p.version}: ${t.name}`);
      return true;
    }
    return false;
  };
  const offen = new Set(mitBildern.filter((id) => installiert.has(id)));
  for (const persona of PERSONAS) {
    const dran = [...offen].filter((id) => (PERSONA[id] ?? persona) === persona);
    if (!dran.length) continue;
    await lade(persona);
    for (const id of dran) {
      try {
        if (await nimmAuf(id)) offen.delete(id);
      } catch (e) {
        if (!(e instanceof FalscheSeite)) throw e;
        offen.delete(id);
        // Im Pull Request macht handbuch.yml daraus einen roten Lauf; ein Release hält es nicht auf.
        if (process.env.ABLAGO_FALSCHE_BILDER) await appendFile(process.env.ABLAGO_FALSCHE_BILDER, `${id}: ${e.message}\n`);
        console.log(`::error title=Paketbilder::${id}: ${e.message}`);
        for (const datei of [`${id}-liste.png`, `${id}.png`]) await rm(join(ZIEL, datei), { force: true });
      }
    }
    await api('DELETE', '/api/werkbank/demodaten');
  }
  for (const id of offen) console.log(`::warning title=Paketbilder::${id}: keine Mappe im Demo-Satz und keine eigenen Beispiele`);
  await browser.close();
  await writeFile(join(ZIEL, 'index.json'), JSON.stringify(index, null, 2) + '\n');
  console.log(`${Object.keys(index.pakete).length} von ${mitBildern.length} Paketen mit Bildern`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
