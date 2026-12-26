// Reihenfolge im Gesamtlauf (#1775): 110
/**
 * Rauchtests: Dokument übernehmen und Verweisfelder – Wege, die den gemeinsamen Zustand ändern (Post wird zur Mappe).
 * Allein starten (frisch gestartetes Ablago, siehe rauchtest.mjs): node web/rauchtest/bereiche/dokument-uebernehmen.mjs [fehlerordner] [musterordner]
 */
import assert from 'node:assert/strict';
import '../einrichtung.mjs';
import {
  api,
  archivfassungAblegen,
  BASIS,
  beispielPdf,
  beispielPdfSeiten,
  daten,
  keineWaagerechteRolle,
  LENA,
  rauchtest,
  schemaWechseln,
  sitzung,
  verwalten,
  VORSCHAU_FOLGT,
} from '../hilfen.mjs';
import { axePruefen, tippflaechenPruefen } from '../muster.mjs';

/* ---------- Zum Schluss: Wege, die den gemeinsamen Zustand ändern ---------- */

/** Brotkrümel der Neuen Post (#1596) als Texte (die Zeichen „›“ dazwischen setzt das Stylesheet). */
const kruemel = async (wo) => (await wo.getByRole('listitem').allInnerTexts()).map((x) => x.trim());

/** Eigene Post für einen Test am Ende: Briefe als PDFs mit einer Zeile Text (die Textebene liest Ablago selbst). */
async function eigenePost(betreff, zeilen = [betreff]) {
  const cookie = await sitzung(LENA);
  const brief = (await api('POST', '/api/post', { cookie, body: { betreff } })).daten;
  for (const z of zeilen)
    await api(
      'POST',
      `/api/mappen/${brief.id}/dokumente?register=dokumente&name=${encodeURIComponent(`${z.split('\n')[0]}.pdf`)}&typ=application/pdf`,
      { cookie, body: beispielPdf(z), roh: true },
    );
  return brief;
}

rauchtest('Dokument übernehmen: Typ erkannt, Folgedokument abtrennen (#934)', { als: LENA }, async (s) => {
  // Steht am Ende: legt Post an und trennt ein Dokument als neue Post ab.
  const brief = await eigenePost('Werkstatt Kfz', ['Rechnung Werkstatt Beispiel 2027', 'Vertrag Leasing Kombi Beispiel 2027']);
  await s.goto(BASIS + `/ablage/eingang/${brief.id}`);
  // Auch von woanders geöffnet: weiter auf die Seite, unter „Neue Post“.
  await s.waitForURL(new RegExp(`/${brief.id}/uebernehmen$`));
  const mappe = s.getByRole('region', { name: 'Mappe' });
  // „Rechnung“ steht als Überschrift im ersten Dokument: vorgeschlagen, mit Grund.
  await mappe.getByText(/^Vorschlag, weil „Rechnung“ im Dokument steht/).waitFor();
  // Klassifizierung mehrstufig (#939): ein Vorschlag mit den Belegen der Wege – als gedrückter Chip, ohne Prozent (#1217).
  await mappe.getByText('Vorschlag – woran Ablago das erkennt:').waitFor();
  await mappe.getByRole('group', { name: 'Vorschläge' }).getByRole('button', { name: 'Rechnung', pressed: true }).waitFor();
  assert.equal(await mappe.getByText(/\d+ %/).count(), 0, 'Keine Prozente bei „Wohin gehört das?“ (#1217)');
  // Das zweite Dokument passt eher zu „Vertrag“: abtrennen.
  const dokument = s.getByRole('region', { name: 'Dokument' });
  await dokument.getByText('„Vertrag Leasing Kombi Beispiel 2027.pdf“ passt eher zu Vertrag.').waitFor();
  await dokument.getByRole('button', { name: 'Ab hier abtrennen und als neue Post in „Neue Post“ legen' }).click();
  await dokument.getByText('1 Dokument liegt jetzt als „Werkstatt Kfz (abgetrennt)“ in „Neue Post“.').waitFor();
  await dokument.getByRole('article', { name: 'Vertrag Leasing Kombi Beispiel 2027.pdf' }).waitFor({ state: 'detached' });
  // Text markieren (Textebene): Das zuletzt gewählte Feld übernimmt ihn.
  await mappe.getByRole('textbox', { name: 'Rechnungsnummer', exact: true }).click();
  const woerter = dokument.locator('.ue-wort');
  await woerter.nth(1).hover();
  await s.mouse.down();
  await woerter.nth(2).hover();
  await s.mouse.up();
  await s.waitForFunction(() => document.querySelector('#feld-rechnungsnummer')?.value === 'Werkstatt Beispiel');
  await dokument.getByText('„Werkstatt Beispiel“ steht jetzt in „Rechnungsnummer“.').waitFor();
});

rauchtest('Übernahme aus Markierung: Komma am Ende fällt weg (#1606)', { als: LENA }, async (s) => {
  // „Rechnung“ allein in der ersten Zeile: Seit #1657 trüge die Erkennung „Rechnung Nr. 4711“ selbst ein – hier geht es
  // ums Markieren, also steht die Nummer hinter einem Wort, das die Erkennung nicht kennt.
  const brief = await eigenePost('Werkstatt Komma', ['Rechnung\nBeleg 4711, Werkstatt Beispiel 2027']);
  await s.goto(BASIS + `/ablage/eingang/${brief.id}`);
  await s.waitForURL(new RegExp(`/${brief.id}/uebernehmen$`));
  const mappe = s.getByRole('region', { name: 'Mappe' });
  const dokument = s.getByRole('region', { name: 'Dokument' });
  await mappe.getByRole('textbox', { name: 'Rechnungsnummer', exact: true }).click();
  // Das Wort „4711,“ markieren: ins Feld kommt „4711“.
  const wort = dokument.locator('.ue-wort').nth(2);
  await wort.hover();
  await s.mouse.down();
  await s.mouse.up();
  await s.waitForFunction(() => document.querySelector('#feld-rechnungsnummer')?.value === '4711');
  await dokument.getByText('„4711“ steht jetzt in „Rechnungsnummer“.').waitFor();
});

