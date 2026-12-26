// Reihenfolge im Gesamtlauf (#1775): 35
/**
 * Rauchtests: Eine Update-Runde sagt, worauf sie wartet, und läuft weiter, wenn ihr Fenster zu ist (#2501) – mit Katalog,
 * Paketen und Sicherung als Attrappe.
 * Allein starten (frisch gestartetes Ablago, siehe rauchtest.mjs): node web/rauchtest/bereiche/paket-runde.mjs [fehlerordner] [musterordner]
 */
import assert from 'node:assert/strict';
import '../einrichtung.mjs';
import { BASIS, keineWaagerechteRolle, LENA, rauchtest, schemaWechseln, verwalten } from '../hilfen.mjs';
import { axePruefen, tippflaechenPruefen } from '../muster.mjs';
import { installiertesPaket, katalogPaket, paketeAttrappe, updateVorschau } from '../paketattrappe.mjs';

/** Umbau, wie ihn Fahrzeuge 3 mitbringt: ein Mappentyp geht in einen anderen über. */
const UMBAU = {
  von: { id: 't1', kennung: 'auto', name: 'Auto', paket: null },
  nach: { id: null, kennung: 'fahrzeug', name: 'Fahrzeug' },
  art: 'uebernehmen',
  mappen: 2,
  imPapierkorb: 0,
  felder: [{ von: 'Kennzeichen', nach: 'Kennzeichen', anzahl: 2, notiz: 0 }],
  notiz: [],
  setzen: [],
  rueckfragen: [],
  rechte: { regeln: false, ki: false, verwehrt: [] },
  umgeleitet: { felder: 0, ansichten: 0 },
  ansichten: [],
};
const HAUS_FEHLT = 'haus ist in Version 1.11.2 installiert, gebraucht wird >=1.12.0.';
const PAKETE = {
  installiert: [
    installiertesPaket('haus', 'Haus', '1.11.2'),
    installiertesPaket('fahrzeuge', 'Fahrzeuge', '2.0.0'),
    installiertesPaket('vermietung', 'Vermietung', '2.0.0'),
  ],
  katalog: [
    katalogPaket('haus', 'Haus', ['1.12.0', '1.11.2']),
    katalogPaket('fahrzeuge', 'Fahrzeuge', ['3.0.0', '2.0.0']),
    katalogPaket('vermietung', 'Vermietung', ['3.0.0', '2.0.0'], {}, { abhaengigkeiten: { haus: '>=1.12.0' } }),
  ],
  vorschau: {
    fahrzeuge: (p, v) => updateVorschau(p, v, { umbau: [UMBAU] }),
    // Baut in einen Mappentyp um, dessen Felder erst das neue Haus mitbringt: geht nicht zusammen, sondern danach.
    vermietung: (p, v) =>
      updateVorschau(p, v, {
        paket: { ...updateVorschau(p, v).paket, abhaengigkeiten: { haus: '>=1.12.0' } },
        abhaengigkeiten: [{ id: 'haus', bereich: '>=1.12.0', installiert: '1.11.2', ok: false, verfuegbar: '1.12.0', problem: HAUS_FEHLT }],
        probleme: [HAUS_FEHLT, 'Mietobjekt: Das Feld „besitz“ gibt es in Immobilie nicht.'],
        fehlercodes: ['umbau-ziel'],
      }),
  },
};

/** Eine Tür: Was auf sie wartet, geht erst weiter, wenn der Test sie öffnet. */
function tuer() {
  let oeffne;
  const offen = new Promise((r) => (oeffne = r));
  return { offen, oeffne };
}

/** Sicherung als Attrappe: läuft, bis `fertig()` gerufen wird. */
async function sicherungAttrappe(s) {
  const lauf = {
    art: 'sicherung',
    titel: 'Sicherung',
    status: 'laeuft',
    schritt: '',
    bytes: 1.2e9,
    gesamt: 3e9,
    gestartet: '2026-11-02T08:00:00Z',
  };
  const z = { gestartet: 0, fertig: () => Object.assign(lauf, { status: 'fertig', bytes: 3e9, beendet: '2026-11-02T08:09:00Z' }) };
  await s.route('**/api/werkbank/sicherung/jetzt', (r) => {
    z.gestartet++;
    return r.fulfill({ json: lauf });
  });
  await s.route('**/api/werkbank/sicherung/lauf', (r) => r.fulfill({ json: lauf }));
  return z;
}

