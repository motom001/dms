#!/usr/bin/env node
/**
 * Web-Scanner vor jedem Release (#1841): ein frisches Ablago aus dem eben gebauten Image so einrichten, wie es
 * eine Familie nach dem Assistenten vor sich hat – Haushalt, Administrator, Schlüssel und Notfallblatt, Beispiele –,
 * und die Sitzung für den Scanner ausgeben. Nur gegen einen Wegwerf-Container im Workflow „Web-Scanner“.
 *
 *   ABLAGO_URL=http://127.0.0.1:3000 [ABLAGO_EINRICHTUNGSCODE=…] node .github/web-scanner/vorbereiten.mjs <datei-für-den-cookie>
 *
 * Einrichtungscode: Im Container kommt die Anfrage über das Docker-Netz, nicht aus dem Heimnetz; dann verlangt Ablago
 * den Code wie bei jeder Einrichtung von außen (/data/geheim/EINRICHTUNGSCODE). Ohne Variable geht es nur im Heimnetz.
 *
 * Schreibt die Kopfzeile „Cookie: dms_sitzung=…“ (ohne „Cookie: “) in die Datei; das Passwort ist zufällig und wird
 * nirgends gespeichert. Der Verwaltungsmodus ist an, damit der Scanner auch die Werkbank sieht.
 * Nur node, keine Abhängigkeiten. Bei einem Fehler ::error:: und Code 1.
 */
import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const BASIS = (process.env.ABLAGO_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
const ZIEL = process.argv[2];
if (!ZIEL) {
  console.error('Aufruf: node vorbereiten.mjs <datei-für-den-cookie>');
  process.exit(2);
}

const CODE = process.env.ABLAGO_EINRICHTUNGSCODE?.trim();

async function anfrage(m, pfad, { cookie, body, koepfe } = {}) {
  const r = await fetch(BASIS + pfad, {
    method: m,
    headers: {
      'x-dms': '1',
      ...(cookie ? { cookie } : {}),
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(koepfe ?? {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(60_000),
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`${m} ${pfad}: ${r.status} ${text.slice(0, 300)}`);
  return { r, text };
}

/** Bis Ablago „bereit“ meldet: /api/gesundheit antwortet während des Starts mit 503 (#802). */
async function warten(sekunden = 180) {
  const ende = Date.now() + sekunden * 1000;
  while (Date.now() < ende) {
    const ok = await fetch(`${BASIS}/api/gesundheit`, { signal: AbortSignal.timeout(5000) })
      .then((r) => r.ok)
      .catch(() => false);
    if (ok) return;
    await new Promise((w) => setTimeout(w, 1000));
  }
  throw new Error(`Ablago unter ${BASIS} nach ${sekunden} s nicht bereit`);
}

try {
  await warten();
  const passwort = randomBytes(24).toString('base64url');
  const { r } = await anfrage('POST', '/api/konto/einrichten', {
    body: { mandant: 'Familie Beispiel', email: 'lena@example.org', name: 'Lena Beispiel', passwort },
    koepfe: CODE ? { 'x-einrichtungscode': CODE } : {},
  });
  const cookie = r.headers.get('set-cookie')?.split(';')[0];
  if (!cookie) throw new Error('Einrichtung ohne Sitzungs-Cookie');
  // Den Assistenten schließen (#804) wie eine Familie: Schlüssel erzeugen, Notfallblatt laden, fertig. Dann Beispiele,
  // damit es Mappen, Dokumente und Aufgaben zum Ansehen gibt.
  await anfrage('POST', '/api/werkbank/tresor/erzeugen', { cookie });
  await anfrage('GET', '/api/werkbank/notfallblatt', { cookie });
  await anfrage('POST', '/api/werkbank/einrichtung/schritt', { cookie, body: { schritt: 'fertig' } });
  await anfrage('POST', '/api/beispiele', { cookie });
  // Verwaltungsmodus (#819): frisch angemeldet, also ohne erneute Passwortabfrage.
  await anfrage('POST', '/api/konto/verwaltung', { cookie, body: {} });
  writeFileSync(ZIEL, cookie, { mode: 0o600 });
  console.log(`Ablago unter ${BASIS} eingerichtet, Sitzung für den Scanner in ${ZIEL}.`);
} catch (e) {
  console.log(`::error title=Web-Scanner vorbereiten::${String(e.message ?? e).replace(/\n/g, ' ')}`);
  process.exit(1);
}