rauchtest('Neue Post: Mappentyp wählen, ausfüllen, speichern – die Post wird zur Mappe (#936, #934)', { als: LENA }, async (s) => {
  const betreff = 'Schornsteinfeger 2027';
  const brief = await eigenePost(betreff);
  await s.goto(BASIS + `/ablage/start`);
  await s
    .getByRole('link', { name: /^Neue Post \d/ })
    .first()
    .click();
  await s.getByRole('region', { name: 'Mappen' }).locator(`a[href$="/${brief.id}"]`).click();
  await s.waitForURL(new RegExp(`/${brief.id}/uebernehmen$`));
  const mappe = s.getByRole('region', { name: 'Mappe' });
  await mappe.getByRole('combobox', { name: 'Mappentyp suchen …' }).click();
  await mappe.getByRole('option', { name: /^Vertragspartner/ }).click();
  await mappe.getByText('Beim Speichern wandern Dokumente und Historie der Post hierher, die Post kommt in den Papierkorb.').waitFor();
  await mappe.getByRole('tab', { name: 'Stammdaten' }).click();
  await mappe.getByRole('textbox', { name: 'Name', exact: true }).fill('Schornsteinfeger Beispiel');
  await mappe.getByRole('heading', { name: 'Schornsteinfeger Beispiel', level: 1 }).waitFor();
  await mappe.getByRole('button', { name: 'Mappe anlegen' }).click();
  // Danach die nächste Post aus „Neue Post“ auf derselben Seite, oben mit Link zur neuen Mappe.
  await mappe.getByText(/ist angelegt, Dokumente und Historie der Post liegen dort/).waitFor();
  await s.waitForURL((u) => u.pathname.endsWith('/uebernehmen') && !u.pathname.includes(brief.id));
  await mappe.getByRole('link', { name: 'Schornsteinfeger Beispiel' }).click();
  await mappe.getByRole('heading', { name: 'Schornsteinfeger Beispiel', level: 1 }).waitFor();
  await mappe.getByRole('tab', { name: 'Dokumente 1' }).waitFor();
  // Die Post liegt im Papierkorb – aufgelöst, mit Link zur Mappe, ohne „Wiederherstellen“.
  await s.goto(BASIS + `/ablage/papierkorb/${brief.id}`);
  await s.getByText(/^Aufgelöst in Vertragspartner „Schornsteinfeger Beispiel“\. Dokumente und Historie liegen dort/).waitFor();
  await s.getByRole('link', { name: 'Schornsteinfeger Beispiel' }).first().waitFor();
  assert.equal(await s.getByRole('button', { name: 'Wiederherstellen' }).count(), 0);
});

rauchtest('Dokument übernehmen: in eine vorhandene Mappe legen, auch dann wird die Post aufgelöst (#934)', { als: LENA }, async (s) => {
  await s.goto(BASIS + `/ablage/start`);
  await s
    .getByRole('link', { name: /^Neue Post \d/ })
    .first()
    .click();
  await s.getByRole('region', { name: 'Mappen' }).locator(`a[href$="/${daten.brief.id}"]`).click();
  await s.waitForURL(/\/uebernehmen$/);
  const mappe = s.getByRole('region', { name: 'Mappe' });
  // „Vorhandene Mappe“ (#1217): ohne vorherige Typwahl, Suche über alle Mappentypen; ohne Wahl ist der Hauptknopf blass.
  await mappe.getByRole('radio', { name: 'Vorhandene Mappe' }).click();
  assert.ok(await mappe.getByRole('button', { name: 'Zur Mappe legen' }).isDisabled(), 'Ohne Wahl ist „Zur Mappe legen“ blass');
  await mappe.getByRole('combobox', { name: 'Mappe suchen …' }).fill('Stromvertrag');
  await mappe.getByRole('option', { name: 'Stromvertrag Wohnung' }).click();
  // Kurzansicht der Mappe: Typ, Titel, Felder, wohin die Dokumente kommen.
  await mappe.locator('.ue-kurz').getByText('Vertragsnummer').waitFor();
  await mappe.getByText('Dokumente und Historie der Post wandern dorthin, die Post kommt in den Papierkorb.').waitFor();
  await mappe.getByRole('button', { name: 'Zu „Stromvertrag Wohnung“ legen' }).click();
  // Weiter mit der nächsten Post; oben der Link zum Vertrag.
  await mappe.getByText(/^Die Post liegt jetzt in Vertrag „Stromvertrag Wohnung“/).waitFor();
  await mappe.getByRole('link', { name: 'Stromvertrag Wohnung' }).click();
  await mappe.getByRole('heading', { name: 'Stromvertrag Wohnung', level: 1 }).waitFor();
  await mappe.getByRole('tab', { name: 'Vertragsunterlagen 1' }).waitFor();
  await s.goto(BASIS + `/ablage/papierkorb/${daten.brief.id}`);
  await s.getByText(/^Aufgelöst in Vertrag „Stromvertrag Wohnung“\. Dokumente und Historie liegen dort/).waitFor();
});

// #1217: „Wohin gehört das?“ mit Umschalter – Tastatur, Vorschläge für „Vorhandene Mappe“ aus dem Brief, „Nur erledigen“.
rauchtest(
  'Dokument übernehmen: Vorhandene Mappe aus dem Brief, Nur erledigen, Tastatur im Umschalter (#1217)',
  { als: LENA },
  async (s) => {
    // Ein eigener Mappentyp mit „Zum Wiederfinden nutzen“ (die Beispiele haben keinen) und eine Mappe, deren Nummer im Brief steht.
    const verwaltung = await sitzung(LENA);
    await api('POST', '/api/konto/verwaltung', { cookie: verwaltung, body: { passwort: LENA.passwort } });
    const gas = (
      await api('POST', '/api/typen', {
        cookie: verwaltung,
        body: {
          name: 'Gasanschluss',
          schluessel: 'gasanschluss',
          titelVorlage: '{objekt}',
          felder: [
            { key: 'objekt', label: 'Objekt', typ: 'text', pflicht: true },
            { key: 'anschlussnummer', label: 'Anschlussnummer', typ: 'text', wiederfinden: true },
          ],
        },
      })
    ).daten;
    await api('POST', '/api/mappen', {
      cookie: verwaltung,
      body: { typId: gas.id, werte: { objekt: 'Gasanschluss Keller', anschlussnummer: 'GA-2027-881' } },
    });
    const brief = await eigenePost('Abschlag Gas Beispiel', ['Abschlag Gas\nAnschlussnummer GA-2027-881']);
    await s.goto(BASIS + `/ablage/eingang/${brief.id}`);
    await s.waitForURL(new RegExp(`/${brief.id}/uebernehmen$`));
    const mappe = s.getByRole('region', { name: 'Mappe' });
    const wohin = mappe.getByRole('radiogroup', { name: 'Wohin gehört das?' });
    await wohin.getByRole('radio', { name: 'Neue Mappe', checked: true }).focus();
    // Pfeiltasten wählen im Umschalter (wie Optionsfelder).
    await s.keyboard.press('ArrowRight');
    await wohin.getByRole('radio', { name: 'Vorhandene Mappe', checked: true }).waitFor();
    await s.waitForFunction(
      () => document.activeElement?.getAttribute('aria-checked') === 'true' && document.activeElement?.textContent === 'Vorhandene Mappe',
    );
    // Die Erkennung kennt den Gasanschluss (Anschlussnummer im Brief): Vorschlag als Chip, ohne vorherige Typwahl.
    await mappe.getByRole('group', { name: 'Vorschläge' }).getByRole('button', { name: 'Gasanschluss Keller · Gasanschluss' }).click();
    await mappe.locator('.ue-kurz').getByText('GA-2027-881').waitFor();
    await mappe.getByRole('button', { name: 'Zu „Gasanschluss Keller“ legen' }).waitFor();
    // „Nur erledigen“: ein Satz, ein Knopf „Erledigt“ – nichts wird gelöscht.
    await wohin.getByRole('radio', { name: 'Nur erledigen' }).click();
    await mappe
      .getByText('Nichts wird gelöscht. Die Post verschwindet aus „Neue Post“ und bleibt unter „Post“ mit Stand „Erledigt“.')
      .waitFor();
    await mappe.getByRole('button', { name: 'Erledigt' }).click();
    await s.waitForURL((u) => !u.pathname.includes(brief.id));
    const nachher = (await api('GET', `/api/mappen/${brief.id}`, { cookie: await sitzung(LENA) })).daten;
    assert.match(JSON.stringify(nachher.mappe.werte.stand), /Erledigt/);
    assert.equal(nachher.dokumente.length, 1, 'Die Dokumente bleiben in der Post');
  },
);