/** Die Anmeldung gilt als nicht mehr frisch, bis die Person neu bestätigt hat. */
async function nichtMehrFrisch(s) {
  await s.route('**/api/konto/status', async (r) => {
    const json = await (await r.fetch()).json();
    if (json.verwaltungsmodus) json.verwaltungsmodus.frisch = false;
    await r.fulfill({ json });
  });
}

async function zuDenPaketen(s) {
  await s.goto(BASIS + '/ablage/start');
  await verwalten(s);
  await s.goto(BASIS + '/werkbank/pakete');
  const elemente = s.getByRole('region', { name: 'Elemente' });
  await elemente.getByRole('button', { name: 'Nach neuen Versionen suchen' }).click();
  return elemente;
}

/** Bis kurz vor den Start: Vorschau offen, Umbau bestätigt. */
async function vorschauBereit(s) {
  const elemente = await zuDenPaketen(s);
  await elemente.getByRole('link', { name: 'Alle aktualisieren (3)' }).click();
  const fenster = s.getByRole('dialog', { name: '3 Pakete aktualisieren' });
  await fenster.getByText('Vermietung auf 3.0.0 kommt danach').waitFor();
  await fenster.getByRole('checkbox', { name: /Ich habe den Umbau angesehen/ }).check();
  return { elemente, fenster };
}

rauchtest(
  'Update-Runde: Bestätigung vorab, Sicherung mit Fortschritt, im Hintergrund weiter und zurück (#2501)',
  { als: LENA },
  async (s) => {
    const haus = tuer();
    const z = await paketeAttrappe(s, { ...PAKETE, halt: (id) => (id === 'haus' ? haus.offen : undefined) });
    const sicherung = await sicherungAttrappe(s);
    const { elemente, fenster } = await vorschauBereit(s);
    // BILD vorschau
    await nichtMehrFrisch(s);
    await fenster.getByRole('button', { name: 'Alle 2 aktualisieren', exact: true }).click();
    // Erst das Passwort, dann die Sicherung – nicht mitten in der Runde.
    const passwort = s.getByLabel('Passwort', { exact: true });
    await passwort.waitFor();
    assert.equal(sicherung.gestartet, 0);
    await passwort.fill(LENA.passwort);
    await s.unroute('**/api/konto/status');
    await s.getByRole('dialog').filter({ has: passwort }).locator('button[type="submit"]').click();
    const runde = s.getByRole('dialog', { name: '2 Pakete aktualisieren' });
    await runde.getByText('Zuerst sichert Ablago alles, danach kommen die Pakete dran.').waitFor();
    await runde.getByText('wartet auf die Sicherung').first().waitFor();
    await runde.getByText(/^1,\d GB von etwa/).waitFor();
    // BILD sicherung
    assert.deepEqual(z.updates, []);
    // Zu heißt nicht abgebrochen: Die Zeile oben sagt, was läuft, und eine zweite Runde lässt sich nicht starten.
    await runde.getByRole('button', { name: 'Im Hintergrund weiter' }).click();
    const zeile = s.locator('.auftragfertig').filter({ hasText: /Paket/ });
    await zeile.getByText('Pakete aktualisieren: erst läuft die Sicherung.').waitFor();
    sicherung.fertig();
    await zeile.getByText('Pakete werden aktualisiert: 0 von 2 erledigt.').waitFor();
    // BILD hintergrund
    await elemente.getByRole('link', { name: /^Fahrzeuge.*3\.0\.0/ }).click();
    const bearbeitung = s.getByRole('region', { name: 'Bearbeitung' });
    const einzeln = bearbeitung.getByRole('button', { name: 'Auf 3.0.0 aktualisieren …', exact: true });
    await einzeln.waitFor();
    assert.equal(await einzeln.getAttribute('aria-disabled'), 'true');
    haus.oeffne();
    await zeile.getByText('2 Pakete aktualisiert.').waitFor();
    // Die Seite dahinter ist schon neu – ohne Neuladen.
    await elemente.getByRole('link', { name: 'Alle aktualisieren (1)' }).waitFor();
    await zeile.getByRole('button', { name: 'Ansehen' }).click();
    await runde.getByText('geht jetzt – Haus ist auf der neuen Version').waitFor();
    // BILD fertig
    await runde.getByRole('button', { name: 'Weiter mit Vermietung' }).click();
    await s
      .getByRole('dialog', { name: /Paket.* aktualisieren/ })
      .getByText('Vermietung')
      .first()
      .waitFor();
    assert.deepEqual(z.updates, ['haus', 'fahrzeuge']);
    assert.equal(sicherung.gestartet, 1);
  },
);

