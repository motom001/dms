// Reihenfolge im Gesamtlauf (#1775): 390
/**
 * Rauchtests: Neue Post – verknüpfte Mappen in der rechten Spalte anlegen (#1596), bis zur dritten Ebene und am Handy;
 * „Bereich markieren“ füllt die Felder der offenen Ebene (#1597).
 * Eigene Mappentypen „Lieferschein“ → „Niederlassung“ → „Ansprechpartner“, damit die Beispiele unverändert bleiben;
 * steht deshalb am Ende der Reihe.
 * Allein starten (frisch gestartetes Ablago, siehe rauchtest.mjs): node web/rauchtest/bereiche/neue-post-ebenen.mjs [fehlerordner]
 */
import assert from 'node:assert/strict';
import '../einrichtung.mjs';
import { api, BASIS, beispielPdf, keineWaagerechteRolle, LENA, rauchtest, sitzung } from '../hilfen.mjs';
import { axePruefen, tippflaechenPruefen } from '../muster.mjs';

/** Lieferschein (aus Post) → Lieferant: Niederlassung (mit Anschrift) → Ansprechpartner → zurück zur Niederlassung. */
async function ebenenTypen() {
  const cookie = await sitzung(LENA);
  const alle = (await api('GET', '/api/typen', { cookie })).daten;
  if (alle.some((x) => x.name === 'Lieferschein')) return;
  // Mappentypen nur im Verwaltungsmodus (#819): frische Anmeldung, dann ohne Passwort.
  await api('POST', '/api/konto/verwaltung', { cookie, body: {} });
  const anlegen = async (body) => (await api('POST', '/api/typen', { cookie, body })).daten;
  const text = (key, label, mehr = {}) => ({ key, label, typ: 'text', ...mehr });
  const niederlassung = await anlegen({
    name: 'Niederlassung',
    schluessel: 'niederlassung',
    titelVorlage: '{name}',
    felder: [
      text('name', 'Name', { pflicht: true }),
      text('strasse', 'Straße'),
      text('hausnummer', 'Nr.'),
      text('plz', 'PLZ'),
      text('ort', 'Ort'),
    ],
  });
  const ansprechpartner = await anlegen({
    name: 'Ansprechpartner',
    schluessel: 'ansprechpartner',
    titelVorlage: '{name}',
    felder: [
      text('name', 'Name', { pflicht: true }),
      text('telefon', 'Telefon'),
      { key: 'niederlassung', label: 'Niederlassung', typ: 'referenz', zielTypen: [niederlassung.id] },
    ],
  });
  await api('PUT', `/api/typen/${niederlassung.id}`, {
    cookie,
    body: {
      ...niederlassung,
      felder: [
        ...niederlassung.felder,
        { key: 'ansprechpartner', label: 'Ansprechpartner', typ: 'referenz', zielTypen: [ansprechpartner.id] },
      ],
    },
  });
  await anlegen({
    name: 'Lieferschein',
    schluessel: 'lieferschein',
    titelVorlage: '{nummer}',
    ausPost: true,
    felder: [text('nummer', 'Nummer'), { key: 'lieferant', label: 'Lieferant', typ: 'referenz', zielTypen: [niederlassung.id] }],
  });
  await api('POST', '/api/konto/verwaltung/beenden', { cookie, body: {} });
}

/**
 * Wartet, bis der Text des Briefs gelesen ist. Wird er erst fertig, während eine Auswahlliste offen ist, baut die Seite
 * das Formular mit den Vorschlägen neu auf und der Klick auf den Eintrag geht verloren.
 */
async function textGelesen(id, cookie) {
  let stand;
  for (const bis = Date.now() + 60_000; Date.now() < bis; await new Promise((r) => setTimeout(r, 200))) {
    stand = (await api('GET', `/api/mappen/${id}`, { cookie })).daten.dokumente[0]?.ocr?.stand;
    if (stand === 'fertig') return;
  }
  assert.fail(`Text des Briefs nicht gelesen: ${stand}`);
}

