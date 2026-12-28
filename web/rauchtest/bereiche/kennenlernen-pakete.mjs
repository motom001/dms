// Reihenfolge im Gesamtlauf (#1775): 251
/**
 * Rauchtests: Pakete aus dem Kennenlernen (#2656) – ein Klick holt sie im Hintergrund, ohne Internet kommen sie später von
 * selbst (#2639). Die Fragen und Pakete kommen aus einer Attrappe (kennenlernenattrappe.mjs).
 * Allein starten (frisch gestartetes Ablago, siehe rauchtest.mjs): node web/rauchtest/bereiche/kennenlernen-pakete.mjs [fehlerordner] [musterordner]
 */
import assert from 'node:assert/strict';
import '../einrichtung.mjs';
import { BASIS, keineWaagerechteRolle, LENA, rauchtest, rundgaengeGesehen, sitzung } from '../hilfen.mjs';
import { FRAGEN_THEMEN, kennenlernenAttrappe } from '../kennenlernenattrappe.mjs';
import { axePruefen, tippflaechenPruefen } from '../muster.mjs';

const fenster = (s) => s.getByRole('dialog', { name: 'Kennenlernen' });
const knopf = (s, name) => fenster(s).getByRole('button', { name, exact: true });
const frage = (s, name) => fenster(s).getByRole('heading', { level: 2, name }).waitFor();
const gesehen = async () => rundgaengeGesehen(await sitzung(LENA));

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

