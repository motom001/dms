// Reihenfolge im Gesamtlauf (#1775): 418
/**
 * Rauchtests „Ergänzungen anbieten, wo sie fehlen“ (#2403): an der Mappe, am Brief und am Dokument, für Verwaltende und
 * Familienmitglieder, axe hell und dunkel, Handy. Im Rauchtest gibt es keinen Paketkatalog – was fehlt, liefert ein
 * umgeschriebener Abruf; welche Pakete Ablago nennt, prüft server/test/paketangebote.test.ts. Legt einen Mappentyp an.
 * Allein starten (frisch gestartetes Ablago, siehe rauchtest.mjs): node web/rauchtest/bereiche/paketangebote.mjs [fehlerordner]
 */
import assert from 'node:assert/strict';
import '../einrichtung.mjs';
import {
  api,
  BASIS,
  beispielPdf,
  JONAS,
  keineWaagerechteRolle,
  LENA,
  rauchtest,
  rundgaengeGesehen,
  schemaWechseln,
  sitzung,
} from '../hilfen.mjs';
import { axePruefen } from '../muster.mjs';

const ABRUF = 'Fahrzeuge – Abruf beim KBA';
let lage;
/** Einmal: Mappentyp „Probefahrzeug“ mit Mappe und TIFF-Bild, dazu ein Brief, der sich so nennt. */
async function vorbereiten() {
  if (lage) return lage;
  const cookie = await sitzung(LENA);
  await api('POST', '/api/konto/verwaltung', { cookie, body: { passwort: LENA.passwort } });
  const legeAn = async (pfad, body) => (await api('POST', pfad, { cookie, body })).daten;
  const typ = await legeAn('/api/typen', {
    name: 'Probefahrzeug',
    schluessel: 'probefahrzeug',
    titelVorlage: '{modell}',
    felder: [
      { key: 'modell', label: 'Modell', typ: 'text' },
      { key: 'fin', label: 'Fahrzeug-Identnummer', typ: 'text' },
      { key: 'bericht', label: 'Prüfbericht-Link', typ: 'text', erkennung: { art: 'code', muster: 'https://.+' } },
    ],
    register: [
      { key: 'allgemein', name: 'Allgemein', art: 'felder', felder: ['modell', 'fin', 'bericht'] },
      { key: 'dokumente', name: 'Dokumente', art: 'dokumente' },
    ],
  });
  const mappe = await legeAn('/api/mappen', { typId: typ.id, werte: { modell: 'Kombi Beispiel', fin: 'WVWZZZ1KZ0W000001' } });
  const leer = await legeAn('/api/mappen', { typId: typ.id, werte: { modell: 'Anhänger Beispiel' } });
  const lade = (id, name, art, body) =>
    api('POST', `/api/mappen/${id}/dokumente?register=dokumente&name=${encodeURIComponent(name)}&typ=${art}`, { cookie, body, roh: true });
  for (const n of [1, 2]) await lade(mappe.id, `Scan ${n}.tif`, 'image/tiff', Buffer.from(`II*\0\x08\0\0\0\0\0${n}`, 'latin1'));
  const brief = await legeAn('/api/post', { betreff: 'Probefahrzeug' });
  await lade(brief.id, 'Probefahrzeug.pdf', 'application/pdf', beispielPdf('Probefahrzeug\nModell: Kombi Beispiel'));
  lage = { typ, mappe, leer, brief };
  return lage;
}

/** Was Ablago aus dem Katalog kennt und hier fehlt; `ohne`: Pakete, die nicht mehr angeboten werden. */
async function mitAngeboten(s, typId, ohne = []) {
  const alle = [
    {
      ...{ paket: 'fahrzeuge.kba', name: ABRUF, netz: ['www.kba-online.de'] },
      typen: [{ typId, aktion: 'Technische Daten beim KBA abrufen', felder: ['fin'] }],
    },
    { paket: 'barcodes', name: 'Barcodes', netz: [], codes: true },
    { paket: 'bildformate', name: 'Bildformate', netz: [], umwandeln: ['image/tiff'] },
  ];
  await s.route(/\/api\/paketangebote$/, (r) => r.fulfill({ json: alle.filter((a) => !ohne.includes(a.paket)) }));
  const anfragen = [];
  await s.route(/\/api\/paketangebote\/(bitte|nicht-mehr)$/, (r) => {
    anfragen.push(r.request().postDataJSON());
    return r.fulfill({ json: [] });
  });
  return anfragen;
}
const angebot = (s) => s.getByRole('note').filter({ hasText: /mit der Ergänzung|mit dem Paket/ });

