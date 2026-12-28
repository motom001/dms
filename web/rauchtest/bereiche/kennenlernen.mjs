// Reihenfolge im Gesamtlauf (#1775): 249
/**
 * Rauchtests: Kennenlernen beim ersten Besuch der Ablage (#2520) – Begrüßung, kurze Fragen, Pause, Weitermachen,
 * Themen zum Vertiefen (#2522) und die Frage nach dem Rundgang. Die Fragen kommen aus einer Attrappe (kennenlernenattrappe.mjs).
 * Allein starten (frisch gestartetes Ablago, siehe rauchtest.mjs): node web/rauchtest/bereiche/kennenlernen.mjs [fehlerordner] [musterordner]
 */
import assert from 'node:assert/strict';
import '../einrichtung.mjs';
import { BASIS, JONAS, keineWaagerechteRolle, LENA, rauchtest, rundgaengeGesehen, schemaWechseln, sitzung } from '../hilfen.mjs';
import { FRAGEN_BERUFLICH, FRAGEN_NAME, FRAGEN_PRIVAT, FRAGEN_THEMEN, GEFRAGT, kennenlernenAttrappe } from '../kennenlernenattrappe.mjs';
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
  // Ein Doppelklick überspringt keine Frage (#2589).
  await knopf(s, 'Weiter').dblclick();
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
    { schluessel: 'naechstes:Postfach verbinden', art: 'naechstes', text: 'Postfach verbinden', wohin: 'postfaecher' },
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
  // Jeder Punkt führt dorthin, wo er sich erledigen lässt (#2589).
  const [auswahl] = await Promise.all([
    s.waitForEvent('filechooser'),
    liste.getByRole('button', { name: 'Arbeitsvertrag: Ablegen' }).click(),
  ]);
  assert.ok(auswahl.isMultiple());
  assert.equal(await liste.getByRole('link', { name: 'Postfach verbinden: Öffnen' }).getAttribute('href'), '/werkbank/postfaecher');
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
  // Unlesbares sagt Ablago am Feld, nicht beim Tippen; „05/99“ und „Mai 2099“ versteht es (#2620).
  const hu = fenster(s).getByRole('textbox', { name: 'Nächste HU' });
  const unlesbar = fenster(s).getByText('Das konnte ich nicht so richtig lesen.');
  await hu.fill('gdfgdfgdf');
  assert.equal(await unlesbar.count(), 0, 'Beim Tippen meldet Ablago noch nichts');
  await hu.blur();
  await unlesbar.waitFor();
  await mappe.getByText('HU: noch offen').waitFor();
  assert.deepEqual(await axePruefen(s, ['dialog']), []);
  await hu.fill('05/19');
  await hu.blur();
  await fenster(s).getByText('05/2019 ist schon vorbei. Stimmt das so?').waitFor();
  await hu.fill('Mai 2050');
  await hu.blur();
  await mappe.getByText('HU: 05/2050').waitFor();
  assert.equal(await hu.inputValue(), '05/2050', 'Beim Verlassen steht die einheitliche Schreibweise da');
  // Der Schrägstrich kommt beim Tippen von selbst; Löschen geht wie gewohnt.
  await hu.fill('');
  await hu.pressSequentially('06');
  assert.equal(await hu.inputValue(), '06/');
  await hu.press('Backspace');
  await hu.press('Backspace');
  await hu.pressSequentially('72051');
  assert.equal(await hu.inputValue(), '07/2051');
  assert.equal(await unlesbar.count(), 0);
  await knopf(s, 'Uns beiden').click();
  await fenster(s).getByRole('checkbox', { name: 'Es gibt noch ein weiteres Auto' }).check();
  await knopf(s, 'Weiter').click();
  await frage(s, 'Euer 2. Auto');
  await fenster(s).getByRole('textbox', { name: 'Wie heißt es bei euch?' }).fill('Bus');
  // „Weiß ich gerade nicht“ (#2620): ein Tipp genügt.
  await knopf(s, 'Weiß ich gerade nicht').click();
  await fenster(s).getByText('Steht unter „Fehlt noch“.', { exact: true }).waitFor();
  assert.equal(await knopf(s, 'Weiß ich gerade nicht').getAttribute('aria-pressed'), 'true');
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
  await zeile('Strom').getByRole('textbox', { name: 'Zählernummer' }).waitFor();
  await zeile('Strom').getByRole('button', { name: 'Strom: Weiteren Zähler hinzufügen' }).click();
  await zeile('Strom (2)').getByRole('button', { name: 'Strom (2): Entfernen' }).click();
  await knopf(s, 'Weiter').click();

  // Vertrauliches steht nicht im Klartext in der Übersicht.
  await thema(s, 'Gesundheit').click();
  // Wo der Grund vom Sehen spricht, führt ein Verweis zur Hilfe „Wer darf was sehen?“ (#2592).
  const hilfe = await fenster(s).getByRole('link', { name: 'So legst du es fest' }).getAttribute('href');
  assert.match(hilfe, /fuenf-schritte\/#wer-darf-was$/);
  await fenster(s).getByRole('textbox', { name: 'Praxen, Zeile 1' }).fill('Praxis Birkenweg');
  await knopf(s, 'Weiter').click();
  await fenster(s).getByText('Gemerkt, vertraulich').waitFor();
  assert.equal(await fenster(s).getByText('Praxis Birkenweg').count(), 0);
  await knopf(s, 'Fertig für heute').click();
  await fenster(s).getByRole('checkbox', { name: 'Roter Kombi' }).waitFor();
  // Was offen blieb, steht unter „Fehlt noch“ (#2620).
  const fehlt = fenster(s).getByRole('group', { name: 'Fehlt noch' });
  await fehlt.getByRole('checkbox', { name: 'Strom: Zählernummer' }).waitFor();
  await fehlt.getByRole('checkbox', { name: 'Bus: Nächste HU' }).waitFor();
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

rauchtest('Kennenlernen: eine Frage weitergeben und zurücknehmen (#2523)', { als: LENA }, async (s) => {
  await gesehen();
  const nutzer = [
    { id: 'u-eva', name: 'Eva Becker' },
    { id: 'u-tom', name: 'Tom Becker' },
  ];
  // Ohne Mappe auf der Seite: Sonst holte „So einrichten“ zuerst ihr Paket dazu.
  const [autos, ...andere] = FRAGEN_THEMEN.themen;
  const themen = [{ ...autos, seiten: autos.seiten.map(({ mappe: _mappe, ...seite }) => seite) }, ...andere];
  const x = await kennenlernenAttrappe(s, { ...FRAGEN_THEMEN, themen }, {}, { mehr: { nutzer } });
  await bisZumDank(s);
  await knopf(s, 'Ja, gern').click();
  await thema(s, 'Autos und Räder').click();
  const mehrWeiss = fenster(s).getByRole('group', { name: 'Mehr weiß …' });
  await mehrWeiss.getByRole('button', { name: 'Tom' }).click();
  await fenster(s).getByText('Das frage ich Tom.').waitFor();
  assert.equal(await fenster(s).getByRole('textbox').count(), 0, 'Die Fragen beantwortet jetzt Tom');
  // Der passende Zugang steht vorn, bestätigt wird er trotzdem.
  const zugang = fenster(s).getByRole('group', { name: 'Welcher Zugang gehört Tom?' });
  assert.equal(await zugang.getByRole('button').first().textContent(), 'Tom Becker');
  await zugang.getByRole('button', { name: 'Tom Becker' }).click();
  await zugang.waitFor({ state: 'detached' });
  const zettel = fenster(s).getByRole('region', { name: 'Mein Spickzettel' });
  await zettel.getByText('Auto: frage ich Tom').waitFor();
  await knopf(s, 'Doch selbst beantworten').click();
  await zettel.getByText('Auto: frage ich Tom').waitFor({ state: 'detached' });
  await mehrWeiss.getByRole('button', { name: 'Tom' }).click();
  await knopf(s, 'Weiter').click();
  await knopf(s, 'Fertig für heute').click();
  await fenster(s).getByRole('group', { name: 'Das frage ich andere' }).getByText('Tom: Auto').waitFor();
  assert.deepEqual([x.stand.weiter, x.stand.konten], [{ auto: 'Tom' }, { Tom: 'u-tom' }]);
  const angabe = FRAGEN_THEMEN.themen[0].seiten[0].weiter;
  x.mehr.weiter = [
    { paket: 'probe-fragen', ort: 'auto', angabe, name: 'Tom', zustand: 'offen', mappen: [] },
    { paket: 'probe-fragen', ort: 'auto#2', angabe, name: 'Ida', zustand: 'zugang', mappen: [] },
    { paket: 'probe-fragen', ort: 'auto#3', angabe, name: 'Eva', zustand: 'erzaehlt', mappen: [{ id: 'm1', text: 'Bus' }] },
  ];
  x.mehr.vorschlaege = [
    { paket: 'probe-fragen', wer: nutzer[0], angaben: [angabe], liste: [{ schluessel: 'mappe:x', art: 'mappe', text: 'Lieferwagen' }] },
  ];
  await knopf(s, 'So einrichten').click();
  await fenster(s).getByText('Noch ohne Zugang: Ida').waitFor();
  await knopf(s, 'Zu meiner Ablage').click();
  const liste = s.getByRole('region', { name: 'Das frage ich andere' });
  await liste.getByText('Auto: Tom, noch offen.').waitFor();
  await liste.getByText('Auto: hat Eva erzählt.').waitFor();
  assert.match(await liste.getByRole('link', { name: 'Bus' }).getAttribute('href'), /mappe\/m1$/);
  await liste.getByRole('group', { name: 'Welcher Zugang gehört Ida?' }).waitFor();
  // Den Vorschlag einer anderen Person bestätigt Lena, abgewählt wird wie im Gespräch.
  x.dann = (pfad) => {
    if (pfad.endsWith('uebernehmen')) x.mehr.vorschlaege = [];
    if (pfad === 'zuruecknehmen') x.mehr.weiter = x.mehr.weiter.slice(1);
  };
  await liste.getByRole('checkbox', { name: 'Lieferwagen' }).uncheck();
  await liste.getByRole('button', { name: 'So anlegen' }).click();
  await liste.getByRole('checkbox').waitFor({ state: 'detached' });
  await liste.getByRole('listitem').filter({ hasText: 'noch offen' }).getByRole('button', { name: 'Zurücknehmen' }).click();
  await liste.getByText('Auto: Tom, noch offen.').waitFor({ state: 'detached' });
  assert.deepEqual(x.aufrufe, [
    ['weiter/u-eva/uebernehmen', { ohne: ['mappe:x'] }],
    ['zuruecknehmen', { ort: 'auto' }],
  ]);
});

rauchtest('Kennenlernen: im Betrieb Benutzer oder ein freier Name (#2523)', { als: LENA }, async (s) => {
  await gesehen();
  const seiten = [{ ...FRAGEN_BERUFLICH.seiten[2], weiter: { kurz: 'Lieferant', ueber: 'eure Lieferanten' } }];
  const x = await kennenlernenAttrappe(s, { ...FRAGEN_BERUFLICH, seiten }, {}, { mehr: { nutzer: [{ id: 'u-ali', name: 'Ali Demir' }] } });
  await s.goto(BASIS + '/ablage/start');
  await knopf(s, 'Ja, bitte').click();
  await knopf(s, 'Ali Demir').click();
  await fenster(s).getByText('Das frage ich Ali Demir.').waitFor();
  assert.deepEqual(x.stand.konten, { 'Ali Demir': 'u-ali' });
  await knopf(s, 'Doch selbst beantworten').click();
  await fenster(s).getByRole('textbox', { name: 'Jemand anders' }).fill('Frau Ott');
  await knopf(s, 'Übernehmen').click();
  await fenster(s).getByText('Das frage ich Frau Ott.').waitFor();
  assert.deepEqual(x.stand.weiter, { einkauf: 'Frau Ott' });
});

rauchtest('Kennenlernen: gefragt werden – Hinweis, Antworten, Ablehnen (#2523)', { als: JONAS }, async (s) => {
  await rundgaengeGesehen(await sitzung(JONAS));
  const x = await kennenlernenAttrappe(s, null, {}, { mehr: { gefragt: GEFRAGT } });
  await s.goto(BASIS + '/ablage/start');
  const hinweis = s.getByRole('region', { name: 'Frage an dich' });
  await hinweis.getByText('Hallo Jonas, Lena meint, du weißt das besser: Erzählst du mir etwas über euer Auto?').waitFor();
  await hinweis.getByText('Mappen daraus können auch Lena und Tom sehen.').waitFor();
  assert.equal(await fenster(s).count(), 0, 'Von selbst öffnet sich nichts');
  await hinweis.getByRole('button', { name: 'Klar' }).click();
  await frage(s, 'Euer Auto');
  assert.equal(await knopf(s, 'Zurück').count(), 0, 'Davor gibt es nichts');
  assert.equal(await fenster(s).getByText('Nur du, Jonas').count(), 0, 'Die zwei Teile gibt es nur im eigenen Gespräch');
  assert.equal(await fenster(s).getByRole('group', { name: 'Mehr weiß …' }).count(), 0);
  await fenster(s).getByRole('textbox', { name: 'Wie heißt es bei euch?' }).fill('Roter Kombi');
  await knopf(s, 'Weiter').click();
  await frage(s, 'Danke, Jonas!');
  await fenster(s).getByRole('checkbox', { name: 'Roter Kombi' }).waitFor();
  x.offen = [{ text: 'Roter Kombi', grund: 'Das Paket dafür ist noch nicht installiert.', paket: 'haushalt' }];
  await knopf(s, 'So einrichten').click();
  await frage(s, 'Fast fertig. Etwas ging noch nicht.');
  await fenster(s).getByText('Deine Antworten bleiben gemerkt.').waitFor();
  await fenster(s)
    .getByRole('button', { name: /bitten/ })
    .waitFor();
  await knopf(s, 'Zu meiner Ablage').click();
  assert.deepEqual(x.aufrufe.at(-1), ['gefragt/lena/einrichten', { abgeben: false }]);
  assert.equal(x.aufrufe.at(-2)[1].antworten.auto_name, 'Roter Kombi');

  // Ohne Recht zum Anlegen, und im Betrieb immer: Die Antwort geht als Vorschlag zurück.
  x.offen = [];
  x.mehr.gefragt = { ...GEFRAGT, selbst: false, stand: { ...GEFRAGT.stand, zustand: 'pause', antworten: { auto_name: 'Bus' } } };
  await s.reload();
  await hinweis.getByText('Deine Antwort geht als Vorschlag an Lena.').waitFor();
  await hinweis.getByRole('button', { name: 'Weitermachen' }).click();
  await knopf(s, 'Weiter').click();
  await knopf(s, 'An Lena geben').click();
  await frage(s, 'Danke! Lena sieht jetzt deinen Vorschlag.');
  assert.deepEqual(x.aufrufe.at(-1), ['gefragt/lena/einrichten', { abgeben: true }]);
  await knopf(s, 'Zu meiner Ablage').click();
  x.dann = () => (x.mehr.gefragt = null);
  await hinweis.getByRole('button', { name: 'Möchte ich nicht' }).click();
  await hinweis.waitFor({ state: 'detached' });
  assert.equal(x.aufrufe.at(-1)[0], 'gefragt/lena/ablehnen');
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
      await fenster(s).getByRole('group', { name: 'Mehr weiß …' }).getByRole('button', { name: 'Tom' }).click();
      await pruefe('Weitergegeben');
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

for (const handy of [false, true])
  rauchtest(
    `${handy ? 'Handy' : 'Rechner'}: gefragt werden – axe hell und dunkel, nichts läuft hinaus (#2523)`,
    { als: JONAS, handy },
    async (s) => {
      await rundgaengeGesehen(await sitzung(JONAS));
      await s.emulateMedia({ reducedMotion: 'reduce' });
      const angabe = GEFRAGT.fragen.seiten[0].weiter;
      const weiter = ['offen', 'zugang', 'vorschlag'].map((zustand, i) => ({
        paket: 'p',
        ort: `a${i}`,
        angabe,
        name: 'Tom',
        zustand,
        mappen: [],
      }));
      const liste = [{ schluessel: 'x', art: 'mappe', text: 'Lieferwagen' }];
      const vorschlaege = [{ paket: 'p', wer: { id: 'u', name: 'Tom Becker' }, angaben: [angabe], liste }];
      await kennenlernenAttrappe(
        s,
        null,
        {},
        { mehr: { gefragt: GEFRAGT, weiter, vorschlaege, nutzer: [{ id: 'u', name: 'Tom Becker' }] } },
      );
      await s.goto(BASIS + '/ablage/start');
      const hinweis = s.getByRole('region', { name: 'Frage an dich' });
      await hinweis.waitFor();
      const funde = [];
      for (const schema of ['light', 'dark']) {
        await schemaWechseln(s, schema);
        await keineWaagerechteRolle(s);
        for (const v of await axePruefen(s, ['main'])) funde.push(`Startseite (${schema}): ${v}`);
      }
      await hinweis.getByRole('button', { name: 'Klar' }).click();
      const pruefe = pruefer(s, handy, funde);
      await pruefe('Frage');
      await fenster(s).getByRole('textbox', { name: 'Wie heißt es bei euch?' }).fill('Roter Kombi');
      await knopf(s, 'Weiter').click();
      await pruefe('Schluss');
      assert.deepEqual(funde, [], funde.join('\n'));
    },
  );

/** Vier Pakete: eins für die Mappen, eins, das es braucht, eins mit Internet und eins, das nicht erlaubt ist. */
const FEHLENDE = {
  typen: { 'gesundheit:behandlungsfall': 'Behandlungsfall', 'vertraege:vertrag': 'Vertrag', 'basis:organisation': 'Organisation' },
  pakete: [
    {
      id: 'gesundheit',
      name: 'Gesundheit',
      beschreibung: 'Behandlungen und Rechnungen. Mehr dazu später.',
      code: false,
      netz: [],
      braucht: ['basis'],
    },
    { id: 'vertraege', name: 'Verträge', beschreibung: 'Laufzeiten und Kündigung.', code: true, netz: [], braucht: ['basis', 'boerse'] },
    { id: 'basis', name: 'Basis', code: false, netz: [], braucht: ['probe'] },
    { id: 'boerse', name: 'Kurse', code: true, netz: ['kurse.example.org'], braucht: [] },
    { id: 'probe', name: 'Nicht erlaubt', code: true, netz: [], braucht: [], gesperrt: '„Nicht erlaubt“ habt ihr nicht erlaubt.' },
  ],
};
const VERTRAG = (wert, anbieter) => ({
  wenn: [{ frage: 'praxen', gefuellt: true }],
  mappe: {
    typ: 'vertraege:vertrag',
    kennung: wert + anbieter,
    name: wert,
    werte: {
      bezeichnung: wert,
      von: { mappe: { typ: 'basis:organisation', gleich: ['name'], name: anbieter, werte: { name: anbieter } } },
    },
  },
});
const MIT_VERTRAEGEN = structuredClone(FRAGEN_THEMEN);
MIT_VERTRAEGEN.themen[2].seiten[0].fragen.push({
  schluessel: 'weitere',
  art: 'auswahl',
  text: 'Und sonst?',
  mehrere: true,
  antworten: [{ schluessel: 'handy', text: 'Handy', folgt: [VERTRAG('Handy', 'Ahorn Mobil'), VERTRAG('Handy (2)', 'Birke Mobil')] }],
});

for (const handy of [false, true])
  rauchtest(
    `Kennenlernen: Ein Klick holt Pakete im Hintergrund, die Startseite zeigt Stand und Ergebnis (#2656)${handy ? ' (Handy)' : ''}`,
    { als: LENA, handy },
    async (s) => {
      await gesehen();
      const x = await kennenlernenAttrappe(
        s,
        MIT_VERTRAEGEN,
        { zustand: 'pause', seite: 'vorschlag', themen: ['t_gesundheit'], antworten: { praxen: ['Praxis Ahorn'], weitere: ['handy'] } },
        { pakete: FEHLENDE },
      );
      await s.goto(BASIS + '/ablage/start');
      await s.getByRole('button', { name: 'Weitermachen' }).click();
      // Nach Mappentyp; der Anbieter unterscheidet die beiden Verträge, nicht „(2)“.
      const vertraege = fenster(s).getByRole('group', { name: 'Vertrag 2' });
      await vertraege.getByRole('checkbox', { name: 'Handy · Ahorn Mobil' }).waitFor();
      await vertraege.getByRole('checkbox', { name: 'Handy · Birke Mobil' }).waitFor();
      await fenster(s).getByRole('heading', { name: '3 Pakete, die dafür nötig sind' }).waitFor();
      const paket = (name) =>
        fenster(s)
          .getByRole('listitem')
          .filter({ has: s.getByRole('button', { name, exact: true }) });
      await paket('Verträge').getByText('Für: Handy').waitFor();
      await paket('Verträge').getByRole('button', { name: 'Verträge' }).click();
      await paket('Verträge').getByText('Der läuft nur hier und hat keinen Zugriff aufs Internet.').waitFor();
      await paket('Nicht erlaubt').getByText('habt ihr nicht erlaubt').waitFor();
      // Wer ins Internet will, wartet auf ein eigenes Ja.
      const ja = fenster(s).getByRole('checkbox', { name: 'Kurse darf Daten an kurse.example.org schicken' });
      assert.equal(await ja.isChecked(), false);
      await fenster(s).getByText('Nichts davon hat Zugriff aufs Internet.').waitFor();
      await ja.check();
      await fenster(s).getByRole('heading', { name: '4 Pakete, die dafür nötig sind' }).waitFor();
      assert.equal(await fenster(s).getByText('Nichts davon hat Zugriff aufs Internet.').count(), 0);
      // Abgewählt braucht die Mappe auch ihr Paket nicht mehr.
      await fenster(s).getByRole('checkbox', { name: 'Praxis Ahorn' }).uncheck();
      await fenster(s).getByRole('heading', { name: '3 Pakete, die dafür nötig sind' }).waitFor();
      await fenster(s).getByRole('checkbox', { name: 'Praxis Ahorn' }).check();
      await keineWaagerechteRolle(s);
      assert.deepEqual(await axePruefen(s, ['dialog[open]']), []);
      await tippflaechenPruefen(s, 'dialog');

      await knopf(s, 'So einrichten').click();
      await frage(s, 'Ich richte alles ein …');
      assert.deepEqual(x.gestartet, { zugestimmt: ['boerse'] });
      await knopf(s, 'Zu meiner Ablage').click();
      await fenster(s).waitFor({ state: 'detached' });
      const hinweis = s.getByRole('region', { name: 'Kennenlernen', exact: true });
      await hinweis.getByRole('heading', { name: 'Ich richte alles ein …' }).waitFor();
      // Auch nach dem Neuladen, und ohne dass jemand etwas tut, kommt das Ergebnis.
      await s.reload();
      await hinweis.getByRole('heading', { name: 'Ich richte alles ein …' }).waitFor();
      const typ = (await (await s.request.get(BASIS + '/api/typen')).json()).find((y) => !y.system);
      x.lauf = {
        paket: 'probe-fragen',
        zustand: 'fertig',
        ergebnis: {
          paket: 'probe-fragen',
          installiert: [{ id: 'vertraege', name: 'Verträge', version: '1.0.0', einstellungen: 'keine' }],
          nicht: [{ id: 'gesundheit', name: 'Gesundheit', grund: 'Der Katalog hat es gerade nicht.' }],
          eingerichtet: {
            mappen: [{ id: 'm1', text: 'Handy (2)', typ: 'vertraege:vertrag', typId: typ.id, bei: 'Birke Mobil' }],
            offen: [{ text: 'Praxis Ahorn', grund: 'Der Katalog hat es gerade nicht.', paket: 'gesundheit' }],
            ergebnis: { mappen: {}, liste: [] },
          },
        },
      };
      await hinweis.getByRole('heading', { name: 'Fast fertig. Etwas ging noch nicht.' }).waitFor();
      assert.equal(await hinweis.getByRole('link', { name: 'Handy · Birke Mobil' }).getAttribute('href'), `/ablage/${typ.id}/m1`);
      await hinweis.getByText('Dafür installiert: Verträge').waitFor();
      await hinweis.getByText('Gesundheit: Der Katalog hat es gerade nicht.').waitFor();
      assert.deepEqual(await axePruefen(s, ['main']), []);
      await hinweis.getByRole('button', { name: 'Erledigt' }).click();
      await hinweis.waitFor({ state: 'detached' });
      await s.reload();
      await s.getByRole('main').first().waitFor();
      await s.waitForLoadState('networkidle');
      assert.equal(await hinweis.count(), 0);
    },
  );

rauchtest('Kennenlernen: Ohne Internet wartet Ablago von selbst, bis jemand es lässt (#2639)', { als: LENA, handy: true }, async (s) => {
  await gesehen();
  const x = await kennenlernenAttrappe(
    s,
    MIT_VERTRAEGEN,
    { zustand: 'pause', seite: 'vorschlag', themen: ['t_gesundheit'], antworten: { praxen: ['Praxis Ahorn'], weitere: ['handy'] } },
    { pakete: FEHLENDE },
  );
  await s.goto(BASIS + '/ablage/start');
  await s.getByRole('button', { name: 'Weitermachen' }).click();
  await knopf(s, 'So einrichten').click();
  await frage(s, 'Ich richte alles ein …');
  const grund = 'Der Katalog lässt sich nicht abrufen.';
  x.lauf = {
    paket: 'probe-fragen',
    zustand: 'wartet',
    naechster: '2027-01-01T08:05:00.000Z',
    ergebnis: {
      paket: 'probe-fragen',
      installiert: [],
      nicht: [
        { id: 'vertraege', name: 'Verträge', grund },
        { id: 'gesundheit', name: 'Gesundheit', grund },
      ],
      warten: ['vertraege', 'gesundheit'],
      eingerichtet: {
        mappen: [],
        offen: [
          { text: 'Handy (2)', grund, paket: 'vertraege', bei: 'Birke Mobil' },
          { text: 'Praxis Ahorn', grund, paket: 'gesundheit' },
        ],
        ergebnis: { mappen: {}, liste: [] },
      },
    },
  };
  await frage(s, 'Fast fertig, der Rest kommt von selbst.');
  await fenster(s).getByText('Handy · Birke Mobil und Praxis Ahorn').waitFor();
  assert.equal(await fenster(s).getByText(grund).count(), 0, 'derselbe Grund steht nicht an jeder Mappe');
  await keineWaagerechteRolle(s);
  assert.deepEqual(await axePruefen(s, ['dialog[open]']), []);
  await knopf(s, 'Zu meiner Ablage').click();
  await fenster(s).waitFor({ state: 'detached' });
  // Das Fenster zu schließen lässt nicht aufhören, auch nicht das Neuladen.
  await s.reload();
  const hinweis = s.getByRole('region', { name: 'Kennenlernen', exact: true });
  await hinweis.getByRole('heading', { name: 'Fast fertig, der Rest kommt von selbst.' }).waitFor();
  const datei = hinweis.getByRole('link', { name: 'Nicht warten: Pakete aus einer Datei nehmen' });
  assert.equal(await datei.getAttribute('href'), '/werkbank/pakete/~sammeldatei');
  assert.deepEqual(await axePruefen(s, ['main']), []);
  await hinweis.getByRole('button', { name: 'Nicht mehr warten' }).click();
  await hinweis.waitFor({ state: 'detached' });
  assert.equal(x.lauf, null);
});

rauchtest('Kennenlernen: Wer Pakete nicht installieren darf, liest das vor dem Klick (#2656)', { als: LENA }, async (s) => {
  await gesehen();
  const x = await kennenlernenAttrappe(
    s,
    FRAGEN_THEMEN,
    { zustand: 'pause', seite: 'vorschlag', themen: ['t_gesundheit'], antworten: { praxen: ['Praxis Ahorn'] } },
    { pakete: { ...FEHLENDE, darf: false } },
  );
  await s.goto(BASIS + '/ablage/start');
  await s.getByRole('button', { name: 'Weitermachen' }).click();
  await fenster(s).getByText('Installieren darf sie nur, wer die Pakete verwaltet.').waitFor();
  await knopf(s, 'So einrichten').click();
  await frage(s, 'Fertig, alles steht bereit.');
  assert.equal(x.gestartet, undefined);
});

const ATTRAPPE_SCHEITERT = [{ status: 500, pfad: /^\/api\/werkbank\/pakete\/kennenlernen\/probe-fragen$/ }];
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
      .getByRole('group', { name: 'Mappen 25' })
      .getByRole('checkbox', { name: 'Praxis 1', exact: true })
      .scrollIntoViewIfNeeded();
    await s.route('**/api/werkbank/pakete/kennenlernen/probe-fragen', (r) => r.fulfill({ status: 500, json: { fehler: 'Attrappe' } }));
    await knopf(s, 'So einrichten').click();
    const meldung = fenster(s).getByRole('alert');
    await meldung.waitFor();
    const { y, height } = await meldung.boundingBox();
    assert.ok(y >= 0 && y + height <= s.viewportSize().height, 'Die Meldung ist zu sehen, ohne zu rollen');
  },
);

rauchtest('Kennenlernen: Name bestätigen, Anschrift einmal, Nachname nur als Vorschlag (#2625)', { als: LENA }, async (s) => {
  await gesehen();
  const x = await kennenlernenAttrappe(s, FRAGEN_NAME, {}, { mehr: { konto: { vorname: 'Mein Konto', offen: true } } });
  await s.goto(BASIS + '/ablage/start');
  await knopf(s, 'Ja, gern').click();
  await frage(s, 'Wie heißt du?');
  const feld = (name) => fenster(s).getByRole('textbox', { name, exact: true });
  assert.equal(await feld('Vorname').inputValue(), '', '„Mein Konto“ ist kein Name');
  await fenster(s).getByText('Dein Konto heißt noch „Mein Konto“.').waitFor();
  await knopf(s, 'Frau').click();
  await feld('Vorname').fill('Lena');
  await feld('Nachname').fill('Muster');
  await feld('Straße').fill('Ahornweg');
  await feld('Hausnummer').fill('3');
  await feld('Postleitzahl').fill('01234');
  await feld('Ort').fill('Ahornfeld');
  const [strasse, nummer] = [await feld('Straße').boundingBox(), await feld('Hausnummer').boundingBox()];
  assert.ok(Math.abs(strasse.y - nummer.y) < 2 && nummer.width < strasse.width, 'Hausnummer steht schmal daneben');
  await axePruefen(s, ['dialog']);
  await tippflaechenPruefen(s, 'dialog');
  await keineWaagerechteRolle(s);
  await knopf(s, 'Weiter').click();

  await frage(s, 'Wer gehört zu deinem Haushalt?');
  await fenster(s).getByRole('listitem').filter({ hasText: 'das bist du' }).getByText('Lena', { exact: true }).waitFor();
  assert.equal(await feld('Nachname').inputValue(), 'Muster');
  await feld('Wer noch?').fill('Tom');
  await feld('Nachname').fill('Beispiel');
  await knopf(s, 'Erwachsen').click();
  await fenster(s).getByRole('listitem').getByText('Tom Beispiel', { exact: true }).first().waitFor();
  await axePruefen(s, ['dialog']);

  // Ein geänderter Vorname gilt überall, auch wo die Person sich schon selbst gewählt hat.
  await knopf(s, 'Zurück').click();
  await feld('Vorname').fill('Leni');
  await knopf(s, 'Weiter').click();
  await fenster(s).getByRole('listitem').filter({ hasText: 'das bist du' }).getByText('Leni', { exact: true }).waitFor();
  const { antworten } = x.stand;
  assert.deepEqual(antworten.leute, [{ name: 'Tom', art: 'erwachsen', nachname: 'Beispiel' }]);
  assert.deepEqual([antworten.anrede, antworten.mein_vorname, antworten.ort], [['frau'], 'Leni', 'Ahornfeld']);
});
