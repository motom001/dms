/**
 * Rauchtest des Linux-Pakets (#1958) im echten Browser – gegen das installierte Paket, nach dem Update aus dem
 * Paketlager (deploy/linux/probe.sh). Prüft die Wege, die am Paket hängen statt am Code:
 *   - Einrichtungsassistent im Browser mit schon angebundener Datenbank (frisch installiert),
 *   - Anmelden und Startseite (Weboberfläche aus /usr/lib/ablago/web/dist, Sitzung über den Neustart beim Update),
 *   - ein Brief in „Neue Post“ zeigt sein Seitenbild (poppler im eigenen Dienst ablago-werkzeuge, ohne Netz),
 *   - die Offline-Hilfe (/hilfe/) liegt im Paket.
 * Dazu wie alle Rauchtests: keine Fehler in der Konsole, keine fehlgeschlagene Anfrage, keine Antwort ab 400.
 *
 *   ABLAGO_URL=http://127.0.0.1:18080 node deploy/linux/rauchtest.mjs [fehlerordner]
 *
 * Zwei Teile (probe.sh startet beide):
 *   frisch installiert:  ABLAGO_EINRICHTUNGSCODE=… node deploy/linux/rauchtest.mjs       – zuerst der Assistent im Browser
 *   nach dem Update:     LINUX_RAUCHTEST=nach-update node deploy/linux/rauchtest.mjs     – Ablago ist schon eingerichtet
 * Braucht Playwright aus web/rauchtest (npm ci dort).
 */
import { api, BASIS, beispielPdf, bereitMelden, LENA, rauchtest, rundgaengeGesehen, sitzung } from '../../web/rauchtest/hilfen.mjs';

const BETREFF = 'Probe Linux-Paket';
const NACH_UPDATE = process.env.LINUX_RAUCHTEST === 'nach-update';
let brief;

// Frisch installiert: der Einrichtungsassistent im Browser, wie bei allen Rauchtests (web/rauchtest/einrichtung.mjs) –
// die Datenbank hat das Paket schon angebunden, der Assistent beginnt beim Konto.
if (!NACH_UPDATE) await import('../../web/rauchtest/einrichtung.mjs');

rauchtest('Linux-Paket: Brief über die Schnittstelle anlegen', { einrichtung: NACH_UPDATE }, async () => {
  const cookie = await sitzung(LENA);
  await rundgaengeGesehen(cookie);
  brief = (await api('POST', '/api/post', { cookie, body: { betreff: BETREFF } })).daten;
  await api(
    'POST',
    `/api/mappen/${brief.id}/dokumente?register=dokumente&name=${encodeURIComponent(`${BETREFF}.pdf`)}&typ=application/pdf`,
    {
      cookie,
      body: beispielPdf(BETREFF),
      roh: true,
    },
  );
  bereitMelden();
});

rauchtest('Linux-Paket: Anmelden und Startseite', {}, async (s) => {
  await s.goto(BASIS + '/');
  await s.getByRole('heading', { name: 'Anmelden' }).waitFor();
  await s.getByLabel('E-Mail-Adresse').fill(LENA.email);
  await s.getByLabel('Passwort', { exact: true }).fill(LENA.passwort);
  await s.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await s.waitForURL(/\/ablage\/start$/);
  await s.getByRole('heading', { name: /^Guten (Morgen|Tag|Abend), /, level: 1 }).waitFor();
});

rauchtest('Linux-Paket: Neue Post zeigt das Seitenbild aus den Dokumentwerkzeugen', { als: LENA }, async (s) => {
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
  // Das Seitenbild rechnet pdftoppm im Dienst ablago-werkzeuge; erst geladen, wenn es wirklich ein Bild ist.
  const seite = dokument.getByRole('img', { name: 'Seite 1' });
  await seite.waitFor({ timeout: 60_000 });
  await s.waitForFunction((b) => b && b.complete && b.naturalWidth > 0, await seite.elementHandle(), { timeout: 60_000 });
});

// Die Hilfe fragt nach sitemap.xml (Material for MkDocs); die Offline-Fassung hat keine – wie im Image.
rauchtest('Linux-Paket: Offline-Hilfe', { erwartet: [{ status: 404, pfad: /\/sitemap\.xml$/ }] }, async (s) => {
  await s.goto(BASIS + '/hilfe/installieren/');
  await s.getByRole('heading', { level: 1 }).first().waitFor();
});
