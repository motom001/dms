// Reihenfolge im Gesamtlauf (#1775): 215 · Gruppe handy
/**
 * Rauchtests: Automatisierungen als Sätze aus Karten (#2310) – Katalog, Verschieben (Menü und Ziehen), Testen, Tastatur, Handy.
 * Allein starten (frisch gestartetes Ablago, siehe rauchtest.mjs): node web/rauchtest/bereiche/automatisierung-karten.mjs [fehlerordner] [musterordner]
 */
import assert from 'node:assert/strict';
import '../einrichtung.mjs';
import { api, BASIS, daten, LENA, rauchtest, schemaWechseln, sitzung, verwalten, WERKBANK_BEREICHE } from '../hilfen.mjs';
import { axePruefen, tippflaechenPruefen } from '../muster.mjs';

/** Ausgeschaltete Automatisierung mit zwei Karten in „Dann“ – ändert keine Daten anderer Tests. */
async function anlegen(name) {
  const cookie = await sitzung(LENA);
  await api('POST', '/api/konto/verwaltung', { cookie, body: { passwort: LENA.passwort } });
  const aufgabe = (id, text) => ({ id, art: 'aufgabe', als: 'aufgabe', empfaenger: [{ art: 'ersteller' }], text });
  const { daten: a } = await api('POST', '/api/werkbank/automatisierungen', {
    cookie,
    body: {
      name,
      aktiv: false,
      wenn: { art: 'mappe.angelegt', typ: daten.vorschlag.werkzeug.id },
      dann: [aufgabe('eins', 'Akku laden'), aufgabe('zwei', 'Koffer beschriften')],
    },
  });
  return { ...a, cookie };
}

async function oeffnen(s, id) {
  await s.goto(BASIS + '/ablage/start');
  await verwalten(s);
  await s.goto(BASIS + `/werkbank/automatisierungen/${id}`);
  const bearbeitung = s.getByRole('region', { name: 'Bearbeitung' });
  const bereich = (name) => bearbeitung.getByRole('group', { name, exact: true });
  await bereich('Dann').getByText('Akku laden').waitFor();
  return { bearbeitung, bereich };
}

/** Texte der Aufgaben eines Bereichs in ihrer Reihenfolge. */
const aufgaben = (bereich) => bereich.getByRole('button', { name: /^„/ }).allTextContents();

/** Karte über ihr Menü „…“ bewegen. */
async function menue(s, bereich, nr, punkt) {
  await bereich
    .getByRole('button', { name: /^Mehr zu/ })
    .nth(nr)
    .click();
  await s.getByRole('menuitem', { name: punkt, exact: true }).click();
}

