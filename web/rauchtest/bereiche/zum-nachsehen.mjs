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
import { api, BASIS, keineWaagerechteRolle, LENA, rauchtest, schemaWechseln, sitzung, TABLET_HOCH } from '../hilfen.mjs';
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
    for (const knopf of ['Passt', 'Rückgängig']) await eintrag.getByRole('button', { name: knopf, exact: true }).waitFor();
    assert.equal(await eintrag.getByRole('button', { name: /Hilfe/ }).count(), 0, 'Hilfe nur in der Überschrift (#2392)');
    if (name === 'Handy') await keineWaagerechteRolle(s);
    const funde = [];
    for (const schema of ['light', 'dark']) {
      await schemaWechseln(s, schema);
      for (const v of await axePruefen(s, ['.spalte.liste'])) funde.push(`${schema}: ${v}`);
    }
    assert.deepEqual(funde, [], `axe an „Zum Nachsehen“:\n${funde.join('\n')}`);
    await eintrag.getByRole('button', { name: 'Passt', exact: true }).click();
    await eintrag.locator('[data-etikett="gut"]').filter({ hasText: 'Passt' }).waitFor();
    assert.equal(await eintrag.getByRole('button', { name: 'Passt', exact: true }).count(), 0, 'erledigt: kein „Passt“ mehr');
    await eintrag.getByRole('button', { name: 'Rückgängig', exact: true }).waitFor();
  });

// #2389: Ein Paket, das Ablago für einen Brief installiert hat, bestätigt man nur; entfernen geht in der Werkbank.
rauchtest('Zum Nachsehen: installiertes Paket ohne „Rückgängig“ (#2389)', { als: LENA }, async (s) => {
  const e = {
    ...EINTRAG,
    ...{ art: 'paket', mappe: 'p-rauchtest', titel: 'Prüfbericht vom Prüfzentrum', felder: [], labels: {}, texte: {} },
    grund: '„Fahrzeuge – Abruf beim KBA“ installiert: gebraucht für „Hauptuntersuchung“',
  };
  await s.route(/\/api\/nachsehen\/anzahl$/, (r) => r.fulfill({ json: { offen: 1 } }));
  await s.route(/\/api\/nachsehen(\?.*)?$/, (r) => r.fulfill({ json: [e] }));
  await s.goto(BASIS + '/ablage/nachsehen');
  const eintrag = s.getByRole('listitem').filter({ hasText: 'Paket installiert' });
  await eintrag.getByText('gebraucht für „Hauptuntersuchung“', { exact: false }).waitFor();
  await eintrag.getByRole('button', { name: 'Passt', exact: true }).waitFor();
  assert.equal(await eintrag.getByRole('button', { name: 'Rückgängig', exact: true }).count(), 0);
  assert.deepEqual(await axePruefen(s, ['.spalte.liste']), []);
});

// #2608: Dokumente, die Ablago passend benannt hat – alter und neuer Name, „Rückgängig“ in einem Klick.
rauchtest('Zum Nachsehen: benanntes Dokument mit altem und neuem Namen, „Rückgängig“ (#2608)', { als: LENA, handy: true }, async (s) => {
  let e = {
    ...EINTRAG,
    ...{ art: 'benannt', felder: [{ key: 'd-1', neu: '2026-03-02 Jahresabrechnung Strom.pdf', vorher: 'Scan_0001.pdf' }] },
    labels: { 'd-1': 'Scan_0001.pdf' },
    texte: { 'd-1': '2026-03-02 Jahresabrechnung Strom.pdf' },
    grund: 'Der Name kam vom Scanner oder Handy, der neue aus dem Dokument',
  };
  await s.route(/\/api\/nachsehen\/anzahl$/, (r) => r.fulfill({ json: { offen: 1 } }));
  await s.route(/\/api\/nachsehen(\?.*)?$/, (r) => r.fulfill({ json: [e] }));
  await s.route(/\/api\/nachsehen\/n-rauchtest\/rueckgaengig$/, (r) => {
    e = { ...e, rueckgaengig: { von: LENA.email, zeit: new Date().toISOString() } };
    return r.fulfill({ json: { eintrag: e } });
  });
  await s.goto(BASIS + '/ablage/nachsehen');
  const eintrag = s.getByRole('listitem').filter({ hasText: 'Dokument benannt' });
  await eintrag.getByText('2026-03-02 Jahresabrechnung Strom.pdf').waitFor();
  await eintrag.getByText('Scan_0001.pdf').waitFor();
  await keineWaagerechteRolle(s);
  assert.deepEqual(await axePruefen(s, ['.spalte.liste']), []);
  await eintrag.getByRole('button', { name: 'Rückgängig', exact: true }).click();
  await eintrag.getByText('Rückgängig gemacht').waitFor();
});

rauchtest('Zum Nachsehen: ohne Einträge kein Hinweis, die Liste sagt es in Worten (#1568)', { als: LENA }, async (s) => {
  await s.goto(BASIS + '/ablage/start');
  await s.getByRole('heading', { level: 1 }).waitFor();
  assert.equal(await s.locator('.nachsehen-hinweis').count(), 0);
  await s.goto(BASIS + '/ablage/nachsehen');
  await s.getByText('Hier ist nichts zum Nachsehen.').waitFor();
});

