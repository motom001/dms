// Reihenfolge im Gesamtlauf (#1775): 395
/**
 * Rauchtests: Neue Post Brief für Brief (#2348) – der folgende Brief ist im Voraus geladen und steht nach dem Speichern
 * sofort da, auch wenn der Server gerade nicht antwortet.
 * Suche und Fragen beziehen sich auf den offenen Brief, auch nach dem Blättern (#2404).
 * Allein starten (frisch gestartetes Ablago, siehe rauchtest.mjs): node web/rauchtest/bereiche/neue-post-weiter.mjs [fehlerordner]
 */
import assert from 'node:assert/strict';
import '../einrichtung.mjs';
import { api, BASIS, beispielPdf, LENA, mitFragen, rauchtest, sitzung } from '../hilfen.mjs';

/** Post mit einem Brief als PDF; wartet, bis der Text gelesen ist. */
async function brief(betreff, cookie) {
  const { id } = (await api('POST', '/api/post', { cookie, body: { betreff } })).daten;
  const wohin = `/api/mappen/${id}/dokumente?register=dokumente&name=${encodeURIComponent(`${betreff}.pdf`)}&typ=application/pdf`;
  await api('POST', wohin, { cookie, body: beispielPdf(betreff), roh: true });
  for (const bis = Date.now() + 60_000; Date.now() < bis; await new Promise((r) => setTimeout(r, 200)))
    if ((await api('GET', `/api/mappen/${id}`, { cookie })).daten.dokumente[0]?.ocr?.stand === 'fertig') return id;
  assert.fail(`Text des Briefs „${betreff}“ nicht gelesen`);
}

rauchtest('Neue Post Brief für Brief: Der folgende steht nach dem Erledigen sofort da (#2348)', { als: LENA }, async (s) => {
  const cookie = await sitzung(LENA);
  // Reihenfolge wie in „Neue Post“: gleiches Datum, dann nach dem Titel.
  const erster = await brief('Rechnung Dachdecker Beispiel 2031', cookie);
  const zweiter = await brief('Rechnung Gärtnerei Beispiel 2032', cookie);
  const dritter = await brief('Rechnung Malerei Beispiel 2033', cookie);
  const np = (await api('GET', '/api/sichten/rahmen', { cookie })).daten.neuePost;

  const voraus = s.waitForResponse((r) => r.url().endsWith(`/api/mappen/${zweiter}?voraus=1`));
  const woerter = s.waitForResponse((r) => r.url().includes('/wortpositionen') && r.request().method() === 'GET');
  const danach = s.waitForResponse((r) => r.url().endsWith(`/api/mappen/${dritter}/vorbereiten`));
  await s.goto(BASIS + `/ablage/${np}/${erster}/uebernehmen`);
  await Promise.all([voraus, woerter, danach]);

  // Ab hier antwortet der Server auf den zweiten Brief nicht mehr: Er steht trotzdem da.
  let freigeben;
  const frei = new Promise((ok) => (freigeben = ok));
  await s.route(`**/api/mappen/${zweiter}`, async (r) => {
    await frei;
    await r.continue();
  });
  const mappe = s.getByRole('region', { name: 'Mappe' });
  await mappe.getByRole('radio', { name: 'Nur erledigen' }).click();
  await mappe.getByRole('button', { name: 'Erledigt' }).click();
  await s.waitForURL(new RegExp(`/${zweiter}/uebernehmen$`));
  await s.getByRole('heading', { name: 'Rechnung Gärtnerei Beispiel 2032', level: 2 }).waitFor();
  await s.getByRole('region', { name: 'Dokument' }).getByRole('img', { name: 'Seite 1 von 1' }).waitFor();
  await mappe.getByRole('group', { name: 'Vorschläge' }).getByRole('button', { name: 'Rechnung', pressed: true }).waitFor();
  freigeben();
  await s.unrouteAll({ behavior: 'wait' });
});

rauchtest('Neue Post: Suche und Fragen kennen den offenen Brief, auch nach dem Blättern (#2404)', { als: LENA }, async (s) => {
  const cookie = await sitzung(LENA);
  const erster = await brief('Schreiben Muster Alpha 2041', cookie);
  const zweiter = await brief('Schreiben Muster Beta 2042', cookie);
  const np = (await api('GET', '/api/sichten/rahmen', { cookie })).daten.neuePost;
  const gefragt = [];
  await mitFragen(s);
  await s.route('**/api/fragen', async (r) => {
    if (r.request().method() !== 'POST') return r.fallback();
    gefragt.push(r.request().postDataJSON().bereich ?? null);
    const zeilen = [
      { art: 'ausschnitte', ausschnitte: [], mappen: 0 },
      { art: 'fertig', text: `Antwort ${gefragt.length}`, quellen: [], ms: 1 },
    ];
    await r.fulfill({ contentType: 'application/x-ndjson', body: zeilen.map((z) => JSON.stringify(z) + '\n').join('') });
  });
  await s.goto(BASIS + `/ablage/${np}/${erster}/uebernehmen`);
  await s.getByRole('heading', { name: 'Schreiben Muster Alpha 2041', level: 2 }).waitFor();
  const feld = s.getByRole('banner').getByRole('searchbox', { name: 'Neue Post durchsuchen' });
  await feld.waitFor();

  await s.getByRole('button', { name: /^Assistent öffnen/ }).click();
  const assistent = s.getByRole('dialog', { name: 'Assistent' });
  await assistent.getByRole('radio', { name: /^Fragen/ }).click();
  const frage = async () => {
    const nr = gefragt.length + 1;
    await assistent.getByRole('textbox', { name: 'Frag deine Ablage' }).fill('Worum geht es?');
    await assistent.getByRole('button', { name: 'Fragen', exact: true }).click();
    await assistent.getByText(`Antwort ${nr}`).waitFor();
  };
  const nurHier = assistent.getByRole('radio', { name: 'Nur in dieser Post' });
  assert.ok(await nurHier.isChecked(), '„Nur in dieser Post“ ist vorgewählt');
  await frage();
  await assistent.getByRole('radio', { name: 'Ganze Ablage' }).click();
  await frage();
  await s.getByRole('button', { name: 'Nächste Post' }).click();
  await s.waitForURL(new RegExp(`/${zweiter}/uebernehmen$`));
  await s.getByRole('heading', { name: 'Schreiben Muster Beta 2042', level: 2 }).waitFor();
  assert.ok(await nurHier.isChecked(), 'nach dem Blättern gilt wieder „nur hier“');
  await frage();
  assert.deepEqual(gefragt, [{ art: 'mappe', id: erster }, null, { art: 'mappe', id: zweiter }]);

  // Suche: Enter öffnet die Liste „Neue Post“ mit dem Suchtext.
  await feld.fill('Muster Alpha');
  await feld.press('Enter');
  await s.waitForURL(new RegExp(`/ablage/${np}$`));
  assert.equal(await feld.inputValue(), 'Muster Alpha');
  const liste = s.getByRole('region', { name: 'Mappen' });
  await liste.getByText('1 Treffer', { exact: true }).waitFor();
  await liste.locator(`a[href*="${erster}"]`).first().waitFor();
});
