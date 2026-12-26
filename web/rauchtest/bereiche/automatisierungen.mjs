// Reihenfolge im Gesamtlauf (#1775): 210 · Gruppe handy
/**
 * Rauchtests: Werkbank → Automatisierungen und Ablaufvorlagen (#1172–#1177).
 * Allein starten (frisch gestartetes Ablago, siehe rauchtest.mjs): node web/rauchtest/bereiche/automatisierungen.mjs [fehlerordner] [musterordner]
 */
import assert from 'node:assert/strict';
import '../einrichtung.mjs';
import {
  api,
  BASIS,
  daten,
  inTagen,
  LENA,
  probeDialog,
  rauchtest,
  schemaWechseln,
  sitzung,
  verwalten,
  WERKBANK_BEREICHE,
} from '../hilfen.mjs';
import { axePruefen, tippflaechenPruefen } from '../muster.mjs';

/* ---------- Werkbank → Automatisierungen und Ablaufvorlagen (#1172–#1177) ---------- */

rauchtest(
  'Automatisierungen: kompakte Liste, Mehrfachauswahl, gruppieren, Schalter an fester Stelle (#1172, #1173)',
  { als: LENA },
  async (s) => {
    const funde = [];
    await s.goto(BASIS + '/ablage/start');
    await verwalten(s);
    await s.goto(BASIS + '/werkbank/automatisierungen');
    const liste = s.getByRole('region', { name: 'Elemente' });
    const zeile = liste.getByRole('link', { name: /Rauchtest Auswahl A/ });
    await zeile.waitFor();
    // Höchstens zwei Zeilen je Eintrag (#1172).
    const hoehe = (await zeile.boundingBox()).height;
    assert.ok(hoehe < 70, `Eintrag ${hoehe} px hoch`);
    // Mehrfachauswahl: zwei wählen, gemeinsam ausschalten.
    for (const n of ['Rauchtest Auswahl A', 'Rauchtest Auswahl B']) await liste.getByRole('checkbox', { name: `${n} auswählen` }).check();
    const leiste = liste.getByRole('region', { name: 'Auswahl' });
    await leiste.getByText('2 ausgewählt').waitFor();
    for (const schema of ['light', 'dark']) {
      await schemaWechseln(s, schema);
      for (const v of await axePruefen(s, WERKBANK_BEREICHE)) funde.push(`Liste mit Auswahl (${schema}): ${v}`);
    }
    await schemaWechseln(s, 'light');
    await leiste.getByRole('button', { name: 'Ausschalten' }).click();
    await liste.getByText('2 Automatisierungen ausgeschaltet.').waitFor({ state: 'attached' });
    await leiste.waitFor({ state: 'detached' });
    // Gruppieren nach Ziel und nach Paket.
    const gruppieren = liste.getByRole('combobox', { name: 'Gruppieren' });
    await gruppieren.selectOption({ label: 'Nach Ziel' });
    await liste.getByRole('heading', { name: /^Aufgabe stellen/ }).waitFor();
    await gruppieren.selectOption({ label: 'Nach Paket' });
    await liste.getByRole('heading', { name: /^Eigene/ }).waitFor();
    // Editor (#1173): Schalter aus, kein Sprung, keine Meldung nach dem Umschalten.
    await zeile.click();
    const bearbeitung = s.getByRole('region', { name: 'Bearbeitung' });
    const schalter = bearbeitung.getByRole('switch', { name: 'Automatisierung an oder aus' });
    await schalter.waitFor();
    assert.equal(await schalter.getAttribute('aria-checked'), 'false');
    const vorher = await schalter.boundingBox();
    await schalter.click();
    await bearbeitung.locator('[role="switch"][aria-checked="true"]').waitFor();
    const nachher = await schalter.boundingBox();
    assert.deepEqual([nachher.x, nachher.y], [vorher.x, vorher.y], 'Schalter bleibt an seiner Stelle');
    assert.equal(await bearbeitung.getByText('Eingeschaltet.').count(), 0, 'keine zusätzliche Meldung');
    for (const schema of ['light', 'dark']) {
      await schemaWechseln(s, schema);
      for (const v of await axePruefen(s, WERKBANK_BEREICHE)) funde.push(`Editor (${schema}): ${v}`);
    }
    assert.deepEqual(funde, [], `axe meldet Verstöße:\n${funde.join('\n')}`);
  },
);