/** Post mit einem Lieferschein öffnen und „Lieferschein“ als neue Mappe wählen; gibt die rechte Spalte zurück. */
async function lieferschein(
  s,
  betreff,
  zeilen = `${betreff}\nNiederlassung Nord · Musterweg 1 · 01234 Musterstadt`,
  { ohneVorschlaege = false } = {},
) {
  await ebenenTypen();
  const cookie = await sitzung(LENA);
  const brief = (await api('POST', '/api/post', { cookie, body: { betreff } })).daten;
  await api(
    'POST',
    `/api/mappen/${brief.id}/dokumente?register=dokumente&name=${encodeURIComponent(`${betreff}.pdf`)}&typ=application/pdf`,
    {
      cookie,
      body: beispielPdf(zeilen),
      roh: true,
    },
  );
  await textGelesen(brief.id, cookie);
  await s.goto(BASIS + `/ablage/eingang/${brief.id}`);
  await s.waitForURL(new RegExp(`/${brief.id}/uebernehmen$`));
  const mappe = s.getByRole('region', { name: 'Mappe' });
  await mappe.getByRole('combobox', { name: 'Mappentyp suchen …' }).click();
  await mappe.getByRole('option', { name: /^Lieferschein/ }).click();
  await mappe.locator('[data-anker="mappe.feld:lieferant"]').getByRole('combobox').waitFor();
  // Erst wenn die Vorschläge eingetragen sind: Kommen sie genau beim Aufklappen einer Liste, verschieben sie das Formular
  // unter dem Zeiger, und der nächste Klick trifft daneben.
  if (!ohneVorschlaege) await mappe.getByRole('button', { name: 'Alle Vorschläge zurücknehmen' }).waitFor();
  return { mappe, dokument: s.getByRole('region', { name: 'Dokument' }) };
}

/** „+ <Typ> anlegen …“ am Verweisfeld `key` der offenen Ebene. */
async function anlegen(mappe, key, typ) {
  const feld = mappe.locator(`[data-anker="mappe.feld:${key}"]`).locator('visible=true');
  await feld.getByRole('combobox').click();
  await feld.getByRole('option', { name: `+ ${typ} anlegen …` }).click();
  return feld;
}

/** Die Brotkrümel als Texte (die Zeichen „›“ dazwischen setzt das Stylesheet). */
const kruemel = async (wo) => (await wo.getByRole('listitem').allInnerTexts()).map((x) => x.trim());

rauchtest(
  'Neue Post: Klick in einer offenen Auswahlliste gilt auch, wenn genau dann der Text fertig wird (#2326)',
  { als: LENA },
  async (s) => {
    await ebenenTypen();
    const cookie = await sitzung(LENA);
    const betreff = 'Lieferschein L-2326';
    const brief = (await api('POST', '/api/post', { cookie, body: { betreff } })).daten;
    await api(
      'POST',
      `/api/mappen/${brief.id}/dokumente?register=dokumente&name=${encodeURIComponent(`${betreff}.pdf`)}&typ=application/pdf`,
      { cookie, body: beispielPdf(`${betreff}\nNummer: 4711\nNiederlassung Nord · Musterweg 1 · 01234 Musterstadt`), roh: true },
    );
    await textGelesen(brief.id, cookie);
    // Nur die Anfragen zu diesem Brief: Für den nächsten lädt die Seite im Voraus (#2348).
    const { dokumente } = (await api('GET', `/api/mappen/${brief.id}`, { cookie })).daten;
    const eigene = (x) => /\/api\/typen\/[^/]+\/vorschlaege$/.test(x.url()) && (x.postData() ?? '').includes(dokumente[0].id);
    // Für die Seite läuft die Texterkennung noch, bis `fertig` gilt; die Vorschläge warten, bis die Maustaste gedrückt ist.
    let fertig = false;
    let freigeben;
    const gedrueckt = new Promise((ok) => (freigeben = ok));
    await s.route(new RegExp(`/api/mappen/${brief.id}$`), async (route) => {
      const antwort = await route.fetch();
      const json = await antwort.json();
      if (!fertig) for (const x of json.dokumente) if (x.ocr) x.ocr.stand = 'laeuft';
      await route.fulfill({ response: antwort, json });
    });
    await s.route(/\/api\/typen\/[^/]+\/vorschlaege$/, async (route) => {
      await gedrueckt;
      await route.continue();
    });
    await s.goto(BASIS + `/ablage/eingang/${brief.id}`);
    const mappe = s.getByRole('region', { name: 'Mappe' });
    await mappe.getByRole('combobox', { name: 'Mappentyp suchen …' }).click();
    await mappe.getByRole('option', { name: /^Lieferschein/ }).click();
    // Schon eingegeben: bleibt stehen.
    const nummer = mappe.locator('[data-anker="mappe.feld:nummer"]').getByRole('textbox');
    await nummer.fill('von Hand');
    const lieferant = mappe.locator('[data-anker="mappe.feld:lieferant"]');
    const anfrage = s.waitForRequest(eigene);
    fertig = true;
    await anfrage;
    await lieferant.getByRole('combobox').click();
    const eintrag = lieferant.getByRole('option', { name: '+ Niederlassung anlegen …' });
    await eintrag.hover();
    await s.mouse.down();
    const antwort = s.waitForResponse((x) => eigene(x.request()));
    freigeben();
    await (await antwort).finished();
    // Zwei Bilder: Käme die Antwort sofort ins Formular, wäre es jetzt neu gezeichnet.
    await s.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
    await s.mouse.up();
    await mappe.getByText('Neue Mappe für „Lieferant“ in „Lieferschein“. Nach dem Speichern geht es dorthin zurück.').waitFor();
    // Zurück im Lieferschein: die Eingabe steht noch da, und die Vorschläge sind dazugekommen.
    await mappe.getByRole('navigation', { name: 'Wo du gerade bist' }).getByRole('button', { name: 'Lieferschein' }).click();
    await mappe.getByRole('alert').getByRole('button', { name: 'Entwürfe verwerfen' }).click();
    // Der Fokus steht wieder im Verweisfeld, seine Liste ist offen: Was erst jetzt kommt, wartet, bis sie zu ist.
    await lieferant.getByRole('combobox', { expanded: true }).waitFor();
    await s.keyboard.press('Escape');
    await mappe.getByText('Verstanden – 1 Alternative zu ausgefüllten Feldern.', { exact: false }).waitFor();
    assert.equal(await nummer.inputValue(), 'von Hand');
  },
);

