// Reihenfolge im Gesamtlauf (#1775): 415
/**
 * Rauchtests: Meine Geräte (#1922) und Thunderbird koppeln per Code (#1921) – so, wie Lena es erlebt: „Neues Gerät
 * verbinden“, Mailprogramm, drei Schritte, Code aus dem Gerät eingeben, erlauben; danach steht Thunderbird in der Liste,
 * schickt eine Mail in „Neue Post“ und lässt sich trennen. Das Gerät spielt hier die Schnittstelle.
 * Allein starten (frisch gestartetes Ablago, siehe rauchtest.mjs): node web/rauchtest/bereiche/meine-geraete.mjs [fehlerordner] [musterordner]
 */
import assert from 'node:assert/strict';
import '../einrichtung.mjs';
import { api, BASIS, LENA, MUSTERORDNER, rauchtest, sitzung } from '../hilfen.mjs';
import { axePruefen } from '../muster.mjs';

const EML = [
  'From: Stadtwerke Musterstadt <rechnung@example.org>',
  'Subject: Ihre Rechnung Dezember',
  'Date: Tue, 15 Dec 2026 09:00:00 +0100',
  'Content-Type: text/plain; charset=utf-8',
  '',
  'Hallo Lena, anbei die Rechnung.',
  '',
].join('\r\n');

/** Das Gerät: fragt ohne Anmeldung einen Code an. */
async function codeAnfragen(art = 'thunderbird') {
  const r = await fetch(`${BASIS}/api/v1/geraete/koppeln`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ art }),
  });
  assert.equal(r.status, 201);
  return r.json();
}

rauchtest('Meine Geräte: Thunderbird per Code verbinden, Mail einliefern, trennen (#1921, #1922)', { als: LENA }, async (s) => {
  await s.goto(`${BASIS}/profil/meine-geraete`);
  await s.getByRole('heading', { name: 'Meine Geräte' }).waitFor();
  await s.getByText('Noch nichts verbunden.').waitFor();
  assert.deepEqual(await axePruefen(s, ['.konto-formular']), []);
  if (process.env.ABLAGO_BILDER) await s.screenshot({ path: `${MUSTERORDNER}/meine-geraete-leer.png` });

  await s.getByRole('link', { name: 'Neues Gerät verbinden' }).click();
  await s.getByRole('heading', { name: 'Was möchtest du verbinden?' }).waitFor();
  assert.ok(await s.getByRole('link', { name: /Etwas anderes \/ für Fachleute/ }).isVisible());
  if (process.env.ABLAGO_BILDER) await s.screenshot({ path: `${MUSTERORDNER}/meine-geraete-was.png` });
  await s.getByRole('link', { name: /^Mailprogramm/ }).click();
  await s.getByRole('heading', { name: 'Thunderbird verbinden' }).waitFor();
  assert.ok(await s.getByRole('link', { name: 'Erweiterung herunterladen' }).isVisible());
  await s.getByRole('button', { name: 'Weiter' }).click();
  assert.equal(await s.getByLabel('Adresse deines Ablago').inputValue(), BASIS);
  await s.getByRole('button', { name: 'Weiter' }).click();

  const { code, abholen } = await codeAnfragen();
  await s.getByLabel('Code aus Thunderbird').fill(code.toLowerCase());
  await s.getByRole('button', { name: 'Weiter' }).click();
  await s.getByText(`Thunderbird möchte Post einliefern (Code ${code}). Erlauben?`).waitFor();
  await s.getByText('Hast du das gerade selbst gestartet?').waitFor();
  assert.deepEqual(await axePruefen(s, ['.konto-formular']), []);
  if (process.env.ABLAGO_BILDER) await s.screenshot({ path: `${MUSTERORDNER}/meine-geraete-erlauben.png` });
  await s.getByRole('button', { name: 'Erlauben' }).click();
  await s.getByText('Thunderbird ist verbunden.').waitFor();

  // Das Gerät holt seinen Schlüssel ab und liefert eine Mail ein.
  const abgeholt = await fetch(`${BASIS}/api/v1/geraete/koppeln/abholen`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ abholen }),
  });
  assert.equal(abgeholt.status, 200);
  const { schluessel } = await abgeholt.json();
  const mail = await fetch(`${BASIS}/api/v1/post/maildatei?name=Rechnung.eml`, {
    method: 'POST',
    headers: { authorization: `Bearer ${schluessel}`, 'content-type': 'application/octet-stream' },
    body: EML,
  });
  assert.equal(mail.status, 201);
  const mappen = await fetch(`${BASIS}/api/v1/mappen`, { headers: { authorization: `Bearer ${schluessel}` } });
  assert.equal(mappen.status, 403, 'Post einliefern liest keine Mappen');

  await s.getByRole('button', { name: 'Zu meinen Geräten' }).click();
  const zeile = s.locator('.sitzungsliste li', { hasText: 'Thunderbird' });
  await zeile.getByText(/Zuletzt benutzt/).waitFor();
  if (process.env.ABLAGO_BILDER) await s.screenshot({ path: `${MUSTERORDNER}/meine-geraete-liste.png` });
  await zeile.getByRole('button', { name: 'Trennen' }).click();
  await s.getByRole('alertdialog').getByRole('button', { name: 'Trennen' }).click();
  await s.getByText('Thunderbird ist getrennt.').waitFor();
  const danach = await fetch(`${BASIS}/api/v1/post/maildatei?name=x.eml`, {
    method: 'POST',
    headers: { authorization: `Bearer ${schluessel}`, 'content-type': 'application/octet-stream' },
    body: EML,
  });
  assert.equal(danach.status, 401, 'Trennen wirkt sofort');
});