// #1690, #1691: Treffer unter „Vorhandene Mappe“ je Mappentyp, Stammdaten zuerst, je Typ drei und „Weitere anzeigen (…)“.
rauchtest('Dokument übernehmen: Treffer nach Art gruppiert, Stammdaten zuerst (#1690)', { als: LENA }, async (s) => {
  const verwaltung = await sitzung(LENA);
  await api('POST', '/api/konto/verwaltung', { cookie: verwaltung, body: { passwort: LENA.passwort } });
  const typ = async (name, felder = []) =>
    (
      await api('POST', '/api/typen', {
        cookie: verwaltung,
        body: { name, titelVorlage: '{name}', felder: [{ key: 'name', label: 'Name', typ: 'text', pflicht: true }, ...felder] },
      })
    ).daten;
  // Auf die Bank zeigen zwei andere Typen (Depot und Auszug) – sie zählt als Stammdaten.
  const bank = await typ('Rauchbank');
  const verweis = { key: 'bank', label: 'Bank', typ: 'referenz', zielTypen: [bank.id] };
  const depot = await typ('Rauchdepot', [verweis]);
  const auszug = await typ('Rauchauszug', [verweis]);
  const lege = async (typId, werte) => (await api('POST', '/api/mappen', { cookie: verwaltung, body: { typId, werte } })).daten;
  const zebra = await lege(bank.id, { name: 'Zebrabank' });
  for (let i = 1; i <= 5; i++) await lege(auszug.id, { name: `Zebrabank Auszug ${i}`, bank: zebra.id });
  await lege(depot.id, { name: 'Zebrabank Depot', bank: zebra.id });
  const brief = await eigenePost('Brief Zebrabank Beispiel', ['Brief Zebrabank Beispiel']);
  await s.goto(BASIS + `/ablage/eingang/${brief.id}`);
  await s.waitForURL(new RegExp(`/${brief.id}/uebernehmen$`));
  const mappe = s.getByRole('region', { name: 'Mappe' });
  await mappe.getByRole('radio', { name: 'Vorhandene Mappe' }).click();
  await mappe.getByRole('combobox', { name: 'Mappe suchen …' }).fill('Zebrabank');
  const liste = mappe.getByRole('listbox');
  await liste.getByRole('group', { name: 'Rauchauszug (5)' }).waitFor();
  // Die Bank steht ganz oben, vor Depot und Auszügen; von den Auszügen drei und „Weitere anzeigen (2)“.
  const gruppen = await liste.getByRole('group').evaluateAll((l) => l.map((x) => x.getAttribute('aria-label')));
  assert.deepEqual(gruppen.slice(0, 1), ['Rauchbank (1)'], `Stammdaten zuerst: ${gruppen.join(', ')}`);
  assert.ok(gruppen.indexOf('Rauchbank (1)') < gruppen.indexOf('Rauchauszug (5)'));
  assert.equal(await liste.getByRole('group', { name: 'Rauchauszug (5)' }).getByRole('option').count(), 4);
  // Tastatur: Pfeil nach unten läuft über alle sichtbaren Treffer; Enter auf „Weitere anzeigen“ klappt die Gruppe auf.
  await liste.getByRole('option', { name: 'Weitere anzeigen (2)' }).click();
  assert.equal(await liste.getByRole('group', { name: 'Rauchauszug (5)' }).getByRole('option').count(), 5);
  await s.keyboard.press('ArrowDown');
  await s.keyboard.press('Enter');
  await mappe.getByRole('button', { name: 'Zu „Zebrabank“ legen' }).waitFor();
  // #1691: „Was hängt daran?“ – Depot und Auszüge der Bank als Baum, direkt als Ziel wählbar (zweiter Klick).
  const baum = mappe.getByRole('tree', { name: 'Was hängt daran?' });
  // Sechs Mappen zeigen auf die Bank: fünf stehen da, darunter „Weitere anzeigen (1)“.
  await baum.getByRole('treeitem', { name: 'Weitere anzeigen (1)' }).click();
  await baum.getByRole('treeitem', { name: /Zebrabank Depot/ }).waitFor();
  assert.equal(await baum.getByRole('treeitem', { name: /Zebrabank Auszug/ }).count(), 5);
  // Tastatur: erster Eintrag per Tab erreichbar, Pfeil runter wandert, Enter wählt.
  const erster = baum.getByRole('treeitem').first();
  await erster.focus();
  await s.keyboard.press('ArrowDown');
  const zweiter = await baum.getByRole('treeitem').nth(1).innerText();
  await s.keyboard.press('Enter');
  const titel = zweiter
    .replace(/^[▸▾]\s*/, '')
    .split('·')[0]
    .trim();
  await mappe.getByRole('button', { name: `Zu „${titel}“ legen` }).waitFor();
  // Der Fokus geht nicht verloren: Er steht auf dem Titel der neu gewählten Mappe (Bildschirmleser sagt ihn an).
  await s.waitForFunction((t) => document.activeElement?.textContent?.trim() === t, titel);
  // Der Baum zeigt jetzt die Nachbarn der neuen Wahl – die Bank, zurück in einem Klick.
  await mappe
    .getByRole('tree', { name: 'Was hängt daran?' })
    .getByRole('treeitem', { name: /^Zebrabank · / })
    .click();
  await mappe.getByRole('button', { name: 'Zu „Zebrabank“ legen' }).waitFor();
});