for (const [name, geraet] of [
  ['PC', {}],
  ['Handy', { handy: true }],
])
  rauchtest(
    `Ergänzung an der Mappe: was wohin geht, ansehen, nicht mehr anbieten – ${name}, axe (#2403)`,
    { als: LENA, ...geraet },
    async (s) => {
      const { typ, mappe, leer } = await vorbereiten();
      const anfragen = await mitAngeboten(s, typ.id);
      await s.goto(`${BASIS}/ablage/${typ.id}/${mappe.id}`);
      const a = angebot(s);
      await a.getByText(`„Technische Daten beim KBA abrufen“ geht mit der Ergänzung „${ABRUF}“.`, { exact: false }).waitFor();
      await a.getByText('Beim Abrufen gehen diese Angaben an www.kba-online.de: Fahrzeug-Identnummer.', { exact: false }).waitFor();
      assert.equal(await a.count(), 1, 'an der Mappe genau ein Angebot');
      assert.match(
        await a.getByRole('link', { name: 'Paket ansehen' }).getAttribute('href'),
        /\/werkbank\/pakete\?installieren=fahrzeuge\.kba&zurueck=%2Fablage%2F/,
      );
      if (name === 'Handy') await keineWaagerechteRolle(s);
      const funde = [];
      for (const schema of ['light', 'dark']) {
        await schemaWechseln(s, schema);
        for (const v of await axePruefen(s, ['[data-anker="ablage.paketangebot"]'])) funde.push(`${schema}: ${v}`);
      }
      assert.deepEqual(funde, [], `axe am Angebot:\n${funde.join('\n')}`);
      await a.getByRole('button', { name: 'Nicht mehr anbieten' }).click();
      await s.getByText(`Ablago bietet „${ABRUF}“ niemandem mehr an.`).waitFor();
      await s.getByRole('button', { name: 'Wieder anbieten' }).click();
      await a.getByRole('button', { name: 'Nicht mehr anbieten' }).waitFor();
      assert.deepEqual(anfragen, [
        { paket: 'fahrzeuge.kba', weg: true },
        { paket: 'fahrzeuge.kba', weg: false },
      ]);
      // Ohne Fahrzeug-Identnummer gibt es nichts abzurufen.
      await s.goto(`${BASIS}/ablage/${typ.id}/${leer.id}`);
      await s.getByRole('textbox', { name: 'Fahrzeug-Identnummer' }).waitFor();
      await s.waitForLoadState('networkidle');
      assert.equal(await a.count(), 0, 'ohne die Angabe kein Angebot');
    },
  );

rauchtest(
  'Ergänzung am Dokument ohne Vorschau: einmal je Liste, Familienmitglieder bitten darum (#2403)',
  { als: JONAS, erwartet: [{ status: 404, pfad: /\/vorschau$/ }] },
  async (s) => {
    const { typ, mappe } = await vorbereiten();
    await rundgaengeGesehen(await sitzung(JONAS));
    const anfragen = await mitAngeboten(s, typ.id, ['fahrzeuge.kba']);
    await s.goto(`${BASIS}/ablage/${typ.id}/${mappe.id}`);
    await s.getByRole('tab', { name: /^Dokumente/ }).click();
    const a = angebot(s);
    await a
      .getByText('TIFF-Dateien bekommen mit dem Paket „Bildformate“ eine Vorschau und lassen sich durchsuchen.', { exact: false })
      .waitFor();
    await a.getByText('Es arbeitet nur hier, nichts verlässt Ablago.', { exact: false }).waitFor();
    assert.equal(await a.count(), 1, 'zwei Bilder, ein Angebot');
    assert.equal(await a.getByRole('button', { name: 'Nicht mehr anbieten' }).count(), 0, 'nur für Verwaltende');
    await a.getByRole('button', { name: 'Verwaltende darum bitten' }).click();
    await a.getByRole('status').getByText('Gebeten', { exact: false }).waitFor();
    assert.deepEqual(anfragen, [{ paket: 'bildformate' }]);
  },
);

rauchtest('Ergänzung am Brief: Codes lesen für ein leeres Feld (#2403)', { als: LENA }, async (s) => {
  const { typ, brief } = await vorbereiten();
  await mitAngeboten(s, typ.id, ['fahrzeuge.kba']);
  await s.goto(`${BASIS}/ablage/eingang/${brief.id}`);
  await s.waitForURL(/\/uebernehmen$/);
  const a = angebot(s);
  await a
    .getByText('„Prüfbericht-Link“ kann Ablago mit dem Paket „Barcodes“ aus einem QR-Code oder Strichcode', { exact: false })
    .waitFor();
  assert.equal(await a.count(), 1);
});
