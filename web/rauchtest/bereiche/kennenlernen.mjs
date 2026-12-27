// Reihenfolge im Gesamtlauf (#1775): 249
/**
 * Rauchtests: Kennenlernen beim ersten Besuch der Ablage (#2520) – Begrüßung, kurze Fragen, Pause, Weitermachen,
 * Themen zum Vertiefen (#2522) und die Frage nach dem Rundgang. Die Fragen kommen aus einer Attrappe (kennenlernenattrappe.mjs).
 * Allein starten (frisch gestartetes Ablago, siehe rauchtest.mjs): node web/rauchtest/bereiche/kennenlernen.mjs [fehlerordner] [musterordner]
 */
import assert from 'node:assert/strict';
import '../einrichtung.mjs';
import { BASIS, keineWaagerechteRolle, LENA, rauchtest, rundgaengeGesehen, schemaWechseln, sitzung } from '../hilfen.mjs';
import { FRAGEN_BERUFLICH, FRAGEN_PRIVAT, FRAGEN_THEMEN, kennenlernenAttrappe } from '../kennenlernenattrappe.mjs';
import { axePruefen, tippflaechenPruefen } from '../muster.mjs';

const fenster = (s) => s.getByRole('dialog', { name: 'Kennenlernen' });
const knopf = (s, name) => fenster(s).getByRole('button', { name, exact: true });
const frage = (s, name) => fenster(s).getByRole('heading', { level: 2, name }).waitFor();
const gesehen = async () => rundgaengeGesehen(await sitzung(LENA));