rauchtest('Update-Runde: Abbrechen während der Sicherung lässt alles, wie es war (#2501)', { als: LENA }, async (s) => {
  const z = await paketeAttrappe(s, PAKETE);
  await sicherungAttrappe(s);
  const { fenster } = await vorschauBereit(s);
  await fenster.getByRole('button', { name: 'Alle 2 aktualisieren', exact: true }).click();
  const runde = s.getByRole('dialog', { name: '2 Pakete aktualisieren' });
  await runde.getByText(/^1,\d GB von etwa/).waitFor();
  for (const schema of ['light', 'dark']) {
    await schemaWechseln(s, schema);
    assert.deepEqual(await axePruefen(s, ['dialog']), [], `axe ${schema}`);
  }
  await runde.getByRole('button', { name: 'Abbrechen', exact: true }).click();
  await runde.getByText('abgebrochen – bleibt auf seiner Version').first().waitFor();
  await runde.getByRole('button', { name: 'Fertig' }).click();
  await s.getByRole('link', { name: 'Alle aktualisieren (3)' }).waitFor();
  assert.deepEqual(z.updates, []);
});

rauchtest('Update-Runde: ein einzelnes Update bleibt sichtbar, wenn das Fenster zu ist (#2501)', { als: LENA }, async (s) => {
  const haus = tuer();
  await paketeAttrappe(s, { ...PAKETE, halt: () => haus.offen });
  const elemente = await zuDenPaketen(s);
  await elemente.getByRole('link', { name: /^Haus.*1\.12\.0/ }).click();
  const bearbeitung = s.getByRole('region', { name: 'Bearbeitung' });
  await bearbeitung.getByRole('button', { name: 'Auf 1.12.0 aktualisieren …' }).click();
  await bearbeitung.getByRole('button', { name: 'Aktualisieren', exact: true }).click();
  const runde = s.getByRole('dialog', { name: /Paket.* aktualisieren/ });
  await runde.getByText('Haus 1.11.2 → 1.12.0').waitFor();
  // BILD einzeln
  await runde.getByRole('button', { name: 'Schließen' }).click();
  const zeile = s.locator('.auftragfertig').filter({ hasText: /Paket/ });
  await zeile.getByText('Pakete werden aktualisiert: 0 von 1 erledigt.').waitFor();
  haus.oeffne();
  await zeile.getByText('1 Paket aktualisiert.').waitFor();
  await zeile.getByRole('button', { name: 'Ansehen' }).click();
  await runde.getByRole('button', { name: 'Fertig' }).click();
  await bearbeitung.getByText('1.12.0').first().waitFor();
  assert.equal(await zeile.count(), 0);
});

rauchtest('Assistent → Aufträge: was läuft und zuletzt fertig wurde, mit dem Weg zurück (#2507)', { als: LENA }, async (s) => {
  await paketeAttrappe(s, PAKETE);
  const sicherung = await sicherungAttrappe(s);
  const zuletzt = [
    {
      id: 'v1',
      art: 'volltext-neu',
      titel: 'Volltext neu erzeugen',
      status: 'fehler',
      fehler: 'Die Texterkennung antwortet nicht.',
      gestartet: '2026-11-01T08:00:00Z',
      beendet: '2026-11-01T08:20:00Z',
    },
  ];
  await s.route('**/api/werkbank/auftrag/verlauf', (r) => r.fulfill({ json: { laeuft: null, zuletzt } }));
  const { fenster } = await vorschauBereit(s);
  await fenster.getByRole('button', { name: 'Alle 2 aktualisieren', exact: true }).click();
  const runde = s.getByRole('dialog', { name: '2 Pakete aktualisieren' });
  await runde.getByRole('button', { name: 'Im Hintergrund weiter' }).click();
  await s.getByRole('button', { name: /^Assistent öffnen.*gerade läuft ein Auftrag/ }).click();
  const assistent = s.getByRole('dialog', { name: 'Assistent' });
  await assistent.getByRole('radio', { name: 'Aufträge' }).click();
  const laeuft = assistent.getByRole('region', { name: 'Läuft gerade' });
  await laeuft.getByText('Pakete aktualisieren: erst läuft die Sicherung.').waitFor();
  await laeuft.getByText(/^1,\d GB von etwa/).waitFor();
  await assistent
    .getByRole('region', { name: 'Zuletzt fertig' })
    .getByText(/nicht gelungen .* Die Texterkennung antwortet nicht/)
    .waitFor();
  // BILD auftraege
  for (const schema of ['light', 'dark']) {
    await schemaWechseln(s, schema);
    assert.deepEqual(await axePruefen(s, ['[data-begleiter]']), [], `axe ${schema}`);
  }
  // Zurück ins Fenster der Runde; danach steht sie unter „Zuletzt fertig“.
  await laeuft.getByRole('button', { name: '2 Pakete aktualisieren' }).click();
  await runde.waitFor();
  sicherung.fertig();
  await runde.getByRole('button', { name: 'Fertig' }).click();
  await s.getByRole('button', { name: /^Assistent öffnen/ }).click();
  await assistent.getByText('Gerade läuft nichts.').waitFor();
  await assistent.getByRole('region', { name: 'Zuletzt fertig' }).getByRole('button', { name: '2 Pakete aktualisieren' }).waitFor();
});