const LANG = 'Gemeinnützige Beispielgesellschaft für Wasser, Wärme und Verkehr Musterstadt an der Beispielau – Kundenbetreuung Nord';

/** Drei Einträge zu echter neuer Post: ein Klick darf nicht auf „Dokument übernehmen“ führen. */
async function mitMehreren(s, postId) {
  let bestaetigt = [];
  const felder = Array.from({ length: 30 }, (_, i) => ({ key: `f${i}`, neu: i === 1 ? LANG : `Wert ${i}` }));
  const alle = [1, 2, 3].map((i) => ({
    ...EINTRAG,
    id: `n-${i}`,
    zeit: `2026-12-0${i}T09:30:00.000Z`,
    mappe: i === 1 ? postId : `m-${i}`,
    post: postId,
    titel: `Stromvertrag ${i}`,
    felder,
    labels: Object.fromEntries(felder.map((f) => [f.key, `Feld ${f.key}`])),
    texte: Object.fromEntries(felder.map((f) => [f.key, f.neu])),
    ...(i === 1 ? { art: 'ausgefuellt', titel: 'Brief der Stadtwerke' } : {}),
  }));
  const offen = () => alle.filter((e) => !bestaetigt.includes(e.id) && e.id !== 'n-1');
  await s.route(/\/api\/nachsehen\/anzahl$/, (r) => r.fulfill({ json: { offen: offen().length } }));
  await s.route(/\/api\/nachsehen(\?.*)?$/, (r) =>
    r.fulfill({ json: r.request().url().includes('alles=1') ? [...alle].reverse() : offen().reverse() }),
  );
  await s.route(/\/api\/nachsehen\/passt$/, (r) => {
    bestaetigt = r.request().postDataJSON().ids;
    return r.fulfill({ json: { ids: bestaetigt } });
  });
  await s.route(/\/api\/nachsehen\/wieder-offen$/, (r) => {
    const ids = bestaetigt;
    bestaetigt = [];
    return r.fulfill({ json: { ids } });
  });
}

for (const [name, geraet] of [GERAETE[0], GERAETE[2]])
  rauchtest(
    `Zum Nachsehen: Liste bleibt offen, „Alles passt“ mit Rückweg, „Alles zeigen“ – ${name} (#2392)`,
    { als: LENA, ...geraet },
    async (s) => {
      const cookie = await sitzung(LENA);
      const post = (await api('POST', '/api/post', { cookie, body: { betreff: 'Brief der Stadtwerke' } })).daten.id;
      await mitMehreren(s, post);
      try {
        await s.goto(BASIS + '/ablage/nachsehen');
        const eintrag = s.locator('.nachsehen-eintrag').filter({ hasText: 'Stromvertrag 2' });
        const rumpf = s.locator('.listenrumpf.nachsehen');
        await eintrag.getByRole('link', { name: 'Brief der Stadtwerke' }).scrollIntoViewIfNeeded();
        const vorher = await rumpf.evaluate((x) => x.scrollTop);
        assert.ok(vorher > 0, 'die Liste ist gescrollt');
        await eintrag.getByRole('link', { name: 'Brief der Stadtwerke' }).click();
        await s.locator('.spalte.mappe').getByRole('heading', { level: 1 }).filter({ hasText: 'Brief der Stadtwerke' }).waitFor();
        assert.match(new URL(s.url()).pathname, /\/ablage\/nachsehen\/[^/]+$/, 'nicht auf „Dokument übernehmen“');
        if (name === 'PC') {
          await eintrag.getByText('Wert 3', { exact: true }).waitFor();
          assert.equal(await eintrag.getAttribute('aria-current'), 'true');
        } else {
          await s.getByRole('link', { name: 'Zur Liste' }).click();
          await eintrag.waitFor();
          assert.ok(Math.abs((await rumpf.evaluate((x) => x.scrollTop)) - vorher) < 5, 'wieder an derselben Stelle');
        }
        // Lange Werte in einer Zeile, mit „Ganz zeigen“ vollständig.
        const lang = eintrag.locator('dd', { hasText: LANG });
        const einzeilig = (await lang.boundingBox()).height;
        await eintrag.getByRole('button', { name: 'Ganz zeigen' }).click();
        await eintrag.getByRole('button', { name: 'Kürzer zeigen' }).waitFor();
        assert.ok((await lang.boundingBox()).height > einzeilig * 1.5, 'der ganze Wert ist zu sehen');
        await s.getByRole('button', { name: 'Alles passt (2)' }).click();
        await s.getByText('2 Einträge bestätigt.').waitFor();
        await s.getByText('Hier ist nichts zum Nachsehen.').waitFor();
        await s.getByRole('button', { name: 'Doch nicht' }).click();
        await eintrag.waitFor();
        // Nur Angaben am Brief: erst mit „Alles zeigen“, und dann nur ein Link.
        const brief = s.locator('.nachsehen-eintrag').filter({ hasText: 'Felder ausgefüllt' });
        assert.equal(await brief.count(), 0);
        await s.getByLabel('Alles zeigen').check();
        await brief.waitFor();
        assert.equal(await brief.getByRole('link').count(), 1);
      } finally {
        await api('DELETE', `/api/mappen/${post}?grund=nicht_noetig`, { cookie });
      }
    },
  );
