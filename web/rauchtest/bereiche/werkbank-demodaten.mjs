// Reihenfolge im Gesamtlauf (#1775): 85
/**
 * Rauchtests: Werkbank → Demo-Daten (#1918, #2313): erst erklären, auf Klick abrufen, auswählen und laden.
 * Allein starten (frisch gestartetes Ablago, siehe rauchtest.mjs): node web/rauchtest/bereiche/werkbank-demodaten.mjs [fehlerordner] [musterordner]
 */
import assert from 'node:assert/strict';
import '../einrichtung.mjs';
import { BASIS, keineWaagerechteRolle, LENA, rauchtest, schemaWechseln, verwalten, WERKBANK_BEREICHE } from '../hilfen.mjs';
import { axePruefen, tippflaechenPruefen } from '../muster.mjs';

/**
 * Verzeichnis und Laden kommen hier aus dem Test (s.route) – der Rauchtest braucht kein Internet. Was der Server daraus
 * macht, prüft server/test/demodaten.laden.test.ts.
 */
const DEMO_EINTRAG = { formen: { pdf: 3 }, herkunft: '', sha256: '0'.repeat(64), groesse: 512000, dokumente: 3 };
const demo = (id, art, titel, pakete, mehr) => ({
  ...DEMO_EINTRAG,
  ...{ id, art, persona: id.split('-')[0], titel, beschreibung: '', datei: `${id}.zip`, pakete, ...mehr },
});
const DEMO_VERZEICHNIS = {
  format: 1,
  tag: 'demodaten-2026-12-17',
  erstellt: '2026-12-17T00:00:00Z',
  quelle: 'https://github.com/motom001/dms-grundlagen',
  lizenz: { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
  namensnennung: 'Demo-Daten',
  eintraege: [
    demo('lena', 'persona', 'Lena', ['basis', 'vertraege'], { beschreibung: 'Lena (38), Mietwohnung.', lebenslaeufe: ['lena-l1-handy'] }),
    demo('lena-l1-handy', 'lebenslauf', 'Lena: Handyvertrag', ['vertraege'], { untertitel: 'Vertrag, Rechnung, Kündigung' }),
    demo('jonas', 'persona', 'Jonas', ['basis'], { beschreibung: 'Jonas (16), nutzt fast nur das Handy.', lebenslaeufe: [] }),
  ],
};

async function demodatenOeffnen(s, { geladen = [], abgerufen = true } = {}) {
  const stand = {
    verzeichnis: abgerufen ? DEMO_VERZEICHNIS : null,
    fehler: null,
    geladen,
    installiert: ['basis'],
    paketBeispiele: 0,
    vonSelbst: false,
  };
  const abrufe = [];
  await s.route(/\/api\/werkbank\/demodaten(\?.*)?$/, (r) => {
    if (r.request().method() !== 'GET') return r.fallback();
    if (r.request().url().includes('abrufen')) {
      abrufe.push(r.request().url());
      stand.verzeichnis = DEMO_VERZEICHNIS;
    }
    return r.fulfill({ json: stand });
  });
  await s.route('**/api/werkbank/demodaten/plan', (r) =>
    r.fulfill({
      json: { eintraege: [], pakete: [{ id: 'vertraege', name: 'Verträge', fuer: [] }], nicht: [], rechteStand: 'stand-1' },
    }),
  );
  await s.goto(BASIS + '/ablage/start');
  await verwalten(s);
  await s.goto(BASIS + '/werkbank/demodaten');
  await s.getByRole('heading', { name: 'Demo-Daten', level: 1 }).waitFor();
  if (abgerufen) await s.getByRole('heading', { name: 'Auswählen', level: 2 }).waitFor();
  return { stand, abrufe };
}

rauchtest('Werkbank → Demo-Daten: erst erklären, ins Netz erst auf Klick (#2313)', { als: LENA }, async (s) => {
  const { abrufe } = await demodatenOeffnen(s, { abgerufen: false });
  const abrufen = s.getByRole('button', { name: 'Verfügbare Demo-Daten abrufen' });
  await abrufen.waitFor();
  await s.getByText(/Sieben erfundene Personas/).waitFor();
  const hilfe = s.getByRole('link', { name: /Demo-Daten vorher in der Hilfe ansehen/ });
  assert.equal(await hilfe.getAttribute('href'), 'https://help.ablago.app/demodaten/ausprobieren/');
  // Der Weg ohne Internet steht sichtbar auf der Seite.
  assert.ok(await s.locator('input[type=file]').first().isEnabled());
  assert.deepEqual(abrufe, [], 'Ohne Klick kein Abruf');
  assert.deepEqual(await axePruefen(s, WERKBANK_BEREICHE), []);
  await abrufen.click();
  await s.getByRole('heading', { name: 'Auswählen', level: 2 }).waitFor();
  assert.equal(abrufe.length, 1);
});

rauchtest('Werkbank → Demo-Daten: Persona wählen, Pakete vorher genannt, laden; axe hell und dunkel (#1918)', { als: LENA }, async (s) => {
  const { stand } = await demodatenOeffnen(s);
  const laden = s.getByRole('button', { name: 'Demo-Daten laden', exact: true });
  assert.equal(await laden.getAttribute('aria-disabled'), 'true', 'Ohne Auswahl ist „Laden“ gesperrt');
  // Lebensläufe aufklappen; die ganze Persona schließt sie ein.
  await s.getByRole('button', { name: '1 Lebenslauf' }).click();
  await s.getByRole('checkbox', { name: 'Handyvertrag' }).check();
  await s.getByRole('checkbox', { name: 'Lena', exact: true }).check();
  assert.ok(await s.getByRole('checkbox', { name: 'Handyvertrag' }).isDisabled(), 'In der Persona enthalten');
  await s.getByText('Dieses Paket kommt mit: Verträge.').waitFor();
  let gesendet = null;
  // Solange die Antwort aussteht, kommt der Stand vom Server (#2622).
  let weiter = () => {};
  const gesehen = new Promise((ok) => (weiter = ok));
  await s.route('**/api/werkbank/pakete/ablauf/fortschritt', (r) =>
    r.fulfill({
      json: gesendet && {
        ...{ lauf: gesendet.lauf, art: 'demodaten', laeuft: true, phase: 'unterlagen' },
        ...{ nr: 3, anzahl: 93, name: null, fertig: 2, von: 93, sekunden: 0 },
      },
    }),
  );
  await s.route('**/api/werkbank/demodaten/laden', async (r) => {
    gesendet = r.request().postDataJSON();
    await gesehen;
    stand.geladen = [{ id: 'lena', titel: 'Lena', tag: DEMO_VERZEICHNIS.tag, zeit: new Date().toISOString(), mappen: 12, post: 3 }];
    return r.fulfill({ json: { pakete: ['vertraege'], mappen: 12, post: 3, hinweise: [] } });
  });
  await laden.click();
  await s.getByText('Unterlage 3 von 93 wird abgelegt.').waitFor();
  assert.equal(await s.getByRole('progressbar', { name: 'Fortschritt der Installation' }).getAttribute('value'), '2');
  weiter();
  await s.getByText('12 Mappen und 3 Post geladen. 1 Paket kam mit.').waitFor();
  const { lauf, ...ohneLauf } = gesendet;
  assert.match(lauf, /^\w{24}$/);
  assert.deepEqual(ohneLauf, { ids: ['lena'], rechteStand: 'stand-1' }, 'Nur die Persona, mit dem Stand des gezeigten Plans');
  await s.getByRole('heading', { name: /^Geladen/, level: 2 }).waitFor();
  await s.getByRole('button', { name: 'Demo-Daten entfernen' }).waitFor();
  // Quelle und Lizenz an einer Stelle; die Beispiel-E-Mail liegt der Oberfläche bei.
  await s.getByText(/stehen unter CC BY 4.0/).waitFor();
  const eml = await s.request.get(BASIS + '/demodaten/beispiel-email.eml');
  assert.equal(eml.status(), 200);
  assert.match(await eml.text(), /^From: /);
  // Eigener Name in der Leiste; die Lasttest-Daten stehen nicht mehr in der Werkbank (#1919).
  const leiste = s.getByRole('complementary', { name: 'Bereiche' });
  await leiste.getByRole('link', { name: /^Demo-Daten/ }).waitFor();
  assert.equal(await leiste.getByRole('link', { name: /^Lasttest-Daten/ }).count(), 0);
  const funde = [];
  for (const schema of ['light', 'dark']) {
    await schemaWechseln(s, schema);
    for (const v of await axePruefen(s, WERKBANK_BEREICHE)) funde.push(`${schema}: ${v}`);
  }
  assert.deepEqual(funde, [], `axe meldet Verstöße:\n${funde.join('\n')}`);
});

rauchtest('Handy: Werkbank → Demo-Daten, Tippflächen (#1918)', { handy: true, als: LENA }, async (s) => {
  await demodatenOeffnen(s);
  await keineWaagerechteRolle(s);
  const zuKlein = await tippflaechenPruefen(s, WERKBANK_BEREICHE);
  assert.deepEqual(zuKlein, [], `Zu kleine Tippflächen:\n${zuKlein.join('\n')}`);
});

rauchtest('Neue Post: Hinweis auf Demo-Daten führt zum Entfernen (#2623)', { als: LENA }, async (s) => {
  const hinweis = s.getByRole('note').filter({ hasText: 'Hier liegen Demo-Daten' });
  let mit = false;
  // Beide Antworten sagen es; die mit den Zahlen kommt je nach Last vor oder nach der anderen.
  await s.route(/\/api\/sichten(\/rahmen)?$/, async (r) => {
    const antwort = await r.fetch();
    await r.fulfill({ response: antwort, json: { ...(await antwort.json()), demodaten: mit } });
  });
  const oeffnen = async () => {
    await s.goto(BASIS + '/ablage/start');
    const { neuePost } = await s.evaluate(() => fetch('/api/sichten/rahmen').then((r) => r.json()));
    await s.goto(BASIS + `/ablage/${neuePost}`);
    await s.getByRole('heading', { name: 'Neue Post' }).first().waitFor();
  };
  await oeffnen();
  assert.equal(await hinweis.count(), 0, 'Ohne Demo-Daten kein Hinweis');
  mit = true;
  await verwalten(s);
  await oeffnen();
  await hinweis.getByRole('link', { name: 'Demo-Daten entfernen' }).click();
  await s.waitForURL(/\/werkbank\/demodaten/);
});