rauchtest('Kennenlernen: Begrüßung, Fragen für alle und für jemand anderen, Dank (#2520)', { als: LENA }, async (s) => {
  await gesehen();
  const x = await kennenlernenAttrappe(s, FRAGEN_PRIVAT);
  await s.goto(BASIS + '/ablage/start');
  await frage(s, 'Hallo, ich bin Ablago!');
  const groesse = await fenster(s).boundingBox();
  await knopf(s, 'Ja, gern').click();

  await frage(s, 'Wer gehört zu deinem Haushalt?');
  await fenster(s).getByText('Frage 1 von 6', { exact: true }).waitFor();
  const name = fenster(s).getByRole('textbox', { name: 'Wer noch?' });
  await name.fill('Tom');
  // Ein angefangener Name geht nicht verloren: Ablago fragt nach.
  await knopf(s, 'Weiter').click();
  await fenster(s).getByRole('alert').getByText('Ist Tom erwachsen oder ein Kind?').waitFor();
  await knopf(s, 'Erwachsen').click();
  await name.fill('Mia');
  await knopf(s, 'Kind').click();
  await fenster(s).getByText('Mia ist dabei.').waitFor();
  await knopf(s, 'Weiter').click();

  await frage(s, 'Wie wohnt ihr?');
  await knopf(s, 'Zur Miete').click();
  await fenster(s).getByText('Zur Miete, gemerkt.').waitFor();
  const zettel = fenster(s).getByRole('region', { name: 'Mein Spickzettel' });
  await zettel.getByText('Mietvertrag').waitFor();
  assert.deepEqual(await fenster(s).boundingBox(), groesse, 'Das Fenster behält seine Größe');
  await knopf(s, 'Weiter').click();
  await frage(s, 'Womit seid ihr unterwegs?');
  await knopf(s, 'Auto').click();
  await knopf(s, 'Nichts davon').click();
  assert.equal(await knopf(s, 'Auto').getAttribute('aria-pressed'), 'false', '„Nichts davon“ schließt den Rest aus');
  await knopf(s, 'Weiter').click();
  await knopf(s, 'Überspringen').click();

  await frage(s, 'Was machst du selbst beruflich, Lena?');
  await fenster(s).getByText('Jetzt geht es nur um dich, Lena.').waitFor();
  await knopf(s, 'Angestellt').click();
  assert.equal(await fenster(s).getByRole('checkbox', { name: 'Mia' }).count(), 0, 'Kinder werden nicht gefragt');
  await fenster(s).getByRole('checkbox', { name: 'Tom' }).check();
  await knopf(s, 'Weiter').click();
  await frage(s, 'Was macht Tom beruflich?');
  await fenster(s).getByText('Frage 5 von 6, für Tom').waitFor();
  await knopf(s, 'In Rente').click();
  await knopf(s, 'Weiter').click();
  await frage(s, 'Was nervt dich am Papierkram am meisten?');
  await knopf(s, 'Weiter').click();
  await frage(s, 'Danke, Lena! Jetzt habe ich einen ersten Eindruck.');
  await fenster(s).getByRole('listitem').filter({ hasText: 'Tom: In Rente' }).last().waitFor();
  // Der Vorschlag (#2521): alles abwählbar, „Später“ merkt ihn, erst „So einrichten“ legt an.
  await fenster(s).getByRole('group', { name: 'Fehlt noch' }).getByRole('checkbox', { name: 'Mietvertrag' }).uncheck();
  await knopf(s, 'Später weiter').click();
  await s.reload();
  await s.getByRole('button', { name: 'Weitermachen' }).click();
  await frage(s, 'Danke, Lena! Jetzt habe ich einen ersten Eindruck.');
  assert.equal(await fenster(s).getByRole('checkbox', { name: 'Mietvertrag' }).isChecked(), false);
  assert.deepEqual(x.stand.ohne, ['fehlt:Mietvertrag']);
  x.eingerichtet = [{ id: 'm1', text: 'Rotes Auto' }];
  x.offen = [{ text: 'Rad', grund: 'Rahmennummer fehlt.' }];
  x.merkliste = [
    { schluessel: 'fehlt:Arbeitsvertrag', art: 'fehlt', text: 'Arbeitsvertrag' },
    { schluessel: 'naechstes:Postfach verbinden', art: 'naechstes', text: 'Postfach verbinden' },
  ];
  await knopf(s, 'So einrichten').click();
  await frage(s, 'Fast fertig. Etwas ging noch nicht.');
  await fenster(s).getByText('Rotes Auto', { exact: true }).waitFor();
  await fenster(s).getByRole('alert').getByText('Rahmennummer fehlt.').waitFor();
  x.offen = [];
  await knopf(s, 'Noch einmal versuchen').click();
  await frage(s, 'Fertig, alles steht bereit.');
  await knopf(s, 'Zu meiner Ablage').click();
  await fenster(s).waitFor({ state: 'detached' });
  const liste = s.getByRole('region', { name: 'Aus unserem Gespräch' });
  await liste.getByRole('button', { name: 'Arbeitsvertrag: Habe ich nicht' }).click();
  await liste.getByText('Arbeitsvertrag', { exact: true }).waitFor({ state: 'detached' });
  await liste.getByRole('button', { name: 'Postfach verbinden: Erledigt' }).click();
  await liste.waitFor({ state: 'detached' });
  await s.waitForTimeout(300);
  assert.equal(x.stand.zustand, 'fertig');
  assert.deepEqual(x.stand.antworten['beruf@Tom'], ['in_rente']);
  // Fertig heißt fertig: nichts öffnet sich von selbst, kein Angebot.
  await s.reload();
  await s.getByRole('main').first().waitFor();
  await s.waitForLoadState('networkidle');
  assert.equal(await fenster(s).count(), 0);
  assert.equal(await s.getByRole('button', { name: 'Weitermachen' }).count(), 0);
});

rauchtest('Kennenlernen: Esc macht Pause, auf der Startseite geht es weiter (#2520)', { als: LENA }, async (s) => {
  await gesehen();
  await kennenlernenAttrappe(s, FRAGEN_PRIVAT);
  // Nur in der Ablage, nicht mitten in den Einstellungen.
  await s.goto(BASIS + '/profil/darstellung/schrift');
  await s.getByRole('radiogroup', { name: 'Schriftgröße' }).waitFor();
  assert.equal(await fenster(s).count(), 0);
  await s.goto(BASIS + '/ablage/start');
  await knopf(s, 'Ja, gern').click();
  await knopf(s, 'Weiter').click();
  await frage(s, 'Wie wohnst du?');
  await knopf(s, 'Im eigenen Haus').click();
  await s.keyboard.press('Escape');
  await fenster(s).waitFor({ state: 'detached' });
  await s.reload();
  await s.getByRole('button', { name: 'Weitermachen' }).click();
  await frage(s, 'Wie wohnst du?');
  assert.equal(await knopf(s, 'Im eigenen Haus').getAttribute('aria-pressed'), 'true');
  // Auch der Knopf macht Pause; „Lieber allein umsehen“ lässt danach auch das Angebot weg.
  await knopf(s, 'Zurück').click();
  await knopf(s, 'Zurück').click();
  await knopf(s, 'Lieber allein umsehen').click();
  await fenster(s).waitFor({ state: 'detached' });
  assert.equal(await s.getByRole('button', { name: 'Weitermachen' }).count(), 0);
});

