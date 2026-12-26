// Reihenfolge im Gesamtlauf (#1775): 419
/**
 * Rauchtests: neues Postfach mit Hilfe (#2495) in Werkbank → Postfächer – Adresse, Passwort mit den Schritten des
 * Anbieters, „Welche E-Mails darf ich holen?“, Probe und Speichern; Outlook.com mit offenem Hinweis. Server-Suche, Probe
 * und Speichern sind nachgestellt: Es geht nichts ins Netz.
 * Allein starten (frisch gestartetes Ablago, siehe rauchtest.mjs): node web/rauchtest/bereiche/werkbank-postfach-hilfe.mjs [fehlerordner] [musterordner]
 */
import assert from 'node:assert/strict';
import '../einrichtung.mjs';
import { BASIS, LENA, rauchtest, schemaWechseln, verwalten, WERKBANK_BEREICHE } from '../hilfen.mjs';
import { axePruefen, tippflaechenPruefen } from '../muster.mjs';

const PROBE = {
  ok: true,
  anzahl: 12,
  mails: [
    { betreff: 'Ihre Rechnung für November', absender: 'Stadtwerke', datum: '2026-11-20T08:15:00.000Z' },
    { betreff: 'Kontoauszug 11/2026', absender: 'Musterbank', datum: '2026-11-18T06:00:00.000Z' },
  ],
};

/** Seite öffnen; `gesendet` sammelt, was die Seite an Probe, Suche und Speichern schickt. */
async function oeffnen(s, { passt = false } = {}) {
  const gesendet = { probe: [], finden: [], neu: [] };
  await s.route('**/api/werkbank/postfaecher/versandpasswort', (r) => r.fulfill({ json: { passt } }));
  await s.route('**/api/werkbank/postfaecher/probe', async (r) => {
    gesendet.probe.push(r.request().postDataJSON());
    await r.fulfill({ json: PROBE });
  });
  await s.route('**/api/werkbank/postfaecher/finden', async (r) => {
    gesendet.finden.push(r.request().postDataJSON());
    await r.fulfill({
      json: {
        domain: 'example.org',
        gefragt: ['DNS von example.org'],
        fund: {
          host: 'imap.example.net',
          port: 993,
          verbindung: 'ssl',
          quelle: 'hoster',
          anbieter: null,
          benutzer: 'adresse',
          bei: 'example.net',
        },
        probe: { ok: true, meldung: 'Der Server antwortet auf Port 993, verschlüsselt und bereit zum Abholen.' },
      },
    });
  });
  await s.route('**/api/werkbank/postfaecher', async (r) => {
    if (r.request().method() !== 'POST') return r.fallback();
    gesendet.neu.push(r.request().postDataJSON());
    await r.fulfill({ status: 422, json: { fehler: 'Nur nachgestellt.' } });
  });
  await s.goto(BASIS + '/ablage/start');
  await verwalten(s);
  await s.goto(BASIS + '/werkbank/postfaecher/neu');
  await s.locator('#pf-adresse').waitFor();
  return gesendet;
}

async function adresse(s, a) {
  await s.locator('#pf-adresse').fill(a);
  await s.keyboard.press('Tab');
}

rauchtest(
  'Postfach mit Hilfe: GMX aus der Liste, Schritte zum Passwort, Ordner „Ablago“ vorausgewählt, Probe, Speichern (#2495)',
  { als: LENA, timeout: 90_000, erwartet: [{ status: 422, pfad: /^\/api\/werkbank\/postfaecher$/ }] },
  async (s) => {
    const gesendet = await oeffnen(s);
    assert.equal(await s.locator('#pf-passwort').count(), 0, 'Passwort erst nach dem Server');
    await adresse(s, 'lena@gmx.de');
    await s.getByText('So kommst du bei GMX zum richtigen Passwort:').waitFor();
    await s.getByText('imap.gmx.net:993').waitFor();
    assert.equal(gesendet.finden.length, 0, 'aus der Liste, ohne Netz');
    assert.ok(await s.getByRole('radio', { name: /Nur aus dem Ordner „Ablago“/ }).isChecked());

    await s.locator('#pf-passwort').fill('nur-fuer-rauchtest');
    await s.getByRole('button', { name: 'Zeigen, was ich holen würde' }).click();
    await s.getByText('12 E-Mails würde ich jetzt holen:').waitFor();
    await s.getByText('und 10 weitere').waitFor();
    const { server, ordner, nachher, ordnerAnlegen, benutzer } = gesendet.probe[0];
    assert.deepEqual([server, benutzer, ordner, nachher], ['imap.gmx.net', 'lena@gmx.de', 'Ablago', 'gelesen']);
    assert.equal(ordnerAnlegen, true);

    const funde = [];
    for (const schema of ['dark', 'light']) {
      await schemaWechseln(s, schema);
      for (const v of await axePruefen(s, WERKBANK_BEREICHE)) funde.push(`Postfach mit Hilfe (${schema}): ${v}`);
    }
    assert.deepEqual(funde, [], `axe meldet Verstöße:\n${funde.join('\n')}`);

    // Nur bestimmte Absender: Ohne Absender geht nichts hinaus, danach nur, was ab heute ankommt.
    await s.getByRole('radio', { name: /Nur von bestimmten Absendern/ }).check();
    assert.equal(await s.getByText('12 E-Mails würde ich jetzt holen:').count(), 0, 'Probe gilt nicht mehr');
    await s.getByRole('button', { name: 'Postfach anlegen' }).click();
    await s.getByText('Trag noch ein, von welchen Absendern ich E-Mails holen darf.').first().waitFor();
    assert.equal(gesendet.neu.length, 0);
    await s.locator('#pf-absender').fill('stadtwerke.example');
    await s.getByRole('button', { name: 'Postfach anlegen' }).click();
    await s.getByText('Nur nachgestellt.').waitFor();
    const neu = gesendet.neu[0];
    assert.deepEqual([neu.ordner, neu.absender, neu.nachher, neu.name], ['INBOX', 'stadtwerke.example', 'gelesen', 'lena@gmx.de']);
    assert.match(neu.seit, /^\d{4}-\d{2}-\d{2}$/);
  },
);