rauchtest(
  'Automatisierung: ausgeschaltet bleibt nach dem Speichern aus – im Editor und über die Liste (#1601)',
  { als: LENA },
  async (s) => {
    await s.goto(BASIS + '/ablage/start');
    await verwalten(s);
    await s.goto(BASIS + '/werkbank/automatisierungen');
    const liste = s.getByRole('region', { name: 'Elemente' });
    await liste.getByRole('link', { name: /Rauchtest Auswahl A/ }).click();
    const bearbeitung = s.getByRole('region', { name: 'Bearbeitung' });
    const schalter = bearbeitung.getByRole('switch', { name: 'Automatisierung an oder aus' });
    await schalter.waitFor();
    const stellung = (an) => bearbeitung.locator(`[role="switch"][aria-checked="${an}"]`).waitFor();
    const einschalten = async () => {
      if ((await schalter.getAttribute('aria-checked')) !== 'true') await schalter.click();
      await stellung(true);
    };
    /** Beschreibung ändern und speichern; danach ist der Schalter weiter aus – auch nach dem Neuladen. */
    const speichernBleibtAus = async (text) => {
      await s.locator('[data-sprungleiste]').getByRole('button', { name: 'Weitere Angaben' }).click();
      await bearbeitung.getByRole('textbox', { name: 'Beschreibung (optional)' }).fill(text);
      await s.getByRole('button', { name: 'Automatisierung speichern' }).click();
      await bearbeitung.getByText('Gespeichert.').waitFor();
      await stellung(false);
      await s.reload();
      await stellung(false);
    };
    // Weg 1: im Editor ausschalten, dann speichern.
    await einschalten();
    await schalter.click();
    await stellung(false);
    await speichernBleibtAus('Rauchtest #1601: Editor');
    // Weg 2: über die Liste ausschalten, dann im Editor speichern.
    await einschalten();
    await liste.getByRole('checkbox', { name: 'Rauchtest Auswahl A auswählen' }).check();
    await liste.getByRole('region', { name: 'Auswahl' }).getByRole('button', { name: 'Ausschalten' }).click();
    await liste.getByText('1 Automatisierung ausgeschaltet.').waitFor({ state: 'attached' });
    await stellung(false);
    await speichernBleibtAus('Rauchtest #1601: Liste');
  },
);

