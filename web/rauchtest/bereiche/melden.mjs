// Reihenfolge im Gesamtlauf (#1775): 420
/**
 * Rauchtests „Melden an einer Stelle“ (#2494): Wunsch ohne technische Angaben, Bitte um ein Paket in eigenen Worten und
 * mit @, Meldungen in der Werkbank mit Filter, gebündelten Bitten und „Jetzt nicht“; axe hell und dunkel, Handy.
 * Im Rauchtest gibt es keinen Paketkatalog – seine Pakete und die Bitten liefern umgeschriebene Abrufe; was der Server
 * daraus macht, prüfen server/test/fehlermeldungen.test.ts und shared/test/anliegen.test.ts.
 * Allein starten (frisch gestartetes Ablago, siehe rauchtest.mjs): node web/rauchtest/bereiche/melden.mjs [fehlerordner]
 */
import assert from 'node:assert/strict';
import '../einrichtung.mjs';
import {
  api,
  BASIS,
  JONAS,
  keineWaagerechteRolle,
  LENA,
  rauchtest,
  rundgaengeGesehen,
  schemaWechseln,
  sitzung,
  verwalten,
} from '../hilfen.mjs';
import { axePruefen, tippflaechenPruefen } from '../muster.mjs';

const FAHRZEUGE = { id: 'fahrzeuge', name: 'Fahrzeuge', beschreibung: 'Auto, Motorrad und Anhänger mit HU-Termin und allen Rechnungen.' };
const PAKETE = [FAHRZEUGE, { id: 'haus', name: 'Haus', beschreibung: 'Zählerstände, Handwerker und Wartungen.', da: true }];

async function axe(s, wo) {
  const funde = [];
  for (const schema of ['light', 'dark']) {
    await schemaWechseln(s, schema);
    for (const v of await axePruefen(s, wo)) funde.push(`${schema}: ${v}`);
  }
  await schemaWechseln(s, 'light');
  assert.deepEqual(funde, [], `axe meldet Verstöße:\n${funde.join('\n')}`);
}

rauchtest('Melden: ein Wunsch geht ohne technische Angaben an die Verwaltung (#2494)', { als: JONAS }, async (s) => {
  await rundgaengeGesehen(await sitzung(JONAS));
  await s.goto(BASIS + '/profil/fehler-melden');
  await s.getByRole('radio', { name: 'Etwas klappt nicht' }).waitFor();
  await s.getByText('Technische Angaben ansehen').waitFor();
  await s.getByRole('radio', { name: 'Ich wünsche mir etwas' }).click();
  await s.getByRole('textbox', { name: 'Was wünschst du dir?' }).fill('Rauchtest: Die Schrift dürfte größer sein');
  assert.equal(await s.getByText('Technische Angaben ansehen').count(), 0);
  assert.equal(await s.getByLabel('Screenshots').count(), 0);
  const gesendet = s.waitForRequest((r) => r.method() === 'POST' && r.url().endsWith('/api/konto/fehlermeldung'));
  await s.getByRole('button', { name: 'Meldung senden' }).click();
  assert.deepEqual((await gesendet).postDataJSON(), { anlass: 'wunsch', text: 'Rauchtest: Die Schrift dürfte größer sein' });
  await s.getByText('Deine Meldung ist angekommen.').waitFor();
  const cookie = await sitzung(LENA);
  await api('POST', '/api/konto/verwaltung', { cookie, body: { passwort: LENA.passwort } });
  const liste = (await api('GET', '/api/werkbank/fehlermeldungen', { cookie })).daten;
  const m = liste.find((x) => x.text.startsWith('Rauchtest: Die Schrift'));
  assert.deepEqual([m.anlass, m.angaben, m.bilder], ['wunsch', {}, []]);
  await api('DELETE', `/api/werkbank/fehlermeldungen/${m.id}`, { cookie });
});

for (const [name, geraet] of [
  ['PC', {}],
  ['Handy', { handy: true }],
])
  rauchtest(`Melden: ein Paket in eigenen Worten und mit @ – ${name}, axe (#2494)`, { als: JONAS, ...geraet }, async (s) => {
    await rundgaengeGesehen(await sitzung(JONAS));
    const gesendet = [];
    await s.route(/\/api\/konto\/melden\/pakete$/, (r) => r.fulfill({ json: PAKETE }));
    await s.route(/\/api\/konto\/melden\/vorschlag$/, (r) =>
      r.fulfill({ json: { paket: r.request().postDataJSON().text.includes('Auto') ? FAHRZEUGE : null } }),
    );
    await s.route(/\/api\/konto\/fehlermeldung$/, (r) => {
      gesendet.push(r.request().postDataJSON());
      return r.fulfill({ status: 201, json: { id: 'x' } });
    });
    await s.goto(BASIS + '/profil/fehler-melden');
    await s.getByRole('radio', { name: 'Ich brauche ein Paket' }).click();
    const text = s.getByRole('textbox', { name: 'Wofür brauchst du es?' });
    const senden = s.getByRole('button', { name: 'Meldung senden' });
    assert.ok(await senden.isDisabled(), 'ohne Text und Paket gesperrt');
    await text.fill('Ich möchte die Papiere vom Auto ablegen');
    const frage = s.getByText('Meinst du das Paket Fahrzeuge?');
    await frage.waitFor();
    await axe(s, ['.kontofenster']);
    if (name === 'Handy') {
      await keineWaagerechteRolle(s);
      const klein = await tippflaechenPruefen(s, '.konto-formular');
      assert.deepEqual(klein, [], `zu klein zum Tippen:\n${klein.join('\n')}`);
    }
    await s.getByRole('button', { name: 'Ja, das meine ich' }).click();
    await s.getByText('Paket „Fahrzeuge“', { exact: true }).waitFor();
    assert.equal(await frage.count(), 0);
    await senden.click();
    await s.getByText('Deine Meldung ist angekommen.').waitFor();

    // Mit @: auswählen mit der Tastatur; ein installiertes Paket sagt es gleich.
    await s.getByRole('button', { name: 'Noch eine Meldung' }).click();
    await text.click();
    await text.pressSequentially('Bitte @fah');
    const auswahl = s.getByRole('listbox', { name: 'Paket auswählen' });
    await auswahl.getByRole('option', { name: /^Fahrzeuge/ }).waitFor();
    assert.equal(await auswahl.getByRole('option').count(), 1);
    await s.keyboard.press('Enter');
    await s.getByText('Paket „Fahrzeuge“', { exact: true }).waitFor();
    assert.equal(await text.inputValue(), 'Bitte Fahrzeuge ');
    await senden.click();
    await s.getByText('Deine Meldung ist angekommen.').waitFor();
    assert.deepEqual(gesendet, [
      { anlass: 'paket', text: 'Ich möchte die Papiere vom Auto ablegen', paket: 'fahrzeuge' },
      { anlass: 'paket', text: 'Bitte Fahrzeuge ', paket: 'fahrzeuge' },
    ]);
    await s.getByRole('button', { name: 'Noch eine Meldung' }).click();
    await text.click();
    await text.pressSequentially('@Haus');
    // Esc schließt nur die Auswahl, nicht „Mein Konto“.
    await auswahl.waitFor();
    await s.keyboard.press('Escape');
    await auswahl.waitFor({ state: 'detached' });
    await text.pressSequentially('n');
    await s.keyboard.press('Backspace');
    await auswahl.getByRole('option', { name: /schon da/ }).click();
    await s.getByText('„Haus“ ist schon installiert.').waitFor();
  });

