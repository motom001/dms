// Reihenfolge im Gesamtlauf (#1775): 235
/**
 * Rauchtests: ausführliche Suche in der Kopfzeile der Werkbank (#2409) – Pfad, Erklärung, Wert und Handbuch, Vorschau,
 * Hinspringen mit Hervorheben, Bezug zum offenen Bereich, Geheimnisse, Handy.
 * Allein starten (frisch gestartetes Ablago, siehe rauchtest.mjs): node web/rauchtest/bereiche/werkbank-kopfsuche.mjs [fehlerordner]
 */
import assert from 'node:assert/strict';
import '../einrichtung.mjs';
import { api, BASIS, keineWaagerechteRolle, LENA, rauchtest, schemaWechseln, sitzung, verwalten } from '../hilfen.mjs';
import { axePruefen, tippflaechenPruefen } from '../muster.mjs';

/** Erfunden; darf nirgends in der Suche auftauchen. */
const PASSWORT = 'erfunden-und-geheim';
const SUCHE = '[data-anker="werkbank.suche"]';

/** Erfundenes Handbuch: Die Rauchtests laufen ohne gebaute Handbücher. */
const handbuch = (s) =>
  s.route('**/hilfe/*/search/search_index.json', (r) =>
    r.fulfill({
      json: {
        docs: [
          { location: 'e-mail-versand/', title: 'E-Mail-Versand', text: '<p>So verschickt Ablago Mails.</p>' },
          {
            location: 'e-mail-versand/#nicht-an',
            title: 'E-Mails kommen nicht an',
            text: '<p>Prüfe zuerst, ob der Versand eingeschaltet ist.</p>',
          },
        ],
      },
    }),
  );

/** Ein erfundenes Postfach, solange `ablauf` läuft; ausgeschaltet, damit Ablago nichts abruft. */
async function mitPostfach(ablauf) {
  const cookie = await sitzung(LENA);
  await api('POST', '/api/konto/verwaltung', { cookie, body: { passwort: LENA.passwort } });
  const pfad = '/api/werkbank/postfaecher';
  const body = {
    name: 'Familie',
    aktiv: false,
    server: 'imap.example.org',
    port: 993,
    verschluesselung: 'ssl',
    benutzer: 'familie@example.org',
    passwort: PASSWORT,
    ordner: 'INBOX',
    abstand: 15,
    fuer: null,
    absender: '',
    nachher: 'gelesen',
    zielordner: '',
    nurMitAnhang: false,
    original: false,
  };
  const liste = (await api('POST', pfad, { cookie, body })).daten;
  const daten = await api('GET', '/api/werkbank/sucheintraege', { cookie });
  assert.ok(!JSON.stringify(daten.daten).includes(PASSWORT), 'kein Passwort in der Antwort');
  try {
    await ablauf();
  } finally {
    for (const p of liste.filter((x) => x.name === 'Familie')) await api('DELETE', `${pfad}/${p.id}`, { cookie });
  }
}

async function oeffne(s, pfad) {
  await handbuch(s);
  await s.goto(BASIS + '/ablage/start');
  await verwalten(s);
  await s.goto(BASIS + pfad);
}

const treffer = (s, name) => s.locator(SUCHE).getByRole('option', { name });