rauchtest(
  'Nach dem Speichern gilt der Stand des Servers, Weitergetipptes bleibt (#2470)',
  { als: LENA, erwartet: [{ status: 503, pfad: /^\/api\/werkbank\/automatisierungen$/ }] },
  async (s) => {
    const { vorlage } = daten.vorschlag;
    await s.goto(BASIS + '/ablage/start');
    await verwalten(s);
    const bearbeitung = s.getByRole('region', { name: 'Bearbeitung' });
    /** Leerzeichen am Ende speichern: Der Server entfernt es, das Feld zeigt seinen Stand, nichts gilt mehr als geändert. */
    const gekuerzt = async (feld, knopf, text) => {
      await feld.fill(`${text} `);
      await knopf.click();
      await bearbeitung.getByText('Gespeichert.').waitFor();
      await bearbeitung.getByRole('button', { name: 'Änderungen verwerfen', disabled: true }).waitFor();
      assert.equal(await feld.inputValue(), text);
    };
    await s.goto(BASIS + '/werkbank/automatisierungen');
    await s
      .getByRole('region', { name: 'Elemente' })
      .getByRole('link', { name: /Rauchtest Auswahl A/ })
      .click();
    await s.locator('[data-sprungleiste]').getByRole('button', { name: 'Weitere Angaben' }).click();
    const beschreibung = bearbeitung.getByRole('textbox', { name: 'Beschreibung (optional)' });
    const speichern = s.getByRole('button', { name: 'Automatisierung speichern' });
    await gekuerzt(beschreibung, speichern, 'Rauchtest #2470');
    // Noch einmal nur das Leerzeichen: Der gespeicherte Text ändert sich nicht, das Feld trotzdem.
    await gekuerzt(beschreibung, speichern, 'Rauchtest #2470');
    // Während des Speicherns weitergetippt: Das bleibt stehen und gilt als ungespeichert.
    let weiter;
    const gehalten = new Promise((r) => (weiter = r));
    const adresse = '**/api/werkbank/automatisierungen/*';
    await s.route(adresse, async (r) => {
      if (r.request().method() === 'PUT') await gehalten;
      await r.continue();
    });
    await beschreibung.fill('Rauchtest #2470: eins ');
    const gesendet = s.waitForRequest((r) => r.method() === 'PUT' && r.url().includes('/api/werkbank/automatisierungen/'));
    await speichern.click();
    await gesendet;
    await beschreibung.fill('Rauchtest #2470: eins und zwei');
    weiter();
    await bearbeitung.getByText('Gespeichert.').waitFor();
    await s.unroute(adresse);
    assert.equal(await beschreibung.inputValue(), 'Rauchtest #2470: eins und zwei');
    await bearbeitung.getByRole('button', { name: 'Änderungen verwerfen', disabled: false }).click();
    assert.equal(await beschreibung.inputValue(), 'Rauchtest #2470: eins');
    // Während des Speicherns wieder der alte Text: Auch das ist eine Eingabe und bleibt.
    let zurueck;
    const nochmal = new Promise((r) => (zurueck = r));
    await s.route(adresse, async (r) => {
      if (r.request().method() === 'PUT') await nochmal;
      await r.continue();
    });
    await beschreibung.fill('Rauchtest #2470: zwei');
    const wieder = s.waitForRequest((r) => r.method() === 'PUT' && r.url().includes('/api/werkbank/automatisierungen/'));
    await speichern.click();
    await wieder;
    await beschreibung.fill('Rauchtest #2470: eins');
    zurueck();
    await bearbeitung.getByText('Gespeichert.').waitFor();
    await s.unroute(adresse);
    await bearbeitung.getByRole('button', { name: 'Änderungen verwerfen', disabled: false }).waitFor();
    assert.equal(await beschreibung.inputValue(), 'Rauchtest #2470: eins');
    // Gespeichert, aber das Nachladen der Liste scheitert: Es gilt die Antwort des Speicherns.
    const listenadresse = '**/api/werkbank/automatisierungen';
    await s.route(listenadresse, (r) => r.fulfill({ status: 503, json: {} }));
    await gekuerzt(beschreibung, speichern, 'Rauchtest #2470: drei');
    await s.unroute(listenadresse);
    // Ablaufvorlage.
    await s.goto(BASIS + `/werkbank/ablaufvorlagen/${encodeURIComponent(vorlage.kennung)}`);
    await gekuerzt(
      bearbeitung.getByRole('textbox', { name: 'Name', exact: true }),
      s.getByRole('button', { name: 'Vorlage speichern' }),
      vorlage.name,
    );
  },
);