rauchtest(
  'Handy: Neue Post steht still, wenn die Vorschläge genau beim Aufklappen einer Auswahl eintreffen (#2425)',
  { handy: true, als: LENA },
  async (s) => {
    // React zeichnet über einen MessageChannel „gleich danach“. Mit `traege` dauert das 1,5 s: Aus den Millisekunden
    // zwischen dem Eintreffen und dem Zeichnen wird Zeit genug, um genau dort zu drücken.
    await s.addInitScript(() => {
      const sende = MessagePort.prototype.postMessage;
      MessagePort.prototype.postMessage = function (...x) {
        if (window.traege) setTimeout(() => sende.apply(this, x), 1500);
        else sende.apply(this, x);
      };
    });
    const antworten = [];
    let freigeben;
    const frei = new Promise((ok) => (freigeben = ok));
    await s.route(/\/(vorschlaege|abgleich)$/, async (route) => {
      await frei;
      await route.continue();
    });
    s.on('response', (r) => /\/(vorschlaege|abgleich)$/.test(r.url()) && antworten.push(r.finished()));
    const { mappe } = await lieferschein(s, 'Lieferschein L-2425', undefined, { ohneVorschlaege: true });
    const feld = mappe.locator('[data-anker="mappe.feld:lieferant"]').getByRole('combobox');
    await feld.scrollIntoViewIfNeeded();
    await s.evaluate(() => (window.traege = true));
    freigeben();
    while (antworten.length < 2) await s.waitForTimeout(20);
    await Promise.all(antworten);
    await s.waitForTimeout(200);
    // Jetzt drücken, wo das Feld gerade steht, und so lange halten, bis auch das späte Zeichnen vorbei wäre.
    const vorher = await feld.boundingBox();
    await s.mouse.move(vorher.x + vorher.width / 2, vorher.y + vorher.height / 2);
    await s.mouse.down();
    await s.waitForTimeout(2500);
    const gedrueckt = await feld.boundingBox();
    await s.mouse.up();
    assert.equal(Math.round(gedrueckt.y), Math.round(vorher.y), 'Das Feld ist unter dem Finger verrutscht');
    await s.evaluate(() => (window.traege = false));
    await mappe.getByRole('button', { name: 'Alle Vorschläge zurücknehmen' }).waitFor();
  },
);

