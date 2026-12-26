/**
 * Nimmt die Screenshots für die Handbücher auf (#25).
 *
 * Erwartet ein frisch gestartetes DMS mit leerer Datenbank (wie im Workflow
 * „Handbuch“): legt einen Administrator an, lädt die Beispiele und etwas
 * Demo-Daten, ein Mitglied und Rollen, und fotografiert dann die Seiten.
 *
 *   ABLAGO_URL=http://localhost:3000 node docs/handbuch/screenshots/aufnehmen.mjs <zielordner>
 *
 * Je Sprache (#730): ABLAGO_SPRACHE=en nimmt dieselben Bilder mit englischer Oberfläche auf – in einem
 * eigenen, frischen Ablago (eigene Datenbank: DB_NAME) nach <zielordner>, im Workflow bilder/en/. Die
 * Handbücher nehmen dann bilder/en/<name>.png statt des deutschen Bildes (werkzeuge/sprache_hook.py).
 * Texte der Oberfläche, nach denen das Skript sucht, stehen hier auf Deutsch in w(…); w übersetzt sie über
 * die Sprachdateien (shared/src/sprachen/<sprache>/). Zeigt die Oberfläche die Sprache noch nicht
 * (<html lang>), endet das Skript ohne Bilder und ohne Fehler – die Handbücher zeigen dann die deutschen.
 *
 * Nur Daten (#905): ABLAGO_NUR_DATEN=1 richtet Ablago genauso ein und legt dieselben Daten an (dazu Erinnerungen
 * und eine Post mit Dokument), nimmt aber keine Seiten auf – für die iPhone-, Such- und Gleichzeitig-Prüfung, die
 * im Workflow in einem eigenen Job neben den Bildschirmfotos laufen. Die Bilder des Assistenten landen dabei
 * trotzdem in <zielordner>; im Workflow ist das ein Wegwerf-Ordner.
 *
 * Braucht Playwright mit Chromium aus web/rauchtest (#1272: dort `npm ci` und `npx playwright install chromium`).
 * Jedes Bild hat einen festen Namen; die Handbücher binden sie über bilder/<name>.png ein.
 */
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '../../../web/rauchtest/playwright.mjs';
import { musterAufnehmen } from '../../../web/rauchtest/muster.mjs';
import { imapAttrappe } from './imap-attrappe.mjs';

// Bildschirmfotos (Entscheidung 01.12.2026): breites Fenster wie auf einem großen Bildschirm, 2048 × 1024 mit
// Skalierung 125 % (Bilder 2560 × 1280) – Liste, Mappe und Post haben Luft. Im Handbuch stehen sie textbreit; ein
// Klick öffnet sie groß (werkzeuge/bild_gross_hook.py, dort dieselbe SCHAERFE).
const BREITE = 2048;
const HOEHE = 1024;
const SCHAERFE = 1.25;

const BASIS = process.env.ABLAGO_URL ?? 'http://localhost:3000';
const ZIEL = process.argv[2] ?? 'bilder';
// Sprache der Aufnahme (#730): de (Vorgabe) oder en.
const SPRACHE = process.env.ABLAGO_SPRACHE ?? 'de';
const GEBIET = { de: 'de-DE', en: 'en-GB' }[SPRACHE] ?? SPRACHE;
const NUR_DATEN = !!process.env.ABLAGO_NUR_DATEN;

/* ---------- Texte der Oberfläche je Sprache (#730) ---------- */

const SPRACHDATEIEN = join(import.meta.dirname, '../../../shared/src/sprachen');
function texte(sprache) {
  const aus = new Map();
  let dateien = [];
  try {
    // Bereich als Datei (ablage.json) oder als Ordner mit Teildateien (werkbank/pakete.json, #1279).
    dateien = readdirSync(join(SPRACHDATEIEN, sprache), { recursive: true }).filter((n) => n.endsWith('.json'));
  } catch {
    return aus;
  }
  for (const n of dateien) {
    const bereich = n.split(/[\\/]/)[0].replace(/\.json$/, '');
    for (const [k, v] of Object.entries(JSON.parse(readFileSync(join(SPRACHDATEIEN, sprache, n), 'utf8')))) aus.set(`${bereich}.${k}`, v);
  }
  return aus;
}
const DEUTSCH = SPRACHE === 'de' ? new Map() : texte('de');
const ZIELTEXTE = SPRACHE === 'de' ? new Map() : texte(SPRACHE);
const fehlendeTexte = new Set();
const maskiert = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const ohnePlatzhalter = (s) => s.replace(/\{[A-Za-z0-9_]+\}/g, '…');
/**
 * Deutscher Text der Oberfläche → derselbe Text in der Sprache der Aufnahme. Gesucht wird der Schlüssel, dessen
 * deutscher Text passt (bei einem regulären Ausdruck: auf den er passt); Platzhalter werden zu „beliebig“.
 * Ohne Treffer bleibt der deutsche Text (und landet in der Liste am Ende).
 */
function w(text) {
  if (SPRACHE === 'de') return text;
  if (!(text instanceof RegExp)) return wText(text);
  const ziele = new Set();
  for (const [k, v] of DEUTSCH) if ((text.test(v) || text.test(ohnePlatzhalter(v))) && ZIELTEXTE.has(k)) ziele.add(ZIELTEXTE.get(k));
  if (ziele.size === 0) {
    fehlendeTexte.add(String(text));
    return text;
  }
  // Platzhalter samt Leerzeichen daneben: „{symbol} Link kopieren“ passt auch auf „Copy link“ ohne Symbol.
  const muster = [...ziele].map((z) => maskiert(z).replace(/\s*\\\{[A-Za-z0-9_]+\\\}\s*/g, '.*'));
  return new RegExp(muster.map((m) => `(?:${m})`).join('|'), text.flags);
}
/**
 * w für einen festen Text: zuerst Texte, die genau so lauten; sonst Vorlagen mit Platzhaltern, auf die er passt
 * („Seite 2 nach rechts drehen“ → „Seite {nr} nach rechts drehen“) – deren Werte kommen in die Übersetzung.
 * Gibt es denselben Text groß und klein („Mappe“ → „Folder“/„folder“), gilt die Schreibung des deutschen Texts;
 * bleiben mehrere, passt der reguläre Ausdruck auf jeden davon.
 */
function wText(text) {
  const genau = new Set();
  let vorlagen = new Set();
  let bestes = 0;
  for (const [k, v] of DEUTSCH) {
    if (!ZIELTEXTE.has(k)) continue;
    const z = ZIELTEXTE.get(k);
    if (v === text || v.trim() === text) {
      genau.add(z);
      continue;
    }
    // Vorlage mit den meisten festen Zeichen gewinnt („Seite {nr} nach rechts drehen“ vor „Seite {nr}“).
    const fest = v.replace(/\{[A-Za-z0-9_]+\}/g, '').trim().length;
    if (!/\{[A-Za-z0-9_]+\}/.test(v) || fest < 3 || fest < bestes) continue;
    const namen = [];
    const m = new RegExp(
      `^${maskiert(v.trim()).replace(/\\\{([A-Za-z0-9_]+)\\\}/g, (_, n) => {
        namen.push(n);
        return '(.*?)';
      })}$`,
      's',
    ).exec(text);
    if (!m) continue;
    const werte = Object.fromEntries(namen.map((n, i) => [n, m[i + 1]]));
    if (fest > bestes) {
      bestes = fest;
      vorlagen = new Set();
    }
    vorlagen.add(z.replace(/\{([A-Za-z0-9_]+)\}/g, (a, n) => werte[n] ?? a));
  }
  let ziele = [...(genau.size ? genau : vorlagen)];
  if (ziele.length === 0) {
    fehlendeTexte.add(String(text));
    return text;
  }
  const gross = (s) => s.charAt(0) !== s.charAt(0).toLowerCase();
  if (ziele.length > 1 && ziele.some((z) => gross(z) === gross(text))) ziele = ziele.filter((z) => gross(z) === gross(text));
  const muster = [...new Set(ziele)].map((z) => maskiert(z).replace(/\s*\\\{[A-Za-z0-9_]+\\\}\s*/g, '.*'));
  if (muster.length === 1 && !/\{[A-Za-z0-9_]+\}/.test(ziele[0])) return ziele[0];
  return new RegExp(muster.map((m) => `(?:${m})`).join('|'));
}
/** Punkt im Menü „⋯“ eines Dokuments (#1211): Seiten, Verkleinern, Schwärzen, Mit Stempel … stehen dort. */
async function dokMenue(zeile, punkt) {
  await zeile.getByRole('button', { name: w(/^Weitere Handlungen für/) }).click();
  await zeile
    .page()
    .getByRole('menuitem', { name: w(punkt) })
    .click();
}
// Persona-Namen (Lena: Einsteigerin, richtet ein; Jonas: Familienmitglied) und nur Beispiel-Domains (example.org).
const ADMIN = { email: 'lena@example.org', name: 'Lena Becker', passwort: 'handbuch-passwort-1' };
const MITGLIED = { email: 'jonas@example.org', name: 'Jonas Becker', passwort: 'handbuch-passwort-2' };

/* ---------- Daten über die Schnittstelle vorbereiten ---------- */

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
  if (!r.ok) throw new Error(`${methode} ${pfad}: ${r.status} ${text}`);
  return text ? JSON.parse(text) : null;
}