rauchtest(
  'Automatisierung: Die Änderung einer anderen Person wird nicht überschrieben; der eigene Schalter stört nicht (#2496)',
  { als: LENA, erwartet: [{ status: 409, pfad: /^\/api\/werkbank\/automatisierungen\/[^/]+$/ }] },
  async (s) => {
    const cookie = await sitzung(LENA);
    await api('POST', '/api/konto/verwaltung', { cookie, body: { passwort: LENA.passwort } });
    const pfad = '/api/werkbank/automatisierungen';
    const { id } = (
      await api('POST', pfad, {
        cookie,
        body: {
          name: 'Rauchtest Gleichzeitig',
          aktiv: false,
          wenn: { art: 'mappe.angelegt', typ: daten.tabelle.position.id },
          dann: [{ id: 'v', art: 'feld_verknuepft', ueber: 'auftrag', werte: { nr: 'x {beschreibung}' }, nurWenn: 'leer' }],
        },
      })
    ).daten;
    const stand = async () => (await api('GET', pfad, { cookie })).daten.automatisierungen.find((x) => x.id === id);
    await s.goto(BASIS + '/ablage/start');
    await verwalten(s);
    await s.goto(BASIS + `/werkbank/automatisierungen/${id}`);
    const bearbeitung = s.getByRole('region', { name: 'Bearbeitung' });
    const name = bearbeitung.locator('#auto-name');
    const speichern = s.getByRole('button', { name: 'Automatisierung speichern' });
    const verwerfen = bearbeitung.getByRole('button', { name: 'Änderungen verwerfen' });
    /** Umschalten lädt den Stand neu – wie das Nachfragen alle 15 Sekunden, nur ohne Warten. */
    const schalten = async (an) => {
      await bearbeitung.getByRole('switch', { name: 'Automatisierung an oder aus' }).click();
      await bearbeitung.locator(`[role="switch"][aria-checked="${an}"]`).waitFor();
    };
    // Nur selbst umgeschaltet: neue Version, gleicher Inhalt – Speichern geht.
    await name.fill('Rauchtest Gleichzeitig eins');
    await schalten(true);
    await speichern.click();
    await bearbeitung.getByText('Gespeichert.').waitFor();
    // Jemand anderes ändert die Beschreibung, während hier ein Entwurf offen ist.
    await name.fill('Rauchtest Gleichzeitig zwei');
    const { version } = await stand();
    await api('PUT', `${pfad}/${id}`, { cookie, body: { beschreibung: 'von Jonas', version } });
    await schalten(false);
    await speichern.click();
    await bearbeitung
      .getByText(/Jemand hat diese Automatisierung inzwischen geändert/)
      .first()
      .waitFor();
    assert.equal(await name.inputValue(), 'Rauchtest Gleichzeitig zwei', 'der Entwurf bleibt');
    let da = await stand();
    assert.deepEqual([da.name, da.beschreibung], ['Rauchtest Gleichzeitig eins', 'von Jonas'], 'nichts überschrieben');
    // Verwerfen zeigt den neuen Stand; darauf geht das Speichern wieder.
    await verwerfen.click();
    assert.equal(await name.inputValue(), 'Rauchtest Gleichzeitig eins');
    await name.fill('Rauchtest Gleichzeitig drei');
    await speichern.click();
    await bearbeitung.getByText('Gespeichert.').waitFor();
    da = await stand();
    assert.deepEqual([da.name, da.beschreibung], ['Rauchtest Gleichzeitig drei', 'von Jonas']);
    await api('DELETE', `${pfad}/${id}`, { cookie });
  },
);

rauchtest('Automatisierung: Platzhalter zum Anklicken an der Schreibmarke (#1177)', { als: LENA }, async (s) => {
  await s.goto(BASIS + '/ablage/start');
  await verwalten(s);
  await s.goto(BASIS + '/werkbank/automatisierungen');
  await s
    .getByRole('region', { name: 'Elemente' })
    .getByRole('link', { name: /Rauchtest Auswahl B/ })
    .click();
  const bearbeitung = s.getByRole('region', { name: 'Bearbeitung' });
  // Seit #2310 öffnet der hervorgehobene Text im Satz ein kleines Fenster mit Eingabe und Platzhaltern.
  await bearbeitung.getByRole('group', { name: 'Dann', exact: true }).getByRole('button', { name: /^„/ }).click();
  const text = bearbeitung.getByRole('textbox', { name: 'Text' });
  await text.waitFor();
  const platzhalter = bearbeitung.getByRole('group', { name: 'Platzhalter einsetzen' });
  await platzhalter.getByRole('group', { name: 'Allgemein' }).waitFor();
  await platzhalter.getByRole('group', { name: 'Vertrag' }).waitFor();
  // Schreibmarke an den Anfang, dann einsetzen: vorn statt hinten.
  await text.fill('Bitte prüfen');
  await text.press('Home');
  await platzhalter.getByRole('button', { name: /^Mappentyp/ }).click();
  assert.equal(await text.inputValue(), '{mappentyp}Bitte prüfen');
  assert.equal(await platzhalter.getByRole('button', { name: /^Mappentyp/ }).getAttribute('title'), '{mappentyp}');
});