rauchtest('Werkbank-Kopfsuche: Alltagssatz, Vorschau, Hinspringen hebt hervor (#2409)', { als: LENA }, (s) =>
  mitPostfach(async () => {
    await oeffne(s, '/werkbank');
    await s.locator('.uebersicht-hinweise, .spalte.liste').first().waitFor();
    await s.keyboard.press('/');
    const feld = s.getByRole('combobox', { name: 'Werkbank ausführlich durchsuchen' });
    await feld.fill('mails kommen nicht an');
    const suche = s.locator(SUCHE);
    await treffer(s, /^E-Mail und Adresse › E-Mail-Versand Schalter/).waitFor();
    // Einstellungen, Einträge und Handbuch als Gruppen; die Suche sagt, wie sie den Satz versteht.
    await treffer(s, /E-Mails kommen nicht an/).waitFor();
    await suche.getByText('Verstanden als: mails').waitFor();
    for (const schema of ['light', 'dark']) {
      await schemaWechseln(s, schema);
      assert.deepEqual(await axePruefen(s, ['.kopf']), [], `axe ${schema}`);
    }
    await schemaWechseln(s, 'light');
    // Je Gruppe zuerst wenige Treffer; „Alle … zeigen“ zeigt den Rest, auch Treffer nur in der Erklärung.
    await suche
      .getByRole('option', { name: /^Alle \d+ zeigen$/ })
      .first()
      .click();
    await treffer(s, /^Postfächer › Familie › Grunddaten › Automatischer Abruf Schalter/).waitFor();
    // Ein Wert trifft genau; Pfeiltasten gehen durch die Liste und am Ende wieder nach vorn.
    await feld.fill('imap.example');
    await treffer(s, /Verbindung › Server Text imap\.example\.org/).waitFor();
    assert.equal(await treffer(s, /./).count(), 1, 'nur dieser Wert');
    await suche.getByRole('heading', { name: 'Server' }).waitFor();
    await feld.press('ArrowDown');
    assert.equal(await treffer(s, /./).getAttribute('aria-selected'), 'true');
    await feld.press('Enter');
    await s.waitForURL(/\/werkbank\/postfaecher\/[^/#]+#verbindung$/);
    // Hervorgehoben wird das Feld selbst.
    await s.waitForFunction(() =>
      document.getAnimations().some((a) => a.effect?.target?.textContent?.startsWith('Server') && a.effect.target.closest('#verbindung')),
    );
    assert.equal(await suche.getByRole('listbox').count(), 0, 'das Fenster ist zu');
  }),
);

rauchtest('Werkbank-Kopfsuche: im Bereich, Rest der Werkbank, keine Geheimnisse, Esc und Klick daneben (#2409)', { als: LENA }, (s) =>
  mitPostfach(async () => {
    await oeffne(s, '/werkbank/postfaecher');
    const suche = s.locator(SUCHE);
    const feld = suche.getByRole('combobox');
    await suche.getByText('in: Postfächer').waitFor();
    // Der Name „E-Mail-Versand“ steht nicht unter Postfächer: Weiter geht es in der ganzen Werkbank.
    await feld.fill('Zeitzone');
    await suche.getByText('Nichts gefunden in „Postfächer“.').waitFor();
    await suche.getByRole('button', { name: /In der ganzen Werkbank suchen/ }).click();
    await treffer(s, /Region › Zeitzone/).waitFor();
    assert.equal(await suche.getByText('in: Postfächer').count(), 0);
    // „gesetzt“ findet kein Geheimnis; am Namen steht es ohne Wert da.
    await feld.fill('passwort familie');
    await treffer(s, /Verbindung › Passwort Geheimnis · wird nie angezeigt/).waitFor();
    // Esc schließt, der Text bleibt; ein Klick daneben auch.
    await feld.press('Escape');
    await suche.getByRole('listbox').waitFor({ state: 'detached' });
    assert.equal(await feld.inputValue(), 'passwort familie');
    await feld.press('End');
    await feld.pressSequentially(' ');
    await suche.getByRole('listbox').waitFor();
    await s.mouse.click(5, 880);
    await suche.getByRole('listbox').waitFor({ state: 'detached' });
    // Ein anderer Bereich beginnt leer und mit seinem Chip; Rücktaste im leeren Feld nimmt ihn weg.
    await s.locator('a[data-anker="werkbank.bereich:pakete"]').click();
    await suche.getByText('in: Pakete').waitFor();
    assert.equal(await feld.inputValue(), '');
    await feld.press('Backspace');
    await suche.getByText('in: Pakete').waitFor({ state: 'detached' });
  }),
);

rauchtest('Werkbank-Kopfsuche am Handy: Liste, Vorschau als Schritt, Hinspringen (#2409)', { als: LENA, handy: true }, async (s) => {
  await oeffne(s, '/werkbank');
  const suche = s.locator(SUCHE);
  await suche.getByRole('button', { name: 'Suchen' }).click();
  await suche.getByRole('combobox').fill('zeitzone');
  await treffer(s, /Region › Zeitzone/).waitFor();
  await keineWaagerechteRolle(s);
  assert.deepEqual(await tippflaechenPruefen(s, [SUCHE]), []);
  assert.deepEqual(await axePruefen(s, [SUCHE]), []);
  await treffer(s, /Region › Zeitzone/).click();
  await suche.getByRole('heading', { name: 'Zeitzone' }).waitFor();
  assert.deepEqual(await tippflaechenPruefen(s, [SUCHE]), []);
  await suche.getByRole('button', { name: /Treffer$/ }).click();
  await treffer(s, /Region › Zeitzone/).click();
  await suche.getByRole('button', { name: 'Hinspringen' }).click();
  await s.waitForURL(/\/werkbank\/region#region$/);
  await s.locator('#region-zeitzone').waitFor();
  await suche.getByRole('combobox').waitFor({ state: 'hidden' });
});
