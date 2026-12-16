/**
 * Rauchtest des Windows-Servers (#1962) im echten Browser – über HTTPS vor dem installierten Dienst
 * (deploy/windows/server-probe.ps1). Prüft die Wege, die am Dienst und am HTTPS des Starters hängen:
 *   - Einrichtungsassistent im Browser mit schon angebundener Datenbank (mitgeliefert oder eigene),
 *   - Anmelden und Startseite über HTTPS (Sitzungs-Cookie mit Secure hinter dem Proxy, X-Forwarded-Proto),
 *   - ein Brief in „Neue Post“ zeigt sein Seitenbild (poppler aus der Fassung, unter dem Dienstkonto).
 * Dazu wie alle Rauchtests: keine Fehler in der Konsole, keine fehlgeschlagene Anfrage, keine Antwort ab 400.
 *
 *   ABLAGO_URL=https://localhost:8443 NODE_EXTRA_CA_CERTS=…\tls\ablago.cer node deploy/windows/server-rauchtest.mjs [fehlerordner]
 *
 * Das Zertifikat muss der Browser kennen: Die Probe legt ablago.cer unter „Vertrauenswürdige Stammzertifizierungsstellen“
 * ab, wie es das Handbuch für die Rechner im Netz beschreibt. Nach einem Neustart des Dienstes:
 *   SERVER_RAUCHTEST=nach-neustart node deploy/windows/server-rauchtest.mjs   – Ablago ist schon eingerichtet
 * Braucht Playwright aus web/rauchtest (npm ci dort).
 */
import { api, BASIS, beispielPdf, bereitMelden, LENA, rauchtest, rundgaengeGesehen, sitzung } from '../../web/rauchtest/hilfen.mjs';

const BETREFF = 'Probe Windows-Server';
const NACH_NEUSTART = process.env.SERVER_RAUCHTEST === 'nach-neustart';
let brief;

if (!BASIS.startsWith('https://')) throw new Error(`ABLAGO_URL muss https:// sein (ist ${BASIS})`);

// Frisch installiert: der Einrichtungsassistent im Browser (web/rauchtest/einrichtung.mjs) – die Datenbank hat der Dienst
// schon angebunden, der Assistent beginnt beim Konto.
if (!NACH_NEUSTART) await import('../../web/rauchtest/einrichtung.mjs');

rauchtest('Windows-Server: Brief über die Schnittstelle anlegen', { einrichtung: NACH_NEUSTART }, async () => {
  const cookie = await sitzung(LENA);
  await rundgaengeGesehen(cookie);
  brief = (await api('POST', '/api/post', { cookie, body: { betreff: BETREFF } })).daten;
  await api(
    'POST',
    `/api/mappen/${brief.id}/dokumente?register=dokumente&name=${encodeURIComponent(`${BETREFF}.pdf`)}&typ=application/pdf`,
    { cookie, body: beispielPdf(BETREFF), roh: true },
  );
  bereitMelden();
});

rauchtest('Windows-Server: Anmelden und Startseite über HTTPS', {}, async (s) => {
  await s.goto(BASIS + '/');
  await s.getByRole('heading', { name: 'Anmelden' }).waitFor();
  await s.getByLabel('E-Mail-Adresse').fill(LENA.email);
  await s.getByLabel('Passwort', { exact: true }).fill(LENA.passwort);
  await s.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await s.waitForURL(/\/ablage\/start$/);
  await s.getByRole('heading', { name: /^Guten (Morgen|Tag|Abend), /, level: 1 }).waitFor();
  // Hinter dem HTTPS des Starters weiß Ablago über X-Forwarded-Proto, dass die Verbindung sicher ist.
  const sitzungsCookie = (await s.context().cookies(BASIS)).find((c) => c.name === 'dms_sitzung');
  if (!sitzungsCookie?.secure) throw new Error('Sitzungs-Cookie fehlt oder ist ohne Secure');
});

rauchtest('Windows-Server: Neue Post zeigt das Seitenbild aus den Dokumentwerkzeugen', { als: LENA }, async (s) => {
  await s.goto(BASIS + '/ablage/start');
  await s
    .getByRole('link', { name: /^Neue Post/ })
    .first()
    .click();
  const liste = s.getByRole('region', { name: 'Mappen' });
  await liste.getByRole('heading', { name: /^Neue Post/, level: 1 }).waitFor();
  await liste.locator(`a[href$="/${brief.id}"]`).click();
  await s.waitForURL(new RegExp(`/${brief.id}/uebernehmen$`));
  const dokument = s.getByRole('region', { name: 'Dokument' });
  await dokument.getByRole('heading', { name: BETREFF }).waitFor();
  const seite = dokument.getByRole('img', { name: 'Seite 1' });
  await seite.waitFor({ timeout: 60_000 });
  await s.waitForFunction((b) => b && b.complete && b.naturalWidth > 0, await seite.elementHandle(), { timeout: 60_000 });
});