rauchtest(
  'Ablaufvorlage: Mappentypen, „In“ immer sichtbar, Platzhalter, Ausprobieren als Probe (#1175, #1176, #1177)',
  { als: LENA },
  async (s) => {
    const { vorlage } = daten.vorschlag;
    const funde = [];
    await s.goto(BASIS + '/ablage/start');
    await verwalten(s);
    await s.goto(BASIS + `/werkbank/ablaufvorlagen/${encodeURIComponent(vorlage.kennung)}`);
    const bearbeitung = s.getByRole('region', { name: 'Bearbeitung' });
    // Mappentypen wie ein Verweisfeld (#1175): der gewählte Typ darunter mit ✕ (#1288); seit #2310 am Wert im Satz.
    await bearbeitung.getByRole('button', { name: 'Werkzeug', exact: true }).click();
    await bearbeitung.getByRole('combobox', { name: 'Im Menü „Mappe“ bei' }).waitFor();
    await bearbeitung.getByRole('list', { name: 'Im Menü „Mappe“ bei' }).getByText('Werkzeug').waitFor();
    await s.keyboard.press('Escape');
    // Ausprobieren (#1176): Dialog wie an der Mappe, dann die Vorschau – angelegt wird nichts.
    const probe = await probeDialog(bearbeitung, vorlage.name);
    await probe.getByLabel('Text').fill('Akku laden');
    for (const schema of ['light', 'dark']) {
      await schemaWechseln(s, schema);
      for (const v of await axePruefen(s, WERKBANK_BEREICHE)) funde.push(`Probe-Dialog (${schema}): ${v}`);
    }
    await schemaWechseln(s, 'light');
    await probe.getByRole('button', { name: vorlage.name }).click();
    const [j, m, t] = inTagen(14).split('-');
    const vorschau = bearbeitung.locator('.probe-vorschau');
    await vorschau.getByText('Aufgabe für Lena').waitFor();
    await vorschau.getByText(`fällig am ${t}.${m}.${j}`).waitFor();
    await vorschau.getByText('Akku laden', { exact: true }).waitFor();
    await bearbeitung.getByRole('button', { name: 'Nochmal' }).waitFor();
    for (const schema of ['light', 'dark']) {
      await schemaWechseln(s, schema);
      for (const v of await axePruefen(s, WERKBANK_BEREICHE)) funde.push(`Vorschau (${schema}): ${v}`);
    }
    await schemaWechseln(s, 'light');
    // „In“ (#1175): Felder immer da; der Umschalter behält seine Breite; ein Klick in die Zahl wählt „In“.
    await bearbeitung.getByRole('button', { name: /^in 14 Tagen/ }).click();
    const wann = bearbeitung.getByRole('radiogroup', { name: 'Wann' });
    const breite = (await wann.boundingBox()).width;
    await wann.getByRole('radio', { name: 'Sofort' }).click();
    assert.equal((await wann.boundingBox()).width, breite, 'Umschalter ändert seine Breite nicht');
    const zahl = bearbeitung.getByRole('textbox', { name: 'Zeitraum für „In“' });
    assert.equal(await zahl.inputValue(), '14', 'Felder bleiben sichtbar');
    await zahl.click();
    assert.equal(
      await wann.getByRole('radio', { name: 'In', exact: true }).getAttribute('aria-checked'),
      'true',
      'Klick in die Zahl wählt „In“',
    );
    await s.keyboard.press('Escape');
    // Platzhalter (#1177): gruppiert, an der Schreibmarke.
    await bearbeitung.getByRole('group', { name: 'Dann', exact: true }).getByRole('button', { name: /^„/ }).click();
    const text = bearbeitung.getByRole('textbox', { name: 'Text', exact: true });
    await text.fill('X');
    await text.press('Home');
    await bearbeitung.getByRole('group', { name: 'Werkzeug' }).getByRole('button', { name: 'Name' }).click();
    assert.equal(await text.inputValue(), '{name}X');
    assert.deepEqual(funde, [], `axe meldet Verstöße:\n${funde.join('\n')}`);
  },
);