rauchtest('Neue Post: drei Ebenen in der rechten Spalte, auf der dritten gesperrt (#1596)', { als: LENA }, async (s) => {
  const { mappe, dokument } = await lieferschein(s, 'Lieferschein L-1');
  const wo = mappe.getByRole('navigation', { name: 'Wo du gerade bist' });
  await anlegen(mappe, 'lieferant', 'Niederlassung');
  await mappe.getByText('Neue Mappe für „Lieferant“ in „Lieferschein“. Nach dem Speichern geht es dorthin zurück.').waitFor();
  await mappe.getByRole('textbox', { name: 'Name', exact: true }).fill('Niederlassung Nord');
  // Ebene 3 aus Ebene 2 heraus – das Dokument bleibt in der Mitte.
  await anlegen(mappe, 'ansprechpartner', 'Ansprechpartner');
  await mappe.getByText('Neue Mappe für „Ansprechpartner“ in „Niederlassung (neu)“. Nach dem Speichern geht es dorthin zurück.').waitFor();
  assert.deepEqual(await kruemel(wo), ['Neue Post', 'Lieferschein', 'Niederlassung (neu)', 'Ansprechpartner (neu)']);
  await dokument.getByRole('img', { name: 'Seite 1' }).waitFor();
  // Auf Ebene 3 kein „+ Niederlassung anlegen …“ mehr, sondern der Grund.
  const zurueck = mappe.locator('[data-anker="mappe.feld:niederlassung"]').locator('visible=true');
  await zurueck.getByRole('combobox').click();
  const gesperrt = zurueck.getByRole('option', {
    name: /^Gesperrt: \+ Niederlassung anlegen geht hier nicht mehr – höchstens drei Ebenen\./,
  });
  await gesperrt.waitFor();
  assert.equal(await zurueck.getByRole('option', { name: '+ Niederlassung anlegen …' }).count(), 0);
  // Nicht wählbar (#2192: im Auswahlfeld leise und gesperrt); Ebenen bleiben, wie sie sind.
  assert.equal(await gesperrt.getAttribute('aria-disabled'), 'true');
  assert.deepEqual(await kruemel(wo), ['Neue Post', 'Lieferschein', 'Niederlassung (neu)', 'Ansprechpartner (neu)']);
  await s.keyboard.press('Escape');
  assert.deepEqual(await axePruefen(s, ['.spalte.mappe']), []);
  // Speichern auf Ebene 3: zurück auf Ebene 2, dort steht der Ansprechpartner im Feld.
  await mappe.getByRole('textbox', { name: 'Name', exact: true }).fill('Jonas Becker');
  await mappe.getByRole('button', { name: 'Speichern und zurück zu „Niederlassung (neu)“' }).click();
  const feld = mappe.locator('[data-anker="mappe.feld:ansprechpartner"]').locator('visible=true');
  await feld.getByRole('link', { name: 'Jonas Becker' }).waitFor();
  await feld.getByText('„Jonas Becker“ angelegt und eingetragen.').waitFor();
  assert.equal(await mappe.getByRole('textbox', { name: 'Name', exact: true }).inputValue(), 'Niederlassung Nord');
  // Zurück zum Lieferschein über den Brotkrümel: erst die Rückfrage, dann ist der Entwurf weg und das Feld leer.
  await wo.getByRole('button', { name: 'Lieferschein' }).click();
  await mappe.getByRole('alert').getByRole('button', { name: 'Entwürfe verwerfen' }).click();
  assert.deepEqual(await kruemel(wo), ['Neue Post', 'Lieferschein']);
  const lieferant = mappe.locator('[data-anker="mappe.feld:lieferant"]');
  await lieferant.getByRole('combobox').waitFor();
  assert.equal(await lieferant.getByRole('link').count(), 0);
  await mappe.getByRole('button', { name: 'Mappe anlegen' }).waitFor();
});