rauchtest('Postfach mit Hilfe: eigene Domain erst fragen, Fund bestätigen, zu den Feldern wechseln (#2495)', { als: LENA }, async (s) => {
  const gesendet = await oeffnen(s);
  await adresse(s, 'lena@example.org');
  await s.getByText('Darf ich bei deinem Anbieter nachfragen?').waitFor();
  assert.equal(gesendet.finden.length, 0, 'ohne Ja keine Suche');
  await s.getByRole('button', { name: 'Ja, frag nach' }).click();
  await s.getByText('Dein Postfach liegt anscheinend bei example.net. Stimmt das?').waitFor();
  await s.getByText('Der Server antwortet auf Port 993').waitFor();
  assert.equal(await s.locator('#pf-passwort').count(), 0, 'Passwort erst nach der Bestätigung');
  await s.getByRole('button', { name: 'Ja, übernehmen' }).click();
  await s.locator('#pf-passwort').waitFor();

  await s.getByRole('radio', { name: 'Ja, ich trage sie ein' }).click();
  await s.locator('#pf-server').waitFor();
  assert.equal(await s.locator('#pf-server').inputValue(), 'imap.example.net');
  assert.equal(await s.locator('#pf-ordner').inputValue(), 'Ablago', 'die Auswahl kommt mit');
});

rauchtest('Postfach mit Hilfe: gleiche Adresse wie beim Versand nimmt das Passwort mit (#2535)', { als: LENA }, async (s) => {
  const gesendet = await oeffnen(s, { passt: true });
  await adresse(s, 'lena@gmx.de');
  const haken = s.locator('#pf-versandpasswort');
  await haken.waitFor();
  assert.ok(await haken.isChecked());
  assert.equal(await s.locator('#pf-passwort').count(), 0, 'kein Passwort nötig');
  await s.getByRole('button', { name: 'Zeigen, was ich holen würde' }).click();
  await s.getByText('12 E-Mails würde ich jetzt holen:').waitFor();
  assert.deepEqual([gesendet.probe[0].passwortVomVersand, gesendet.probe[0].passwort], [true, '']);
  assert.deepEqual(await axePruefen(s, WERKBANK_BEREICHE), []);

  await haken.uncheck();
  await s.locator('#pf-passwort').fill('ein-anderes');
  await s.getByRole('button', { name: 'Zeigen, was ich holen würde' }).click();
  await s.getByText('12 E-Mails würde ich jetzt holen:').waitFor();
  assert.deepEqual([gesendet.probe[1].passwortVomVersand, gesendet.probe[1].passwort], [undefined, 'ein-anderes']);
});

rauchtest('Postfach mit Hilfe am Handy: Outlook.com offen erklärt, alles tippbar (#2495)', { als: LENA, handy: true }, async (s) => {
  await oeffnen(s);
  await adresse(s, 'lena@outlook.de');
  await s.getByText('Bei Outlook.com reicht ein Passwort leider nicht.').waitFor();
  assert.equal(await s.locator('#pf-passwort').count(), 0);
  await adresse(s, 'lena@gmail.com');
  await s.getByText('So kommst du bei Gmail zum richtigen Passwort:').waitFor();
  assert.deepEqual(await tippflaechenPruefen(s, WERKBANK_BEREICHE), []);
  await adresse(s, 'lena@outlook.de');
  await s.getByRole('button', { name: 'Mit App-Registrierung weiter' }).click();
  // Neu ist alles offen. Ein Klick auf „Alle aufklappen“ träfe den Knopf, wenn er gerade „Alle zuklappen“ heißt.
  await s.locator('#pf-server').waitFor();
  assert.equal(await s.locator('#pf-server').inputValue(), 'outlook.office365.com');
});