rauchtest('Meine Geräte: iPhone mit QR-Code und Code verbinden (#2369)', { als: LENA }, async (s) => {
  await s.goto(`${BASIS}/profil/meine-geraete/verbinden`);
  await s.getByRole('link', { name: /^iPhone und iPad/ }).click();
  await s.getByRole('heading', { name: 'iPhone oder iPad verbinden' }).waitFor();
  assert.ok(await s.getByRole('link', { name: 'Anleitung zur App' }).isVisible());
  await s.getByRole('button', { name: 'Weiter' }).click();
  await s.getByRole('img', { name: 'QR-Code mit der Adresse deines Ablago' }).waitFor();
  const link = await s.getByRole('link', { name: 'App auf diesem Gerät öffnen' }).getAttribute('href');
  assert.equal(link, `ablago://verbinden?adresse=${encodeURIComponent(BASIS)}`);
  await s.waitForFunction(() => {
    const c = document.querySelector('.link-qr-bild canvas');
    return c instanceof HTMLCanvasElement && c.width > 190 && c.width === c.height;
  });
  assert.deepEqual(await axePruefen(s, ['.konto-formular']), []);
  if (process.env.ABLAGO_BILDER) await s.screenshot({ path: `${MUSTERORDNER}/meine-geraete-iphone-adresse.png` });
  await s.getByRole('button', { name: 'Weiter' }).click();
  const { code, abholen } = await codeAnfragen('iphone');
  await s.getByLabel('Code aus der App').fill(code);
  await s.getByRole('button', { name: 'Weiter' }).click();
  await s.getByText(`iPhone möchte lesen und ändern, was du in Ablago darfst (Code ${code}). Erlauben?`).waitFor();
  if (process.env.ABLAGO_BILDER) await s.screenshot({ path: `${MUSTERORDNER}/meine-geraete-iphone-erlauben.png` });
  await s.getByRole('button', { name: 'Erlauben' }).click();
  await s.getByText('Dein iPhone ist verbunden.').waitFor();
  const abgeholt = await fetch(`${BASIS}/api/v1/geraete/koppeln/abholen`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ abholen }),
  });
  assert.equal((await abgeholt.json()).recht, 'schreiben');
  await s.getByRole('button', { name: 'Zu meinen Geräten' }).click();
  const zeile = s.locator('.sitzungsliste li', { hasText: 'iPhone' });
  await zeile.getByRole('button', { name: 'Trennen' }).click();
  await s.getByRole('alertdialog').getByRole('button', { name: 'Trennen' }).click();
  await s.getByText('iPhone ist getrennt.').waitFor();
});

rauchtest('Meine Geräte: eine fremde Anfrage ablehnen und der Verwaltung melden', { als: LENA }, async (s) => {
  await s.goto(`${BASIS}/profil/meine-geraete/verbinden/thunderbird`);
  await s.getByRole('button', { name: 'Weiter' }).click();
  await s.getByRole('button', { name: 'Weiter' }).click();
  const { code, abholen } = await codeAnfragen();
  await s.getByLabel('Code aus Thunderbird').fill(code);
  await s.getByRole('button', { name: 'Weiter' }).click();
  await s.getByRole('button', { name: 'Das war ich nicht – melden' }).click();
  await s.getByText('Abgelehnt. Thunderbird bekommt keinen Zugang.').waitFor();
  await s.getByText(/^Die Verwaltung weiß Bescheid\./).waitFor();
  const abgeholt = await fetch(`${BASIS}/api/v1/geraete/koppeln/abholen`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ abholen }),
  });
  assert.equal((await abgeholt.json()).schluessel, undefined, 'das fremde Gerät bekommt keinen Schlüssel');
  // Die Meldung liegt bei der Verwaltung; danach wieder weg, damit spätere Tests keinen zusätzlichen Hinweis sehen.
  const verwaltung = await sitzung(LENA);
  await api('POST', '/api/konto/verwaltung', { cookie: verwaltung, body: { passwort: LENA.passwort } });
  const liste = (await api('GET', '/api/werkbank/fehlermeldungen', { cookie: verwaltung })).daten;
  const meldung = liste.find((m) => m.text.includes('Thunderbird'));
  assert.ok(meldung, 'Meldung über das fremde Gerät');
  await api('DELETE', `/api/werkbank/fehlermeldungen/${meldung.id}`, { cookie: verwaltung });
});