async function warteAufServer() {
  for (let i = 0; i < 120; i++) {
    // Auch im Einrichtungsmodus (#119) erreichbar; /api/gesundheit gibt es erst danach.
    try {
      if ((await fetch(`${BASIS}/api/konto/status`)).ok) return;
    } catch {
      /* startet noch */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`DMS unter ${BASIS} antwortet nicht.`);
}

async function warteAufAuftrag() {
  for (;;) {
    const a = await api('GET', '/api/werkbank/auftrag');
    if (!a || a.status === 'fertig') return;
    if (a.status === 'fehler') throw new Error(a.fehler);
    await new Promise((r) => setTimeout(r, 300));
  }
}

/** Kleines, gültiges PDF mit einer Zeile Text – als Beispieldokument. */
function beispielPdf(zeile) {
  // Eine Zeile je Seite; mehrere Zeilen (Liste) = mehrseitiges PDF (#335).
  const zeilen = Array.isArray(zeile) ? zeile : [zeile];
  const n = zeilen.length;
  const objekte = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${zeilen.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}] /Count ${n} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  zeilen.forEach((z, i) => {
    const inhalt = `BT /F1 18 Tf 60 760 Td (${z}) Tj ET`;
    objekte.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`,
    );
    objekte.push(`<< /Length ${inhalt.length} >>\nstream\n${inhalt}\nendstream`);
  });
  let pdf = '%PDF-1.4\n';
  const pos = [];
  objekte.forEach((o, i) => {
    pos.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objekte.length + 1}\n0000000000 65535 f \n${pos.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}`;
  pdf += `trailer\n<< /Size ${objekte.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}

/**
 * Ein „Foto-Scan“ für PDF verkleinern (#393): die Seiten von beispielPdf mit pdftoppm als JPEG in hoher
 * Auflösung gerastert und als Bild-PDF zusammengesetzt – ohne zusätzliche Bibliothek.
 */
function fotoPdf(zeilen, dpi = 600) {
  const dir = join(ZIEL, '..', '.fotopdf');
  execFileSync('mkdir', ['-p', dir]);
  writeFileSync(join(dir, 'q.pdf'), beispielPdf(zeilen));
  execFileSync('pdftoppm', ['-r', String(dpi), '-jpeg', '-jpegopt', 'quality=95', join(dir, 'q.pdf'), join(dir, 's')]);
  const bilder = execFileSync('ls', [dir])
    .toString()
    .split('\n')
    .filter((n) => n.startsWith('s-') && n.endsWith('.jpg'))
    .sort();
  const teile = [];
  const pos = [];
  let laenge = 0;
  const schreibe = (b) => {
    teile.push(b);
    laenge += b.length;
  };
  const n = bilder.length;
  schreibe(Buffer.from('%PDF-1.4\n', 'latin1'));
  const obj = (nr, kopf, strom) => {
    pos[nr] = laenge;
    if (!strom) {
      schreibe(Buffer.from(`${nr} 0 obj\n${kopf}\nendobj\n`, 'latin1'));
      return;
    }
    schreibe(Buffer.from(`${nr} 0 obj\n${kopf}\nstream\n`, 'latin1'));
    schreibe(strom);
    schreibe(Buffer.from('\nendstream\nendobj\n', 'latin1'));
  };
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Kids [${bilder.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] /Count ${n} >>`);
  bilder.forEach((name, i) => {
    const jpg = readFileSync(join(dir, name));
    // Breite und Höhe aus dem SOF-Kopf des JPEG.
    let k = 2;
    let b = 0;
    let h = 0;
    while (k < jpg.length) {
      const m = jpg[k + 1];
      const l = jpg.readUInt16BE(k + 2);
      if (m >= 0xc0 && m <= 0xc2) {
        h = jpg.readUInt16BE(k + 5);
        b = jpg.readUInt16BE(k + 7);
        break;
      }
      k += 2 + l;
    }
    const inhalt = Buffer.from('q 595 0 0 842 0 0 cm /Im Do Q', 'latin1');
    obj(
      3 + i * 3,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im ${5 + i * 3} 0 R >> >> /Contents ${4 + i * 3} 0 R >>`,
    );
    obj(4 + i * 3, `<< /Length ${inhalt.length} >>`, inhalt);
    obj(
      5 + i * 3,
      `<< /Type /XObject /Subtype /Image /Width ${b} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>`,
      jpg,
    );
  });
  const anzahl = 2 + n * 3;
  const xref = laenge;
  schreibe(
    Buffer.from(
      `xref\n0 ${anzahl + 1}\n0000000000 65535 f \n${pos
        .slice(1)
        .map((p) => `${String(p).padStart(10, '0')} 00000 n \n`)
        .join('')}trailer\n<< /Size ${anzahl + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`,
      'latin1',
    ),
  );
  execFileSync('rm', ['-rf', dir]);
  return Buffer.concat(teile);
}

/**
 * Rundgänge beim ersten Besuch (#831, #1512, #1522, #1523) und Tipps, mit denen sich der Assistent von selbst öffnet
 * (#2398): Die Konten der Bilder kennen Ablago schon – sie lägen sonst über jedem Bild.
 */
async function entdeckenGesehen() {
  for (const r of ['ablago', 'werkbank', 'mappe', 'konto']) await api('POST', `/api/entdecken/rundgaenge/${r}`, { stand: 'gesehen' });
  for (const x of (await api('GET', '/api/entdecken')).tipps)
    if (x.neu || x.gilt || x.wartet) await api('POST', `/api/entdecken/tipps/${encodeURIComponent(x.schluessel)}`, { aktion: 'gezeigt' });
}

async function vorbereiten() {
  // Administrator und Schlüssel hat der Einrichtungsassistent angelegt (einrichtenImBrowser).
  const admin = (await api('GET', '/api/konto/status')).benutzer;
  const adminCookie = cookie;
  await entdeckenGesehen();
  // Die Bilder zeigen alle Bereiche der Werkbank; der Assistent stellt sonst eine kleinere Stufe ein (#281, #987).
  await api('PUT', '/api/werkbank/ansicht', { installation: { vorlage: 'alles', ein: [], aus: [] } });
  await api('POST', '/api/beispiele');
  await api('POST', '/api/werkbank/demo', { anzahl: 120 });
  await warteAufAuftrag();

  let typen = await api('GET', '/api/typen');
  const typ = (name) => typen.find((t) => t.name === name);
  const benutzerTyp = typen.find((t) => t.system === 'benutzer');
  const rolleTyp = typen.find((t) => t.system === 'rolle');

  // Rollen und ein Mitglied, das sie hat
  const steuern = await api('POST', '/api/mappen', { typId: rolleTyp.id, werte: { name: 'Steuern und Finanzen' } });
  const garten = await api('POST', '/api/mappen', { typId: rolleTyp.id, werte: { name: 'Haus und Garten' } });
  const einladung = await api('POST', '/api/benutzer', {
    email: MITGLIED.email,
    name: MITGLIED.name,
    rolle: 'mitglied',
    rollen: [steuern.id],
  });
  const schluessel = einladung.link.split('/passwort/')[1];
  await api('POST', '/api/konto/passwort-setzen', { schluessel, passwort: MITGLIED.passwort });
  await api('POST', '/api/konto/anmelden', { email: MITGLIED.email, passwort: MITGLIED.passwort });
  await entdeckenGesehen();
  cookie = adminCookie;

  // Vertrag bekommt einen verantwortlichen Benutzer (#26)
  const vertrag = typ('Vertrag');
  // dazu eine formatierte Bemerkung (#53) und ein Protokollregister (#57)
  const felder = [
    ...vertrag.felder,
    {
      key: 'verantwortlich',
      label: 'Verantwortlich',
      typ: 'referenz',
      zielTyp: benutzerTyp.id,
      verweisart: 'bezug',
      hilfe: 'Wer die Fristen im Blick behält',
    },
    { key: 'bemerkung', label: 'Bemerkung', typ: 'formatiert' },
  ];
  const register = [
    ...vertrag.register.map((r) =>
      r.art === 'felder' && r.key === 'vertrag'
        ? { ...r, felder: [...(r.felder ?? vertrag.felder.map((f) => f.key)), 'verantwortlich', 'bemerkung'] }
        : r,
    ),
    { key: 'protokoll', name: 'Historie', art: 'protokoll' },
  ];
  await api('PUT', `/api/typen/${vertrag.id}`, { ...vertrag, felder, register });
  typen = await api('GET', '/api/typen');

  const alle = await api('GET', '/api/mappen');
  const mappe = (feld, wert) => alle.find((m) => m.werte[feld] === wert);
  const strom = mappe('bezeichnung', 'Stromvertrag Wohnung');
  await api('PUT', `/api/mappen/${strom.id}`, { werte: { ...strom.werte, verantwortlich: admin.id } });
  // Bemerkung mit Erwähnung (#56), Notizen (#55), eine Aufgabe (#54); dabei füllt sich das Protokoll (#57)
  const mitgliedId = einladung.benutzer.id;
  await api('PUT', `/api/mappen/${strom.id}`, {
    werte: {
      ...strom.werte,
      verantwortlich: admin.id,
      bemerkung: `**Preisanpassung zum 1. April.** Bitte bis Ende März prüfen:\n\n- neuer Arbeitspreis\n- Grundgebühr\n\n@[${MITGLIED.name}](benutzer:${mitgliedId}), magst du die Angebote vergleichen?`,
    },
  });
  // Erwähnung einer Mappe (#889): der Vertragspartner – dort steht dann „Erwähnt in einer Notiz bei Stromvertrag Wohnung“.
  const stadtwerkeErw = mappe('name', 'Stadtwerke Musterstadt');
  await api('POST', `/api/mappen/${strom.id}/notizen`, {
    text: `Kundenservice von @[Stadtwerke Musterstadt](mappe:${stadtwerkeErw.id}) angerufen: Sonderkündigung wegen Preisanpassung ist **bis 31. März** möglich.`,
  });
  await api('POST', `/api/mappen/${strom.id}/notizen`, { text: 'Zählerstand am 01.03.: 48 211 kWh' });
  await api('POST', `/api/mappen/${strom.id}/aufgaben`, { empfaengerId: mitgliedId, text: 'Zählerstand an die Stadtwerke melden' });
  // E-Mail-Versand eingerichtet (ohne zu senden), damit die Maske zum Versenden erscheint (#58)
  await api('PUT', '/api/werkbank/betrieb/mail', {
    aktiv: true,
    host: 'smtp.example.org',
    port: 587,
    verbindung: 'starttls',
    benutzer: 'dms@example.org',
    passwort: 'nur-fuer-bilder',
    absender: 'DMS <dms@example.org>',
  });
  await api(
    'POST',
    `/api/mappen/${strom.id}/dokumente?register=dokumente&name=${encodeURIComponent('Stromvertrag 2022.pdf')}&typ=application/pdf`,
    beispielPdf('Stromvertrag Wohnung - Vertragsunterlagen'),
    true,
  );
  await api(
    'POST',
    `/api/mappen/${strom.id}/dokumente?register=dokumente&name=${encodeURIComponent('Preisanpassung 2026.pdf')}&typ=application/pdf`,
    beispielPdf('Preisanpassung 2026 - neue Arbeitspreise ab April'),
    true,
  );

  // Passwortfeld (#46) beim Vertragspartner, gesetzt bei den Stadtwerken
  const partnerTyp = typ('Vertragspartner');
  const partnerReg = partnerTyp.register.find((r) => r.art === 'felder');
  await api('PUT', `/api/typen/${partnerTyp.id}`, {
    ...partnerTyp,
    felder: [
      ...partnerTyp.felder,
      { key: 'portal_kennwort', label: 'Kennwort Kundenportal', typ: 'passwort', hilfe: 'Wird verschlüsselt gespeichert' },
    ],
    register: partnerTyp.register.map((r) => (r === partnerReg ? { ...r, felder: [...(r.felder ?? []), 'portal_kennwort'] } : r)),
  });
  typen = await api('GET', '/api/typen');
  const stadtwerkeVorher = mappe('name', 'Stadtwerke Musterstadt');
  await api('PUT', `/api/mappen/${stadtwerkeVorher.id}`, {
    werte: { ...stadtwerkeVorher.werte, portal_kennwort: { neu: 'Sommer-2026!' } },
  });

  // Papierkorb (#43): eine Zahlung aus den Demo-Daten löschen
  const zahlung = alle.find((m) => m.typId === typ('Zahlung').id && m.demo) ?? alle.find((m) => m.typId === typ('Zahlung').id);
  await api('DELETE', `/api/mappen/${zahlung.id}`);

  // Texterkennung (#45): warten, bis die Beispieldokumente ihren Volltext haben
  for (let i = 0; i < 120; i++) {
    const z = (await api('GET', '/api/werkbank/texterkennung')).zaehler;
    if (!z.wartet && !z.laeuft) break;
    await new Promise((r) => setTimeout(r, 500));
  }

  // Sichten (#38, #40): eine Gruppe „Finanzen“ mit Untersichten und eine mit Bedingungen
  const rechnungTyp = typ('Rechnung');
  const zahlungTyp = typ('Zahlung');
  const vertragTyp = typ('Vertrag');
  const finanzen = await api('POST', '/api/sichten/definitionen', {
    name: 'Finanzen',
    beschreibung: 'Offene Rechnungen und Zahlungen',
    typen: [],
  });
  await api('POST', '/api/sichten/definitionen', {
    name: 'Offene Rechnungen',
    elternId: finanzen.id,
    typen: [rechnungTyp.id],
    bedingungen: [{ art: 'feld', feld: 'bezahlt', op: 'nein' }],
  });
  await api('POST', '/api/sichten/definitionen', {
    name: 'Zahlungen dieses Jahr',
    elternId: finanzen.id,
    typen: [zahlungTyp.id],
    bedingungen: [{ art: 'feld', feld: 'zahlungsdatum', op: 'imZeitraum', wert: { art: 'jahr', versatz: 0 } }],
  });
  const fristen = await api('POST', '/api/sichten/definitionen', {
    name: 'Kündigung in den nächsten 12 Monaten',
    beschreibung: 'Verträge, deren Kündigungsfrist bald endet',
    typen: [vertragTyp.id],
    bedingungen: [
      {
        art: 'feld',
        feld: 'kuendigung_bis',
        op: 'zwischen',
        wert: { art: 'heute' },
        bis: { art: 'heute', versatz: 12, einheit: 'monate' },
      },
    ],
  });
  await api('POST', '/api/sichten/definitionen', {
    name: 'Rechnungen ohne Beleg',
    typen: [rechnungTyp.id],
    bedingungen: [{ art: 'dokumente', register: 'dokumente', vergleich: 'gleich', anzahl: 0 }],
  });

  return {
    finanzen,
    fristen,
    admin,
    adminCookie,
    typ: (name) => typen.find((t) => t.name === name),
    benutzerTyp,
    rolleTyp,
    garten,
    steuern,
    mitglied: (await api('GET', '/api/benutzer')).find((b) => b.email === MITGLIED.email),
    strom,
    stadtwerke: mappe('name', 'Stadtwerke Musterstadt'),
    rechnung: mappe('rechnungsnummer', 'R-2026-117'),
  };
}

/**
 * Aufgabe für eine Rolle (#2244): „Übernehmen“, „Erledigt“ und „Weitergeben“ an der Mappe. Der Administrator hat die Rolle
 * nur für dieses Bild, danach ist die Aufgabe erledigt – die übrigen Bilder zeigen denselben Stand wie ohne.
 */
async function rollenaufgabeAufnehmen(s, d, { geheZu, bild }) {
  const vorher = (await api('GET', '/api/benutzer')).find((b) => b.id === d.admin.id);
  await api('PUT', `/api/benutzer/${d.admin.id}`, { rollen: [...(vorher.rollen ?? []), d.steuern.id] });
  const { id } = await api('POST', `/api/mappen/${d.stadtwerke.id}/aufgaben`, { rolle: d.steuern.id, text: 'Neue Abschläge eintragen' });
  await geheZu(s, `/ablage/${d.typ('Vertragspartner').id}/${d.stadtwerke.id}`);
  await s
    .getByRole('button', { name: w('Übernehmen'), exact: true })
    .first()
    .waitFor();
  await bild(s, 'aufgabe-rolle');
  await api('POST', `/api/aufgaben/${id}/erledigt`);
  await api('PUT', `/api/benutzer/${d.admin.id}`, { rollen: vorher.rollen ?? [] });
}

/**
 * Kalender in „Zu erledigen“ (#528, #725): Erinnerungen in den nächsten Wochen und eine überfällige von vor 12 Tagen
 * (steht schon unter „Zu erledigen“); die Kündigungsfristen der Verträge wiederholen sich jährlich.
 */
async function erinnerungenAnlegen(d) {
  const vertrag = d.typ('Vertrag');
  const tagIn = (n) => new Date(Date.now() + n * 86_400_000).toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
  const vertraege = (await api('GET', '/api/mappen')).filter((m) => m.typId === vertrag.id);
  const wartung = vertraege.find((m) => m.werte.bezeichnung === 'Wartungsvertrag Heizung') ?? d.strom;
  for (const [n, text, m] of [
    [-12, 'Zählerstand ablesen und melden', d.strom],
    [3, 'Termin für die Wartung vereinbaren', wartung],
    [3, 'Rechnung der Wartung prüfen', wartung],
    [10, 'Abschlag anpassen lassen', d.strom],
    [17, 'Unterlagen für die Steuererklärung zusammenstellen', vertraege[2] ?? d.strom],
    [24, 'Neue Tarife vergleichen', vertraege[3] ?? d.strom],
  ]) {
    await api('POST', `/api/mappen/${m.id}/erinnerungen`, { datum: tagIn(n), text });
  }
}

/**
 * Ein Brief als PDF (#1916): eine A4-Seite mit Text wie auf echtem Papier – Absenderzeile, Anschrift, Kopf rechts,
 * Betreff fett, Text. Je Zeile `[text, x, y, { gr, fett }]` in Punkten von links unten. Schrift Helvetica mit
 * WinAnsiEncoding, damit Umlaute im Text (und in der Texterkennung des PDFs) stimmen.
 */
function briefPdf(zeilen) {
  // WinAnsi: € und – liegen anders als in Latin-1.
  const pdfText = (s) =>
    s
      .replace(/[\\()]/g, (z) => `\\${z}`)
      .replace(/€/g, '\x80')
      .replace(/–/g, '\x96');
  const inhalt = zeilen
    .map(([text, x, y, o = {}]) => `BT /${o.fett ? 'F2' : 'F1'} ${o.gr ?? 11} Tf ${x} ${y} Td (${pdfText(text)}) Tj ET`)
    .join('\n');
  const objekte = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [5 0 R] /Count 1 >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents 6 0 R >>',
    `<< /Length ${Buffer.byteLength(inhalt, 'latin1')} >>\nstream\n${inhalt}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const pos = [];
  objekte.forEach((o, i) => {
    pos.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objekte.length + 1}\n0000000000 65535 f \n${pos.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}`;
  pdf += `trailer\n<< /Size ${objekte.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}

/**
 * Der Beispielbrief für „Neue Post“ (#1916): Preisanpassung der Stadtwerke Musterstadt zum Stromvertrag Wohnung – mit
 * Absender, Kundennummer 100234 und Vertragsnummer SV-4711 aus den Beispieldaten, Datum und neuem Abschlag. Daran
 * erkennt Ablago den Brief und schlägt die passende Mappe vor. Adressen nur unter example.org. Auf Englisch steht
 * derselbe Brief in englischen Worten (Absender und Nummern bleiben die der Beispieldaten).
 */
const BRIEF = {
  de: {
    betreff: 'Preisanpassung Strom 2027',
    datei: 'Preisanpassung 2027.pdf',
    absenderzeile: 'Stadtwerke Musterstadt · Am Werk 1 · 12345 Musterstadt',
    an: ['Familie Becker', 'Musterweg 5', '12345 Musterstadt'],
    kopf: [
      'Stadtwerke Musterstadt',
      'Am Werk 1, 12345 Musterstadt',
      'service@stadtwerke.example.org',
      'www.stadtwerke.example.org',
      '',
      'Kundennummer: 100234',
      'Vertragsnummer: SV-4711',
      'Datum: 01.12.2026',
    ],
    titel: 'Preisanpassung zum 1. Januar 2027',
    text: [
      'Sehr geehrte Damen und Herren,',
      '',
      'zum 1. Januar 2027 passen wir die Preise für Ihren Stromvertrag an.',
      'Ihr neuer monatlicher Abschlag ab Januar 2027:',
      '',
      ['Neuer Abschlag: 104,00 €', { fett: true }],
      '',
      'Sie müssen nichts tun – der Abschlag wird wie gewohnt abgebucht.',
      'Ein Sonderkündigungsrecht haben Sie bis zum 31.12.2026.',
      '',
      'Mit freundlichen Grüßen',
      'Ihre Stadtwerke Musterstadt',
    ],
  },
  en: {
    betreff: 'Electricity price change 2027',
    datei: 'Price change 2027.pdf',
    absenderzeile: 'Stadtwerke Musterstadt · Am Werk 1 · 12345 Musterstadt',
    an: ['The Example family', 'Musterweg 5', '12345 Musterstadt'],
    kopf: [
      'Stadtwerke Musterstadt',
      'Am Werk 1, 12345 Musterstadt',
      'service@stadtwerke.example.org',
      'www.stadtwerke.example.org',
      '',
      'Customer number: 100234',
      'Contract number: SV-4711',
      'Date: 01/12/2026',
    ],
    titel: 'Price change from 1 January 2027',
    text: [
      'Dear customer,',
      '',
      'from 1 January 2027 we are changing the prices of your electricity contract.',
      'Your new monthly instalment from January 2027:',
      '',
      ['New instalment: €104.00', { fett: true }],
      '',
      'You do not need to do anything – we will collect it as usual.',
      'You may cancel the contract until 31/12/2026.',
      '',
      'Kind regards',
      'Stadtwerke Musterstadt',
    ],
  },
};

function beispielbrief() {
  const b = BRIEF[SPRACHE] ?? BRIEF.de;
  const zeilen = [
    ['Stadtwerke Musterstadt', 60, 780, { gr: 20, fett: true }],
    [b.absenderzeile, 60, 700, { gr: 7 }],
    ...b.an.map((z, i) => [z, 60, 684 - i * 14]),
    ...b.kopf.map((z, i) => [z, 370, 700 - i * 13, { gr: 9 }]),
    [b.titel, 60, 560, { gr: 13, fett: true }],
    ...b.text.map((z, i) => {
      const [text, o] = Array.isArray(z) ? z : [z, {}];
      return [text, 60, 530 - i * 16, o];
    }),
  ].filter(([text]) => text);
  return briefPdf(zeilen);
}

/** Post (#192): ein neuer Brief mit Dokument in „Neue Post“ – der Beispielbrief (#1916). */
async function briefAnlegen() {
  const b = BRIEF[SPRACHE] ?? BRIEF.de;
  const brief = await api('POST', '/api/post', { betreff: b.betreff });
  await api(
    'POST',
    `/api/mappen/${brief.id}/dokumente?register=dokumente&name=${encodeURIComponent(b.datei)}&typ=application/pdf`,
    beispielbrief(),
    true,
  );
  return brief;
}

/* ---------- Seiten aufnehmen ---------- */

/** Einrichtungscode (#119): aus ABLAGO_EINRICHTUNGSCODE oder der Datei unter ABLAGO_DATENWURZEL/geheim. */
async function einrichtungscode() {
  if (process.env.ABLAGO_EINRICHTUNGSCODE) return process.env.ABLAGO_EINRICHTUNGSCODE;
  const datei = join(process.env.ABLAGO_DATENWURZEL ?? join(import.meta.dirname, '../../../data'), 'geheim', 'EINRICHTUNGSCODE');
  for (let i = 0; i < 60; i++) {
    try {
      return (await readFile(datei, 'utf8')).trim();
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw new Error(`Einrichtungscode nicht gefunden (${datei}).`);
}

/** Einrichtungsassistent (#119) im Browser durchgehen – mit Bildern jedes Schritts. */
async function einrichtenImBrowser(browser, bild) {
  const k = await browser.newContext({
    viewport: { width: 1100, height: 900 },
    colorScheme: 'light',
    locale: GEBIET,
    timezoneId: 'Europe/Berlin',
    deviceScaleFactor: SCHAERFE,
  });
  const s = await k.newPage();
  await s.goto(BASIS + '/');
  // Erster Schritt (#729): Sprache – vorgeschlagen ist die des Browsers, also nur weiter.
  await s.getByRole('heading', { name: w('Sprache') }).waitFor();
  await bild(s, 'einrichtung-sprache');
  await s.getByRole('button', { name: w('Weiter') }).click();
  await s.getByRole('heading', { name: w('Einrichtungscode') }).waitFor();
  await bild(s, 'einrichtung-code');
  await s.getByLabel(w('Einrichtungscode')).fill(await einrichtungscode());
  await s.getByRole('button', { name: w('Weiter') }).click();
  const ohneDb = await s
    .getByRole('heading', { name: w('Datenbank'), exact: true })
    .waitFor({ timeout: 5000 })
    .then(
      () => true,
      () => false,
    );
  if (ohneDb) {
    await s.getByRole('textbox', { name: w(/^Server/) }).fill(process.env.DB_HOST ?? 'db');
    await s.getByLabel(w(/^Passwort/)).fill(process.env.DB_PASSWORT ?? 'dms');
    // Eigene Datenbank je Sprache (#730), damit jede Aufnahme mit einem leeren Ablago beginnt.
    if (process.env.DB_NAME) await s.getByRole('textbox', { name: w(/^Datenbank/) }).fill(process.env.DB_NAME);
    await s.getByRole('button', { name: w('Verbindung prüfen') }).click();
    await s.getByRole('button', { name: w('Übernehmen und weiter') }).waitFor();
    await bild(s, 'einrichtung-datenbank');
    await s.getByRole('button', { name: w('Übernehmen und weiter') }).click();
  }
  await s.getByRole('heading', { name: w('Neu einrichten oder wiederherstellen?') }).waitFor({ timeout: 90_000 });
  await bild(s, 'einrichtung-wahl');
  await s.getByRole('button', { name: w(/^Neu einrichten/) }).click();
  // Erst sammeln, dann Zusammenfassung, dann einrichten (#804): bis „Jetzt einrichten“ legt Ablago nichts an.
  await s.getByLabel(w(/Name deiner Ablage/)).fill('Familie Becker');
  await bild(s, 'einrichtung-mandant');
  await s.getByRole('button', { name: w('Weiter') }).click();
  // „Dein Konto“ (#821): nur das eigene Konto – Mitglieder legt das Skript danach an (vorbereiten).
  await s.getByRole('heading', { name: w('Dein Konto') }).waitFor();
  await s.getByLabel(w('Name'), { exact: true }).fill(ADMIN.name);
  // „Wie meldest du dich an?“ (#1963): ein Radio heißt auch „… E-Mail-Adresse …“, darum das Feld über seine Rolle.
  await s.getByRole('textbox', { name: w(/E-Mail-Adresse/) }).fill(ADMIN.email);
  // Seit #1215 steht „mindestens … Zeichen“ als Hinweis unter dem Feld; das Feld heißt nur „Passwort“.
  await s.getByLabel(w('Passwort'), { exact: true }).fill(ADMIN.passwort);
  await s.getByLabel(w('Passwort wiederholen')).fill(ADMIN.passwort);
  await bild(s, 'einrichtung-konto');
  // Das Bild zeigt die Vorwahl „Mit E-Mail-Adresse und Passwort“ (#2253); dabei bleibt es für die übrigen Bilder
  // (Anmeldeseite, Verwaltungsmodus).
  await s.getByRole('button', { name: w('Weiter') }).click();
  // Wofür nutzt du Ablago? (#1045): fürs Bild „Beides“ mit Katrins Organisation; weiter geht es mit „Für zu Hause“,
  // damit die übrigen Bilder zur privaten Nutzung passen (ohne Paket Basis ginge die Organisation nicht).
  await s.getByRole('heading', { name: w('Wofür nutzt du Ablago?') }).waitFor();
  await s.getByRole('radio', { name: w(/^Beides/) }).check();
  await s.getByLabel(w('Name'), { exact: true }).fill('Katrin Beispiel Grafikdesign');
  await bild(s, 'einrichtung-nutzung', { fullPage: true });
  await s.getByLabel(w('Name'), { exact: true }).fill('');
  await s.getByRole('radio', { name: w(/^Für zu Hause/) }).check();
  // Ohne Demo-Daten (#1918): Die Bilder legen ihre Daten danach selbst an (Beispiele, Lasttest-Mappen).
  await s.getByRole('radio', { name: w(/^Nein, gleich leer/) }).check();
  await s.getByRole('button', { name: w('Weiter') }).click();
  // Was darf Ablago? (#1566, #1997): beide Fragen, die empfohlenen Antworten gewählt (#2385).
  await s.getByRole('heading', { name: w('Was darf Ablago?') }).waitFor();
  await bild(s, 'einrichtung-darf', { fullPage: true });
  await s.getByRole('button', { name: w('Weiter') }).click();
  // Pakete (#460, #1566): Ablago wählt aus dem Katalog (ohne Internet: Hinweis), dann überspringen. Mit Internet lädt
  // die Einordnung die Archive der Pakete mit Code (über 100 MB) – bei langsamem Netz länger als 30 s.
  await s.getByRole('heading', { name: w('Diese Pakete richtet Ablago für euch ein') }).waitFor();
  await s.getByRole('button', { name: w('Überspringen') }).waitFor({ timeout: 120_000 });
  await bild(s, 'einrichtung-pakete', { fullPage: true });
  await s.getByRole('button', { name: w('Überspringen') }).click();
  await s.getByRole('heading', { name: w('Optionales') }).waitFor();
  // Notfallkontakte (#812): Markus als Vertrauensperson – angelegt mit „Jetzt einrichten“, auf dem Notfallblatt unter
  // „Wen fragen?“ und unter Werkbank → Verschlüsselung (ohne E-Mail-Versand: „wird verschickt, sobald …“).
  const nk = s.locator('#notfallkontakte');
  await nk.getByRole('button', { name: w('+ Notfallkontakt') }).click();
  await nk.getByLabel(w('Name'), { exact: true }).fill('Markus Winkler');
  await nk.getByLabel(w('E-Mail'), { exact: true }).fill('markus@example.org');
  await nk.getByLabel(w('Telefon')).fill('0151 0000000');
  await nk.getByLabel(w('Notiz')).fill('mein Bruder, hat beim Einrichten geholfen');
  await nk.getByRole('button', { name: w('Übernehmen') }).click();
  await nk.getByText('markus@example.org').waitFor();
  await bild(s, 'einrichtung-optional', { fullPage: true });
  // E-Mail-Versand im Assistenten (#813, #804): Häkchen setzen, Adresse ist die des Administrators. Ihre Domain steht
  // nicht in der eingebauten Liste, also fragt Ablago, ob es nachsehen darf (#2500). Fürs Bild bleibt es dabei, danach
  // wieder abgewählt – gesucht und gespeichert wird nichts.
  await s.getByLabel(w('E-Mail-Versand jetzt einrichten')).check();
  await s.locator('#mail .mail-vorschlag').waitFor({ timeout: 20_000 });
  await s.locator('#mail').evaluate((e) => e.scrollIntoView({ block: 'start' }));
  await bild(s, 'einrichtung-mail');
  await s.getByLabel(w('E-Mail-Versand jetzt einrichten')).uncheck();
  await s.getByRole('button', { name: w('Weiter') }).click();
  await s.getByRole('heading', { name: w('Zusammenfassung') }).waitFor();
  await bild(s, 'einrichtung-zusammenfassung', { fullPage: true });
  await s.getByRole('button', { name: w('Jetzt einrichten') }).click();
  await s.getByRole('heading', { name: w(/ist eingerichtet/) }).waitFor({ timeout: 60_000 });
  await bild(s, 'einrichtung-fertig', { fullPage: true });
  // Das Notfallblatt muss heruntergeladen sein, bevor „Einrichtung abschließen“ geht (#804). Seit #821 ein Knopf: Die
  // Oberfläche lädt es selbst (mit Dialog, falls eine frische Anmeldung nötig ist). Zwei-Faktor bleibt hier „Später“.
  const download = s.waitForEvent('download');
  await s.getByRole('button', { name: w('Notfallblatt herunterladen') }).click();
  await (await download).cancel().catch(() => {});
  await s.getByText(w(/Notfallblatt heruntergeladen/)).waitFor({ timeout: 15_000 });
  // Auf localhost bietet der Assistent danach auch einen Passkey an (#811), ebenfalls mit „Später“: der erste ist die Zwei-Faktor-Anmeldung.
  await s
    .getByRole('button', { name: w('Später') })
    .first()
    .click();
  await s.getByRole('button', { name: w('Einrichtung abschließen') }).click();
  // Zu Hause als Einsteiger (#1999): Ablago beendet die Verwaltung und öffnet die Startseite der Ablage.
  await s.waitForURL(/\/ablage\/start/);
  const sitzung = (await k.cookies()).find((c) => c.name === 'dms_sitzung');
  if (!sitzung) throw new Error('Nach der Einrichtung keine Sitzung im Browser.');
  cookie = `${sitzung.name}=${sitzung.value}`;
  await k.close();
  // Die Bilder richten danach über die Schnittstelle ein: dafür wieder in den Verwaltungsmodus – so kurz nach der
  // Anmeldung ohne erneute Abfrage.
  await api('POST', '/api/konto/verwaltung', {});
}

/** Stand der Lasttest-Seite (#612) wie von GET /api/lasttest – erfundene, typische Werte für ein NAS. */
function lasttestStand(fertig) {
  const jetzt = Date.now();
  const vorlage = [
    '```text',
    'Messergebnis Lasttest (#563)',
    'Ablago-Version: 0.244.0 · Image: dms-komplett · Datenbank: im Container',
    'Gerät/Modell: {{geraet}}',
    'CPU: Intel(R) N100 · 4 Kerne für Ablago, Rechner 4 · x64',
    'RAM: 15,5 GB · Speicher: {{speicher}}',
    'Bestand: 5013 Mappen, 110 Dokumente (PDF)',
    'Einstellungen: ABLAGO_ARBEITER=2, ABLAGO_DB_VERBINDUNGEN=10, ABLAGO_MAX_ANFRAGEN=250',
    'klein    25 gleichzeitig: p50 48 ms, p95 131 ms, p99 212 ms, Fehler 0,00 % – Ziel eingehalten (Ziel < 300 ms, CI-Grenze 300 ms)',
    'Arbeitsspeicher Ablago höchstens: 342 MB · Ereignisschleife p99 höchstens: 21 ms',
    'Gemessen: 2026-11-02',
    '```',
  ].join('\n');
  // #1117: Auslastung schon beim Anlegen der Demo-Mappen – ohne Durchgang und p95.
  const verlauf = Array.from({ length: 30 }, (_, i) => ({
    zeit: new Date(jetzt - (30 - i) * 2000).toISOString(),
    cpu: 30 + Math.round(25 * Math.abs(Math.sin(i / 4))),
    speicher: 18 + Math.round(i / 3),
    // #1452: belegte Datenbank-Verbindungen in % der erlaubten (dritte Kurve).
    db: 20 + 10 * (i % 4),
  }));
  const live = {
    jetzt: {
      ...verlauf.at(-1),
      name: null,
      n: null,
      p95: null,
      anfragen: 0,
      speicherMb: 2900,
      grenzeMb: 15_872,
      ohneGrenze: false,
      kerne: 4,
      kerneBegrenzt: false,
      warteschlange: 0,
      belegt: 3,
      verbindungen: 10,
      gruppen: [
        { art: 'ablago', nr: 0, rolle: 'haupt', anzahl: 1, cpu: 2, mb: 120 },
        { art: 'ablago', nr: 1, rolle: 'leiter', anzahl: 1, cpu: 38, mb: 310 },
        { art: 'ablago', nr: 2, rolle: 'anfragen', anzahl: 1, cpu: 9, mb: 260 },
        { art: 'lastgenerator', anzahl: 1, cpu: 3, mb: 90 },
        { art: 'postgres', anzahl: 9, cpu: 71, mb: 410 },
        { art: 'texterkennung', anzahl: 2, cpu: 64, mb: 180 },
        { art: 'rest', anzahl: 3, cpu: 1, mb: 20 },
      ],
      postgresExtern: false,
      meldungen: [],
    },
    verlauf,
  };
  return {
    version: '0.244.0',
    live: fertig ? null : live,
    wahl: 'klein',
    zustand: fertig ? 'fertig' : 'laeuft',
    stufe: 'klein',
    nr: 1,
    von: 1,
    schritt: fertig ? 'auswerten' : 'demo',
    demo: fertig ? null : { fertig: 3150, gesamt: 5000 },
    durchgang: null,
    durchgaenge: fertig ? [{ name: 'klein', n: 25, p95: 131, fehlerquote: 0 }] : [],
    begonnen: jetzt - 90_000,
    stufeBegonnen: jetzt - 90_000,
    jetzt,
    fertigeStufen: fertig ? ['klein'] : [],
    ergebnis: fertig
      ? { bericht: '## Lasttest (2026-11-02 10:15 UTC)\n\nBestand: 5013 Mappen (5000 Demo-Mappen) …', vorlage, verfehlt: false }
      : null,
    meldung: null,
    angaben: { geraet: '', speicher: 'SSD' },
    speicherErkannt: 'SSD',
    datei: fertig ? '/data/ergebnis/lasttest-klein.md' : null,
    ablauf: lasttestAblauf(fertig, jetzt),
  };
}

/** Ablauf als Tabelle (#1251) für die Bilder: klein, beim Anlegen der Lasttest-Mappen bzw. fertig. */
function lasttestAblauf(fertig, jetzt) {
  const vor = (min) => jetzt - min * 60_000;
  const z = (x, zustand, von = null, bis = null, mehr = {}) => ({
    ...x,
    zustand,
    beginn: von === null ? null : vor(von),
    ende: bis === null ? null : vor(bis),
    ...mehr,
  });
  const s = (schritt, optional) => ({ art: 'schritt', schritt, ...(optional ? { optional: true } : {}) });
  const d = (name, modus, o = {}) => ({ art: 'durchgang', name, n: 25, modus, ziel: false, dauerS: 120, ...o });
  const werte = (p50, p95, jeSekunde) => ({ werte: { p50, p95, jeSekunde, fehlerquote: 0 } });
  const zeilen = fertig
    ? [
        z(s('pruefen'), 'erledigt', 15, 14.9),
        z(s('einrichten', true), 'erledigt', 14.9, 14),
        z(s('demo', true), 'erledigt', 14, 10),
        z(s('hintergrund', true), 'erledigt', 10, 9),
        z(s('vorbereiten'), 'erledigt', 9, 8.5),
        z(d('klein', 'lesen', { ziel: true }), 'erledigt', 8.5, 6.5, { ...werte(48, 131, 210), erreicht: true }),
        z(d('klein + Speichern', 'speichern'), 'erledigt', 6.4, 4.4, werte(70, 240, 150)),
        z(s('aufraeumen'), 'erledigt', 4.4, 4.2),
        z(s('vorbereiten'), 'erledigt', 4.2, 4),
        z(d('klein + Pakete und Tabellen', 'pakete'), 'erledigt', 4, 2, werte(62, 190, 180)),
        z(s('aufraeumen'), 'erledigt', 2, 1.9),
        z(s('vorbereiten', true), 'erledigt', 1.9, 1.1),
        z(d('klein + Anmeldeschutz', 'anmeldeschutz', { dauerS: 60 }), 'erledigt', 1.1, 0.1, werte(55, 160, 190)),
        z(s('auswerten'), 'erledigt', 0.1, 0),
      ]
    : [
        z(s('pruefen'), 'erledigt', 1.5, 1.4),
        z(s('einrichten', true), 'erledigt', 1.4, 0.6),
        z(s('demo', true), 'laeuft', 0.6),
        ...[
          s('hintergrund', true),
          s('vorbereiten'),
          d('klein', 'lesen', { ziel: true }),
          d('klein + Speichern', 'speichern'),
          s('aufraeumen'),
        ].map((x) => z(x, 'offen')),
      ];
  return { stufen: [{ stufe: 'klein', zeilen }], aktuell: 0 };
}

/** Lasttest-Seite (#612) mit nachgestellten Antworten des Lasttest-Modus fotografieren. */
async function lasttestSeite(browser, bild) {
  const aufnahmen = [
    ['lasttest-seite', false, 'light', { width: 1100, height: 900 }],
    ['lasttest-ergebnis', true, 'light', { width: 1100, height: 900 }],
    ['lasttest-seite-dunkel', true, 'dark', { width: 1100, height: 900 }],
    ['lasttest-handy', false, 'light', { width: 393, height: 852 }],
  ];
  for (const [name, fertig, schema, viewport] of aufnahmen) {
    const handy = viewport.width < 500;
    const k = await browser.newContext({
      viewport,
      colorScheme: schema,
      locale: GEBIET,
      timezoneId: 'Europe/Berlin',
      deviceScaleFactor: SCHAERFE,
      ...(handy ? { isMobile: true, hasTouch: true } : {}),
    });
    const stand = lasttestStand(fertig);
    await k.route('**/api/konto/status', (r) =>
      r.fulfill({ json: { einrichtungNoetig: false, mail: false, benutzer: null, marke: null, wartung: null, lasttest: true } }),
    );
    await k.route('**/api/lasttest', (r) => r.fulfill({ json: { ...stand, jetzt: Date.now() } }));
    await k.route('**/api/lasttest/angaben', (r) => r.fulfill({ json: stand }));
    const s = await k.newPage();
    await s.goto(BASIS + '/');
    await s.getByRole('heading', { name: w(/^Lasttest/), level: 1 }).waitFor();
    await s.getByLabel(w('Beschreibe dein Gerät')).fill('Beispiel-NAS mit Intel N100, 16 GB RAM');
    await bild(s, name, { fullPage: fertig || handy });
    await k.close();
  }
}

async function main() {
  await mkdir(ZIEL, { recursive: true });
  // Oberfläche in der Sprache der Aufnahme, auch für Datumsfelder (Chromium richtet sich dafür nach --lang).
  const browser = await chromium.launch({
    channel: 'chromium',
    args: [`--lang=${GEBIET}`],
    env: { ...process.env, LANG: `${GEBIET.replace('-', '_')}.UTF-8`, LANGUAGE: SPRACHE },
  });
  const erstellt = [];
  const bild = async (seite, name, optionen = {}) => {
    await seite.waitForLoadState('networkidle');
    await seite.waitForTimeout(300);
    await seite.screenshot({ path: join(ZIEL, `${name}.png`), ...optionen });
    erstellt.push(name);
    console.log(`  ${name}.png`);
  };
  await warteAufServer();
  if (!(await spricht(browser))) {
    // Noch keine Oberfläche in dieser Sprache (#729): keine Bilder, kein Fehler – die Handbücher zeigen die deutschen.
    console.log(`::notice title=Bildschirmfotos ${SPRACHE}::Die Oberfläche zeigt noch kein ${SPRACHE} – keine Bilder aufgenommen.`);
    await browser.close();
    await rm(ZIEL, { recursive: true, force: true });
    return;
  }
  await einrichtenImBrowser(browser, bild);
  const d = await vorbereiten();
  if (NUR_DATEN) {
    // Nur Daten (#905): dieselben Daten wie für die Bilder, dazu Erinnerungen und eine Post – ohne Seiten aufzunehmen.
    await erinnerungenAnlegen(d);
    await briefAnlegen();
    await browser.close();
    console.log('Ablago eingerichtet, Daten angelegt – ohne Bildschirmfotos (ABLAGO_NUR_DATEN).');
    return;
  }
  const kontext = async (mitCookie = true, breite = BREITE, hoehe = HOEHE, adminHinweis = false) => {
    const k = await browser.newContext({
      viewport: { width: breite, height: hoehe },
      colorScheme: 'light',
      locale: GEBIET,
      timezoneId: 'Europe/Berlin',
      deviceScaleFactor: SCHAERFE,
    });
    if (mitCookie) {
      const [name, wert] = d.adminCookie.split('=');
      await k.addCookies([{ name, value: wert, url: BASIS }]);
    }
    // Die Bilder der Ablage zeigen, was ein normaler Benutzer sieht: ohne den roten Admin-Hinweis (#128).
    if (!adminHinweis)
      await k.addInitScript(() =>
        addEventListener('DOMContentLoaded', () => {
          const st = document.createElement('style');
          st.textContent = '.verwaltungsbalken{display:none!important}';
          document.head.appendChild(st);
        }),
      );
    return k;
  };
  const geheZu = async (seite, pfad) => {
    await seite.goto(BASIS + pfad);
    await seite.waitForLoadState('networkidle');
  };

  // Anmeldung (ohne Sitzung)
  {
    const k = await kontext(false, 1100, 700);
    const s = await k.newPage();
    await geheZu(s, '/');
    await s.getByRole('button', { name: w('Anmelden'), exact: true }).waitFor();
    await bild(s, 'anmelden');
    await k.close();
  }

  // Roter Balken im Verwaltungsmodus, auch in der Ablage (#128, #819)
  {
    const k = await kontext(true, BREITE, 420, true);
    const s = await k.newPage();
    await geheZu(s, '/ablage/eingang');
    await s.locator('.verwaltungsbalken').waitFor();
    await bild(s, 'admin-hinweis');
    await k.close();
  }

  // Ablago entdecken (#831, #832, #2405): das Fenster und der erste Schritt des Rundgangs (gestartet von dort).
  {
    const k = await kontext(true, BREITE, HOEHE);
    const s = await k.newPage();
    await geheZu(s, '/entdecken');
    const kasten = s.getByRole('dialog', { name: w('Ablago entdecken') });
    await kasten.getByRole('button', { name: w('Verstanden') }).waitFor();
    await bild(s, 'entdecken');
    await geheZu(s, '/entdecken/rundgaenge');
    await s
      .getByRole('button', { name: w('Rundgang starten') })
      .first()
      .click();
    await s.locator('dialog.rundgang').waitFor();
    await bild(s, 'rundgang');
    await k.close();
  }

  const k = await kontext();
  const s = await k.newPage();
  const vertrag = d.typ('Vertrag');
  const partner = d.typ('Vertragspartner');
  const rechnung = d.typ('Rechnung');

  // Ablage: drei Spalten mit geöffneter Mappe
  await geheZu(s, `/ablage/${vertrag.id}/${d.strom.id}`);
  await s.getByRole('heading', { name: 'Stromvertrag Wohnung' }).waitFor();
  await bild(s, 'ablage');
  // README (#290): hell und dunkel – feste Namen, die README holt sie vom Handbuch.
  for (const [schema, name] of [
    ['light', 'readme'],
    ['dark', 'readme-dunkel'],
  ]) {
    const kr = await browser.newContext({
      viewport: { width: BREITE, height: HOEHE },
      colorScheme: schema,
      locale: GEBIET,
      timezoneId: 'Europe/Berlin',
      deviceScaleFactor: SCHAERFE,
    });
    const [cn, cw] = d.adminCookie.split('=');
    await kr.addCookies([{ name: cn, value: cw, url: BASIS }]);
    await kr.addInitScript(() =>
      addEventListener('DOMContentLoaded', () => {
        const st = document.createElement('style');
        st.textContent = '.verwaltungsbalken{display:none!important}';
        document.head.appendChild(st);
      }),
    );
    const sr = await kr.newPage();
    await geheZu(sr, `/ablage/${vertrag.id}/${d.strom.id}`);
    await sr.getByRole('heading', { name: 'Stromvertrag Wohnung' }).waitFor();
    await bild(sr, name);
    // Lage der drei Spalten im Bild (dms-website #19): „Ein Blick hinein“ auf ablago.app legt beim Antippen von
    // „links“, „Mitte“ oder „rechts“ einen Rahmen um den passenden Teil. Die Lage entsteht mit dem Bild, damit der
    // Rahmen nicht danebenliegt, wenn sich die Oberfläche ändert. Anteile von Breite und Höhe (0…1), auf das Bild
    // beschnitten; hell und dunkel haben dieselbe Lage, deshalb nur einmal.
    if (schema === 'light') {
      const bereiche = {};
      for (const [teil, anker] of [
        ['links', 'navigation.ansichten'],
        ['mitte', 'liste'],
        ['rechts', 'mappe'],
      ]) {
        const b = await sr.locator(`[data-anker="${anker}"]`).first().boundingBox();
        if (!b) throw new Error(`README-Bild: Spalte „${anker}“ nicht sichtbar`);
        const x0 = Math.max(0, b.x);
        const y0 = Math.max(0, b.y);
        const x1 = Math.min(BREITE, b.x + b.width);
        const y1 = Math.min(HOEHE, b.y + b.height);
        const anteil = (v, g) => Math.round((v / g) * 10000) / 10000;
        bereiche[teil] = { x: anteil(x0, BREITE), y: anteil(y0, HOEHE), b: anteil(x1 - x0, BREITE), h: anteil(y1 - y0, HOEHE) };
      }
      await writeFile(join(ZIEL, 'readme-bereiche.json'), `${JSON.stringify({ bild: 'readme.png', bereiche }, null, 2)}\n`);
      console.log('  readme-bereiche.json');
    }
    await kr.close();
  }

  // Register mit Dokumenten. Namen von Registern, Feldern und Mappen sind Daten der Beispiele – die bleiben deutsch, ohne w (#730).
  await s.getByRole('tab', { name: 'Vertragsunterlagen' }).click();
  // Vorschaubilder der ersten Seite (#332) entstehen im Hintergrund – kurz warten, bis sie geladen sind.
  await s
    .waitForFunction(() => [...document.querySelectorAll('img.vorschaubild')].every((i) => i.complete && i.naturalWidth > 0), null, {
      timeout: 15_000,
    })
    .catch(() => {});
  // Erstes anzeigbares Dokument öffnen: die Anzeige steht direkt unter seiner Zeile (#85).
  const anzeigbar = s.locator('.dokumentliste li.klickbar').first();
  if (await anzeigbar.count()) {
    await anzeigbar.locator('.dokname > button').first().click();
    await s.waitForTimeout(800);
  }
  await bild(s, 'dokumente');

  // PDF bearbeiten (#335): Seitenansicht eines mehrseitigen Scans, eine Seite gedreht, Teilen ab Seite 3.
  await api(
    'POST',
    `/api/mappen/${d.strom.id}/dokumente?register=dokumente&name=${encodeURIComponent('Scan Vertragsunterlagen.pdf')}&typ=application/pdf`,
    beispielPdf(['Vertrag Seite 1', 'Vertrag Seite 2', 'Preisblatt', 'Widerrufsbelehrung']),
    true,
  );
  await geheZu(s, `/ablage/${vertrag.id}/${d.strom.id}`);
  await s.getByRole('tab', { name: 'Vertragsunterlagen' }).click();
  const scan = s.locator('.dokumentliste li', { hasText: 'Scan Vertragsunterlagen.pdf' });
  await dokMenue(scan, 'Seiten …');
  await s
    .waitForFunction(
      () =>
        [...document.querySelectorAll('.seitenbild img')].length > 0 &&
        [...document.querySelectorAll('.seitenbild img')].every((i) => i.complete && i.naturalWidth > 0),
      null,
      { timeout: 20_000 },
    )
    .catch(() => {});
  await s.getByRole('button', { name: w('Seite 2 nach rechts drehen') }).click();
  await s
    .locator('.seitenraster .seite')
    .nth(2)
    .getByRole('button', { name: w('Teilen ab hier') })
    .click();
  await s.locator('.pdfseiten').scrollIntoViewIfNeeded();
  await bild(s, 'pdf-bearbeiten');

  // Herunterladen mit Stempel (#394): Dialog am Scan, Vorlage „Kopie für …“ mit Empfänger.
  await s
    .locator('.pdfseiten')
    .getByRole('button', { name: w('Abbrechen') })
    .click()
    .catch(() => {});
  await dokMenue(scan, 'Mit Stempel …');
  const stempel = s.locator('.stempeldialog');
  await stempel.locator('input[id$="-empfaenger"]').fill('Hausverwaltung Müller');
  await s.addStyleTag({ content: '.speicherleiste { position: static !important; }' });
  await stempel.scrollIntoViewIfNeeded();
  await stempel.screenshot({ path: join(ZIEL, 'stempel-herunterladen.png') });
  erstellt.push('stempel-herunterladen');
  await stempel.getByRole('button', { name: w('Schließen') }).click();

  // PDF verkleinern (#393): ein Foto-Scan mit 600 dpi, Dialog mit den drei Stufen.
  await api(
    'POST',
    `/api/mappen/${d.strom.id}/dokumente?register=dokumente&name=${encodeURIComponent('Foto Zählerstand.pdf')}&typ=application/pdf`,
    fotoPdf(['Zählerstand 12.345 kWh', 'Ablesekarte Rückseite']),
    true,
  );
  await geheZu(s, `/ablage/${vertrag.id}/${d.strom.id}`);
  await s.getByRole('tab', { name: 'Vertragsunterlagen' }).click();
  const foto = s.locator('.dokumentliste li', { hasText: 'Foto Zählerstand.pdf' });
  await dokMenue(foto, 'Verkleinern …');
  const klein = s.locator('.pdfseiten.verkleinern');
  await klein.locator('.stufenwahl').waitFor({ timeout: 30_000 });
  await klein.scrollIntoViewIfNeeded();
  await klein.screenshot({ path: join(ZIEL, 'pdf-verkleinern.png') });
  erstellt.push('pdf-verkleinern');
  await klein.getByRole('button', { name: w('Abbrechen') }).click();

  // Schwärzen (#392): Suchbegriff überall, IBAN als Vorschlag angehakt, Vorschau der schwarzen Bereiche.
  await api(
    'POST',
    `/api/mappen/${d.strom.id}/dokumente?register=dokumente&name=${encodeURIComponent('Kontoauszug.pdf')}&typ=application/pdf`,
    beispielPdf('Lena Becker - IBAN DE89 3704 0044 0532 0130 00 - Telefon 0351 1234567'),
    true,
  );
  await geheZu(s, `/ablage/${vertrag.id}/${d.strom.id}`);
  await s.getByRole('tab', { name: 'Vertragsunterlagen' }).click();
  const auszug = s.locator('.dokumentliste li', { hasText: /^Kontoauszug\.pdf/ }).first();
  await dokMenue(auszug, 'Schwärzen …');
  const schwarz = s.locator('.pdfseiten.schwaerzen');
  await schwarz.locator('.schwarz-seite img').first().waitFor({ timeout: 30_000 });
  await schwarz.getByLabel(w('Überall schwärzen')).fill('Beispiel');
  await schwarz.getByRole('button', { name: w('Hinzufügen') }).click();
  await schwarz
    .locator('.schwarz-art', { hasText: w('IBAN') })
    .locator('input[type="checkbox"]')
    .first()
    .check();
  await schwarz.getByRole('button', { name: w('Vorschau') }).click();
  await s.waitForTimeout(500);
  await schwarz.scrollIntoViewIfNeeded();
  // Die Speicherleiste der Mappe liegt unten über dem Dialog – für das Bild ausblenden.
  const ohneLeiste = await s.addStyleTag({ content: '.speicherleiste { visibility: hidden !important; }' });
  await schwarz.screenshot({ path: join(ZIEL, 'schwaerzen.png') });
  await ohneLeiste.evaluate((e) => e.remove());
  erstellt.push('schwaerzen');
  await schwarz.getByRole('button', { name: w('Abbrechen') }).click();

  // Verknüpfungsregister beim Vertragspartner
  await geheZu(s, `/ablage/${partner.id}/${d.stadtwerke.id}`);
  await s.getByRole('tab', { name: 'Verträge' }).click();
  await bild(s, 'verknuepfungen');

  // Neue Mappe
  await geheZu(s, `/ablage/${rechnung.id}/neu`);
  await bild(s, 'mappe-neu');

  // Suche in einer Liste (#1218): das Suchfeld oben mit dem Bereich als Chip „in: Vertrag“.
  await geheZu(s, `/ablage/${vertrag.id}`);
  await s.getByRole('banner').getByRole('searchbox').fill('Haus');
  await s.waitForTimeout(600);
  await bild(s, 'suche');

  // Volltextsuche (#45): Treffer im Text eines Dokuments
  await api('PUT', '/api/konto/einstellungen/suche_volltext', { wert: true });
  await geheZu(s, `/ablage/${vertrag.id}`);
  await s.getByRole('banner').getByRole('searchbox').fill('Preisanpassung');
  await s.locator('.fundstelle').first().waitFor();
  await bild(s, 'volltext-suche');
  await api('PUT', '/api/konto/einstellungen/suche_volltext', { wert: null });

  // Erweiterte Suche (#199, #426): Formular oben in der Mitte, Treffer darunter; zugeklappt die Zusammenfassung.
  await geheZu(s, '/ablage/suche?typ=Rechnung&rechnungsdatum.von=2026-01-01&rechnungsdatum.bis=2026-12-31&bezahlt=ja');
  await s.locator('.suchchip').first().waitFor();
  await s.waitForTimeout(600);
  await bild(s, 'erweiterte-suche-treffer');
  await s.getByRole('button', { name: w('Suche ändern') }).click();
  await s.getByRole('form', { name: w('Erweiterte Suche') }).waitFor();
  await s.waitForTimeout(300);
  await bild(s, 'erweiterte-suche');

  // Passwortfeld (#46)
  await geheZu(s, `/ablage/${partner.id}/${d.stadtwerke.id}`);
  await s.locator('.passwort').first().waitFor();
  await bild(s, 'passwortfeld');

  // Formatierter Text, Notizen, Aufgabe, Protokoll, Aktionen (#53–#58)
  await geheZu(s, `/ablage/${vertrag.id}/${d.strom.id}`);
  await s
    .locator('.formateingabe')
    .first()
    .evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await bild(s, 'formatiert');
  await geheZu(s, `/ablage/${vertrag.id}/${d.strom.id}`);
  // Notizen als Register vor der Historie, „Mappe ▾“ neben dem Stern (#427)
  await s.getByRole('tab', { name: /Notizen/ }).click();
  await s.locator('.notizliste li').first().waitFor();
  await bild(s, 'notizen');
  // Erwähnen mit @ (#889): „Erwähnen“ in der Leiste, Auswahl mit Mappentyp vor dem Titel.
  await s
    .getByRole('button', { name: w('Erwähnen') })
    .last()
    .click();
  await s.keyboard.type('Stadt');
  await s
    .getByRole('listbox', { name: w('Mappe oder Benutzer erwähnen') })
    .getByRole('option')
    .first()
    .waitFor();
  await bild(s, 'erwaehnen-auswahl');
  await s.keyboard.press('Escape');
  await s.locator('#neue-notiz').fill('');
  await s.getByRole('tab', { name: 'Vertrag', exact: true }).click();
  await s.getByRole('button', { name: w('Mappe'), exact: true }).click();
  await s.getByRole('menuitem', { name: w(/Aufgabe vergeben/) }).click();
  const neueAufgabe = s.getByRole('region', { name: w('Aufgabe vergeben') });
  await neueAufgabe.getByLabel(w('Für'), { exact: true }).selectOption({ label: MITGLIED.name });
  await neueAufgabe.getByPlaceholder(w('z. B. Bitte Rechnung prüfen und bezahlen')).fill('Sonderkündigung vorbereiten');
  await bild(s, 'aufgabe-vergeben');
  await neueAufgabe.getByRole('button', { name: w('Schließen') }).click();
  await rollenaufgabeAufnehmen(s, d, { geheZu, bild });
  await geheZu(s, `/ablage/${vertrag.id}/${d.strom.id}`);
  // Erinnern (#131) und Termine in „Zu erledigen“ (#528, #725)
  await s.getByRole('button', { name: w('Mappe'), exact: true }).click();
  await s.getByRole('menuitem', { name: w(/Erinnern/) }).click();
  const erinnern = s.getByRole('region', { name: w('Erinnern') });
  await erinnern.getByPlaceholder(w('z. B. Angebote vergleichen')).fill('Angebote der anderen Stromanbieter vergleichen');
  await erinnern.getByRole('button', { name: w('Erinnern') }).click();
  await s.locator('.erinnerungen').waitFor();
  await bild(s, 'erinnerung');
  await erinnerungenAnlegen(d);
  await geheZu(s, '/ablage/eingang');
  // Monat über Mitte und rechts, mit offener Mappe in der Mitte, Jahr.
  await s.getByRole('radio', { name: w('Monat') }).click();
  await s.locator('.ka-raster[aria-busy="false"] .ka-zeile').first().waitFor();
  await bild(s, 'anstehend-monat');
  await s.locator('.ka-raster .ka-zeile:not(.ka-ueber)').first().click();
  await s.locator('.spalte.mappe h1').first().waitFor();
  await s.locator('.ka-kompakt').waitFor();
  await bild(s, 'anstehend-monat-mappe');
  await geheZu(s, '/ablage/eingang');
  await s.getByRole('radio', { name: w('Jahr') }).click();
  // Ab Herbst zeigt das nächste Jahr mehr: dort stehen die Folgetermine der jährlichen Fristen.
  if (new Date().getMonth() >= 8) await s.getByRole('button', { name: w('Nächstes Jahr') }).click();
  await s.locator('.ka-jahr[aria-busy="false"] .ka-mt-knopf').first().waitFor();
  await bild(s, 'anstehend-jahr');
  await api('PUT', '/api/konto/einstellungen/erledigen_ansicht', { wert: null });
  // Am Handy: Monat kompakt mit Punkten, darunter die Einträge des gewählten Tags.
  {
    const kh = await browser.newContext({
      viewport: { width: 393, height: 852 },
      isMobile: true,
      hasTouch: true,
      colorScheme: 'light',
      locale: GEBIET,
      timezoneId: 'Europe/Berlin',
      deviceScaleFactor: SCHAERFE,
    });
    const [name, wert] = d.adminCookie.split('=');
    await kh.addCookies([{ name, value: wert, url: BASIS }]);
    await kh.addInitScript(() =>
      addEventListener('DOMContentLoaded', () => {
        const st = document.createElement('style');
        st.textContent = '.verwaltungsbalken{display:none!important}';
        document.head.append(st);
      }),
    );
    const sh = await kh.newPage();
    await geheZu(sh, '/ablage/eingang');
    await sh.getByRole('radio', { name: w('Monat') }).click();
    await sh.locator('.ka-kompakt .ka-raster[aria-busy="false"]').waitFor();
    const mitEintrag = sh.locator('td:not(.ka-fremd) > .ka-tagknopf:has(.ka-punkt)').first();
    if (await mitEintrag.count()) await mitEintrag.click();
    await bild(sh, 'anstehend-handy');
    await api('PUT', '/api/konto/einstellungen/erledigen_ansicht_handy', { wert: null });
    await kh.close();
  }
  await geheZu(s, `/ablage/${vertrag.id}/${d.strom.id}`);
  await s.getByRole('tab', { name: 'Historie' }).click();
  await s.locator('.historie details').first().click();
  await bild(s, 'protokoll');
  await s.getByRole('button', { name: w('Mappe'), exact: true }).click();
  await bild(s, 'aktionen');
  await s.getByRole('menuitem', { name: w(/E-Mail/) }).click();
  const email = s.getByRole('region', { name: w('Per E-Mail versenden') });
  await email.getByPlaceholder('name@example.org').fill('steuerberater@example.org');
  await email.getByLabel(w('Nachricht')).fill('Hallo Frau Berger,\n\nanbei der Stromvertrag und die Preisanpassung.\n\nViele Grüße');
  await bild(s, 'email');
  await email.getByRole('button', { name: w('Schließen') }).click();
  // Mit verknüpften Mappen löschen (#424): Vorschau als Baum beim Vertragspartner – nur ansehen, nicht löschen.
  await geheZu(s, `/ablage/${partner.id}/${d.stadtwerke.id}`);
  await s.getByRole('button', { name: w('Mappe'), exact: true }).click();
  await s.getByRole('menuitem', { name: w(/Mit verknüpften Mappen löschen/) }).click();
  // Gefahr im Menü (#1211): erst die Rückfrage, dann die Auswahl als Baum.
  await s
    .getByRole('alertdialog')
    .getByRole('button', { name: w('Weiter zur Auswahl') })
    .click();
  const loeschBaum = s.getByRole('region', { name: w('Mit verknüpften Mappen löschen') });
  await loeschBaum.locator('.lb-summe').waitFor();
  await loeschBaum.evaluate((e) => e.scrollIntoView({ block: 'start' }));
  await bild(s, 'mit-verknuepften-loeschen');
  await loeschBaum.getByRole('button', { name: w('Schließen') }).click();

  // Post (#192, #934, #1217): neuer Brief in „Neue Post“ öffnet die Seite „Dokument übernehmen“ – Dokument in der Mitte,
  // rechts „Wohin gehört das?“ mit „Neue Mappe“, dem Mappentyp Vertrag und der Mappe darunter.
  const brief = await briefAnlegen();
  const neuePost = (await api('GET', '/api/sichten')).neuePost ?? brief.typId;
  await geheZu(s, `/ablage/${neuePost}/${brief.id}`);
  await s.waitForURL(/\/uebernehmen$/);
  await s.locator('.ue-wohin').waitFor();
  await s.locator('.ue-dokument figure[data-seite] img').first().waitFor();
  // Vorschlag der Erkennung (#1916): Im Brief stehen Kundennummer und Vertragsnummer – unter „Vorhandene Mappe“ schlägt
  // Ablago den Stromvertrag Wohnung vor. Ein Klick auf den Vorschlag bestätigt ihn; unten steht „Zu „Stromvertrag Wohnung“ legen“.
  await s.getByRole('radio', { name: w('Vorhandene Mappe') }).click();
  const vorschlagChip = s.locator('.ue-chips').getByRole('button', { name: /^Stromvertrag Wohnung/ });
  await vorschlagChip.waitFor();
  await vorschlagChip.click();
  await s.locator('.ue-kurz').waitFor();
  await bild(s, 'post-vorschlag');
  // Für das nächste Bild wieder „Neue Mappe“, ohne gewählte Mappe.
  await vorschlagChip.click();
  await s.getByRole('radio', { name: w('Neue Mappe') }).click();
  // Den Mappentyp Vertrag aus den Vorschlägen wählen (Ablago wählt bei diesem Brief selbst Rechnung vor).
  await s
    .locator('.ue-chips')
    .getByRole('button', { name: vertrag.beschriftungen?.[SPRACHE]?.name ?? vertrag.name, exact: true })
    .click();
  await s.locator('.ue-rechts .mappenkopf h1').waitFor();
  await s.locator('.ue-dokument figure[data-seite] img').first().waitFor();
  await bild(s, 'post-zuordnen');

  // „Vorhandene Mappe“ (#1217): ein Abschlag zum Stromvertrag – Vorschlag aus dem Brief (wo die Erkennung ihn kennt),
  // sonst über die Suche; darunter die Kurzansicht. Danach erledigt, damit „Neue Post“ in den folgenden Bildern gleich bleibt.
  const abschlag = await api('POST', '/api/post', { betreff: 'Abschlag Strom 2027' });
  await api(
    'POST',
    `/api/mappen/${abschlag.id}/dokumente?register=dokumente&name=${encodeURIComponent('Abschlag 2027.pdf')}&typ=application/pdf`,
    beispielPdf('Abschlag Strom 2027 - Vertragsnummer SV-4711'),
    true,
  );
  await geheZu(s, `/ablage/${neuePost}/${abschlag.id}`);
  await s.waitForURL(/\/uebernehmen$/);
  await s.locator('.ue-dokument figure[data-seite] img').first().waitFor();
  await s.getByRole('radio', { name: w('Vorhandene Mappe') }).click();
  const stromChip = s.locator('.ue-chips').getByRole('button', { name: /^Stromvertrag Wohnung/ });
  await s.locator('.ue-chips, .ue-wahl > p.leise').first().waitFor();
  if (await stromChip.count()) await stromChip.click();
  else {
    await s.getByRole('combobox', { name: w('Mappe suchen …') }).fill('Stromvertrag');
    await s.getByRole('option', { name: 'Stromvertrag Wohnung' }).click();
  }
  await s.locator('.ue-kurz').waitFor();
  await bild(s, 'post-vorhanden');
  await api('PUT', `/api/mappen/${abschlag.id}`, { werte: { stand: 'Erledigt' } });

  // Leerseiten (#997): beidseitiger Scan mit leeren Rückseiten, Seitenleiste neben dem Dokument. Markiert wird hier wie
  // die Wahl einer Person („Auch weglassen“) – das Paket Leerseiten setzt dieselbe Markierung. Danach erledigt, damit
  // die Zahl bei „Neue Post“ in den folgenden Bildern gleich bleibt.
  const beidseitig = await api('POST', '/api/post', { betreff: 'Kontoauszug, beidseitig gescannt' });
  await api(
    'POST',
    `/api/mappen/${beidseitig.id}/dokumente?register=dokumente&name=${encodeURIComponent('Kontoauszug.pdf')}&typ=application/pdf`,
    beispielPdf(['Kontoauszug Seite 1', '', 'Kontoauszug Seite 2', '']),
    true,
  );
  const scanDok = (await api('GET', `/api/mappen/${beidseitig.id}`)).dokumente[0];
  for (const nr of [2, 4]) await api('PUT', `/api/dokumente/${scanDok.id}/leerseiten/${nr}`, { weglassen: true });
  await geheZu(s, `/ablage/${neuePost}/${beidseitig.id}`);
  await s.waitForURL(/\/uebernehmen$/);
  await s.locator('[data-anker="leerseiten.leiste"] li[data-leer] img').first().waitFor();
  await s.locator('.ue-dokument figure[data-seite] img').first().waitFor();
  await bild(s, 'post-leerseiten');
  await api('PUT', `/api/mappen/${beidseitig.id}`, { werte: { stand: 'Erledigt' } });

  // Anlagen (#998): Werkstattrechnung mit HU/AU-Protokoll, Arbeiten und Teilebestellung als Anlage 1–3, eingeklappt
  // unter dem Hauptdokument in der Post. Danach erledigt, damit „Neue Post“ in den folgenden Bildern gleich bleibt.
  const werkstatt = await api('POST', '/api/post', { betreff: 'Werkstatt Petra – Inspektion' });
  const lade = async (name, seiten) =>
    (
      await api(
        'POST',
        `/api/mappen/${werkstatt.id}/dokumente?register=dokumente&name=${encodeURIComponent(name)}&typ=application/pdf`,
        beispielPdf(seiten),
        true,
      )
    ).dokument;
  const haupt = await lade('Werkstattrechnung.pdf', ['Rechnung Nr. W-2026-0815']);
  for (const [name, seiten] of [
    ['HU-AU-Protokoll.pdf', ['HU/AU-Protokoll', 'Seite 2']],
    ['Arbeiten.pdf', ['Auflistung der Arbeiten']],
    ['Teilebestellung.pdf', ['Teilebestellung']],
  ]) {
    await api('POST', `/api/dokumente/${haupt.id}/anlagen`, { dokument: (await lade(name, seiten)).id });
  }
  await geheZu(s, `/ablage/${neuePost}/${werkstatt.id}?als=post`);
  await s.getByRole('tab', { name: w(/^Dokumente/) }).click();
  await s.locator('[data-anlage="3"]').waitFor();
  await s.locator('[data-anlage="3"]').scrollIntoViewIfNeeded();
  await bild(s, 'dokumente-anlagen');
  await api('PUT', `/api/mappen/${werkstatt.id}`, { werte: { stand: 'Erledigt' } });

  // „Anlage ab hier“ (#1162): eingescannte Werkstattrechnung mit HU-Protokoll in einem PDF – Seite 3 beginnt die Anlage.
  // Nur vorgemerkt (Abbrechen), danach erledigt, damit „Neue Post“ in den folgenden Bildern gleich bleibt.
  const hu = await api('POST', '/api/post', { betreff: 'Werkstatt Petra – HU' });
  await api(
    'POST',
    `/api/mappen/${hu.id}/dokumente?register=dokumente&name=${encodeURIComponent('Scan Werkstatt.pdf')}&typ=application/pdf`,
    beispielPdf(['Rechnung Nr. W-2026-0912', 'Rechnung Seite 2', 'HU-Protokoll', 'HU-Protokoll Seite 2', 'HU-Protokoll Seite 3']),
    true,
  );
  await geheZu(s, `/ablage/${neuePost}/${hu.id}?als=post`);
  await s.getByRole('tab', { name: w(/^Dokumente/) }).click();
  await dokMenue(s.locator('.dokumentliste li', { hasText: 'Scan Werkstatt.pdf' }), 'Seiten …');
  await s
    .waitForFunction(
      () =>
        [...document.querySelectorAll('.seitenbild img')].length > 0 &&
        [...document.querySelectorAll('.seitenbild img')].every((i) => i.complete && i.naturalWidth > 0),
      null,
      { timeout: 20_000 },
    )
    .catch(() => {});
  await s
    .locator('.seitenraster .seite')
    .nth(2)
    .getByRole('button', { name: w('Anlage ab hier') })
    .click();
  await s.locator('.pdfseiten').scrollIntoViewIfNeeded();
  await bild(s, 'post-anlage-ab-hier');
  await s
    .locator('.pdfseiten')
    .getByRole('button', { name: w('Abbrechen') })
    .click()
    .catch(() => {});
  await api('PUT', `/api/mappen/${hu.id}`, { werte: { stand: 'Erledigt' } });

  // E-Mail-Postfach (#999): eine abgeholte E-Mail mit drei Anhängen (und einem Logo in der Signatur) – drei Dokumente in
  // der Reihenfolge der E-Mail, ganz hinten die Original-E-Mail. Abgeholt über die IMAP-Attrappe; Postfach danach
  // gelöscht und Post erledigt, damit die Werkbank und „Neue Post“ in den folgenden Bildern gleich bleiben.
  {
    const b64 = (x) => Buffer.from(x).toString('base64').replace(/.{76}/g, '$&\r\n');
    const teil = (typ, name, inhalt, art = 'attachment', cid) =>
      `--aussen\r\nContent-Type: ${typ}; name="${name}"\r\nContent-Disposition: ${art}; filename="${name}"\r\n` +
      `Content-Transfer-Encoding: base64\r\n${cid ? `Content-ID: <${cid}>\r\n` : ''}\r\n${b64(inhalt)}\r\n`;
    const mail = Buffer.from(
      'From: Autohaus Beispiel <service@autohaus.example.org>\r\nTo: ablage@example.org\r\nSubject: Ihr Auftrag W-2026-0815: Unterlagen\r\n' +
        'Date: Tue, 10 Nov 2026 09:12:00 +0100\r\nMessage-ID: <auftrag-0815@autohaus.example.org>\r\nMIME-Version: 1.0\r\nContent-Type: multipart/mixed; boundary="aussen"\r\n\r\n' +
        '--aussen\r\nContent-Type: text/plain; charset=utf-8\r\n\r\nGuten Tag Herr Özdemir,\r\nanbei Rechnung, HU-Bericht und Garantiebedingungen zu Ihrem Auftrag.\r\n' +
        teil('image/png', 'logo.png', 'logo', 'inline', 'logo1') +
        teil('application/pdf', 'Rechnung W-2026-0815.pdf', beispielPdf('Rechnung W-2026-0815')) +
        teil('application/pdf', 'HU-Bericht.pdf', beispielPdf(['HU-Bericht', 'Seite 2'])) +
        teil('application/pdf', 'Garantiebedingungen.pdf', beispielPdf('Garantiebedingungen')) +
        '--aussen--\r\n',
      'utf8',
    );
    const attrappe = await imapAttrappe([mail]);
    try {
      const pf = (
        await api('POST', '/api/werkbank/postfaecher', {
          name: 'Autohaus',
          aktiv: false,
          server: '127.0.0.1',
          port: attrappe.port,
          verschluesselung: 'keine',
          unverschluesseltBestaetigt: true,
          benutzer: 'ablage@example.org',
          passwort: 'nur-fuer-bilder',
          nachher: 'verschieben',
        })
      ).at(-1);
      await api('POST', `/api/werkbank/postfaecher/${pf.id}/abrufen`, {});
      const emailPost = (await api('GET', '/api/werkbank/postfaecher')).find((x) => x.id === pf.id).stand.uebernommen[0].mappeId;
      await api('DELETE', `/api/werkbank/postfaecher/${pf.id}`);
      await geheZu(s, `/ablage/${neuePost}/${emailPost}?als=post`);
      await s.getByRole('tab', { name: w(/^Dokumente/) }).click();
      await s.locator('[data-anlage="1"]').waitFor();
      await s.locator('[data-anlage="1"]').scrollIntoViewIfNeeded();
      await bild(s, 'post-email-anhaenge');
      await api('PUT', `/api/mappen/${emailPost}`, { werte: { stand: 'Erledigt' } });
    } finally {
      await attrappe.schliessen();
    }
  }

  // Neue Post von überall (#193): zwei Dateien irgendwo ins Fenster ziehen → eine Post mit beiden.
  await geheZu(s, `/ablage/${vertrag.id}`);
  // Je Seite neu erzeugen: ein JSHandle gilt nur auf der Seite, auf der es entstand.
  const neueDateien = () =>
    s.evaluateHandle(() => {
      const dt = new DataTransfer();
      dt.items.add(new File(['Kündigung Fitnessstudio zum 31.12.'], 'Kündigung Fitnessstudio.txt', { type: 'text/plain' }));
      dt.items.add(new File(['Mitgliedsnummer 4711'], 'Notiz zur Kündigung.txt', { type: 'text/plain' }));
      return dt;
    });
  let dateien = await neueDateien();
  await s.dispatchEvent('body', 'dragenter', { dataTransfer: dateien });
  await s.locator('.ablageflaeche').waitFor();
  await bild(s, 'post-ablegen');
  await s.dispatchEvent('.ablageflaeche .ablageziel', 'drop', { dataTransfer: dateien });
  // Neue Post öffnet die Seite „Dokument übernehmen“ (#934).
  await s.waitForURL(/\/ablage\/[^/]+\/[0-9a-f-]{36}\/uebernehmen$/, { timeout: 20_000 });
  await s.locator('.ue-wohin').waitFor();
  const neu = await api('GET', `/api/mappen/${s.url().split('/').at(-2)}`);
  if (neu.dokumente.length !== 2) throw new Error(`Ablegen (#193): ${neu.dokumente.length} statt 2 Dokumente in der neuen Post`);
  // Auf einer Mappe mit Dokumentenregister: zwei Ziele.
  await geheZu(s, `/ablage/${vertrag.id}/${d.strom.id}`);
  await s.getByRole('tab', { name: 'Vertragsunterlagen' }).click();
  dateien = await neueDateien();
  await s.dispatchEvent('body', 'dragenter', { dataTransfer: dateien });
  await s.locator('.ablageflaeche.zwei').waitFor();
  await bild(s, 'post-ablegen-mappe');
  await s.keyboard.press('Escape');
  // „+ Neu“ in der Kopfzeile
  await s.getByRole('button', { name: w('+ Neu') }).click();
  await s.getByRole('menu').waitFor();
  await bild(s, 'neu-knopf');
  await s.keyboard.press('Escape');

  // Papierkorb in der Ablage (#43)
  await geheZu(s, '/ablage/papierkorb');
  await s.locator('.spalte.liste .eintrag, .spalte.liste tbody tr').first().click();
  await s.getByRole('button', { name: w('Wiederherstellen') }).waitFor();
  await bild(s, 'papierkorb');

  // Sprechender Link (#98): Trefferliste mit der ersten Mappe geöffnet, „Link kopieren“, Fehlermeldung
  await geheZu(s, '/ablage/link?typ=Rechnung&bezahlt=nein&sortierung=-rechnungsdatum');
  await s.locator('.spalte.mappe .mappenkopf h1').waitFor();
  await bild(s, 'direktlink');
  await geheZu(s, `/ablage/${vertrag.id}/${d.strom.id}`);
  await s.getByRole('button', { name: w('Mappe'), exact: true }).click();
  await s.getByRole('menuitem', { name: w(/Link kopieren/) }).click();
  await s.locator('.linkkopiert').waitFor();
  await bild(s, 'link-kopieren');
  await geheZu(s, '/ablage/link?typ=Rechnung&rechnungsnumer=R-2026-117');
  await s.locator('.spalte.liste [role="alert"]').waitFor();
  await bild(s, 'direktlink-fehler');

  // Breite Liste als Tabelle: Liste breit ziehen (gemerkt je Gerät), danach zurücksetzen
  const breitSchluessel = `ablago:columns:ablage:${d.admin.id}`;
  await s.evaluate(([key]) => localStorage.setItem(key, JSON.stringify({ left: 220, middle: 900, rightFolded: true })), [breitSchluessel]);
  await geheZu(s, `/ablage/${rechnung.id}`);
  await s.locator('.trefferliste table').waitFor();
  await bild(s, 'tabelle');
  // Eingeklappte Spalten (#536): links die Leiste „Ansichten“, rechts der Titel der geöffneten Mappe.
  await s.evaluate(
    ([key]) => localStorage.setItem(key, JSON.stringify({ left: 220, middle: 340, leftFolded: true, rightFolded: true })),
    [breitSchluessel],
  );
  await geheZu(s, `/ablage/${vertrag.id}/${d.strom.id}`);
  await s.locator('.ba-tab--right').getByText('Stromvertrag Wohnung').waitFor();
  await bild(s, 'spalten-eingeklappt');
  await s.evaluate(([key]) => localStorage.removeItem(key), [breitSchluessel]);

  // Favoriten (#62): zwei Mappen mit Stern, Sicht „Favoriten“ mit geöffneter Mappe
  await api('PUT', `/api/mappen/${d.strom.id}/favorit`);
  await api('PUT', `/api/mappen/${d.stadtwerke.id}/favorit`);
  await geheZu(s, `/ablage/favoriten/${d.strom.id}`);
  await s.getByRole('heading', { name: 'Stromvertrag Wohnung' }).waitFor();
  await bild(s, 'favoriten');
  // Favorit = Abo (#422): Jonas ändert einen Favoriten von Lena – Punkt in der Liste, „Geändert“ unter Zu erledigen.
  {
    const anm = await fetch(`${BASIS}/api/konto/anmelden`, {
      method: 'POST',
      headers: { 'x-dms': '1', 'content-type': 'application/json' },
      body: JSON.stringify({ email: MITGLIED.email, passwort: MITGLIED.passwort }),
    });
    const benCookie = (anm.headers.get('set-cookie') ?? '').split(';')[0];
    await fetch(`${BASIS}/api/mappen/${d.stadtwerke.id}/notizen`, {
      method: 'POST',
      headers: { 'x-dms': '1', cookie: benCookie, 'content-type': 'application/json' },
      body: JSON.stringify({ text: 'Neue Abschlagshöhe ab Januar notiert.' }),
    });
    await geheZu(s, '/ablage/favoriten');
    await s.locator('li.abo-geaendert').first().waitFor();
    await bild(s, 'favoriten-geaendert');
  }

  // Mehrere Trefferlisten (#75): „Kurz“ bei Rechnung, im Register des Vertragspartners als Tabelle
  const rechnungAktuell = (await api('GET', '/api/typen')).find((t) => t.id === rechnung.id);
  await api('PUT', `/api/typen/${rechnung.id}`, {
    ...rechnungAktuell,
    trefferliste: undefined,
    trefferlisten: [
      ...rechnungAktuell.trefferlisten,
      { key: 'kurz', name: 'Kurz', spalten: ['_titel', 'betrag', 'rechnungsdatum', 'bezahlt'] },
    ],
  });
  const partnerAktuell = (await api('GET', '/api/typen')).find((t) => t.id === partner.id);
  await api('PUT', `/api/typen/${partner.id}`, {
    ...partnerAktuell,
    register: partnerAktuell.register.map((r) =>
      r.key === 'rechnungen'
        ? { ...r, quellen: (r.quellen ?? []).map((q) => (q.typId === rechnung.id ? { ...q, trefferliste: 'kurz' } : q)) }
        : r,
    ),
  });
  await geheZu(s, `/werkbank/typen/${rechnung.id}#trefferlisten`);
  await s.locator('.trefferlistenblock').nth(1).scrollIntoViewIfNeeded();
  await bild(s, 'werkbank-trefferlisten');
  await geheZu(s, `/ablage/${partner.id}/${d.stadtwerke.id}`);
  await s.getByRole('tab', { name: /Rechnungen/ }).click();
  await s.locator('.verweistabelle table').waitFor();
  await bild(s, 'verknuepfungen-tabelle');
  // Feldart Tabelle (#1030): die Positionen einer Rechnung zwischen den Feldern, darunter „+ Position“.
  {
    const r = (await api('GET', '/api/typen')).find((t) => t.id === rechnung.id);
    const pos = await api('POST', '/api/typen', {
      name: 'Rechnungsposition',
      schluessel: 'rechnungsposition',
      titelVorlage: '{nr}. {beschreibung}',
      beschriftungen: { en: { name: 'Invoice item' } },
      trefferliste: ['nr', 'beschreibung', 'menge', 'einzelpreis'],
      felder: [
        {
          key: 'rechnung',
          label: 'Rechnung',
          typ: 'referenz',
          zielTypen: [rechnung.id],
          pflicht: true,
          verweisart: 'zugehoerigkeit',
          beschriftungen: { en: { label: 'Invoice' } },
        },
        { key: 'nr', label: 'Nr.', typ: 'zahl', beschriftungen: { en: { label: 'No.' } } },
        { key: 'beschreibung', label: 'Beschreibung', typ: 'text', pflicht: true, beschriftungen: { en: { label: 'Description' } } },
        { key: 'menge', label: 'Menge', typ: 'zahl', beschriftungen: { en: { label: 'Quantity' } } },
        { key: 'einzelpreis', label: 'Einzelpreis', typ: 'betrag', waehrung: 'EUR', beschriftungen: { en: { label: 'Unit price' } } },
      ],
    });
    const reg = r.register.find((x) => x.art === 'felder');
    await api('PUT', `/api/typen/${rechnung.id}`, {
      ...r,
      trefferliste: undefined,
      felder: [
        ...r.felder,
        {
          key: 'positionen',
          label: 'Positionen',
          typ: 'tabelle',
          quelle: { typId: pos.id, feldKey: 'rechnung', neu: '+ Position' },
          beschriftungen: { en: { label: 'Items', neu: '+ Item' } },
        },
      ],
      register: r.register.map((x) =>
        x === reg
          ? {
              ...x,
              felder: [...(x.felder ?? []), 'positionen'],
              abschnitte: [...(x.abschnitte ?? []), { vor: 'positionen', titel: 'Positionen', beschriftungen: { en: { titel: 'Items' } } }],
            }
          : x,
      ),
    });
    for (const [nr, beschreibung, menge, betrag] of [
      [1, 'Wartung Heizung', 1, 149],
      [2, 'Dichtungssatz', 2, 18.5],
      [3, 'Anfahrt', 1, 35],
    ]) {
      await api('POST', '/api/mappen', {
        typId: pos.id,
        werte: { rechnung: d.rechnung.id, nr, beschreibung, menge, einzelpreis: { betrag, waehrung: 'EUR' } },
      });
    }
    await geheZu(s, `/ablage/${rechnung.id}/${d.rechnung.id}`);
    const tabelle = s.locator('[data-anker="mappe.tabellenfeld:positionen"]');
    await tabelle.locator('table tbody tr').nth(2).waitFor();
    await tabelle.scrollIntoViewIfNeeded();
    await bild(s, 'mappe-tabelle');
  }
  // Mappe löschen (#423): Auf die Stadtwerke verweisen Verträge – gesperrt aus einem Grund (#1210): Klick auf den
  // gestrichelten Knopf öffnet die Erklärung am Knopf.
  await s.locator('button[aria-disabled="true"][aria-expanded]', { hasText: w('Mappe löschen') }).click({ force: true });
  await s.locator('.ba-lock__panel').waitFor();
  await bild(s, 'mappe-loeschen-warum');
  await s.keyboard.press('Escape');

  // Eingang: eine Pflichtfeld-Änderung macht Mappen unpassend
  // Ein neues Pflichtfeld trifft sicher alle Vertragspartner (Demo-Daten sind zufällig).
  const stammdaten = partner.register.find((r) => r.art === 'felder');
  const kundennr = {
    ...partner,
    felder: [...partner.felder, { key: 'steuernummer', label: 'Steuernummer', typ: 'text', pflicht: true }],
    register: partner.register.map((r) => (r === stammdaten ? { ...r, felder: [...(r.felder ?? []), 'steuernummer'] } : r)),
  };
  await api('PUT', `/api/typen/${partner.id}`, kundennr);
  await geheZu(s, '/ablage/eingang');
  await s.locator('.mappenliste .eintrag, .trefferliste tbody tr').first().click();
  await bild(s, 'eingang');
  // Startseite (#334): Kacheln, solange „Zu erledigen“ etwas enthält.
  await geheZu(s, '/ablage/start');
  await s.locator('[data-kachel]').first().waitFor();
  await bild(s, 'startseite');
  // Startseite über Mitte und rechts (#429); eine zuletzt geöffnete Mappe öffnet wieder die Dreiteilung.
  await s.locator('.zuletzt .eintrag').first().click();
  await s.locator('.spalte.mappe .mappenkopf h1').waitFor();
  await bild(s, 'startseite-mappe');
  // Startseite anpassen (#2142): Anpassen-Modus mit einer Ansicht als Liste und einer angehefteten Mappe, danach die
  // eigene Startseite. Am Ende zurück zur Vorgabe, damit spätere Bilder die Startseite ab Werk zeigen.
  await geheZu(s, '/ablage/start');
  await s.locator('[data-kachel]').first().waitFor();
  await s.locator('[data-anker="startseite.anpassen"]').click(); // Knopf „Anpassen“ oben rechts (#2206)
  const dazu = s.locator('[data-anker="startseite.hinzufuegen"]');
  // Ansicht wählen (#2206): erst „Als Liste“, dann im Auswahlfeld „Vertrag“ (sonst die erste wählbare) – der Klick legt sie an.
  await dazu.getByRole('radio', { name: w('Als Liste') }).click();
  const ansichten = dazu.getByRole('listbox', { name: w('Ansicht wählen') });
  const vertragSicht = ansichten.getByRole('option', { name: /^(Vertrag|Contract)$/ }).first();
  await ((await vertragSicht.count()) ? vertragSicht : ansichten.locator('[role="option"]:not([aria-disabled])').first()).click();
  await dazu.getByRole('searchbox').fill('Stromvertrag');
  await dazu.locator('.start-dazu-treffer button').first().click();
  await s.locator('[data-zelle^="mappe:"] .start-inhalt [data-kachel]').waitFor();
  await s
    .locator('[data-zelle="zuletzt"]')
    .getByRole('button', { name: w(/nach hinten$/) })
    .click();
  await s
    .locator('[data-zelle="zuletzt"]')
    .getByRole('button', { name: w(/nach hinten$/) })
    .click();
  await s
    .locator('[data-zelle="zuletzt"]')
    .getByRole('combobox')
    .selectOption({ label: SPRACHE === 'en' ? 'Medium' : 'Mittel' });
  await s.locator('[data-zelle^="sicht:"] .startliste .eintrag').first().waitFor();
  await bild(s, 'startseite-anpassen');
  await s.getByRole('button', { name: w('Fertig') }).click();
  await s.locator('[data-anker="startseite.anpassen"]').waitFor();
  await bild(s, 'startseite-eigene');
  await s.locator('[data-anker="startseite.anpassen"]').click(); // Knopf „Anpassen“ oben rechts (#2206)
  await s.getByRole('button', { name: w('Zurück zur Vorgabe') }).click();
  await s.getByRole('button', { name: w('Fertig') }).click();
  // Assistent unten rechts (#1219), Reiter „Tipps“. Ein Antwort-Paket gibt es bei den Aufnahmen nicht – die Seite bekommt
  // es nur gemeldet, damit „Fragen · Tipps · Handbuch“ zu sehen ist.
  await s.route('**/api/fragen', (r) => r.fulfill({ json: { verfuegbar: true, paket: 'KI-Assistent' } }));
  await geheZu(s, '/ablage/start');
  await s.locator('[data-anker="assistent"] button').first().click();
  const assistent = s.getByRole('dialog', { name: w('Assistent') });
  await assistent.getByRole('radio', { name: new RegExp(`^${w('Tipps')}`) }).click();
  await assistent
    .locator('[data-anker="startseite.tipp"]')
    .or(assistent.getByRole('link', { name: w('Alle Tipps ansehen ›') }))
    .first()
    .waitFor();
  await bild(s, 'assistent');
  await assistent.getByRole('button', { name: w('Assistent schließen') }).click();
  await s.unroute('**/api/fragen');
  await api('PUT', `/api/typen/${partner.id}`, partner);

  // Sichten als Baum in der Ablage und in der Werkbank (#38)
  await geheZu(s, `/ablage/${d.finanzen.id}`);
  await s.locator('.spalte.liste .eintrag, .spalte.liste tbody tr').first().waitFor();
  await bild(s, 'sichten-baum');
  await geheZu(s, `/werkbank/sichten/${d.fristen.id}#bedingungen`);
  await s.getByRole('heading', { name: w('Bedingungen') }).waitFor();
  await s.getByText(w(/^Diese Ansicht zeigt zurzeit/)).waitFor();
  await bild(s, 'werkbank-sichten');

  // Benutzer und Rollen in der Ablage
  await geheZu(s, `/ablage/${d.rolleTyp.id}`);
  await s.locator('.mappenliste .eintrag').filter({ hasText: 'Steuern und Finanzen' }).click();
  await s.getByRole('tab', { name: w('Benutzer') }).click();
  await bild(s, 'rolle');
  await geheZu(s, `/ablage/${d.benutzerTyp.id}/${d.mitglied.id}`);
  await bild(s, 'benutzer-mappe');

  // Berechtigungen (#123–#127, #142): Regeln am Mappentyp Vertrag, Prüfung, „Meine Berechtigungen“ eines Mitglieds
  await api('PUT', `/api/werkbank/berechtigungen/${vertrag.id}`, {
    bestaetigt: true,
    berechtigungen: {
      grund: { C: true, R: true, U: true, D: true, P: true },
      regeln: [
        {
          id: 'garten',
          name: 'Haus und Garten darf alles',
          wenn: [{ art: 'rolle', rollen: [d.garten.id] }],
          dann: { C: 'erteilen', R: 'erteilen', U: 'erteilen', D: 'erteilen', P: 'erteilen' },
          stopp: true,
        },
        {
          id: 'andere',
          name: 'Sonst bearbeitet nur, wer verantwortlich ist',
          wenn: [{ art: 'feld', nicht: true, bedingung: { art: 'feld', feld: 'verantwortlich', op: 'zeigtAuf', wert: { art: 'ich' } } }],
          dann: { U: 'entziehen', D: 'entziehen', P: 'entziehen' },
          stopp: false,
        },
      ],
    },
  });
  await geheZu(s, `/werkbank/typen/${vertrag.id}#berechtigungen`);
  await s.locator('#berechtigungen .regel').first().waitFor();
  await s.locator('#berechtigungen').evaluate((e) => e.scrollIntoView({ block: 'start' }));
  await bild(s, 'werkbank-berechtigungen');
  {
    await s
      .locator('[data-sprungleiste]')
      .getByRole('button', { name: w('Testlauf') })
      .click();
    await s.waitForFunction(() => document.activeElement?.id?.endsWith('-head'), null, { timeout: 2000 }).catch(() => {}); // Sprung setzt den Fokus auf den Kopf (#1000)
    const test = s.locator('#testlauf');
    // Benutzer und Testmappe wie im Verweisfeld (#371); das Ergebnis erscheint ohne „Prüfen“.
    await test.getByRole('combobox', { name: w('Benutzer'), exact: true }).fill(MITGLIED.name);
    await test.locator('.ba-picker [role="option"]:not([aria-disabled])').first().click();
    await test.getByRole('combobox', { name: w('Testmappe'), exact: true }).fill('Stromvertrag');
    await test.locator('.ba-picker [role="option"]:not([aria-disabled])').first().click();
    await s.locator('.testlauf table').waitFor();
    await test.evaluate((e) => e.scrollIntoView({ block: 'start' }));
    await bild(s, 'werkbank-berechtigungen-testlauf');
  }
  {
    const anm = await fetch(`${BASIS}/api/konto/anmelden`, {
      method: 'POST',
      headers: { 'x-dms': '1', 'content-type': 'application/json' },
      body: JSON.stringify({ email: MITGLIED.email, passwort: MITGLIED.passwort }),
    });
    const [name, wert] = (anm.headers.get('set-cookie') ?? '').split(';')[0].split('=');
    const km = await browser.newContext({
      viewport: { width: 1100, height: 900 },
      colorScheme: 'light',
      locale: GEBIET,
      timezoneId: 'Europe/Berlin',
    });
    await km.addCookies([{ name, value: wert, url: BASIS }]);
    const sm = await km.newPage();
    await geheZu(sm, '/profil/konto/rechte');
    const blatt = sm.locator('.blatt', { hasText: w(/^Meine Berechtigungen/) });
    await blatt.locator('table').waitFor();
    await blatt.scrollIntoViewIfNeeded();
    const box = await blatt.boundingBox();
    await bild(sm, 'meine-rechte', { clip: { x: box.x - 8, y: box.y - 8, width: box.width + 16, height: box.height + 16 } });
    // #419, #725: Zu erledigen → Mehrere Aufgaben weitergeben, alle ausgewählt.
    await geheZu(sm, '/ablage/eingang/weitergeben');
    const meine = sm.locator('#meine-aufgaben');
    await meine.waitFor();
    if (await meine.getByLabel(w('Alle angezeigten auswählen')).count()) {
      await meine.getByLabel(w('Alle angezeigten auswählen')).check();
      await meine.locator('.sammel-leiste').waitFor();
    }
    await meine.scrollIntoViewIfNeeded();
    const mb = await meine.boundingBox();
    const oben = await sm.evaluate(() => scrollY);
    await bild(sm, 'profil-abwesenheit-aufgaben', {
      clip: { x: mb.x - 8, y: mb.y + oben - 8, width: mb.width + 16, height: Math.min(mb.height + 16, 900) },
      fullPage: true,
    });
    await km.close();
  }

  // Benutzermenü
  await geheZu(s, '/ablage');
  await s.locator('.benutzermenue .wer').click();
  await s.locator('.benutzermenue .menue').waitFor();
  await bild(s, 'benutzermenue', { clip: { x: BREITE - 420, y: 0, width: 420, height: 400 } });
  // Über Ablago (#430): Version, Lizenz, Quellcode der laufenden Version.
  await s.getByRole('button', { name: w('Über Ablago') }).click();
  const ueber = s.locator('dialog.ueber-dms');
  await ueber.waitFor();
  {
    const box = await ueber.boundingBox();
    await bild(s, 'ueber-dms', { clip: { x: box.x - 8, y: box.y - 8, width: box.width + 16, height: box.height + 16 } });
  }
  await s.keyboard.press('Escape');
  await ueber.waitFor({ state: 'detached' });

  // Fehler nachstellen (#418): eigene Admin-Sitzung, als Jonas anmelden; zurück nur über den gelben Banner.
  {
    const anm = await fetch(`${BASIS}/api/konto/anmelden`, {
      method: 'POST',
      headers: { 'x-dms': '1', 'content-type': 'application/json' },
      body: JSON.stringify({ email: ADMIN.email, passwort: ADMIN.passwort }),
    });
    const adminCookie = (anm.headers.get('set-cookie') ?? '').split(';')[0];
    // Vertreten gehört zur Verwaltung (#819): erst den Modus beginnen – direkt nach der Anmeldung ohne erneute Abfrage.
    await fetch(`${BASIS}/api/konto/verwaltung`, {
      method: 'POST',
      headers: { 'x-dms': '1', 'content-type': 'application/json', cookie: adminCookie },
      body: '{}',
    });
    const jonas = (await api('GET', '/api/benutzer')).find((b) => b.email === MITGLIED.email);
    const v = await fetch(`${BASIS}/api/benutzer/${jonas.id}/vertreten`, {
      method: 'POST',
      headers: { 'x-dms': '1', cookie: adminCookie },
    });
    const vc = (v.headers.get('set-cookie') ?? adminCookie).split(';')[0];
    const [name, wert] = vc.split('=');
    const kv = await browser.newContext({
      viewport: { width: 1100, height: 520 },
      colorScheme: 'light',
      locale: GEBIET,
      timezoneId: 'Europe/Berlin',
    });
    await kv.addCookies([{ name, value: wert, url: BASIS }]);
    const sv = await kv.newPage();
    await geheZu(sv, '/ablage/eingang');
    await sv.locator('.vertretungsbanner').waitFor();
    await sv.locator('.benutzermenue .wer').click();
    const menue = sv.locator('.benutzermenue .menue');
    await menue.waitFor();
    if (await menue.getByText(w('Zurück zum eigenen Konto')).count())
      throw new Error('#418: „Zurück zum eigenen Konto“ steht wieder im Benutzermenü.');
    await bild(sv, 'vertretung', { clip: { x: 0, y: 0, width: 1100, height: 420 } });
    await sv.keyboard.press('Escape');
    await sv
      .locator('.vertretungsbanner')
      .getByRole('button', { name: w('Zurück zum eigenen Konto') })
      .click();
    await sv.locator('.vertretungsbanner').waitFor({ state: 'detached' });
    await kv.close();
  }

  // Profil (#69) und Melden (#70, #2494); seit #1826 dreigeteilt: links die Bereiche, Mitte die Punkte, rechts das Formular.
  await geheZu(s, '/profil/sicherheit/geraete');
  await s.getByRole('heading', { name: w('Wo du angemeldet bist') }).waitFor();
  await bild(s, 'profil', { fullPage: true });
  // #420, #725: Startseite und „Geänderte Mappen“ unter Darstellung, Benachrichtigungen nur noch Benachrichtigungen.
  await geheZu(s, '/profil/darstellung/hervorheben');
  await s.getByRole('heading', { name: w('Geänderte Mappen') }).waitFor();
  await bild(s, 'profil-darstellung', { fullPage: true });
  await geheZu(s, '/profil/benachrichtigungen/zusammenfassung');
  await s.getByRole('heading', { name: w(/Aufgaben/) }).waitFor();
  await bild(s, 'profil-benachrichtigungen', { fullPage: true });
  // Laufwerk (#720, #1332): erst die Erklärung mit der Wahl des Geräts, darunter die Schritte. Nur für das Bild eingeschaltet.
  await api('PUT', '/api/werkbank/webdav', { aktiv: true, stempel: null, nurLesend: false });
  await geheZu(s, '/profil/schnittstellen/laufwerk');
  await s.getByRole('radiogroup', { name: w('Dein Gerät') }).waitFor();
  await bild(s, 'laufwerk', { fullPage: true });
  await api('PUT', '/api/werkbank/webdav', { aktiv: false, stempel: null, nurLesend: false });
  await geheZu(s, '/profil/fehler-melden');
  await s
    .getByPlaceholder(w(/^z\. B\. Beim Speichern/))
    .fill('Beim Speichern einer Rechnung kam „Fehler 500“, nachdem ich ein Dokument hinzugefügt hatte.');
  await s.getByText(w('Technische Angaben ansehen')).click();
  await bild(s, 'fehler-melden');
  await s.getByRole('button', { name: w('Meldung senden') }).click();
  await s.getByText(w('Deine Meldung ist angekommen.')).waitFor();
  await geheZu(s, '/api-doku');
  await bild(s, 'api-doku');

  // Werkbank: Übersicht (#68) und Fehlermeldungen (#70)
  await geheZu(s, '/werkbank');
  await s.locator('.uebersicht .uebersicht-hinweise').waitFor();
  await bild(s, 'werkbank-uebersicht');
  // Werkbank anpassen (#281) mit der Stufe Einsteiger (#987), danach wieder alles.
  await api('PUT', '/api/werkbank/ansicht', { installation: { vorlage: 'einsteiger', ein: [], aus: [] } });
  await geheZu(s, '/werkbank/ansicht');
  await s.getByRole('heading', { name: w(/Werkbank anpassen/), level: 1 }).waitFor();
  await bild(s, 'werkbank-anpassen');
  await api('PUT', '/api/werkbank/ansicht', { installation: { vorlage: 'alles', ein: [], aus: [] } });
  await geheZu(s, '/werkbank/fehlermeldungen');
  await s.locator('.spalte.liste .eintrag').first().click();
  await s.getByRole('heading', { name: w('Technische Angaben') }).waitFor();
  await bild(s, 'werkbank-fehlermeldung');
  // Werkbank
  // Bestehende Typen starten eingeklappt (#144): Übersicht mit Kurzinfos, dann „Felder“ aufklappen.
  await s.evaluate(() => {
    try {
      localStorage.removeItem('dms.typeditor.offen');
    } catch {
      /* egal */
    }
  });
  await geheZu(s, `/werkbank/typen/${vertrag.id}`);
  await bild(s, 'werkbank-mappentyp');
  await s
    .locator('[data-sprungleiste]')
    .getByRole('button', { name: w('Felder') })
    .click();
  await s.waitForFunction(() => document.activeElement?.id?.endsWith('-head'), null, { timeout: 2000 }).catch(() => {}); // Sprung setzt den Fokus auf den Kopf (#1000)
  await s.locator('button.feldkopfknopf').filter({ hasText: 'Kündigung bis' }).click();
  await s.locator('.feldzeile.offen').scrollIntoViewIfNeeded();
  await bild(s, 'werkbank-feld');
  // Fristen (#129): Erinnerung am Datumsfeld
  await s.locator('.fristeditor').evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await bild(s, 'werkbank-frist');
  // In der allgemeinen Suche zeigen (#1220): eine reine Auswahlliste „Vertragsart“ mit abgewähltem Haken in den Grunddaten.
  {
    const art = await api('POST', '/api/typen', {
      name: SPRACHE === 'en' ? 'Contract type' : 'Vertragsart',
      titelVorlage: '{name}',
      inSuche: false,
      sichtAnlegen: false,
      felder: [{ key: 'name', label: 'Name', typ: 'text', pflicht: true }],
    });
    await geheZu(s, `/werkbank/typen/${art.id}`);
    await s
      .locator('[data-sprungleiste]')
      .getByRole('button', { name: w('Grunddaten') })
      .click();
    const haken = s.getByRole('checkbox', { name: w('In der allgemeinen Suche zeigen') });
    await haken.waitFor();
    await haken.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await bild(s, 'werkbank-mappentyp-in-suche');
    // Wieder weg, damit spätere Bilder (Listen der Mappentypen) unverändert bleiben.
    await api('DELETE', `/api/typen/${art.id}`);
  }
  // Suche über der Liste (#978): Treffer mit Fundstellen, darunter der Filter „Paket“.
  await geheZu(s, '/werkbank/typen');
  await s.getByRole('searchbox', { name: w('Mappentypen durchsuchen') }).fill(vertrag.name.slice(0, 6));
  await s.locator('.spalte.liste .eintrag').first().waitFor();
  await bild(s, 'werkbank-typen-suche');
  await geheZu(s, `/werkbank/typen/${d.benutzerTyp.id}`);
  await bild(s, 'werkbank-systemtyp');
  // Benutzer (#1000): Sprungleiste und Bereiche wie beim Mappentyp – bestehend zugeklappt mit Kurzinfos.
  await geheZu(s, `/werkbank/benutzer/${d.mitglied.id}`);
  await s.locator('[data-sprungleiste]').waitFor();
  await bild(s, 'werkbank-benutzer');
  await geheZu(s, '/werkbank/benutzer/neu');
  await bild(s, 'werkbank-benutzer-neu');
  // Archivnummern (#345): Aufkleber drucken beim Nummernkreis „Archivnummer“.
  // Seit #1000 ein Bereich: über die Sprungleiste öffnen (auf eindeutige Elemente warten, nicht auf Köpfe mit Hilfe).
  await geheZu(s, '/werkbank/nummernkreise/archivnummer');
  await s
    .locator('[data-sprungleiste]')
    .getByRole('button', { name: w('Aufkleber drucken'), exact: true })
    .click();
  await s.waitForFunction(() => document.activeElement?.id?.endsWith('-head'), null, { timeout: 2000 }).catch(() => {}); // Sprung setzt den Fokus auf den Kopf (#1000)
  await s.locator('#aufkleber-body form').waitFor();
  await s.locator('#aufkleber').evaluate((e) => e.scrollIntoView({ block: 'start' }));
  await bild(s, 'werkbank-aufkleber');
  // Stempel (#394): Vorlage „Kopie für …“ mit Vorschau – seit #990 aus der Liste in der Mitte geöffnet.
  await geheZu(s, '/werkbank/stempel');
  await s.locator('.spalte.liste a[href="/werkbank/stempel/kopie"]').click();
  await s.locator('.stempeleditor').waitFor();
  // Bereiche (#1000): alle aufklappen, damit Angaben und Vorschau zu sehen sind.
  await s
    .locator('[data-sprungleiste]')
    .getByRole('button', { name: w('Alle aufklappen') })
    .click();
  await s.locator('#stempel-name').waitFor();
  await bild(s, 'werkbank-stempel');
  // Automatisierungen (#675): Beispiel aus dem Handbuch – Vertrag „Kündigung bis“ in 30 Tagen → Aufgabe an Verantwortlich.
  // Ein Probelauf füllt den Verlauf. Bilder: Liste und Editor, aufgeklappte Dann-Karte, dunkel und am Handy.
  {
    const vt = d.typ('Vertrag');
    const auto = await api('POST', '/api/werkbank/automatisierungen', {
      name: 'Kündigung prüfen',
      aktiv: true,
      wenn: { art: 'datum', typ: vt.id, feld: 'kuendigung_bis', tage: 30, uhrzeit: '07:00' },
      und: { modus: 'alle', karten: [{ art: 'bedingung', bedingung: { art: 'feld', feld: 'verantwortlich', op: 'nichtLeer' } }] },
      dann: [
        {
          art: 'aufgabe',
          als: 'aufgabe',
          faellig: 7,
          empfaenger: [{ art: 'feld', feld: 'verantwortlich' }],
          text: 'Bitte {titel} prüfen – kündbar bis {kuendigung_bis}.',
        },
      ],
    });
    await api('POST', `/api/werkbank/automatisierungen/${auto.id}/wiedergeben`, { mappeId: d.strom.id, trocken: true });
    await geheZu(s, `/werkbank/automatisierungen/${auto.id}`);
    // Der Ablauf (#2310): Karten als Sätze, offen auf einer Seite; darunter die Bereiche zum Aufklappen.
    const dann = s.getByRole('group', { name: w('Dann'), exact: true });
    await dann.getByRole('button', { name: /^[„“]/ }).waitFor();
    await bild(s, 'werkbank-automatisierungen');
    // Text im Satz anklicken: Eingabe und Platzhalter direkt daran.
    await dann.getByRole('button', { name: /^[„“]/ }).click();
    await s.getByRole('textbox', { name: w('Text') }).waitFor();
    await dann.evaluate((e) => e.scrollIntoView({ block: 'start' }));
    await bild(s, 'werkbank-automatisierung-karte');
    await s.keyboard.press('Escape');
    // Katalog hinter „Karte hinzufügen“.
    await dann.getByRole('button', { name: w('Karte hinzufügen') }).click();
    await s
      .getByRole('dialog', { name: w('Was soll passieren?') })
      .getByRole('option')
      .first()
      .waitFor();
    await bild(s, 'werkbank-automatisierung-katalog');
    await s.keyboard.press('Escape');
    await s
      .locator('[data-sprungleiste]')
      .getByRole('button', { name: w('Alle aufklappen') })
      .click();
    await s.locator('#verlauf').evaluate((e) => e.scrollIntoView({ block: 'start' }));
    await s
      .locator('.automatisierung-schritte')
      .first()
      .waitFor({ state: 'attached' })
      .catch(() => null);
    // Verlauf wie die Historie (#707): den Probelauf aufklappen, damit Karte · Ergebnis · Einzelheiten zu sehen ist.
    await s
      .locator('#verlauf .historie summary')
      .first()
      .click()
      .catch(() => null);
    await bild(s, 'werkbank-automatisierung-verlauf');
    for (const [name, schema, viewport] of [
      ['werkbank-automatisierung-dunkel', 'dark', { width: BREITE, height: HOEHE }],
      ['werkbank-automatisierung-handy', 'light', { width: 393, height: 852 }],
    ]) {
      const handy = viewport.width < 500;
      const ka = await browser.newContext({
        viewport,
        colorScheme: schema,
        locale: GEBIET,
        timezoneId: 'Europe/Berlin',
        deviceScaleFactor: SCHAERFE,
        ...(handy ? { isMobile: true, hasTouch: true } : {}),
      });
      const [cn, cw] = d.adminCookie.split('=');
      await ka.addCookies([{ name: cn, value: cw, url: BASIS }]);
      const sa = await ka.newPage();
      await geheZu(sa, `/werkbank/automatisierungen/${auto.id}`);
      await sa.getByRole('group', { name: w('Dann'), exact: true }).waitFor();
      await bild(sa, name, handy ? { fullPage: true } : {});
      await ka.close();
    }
  }
  // Aufruf von außen (#679): Karte mit Parametern, Adresse angelegt (frische Anmeldung wie in der Oberfläche), Beispiel
  // mit curl aufgeklappt. Das Geheimnis steht nur einmal nach dem Anlegen da – auf dem Bild ist es nicht.
  {
    await api('POST', '/api/konto/verwaltung/bestaetigen', { passwort: ADMIN.passwort });
    const lena = (await api('GET', '/api/benutzer')).find((b) => b.email === ADMIN.email);
    const auf = await api('POST', '/api/werkbank/automatisierungen', {
      name: 'Wassermelder im Keller',
      aktiv: true,
      wenn: { art: 'aufruf', parameter: ['raum', 'stufe'] },
      dann: [
        {
          art: 'aufgabe',
          als: 'benachrichtigung',
          empfaenger: [{ art: 'person', id: lena.id }],
          text: 'Wassermelder im {raum} (Stufe {stufe}) um {zeitpunkt}',
        },
      ],
    });
    await api('POST', `/api/werkbank/automatisierungen/${auf.id}/aufruf`, { was: 'adresse' });
    await geheZu(s, `/werkbank/automatisierungen/${auf.id}`);
    const karte = s.getByRole('group', { name: w('Wenn'), exact: true });
    await s.locator('#aufruf-titel').waitFor();
    await karte.locator('details summary').click();
    // Nach dem Aufklappen springt der Fokus kurz – erst danach an die Stelle rollen.
    await s.waitForTimeout(30);
    // Mitte: Parameter oben (unter der Sprungleiste), darunter Adresse und Beispiel.
    await s.locator('#aufruf-titel').evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await bild(s, 'werkbank-automatisierung-aufruf');
  }
  // Nach außen (#671): Ziel freigegeben (frische Anmeldung), Karte „URL aufrufen“ aufgeklappt – Adresse unter dem Ziel,
  // Inhalt „Mit Kennungen“, ein Parameter; darunter das Geheimnis (angelegt, nicht sichtbar). Und die Seite der Ziele.
  {
    await api('POST', '/api/konto/verwaltung/bestaetigen', { passwort: ADMIN.passwort });
    await api('PUT', '/api/werkbank/automatisierungen/ziele', {
      ziele: [
        { adresse: 'https://hooks.example.org/ablago', heimnetz: false, notiz: 'Monitoring' },
        { adresse: 'http://homeassistant.local:8123/api/webhook', heimnetz: true },
      ],
    });
    const post = await api('POST', '/api/werkbank/automatisierungen', {
      name: 'Neue Post melden',
      aktiv: true,
      wenn: { art: 'post.angelegt', typ: null },
      dann: [
        {
          id: 'u1',
          art: 'url',
          adresse: 'http://homeassistant.local:8123/api/webhook/ablago-post',
          methode: 'POST',
          inhalt: 'kennungen',
          parameter: [{ name: 'quelle', wert: '{automatisierung}' }],
        },
      ],
    });
    await api('POST', `/api/werkbank/automatisierungen/${post.id}/geheimnis/u1`);
    await geheZu(s, `/werkbank/automatisierungen/${post.id}`);
    // Inhalt anklicken: was hinausgeht, direkt am Satz; darunter das Geheimnis.
    const dann = s.getByRole('group', { name: w('Dann'), exact: true });
    await dann.getByRole('button', { name: 'POST', exact: true }).waitFor();
    await dann.evaluate((e) => e.scrollIntoView({ block: 'start' }));
    await bild(s, 'werkbank-automatisierung-url');
    await geheZu(s, '/werkbank/automatisierungen/ziele');
    await s.getByRole('heading', { name: w('Ziele nach außen'), level: 1 }).waitFor();
    await bild(s, 'werkbank-automatisierung-ziele');
  }
  // Automatisierungsvorlagen (#1044): „Erinnern“ mit Wann, Fragen und Karte; darunter „Gerade benutzt bei“ mit den
  // Erinnerungen von oben.
  await geheZu(s, '/werkbank/ablaufvorlagen/erinnern');
  await s.getByRole('heading', { name: w('Gerade benutzt bei'), exact: true }).waitFor();
  await bild(s, 'werkbank-automatisierungsvorlagen');
  // Datum vorschlagen (#1180): eigene Vorlage „Erinnere mich in 14 Tagen“ – Wann „In 14 Tagen“, Haken „Datum“ frei wählbar.
  {
    const v = await api('POST', '/api/werkbank/ablaufvorlagen', {
      name: SPRACHE === 'en' ? 'Remind me in 14 days' : 'Erinnere mich in 14 Tagen',
      wann: { art: 'in', anzahl: 14, einheit: 'tage' },
      fragen: ['datum', 'text'],
      typen: [d.typ('Vertrag').id],
      karten: [{ art: 'aufgabe', als: 'aufgabe', empfaenger: [{ art: 'selbst' }], text: '{eingabe}' }],
    });
    await geheZu(s, `/werkbank/ablaufvorlagen/${encodeURIComponent(v.kennung)}`);
    // Die Fragen stehen im Satz der Wenn-Karte (#2310); ein Klick öffnet die Haken.
    await s
      .getByRole('group', { name: w('Wenn'), exact: true })
      .getByRole('button', { name: /^(Datum, Text|Date, Text)$/ })
      .click();
    await s.getByRole('group', { name: w('Fragt beim Anwenden') }).waitFor();
    await bild(s, 'werkbank-automatisierungsvorlage-vorschlag');
    await s.keyboard.press('Escape');
    // Ausprobieren (#1176): derselbe Dialog wie an der Mappe als Probe, danach die Vorschau so, wie die Empfänger es sähen.
    const bearbeitung = s.getByRole('region', { name: w('Bearbeitung') });
    await bearbeitung.getByRole('combobox', { name: w('Mappe'), exact: true }).fill('Stromvertrag');
    await s.getByRole('option', { name: /Stromvertrag Wohnung/ }).click();
    await bearbeitung.getByRole('button', { name: w('Ausprobieren'), exact: true }).click();
    const probe = bearbeitung.getByRole('region', { name: v.name });
    await probe.getByLabel(w('Text')).fill(SPRACHE === 'en' ? 'Compare new tariffs' : 'Neue Tarife vergleichen');
    await probe.getByRole('button', { name: v.name }).click();
    const vorschau = bearbeitung.locator('.probe-vorschau');
    await vorschau.waitFor();
    await vorschau.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await bild(s, 'werkbank-automatisierungsvorlage-probe');
    // Wieder weg, damit spätere Bilder (Menü „Mappe“) unverändert bleiben.
    await api('DELETE', `/api/werkbank/ablaufvorlagen/${encodeURIComponent(v.kennung)}`);
  }
  // Datenschutz gehört zur beruflichen Nutzung (#1170, #1184): für diese Bilder an, danach wieder privat wie vorher.
  await api('PUT', '/api/werkbank/merkmale', { beruflich: true });
  // Datenschutz (#396): Vertragspartner „betrifft eine Person“, Auskunft für die Stadtwerke gesammelt – Prüfliste.
  await api('PUT', '/api/werkbank/datenschutz', {
    verantwortlicher: 'Familie Becker\nMusterweg 1, 01234 Musterstadt',
    empfaenger: '',
    typen: { [d.typ('Vertragspartner').id]: { person: true, zweck: 'Verträge und Rechnungen des Haushalts' } },
  });
  await geheZu(s, `/werkbank/auskuenfte/neu?mappe=${d.stadtwerke.id}`);
  await s.getByRole('button', { name: w('Sammeln'), exact: true }).click();
  await s.getByRole('heading', { name: w('3. Prüfen') }).waitFor();
  await s.getByRole('heading', { name: w('3. Prüfen') }).evaluate((e) => e.scrollIntoView({ block: 'start' }));
  await bild(s, 'werkbank-datenschutz');
  // Auskunft zustellen (#455): Auskunft mit Passwort erzeugen, Abruf-Link erstellen (ohne Mail) – Link und Code.
  {
    const v = await api('POST', '/api/werkbank/auskunft/vorschau', { mappeId: d.stadtwerke.id, tiefe: 1, vorschlaege: false });
    const x = v.mappen[d.stadtwerke.id];
    await api('POST', '/api/werkbank/auskunft', {
      mappeId: d.stadtwerke.id,
      tiefe: 1,
      geprueft: true,
      passwort: 'Handbuch-Passwort-2026',
      auswahl: {
        mappen: [d.stadtwerke.id],
        dokumente: x.dokumente.map((y) => y.id),
        notizen: x.notizen.map((y) => y.id),
        historie: [d.stadtwerke.id],
        ohneNotizen: [],
      },
    });
    await warteAufAuftrag();
    // Liste der Auskünfte (#668): die neue Auskunft wählen, rechts Zustellen.
    await geheZu(s, '/werkbank/auskuenfte');
    await s.locator('.spalte.liste .eintrag').first().click();
    // Bereiche (#1000): „Zustellen“ über die Sprungleiste öffnen.
    await s
      .locator('[data-sprungleiste]')
      .getByRole('button', { name: w('Zustellen'), exact: true })
      .click();
    await s.waitForFunction(() => document.activeElement?.id?.endsWith('-head'), null, { timeout: 2000 }).catch(() => {}); // Sprung setzt den Fokus auf den Kopf (#1000)
    await s
      .getByRole('button', { name: w('Zustellen …') })
      .first()
      .click();
    await s.getByRole('radio', { name: w(/Abruf-Link mit Abrufcode/) }).check();
    await s.getByRole('checkbox', { name: w(/Link per E-Mail/) }).uncheck();
    await s.getByRole('button', { name: w('Abruf-Link erstellen') }).click();
    await s.locator('.auskunft-code').waitFor();
    const url = await s.locator('.auskunft-url').inputValue();
    await s.locator('.auskunft-zustellen').evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await bild(s, 'werkbank-datenschutz-zustellen');
    // Öffentliche Abrufseite: ohne Sitzung, wie die Person sie sieht.
    const ka = await kontext(false, 900, 640);
    const sa = await ka.newPage();
    await geheZu(sa, new URL(url).pathname + new URL(url).hash);
    await sa.getByRole('heading', { name: w('Auskunft abrufen') }).waitFor();
    await bild(sa, 'abrufseite');
    await ka.close();
  }
  // Löschkonzept (#469) und Löschprotokoll (#470): einen alten Vertragspartner löschen (Grund „Nicht mehr nötig“), dann beide Seiten.
  {
    const alt = await api('POST', '/api/mappen', { typId: d.typ('Vertragspartner').id, werte: { name: 'Alter Stromanbieter' } });
    await api('DELETE', `/api/mappen/${alt.id}?grund=nicht_noetig`);
    await geheZu(s, '/werkbank/loeschkonzept');
    await s.locator('#loeschkonzept').evaluate((e) => e.scrollIntoView({ block: 'start' }));
    await bild(s, 'werkbank-loeschkonzept');
    // Löschprotokoll (#1184): eigener Bereich der Gruppe Datenschutz.
    await geheZu(s, '/werkbank/loeschprotokoll');
    await s.locator('#loeschprotokoll .lp-eintrag').first().waitFor();
    await bild(s, 'werkbank-loeschprotokoll');
  }
  // Eigene Organisation (#1170, #1182, #1183): Nutzung oben, Rollen, Vorgaben der Auskünfte – die ganze Seite.
  await geheZu(s, '/werkbank/organisation');
  await s.locator('#auskunft-vorgaben').waitFor();
  await bild(s, 'werkbank-organisation', { fullPage: true });
  await api('PUT', '/api/werkbank/merkmale', { beruflich: false });
  // Pakete (#369): Abschnitt „Expertenmodus“ aufgeklappt unter den Knöpfen (ohne Katalogabruf).
  await geheZu(s, '/werkbank/pakete');
  await s.getByRole('button', { name: w(/Expertenmodus/) }).click();
  await s.getByRole('heading', { name: w('Paket hochladen') }).waitFor();
  await bild(s, 'werkbank-pakete');
  await s.getByRole('button', { name: w(/Expertenmodus/) }).click();
  await paketBilder(s, bild, geheZu);
  await paketReiterBilder(s, bild, geheZu);
  // Neues Postfach mit Hilfe (#2495): eigene Domain bei einem Hoster. Die Suche ist nachgestellt, es geht nichts ins Netz.
  await s.route('**/api/werkbank/postfaecher/finden', (r) =>
    r.fulfill({
      json: {
        domain: 'example.org',
        gefragt: ['DNS (example.org)'],
        fund: { host: 'imap.ionos.de', port: 993, verbindung: 'ssl', quelle: 'mx', anbieter: 'ionos', benutzer: 'adresse', bei: null },
      },
    }),
  );
  await geheZu(s, '/werkbank/postfaecher/neu');
  await s.locator('#pf-adresse').fill('lena@example.org');
  await s.keyboard.press('Tab');
  await s.locator('.mail-vorschlag .knoepfe button').first().click();
  await s.getByRole('button', { name: w('Ja, übernehmen') }).click();
  await s.locator('#pf-passwort').waitFor();
  await bild(s, 'werkbank-postfach-hilfe');
  await s.unroute('**/api/werkbank/postfaecher/finden');
  await s.getByRole('button', { name: w('Entwurf verwerfen'), exact: true }).click();
  // Postfächer (#358): Anmeldung mit OAuth 2.0 – App eingetragen, noch nicht angemeldet (kein echter Anbieter).
  await api('PUT', '/api/werkbank/postfaecher-oauth/microsoft', {
    clientId: '0b5c6a1e-1234-4c8d-9e0f-5a6b7c8d9e0f',
    clientSecret: 'nur-fuer-bilder',
    tenant: 'common',
  });
  const pfOauth = (
    await api('POST', '/api/werkbank/postfaecher', {
      name: 'Büro',
      aktiv: false,
      server: 'outlook.office365.com',
      benutzer: 'buero@example.org',
      anmeldung: 'oauth',
      anbieter: 'microsoft',
    })
  ).at(-1);
  await geheZu(s, `/werkbank/postfaecher/${pfOauth.id}`);
  // Seit #1000 ein Bereich: über die Sprungleiste öffnen (Kopf mit Hilfesymbol – auf den Inhalt warten).
  await s
    .locator('[data-sprungleiste]')
    .getByRole('button', { name: w('Anmeldung per OAuth 2.0'), exact: true })
    .click();
  await s.waitForFunction(() => document.activeElement?.id?.endsWith('-head'), null, { timeout: 2000 }).catch(() => {}); // Sprung setzt den Fokus auf den Kopf (#1000)
  await s.locator('#pf-oauth-client').waitFor();
  await s.locator('#anbieter').evaluate((e) => e.scrollIntoView({ block: 'start' }));
  await bild(s, 'werkbank-postfach-oauth');
  // Editoren am Handy (#1000): Sprungleiste oben, Bereiche zugeklappt mit Kurzinfo – wie beim Mappentyp.
  {
    const kh = await browser.newContext({
      viewport: { width: 393, height: 852 },
      colorScheme: 'light',
      locale: GEBIET,
      timezoneId: 'Europe/Berlin',
      deviceScaleFactor: SCHAERFE,
      isMobile: true,
      hasTouch: true,
    });
    const [cn, cw] = d.adminCookie.split('=');
    await kh.addCookies([{ name: cn, value: cw, url: BASIS }]);
    const sh = await kh.newPage();
    for (const [name, pfad] of [
      ['werkbank-benutzer-handy', `/werkbank/benutzer/${d.mitglied.id}`],
      ['werkbank-postfach-handy', `/werkbank/postfaecher/${pfOauth.id}`],
      ['werkbank-nummernkreis-handy', '/werkbank/nummernkreise/archivnummer'],
      ['werkbank-stempel-handy', '/werkbank/stempel/kopie'],
    ]) {
      await geheZu(sh, pfad);
      await sh.locator('[data-sprungleiste]').waitFor();
      await bild(sh, name, { fullPage: true });
    }
    await kh.close();
  }
  await geheZu(s, '/werkbank/designs');
  await s.locator('.spalte.liste a.eintrag').first().click();
  await bild(s, 'werkbank-designs');
  await geheZu(s, '/werkbank/protokoll');
  await bild(s, 'werkbank-protokoll');
  await geheZu(s, '/werkbank/betrieb');
  await s.getByRole('heading', { name: w('E-Mail-Versand') }).waitFor();
  await bild(s, 'werkbank-betrieb');
  // E-Mail-Versand (#813): Vorschläge, Verbindung prüfen, Erweitert.
  await s.locator('#mail').evaluate((e) => e.scrollIntoView({ block: 'start' }));
  await bild(s, 'werkbank-mail');
  await geheZu(s, '/werkbank/verschluesselung');
  await s
    .getByRole('heading', { name: w(/^Schlüssel\b/) })
    .first()
    .waitFor();
  await bild(s, 'werkbank-verschluesselung');
  await geheZu(s, '/werkbank/aufgaben');
  await s.locator('[data-anker="werkbank.aufgaben.suche"]').waitFor();
  // #366, #1001: Mitte nur die Liste mit Suchfeld und Filtern, rechts die Mappe der ersten Aufgabe.
  if (await s.locator('.spalte.liste a.eintrag').count()) await s.locator('.spalte.liste a.eintrag').first().click();
  await bild(s, 'werkbank-aufgaben');
  // #415: Mehrfachauswahl mit Leiste „Ausgewählte weitergeben an“ (nur auswählen, nichts weitergeben).
  await s.getByLabel(w('Alle angezeigten auswählen')).check();
  await s.locator('.sammel-leiste').waitFor();
  await bild(s, 'werkbank-aufgaben-auswahl');
  await s
    .locator('.sammel-leiste')
    .getByRole('button', { name: w('Auswahl aufheben') })
    .click();
  await geheZu(s, '/werkbank/papierkorb');
  await s
    .getByRole('heading', { name: w('Papierkorb') })
    .first()
    .waitFor();
  // #366: Liste in der Mitte, rechts die gewählte Mappe; ohne Auswahl stünde rechts die Aufbewahrung (#1603).
  if (await s.locator('.spalte.liste a.eintrag, .spalte.liste tbody tr').count()) {
    await s.locator('.spalte.liste a.eintrag, .spalte.liste tbody tr').first().click();
    await s
      .getByRole('button', { name: w('Wiederherstellen') })
      .first()
      .waitFor();
  }
  await bild(s, 'werkbank-papierkorb');
  await geheZu(s, '/werkbank/pakete/ablago.text?reiter=einstellungen');
  // #1189: „Werkzeuge“ nur, wenn eins fehlt – im Image sind alle da.
  await s.getByRole('heading', { name: w('Warteschlange'), exact: true }).waitFor();
  await s.getByRole('heading', { name: w('Aufträge'), exact: true }).waitFor();
  await bild(s, 'werkbank-texterkennung');
  // Suche: Tippfehler (#1191) – Schalter, Wahl für „Meintest du …?“ und die Zahl der Wörter, unter der Texterkennung.
  await s.locator('#suche').getByRole('combobox').waitFor();
  await s.locator('#suche').scrollIntoViewIfNeeded();
  await s.locator('#suche').screenshot({ path: join(ZIEL, 'werkbank-suche.png') });
  erstellt.push('werkbank-suche');
  // Gleichbedeutende Wörter (#992): Gruppen in der Mitte mit Suche, rechts die Wörter einer Gruppe.
  const gruppen =
    SPRACHE === 'en'
      ? [
          ['Invoice', 'Receipt', 'Bill'],
          ['Car', 'Vehicle', 'Auto'],
        ]
      : [
          ['Rechnung', 'Beleg', 'Faktura'],
          ['Kfz', 'Auto', 'PKW'],
        ];
  const ids = [];
  for (const woerter of gruppen) ids.push((await api('POST', '/api/werkbank/suche/synonyme', { woerter }).catch(() => null))?.id);
  const gruppe = ids.find(Boolean);
  await geheZu(s, gruppe ? `/werkbank/woerter/${gruppe}` : '/werkbank/woerter');
  // Rechts steht das erste Wort der Gruppe als Überschrift, in der Mitte die Liste der Gruppen.
  await s.locator('.spalte.liste').first().waitFor();
  if (gruppe)
    await s
      .getByRole('heading', { name: gruppen[ids.indexOf(gruppe)][0], exact: true })
      .first()
      .waitFor();
  await bild(s, 'werkbank-woerter');
  // Rundgänge (#941): alle in der Mitte, rechts ein eigener Rundgang als Datei mit der Ankerhilfe daneben.
  const rundgang =
    SPRACHE === 'en'
      ? 'schluessel: suchen\ntitel: Finding things\nbeschreibung: Where to search.\nschritte:\n  - schluessel: suche\n    ziel: startseite.suche\n    ort: At the top in the header\n    titel: Search\n    text: Search all folders here.\n'
      : 'schluessel: suchen\ntitel: Etwas finden\nbeschreibung: Wo du suchst.\nschritte:\n  - schluessel: suche\n    ziel: startseite.suche\n    ort: Oben in der Kopfzeile\n    titel: Suchen\n    text: Hier suchst du in allen Mappen.\n';
  await api('POST', '/api/werkbank/rundgaenge', { yaml: rundgang }).catch(() => null);
  await geheZu(s, '/werkbank/rundgaenge/eigen%3Asuchen');
  await s.locator('textarea.yaml-datei').first().waitFor();
  await bild(s, 'werkbank-rundgaenge');
  // Tipps (#942): alle in der Mitte, rechts das Formular mit Vorschau.
  const tipp = await api('POST', '/api/werkbank/tipps', {
    daten: {
      text: SPRACHE === 'en' ? 'Search finds words inside documents too.' : 'Die Suche findet auch Wörter in Dokumenten.',
      bereich: 'suche',
      ziel: 'startseite.suche',
    },
  }).catch(() => null);
  await geheZu(s, tipp?.schluessel ? `/werkbank/tipps/${encodeURIComponent(tipp.schluessel)}` : '/werkbank/tipps');
  await s.locator('.tipp-vorschau').first().waitFor();
  await bild(s, 'werkbank-tipps');
  // Ohne Mitte (#366): lange Zugriffe unter den Einstellungen, „Installiert“ unter „Neuere Versionen“.
  // #407: unter Einstellungen → Datenbank-Anbindung, unter der Verbindung.
  // #725: lange Datenbankzugriffe stehen im Systemzustand.
  await geheZu(s, '/werkbank/systemzustand');
  await s.getByRole('heading', { name: w(/Lange Datenbankzugriffe/) }).waitFor();
  await s.locator('#lange-zugriffe').evaluate((e) => e.scrollIntoView({ block: 'start' }));
  await bild(s, 'werkbank-datenbank');
  await geheZu(s, '/werkbank/systemzustand#version');
  await s.getByRole('heading', { name: w('Installiert'), exact: true }).waitFor();
  await s.locator('#version').evaluate((e) => e.scrollIntoView({ block: 'start' }));
  await bild(s, 'werkbank-technik');
  // #408: Systemzustand unter Wartung und Fehlersuche – seit #1603 oben die Auslastung, darunter die Ordner mit den
  // Schwellen als Wert; eingestellt werden sie unter Grenzen und Warnungen.
  await geheZu(s, '/werkbank/systemzustand');
  await s.locator('#schwellen-stand').waitFor();
  await bild(s, 'werkbank-speicherplatz');
  // #1603: Grenzen und Warnungen – Schwellen, lange Datenbankzugriffe, Preise und Budget der KI.
  await geheZu(s, '/werkbank/grenzen');
  await s.getByRole('heading', { name: w('Schwellen für den Speicherplatz') }).waitFor();
  await bild(s, 'werkbank-grenzen');
  await geheZu(s, '/werkbank/systemzustand');
  // #409: Auslastung oben im Systemzustand (Kurven erst nach zwei Minuten).
  await s.locator('#auslastung').scrollIntoViewIfNeeded();
  await s
    .getByRole('heading', { name: w(/^Auslastung\b/) })
    .first()
    .waitFor();
  await bild(s, 'werkbank-auslastung');
  // Demo-Daten (#1918): Personas aus dem neuesten Release von dms-grundlagen; ohne Internet der Hinweis aufs Hochladen.
  await geheZu(s, '/werkbank/demodaten');
  // Das Verzeichnis kommt erst auf Klick (#2313).
  await s.getByRole('button', { name: w('Verfügbare Demo-Daten abrufen') }).click();
  await s.getByRole('heading', { name: w('Auswählen'), level: 2 }).waitFor();
  await s.getByRole('checkbox').first().or(s.locator('.hinweis.info')).first().waitFor();
  await bild(s, 'werkbank-demodaten');

  // Sicherung (#103–#106): jetzt sichern, Zeitplan. Das Notfallblatt steht seit #993 nur unter Verschlüsselung:
  // dort herunterladen (als Bild fürs Handbuch) und den Abschnitt aufnehmen.
  await geheZu(s, '/werkbank/sicherung');
  await s.getByRole('button', { name: w('Jetzt sichern') }).click();
  // „{titel} fertig ({wert}).“ – der Titel ist ein eigener Text, darum die Meldung selbst (#730).
  await s.locator('p.gutertext[role="status"]').waitFor({ timeout: 120_000 });
  await geheZu(s, '/werkbank/verschluesselung#notfallblatt');
  await s.locator('#notfallblatt').evaluate((e) => e.scrollIntoView({ block: 'start' }));
  await bild(s, 'werkbank-notfallblatt');
  // Notfallkontakte (#812): der Abschnitt unter dem Notfallblatt, mit Markus aus dem Einrichtungsassistenten.
  await s.locator('#notfallkontakte').getByText('markus@example.org').waitFor();
  await s.locator('#notfallkontakte').screenshot({ path: join(ZIEL, 'werkbank-notfallkontakte.png') });
  erstellt.push('werkbank-notfallkontakte');
  const download = s.waitForEvent('download');
  await s
    .locator('#notfallblatt')
    .getByRole('link', { name: w(/Notfallblatt herunterladen/) })
    .click();
  const pdf = join(ZIEL, 'notfallblatt.pdf');
  await (await download).saveAs(pdf);
  try {
    execFileSync('pdftoppm', ['-png', '-r', '80', '-singlefile', pdf, join(ZIEL, 'notfallblatt')]);
    erstellt.push('notfallblatt');
    console.log('  notfallblatt.png');
  } catch (e) {
    console.warn(`Notfallblatt nicht als Bild: ${e.message}`);
  }
  await rm(pdf, { force: true });
  await geheZu(s, '/werkbank/sicherung');
  await s.locator('#liste tbody tr').first().waitFor();
  await bild(s, 'werkbank-sicherung');
  await s.locator('#zeitplan').evaluate((e) => e.scrollIntoView({ block: 'start' }));
  await bild(s, 'werkbank-sicherung-zeitplan');
  // Probe-Wiederherstellung (#109)
  await s.getByRole('button', { name: w('Jetzt probeweise wiederherstellen') }).click();
  await s.locator('#probe [data-etikett="gut"]').first().waitFor({ timeout: 120_000 });
  await s.locator('#probe').evaluate((e) => e.scrollIntoView({ block: 'start' }));
  await bild(s, 'werkbank-sicherung-probe');

  // Wartungsmodus (#102): ankündigen, Banner bei einem Mitglied, danach beenden – ganz am Ende,
  // weil die Wartung Anmeldungen sperrt.
  const mitgliedAnmeldung = await fetch(`${BASIS}/api/konto/anmelden`, {
    method: 'POST',
    headers: { 'x-dms': '1', 'content-type': 'application/json' },
    body: JSON.stringify({ email: MITGLIED.email, passwort: MITGLIED.passwort }),
  });
  const mitgliedCookie = (mitgliedAnmeldung.headers.get('set-cookie') ?? '').split(';')[0];
  await geheZu(s, '/werkbank/wartung');
  await s.getByLabel(w(/Text für alle/)).fill('Update auf die neue Version');
  // #402: Zeitschiene Beginn → Ende mit Satz darunter und „Jetzt sofort sperren“ – vor dem Ankündigen.
  await s.getByLabel(w(/Erwartetes Ende/)).fill(
    await s.locator('#wartung-beginn').evaluate((e) => {
      const d = new Date(new Date(e.value).getTime() + 3600_000);
      const p = (n) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
    }),
  );
  await s.getByRole('button', { name: w('Jetzt sofort sperren') }).waitFor();
  await bild(s, 'werkbank-wartungsmodus');
  await s.getByRole('button', { name: w('Wartung ankündigen') }).click();
  await s.locator('.wartungsbanner').waitFor();
  if (mitgliedCookie) {
    const km = await browser.newContext({
      viewport: { width: 1100, height: 620 },
      colorScheme: 'light',
      locale: GEBIET,
      timezoneId: 'Europe/Berlin',
    });
    const [name, wert] = mitgliedCookie.split('=');
    await km.addCookies([{ name, value: wert, url: BASIS }]);
    const sm = await km.newPage();
    await geheZu(sm, '/ablage/eingang');
    await sm.locator('.wartungsbanner').waitFor();
    await bild(sm, 'wartung-banner', { clip: { x: 0, y: 0, width: 1100, height: 220 } });
    await km.close();
  }
  // Wiederherstellen (#107): nur im aktiven Wartungsmodus – Abgleich einer Sicherung, ohne zu starten.
  // Rückfragen sind eigene Dialoge (#355), keine Browser-Fenster.
  await s.getByRole('button', { name: w('Alle jetzt abmelden') }).click();
  await s
    .getByRole('alertdialog')
    .getByRole('button', { name: w('Alle abmelden') })
    .click();
  await s.getByText(w('Wartungsmodus aktiv.'), { exact: false }).first().waitFor();
  await geheZu(s, '/werkbank/sicherung#wiederherstellen');
  await s.locator('.auswahlliste input[type=radio]').first().check();
  await s.getByRole('heading', { name: w(/Abgleich/) }).waitFor();
  await bild(s, 'werkbank-wiederherstellen');
  await geheZu(s, '/werkbank/wartung');
  await s.getByRole('button', { name: w('Wartung beenden'), exact: true }).click();
  await s.locator('.wartungsbanner').waitFor({ state: 'detached' });

  // Schlüssel wechseln (#47) – ganz am Ende, weil danach Notfallblatt und Sicherungen auf den alten Schlüssel zeigen.
  await geheZu(s, '/werkbank/verschluesselung');
  await s.getByRole('button', { name: w('Schlüssel wechseln') }).click();
  const frage = s.getByRole('alertdialog');
  await frage.getByRole('textbox').fill('wechseln');
  await bild(s, 'rueckfrage');
  await frage.getByRole('button', { name: w('Schlüssel wechseln') }).click();
  await s.locator('#wechseln .hinweis.gut').waitFor();
  await s.locator('#wechseln').evaluate((e) => e.scrollIntoView({ block: 'start' }));
  await bild(s, 'werkbank-schluesselwechsel');

  // Fassungen (#1006): der Systemtyp Post (erste Fassung von Ablago beim Einrichten), dann vom Administrator geändert –
  // Feld dazu, Spalte weg. Dieselbe Person innerhalb von 10 Minuten bliebe eine Fassung; so sind es zwei mit verschiedenen
  // Urhebern. Bereich „Fassungen“ aufgeklappt, die neueste Fassung offen; hell und dunkel.
  {
    const alle = await api('GET', '/api/typen');
    const t0 = alle.find((x) => x.system === 'post');
    const pflicht = t0.felder.find((f) => f.pflicht && !f.system);
    const liste = (t0.trefferlisten ?? []).map((l, i) => (i === 0 && l.spalten.length > 2 ? { ...l, spalten: l.spalten.slice(0, -1) } : l));
    await api('PUT', `/api/typen/${t0.id}`, {
      ...t0,
      trefferlisten: liste,
      felder: [
        ...t0.felder.map((f) => (f === pflicht ? { ...f, pflicht: false } : f)),
        { key: 'interne_notiz', label: SPRACHE === 'de' ? 'Interne Notiz' : 'Internal note', typ: 'text' },
      ],
    });
    for (const [name, schema] of [
      ['werkbank-fassungen', 'light'],
      ['werkbank-fassungen-dunkel', 'dark'],
    ]) {
      const kf = await browser.newContext({
        viewport: { width: BREITE, height: HOEHE },
        colorScheme: schema,
        locale: GEBIET,
        timezoneId: 'Europe/Berlin',
        deviceScaleFactor: SCHAERFE,
      });
      const [cn, cw] = d.adminCookie.split('=');
      await kf.addCookies([{ name: cn, value: cw, url: BASIS }]);
      const sf = await kf.newPage();
      await geheZu(sf, `/werkbank/typen/${t0.id}#fassungen`);
      await sf.locator('#fassungen .historie').waitFor();
      await sf.locator('#fassungen .historie summary').first().click();
      await sf.locator('#fassungen').evaluate((e) => e.scrollIntoView({ block: 'start' }));
      await bild(sf, name);
      await kf.close();
    }
  }

  // Lasttest-Modus (#612): Die Seite gibt es nur mit ABLAGO_LASTTEST – hier mit nachgestellten Antworten (laufend und
  // fertig), hell, dunkel und am Handy. Werte erfunden, Gerät ohne Namen.
  await lasttestSeite(browser, bild);

  // Musterseite der Bausteine (#967) fürs Entwicklerhandbuch – dieselben Bilder wie in den Rauchtests (dort mit axe).
  // Nur im Testbau (VITE_MUSTER=1, Workflow „Handbuch“).
  const muster = await musterAufnehmen(browser, { basis: BASIS, ziel: ZIEL, gebiet: GEBIET, pruefen: false, schaerfe: SCHAERFE });
  erstellt.push(...muster.bilder);
  for (const b of muster.bilder) console.log(`  ${b}.png`);

  // Die API-Beschreibung dieser Version für das Administratorhandbuch
  await writeFile(join(ZIEL, 'openapi.json'), JSON.stringify(await (await fetch(`${BASIS}/api/openapi.json`)).json(), null, 2));

  await browser.close();
  console.log(`${erstellt.length} Bilder in ${ZIEL}`);
  if (fehlendeTexte.size)
    console.log(`::warning title=Bildschirmfotos ${SPRACHE}::Ohne Übersetzung gesucht: ${[...fehlendeTexte].join(' · ')}`);
}

/** Zeigt die Oberfläche die Sprache der Aufnahme? Deutsch immer; sonst am Attribut lang der Seite (#730). */
async function spricht(browser) {
  if (SPRACHE === 'de') return true;
  const k = await browser.newContext({ locale: GEBIET });
  const s = await k.newPage();
  await s.goto(BASIS + '/');
  await s.waitForLoadState('networkidle');
  const lang = await s.evaluate(() => document.documentElement.lang || '');
  await k.close();
  return lang.toLowerCase().startsWith(SPRACHE);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

/**
 * Pakete mit Katalog (#1047, #1048, #1168): Der Workflow hat kein Internet – Katalog und ein installiertes Paket mit
 * „Was mitkommt“ kommen als Attrappe. Danach ist die Seite wieder echt.
 */
/**
 * Reiter der Paketseite (#996): ein KI-Paket als Attrappe – Übersicht liest (eine Zeile zur KI, was das Paket meldet),
 * Einstellungen ändern (Feld des Pakets, „Was an Dienste im Netz gehen darf“, ein Speichern); Verlauf mit Auslastung (#1003);
 * Ausprobieren mit Seitenhinweisen und erzeugter Datei (#1004).
 */
async function paketReiterBilder(s, bild, geheZu) {
  const id = 'ki_assistent';
  const laeufer = {
    sprache: 'c',
    ereignisse: ['post.angelegt'],
    rechte: { lesen: [], schreiben: [], dokumente: 'lesen' },
    netz: ['https://ki.example.org'],
    reiter: {
      anzeigen: [
        { schluessel: 'vektoren', name: 'Dokumente mit Vektor', art: 'anteil' },
        { schluessel: 'modell', name: 'Modell', art: 'zustand' },
      ],
      ausprobieren: { ereignis: 'post.angelegt', dateiarten: ['application/pdf', 'image/*'] },
    },
  };
  const eigene = {
    art: 'abschnitt',
    titel: 'Dienst',
    felder: [
      { schluessel: 'modell', name: 'Modell', typ: 'text', hilfe: 'Name des Modells beim KI-Dienst, z. B. „llama3.1“.', laengeMax: 40 },
    ],
  };
  const paket = {
    id,
    name: 'KI-Assistent',
    version: '1.4.0',
    beschreibung: 'Fragen an die Ablage und Vorschläge mit einem KI-Dienst.',
    lizenz: 'Apache-2.0',
    autor: { name: 'Ablago-Projekt', github: '' },
    herausgeber: 'app.ablago',
    herausgeberGeprueft: true,
    herkunft: { art: 'hochgeladen', von: null, am: '2026-11-01T08:00:00Z' },
    installiert: '2026-11-01T08:00:00Z',
    installiertVon: null,
    aktualisiert: null,
    aktualisiertVon: null,
    typen: {},
    sichten: {},
    abhaengigkeiten: {},
    code: true,
    laeufer,
    einstellungen: { bloecke: [eigene], aktionen: [] },
  };
  const typen = [
    { id: 'a', name: 'Rechnung', zugelassen: true },
    { id: 'b', name: 'Vertrag', zugelassen: true },
    { id: 'c', name: 'Gesundheit', zugelassen: false },
  ];
  const kern = {
    art: 'abschnitt',
    titel: w('Was an Dienste im Netz gehen darf'),
    felder: [{ schluessel: 'ki_mappentypen', name: w('Was an Dienste im Netz gehen darf'), typ: 'ki_mappentypen' }],
  };
  await s.route('**/api/werkbank/pakete', async (r) => {
    if (r.request().method() !== 'GET') return r.fallback();
    const echt = await (await r.fetch()).json();
    await r.fulfill({ json: { ...echt, installiert: [...echt.installiert, paket] } });
  });
  await s.route(`**/api/werkbank/pakete/${id}/einstellungen`, (r) =>
    r.fulfill({
      json: {
        beschreibung: { bloecke: [eigene, kern], aktionen: [] },
        werte: { modell: 'llama3.1' },
        fehlend: [],
        status: null,
        laeufer: true,
        auswahl: { typen: [], benutzer: [], rollen: [], sichten: [] },
      },
    }),
  );
  await s.route(`**/api/werkbank/pakete/${id}/anzeigen`, (r) =>
    r.fulfill({
      json: {
        anzeigen: [
          { ...laeufer.reiter.anzeigen[0], wert: { art: 'anteil', zahl: 1234, von: 1300 } },
          { ...laeufer.reiter.anzeigen[1], wert: { art: 'zustand', zustand: 'ok', text: 'llama3.1' } },
        ],
        status: null,
      },
    }),
  );
  await s.route(`**/api/werkbank/pakete/${id}/umwandlungen`, (r) => r.fulfill({ json: { felder: [], vorgaenge: [] } }));
  await s.route('**/api/werkbank/ki-typen', (r) =>
    r.fulfill({ json: { typen, pakete: [{ id, name: 'KI-Assistent', bekommt: ['a', 'b'] }], hinweis: false } }),
  );
  await s.route('**/api/werkbank/pakete/laeufer', (r) =>
    r.fulfill({
      json: {
        laeuft: true,
        pausiert: false,
        grenzen: { speicherMB: 256, sekunden: 120, parallel: 2 },
        zustand: 'bereit',
        absturz: null,
        pakete: [
          {
            id,
            name: 'KI-Assistent',
            version: '1.4.0',
            dienstkonto: 'Paket KI-Assistent',
            geladen: true,
            fehler: null,
            aufrufe: 41,
            fehlgeschlagen: 2,
            letzterAufruf: null,
            dauerMs: null,
            speicherMB: null,
            ereignisse: { offen: 0, aufgegeben: 0, zugestellt: 39 },
            letzte: [],
            protokoll: [],
          },
        ],
      },
    }),
  );
  const vor = (min) => new Date(Date.now() - min * 60_000).toISOString();
  const tag = (d) => new Date(Date.now() - d * 86_400_000).toISOString().slice(0, 10);
  await s.route(`**/api/werkbank/pakete/${id}/auslastung`, (r) =>
    r.fulfill({
      json: {
        zuletzt: vor(5),
        tage: [0, 1, 2, 3, 4, 5, 6].map((d) => ({
          tag: tag(d),
          aufrufe: 5 + d,
          fehler: d === 2 ? 2 : 0,
          zeit: 0,
          speicher: 0,
          msSumme: (5 + d) * 6000,
          msMax: 14_000,
          speicherMax: 48,
        })),
      },
    }),
  );
  await s.route(`**/api/werkbank/pakete/${id}/verlauf*`, (r) =>
    r.fulfill({
      json: {
        mehr: true,
        eintraege: [
          {
            nr: 9,
            zeit: vor(5),
            art: 'ereignis',
            was: 'post.angelegt',
            ergebnis: 'ok',
            ms: 6200,
            speicherMB: 41,
            text: '',
            wer: null,
            bezug: null,
            netz: ['Netz: 1 × POST ki.example.org – 200, 4,1 KB hin, 1,2 KB zurück'],
          },
          {
            nr: 8,
            zeit: vor(48),
            art: 'aufruf',
            was: w('Frage beantwortet'),
            ergebnis: 'ok',
            ms: 11_800,
            speicherMB: 48,
            text: '',
            wer: null,
            bezug: null,
            netz: ['Netz: 1 × POST ki.example.org – 200, 9,8 KB hin, 2,4 KB zurück'],
          },
          {
            nr: 7,
            zeit: vor(2 * 1440),
            art: 'ereignis',
            was: 'post.angelegt',
            ergebnis: 'fehler',
            ms: 3100,
            speicherMB: 22,
            text: 'Der KI-Dienst antwortet nicht (503).',
            wer: null,
            bezug: null,
            netz: ['Netz: 1 × POST ki.example.org – 503, 4,0 KB hin, 0 B zurück'],
          },
          {
            nr: 6,
            zeit: vor(3 * 1440),
            art: 'einstellungen',
            was: 'Modell',
            ergebnis: null,
            ms: null,
            speicherMB: null,
            text: '',
            wer: 'markus@example.org',
            bezug: null,
            netz: [],
          },
        ],
      },
    }),
  );
  await s.route(`**/api/werkbank/pakete/${id}/ausprobieren`, (r) =>
    r.fulfill({
      json: {
        ok: true,
        fehler: null,
        ms: 2300,
        speicherMB: 38,
        zeilen: ['2 leere Seiten würden entfernt.'],
        seiten: [
          { seite: 1, text: 'Barcode ABLAGO-TRENNEN' },
          { seite: 4, text: 'Barcode ABLAGO-ANLAGE' },
        ],
        dateien: [{ name: 'Rechnung-archiv.pdf', typ: 'application/pdf', daten: Buffer.from('%PDF-1.7').toString('base64') }],
      },
    }),
  );
  await geheZu(s, `/werkbank/pakete/${id}`);
  await s.getByRole('tab', { name: w('Übersicht') }).waitFor();
  await s.getByText(w('Meldet das Paket')).waitFor();
  await bild(s, 'werkbank-paket-uebersicht');
  await s.getByRole('tab', { name: w('Einstellungen') }).click();
  await s.getByRole('heading', { name: w('Was an Dienste im Netz gehen darf') }).waitFor();
  await bild(s, 'werkbank-paket-einstellungen', { fullPage: true });
  await s.getByRole('tab', { name: w('Ausprobieren') }).click();
  await s
    .getByLabel(w('Datei zum Ausprobieren'))
    .setInputFiles({ name: 'Rechnung.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7') });
  await s.getByRole('button', { name: w('Ausprobieren'), exact: true }).click();
  await s.getByText('Barcode ABLAGO-TRENNEN').waitFor();
  await bild(s, 'werkbank-paket-ausprobieren', { fullPage: true });
  await s.getByRole('tab', { name: w('Verlauf') }).click();
  await s
    .getByRole('list', { name: w('Verlauf') })
    .locator('li')
    .first()
    .waitFor();
  await bild(s, 'werkbank-paket-verlauf', { fullPage: true });
  await s.unrouteAll({ behavior: 'ignoreErrors' });
}

async function paketBilder(s, bild, geheZu) {
  let katalogUrl = '';
  const version = (version, mehr = {}) => ({
    version,
    dms: '>=0.0.0',
    abhaengigkeiten: {},
    inhalt: { mappentypen: [], sichten: [], beispiele: 0 },
    code: false,
    archiv: 'a.zip',
    sha256: '0'.repeat(64),
    groesse: 4096,
    veroeffentlicht: '2026-11-01T00:00:00Z',
    quelle: '',
    readme: '',
    changelog: '',
    ...mehr,
  });
  const paket = (id, name, beschreibung, versionen) => ({
    id,
    name,
    beschreibung,
    autor: { name: 'Ablago-Projekt', github: '' },
    lizenz: 'Apache-2.0',
    aktuell: versionen[0].version,
    herausgeber: 'app.ablago',
    versionen,
  });
  const katalog = [
    paket('haushalt', 'Haushalt', 'Anschaffungen, Garantien und Haushaltsunterlagen.', [version('1.2.0')]),
    paket('vertraege', 'Verträge', 'Verträge mit Laufzeit, Kündigungsfrist und Erinnerung.', [version('1.1.0')]),
    paket('rechnungen', 'Rechnungen', 'Eingangsrechnungen mit Fälligkeit und Zahlung.', [version('1.1.0')]),
    paket('trennblatt', 'Trennblatt', 'Mehrere Dokumente in einem Scan mit Trennblatt.', [version('1.0.0')]),
    paket('fahrzeuge', 'Fahrzeuge', 'Fahrzeuge mit Kennzeichen, Versicherung und Wartung.', [version('1.1.0')]),
    paket('sprache_fr', 'Français', 'Ablago auf Französisch.', [version('1.0.0', { sprache: { kennung: 'fr', maschinell: true } })]),
    paket('sprache_es', 'Español', 'Ablago auf Spanisch.', [version('1.0.0', { sprache: { kennung: 'es', maschinell: true } })]),
    paket('vermietung', 'Vermietung', 'Wohnungen und Nebenkostenabrechnungen zu deinen Immobilien.', [version('2.1.0'), version('2.0.0')]),
  ];
  const vermietung = {
    id: 'vermietung',
    name: 'Vermietung',
    version: '2.0.0',
    beschreibung: 'Wohnungen und Nebenkostenabrechnungen zu deinen Immobilien.',
    lizenz: 'Apache-2.0',
    autor: { name: 'Ablago-Projekt', github: '' },
    herausgeber: 'app.ablago',
    herausgeberGeprueft: true,
    herkunft: { art: 'katalog', url: '' },
    installiert: '2026-10-01T08:00:00Z',
    installiertVon: null,
    aktualisiert: null,
    aktualisiertVon: null,
    typen: {},
    sichten: {},
    abhaengigkeiten: {},
    kurzanleitung: {
      de: [
        'Lege unter „+ Neu“ eine Immobilie und ihre Wohnungen an.',
        'Ordne jedem Mietvertrag die Wohnung zu.',
        'Ablago erinnert dich an Abrechnung und Kündigung.',
      ],
      en: [
        'Create a property and its flats under “+ New”.',
        'Link every tenancy to its flat.',
        'Ablago reminds you of statements and notice.',
      ],
    },
    mitkommt: {
      mappentypen: [
        { schluessel: 'wohnung', name: 'Wohnung', felder: 11 },
        { schluessel: 'nebenkostenabrechnung', name: 'Nebenkostenabrechnung', felder: 8 },
      ],
      sichten: [
        { schluessel: 'vermietung', name: 'Vermietung' },
        { schluessel: 'abrechnung_offen', name: 'Abrechnung offen' },
      ],
      vorgaben: [],
      vorlagen: 0,
      beispiele: 11,
      beispielDokumente: 0,
      wortlisten: [['Nebenkosten', 'Betriebskosten']],
      automatisierungen: [
        {
          schluessel: 'kuendigung',
          name: 'Mietvertrag endet',
          an: true,
          wenn: { art: 'datum', typ: 'Mietvertrag', feld: 'Ende', vorlauf: 60, einheit: 'tage', uhrzeit: '07:00', wiederholung: null },
          dann: [{ art: 'aufgabe', benachrichtigung: false, empfaenger: [{ art: 'ersteller' }] }],
        },
      ],
      ablaufvorlagen: [],
      aktionen: [],
      einstellungen: [],
      code: false,
      netz: false,
      sprache: false,
    },
  };
  await s.route('**/api/werkbank/pakete', async (r) => {
    if (r.request().method() !== 'GET') return r.fallback();
    const echt = await (await r.fetch()).json();
    katalogUrl = echt.katalogUrl;
    await r.fulfill({
      json: { ...echt, installiert: [...echt.installiert, { ...vermietung, herkunft: { art: 'katalog', url: katalogUrl } }] },
    });
  });
  await s.route('**/api/werkbank/pakete/katalog', (r) =>
    r.fulfill({
      json: {
        kataloge: [
          {
            url: katalogUrl,
            offiziell: true,
            fehler: null,
            pruefung: null,
            katalog: {
              format: 1,
              erstellt: '2026-11-14T08:00:00Z',
              quelle: '',
              pakete: katalog,
              empfohlen: ['basis', 'haushalt', 'texterkennung', 'vertraege', 'rechnungen', 'trennblatt'],
            },
          },
        ],
        abgerufen: new Date().toISOString(),
      },
    }),
  );
  await s.route('**/api/werkbank/pakete/vermietung/umwandlungen', (r) => r.fulfill({ json: { felder: [], vorgaenge: [] } }));
  // Verfügbar (#1048): empfohlen zuerst, Sprachen über den Umschalter; Rückmeldung am Knopf (#1168).
  await geheZu(s, '/werkbank/pakete');
  await s.getByRole('button', { name: w('Nach neuen Versionen suchen') }).click();
  // Seit #2208 im Reiter „Verfügbar“.
  await s.getByRole('tab', { name: w(/^Verfügbar/) }).click();
  await s.getByRole('region', { name: w('Für dich empfohlen') }).waitFor();
  await bild(s, 'werkbank-pakete-verfuegbar');
  // Was mitkommt (#1047) im eigenen Register (#2390) mit der Kurzanleitung direkt nach der Installation.
  await geheZu(s, '/werkbank/pakete/vermietung?neu=1');
  await s.getByRole('tab', { name: w('Was mitkommt') }).click();
  await s.getByRole('region', { name: w('Was mitkommt') }).waitFor();
  await bild(s, 'werkbank-pakete-mitkommt', { fullPage: true });
  await s.unrouteAll({ behavior: 'ignoreErrors' });
}