rauchtest('Automatisierung als Karten: Katalog, Sätze, verschieben, in Sonst, duplizieren, speichern (#2310)', { als: LENA }, async (s) => {
  const funde = [];
  const axe = async (wo, bereiche = WERKBANK_BEREICHE) => {
    for (const schema of ['light', 'dark']) {
      await schemaWechseln(s, schema);
      for (const v of await axePruefen(s, bereiche)) funde.push(`${wo} (${schema}): ${v}`);
    }
    await schemaWechseln(s, 'light');
  };
  const { id, cookie } = await anlegen('Rauchtest Karten');
  const { bearbeitung, bereich } = await oeffnen(s, id);
  await bereich('Wenn').getByText('Eine Mappe vom Typ').waitFor();
  // Bedingung aus dem Katalog: großes Fenster mit Suche; die Suche nennt nur, was passt.
  await bereich('Und').getByRole('button', { name: 'Karte hinzufügen' }).click();
  const katalog = s.getByRole('dialog', { name: 'Welche Bedingung soll gelten?' });
  await katalog.getByPlaceholder('Karten suchen …').waitFor();
  await axe('Katalog', ['dialog[open]']);
  await katalog.getByPlaceholder('Karten suchen …').fill('favorit');
  await katalog.getByRole('option').first().waitFor();
  assert.equal(await katalog.getByRole('option').count(), 1, 'Suche grenzt ein');
  await s.keyboard.press('Enter');
  await katalog.waitFor({ state: 'detached' });
  // Neue Karte: Was fehlt, steht als Frage im Satz; solange lässt sich nicht speichern.
  const speichern = s.getByRole('button', { name: 'Automatisierung speichern' });
  await bereich('Und').getByRole('button', { name: 'wem?' }).waitFor();
  assert.ok(await speichern.isDisabled(), 'gesperrt, solange etwas fehlt');
  await bereich('Und').getByRole('button', { name: 'wem?' }).click();
  await bearbeitung.getByRole('option', { name: 'Lena Beispiel' }).click();
  await bereich('Und').getByRole('button', { name: 'wem?' }).waitFor({ state: 'detached' });
  // Reihenfolge und Zweig über „…“, ohne Maus zu ziehen.
  assert.deepEqual(await aufgaben(bereich('Dann')), ['„Akku laden“', '„Koffer beschriften“']);
  await menue(s, bereich('Dann'), 0, 'Nach unten');
  assert.deepEqual(await aufgaben(bereich('Dann')), ['„Koffer beschriften“', '„Akku laden“']);
  await menue(s, bereich('Dann'), 0, 'In „Sonst“ verschieben');
  assert.deepEqual(await aufgaben(bereich('Sonst')), ['„Koffer beschriften“']);
  await menue(s, bereich('Dann'), 0, 'Duplizieren');
  assert.deepEqual(await aufgaben(bereich('Dann')), ['„Akku laden“', '„Akku laden“']);
  // Wert im Satz ändern: Der Satz liest sich sofort neu.
  await bereich('Dann').getByRole('button', { name: /^„/ }).last().click();
  const text = bearbeitung.getByRole('textbox', { name: 'Text' });
  await text.fill('Seriennummer eintragen');
  await axe('Editor mit offenem Wert');
  await s.keyboard.press('Escape');
  await bereich('Dann').getByText('„Seriennummer eintragen“').waitFor();
  // Ziehen am Griff: die zweite Karte über die erste.
  const griffe = bereich('Dann').locator('.ba-flow__icon--grip');
  const von = await griffe.nth(1).boundingBox();
  const nach = await griffe.nth(0).boundingBox();
  await s.mouse.move(von.x + von.width / 2, von.y + von.height / 2);
  await s.mouse.down();
  await s.mouse.move(nach.x + nach.width / 2, nach.y + 20, { steps: 8 });
  await s.mouse.move(nach.x + nach.width / 2, nach.y - 4, { steps: 4 });
  await s.mouse.up();
  assert.deepEqual(await aufgaben(bereich('Dann')), ['„Seriennummer eintragen“', '„Akku laden“'], 'gezogen');
  // Speichern: Der Server hat genau diesen Ablauf.
  await speichern.click();
  await bearbeitung.getByText('Gespeichert.').waitFor();
  const { daten: alle } = await api('GET', '/api/werkbank/automatisierungen', { cookie });
  const a = alle.automatisierungen.find((x) => x.id === id);
  assert.deepEqual(
    [a.dann.map((d) => d.text), a.sonst.map((d) => d.text)],
    [['Seriennummer eintragen', 'Akku laden'], ['Koffer beschriften']],
  );
  assert.equal(a.und.karten[0].art, 'favorit');
  assert.deepEqual(funde, [], `axe meldet Verstöße:\n${funde.join('\n')}`);
});