// #1691 am Handy: Der Pfeil zum Aufklappen hat eine eigene Tippfläche von 44 × 44 px – ein Tipp darauf klappt auf und
// lässt die Wahl, wie sie ist.
rauchtest('Handy: „Was hängt daran?“ – Aufklappen über den Pfeil mit 44-px-Tippfläche (#1691)', { als: LENA, handy: true }, async (s) => {
  const verwaltung = await sitzung(LENA);
  await api('POST', '/api/konto/verwaltung', { cookie: verwaltung, body: { passwort: LENA.passwort } });
  const typ = async (name, felder = []) =>
    (
      await api('POST', '/api/typen', {
        cookie: verwaltung,
        body: { name, titelVorlage: '{name}', felder: [{ key: 'name', label: 'Name', typ: 'text', pflicht: true }, ...felder] },
      })
    ).daten;
  const verweis = (key, ziel) => ({ key, label: key, typ: 'referenz', zielTypen: [ziel.id] });
  const bank = await typ('Handybank');
  const konto = await typ('Handykonto', [verweis('bank', bank)]);
  const beleg = await typ('Handybeleg', [verweis('konto', konto)]);
  const lege = async (typId, werte) => (await api('POST', '/api/mappen', { cookie: verwaltung, body: { typId, werte } })).daten;
  const quokka = await lege(bank.id, { name: 'Quokkabank' });
  const k = await lege(konto.id, { name: 'Quokkakonto', bank: quokka.id });
  await lege(beleg.id, { name: 'Quokkabeleg', konto: k.id });
  const brief = await eigenePost('Brief Quokkabank Beispiel', ['Brief Quokkabank Beispiel']);
  await s.goto(BASIS + `/ablage/eingang/${brief.id}`);
  await s.waitForURL(new RegExp(`/${brief.id}/uebernehmen$`));
  const mappe = s.getByRole('region', { name: 'Mappe' });
  await mappe.getByRole('radio', { name: 'Vorhandene Mappe' }).click();
  await mappe.getByRole('combobox', { name: 'Mappe suchen …' }).fill('Quokkabank');
  await mappe
    .getByRole('listbox')
    .getByRole('option', { name: /^Quokkabank/ })
    .first()
    .click();
  await mappe.getByRole('button', { name: 'Zu „Quokkabank“ legen' }).waitFor();
  const eintrag = mappe.getByRole('tree', { name: 'Was hängt daran?' }).getByRole('treeitem', { name: /Quokkakonto/ });
  const pfeil = eintrag.locator('.ue-baum-pfeil');
  const box = await pfeil.boundingBox();
  assert.ok(box.width >= 44 && box.height >= 44, `Pfeil ${Math.round(box.width)} × ${Math.round(box.height)} px`);
  await pfeil.tap();
  await mappe.getByRole('treeitem', { name: /Quokkabeleg/ }).waitFor();
  assert.equal(await eintrag.getAttribute('aria-expanded'), 'true');
  // Aufgeklappt, nicht gewählt: Ziel ist weiter die Bank.
  await mappe.getByRole('button', { name: 'Zu „Quokkabank“ legen' }).waitFor();
});

/** Die drei Wahlen auf „Dokument übernehmen“ (#1217) und worauf je Wahl gewartet wird. */
const UEBERNEHMEN_WAHLEN = [
  ['Neue Mappe', (m) => m.getByRole('combobox', { name: 'Mappentyp suchen …' }).waitFor()],
  ['Vorhandene Mappe', (m) => m.getByRole('combobox', { name: 'Mappe suchen …' }).waitFor()],
  ['Nur erledigen', (m) => m.getByRole('button', { name: 'Erledigt' }).waitFor()],
];

rauchtest(
  'Dokument übernehmen aus Bausteinen: axe ohne Verstoß in allen drei Wahlen, hell und dunkel (#1217)',
  { als: LENA },
  async (s) => {
    const brief = await eigenePost('Werbung Möbelhaus Beispiel', ['Werbung Möbelhaus Beispiel']);
    const funde = [];
    for (const schema of ['light', 'dark']) {
      await schemaWechseln(s, schema);
      await s.goto(BASIS + `/ablage/eingang/${brief.id}`);
      await s.waitForURL(new RegExp(`/${brief.id}/uebernehmen$`));
      const mappe = s.getByRole('region', { name: 'Mappe' });
      await s.getByRole('region', { name: 'Dokument' }).getByRole('img', { name: 'Seite 1' }).waitFor();
      for (const [wahl, warte] of UEBERNEHMEN_WAHLEN) {
        await mappe.getByRole('radio', { name: wahl }).click();
        await warte(mappe);
        await s.waitForLoadState('networkidle');
        for (const v of await axePruefen(s, ['.spalte.liste', '.spalte.mappe'])) funde.push(`${wahl} (${schema}): ${v}`);
      }
    }
    assert.deepEqual(funde, [], `axe meldet Verstöße:\n${funde.join('\n')}`);
  },
);

rauchtest('Handy: Dokument übernehmen mit 44-px-Tippflächen in allen drei Wahlen (#1217)', { handy: true, als: LENA }, async (s) => {
  const brief = await eigenePost('Werbung Gartenmarkt Beispiel', ['Werbung Gartenmarkt Beispiel']);
  await s.goto(BASIS + `/ablage/eingang/${brief.id}`);
  await s.waitForURL(new RegExp(`/${brief.id}/uebernehmen$`));
  const mappe = s.getByRole('region', { name: 'Mappe' });
  // Am Handy stehen die drei Wahlen untereinander, keine ist abgeschnitten.
  await mappe.getByRole('radio', { name: 'Nur erledigen' }).waitFor();
  const breiten = await mappe.getByRole('radio').evaluateAll((l) => l.map((e) => e.scrollWidth <= e.clientWidth));
  assert.deepEqual(breiten, [true, true, true], 'Wahlen am Handy abgeschnitten');
  const funde = [];
  for (const [wahl, warte] of UEBERNEHMEN_WAHLEN) {
    await mappe.getByRole('radio', { name: wahl }).click();
    await warte(mappe);
    await s.waitForLoadState('networkidle');
    for (const v of await tippflaechenPruefen(s, ['.ue-kopf', '.ue-dokkopf', '.ue-wohin', '.ue-leiste'])) funde.push(`${wahl}: ${v}`);
  }
  await keineWaagerechteRolle(s);
  assert.deepEqual(funde, [], `Zu kleine Tippflächen am Handy:\n${funde.join('\n')}`);
});

/** Eine kleine E-Mail (nur Persona-Adressen) für Post mit Archivfassung (#1137). */
const MAIL_EML = Buffer.from(
  [
    'From: Lena Becker <lena@example.org>',
    'To: Jonas Becker <jonas@example.org>',
    'Subject: Angebot Dachrinne',
    'Date: Tue, 16 Nov 2027 08:15:00 +0100',
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    '',
    'Hallo Jonas, anbei das Angebot für die Dachrinne.',
    '',
  ].join('\r\n'),
);

/** Post mit einer E-Mail, deren Archivfassung (PDF/A mit Textebene) fertig ist. */
async function postMitMail(betreff) {
  const cookie = await sitzung(LENA);
  const brief = (await api('POST', '/api/post', { cookie, body: { betreff } })).daten;
  const mail = (
    await api(
      'POST',
      `/api/mappen/${brief.id}/dokumente?register=dokumente&name=${encodeURIComponent(`${betreff}.eml`)}&typ=message/rfc822`,
      { cookie, body: MAIL_EML, roh: true },
    )
  ).daten.dokument;
  await archivfassungAblegen(mail.sha256, beispielPdf(`Angebot Dachrinne Beispiel 2027\nVon: Lena Becker`));
  return brief;
}