rauchtest(
  'Handy: Ebene mit „‹ Zurück“, Umschalter Dokument | Mappe und 44-px-Tippflächen (#1596)',
  { handy: true, als: LENA },
  async (s) => {
    const { mappe, dokument } = await lieferschein(s, 'Lieferschein L-2');
    await anlegen(mappe, 'lieferant', 'Niederlassung');
    await mappe.getByText('Ebene 2 von 3').waitFor();
    await mappe.getByText('Niederlassung (neu)', { exact: true }).waitFor();
    const ansicht = mappe.getByRole('radiogroup', { name: 'Dokument oder Mappe zeigen' });
    await ansicht.getByRole('radio', { name: 'Niederlassung', checked: true }).waitFor();
    assert.equal(await dokument.isVisible(), false, 'Dokument neben der Ebene sichtbar');
    await mappe.getByRole('button', { name: 'Speichern und zurück' }).waitFor();
    // Straße/Nr. und PLZ/Ort je in einer Zeile.
    const oben = async (key) => (await mappe.locator(`#feld-e2-${key}`).boundingBox())?.y;
    assert.equal(await oben('strasse'), await oben('hausnummer'), 'Straße und Nr. nicht in einer Zeile');
    assert.equal(await oben('plz'), await oben('ort'), 'PLZ und Ort nicht in einer Zeile');
    assert.deepEqual(await tippflaechenPruefen(s, ['.spalte.mappe']), [], 'Zu kleine Tippflächen am Handy');
    assert.deepEqual(await axePruefen(s, ['.spalte.mappe']), []);
    await keineWaagerechteRolle(s);
    // Reiter „Dokument“: das Dokument statt des Formulars; zurück zur Mappe.
    await ansicht.getByRole('radio', { name: 'Dokument' }).click();
    await dokument.getByRole('img', { name: 'Seite 1' }).waitFor();
    assert.equal(await mappe.getByRole('textbox', { name: 'Name', exact: true }).count(), 0);
    await ansicht.getByRole('radio', { name: 'Niederlassung' }).click();
    await mappe.getByRole('textbox', { name: 'Name', exact: true }).fill('Niederlassung Süd');
    // „‹ Lieferschein“ fragt wie der Brotkrümel am Rechner.
    await mappe.getByRole('button', { name: 'Lieferschein' }).click();
    await mappe.getByRole('alert').getByText('„Niederlassung (neu)“ ist noch nicht gespeichert.', { exact: false }).waitFor();
    await mappe.getByRole('alert').getByRole('button', { name: 'Entwürfe verwerfen' }).click();
    await mappe.locator('[data-anker="mappe.feld:lieferant"]').getByRole('combobox').waitFor();
    await dokument.getByRole('img', { name: 'Seite 1' }).waitFor();
  },
);

/* ---------- Bereich im Dokument markieren (#1597) ---------- */

/** Brief mit Rücksendezeile über der Anschrift: Zeile 0 Betreff, 1 Rücksendezeile, 2–4 die Anschrift. */
const BRIEF = (betreff) => `${betreff}\nMuster GmbH · Musterweg 9 · 01234 Musterstadt\nNiederlassung Nord\nMusterweg 1\n01234 Musterstadt`;

/** Rechteck mit der Maus über die Textzeilen `von` bis `bis` (ab 0) der ersten Seite ziehen. */
async function ziehe(s, dokument, von, bis) {
  await dokument.locator('.ue-wort').first().waitFor();
  // Am Handy liegt der Brief unter Kopf und „Name in der Mappe“ (#2598): erst hinrollen, die Maus zielt auf den Schirm.
  await dokument
    .locator('.ue-wort')
    .first()
    .evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const zeilen = await dokument.evaluate((el) => {
    const z = [];
    for (const w of el.querySelectorAll('.ue-wort')) {
      const r = w.getBoundingClientRect();
      const k = z.find((x) => Math.abs(x.y - r.top) < r.height / 2);
      if (k) Object.assign(k, { l: Math.min(k.l, r.left), r: Math.max(k.r, r.right), u: Math.max(k.u, r.bottom) });
      else z.push({ y: r.top, l: r.left, r: r.right, u: r.bottom });
    }
    return z.sort((a, b) => a.y - b.y);
  });
  const a = zeilen[von],
    b = zeilen[bis];
  await s.mouse.move(Math.min(a.l, b.l) - 6, a.y - 4);
  await s.mouse.down();
  await s.mouse.move(Math.max(a.r, b.r) + 6, b.u + 4, { steps: 5 });
  await s.mouse.up();
}