/** Mit einer Mitbewohnerin mehr und beiden kurzen Fragen beantwortet, bis zum Dank. */
const bisZumDank = async (s) => {
  await s.goto(BASIS + '/ablage/start');
  await knopf(s, 'Ja, gern').click();
  await fenster(s).getByRole('textbox', { name: 'Wer noch?' }).fill('Tom');
  await knopf(s, 'Erwachsen').click();
  await knopf(s, 'Weiter').click();
  await knopf(s, 'Zur Miete').click();
  await knopf(s, 'Weiter').click();
  await frage(s, 'Danke, Lena! Jetzt habe ich einen ersten Eindruck.');
};
const thema = (s, name) => fenster(s).getByRole('listitem').filter({ hasText: name }).getByRole('button');

rauchtest('Kennenlernen: Themen vertiefen, eins genügt, später mehr (#2522)', { als: LENA }, async (s) => {
  await gesehen();
  const x = await kennenlernenAttrappe(s, FRAGEN_THEMEN);
  await bisZumDank(s);
  await knopf(s, 'Ja, gern').click();
  await frage(s, 'Schön! Worüber möchtest du reden?');

  // Ein Auto: Die Mappe füllt sich mit, ein zweites kommt mit dem Haken dazu.
  await thema(s, 'Autos und Räder').click();
  await frage(s, 'Euer Auto');
  const mappe = fenster(s).getByRole('region', { name: 'Diese Mappe entsteht' });
  await mappe.getByText('HU: noch offen').waitFor();
  await fenster(s).getByRole('textbox', { name: 'Wie heißt es bei euch?' }).fill('Roter Kombi');
  await mappe.getByText('Roter Kombi', { exact: true }).waitFor();
  await mappe.getByText('Reicht zum Anlegen').waitFor();
  await knopf(s, 'Uns beiden').click();
  await fenster(s).getByRole('checkbox', { name: 'Es gibt noch ein weiteres Auto' }).check();
  await knopf(s, 'Weiter').click();
  await frage(s, 'Euer 2. Auto');
  await fenster(s).getByRole('textbox', { name: 'Wie heißt es bei euch?' }).fill('Bus');
  await knopf(s, 'Weiter').click();
  await frage(s, 'Schön! Worüber möchtest du reden?');
  await fenster(s).getByRole('listitem').filter({ hasText: 'Autos und Räder' }).getByText('Bus', { exact: true }).waitFor();
  assert.deepEqual(x.stand.antworten.auto_wer, ['Lena', 'Tom']);

  // Verträge: Nur bei den eigenen fragt Ablago nach Anbieter und Nummer.
  await thema(s, 'Verträge').click();
  await knopf(s, 'Strom').click();
  await fenster(s).getByRole('textbox', { name: 'Noch andere?, Zeile 1' }).fill('Zeitung');
  await s.keyboard.press('Enter');
  await fenster(s).getByRole('textbox', { name: 'Noch andere?, Zeile 2' }).waitFor();
  await knopf(s, 'Weiter').click();
  await frage(s, 'Wer kümmert sich darum?');
  const zeile = (name) => fenster(s).getByRole('group', { name, exact: true });
  await zeile('Zeitung').getByRole('button', { name: 'Tom' }).click();
  assert.equal(await zeile('Zeitung').getByRole('textbox').count(), 0);
  await zeile('Strom').getByRole('button', { name: 'Ich', exact: true }).click();
  await zeile('Strom').getByRole('textbox', { name: 'Anbieter' }).fill('Stadtwerke Ahornfeld');
  await knopf(s, 'Weiter').click();

  // Vertrauliches steht nicht im Klartext in der Übersicht.
  await thema(s, 'Gesundheit').click();
  await fenster(s).getByRole('textbox', { name: 'Praxen, Zeile 1' }).fill('Praxis Birkenweg');
  await knopf(s, 'Weiter').click();
  await fenster(s).getByText('Gemerkt, vertraulich').waitFor();
  assert.equal(await fenster(s).getByText('Praxis Birkenweg').count(), 0);
  await knopf(s, 'Fertig für heute').click();
  await fenster(s).getByRole('checkbox', { name: 'Roter Kombi' }).waitFor();
  assert.deepEqual(x.stand.themen, ['t_autos', 't_vertraege', 't_gesundheit']);
});