rauchtest(
  'Dokument übernehmen: E-Mail mit Archivfassung als Seitenbilder mit Text, nicht im PDF-Betrachter (#1137)',
  { als: LENA, timeout: 90_000 },
  async (s) => {
    const brief = await postMitMail('Angebot Dachrinne');
    const funde = [];
    for (const schema of ['light', 'dark']) {
      await schemaWechseln(s, schema);
      await s.goto(BASIS + `/ablage/eingang/${brief.id}`);
      await s.waitForURL(new RegExp(`/${brief.id}/uebernehmen$`));
      const blatt = s.getByRole('region', { name: 'Dokument' }).getByRole('article', { name: 'Angebot Dachrinne.eml' });
      // Seitenbild der Archivfassung mit Wörtern – kein iframe mit dem Betrachter des Browsers.
      const bild = blatt.getByRole('img', { name: 'Seite 1' });
      await bild.waitFor();
      await s.waitForFunction((el) => el.complete && el.naturalWidth > 0, await bild.elementHandle(), { timeout: 20_000 });
      assert.ok((await blatt.locator('.ue-wort').count()) > 0, 'Wörter der Archivfassung zum Markieren');
      assert.equal(await blatt.locator('iframe').count(), 0, 'kein PDF-Betrachter des Browsers');
      await s.waitForLoadState('networkidle');
      for (const v of await axePruefen(s, ['.spalte.liste', '.spalte.mappe'])) funde.push(`PDF/A (${schema}): ${v}`);
    }
    const blatt = s.getByRole('region', { name: 'Dokument' }).getByRole('article', { name: 'Angebot Dachrinne.eml' });
    // „Original“: die Mail zum Lesen (#1322) wie in der Mappe – Kopf, Text, „Original herunterladen“, kein Betrachter.
    await blatt.getByRole('radio', { name: 'Original' }).click();
    const mailansicht = blatt.getByRole('article', { name: 'E-Mail Angebot Dachrinne.eml' });
    await mailansicht.getByText('Angebot Dachrinne', { exact: true }).waitFor();
    await mailansicht.getByText('Hallo Jonas, anbei das Angebot für die Dachrinne.').waitFor();
    for (const v of await axePruefen(s, ['.spalte.liste', '.spalte.mappe'])) funde.push(`Original: ${v}`);
    await blatt.getByRole('button', { name: 'Original herunterladen' }).waitFor();
    assert.equal(await blatt.locator('iframe, img').count(), 0);
    await blatt.getByRole('radio', { name: 'PDF/A' }).click();
    await blatt.getByRole('img', { name: 'Seite 1' }).waitFor();
    assert.deepEqual(funde, [], `axe meldet Verstöße:\n${funde.join('\n')}`);
    await api('PUT', `/api/mappen/${brief.id}`, { cookie: await sitzung(LENA), body: { werte: { stand: 'Erledigt' } } });
  },
);

rauchtest(
  'Handy: E-Mail mit Archivfassung beim Übernehmen – Seitenbild, 44-px-Tippflächen (#1137)',
  { handy: true, als: LENA },
  async (s) => {
    const brief = await postMitMail('Angebot Regenfass');
    await s.goto(BASIS + `/ablage/eingang/${brief.id}`);
    await s.waitForURL(new RegExp(`/${brief.id}/uebernehmen$`));
    const blatt = s.getByRole('region', { name: 'Dokument' }).getByRole('article', { name: 'Angebot Regenfass.eml' });
    await blatt.getByRole('img', { name: 'Seite 1' }).waitFor();
    assert.equal(await blatt.locator('iframe').count(), 0);
    await s.waitForLoadState('networkidle');
    assert.deepEqual(await tippflaechenPruefen(s, ['.ue-dokkopf']), [], 'Zu kleine Tippflächen am Handy');
    await keineWaagerechteRolle(s);
    await api('PUT', `/api/mappen/${brief.id}`, { cookie: await sitzung(LENA), body: { werte: { stand: 'Erledigt' } } });
  },
);

rauchtest('Lange Post übernehmen: Tippen bleibt flüssig, während die Rahmen erscheinen (#1255)', { als: LENA }, async (s) => {
  // 80 Seiten mit je 55 Zeilen Text (rund 40 000 Wörter); der Betreff steht erst auf der letzten Seite.
  const zeile = (n) => `Versicherungsbedingungen Abschnitt ${n} Beitrag 84,20 EUR ab 01.03.2027 Hausrat Beispielweg 12 Dresden Seite`;
  const seiten = Array.from({ length: 80 }, (_, i) => Array.from({ length: 55 }, (_, k) => zeile(i * 55 + k)).join('\n'));
  seiten[79] += '\nHausrat Versicherung Beispiel 2027';
  const cookie = await sitzung(LENA);
  const brief = (await api('POST', '/api/post', { cookie, body: { betreff: 'Hausrat Versicherung Beispiel 2027' } })).daten;
  await api(
    'POST',
    `/api/mappen/${brief.id}/dokumente?register=dokumente&name=${encodeURIComponent('Hausrat Bedingungen.pdf')}&typ=application/pdf`,
    { cookie, body: beispielPdfSeiten(seiten), roh: true },
  );
  try {
    await s.goto(BASIS + `/ablage/eingang/${brief.id}`);
    await s.waitForURL(new RegExp(`/${brief.id}/uebernehmen$`));
    const dokument = s.getByRole('region', { name: 'Dokument' });
    await dokument.getByRole('img', { name: 'Seite 1 von 80', exact: true }).waitFor();
    const mappe = s.getByRole('region', { name: 'Mappe' });
    await mappe.getByRole('combobox', { name: 'Mappentyp suchen …' }).click();
    await mappe.getByRole('option', { name: /^Vertrag Laufender Vertrag/ }).click();
    // Gleich danach tippen: Jede Taste kommt sofort an, auch wenn die Rahmen noch gesucht werden.
    const feld = mappe.getByRole('textbox', { name: 'Vertragsnummer' });
    await feld.click();
    const start = Date.now();
    await feld.pressSequentially('HR-2027-0815');
    const dauer = Date.now() - start;
    assert.equal(await feld.inputValue(), 'HR-2027-0815');
    assert.ok(dauer < 4000, `Tippen dauerte ${dauer} ms`);
    // Die Rahmen erscheinen nach und nach – auch der für den Betreff auf der letzten Seite. Sie stehen schon dort, bevor
    // die Seite ihr Bild bekommt (#1339); „Seite 80“ eingeben und Enter springt hin.
    await dokument.getByRole('button', { name: 'Rahmen 1: Hausrat Versicherung Beispiel 2027' }).waitFor({ timeout: 30_000 });
    const sprung = dokument.getByRole('textbox', { name: 'Seite (1 bis 80), mit Enter dorthin springen' });
    await sprung.fill('80');
    await sprung.press('Enter');
    await dokument.getByRole('img', { name: 'Seite 80 von 80', exact: true }).waitFor();
  } finally {
    await api('DELETE', `/api/mappen/${brief.id}?grund=nicht_noetig`, { cookie });
  }
});

/** Post mit einem eingescannten PDF: Rechnung (Seite 1–2) und HU-Protokoll (Seite 3–5) in einer Datei (#1162). */
async function postMitScan(betreff) {
  const cookie = await sitzung(LENA);
  const brief = (await api('POST', '/api/post', { cookie, body: { betreff } })).daten;
  await api(
    'POST',
    `/api/mappen/${brief.id}/dokumente?register=dokumente&name=${encodeURIComponent('Scan Werkstatt.pdf')}&typ=application/pdf`,
    {
      cookie,
      body: beispielPdfSeiten(['Rechnung Werkstatt', 'Rechnung Seite 2', 'HU-Protokoll', 'HU-Protokoll Seite 2', 'HU-Protokoll Seite 3']),
      roh: true,
    },
  );
  return { brief, cookie };
}