rauchtest(
  'Bereich markieren: Anschrift füllt die Felder der offenen Ebene, Rückgängig, ohne passende Felder (#1597)',
  { als: LENA },
  async (s) => {
    const { mappe, dokument } = await lieferschein(s, 'Lieferschein L-3', BRIEF('Lieferschein L-3'));
    await anlegen(mappe, 'lieferant', 'Niederlassung');
    await mappe.getByText('Neue Mappe für „Lieferant“ in „Lieferschein“. Nach dem Speichern geht es dorthin zurück.').waitFor();
    const nr = mappe.locator('#feld-e2-hausnummer');
    const vorher = await nr.inputValue();
    const knopf = dokument.getByRole('button', { name: 'Bereich markieren' });
    await knopf.click();
    await dokument.getByRole('button', { name: 'Bereich markieren', pressed: true }).waitFor();
    await dokument
      .getByText(
        'Zieh ein Rechteck um einen Block, z. B. die Anschrift. Ablago füllt die passenden Felder in „Niederlassung (neu)“. Esc beendet.',
      )
      .waitFor();
    assert.deepEqual(await axePruefen(s, ['.spalte.liste']), []);
    // Nur die Rücksendezeile: nichts erkannt, der Modus bleibt an.
    await ziehe(s, dokument, 1, 1);
    await dokument
      .getByText('Im Bereich hat Ablago nichts erkannt, das zu den Feldern passt. Zieh das Rechteck um den ganzen Block.')
      .waitFor();
    // Die Anschrift: Name, Straße, Nr., PLZ, Ort als Vorschlag; der Modus endet.
    await ziehe(s, dokument, 2, 4);
    await dokument
      .getByText(
        'Anschrift „Musterweg 1, 01234 Musterstadt“ erkannt – Name, Straße, Nr., PLZ, Ort als Vorschlag eingetragen. Bitte prüfen.',
      )
      .waitFor();
    await dokument.getByRole('button', { name: 'Bereich markieren', pressed: false }).waitFor();
    assert.equal(await nr.inputValue(), '1');
    assert.equal(await mappe.locator('#feld-e2-strasse').inputValue(), 'Musterweg');
    assert.equal(await mappe.locator('#feld-e2-name').inputValue(), 'Niederlassung Nord');
    await mappe
      .locator('[data-anker="mappe.feld:hausnummer"]')
      .locator('visible=true')
      .getByText(/^(Sicher erkannt|Bitte prüfen)$/)
      .waitFor();
    await dokument.getByRole('button', { name: 'Rückgängig' }).click();
    await dokument.getByText('Rückgängig gemacht.').waitFor();
    assert.equal(await nr.inputValue(), vorher);
    // Esc beendet den Modus.
    await knopf.click();
    await dokument.getByRole('button', { name: 'Bereich markieren', pressed: true }).waitFor();
    await s.keyboard.press('Escape');
    await dokument.getByRole('button', { name: 'Bereich markieren', pressed: false }).waitFor();
    // Ebene 1 (Lieferschein) hat keine Felder für eine Anschrift.
    await mappe.getByRole('button', { name: 'Entwurf verwerfen' }).click();
    await knopf.click();
    await ziehe(s, dokument, 2, 4);
    await dokument
      .getByText('Anschrift „Musterweg 1, 01234 Musterstadt“ erkannt – aber „Lieferschein“ hat keine Felder für eine Anschrift.')
      .waitFor();
  },
);

rauchtest('Handy: Bereich markieren im Reiter „Dokument“, danach zur Mappe mit Hinweis (#1597)', { handy: true, als: LENA }, async (s) => {
  const { mappe, dokument } = await lieferschein(s, 'Lieferschein L-4', BRIEF('Lieferschein L-4'));
  await anlegen(mappe, 'lieferant', 'Niederlassung');
  const ansicht = mappe.getByRole('radiogroup', { name: 'Dokument oder Mappe zeigen' });
  await ansicht.getByRole('radio', { name: 'Dokument' }).click();
  const knopf = dokument.getByRole('button', { name: 'Bereich markieren' });
  assert.ok(((await knopf.boundingBox())?.height ?? 0) >= 44, 'Knopf „Bereich markieren“ unter 44 px');
  await knopf.click();
  await ziehe(s, dokument, 2, 4);
  await ansicht.getByRole('radio', { name: 'Niederlassung', checked: true }).waitFor();
  await mappe.getByText('Anschrift aus dem markierten Bereich eingetragen – bitte prüfen.').waitFor();
  assert.equal(await mappe.locator('#feld-e2-hausnummer').inputValue(), '1');
  assert.deepEqual(await axePruefen(s, ['.spalte.mappe']), []);
  await keineWaagerechteRolle(s);
});
