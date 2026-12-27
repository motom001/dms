// Reihenfolge im Gesamtlauf (#1775): 396
/**
 * Rauchtests: Name in der Mappe beim Zuordnen (#2598) – Vorschlag statt Scannername, behalten, ändern, zuordnen.
 * Allein starten (frisch gestartetes Ablago, siehe rauchtest.mjs): node web/rauchtest/bereiche/dokumentname.mjs [fehlerordner]
 */
import assert from 'node:assert/strict';
import '../einrichtung.mjs';
import { api, BASIS, beispielPdf, LENA, rauchtest, sitzung } from '../hilfen.mjs';
import { axePruefen } from '../muster.mjs';

/** Ein Brief mit Datum und Betreffzeile, wie ihn ein Scanner ablegt. */
const SCAN_BRIEF = [
  'Stadtwerke Musterstadt GmbH, Werkstr. 1, 12345 Musterstadt',
  'Musterstadt, 02.03.2026',
  '',
  'Ihre Jahresabrechnung Strom 2025',
  '',
  'Sehr geehrte Frau Muster,',
  'anbei erhalten Sie Ihre Rechnung.',
].join('\n');

/** Post mit einem Dokument, das noch den Namen des Scanners trägt; öffnet sie auf der Seite „Dokument übernehmen“. */
async function gescanntePost(s, betreff, name) {
  const cookie = await sitzung(LENA);
  const post = (await api('POST', '/api/post', { cookie, body: { betreff } })).daten;
  await api('POST', `/api/mappen/${post.id}/dokumente?register=dokumente&name=${name}&typ=application/pdf`, {
    cookie,
    body: beispielPdf(SCAN_BRIEF),
    roh: true,
  });
  await s.goto(BASIS + `/ablage/eingang/${post.id}/uebernehmen`);
  return { cookie, dokument: s.getByRole('region', { name: 'Dokument' }) };
}

rauchtest('Dokument übernehmen: passender Name statt Scannername (#2598)', { als: LENA }, async (s) => {
  const { cookie, dokument } = await gescanntePost(s, 'Scan Stadtwerke', 'Scan_0001.pdf');
  const feld = dokument.getByLabel('Name in der Mappe');
  const vorschlag = '2026-03-02 Jahresabrechnung Strom 2025';
  await dokument.getByText('Vorschlag aus dem Dokument, bisher „Scan_0001.pdf“.').waitFor();
  assert.equal(await feld.inputValue(), vorschlag);
  assert.deepEqual(await axePruefen(s, ['.ue-mitte']), []);
  // Behalten und wieder nehmen.
  await dokument.getByRole('button', { name: 'Bisherigen Namen behalten' }).click();
  assert.equal(await feld.inputValue(), 'Scan_0001');
  await dokument.getByRole('button', { name: `Vorschlag nehmen: ${vorschlag}` }).click();
  assert.equal(await feld.inputValue(), vorschlag);
  // „Nur erledigen“ ordnet nichts zu: Dann steht dort kein Name.
  const mappe = s.getByRole('region', { name: 'Mappe' });
  await mappe.getByRole('radio', { name: 'Nur erledigen' }).check({ force: true });
  await feld.waitFor({ state: 'detached' });
  await mappe.getByRole('radio', { name: 'Vorhandene Mappe' }).check({ force: true });
  await feld.fill('Strom 2025');
  // In eine vorhandene Mappe legen: Dort heißt das Dokument wie eingetragen.
  await mappe.getByRole('combobox', { name: 'Mappe suchen …' }).fill('Stromvertrag');
  await mappe.getByRole('option', { name: 'Stromvertrag Wohnung' }).click();
  const [antwort] = await Promise.all([
    s.waitForResponse((r) => r.url().endsWith('/zuordnen')),
    mappe.getByRole('button', { name: 'Zu „Stromvertrag Wohnung“ legen' }).click(),
  ]);
  const { ziel } = await antwort.json();
  const { dokumente } = (await api('GET', `/api/mappen/${ziel.id}`, { cookie })).daten;
  const dok = dokumente.find((x) => x.nameOriginal === 'Scan_0001.pdf');
  assert.equal(dok?.name, 'Strom 2025.pdf');
});