rauchtest(
  'Kennenlernen: Ein anderes Land an einer Mappe holt den Teil dieses Landes dazu (#2641)',
  { als: LENA, handy: true },
  async (s) => {
    await gesehen();
    const teil = { id: 'vertraege.at', name: 'Verträge Österreich', code: false, netz: [], braucht: ['vertraege'] };
    const x = await kennenlernenAttrappe(
      s,
      MIT_VERTRAEGEN,
      { zustand: 'pause', seite: 'vorschlag', themen: ['t_gesundheit'], antworten: { praxen: ['Praxis Ahorn'], weitere: ['handy'] } },
      { pakete: { ...FEHLENDE, pakete: [...FEHLENDE.pakete, { ...teil, laenderteil: { zu: 'vertraege', laender: ['AT'] } }] } },
    );
    await s.goto(BASIS + '/ablage/start');
    await s.getByRole('button', { name: 'Weitermachen' }).click();
    await fenster(s).getByRole('heading', { name: '3 Pakete, die dafür nötig sind' }).waitFor();
    // Zugeklappt, und nur Mappen, zu denen es den Teil eines anderen Landes gibt.
    const land = fenster(s).getByRole('combobox', { name: 'Handy · Ahorn Mobil' });
    assert.equal(await land.isVisible(), false);
    await knopf(s, 'Ist etwas davon in einem anderen Land?').click();
    assert.equal(await fenster(s).getByRole('combobox').count(), 2);
    assert.deepEqual(await land.locator('option').allTextContents(), ['Deutschland', 'Österreich']);
    await land.selectOption('AT');
    await fenster(s).getByRole('heading', { name: '4 Pakete, die dafür nötig sind' }).waitFor();
    const paket = fenster(s)
      .getByRole('listitem')
      .filter({ has: s.getByRole('button', { name: teil.name, exact: true }) });
    await paket.getByText('Für: Handy').waitFor();
    assert.deepEqual(await axePruefen(s, ['dialog[open]']), []);
    await tippflaechenPruefen(s, 'dialog');
    await knopf(s, 'So einrichten').click();
    await frage(s, 'Ich richte alles ein …');
    assert.deepEqual(Object.values(x.stand.laender), ['AT']);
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

/** Was der Server ohne Pakete mit Mappentypen anbietet (#2637). */
const ANGEBOT = {
  themen: ['fahrzeuge', 'gesundheit', 'vertraege'],
  wissen: {
    ...FEHLENDE,
    darf: true,
    grenze: 'lokal',
    pakete: [
      { id: 'fahrzeuge', name: 'Fahrzeuge', beschreibung: 'Autos und Motorräder.', code: false, netz: [], braucht: [] },
      ...FEHLENDE.pakete,
    ],
  },
};

for (const handy of [false, true])
  rauchtest(
    `Startseite: „Worum soll sich Ablago kümmern?“, wenn das Kennenlernen übersprungen ist (#2637)${handy ? ' (Handy)' : ''}`,
    { als: LENA, handy },
    async (s) => {
      await gesehen();
      const x = await kennenlernenAttrappe(s, FRAGEN_THEMEN, { zustand: 'allein' }, { themen: ANGEBOT });
      await s.goto(BASIS + '/ablage/start');
      const karte = s.getByRole('region', { name: 'Worum soll sich Ablago kümmern?' });
      await karte.waitFor();
      assert.equal(await karte.getByRole('checkbox', { checked: true }).count(), 0, 'nichts ist vorausgewählt');
      const los = karte.getByRole('button', { name: 'So einrichten' });
      assert.equal(await los.count(), 0);
      await karte.getByRole('checkbox', { name: 'Auto und Motorrad' }).check();
      await karte.getByRole('checkbox', { name: 'Gesundheit' }).check();
      await karte.getByRole('heading', { name: '3 Pakete, die dafür nötig sind' }).waitFor();
      await karte.getByText('Für: Auto und Motorrad').waitFor();
      await keineWaagerechteRolle(s);
      await tippflaechenPruefen(s, ['main']);
      assert.deepEqual(await axePruefen(s, ['main']), []);
      await los.click();
      const hinweis = s.getByRole('region', { name: 'Kennenlernen', exact: true });
      await hinweis.waitFor();
      await karte.waitFor({ state: 'detached' });
      assert.deepEqual(x.gestartet, { themen: ['fahrzeuge', 'gesundheit'], zugestimmt: [] });
      x.themen = undefined;
      x.lauf = {
        paket: '',
        zustand: 'fertig',
        ergebnis: {
          paket: '',
          installiert: [{ id: 'fahrzeuge', name: 'Fahrzeuge', version: '1.0.0' }],
          nicht: [],
          eingerichtet: { mappen: [], offen: [], ergebnis: { mappen: {}, liste: [] } },
        },
      };
      await hinweis.getByText('Jetzt kannst du Mappen dafür anlegen').waitFor();
      assert.equal(await hinweis.getByRole('button', { name: 'Noch einmal versuchen' }).count(), 0);
      assert.deepEqual(await axePruefen(s, ['main']), []);
    },
  );

rauchtest('Startseite: Die Themen lassen sich ausblenden, ein begonnenes Gespräch geht vor (#2637)', { als: LENA }, async (s) => {
  await gesehen();
  const x = await kennenlernenAttrappe(s, FRAGEN_THEMEN, { zustand: 'pause', seite: 'vorschlag' }, { themen: ANGEBOT });
  await s.goto(BASIS + '/ablage/start');
  await s.getByRole('button', { name: 'Weitermachen' }).waitFor();
  const karte = s.getByRole('region', { name: 'Worum soll sich Ablago kümmern?' });
  assert.equal(await karte.count(), 0);
  // Gleich am Anfang „Später“ gewählt: Die Karte steht da, und das Kennenlernen bleibt einen Klick entfernt.
  x.stand = { zustand: 'pause', antworten: {}, andere: {} };
  await s.reload();
  await karte.getByRole('button', { name: 'Doch kurz kennenlernen' }).click();
  await fenster(s).waitFor();
  await s.reload();
  await karte.getByRole('button', { name: 'Ausblenden' }).click();
  await karte.waitFor({ state: 'detached' });
  await s.reload();
  await s.getByRole('heading', { level: 1 }).first().waitFor();
  assert.equal(await karte.count(), 0);
});
