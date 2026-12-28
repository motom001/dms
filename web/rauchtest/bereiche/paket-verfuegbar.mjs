// Reihenfolge im Gesamtlauf (#1775): 31
/**
 * Rauchtests: Werkbank → Pakete → „Verfügbar“ (#2645): nicht Erlaubtes ist markiert, Installieren beginnt auf der
 * Paketseite gleich, Ergänzungen wählst du in der Liste. Katalog und Pakete als Attrappe wie in pakete.mjs.
 * Allein starten (frisch gestartetes Ablago, siehe rauchtest.mjs): node web/rauchtest/bereiche/paket-verfuegbar.mjs [fehlerordner] [musterordner]
 */
import assert from 'node:assert/strict';
import '../einrichtung.mjs';
import { BASIS, LENA, rauchtest, schemaWechseln, verwalten, WERKBANK_BEREICHE } from '../hilfen.mjs';
import { axePruefen } from '../muster.mjs';
import { installiertesPaket, katalogPaket, PAKETE_DAZU, paketeAttrappe } from '../paketattrappe.mjs';

/** Einen Reiter der Paketliste öffnen (#2208): Installiert, Neue Versionen, Verfügbar. */
const reiter = (elemente, name) => elemente.getByRole('tab', { name: new RegExp(`^${name}`) }).click();

/** Zur Werkbank → Pakete im Verwaltungsmodus. */
async function zuDenPaketen(s) {
  await s.goto(BASIS + '/ablage/start');
  await verwalten(s);
  await s.goto(BASIS + '/werkbank/pakete');
  return s.getByRole('region', { name: 'Elemente' });
}

const GRUND_KBA = '„Fahrzeuge“ nutzt Dienste im Netz – das hast du nicht erlaubt.';

rauchtest(
  'Pakete: Nicht Erlaubtes ist markiert; „Erlauben …“ führt hin und zurück, die Haken bleiben (#2645)',
  { als: LENA },
  async (s) => {
    const z = await paketeAttrappe(s, { ...PAKETE_DAZU, nichtErlaubt: { fahrzeuge: GRUND_KBA } });
    const elemente = await zuDenPaketen(s);
    await elemente.getByRole('button', { name: 'Nach neuen Versionen suchen' }).click();
    await reiter(elemente, 'Verfügbar');
    const haken = (name) => elemente.getByRole('checkbox', { name: `${name} auswählen`, exact: true });
    await elemente.getByText(GRUND_KBA).waitFor();
    assert.ok(await haken('Fahrzeuge').isDisabled());
    await haken('Haushalt').click();
    for (const schema of ['light', 'dark']) {
      await schemaWechseln(s, schema);
      assert.deepEqual(await axePruefen(s, WERKBANK_BEREICHE), [], `axe ${schema}`);
    }
    await elemente.getByRole('link', { name: 'Erlauben …' }).click();
    const darf = s.getByRole('region', { name: 'Was Ablago darf' });
    await darf.getByRole('button', { name: 'Abbrechen' }).click();
    z.nichtErlaubt = {};
    await darf.getByRole('link', { name: 'Zurück zu den Paketen' }).click();
    await elemente.getByRole('tab', { name: /^Verfügbar/, selected: true }).waitFor();
    await elemente.getByText(GRUND_KBA).waitFor({ state: 'detached' });
    assert.ok(await haken('Haushalt').isChecked());
    await haken('Fahrzeuge').click();
    // Stellt sich erst beim Planen heraus, dass etwas nicht erlaubt ist, geht es ohne dieses weiter.
    z.nichtErlaubt = { fahrzeuge: GRUND_KBA };
    await elemente.getByRole('link', { name: '2 Pakete installieren … (4 KB)' }).click();
    const fenster = s.getByRole('dialog');
    await fenster.getByText(GRUND_KBA).waitFor();
    await fenster.getByRole('button', { name: 'Ohne diese installieren' }).click();
    // Danach ist nichts mehr zu entscheiden (#2646): Es beginnt sofort.
    await fenster.getByRole('button', { name: 'Weiter', exact: true }).click();
    assert.deepEqual(z.anfragen.at(-1).pakete, ['haushalt']);
  },
);

rauchtest('Paketseite: Installieren geht gleich los, Ergänzungen wählst du in der Liste (#1515, #2645)', { als: LENA }, async (s) => {
  await paketeAttrappe(s, {
    installiert: [installiertesPaket('vertraege', 'Verträge', '1.0.0')],
    katalog: [
      katalogPaket('vertraege', 'Verträge', ['1.0.0']),
      katalogPaket('fahrzeuge', 'Fahrzeuge', ['1.0.0']),
      katalogPaket('fahrzeuge_kba', 'Rückrufe', ['1.0.0'], {}, { ergaenzt: { paket: 'fahrzeuge', gruppe: 'Weitere Funktionen' } }),
      katalogPaket('haushalt', 'Haushalt', ['1.0.0']),
    ],
  });
  const elemente = await zuDenPaketen(s);
  await elemente.getByRole('button', { name: 'Nach neuen Versionen suchen' }).click();
  await reiter(elemente, 'Verfügbar');
  // Ergänzungen stehen unter ihrem Paket und auf der Paketseite als Link – im Fenster fragt nichts mehr danach.
  await elemente
    .getByRole('list', { name: 'Ergänzungen zu Fahrzeuge' })
    .getByRole('link', { name: /^Rückrufe/ })
    .waitFor();
  await elemente
    .getByRole('link', { name: /^Fahrzeuge/ })
    .first()
    .click();
  const bearbeitung = s.getByRole('region', { name: 'Bearbeitung' });
  await bearbeitung.getByRole('link', { name: 'Weitere Funktionen (1)' }).waitFor();
  await bearbeitung.getByRole('button', { name: 'Installieren …' }).click();
  await bearbeitung.getByText('Installiert: Fahrzeuge 1.0.0.').waitFor();
  await s.waitForLoadState('networkidle'); // die Seite des Pakets lädt nach; ohne Attrappe käme 404
});