rauchtest('Handy: Assistent → Aufträge mit 44-px-Tippflächen (#2507)', { als: LENA, handy: true }, async (s) => {
  await sicherungAttrappe(s);
  await s.goto(BASIS + '/ablage/start');
  await verwalten(s);
  await s.getByRole('button', { name: /^Assistent öffnen/ }).click();
  const assistent = s.getByRole('dialog', { name: 'Assistent' });
  await assistent.getByRole('radio', { name: 'Aufträge' }).click();
  await assistent.getByText(/^1,\d GB von etwa/).waitFor();
  assert.deepEqual(await tippflaechenPruefen(s, ['[data-begleiter]']), []);
  await keineWaagerechteRolle(s);
  // BILD auftraege-handy
  // Mit „Fragen“ sind es vier Reiter: Auch auf 360 px wird kein Wort abgeschnitten.
  await s.route('**/api/fragen', (r) => r.fulfill({ json: { verfuegbar: true, paket: 'KI-Assistent' } }));
  await s.setViewportSize({ width: 360, height: 780 });
  await s.reload();
  await s.getByRole('button', { name: /^Assistent öffnen/ }).click();
  await assistent.getByRole('radio', { name: 'Fragen' }).waitFor();
  await assistent.getByRole('radio', { name: 'Aufträge' }).click();
  // Ebenso mit kleiner und großer Schrift (Profil → Darstellung): Wird es eng, stehen die Reiter in zwei Zeilen.
  for (const skala of ['0.9', '1', '1.15']) {
    await s.evaluate((x) => document.documentElement.style.setProperty('--skala', x), skala);
    const gekuerzt = await assistent
      .getByRole('radio')
      .evaluateAll((alle) => alle.filter((el) => [el, ...el.querySelectorAll('*')].some((x) => x.scrollWidth > x.clientWidth + 1)).length);
    assert.equal(gekuerzt, 0, `Schrift ${skala}: abgeschnittene Reiter`);
    assert.deepEqual(await tippflaechenPruefen(s, ['[data-begleiter]']), [], `Schrift ${skala}`);
    await keineWaagerechteRolle(s);
  }
  // BILD vier-reiter
});

rauchtest('Handy: Update-Runde mit 44-px-Tippflächen, Fenster und Zeile (#2501)', { als: LENA, handy: true }, async (s) => {
  await paketeAttrappe(s, PAKETE);
  await sicherungAttrappe(s);
  const { fenster } = await vorschauBereit(s);
  await fenster.getByRole('button', { name: 'Alle 2 aktualisieren', exact: true }).click();
  const runde = s.getByRole('dialog', { name: '2 Pakete aktualisieren' });
  await runde.getByText(/^1,\d GB von etwa/).waitFor();
  assert.deepEqual(await tippflaechenPruefen(s, ['dialog']), []);
  // BILD handy
  await runde.getByRole('button', { name: 'Im Hintergrund weiter' }).click();
  await s.getByText('Pakete aktualisieren: erst läuft die Sicherung.').waitFor();
  assert.deepEqual(await tippflaechenPruefen(s, ['.auftragfertig']), []);
  await keineWaagerechteRolle(s);
  // BILD handy-zeile
});