/** Seitenansicht des Scans in der Post öffnen (⋯ → Seiten …) und warten, bis die Kacheln da sind. */
async function seitenansicht(s, brief) {
  await s.goto(BASIS + `/ablage/eingang/${brief.id}?als=post`);
  await s.getByRole('tab', { name: /^Dokumente/ }).click();
  const zeile = s.locator('.dokumentliste li:not(.anlagezeile)', { hasText: 'Scan Werkstatt.pdf' });
  await zeile.getByRole('button', { name: /^Weitere Handlungen für/ }).click();
  await s.getByRole('menuitem', { name: 'Seiten …' }).click();
  const ansicht = s.getByRole('region', { name: /^Seiten von/ });
  await ansicht.locator('.seitenraster .seite').nth(4).waitFor();
  return ansicht;
}

rauchtest(
  'Post: „Anlage ab hier“ in der Seitenansicht – Seiten 3–5 werden Anlage 1 des Dokuments (#1162)',
  { als: LENA, timeout: 90_000, erwartet: VORSCHAU_FOLGT },
  async (s) => {
    const { brief, cookie } = await postMitScan('Werkstatt Petra – HU');
    const ansicht = await seitenansicht(s, brief);
    const kacheln = ansicht.locator('.seitenraster .seite');
    // Nicht an der ersten Seite; an jeder anderen.
    assert.equal(await kacheln.nth(0).getByRole('button', { name: 'Anlage ab hier' }).count(), 0, 'an Seite 1 kein „Anlage ab hier“');
    assert.equal(await ansicht.getByRole('button', { name: 'Anlage ab hier' }).count(), 4);
    // Zwei Anlagen markieren (Anlage 1, 2), eine wieder zurücknehmen; „Teilen ab hier“ und „Anlage ab hier“ schließen sich aus.
    await kacheln.nth(2).getByRole('button', { name: 'Anlage ab hier' }).click();
    await kacheln.nth(4).getByRole('button', { name: 'Anlage ab hier' }).click();
    await kacheln.nth(4).getByText('Anlage 2', { exact: true }).waitFor();
    await kacheln.nth(2).getByText('Anlage 1', { exact: true }).waitFor();
    await ansicht.getByText(/· 2 Anlagen$/).waitFor();
    await kacheln.nth(4).getByRole('button', { name: 'Teilen ab hier' }).click();
    await kacheln.nth(4).getByText('Teil 2', { exact: true }).waitFor();
    assert.equal(await kacheln.nth(4).getByText('Anlage 2', { exact: true }).count(), 0);
    await kacheln.nth(4).getByRole('button', { name: 'Nicht teilen' }).click();
    await ansicht.getByText(/· 1 Anlage$/).waitFor();
    await ansicht.getByText('Die Seiten ab „Anlage ab hier“ werden Anlagen des Dokuments.', { exact: false }).waitFor();
    // axe hell und dunkel auf der Seitenansicht mit Markierung.
    const funde = [];
    for (const schema of ['light', 'dark']) {
      await schemaWechseln(s, schema);
      for (const v of await axePruefen(s, ['.pdfseiten'])) funde.push(`${schema}: ${v}`);
    }
    await schemaWechseln(s, 'light');
    assert.deepEqual(funde, [], `axe meldet Verstöße:\n${funde.join('\n')}`);
    // Übernehmen: Rückfrage, dann neue Post mit Dokument und Anlage; die Ausgangspost behält das ganze PDF und ist erledigt.
    await ansicht.getByRole('button', { name: 'Übernehmen' }).click();
    const frage = s.getByRole('alertdialog', { name: 'Anlage anlegen?' });
    await frage.getByText('Aus dieser Post entsteht eine neue Post mit „Scan Werkstatt.pdf“ und einer Anlage.', { exact: false }).waitFor();
    await frage.getByRole('button', { name: 'Anlegen' }).click();
    await s.getByText('Neue Post angelegt:').waitFor();
    const alt = (await api('GET', `/api/mappen/${brief.id}`, { cookie })).daten;
    assert.equal(alt.mappe.werte.stand, 'Erledigt');
    assert.equal(alt.dokumente.length, 1, 'die Ausgangspost behält das ganze PDF');
    const neuId = [].concat(alt.mappe.werte.bezug).find((x) => x !== brief.id);
    const neu = (await api('GET', `/api/mappen/${neuId}`, { cookie })).daten;
    assert.equal(neu.mappe.werte.betreff, 'Werkstatt Petra – HU', 'der Betreff bleibt');
    const haupt = neu.dokumente.find((x) => !x.anlageZu);
    const anlage = neu.dokumente.find((x) => x.anlageZu);
    assert.equal(haupt.name, 'Scan Werkstatt.pdf');
    assert.equal(anlage.anlageZu, haupt.id);
    assert.equal(anlage.anlageNr, 1);
    assert.equal(anlage.name, 'Scan Werkstatt – Anlage 1.pdf');
    // Aufräumen: die neue Post erledigen, damit „Neue Post“ für spätere Tests gleich bleibt.
    await api('PUT', `/api/mappen/${neuId}`, { cookie, body: { werte: { stand: 'Erledigt' } } });
  },
);

rauchtest(
  'Post: „Anlage ab hier“ an einem Dokument mit Anlage – die bisherige wandert mit, die neue wird Anlage 2 (#1303)',
  { als: LENA, timeout: 90_000, erwartet: VORSCHAU_FOLGT },
  async (s) => {
    const { brief, cookie } = await postMitScan('Werkstatt Petra – Teilebestellung');
    // Die bisherige Anlage: das HU-Protokoll, wie aus einer E-Mail, als Anlage 1 am Scan.
    const hu = (
      await api(
        'POST',
        `/api/mappen/${brief.id}/dokumente?register=dokumente&name=${encodeURIComponent('HU-Protokoll.pdf')}&typ=application/pdf`,
        {
          cookie,
          body: beispielPdfSeiten(['HU-Protokoll', 'HU-Protokoll Seite 2']),
          roh: true,
        },
      )
    ).daten.dokument;
    const scan = (await api('GET', `/api/mappen/${brief.id}`, { cookie })).daten.dokumente.find((x) => x.name === 'Scan Werkstatt.pdf');
    await api('POST', `/api/dokumente/${scan.id}/anlagen`, { cookie, body: { dokument: hu.id } });
    // Die Anlage hat seit #1487 dasselbe Menü „⋯“ wie ein Dokument, mit „Zum eigenen Dokument machen“ – „Anlage ab hier“
    // gibt es an ihr nicht (nur am Hauptdokument der Post).
    await s.goto(BASIS + `/ablage/eingang/${brief.id}?als=post`);
    await s.getByRole('tab', { name: /^Dokumente/ }).click();
    await s.getByRole('button', { name: 'Weitere Handlungen für HU-Protokoll.pdf' }).click();
    await s.getByRole('menuitem', { name: 'Zum eigenen Dokument machen' }).waitFor();
    await s.keyboard.press('Escape');
    // Am Hauptdokument schon: die neue Anlage zählt hinter der bisherigen weiter.
    const ansicht = await seitenansicht(s, brief);
    const kacheln = ansicht.locator('.seitenraster .seite');
    await kacheln.nth(3).getByRole('button', { name: 'Anlage ab hier' }).click();
    await kacheln.nth(3).getByText('Anlage 2', { exact: true }).waitFor();
    await ansicht.getByRole('button', { name: 'Übernehmen' }).click();
    const frage = s.getByRole('alertdialog', { name: 'Anlage anlegen?' });
    await frage.getByText('Die bisherige Anlage kommt mit in die (erste) neue Post und bleibt dort Anlage 1', { exact: false }).waitFor();
    await frage.getByRole('button', { name: 'Anlegen' }).click();
    await s.getByText('Neue Post angelegt:').waitFor();
    const alt = (await api('GET', `/api/mappen/${brief.id}`, { cookie })).daten;
    assert.deepEqual(
      alt.dokumente.map((x) => [x.name, x.anlageZu ?? null]),
      [['Scan Werkstatt.pdf', null]],
      'die Ausgangspost behält das ganze PDF, ohne verwaiste Anlage',
    );
    const neuId = [].concat(alt.mappe.werte.bezug).find((x) => x !== brief.id);
    const neu = (await api('GET', `/api/mappen/${neuId}`, { cookie })).daten;
    const haupt = neu.dokumente.find((x) => !x.anlageZu);
    assert.deepEqual(
      neu.dokumente
        .filter((x) => x.anlageZu === haupt.id)
        .sort((a, b) => a.anlageNr - b.anlageNr)
        .map((x) => [x.id === hu.id, x.name, x.anlageNr]),
      [
        [true, 'HU-Protokoll.pdf', 1],
        [false, 'Scan Werkstatt – Anlage 2.pdf', 2],
      ],
    );
    // Die Historie beider Posts nennt die mitgewanderte Anlage.
    for (const id of [brief.id, neuId]) {
      const h = (await api('GET', `/api/mappen/${id}/historie`, { cookie })).daten;
      assert.ok(
        h.some((e) => e.art === 'post_geteilt' && /mitgewandert: HU-Protokoll\.pdf/.test(String(e.daten?.text))),
        `Historie ${id}`,
      );
    }
    await api('PUT', `/api/mappen/${neuId}`, { cookie, body: { werte: { stand: 'Erledigt' } } });
  },
);