rauchtest('Werkbank: Meldungen nach Anlass, Bitten um ein Paket zusammen, „Jetzt nicht“ mit Satz (#2494)', { als: LENA }, async (s) => {
  const jonas = (await api('GET', '/api/konto/status', { cookie: await sitzung(JONAS) })).daten.benutzer.id;
  const leer = { angaben: {}, bilder: [], erledigt: null, erledigtVon: null, ausgang: null, antwort: null, paket: null, benutzerId: jonas };
  const paket = { id: 'fahrzeuge', name: 'Fahrzeuge' };
  const meldungen = [
    { ...leer, id: 'b1', anlass: 'paket', erstellt: '2026-12-02T09:00:00.000Z', text: 'Für die Papiere vom Auto', paket },
    {
      ...leer,
      id: 'b2',
      anlass: 'paket',
      erstellt: '2026-12-01T09:00:00.000Z',
      text: '',
      paket: { ...paket, typName: 'Hauptuntersuchung' },
    },
    { ...leer, id: 'f1', anlass: 'fehler', erstellt: '2026-11-30T09:00:00.000Z', text: 'Knopf geht nicht', angaben: { Seite: 'Start' } },
    { ...leer, id: 'w1', anlass: 'wunsch', erstellt: '2026-11-29T09:00:00.000Z', text: 'Größere Schrift' },
  ];
  let antwort;
  await s.route(/\/api\/werkbank\/fehlermeldungen(\/[^?]+)?(\?.*)?$/, (r) => {
    const [, id, tun] = /fehlermeldungen(?:\/(\w+))?(?:\/([\w-]+))?/.exec(r.request().url());
    if (tun === 'jetzt-nicht') {
      antwort = r.request().postDataJSON().antwort;
      for (const m of meldungen.filter((x) => x.anlass === 'paket'))
        Object.assign(m, { erledigt: '2026-12-03T09:00:00.000Z', ausgang: 'nicht', antwort });
    }
    if (id) return r.fulfill({ json: meldungen.find((m) => m.id === id) });
    return r.fulfill({ json: meldungen.filter((m) => !!m.erledigt === r.request().url().includes('erledigt')) });
  });
  await s.goto(BASIS + '/ablage/start');
  await verwalten(s);
  await s.goto(BASIS + '/werkbank/fehlermeldungen');
  const elemente = s.locator('.spalte.liste');
  await elemente.getByRole('link', { name: /^Paket „Fahrzeuge“/ }).waitFor();
  assert.equal(await elemente.locator('.eintrag').count(), 3, 'zwei Bitten um dasselbe Paket sind ein Eintrag');
  await elemente.getByRole('radio', { name: 'Wünsche' }).click();
  assert.equal(await elemente.locator('.eintrag').count(), 1);
  await elemente.getByRole('radio', { name: 'Alle' }).click();
  await elemente.getByRole('link', { name: /^Paket „Fahrzeuge“/ }).click();
  await s.getByText('Für die Papiere vom Auto').waitFor();
  await s.getByText('Ein Brief in „Neue Post“ sieht aus wie „Hauptuntersuchung“ aus diesem Paket.').waitFor();
  assert.equal(await s.getByText('Technische Angaben').count(), 0);
  assert.equal(await s.getByRole('link', { name: 'Paket ansehen' }).getAttribute('href'), '/werkbank/pakete?installieren=fahrzeuge');
  await axe(s, ['.spalte']);
  await s.getByRole('textbox', { name: /^Ein Satz dazu/ }).fill('Erst nach dem Umzug.');
  await s.getByRole('button', { name: 'Jetzt nicht' }).click();
  await s.getByRole('heading', { name: 'Deine Antwort' }).waitFor();
  assert.equal(antwort, 'Erst nach dem Umzug.');
  await elemente.getByRole('link', { name: /^Paket „Fahrzeuge“/ }).waitFor({ state: 'detached' });
});