rauchtest(
  'Handy: Automatisierungen und Ausprobieren mit 44-px-Tippflächen (#1172, #1176, #1177)',
  { handy: true, als: LENA },
  async (s) => {
    const { vorlage } = daten.vorschlag;
    const funde = [];
    await s.goto(BASIS + '/ablage/start');
    await verwalten(s);
    await s.goto(BASIS + '/werkbank/automatisierungen');
    await s.getByRole('checkbox', { name: 'Rauchtest Auswahl A auswählen' }).check();
    await s.getByRole('region', { name: 'Auswahl' }).waitFor();
    await s.waitForLoadState('networkidle');
    for (const v of await tippflaechenPruefen(s, WERKBANK_BEREICHE)) funde.push(`Liste: ${v}`);
    await s.goto(BASIS + `/werkbank/ablaufvorlagen/${encodeURIComponent(vorlage.kennung)}`);
    const bearbeitung = s.getByRole('region', { name: 'Bearbeitung' });
    const probe = await probeDialog(bearbeitung, vorlage.name);
    await s.waitForLoadState('networkidle');
    for (const v of await tippflaechenPruefen(s, WERKBANK_BEREICHE)) funde.push(`Probe: ${v}`);
    await probe.getByLabel('Text').fill('Akku laden');
    await probe.getByRole('button', { name: vorlage.name }).click();
    await bearbeitung.getByRole('button', { name: 'Nochmal' }).waitFor();
    for (const v of await tippflaechenPruefen(s, WERKBANK_BEREICHE)) funde.push(`Vorschau: ${v}`);
    assert.deepEqual(funde, [], `Zu kleine Tippflächen am Handy:\n${funde.join('\n')}`);
  },
);

/* ---------- Feld in verknüpfter Mappe setzen (#1557) ---------- */

/** Ausgeschaltete Automatisierung „Position angelegt → Auftrag“ – ändert keine Daten anderer Tests. */
let verknuepft = null;
async function verknuepftAnlegen() {
  if (verknuepft) return verknuepft;
  const cookie = await sitzung(LENA);
  await api('POST', '/api/konto/verwaltung', { cookie, body: { passwort: LENA.passwort } });
  const { position } = daten.tabelle;
  verknuepft = (
    await api('POST', '/api/werkbank/automatisierungen', {
      cookie,
      body: {
        name: 'Rauchtest Verknüpft',
        aktiv: false,
        wenn: { art: 'mappe.angelegt', typ: position.id },
        dann: [{ id: 'v', art: 'feld_verknuepft', ueber: 'auftrag', werte: { nr: 'zuletzt {beschreibung}' }, nurWenn: 'leer' }],
      },
    })
  ).daten;
  return verknuepft;
}

for (const handy of [false, true])
  rauchtest(
    `Automatisierung: Feld in verknüpfter Mappe setzen im Editor${handy ? ' (Handy)' : ''} (#1557)`,
    { als: LENA, handy },
    async (s) => {
      const { id } = await verknuepftAnlegen();
      const funde = [];
      await s.goto(BASIS + '/ablage/start');
      await verwalten(s);
      await s.goto(BASIS + `/werkbank/automatisierungen/${id}`);
      const bearbeitung = s.getByRole('region', { name: 'Bearbeitung' });
      const satz = bearbeitung.getByRole('group', { name: 'Dann', exact: true });
      await satz.getByText('Setze in der Mappe aus').waitFor();
      // Jeder Wert öffnet seine Auswahl; Escape schließt sie und gibt den Fokus zurück.
      const ueber = satz.getByRole('button', { name: 'Auftrag', exact: true });
      await ueber.click();
      await bearbeitung.getByRole('button', { name: /^Auftrag/, pressed: true }).waitFor();
      await s.keyboard.press('Escape');
      await satz.getByRole('button', { name: 'Auftragsnummer', exact: true }).waitFor();
      await satz.getByRole('button', { name: /zuletzt/ }).click();
      await bearbeitung.getByRole('textbox', { name: 'Auftragsnummer' }).waitFor();
      if (handy) {
        await s.keyboard.press('Escape');
        await s.waitForLoadState('networkidle');
        for (const v of await tippflaechenPruefen(s, WERKBANK_BEREICHE)) funde.push(`Handy: ${v}`);
      } else
        for (const schema of ['light', 'dark']) {
          await schemaWechseln(s, schema);
          for (const v of await axePruefen(s, WERKBANK_BEREICHE)) funde.push(`Karte (${schema}): ${v}`);
        }
      assert.deepEqual(funde, [], `Funde:\n${funde.join('\n')}`);
    },
  );
