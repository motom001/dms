// Reihenfolge im Gesamtlauf (#1775): 25
/**
 * Rauchtests „Zum Nachsehen“ (#1568): Hinweis auf der Startseite, Eintrag in der Seitenleiste, Liste mit „Passt“ –
 * PC, iPad und Handy, hell und dunkel, axe. Die Einträge entstehen nur, wenn Ablago Post sicher erkennt (Pakete mit
 * Erkennung); darum liefert hier ein umgeschriebener Abruf einen Eintrag. Rückgängig und Bewerten im Server prüfen
 * die Tests in server/test/vorberechnung.test.ts und erkennung.test.ts.
 * Allein starten (frisch gestartetes Ablago, siehe rauchtest.mjs): node web/rauchtest/bereiche/zum-nachsehen.mjs [fehlerordner]
 */
import assert from 'node:assert/strict';
import '../einrichtung.mjs';
import { BASIS, keineWaagerechteRolle, LENA, rauchtest, schemaWechseln, TABLET_HOCH } from '../hilfen.mjs';
import { axePruefen } from '../muster.mjs';

const EINTRAG = {
  id: 'n-rauchtest',
  zeit: '2026-12-01T09:30:00.000Z',
  art: 'angelegt',
  mappe: 'm-rauchtest',
  post: 'p-rauchtest',
  felder: [
    { key: 'anbieter', neu: 'Stadtwerke Beispiel', exakt: true },
    { key: 'nr', neu: 'K-4711' },
  ],
  grund: 'Der Mappentyp „Vertrag“ war sicher erkannt, eine passende Mappe gab es noch nicht.',
  aufgabe: null,
  bewertung: null,
  rueckgaengig: null,
  titel: 'Stromvertrag',
  typId: 't-rauchtest',
  postTitel: 'Brief der Stadtwerke',
  labels: { anbieter: 'Anbieter', nr: 'Kundennummer' },
  texte: { anbieter: 'Stadtwerke Beispiel', nr: 'K-4711' },
  darf: true,
};

/** Ein offener Eintrag; „Passt“ erledigt ihn. */
async function mitEintrag(s) {
  let e = { ...EINTRAG };
  await s.route(/\/api\/nachsehen\/anzahl$/, (r) => r.fulfill({ json: { offen: e.bewertung || e.rueckgaengig ? 0 : 1 } }));
  await s.route(/\/api\/nachsehen(\?.*)?$/, (r) => r.fulfill({ json: [e] }));
  await s.route(/\/api\/nachsehen\/n-rauchtest\/bewertung$/, (r) => {
    const { wert } = r.request().postDataJSON();
    e = { ...e, bewertung: { wert, von: LENA.email, zeit: new Date().toISOString() } };
    return r.fulfill({ json: { eintrag: e } });
  });
}

const GERAETE = [
  ['PC', {}],
  ['iPad', { geraet: TABLET_HOCH }],
  ['Handy', { handy: true }],
];

for (const [name, geraet] of GERAETE)
  rauchtest(`Zum Nachsehen: Hinweis, Liste und „Passt“ – ${name}, hell und dunkel, axe (#1568)`, { als: LENA, ...geraet }, async (s) => {
    await mitEintrag(s);
    await s.goto(BASIS + '/ablage/start');
    const hinweis = s.locator('.nachsehen-hinweis');
    await hinweis.getByText('Ablago hat 1 Sache von sich aus erledigt.').waitFor();
    await hinweis.getByRole('link', { name: 'Zum Nachsehen ›' }).click();
    await s.waitForURL(/\/ablage\/nachsehen$/);
    await s.getByRole('heading', { name: 'Zum Nachsehen', level: 1 }).waitFor();
    const eintrag = s.getByRole('listitem').filter({ hasText: 'Mappe angelegt' });
    await eintrag.getByRole('link', { name: 'Stromvertrag' }).waitFor();
    await eintrag.getByText('Der Mappentyp „Vertrag“ war sicher erkannt', { exact: false }).waitFor();
    await eintrag.getByText('genau gelesen', { exact: false }).waitFor();
    for (const knopf of ['Passt', 'Falsch', 'Rückgängig']) await eintrag.getByRole('button', { name: knopf, exact: true }).waitFor();
    if (name === 'Handy') await keineWaagerechteRolle(s);
    const funde = [];
    for (const schema of ['light', 'dark']) {
      await schemaWechseln(s, schema);
      for (const v of await axePruefen(s, ['.spalte.liste'])) funde.push(`${schema}: ${v}`);
    }
    assert.deepEqual(funde, [], `axe an „Zum Nachsehen“:\n${funde.join('\n')}`);
    await eintrag.getByRole('button', { name: 'Passt', exact: true }).click();
    await eintrag.locator('[data-etikett="gut"]').filter({ hasText: 'Passt' }).waitFor();
    assert.equal(await eintrag.getByRole('button', { name: 'Rückgängig', exact: true }).count(), 0, 'erledigt: keine Knöpfe mehr');
  });

rauchtest('Zum Nachsehen: ohne Einträge kein Hinweis, die Liste sagt es in Worten (#1568)', { als: LENA }, async (s) => {
  await s.goto(BASIS + '/ablage/start');
  await s.getByRole('heading', { level: 1 }).waitFor();
  assert.equal(await s.locator('.nachsehen-hinweis').count(), 0);
  await s.goto(BASIS + '/ablage/nachsehen');
  await s.getByText('Hier ist nichts zum Nachsehen.').waitFor();
});