rauchtest(
  'Handy: „Anlage ab hier“ in der Seitenansicht mit 44-px-Tippflächen (#1162)',
  { handy: true, als: LENA, timeout: 90_000, erwartet: VORSCHAU_FOLGT },
  async (s) => {
    const { brief, cookie } = await postMitScan('Werkstatt Jonas – HU');
    const ansicht = await seitenansicht(s, brief);
    await ansicht.locator('.seitenraster .seite').nth(2).getByRole('button', { name: 'Anlage ab hier' }).click();
    await ansicht.locator('.seitenraster .seite').nth(2).getByText('Anlage 1', { exact: true }).waitFor();
    assert.deepEqual(await tippflaechenPruefen(s, ['.pdfseiten']), [], 'Zu kleine Tippflächen am Handy');
    await keineWaagerechteRolle(s);
    await api('PUT', `/api/mappen/${brief.id}`, { cookie, body: { werte: { stand: 'Erledigt' } } });
  },
);

// #935, #1596: Steht am Ende – legt einen Vertragspartner an. Die Mappe aus der Post bleibt ungespeichert offen.
rauchtest(
  'Neue Post: Vertragspartner in der rechten Spalte anlegen, mit Brotkrümeln und Vorschlägen aus dem Dokument (#1596)',
  { als: LENA },
  async (s) => {
    const brief = await eigenePost('Heizungsbau Rechnung', [
      'Rechnung R-2027-55\nHeizungsbau Muster KG · Musterweg 1 · 01234 Musterstadt\nKundennummer K-4711',
    ]);
    await s.goto(BASIS + `/ablage/eingang/${brief.id}`);
    await s.waitForURL(new RegExp(`/${brief.id}/uebernehmen$`));
    const mappe = s.getByRole('region', { name: 'Mappe' });
    const dokument = s.getByRole('region', { name: 'Dokument' });
    const wo = mappe.getByRole('navigation', { name: 'Wo du gerade bist' });
    await mappe.getByText(/^Vorschlag, weil „Rechnung“ im Dokument steht/).waitFor();
    await dokument.getByRole('img', { name: 'Seite 1' }).waitFor();
    assert.deepEqual(await kruemel(wo), ['Neue Post', 'Rechnung']);
    const aussteller = mappe.locator('[data-anker="mappe.feld:aussteller"]');
    // Anlegen steht als letzter Eintrag der Liste (#1288) und öffnet die nächste Ebene rechts – kein Fenster (#1596).
    const anlegen = async () => {
      await aussteller.getByRole('combobox').click();
      await aussteller.getByRole('option', { name: '+ Vertragspartner anlegen …' }).click();
      await mappe.getByText('Neue Mappe für „Aussteller“ in „Rechnung“. Nach dem Speichern geht es dorthin zurück.').waitFor();
    };
    // „Entwurf verwerfen“: eine Ebene zurück, ohne Rückfrage; das Verweisfeld bleibt leer.
    await anlegen();
    assert.equal(await s.getByRole('dialog', { name: 'Vertragspartner anlegen' }).count(), 0, 'Fenster statt Ebene');
    await dokument.getByRole('img', { name: 'Seite 1' }).waitFor();
    await mappe.getByRole('button', { name: 'Entwurf verwerfen' }).click();
    await aussteller.getByRole('combobox').waitFor();
    assert.equal(await aussteller.getByRole('link').count(), 0);
    // Früherer Brotkrümel: gelbe Rückfrage, „Weiter bearbeiten“ bleibt, „Entwürfe verwerfen“ geht zurück.
    await anlegen();
    assert.deepEqual(await kruemel(wo), ['Neue Post', 'Rechnung', 'Vertragspartner (neu)']);
    await wo.getByRole('button', { name: 'Rechnung' }).click();
    const frage = mappe.getByRole('alert').filter({ hasText: '„Vertragspartner (neu)“ ist noch nicht gespeichert.' });
    await frage.getByText('Zurück zu „Rechnung“ und die Entwürfe verwerfen?', { exact: false }).waitFor();
    await frage.getByRole('button', { name: 'Weiter bearbeiten' }).click();
    await frage.waitFor({ state: 'detached' });
    await wo.getByRole('button', { name: 'Rechnung' }).click();
    await frage.getByRole('button', { name: 'Entwürfe verwerfen' }).click();
    await aussteller.getByRole('combobox').waitFor();
    // Kopf wie bei jeder Mappe, vorausgefüllt mit dem, was Ablago erkannt hat – gekennzeichnet, bis man es ändert.
    await anlegen();
    assert.deepEqual(await axePruefen(s, ['.spalte.mappe']), []);
    const name = mappe.getByRole('textbox', { name: 'Name', exact: true });
    const feldName = mappe.locator('[data-anker="mappe.feld:name"]');
    if (await name.inputValue()) {
      await feldName.getByText(/^(Sicher erkannt|Bitte prüfen)$/).waitFor();
      await name.fill('Heizungsbau Muster KG ');
      await feldName.getByText(/^(Sicher erkannt|Bitte prüfen)$/).waitFor({ state: 'detached' });
    }
    await name.fill('Heizungsbau Muster KG');
    await mappe.getByRole('heading', { name: 'Heizungsbau Muster KG', level: 1 }).waitFor();
    // Anklicken vom Dokument geht in die offene Ebene: Feld wählen, Text markieren – er landet dort.
    const kundennummer = mappe.getByRole('textbox', { name: 'Kundennummer' });
    await kundennummer.fill('');
    await kundennummer.click();
    const wort = dokument.locator('.ue-wort').last();
    await wort.hover();
    await s.mouse.down();
    await s.mouse.up();
    await s.waitForFunction(() => document.querySelector('#feld-e2-kundennummer')?.value === 'K-4711');
    await mappe.getByRole('button', { name: 'Speichern und zurück zu „Rechnung“' }).click();
    // Zurück auf Ebene 1: Im Feld steht die neue Mappe mit kurzer Bestätigung; die Rechnung ist noch nicht gespeichert.
    await aussteller.getByRole('link', { name: 'Heizungsbau Muster KG' }).waitFor();
    await aussteller.getByText('„Heizungsbau Muster KG“ angelegt und eingetragen.').waitFor();
    assert.deepEqual(await kruemel(wo), ['Neue Post', 'Rechnung']);
    assert.match(s.url(), new RegExp(`/${brief.id}/uebernehmen$`));
    await mappe.getByText('Beim Speichern wandern Dokumente und Historie der Post hierher, die Post kommt in den Papierkorb.').waitFor();
  },
);