rauchtest('Automatisierung als Karten: Test ab einer Karte, Ergebnis an der Karte, nichts geändert (#2310)', { als: LENA }, async (s) => {
  const funde = [];
  const { id } = await anlegen('Rauchtest Karten testen');
  const { bearbeitung, bereich } = await oeffnen(s, id);
  await menue(s, bereich('Dann'), 1, 'Ab hier testen');
  const fenster = s.getByRole('dialog', { name: /^Ab „.*“ testen$/ });
  await fenster.getByRole('combobox', { name: 'Mappe suchen …' }).fill('Bohr');
  await s.getByRole('option', { name: /Bohrhammer/ }).click();
  await fenster.getByRole('button', { name: 'Test starten' }).click();
  await fenster.waitFor({ state: 'detached' });
  await bearbeitung.getByText(/Es wurde nichts geändert\./).waitFor();
  // Die erste Karte hat der Test übersprungen, die zweite trägt ihr Ergebnis.
  await bereich('Dann').getByText(/würde/i).first().waitFor();
  for (const schema of ['light', 'dark']) {
    await schemaWechseln(s, schema);
    for (const v of await axePruefen(s, WERKBANK_BEREICHE)) funde.push(`Ergebnis (${schema}): ${v}`);
  }
  await bearbeitung.getByRole('button', { name: 'Ergebnis ausblenden' }).click();
  assert.equal(await bearbeitung.getByText(/Es wurde nichts geändert\./).count(), 0);
  assert.deepEqual(funde, [], `axe meldet Verstöße:\n${funde.join('\n')}`);
});

rauchtest('Automatisierung als Karten: nur mit der Tastatur (#2310)', { als: LENA }, async (s) => {
  const { id } = await anlegen('Rauchtest Karten Tastatur');
  const { bearbeitung, bereich } = await oeffnen(s, id);
  const wert = bereich('Dann').getByRole('button', { name: '„Akku laden“' });
  await wert.focus();
  await s.keyboard.press('Enter');
  await bearbeitung.getByRole('textbox', { name: 'Text' }).waitFor();
  await s.keyboard.press('Escape');
  assert.ok(await wert.evaluate((el) => el === document.activeElement), 'Fokus zurück am Wert');
  await bereich('Dann')
    .getByRole('button', { name: /^Mehr zu/ })
    .first()
    .focus();
  await s.keyboard.press('Enter');
  await s.getByRole('menuitem', { name: 'Nach unten', exact: true }).waitFor();
  await s.keyboard.press('Enter');
  assert.deepEqual(await aufgaben(bereich('Dann')), ['„Koffer beschriften“', '„Akku laden“']);
  // Für Screenreader angesagt; der Fokus geht mit der Karte mit.
  await bearbeitung.getByText(/verschoben: Dann, Platz 2 von 2$/).waitFor({ state: 'attached' });
  assert.ok(await s.evaluate(() => document.activeElement !== document.body), 'Fokus bleibt an der Karte');
  // Esc schließt nur den Katalog – die geänderte Reihenfolge bleibt.
  await bereich('Dann').getByRole('button', { name: 'Karte hinzufügen' }).press('Enter');
  const katalog = s.getByRole('dialog', { name: 'Was soll passieren?' });
  await katalog.getByRole('option').first().waitFor();
  await s.keyboard.press('Escape');
  await katalog.waitFor({ state: 'detached' });
  assert.deepEqual(await aufgaben(bereich('Dann')), ['„Koffer beschriften“', '„Akku laden“'], 'Entwurf bleibt');
});

rauchtest('Automatisierung als Karten am Handy: Tippflächen und Katalog (#2310)', { als: LENA, handy: true }, async (s) => {
  const funde = [];
  const tippen = async (wo, bereiche = WERKBANK_BEREICHE) => {
    await s.waitForLoadState('networkidle');
    for (const v of await tippflaechenPruefen(s, bereiche)) funde.push(`${wo}: ${v}`);
  };
  const { id } = await anlegen('Rauchtest Karten Handy');
  const { bearbeitung, bereich } = await oeffnen(s, id);
  await tippen('Ablauf');
  await bereich('Dann').getByRole('button', { name: '„Akku laden“' }).click();
  await bearbeitung.getByRole('textbox', { name: 'Text' }).waitFor();
  // Der Wert öffnet sich als Blatt am unteren Rand; was es verdeckt, zählt nicht.
  await tippen('Wert', ['.spalte.mappe [role="dialog"]']);
  await s.keyboard.press('Escape');
  await bereich('Dann').getByRole('button', { name: 'Karte hinzufügen' }).click();
  await s.getByRole('dialog', { name: 'Was soll passieren?' }).getByRole('option').first().waitFor();
  await tippen('Katalog', ['dialog[open]']);
  assert.deepEqual(funde, [], `Zu kleine Tippflächen am Handy:\n${funde.join('\n')}`);
});