rauchtest('Kennenlernen: nach dem Einrichten geht es mit den Themen weiter (#2522)', { als: LENA }, async (s) => {
  await gesehen();
  const x = await kennenlernenAttrappe(s, FRAGEN_THEMEN, { zustand: 'fertig', themen: ['t_autos'] });
  await s.goto(BASIS + '/ablage/start');
  await s.getByText('Noch offen: Verträge und Gesundheit.').waitFor();
  await s.getByRole('button', { name: 'Mehr erzählen' }).click();
  await frage(s, 'Schön! Worüber möchtest du reden?');
  await knopf(s, 'Später weiter').click();
  await fenster(s).waitFor({ state: 'detached' });
  assert.equal(x.stand.zustand, 'fertig');
  // Ausgeblendet bleibt es im Fenster „Ablago entdecken“ erreichbar.
  await s.getByRole('button', { name: 'Ausblenden' }).click();
  await s.getByText('Noch offen: Verträge und Gesundheit.').waitFor({ state: 'detached' });
  await s.goto(BASIS + '/entdecken');
  await s.getByRole('button', { name: 'Mehr erzählen' }).click();
  await frage(s, 'Schön! Worüber möchtest du reden?');
  assert.equal(x.stand.still, true);
});

rauchtest('Kennenlernen: hält den Rundgang an und fragt danach (#2520)', { als: LENA }, async (s) => {
  await gesehen();
  let starten = 'ablago';
  await s.route('**/api/entdecken', async (r) => {
    const a = await r.fetch();
    await r.fulfill({ response: a, json: { ...(await a.json()), starten } });
  });
  await s.route('**/api/entdecken/rundgaenge/ablago', (r) => {
    starten = null;
    return r.fulfill({ json: null });
  });
  await kennenlernenAttrappe(s, FRAGEN_BERUFLICH);
  await s.goto(BASIS + '/ablage/start');
  await frage(s, 'Guten Tag, ich bin Ablago.');
  await knopf(s, 'Später').click();
  const assistent = s.getByRole('region', { name: 'Assistent', exact: true });
  await assistent.getByText('Soll ich euch kurz zeigen, wo alles ist?').waitFor();
  assert.equal(await s.getByRole('dialog').count(), 0, 'Der Rundgang wartet auf die Antwort');
  await assistent.getByRole('button', { name: 'Ja, zeig mal' }).click();
  await s.getByRole('dialog').getByRole('button', { name: 'Weiter' }).waitFor();
});

rauchtest(
  'Kennenlernen: Merken scheitert, die nächste Antwort nimmt alles mit (#2520)',
  { als: LENA, erwartet: [{ status: 500, pfad: /kennenlernen/ }] },
  async (s) => {
    await gesehen();
    const x = await kennenlernenAttrappe(s, FRAGEN_PRIVAT);
    await s.goto(BASIS + '/ablage/start');
    await knopf(s, 'Ja, gern').click();
    await knopf(s, 'Weiter').click();
    x.scheitert = true;
    await knopf(s, 'Zur Miete').click();
    await fenster(s).getByRole('alert').waitFor();
    x.scheitert = false;
    await knopf(s, 'Weiter').click();
    await fenster(s).getByRole('alert').waitFor({ state: 'detached' });
    assert.deepEqual(x.stand.antworten.wohnen, ['zur_miete']);
  },
);

/** Prüft das Fenster hell und dunkel: Kontraste, Namen, Größe der Tippflächen am Handy, keine Rolle zur Seite. */
const pruefer = (s, handy, funde) => async (wo) => {
  for (const schema of ['light', 'dark']) {
    await schemaWechseln(s, schema);
    await keineWaagerechteRolle(s);
    for (const v of await axePruefen(s, ['dialog[open]'])) funde.push(`${wo} (${schema}): ${v}`);
  }
  if (handy) for (const v of await tippflaechenPruefen(s, ['dialog[open]'])) funde.push(`${wo}: ${v}`);
};