// #886, #887: Steht am Ende – stellt im Mappentyp Rechnung ein, dass der Aussteller aus dem Vertrag folgt, und legt eine Rechnung an.
rauchtest('Verweisfeld folgt aus einem anderen; passt es nicht, sagt die Mappe womit (#886, #887)', { als: LENA }, async (s) => {
  // Im Mappentyp-Editor: Aussteller → „Folgt aus“ Vertrag, Angabe Vertragspartner.
  await s.goto(BASIS + '/ablage/start');
  await verwalten(s);
  await s
    .getByRole('complementary', { name: 'Bereiche' })
    .getByRole('link', { name: /^Mappentypen/ })
    .click();
  await s.getByRole('link', { name: /^Rechnung \d+ Felder/ }).click();
  const bearbeitung = s.getByRole('region', { name: 'Bearbeitung' });
  await bearbeitung.getByRole('heading', { name: 'Rechnung', level: 1 }).waitFor();
  const felder = bearbeitung.getByRole('region', { name: 'Felder' });
  await felder.getByRole('button', { name: 'Felder' }).click();
  await felder.getByRole('button', { name: /^Aussteller aussteller/ }).click();
  await felder.getByLabel('Folgt aus').selectOption({ label: 'Vertrag' });
  assert.equal(await felder.getByLabel('Angabe aus „Vertrag“').inputValue(), 'vertragspartner');
  // Erst fertig speichern lassen (#1409, wie #1396): Gesperrt ist der Knopf auch, solange gespeichert wird. Nach dem
  // Speichern lädt der Editor die Typen und danach seine Fassungen neu – endet die Verwaltung vorher, antwortet der
  // Server darauf mit 403. Also: PUT fertig, Meldung da, Fassungen neu geladen.
  const pfad = (r) => new URL(r.url()).pathname;
  const gespeichert = s.waitForResponse((r) => r.request().method() === 'PUT' && /^\/api\/typen\//.test(pfad(r)));
  await bearbeitung.getByRole('button', { name: 'Mappentyp speichern' }).click();
  await gespeichert;
  // Erst jetzt lauschen: Die Fassungen lädt der Editor erst nach dem Neuladen der Typen, also nach dem PUT.
  const fassungen = s.waitForResponse((r) => r.request().method() === 'GET' && /^\/api\/typen\/[^/]+\/fassungen$/.test(pfad(r)));
  await bearbeitung.getByText('Mappentyp gespeichert.').waitFor();
  await fassungen;
  await bearbeitung.getByRole('button', { name: 'Mappentyp speichern', disabled: true }).waitFor();
  await felder.getByText('folgt aus Vertrag').waitFor();
  await s.getByRole('button', { name: 'Verwaltung beenden' }).click();
  await s.getByRole('region', { name: 'Du verwaltest gerade Ablago.' }).waitFor({ state: 'detached' });
  const rechnung = (await api('GET', '/api/typen', { cookie: await sitzung(LENA) })).daten.find((x) => x.name === 'Rechnung');
  assert.deepEqual(rechnung.felder.find((f) => f.key === 'aussteller').folgtAus, { feld: 'vertrag', zielFeld: 'vertragspartner' });
  await s.goto(BASIS + `/ablage/${rechnung.id}/neu`);
  const mappe = s.getByRole('region', { name: 'Mappe' });
  await mappe.getByRole('heading', { name: 'Neue Mappe', level: 1 }).waitFor();
  await mappe.getByRole('textbox', { name: 'Rechnungsnummer', exact: true }).fill('R-2027-88');
  await mappe.getByLabel('Rechnungsdatum', { exact: true }).fill('2027-01-15');
  await mappe.getByRole('textbox', { name: 'Rechnungsbetrag', exact: true }).fill('120,00');
  // Vertrag gewählt → der Aussteller füllt sich und ist markiert.
  const vertrag = mappe.locator('[data-anker="mappe.feld:vertrag"]');
  await vertrag.getByRole('combobox').fill('Wartungsvertrag');
  await vertrag.getByRole('option', { name: 'Wartungsvertrag Heizung' }).click();
  const aussteller = mappe.locator('[data-anker="mappe.feld:aussteller"]');
  await aussteller.getByRole('link', { name: 'Heizungsbau Beispiel GmbH' }).waitFor();
  await aussteller.getByText('aus Vertrag').waitFor();
  // Von Hand etwas anderes: keine Sperre, aber die Frage, ob der Vertrag geleert werden soll – „Behalten“.
  // Kein „Ändern“ (#1288): ✕ entfernt, dann neu wählen.
  await aussteller.getByRole('button', { name: 'Aussteller entfernen' }).click();
  await aussteller.getByRole('combobox').fill('Stadtwerke');
  await aussteller.getByRole('option', { name: 'Stadtwerke Musterstadt' }).click();
  const frage = s.getByRole('alertdialog', { name: 'Vertrag leeren?' });
  await frage
    .getByText('Vertrag „Wartungsvertrag Heizung“ gehört zu „Heizungsbau Beispiel GmbH“, nicht zu „Stadtwerke Musterstadt“.')
    .waitFor();
  await frage.getByRole('button', { name: 'Behalten' }).click();
  // Gelb am Feld, mit dem Grund statt „Filter“; Speichern geht trotzdem.
  await vertrag.getByText('passt nicht zu „Aussteller“').waitFor();
  await mappe.getByRole('button', { name: 'Mappe speichern' }).click();
  await mappe.getByRole('heading', { name: /^R-2027-88/, level: 1 }).waitFor();
  // Über den Registern die Zeile; ein Klick springt ins Register zum Feld.
  await mappe.getByRole('button', { name: 'Achtung: Vertrag passt nicht zu „Aussteller“.' }).click();
  await s.waitForFunction(() => document.activeElement?.closest('[data-anker="mappe.feld:vertrag"]'));
});
