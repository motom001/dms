// Reihenfolge im Gesamtlauf (#1775): 232
/**
 * Rauchtests: Mailserver finden (#2500) in Werkbank → E-Mail und Adresse – erst fragen, dann suchen, den Fund bestätigen
 * lassen und erst danach das Passwort; bei „Auch im Netz“ sucht Ablago gleich. Die Antworten der Suche sind nachgestellt,
 * es geht nichts ins Netz und gespeichert wird nichts.
 * Allein starten (frisch gestartetes Ablago, siehe rauchtest.mjs): node web/rauchtest/bereiche/werkbank-mailserver.mjs [fehlerordner] [musterordner]
 */
import assert from 'node:assert/strict';
import '../einrichtung.mjs';
import { BASIS, LENA, rauchtest, schemaWechseln, verwalten, WERKBANK_BEREICHE } from '../hilfen.mjs';
import { axePruefen } from '../muster.mjs';

const FUND = {
  probe: { ok: true, meldung: 'Der Server antwortet auf Port 465, verschlüsselt und mit Anmeldung.' },
  domain: 'example.org',
  gefragt: ['DNS von example.org', 'autoconfig.example.org', 'example.org', 'autoconfig.example.net'],
  fund: {
    host: 'mx1.example.net',
    port: 465,
    verbindung: 'ssl',
    quelle: 'hoster',
    anbieter: null,
    benutzer: 'adresse',
    bei: 'example.net',
  },
};

/** Seite öffnen; `anfragen` sammelt, wonach Ablago gesucht hat. */
async function oeffnen(s, pakete) {
  const anfragen = [];
  await s.route('**/api/werkbank/betrieb/mail/finden', async (r) => {
    anfragen.push(r.request().postDataJSON());
    await r.fulfill({ json: FUND });
  });
  await s.route('**/api/werkbank/darf', async (r) => {
    if (r.request().method() !== 'GET') return r.continue();
    const antwort = await r.fetch();
    await r.fulfill({ response: antwort, json: { ...(await antwort.json()), pakete } });
  });
  await s.goto(BASIS + '/ablage/start');
  await verwalten(s);
  await s.goto(BASIS + '/werkbank/betrieb');
  const mail = s.locator('#mail');
  await mail.getByText('Kennst du die technischen Daten deines Postfachs?').waitFor();
  return { mail, anfragen };
}
const passwort = (mail) => mail.locator('#mail-passwort');

rauchtest(
  'Mailserver finden: erst fragen, Fund bestätigen, dann das Passwort; axe hell und dunkel (#2500)',
  { als: LENA, timeout: 90_000 },
  async (s) => {
    const { mail, anfragen } = await oeffnen(s, 'lokal');
    await mail.getByText('Darf ich bei deinem Anbieter nachfragen?').waitFor();
    await mail.locator('#mail-adresse').focus();
    await s.keyboard.press('Tab');
    assert.equal(anfragen.length, 0, 'ohne Ja keine Suche');
    assert.equal(await passwort(mail).count(), 0, 'Passwort erst nach dem Server');

    await mail.getByRole('button', { name: 'Ja, frag nach' }).click();
    await mail.getByText('Dein Postfach liegt anscheinend bei example.net. Stimmt das?').waitFor();
    await mail.getByText('Der Server antwortet auf Port 465').waitFor();
    assert.deepEqual(anfragen, [{ email: LENA.email, nachfragen: true, thunderbird: false }]);
    assert.equal(await passwort(mail).count(), 0, 'Passwort erst nach der Bestätigung');
    const funde = [];
    for (const schema of ['dark', 'light']) {
      await schemaWechseln(s, schema);
      for (const v of await axePruefen(s, WERKBANK_BEREICHE)) funde.push(`Mailserver (${schema}): ${v}`);
    }
    assert.deepEqual(funde, [], `axe meldet Verstöße:\n${funde.join('\n')}`);

    await mail.getByRole('button', { name: 'Ja, übernehmen' }).click();
    await passwort(mail).fill('nur-fuer-rauchtest');
    await mail.getByText('mx1.example.net:465').waitFor();

    // Andere Adresse: Der alte Server passt nicht mehr, also ist auch das Passwortfeld weg, bis der neue feststeht.
    await mail.locator('#mail-adresse').fill('lena@example.com');
    await s.keyboard.press('Tab');
    await mail.getByText('Darf ich bei deinem Anbieter nachfragen?').waitFor();
    assert.equal(await passwort(mail).count(), 0, 'kein Passwort für den alten Server');
    assert.equal(anfragen.length, 1, 'wieder erst fragen');
  },
);

rauchtest('Mailserver finden: selbst eintragen ohne Suche, „Auch im Netz“ sucht gleich (#2500)', { als: LENA }, async (s) => {
  const { mail, anfragen } = await oeffnen(s, 'netz');
  await mail.getByRole('button', { name: 'Server suchen' }).waitFor();
  assert.equal(anfragen.length, 0, 'beim Öffnen keine Suche');

  await mail.getByText('Ja, ich trage sie ein', { exact: true }).click();
  await passwort(mail).waitFor();
  await mail.getByLabel('Server', { exact: true }).waitFor();
  await mail.locator('#mail-adresse').fill('lena@example.com');
  await s.keyboard.press('Tab');
  assert.equal(anfragen.length, 0, 'selbst eintragen: keine Suche');

  await mail.getByText('Hilf mir dabei', { exact: true }).click();
  await mail.getByText('Dein Postfach liegt anscheinend bei example.net. Stimmt das?').waitFor();
  assert.equal(anfragen.length, 1, 'erlaubt: ohne Rückfrage gesucht');
});