for (const [welche, fragen, los] of [
  ['privat', FRAGEN_PRIVAT, 'Ja, gern'],
  ['beruflich', FRAGEN_BERUFLICH, 'Ja, bitte'],
])
  for (const handy of [false, true])
    rauchtest(
      `${handy ? 'Handy' : 'Rechner'}: Kennenlernen ${welche} – axe hell und dunkel, nichts läuft hinaus (#2520)`,
      { als: LENA, handy },
      async (s) => {
        await gesehen();
        await s.emulateMedia({ reducedMotion: 'reduce' });
        await kennenlernenAttrappe(s, fragen);
        await s.goto(BASIS + '/ablage/start');
        await knopf(s, los).waitFor();
        const funde = [];
        const pruefe = pruefer(s, handy, funde);
        await pruefe('Begrüßung');
        await knopf(s, los).click();
        if (welche === 'beruflich') {
          await knopf(s, 'Handwerk').click();
          await knopf(s, 'Weiter').click();
          await fenster(s).getByRole('textbox', { name: 'Wie viele seid ihr?' }).fill('12');
          await knopf(s, 'Werkstatt').click();
        } else {
          await fenster(s).getByRole('textbox', { name: 'Wer noch?' }).fill('Tom');
          await knopf(s, 'Erwachsen').click();
        }
        await pruefe('Frage');
        for (let i = 0; i < 9 && !(await fenster(s).getByText('Geschafft').isVisible()); i++) await knopf(s, 'Weiter').click();
        await pruefe('Dank');
        assert.deepEqual(funde, [], funde.join('\n'));
      },
    );

for (const handy of [false, true])
  rauchtest(
    `${handy ? 'Handy' : 'Rechner'}: Themen zum Vertiefen – axe hell und dunkel, nichts läuft hinaus (#2522)`,
    { als: LENA, handy },
    async (s) => {
      await gesehen();
      await s.emulateMedia({ reducedMotion: 'reduce' });
      await kennenlernenAttrappe(s, FRAGEN_THEMEN);
      const funde = [];
      const pruefe = pruefer(s, handy, funde);
      await bisZumDank(s);
      await knopf(s, 'Ja, gern').click();
      await pruefe('Themen');
      await thema(s, 'Autos und Räder').click();
      await fenster(s).getByRole('textbox', { name: 'Wie heißt es bei euch?' }).fill('Roter Kombi');
      await pruefe('Seite mit Mappe');
      await knopf(s, 'Weiter').click();
      await thema(s, 'Verträge').click();
      await knopf(s, 'Strom').click();
      await pruefe('Liste');
      await knopf(s, 'Weiter').click();
      await knopf(s, 'Ich').click();
      await pruefe('Zeilen');
      assert.deepEqual(funde, [], funde.join('\n'));
    },
  );

const ATTRAPPE_SCHEITERT = [{ status: 500, pfad: /^\/api\/werkbank\/pakete$/ }];
rauchtest(
  'Kennenlernen: Eine Fehlermeldung kommt ins Bild (#2584)',
  { als: LENA, handy: true, erwartet: ATTRAPPE_SCHEITERT },
  async (s) => {
    await gesehen();
    const praxen = Array.from({ length: 25 }, (_, i) => `Praxis ${i + 1}`);
    await kennenlernenAttrappe(s, FRAGEN_THEMEN, {
      zustand: 'pause',
      seite: 'vorschlag',
      themen: ['t_gesundheit'],
      antworten: { praxen },
    });
    await s.goto(BASIS + '/ablage/start');
    await s.getByRole('button', { name: 'Weitermachen' }).click();
    await keineWaagerechteRolle(s);
    assert.deepEqual(await axePruefen(s, ['dialog[open]']), []);
    await fenster(s)
      .getByRole('group', { name: 'Mappen' })
      .getByRole('checkbox', { name: 'Praxis 1', exact: true })
      .scrollIntoViewIfNeeded();
    await s.route('**/api/werkbank/pakete', (r) => r.fulfill({ status: 500, json: { fehler: 'Attrappe' } }));
    await knopf(s, 'So einrichten').click();
    const meldung = fenster(s).getByRole('alert');
    await meldung.waitFor();
    const { y, height } = await meldung.boundingBox();
    assert.ok(y >= 0 && y + height <= s.viewportSize().height, 'Die Meldung ist zu sehen, ohne zu rollen');
  },
);
