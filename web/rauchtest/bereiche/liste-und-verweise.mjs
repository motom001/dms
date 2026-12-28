// Reihenfolge im Gesamtlauf (#1775): 320
/**
 * Rauchtests: Listenansicht nach der Vorgabe aus #1212 (#1285: „⋯“ im Kopf, Anzahl mit Typ, Auswahlleiste statt der
 * Zeile mit der Anzahl, Spalte „Mappentyp“ nur bei verschiedenen Typen) und ruhige Verweisfelder (#1288: Anlegen in der
 * Vorschlagsliste, ✕ statt „Ändern“/„Entfernen“, kein Chip „Bezug“). Nachträge vom 18.11.: „Mappentyp bearbeiten“ in der
 * Liste eines Mappentyps, kein Kennzeichen „Systemrolle“ an Mappen in der Ablage.
 * Allein starten (frisch gestartetes Ablago, siehe rauchtest.mjs): node web/rauchtest/bereiche/liste-und-verweise.mjs [fehlerordner] [musterordner]
 */
import assert from 'node:assert/strict';
import '../einrichtung.mjs';
import {
  ABLAGE_BEREICHE,
  api,
  BASIS,
  JONAS,
  keineWaagerechteRolle,
  LENA,
  rauchtest,
  rundgaengeGesehen,
  schemaWechseln,
  sitzung,
  verwalten,
} from '../hilfen.mjs';
import { axePruefen, tippflaechenPruefen } from '../muster.mjs';

/* ---------- #1285: Listenansicht ---------- */

/**
 * Eigene Typen und eine Ansicht über beide (im Verwaltungsmodus angelegt): zwei Gartengeräte, noch kein Gartenhaus.
 * So enthält die Ansicht zunächst nur einen Mappentyp, obwohl sie zwei zeigen darf.
 */
async function listenDaten() {
  const verwaltung = await sitzung(LENA);
  await api('POST', '/api/konto/verwaltung', { cookie: verwaltung, body: { passwort: LENA.passwort } });
  const typ = async (name, schluessel) =>
    (
      await api('POST', '/api/typen', {
        cookie: verwaltung,
        body: { name, schluessel, titelVorlage: '{name}', felder: [{ key: 'name', label: 'Name', typ: 'text', pflicht: true }] },
      })
    ).daten;
  const geraet = await typ('Gartengerät', 'rauchtest_gartengeraet');
  const haus = await typ('Gartenhaus', 'rauchtest_gartenhaus');
  for (const name of ['Rasenmäher', 'Heckenschere'])
    await api('POST', '/api/mappen', { cookie: verwaltung, body: { typId: geraet.id, werte: { name } } });
  const sicht = (
    await api('POST', '/api/sichten/definitionen', { cookie: verwaltung, body: { name: 'Rauchtest Garten', typen: [geraet.id, haus.id] } })
  ).daten;
  return { verwaltung, geraet, haus, sicht };
}

/** Schmale Liste (#2648): oben der Titel der Mappe, nicht die erste Spalte; darunter nur, was nicht im Titel steht. */
rauchtest('Schmale Liste: der Titel steht oben, darunter nur Neues (#2648)', { handy: true, als: LENA }, async (s) => {
  const cookie = await sitzung(LENA);
  await api('POST', '/api/konto/verwaltung', { cookie, body: { passwort: LENA.passwort } });
  const feld = (key, label) => ({ key, label, typ: 'text' });
  const typ = (
    await api('POST', '/api/typen', {
      cookie,
      body: {
        name: 'Gartenfreund',
        schluessel: 'rauchtest_gartenfreund',
        titelVorlage: '{vorname} {nachname}',
        felder: [feld('nachname', 'Nachname'), feld('vorname', 'Vorname'), feld('ort', 'Ort')],
        trefferlisten: [{ key: 'standard', name: 'Standard', standard: true, spalten: ['nachname', 'vorname', 'ort'] }],
      },
    })
  ).daten;
  const werte = { nachname: 'Beispiel', vorname: 'Bernd', ort: 'Musterstadt' };
  const { id } = (await api('POST', '/api/mappen', { cookie, body: { typId: typ.id, werte } })).daten;
  await s.goto(BASIS + `/ablage/${typ.id}`);
  const eintrag = s.locator(`.mappenliste a[href$="/${id}"]`);
  await eintrag.waitFor();
  assert.equal(await eintrag.locator('.titel').innerText(), 'Bernd Beispiel');
  assert.equal((await eintrag.innerText()).replace(/\s+/g, ' ').trim(), 'Bernd Beispiel Musterstadt');
  await keineWaagerechteRolle(s);
});

/** Sortierung an der Trefferliste (#2649): in der Werkbank einstellen, gilt breit und schmal; die eigene geht vor. */
rauchtest('Trefferliste: Sortierung einstellen, selbst umsortieren und zurück (#2649)', { als: LENA }, async (s) => {
  const cookie = await sitzung(LENA);
  await api('POST', '/api/konto/verwaltung', { cookie, body: { passwort: LENA.passwort } });
  const typ = (
    await api('POST', '/api/typen', {
      cookie,
      body: {
        name: 'Gartenarbeit',
        schluessel: 'rauchtest_gartenarbeit',
        titelVorlage: '{name}',
        felder: [
          { key: 'name', label: 'Name', typ: 'text' },
          { key: 'beginn', label: 'Beginn', typ: 'datum' },
        ],
        trefferlisten: [{ key: 'standard', name: 'Standard', standard: true, spalten: ['name', 'beginn'] }],
      },
    })
  ).daten;
  for (const [name, beginn] of [
    ['Aussaat', '2026-03-01'],
    ['Ernte', '2026-09-01'],
    ['Hecke schneiden', '2026-06-01'],
  ])
    await api('POST', '/api/mappen', { cookie, body: { typId: typ.id, werte: { name, beginn } } });
  await s.goto(BASIS + '/ablage/start');
  await verwalten(s);
  await s.goto(BASIS + `/werkbank/typen/${typ.id}#trefferlisten`);
  const bearbeitung = s.getByRole('region', { name: 'Bearbeitung' });
  await bearbeitung.getByLabel('Sortiert nach').selectOption({ label: 'Beginn' });
  await bearbeitung.getByLabel('Richtung', { exact: true }).selectOption('ab');
  await bearbeitung.getByRole('button', { name: 'Mappentyp speichern' }).click();
  await bearbeitung.getByText('Mappentyp gespeichert.').waitFor();
  const gelesen = (await api('GET', '/api/typen', { cookie })).daten.find((x) => x.id === typ.id);
  assert.deepEqual(gelesen.trefferlisten[0].sortierung, [{ spalte: 'beginn', absteigend: true }]);
  await s.getByRole('button', { name: 'Verwaltung beenden' }).click();
  await s.getByRole('region', { name: 'Du verwaltest gerade Ablago.' }).waitFor({ state: 'detached' });

  const liste = s.getByRole('region', { name: 'Mappen' });
  const reihenfolge = async (erwartet, was) => {
    const jetzt = async () => {
      const text = await liste.innerText();
      return ['Aussaat', 'Ernte', 'Hecke schneiden'].sort((a, b) => text.indexOf(a) - text.indexOf(b)).join(', ');
    };
    await liste.getByText('Aussaat').first().waitFor();
    for (let i = 0; i < 50 && (await jetzt()) !== erwartet; i++) await s.waitForTimeout(100);
    assert.equal(await jetzt(), erwartet, was);
  };
  await s.goto(BASIS + `/ablage/${typ.id}`);
  // Breit: Mappe rechts einklappen – dann ist die Liste eine Tabelle mit Spaltenköpfen.
  await s.getByRole('separator', { name: /^Mappe einklappen/ }).click();
  const kopf = liste.getByRole('columnheader', { name: /Beginn/ });
  await kopf.waitFor();
  assert.equal(await kopf.getAttribute('aria-sort'), 'descending', 'der Pfeil zeigt die Voreinstellung');
  await reihenfolge('Ernte, Hecke schneiden, Aussaat', 'breit nach Beginn, neueste oben');
  // Ohne eigene Sortierung bietet „⋯“ keinen Weg zurück an.
  const zurueck = s.getByRole('menuitem', { name: 'Sortierung zurück zur Voreinstellung' });
  const mehr = liste.getByRole('button', { name: /^Weitere Aktionen/ });
  await mehr.click();
  await s.getByRole('menuitem', { name: /exportieren/ }).waitFor();
  assert.equal(await zurueck.count(), 0);
  await s.keyboard.press('Escape');
  await kopf.getByRole('button').click();
  await reihenfolge('Aussaat, Hecke schneiden, Ernte', 'eigene Sortierung geht vor');
  // Schmal dieselbe Reihenfolge; zurück geht es dort auch ohne Spaltenköpfe.
  await s.setViewportSize({ width: 390, height: 844 });
  await s.reload();
  await reihenfolge('Aussaat, Hecke schneiden, Ernte', 'schmal wie breit');
  await mehr.click();
  await zurueck.click();
  await reihenfolge('Ernte, Hecke schneiden, Aussaat', 'zurück zur Voreinstellung');
  await keineWaagerechteRolle(s);
});

/** Mappentypen einer Ansicht (#2650): Suchfeld statt vieler Haken, ganz mit der Tastatur. */
rauchtest('Ansicht: Mappentypen suchen, wählen und entfernen, nur mit der Tastatur (#2650)', { als: LENA }, async (s) => {
  const cookie = await sitzung(LENA);
  await s.goto(BASIS + '/ablage/start');
  await verwalten(s);
  await s.goto(BASIS + '/werkbank/sichten/neu#mappentypen');
  const bearbeitung = s.getByRole('region', { name: 'Bearbeitung' });
  await bearbeitung.getByRole('textbox', { name: /^Name/ }).fill('Rauchtest-Auswahl');
  const suche = bearbeitung.getByRole('combobox', { name: 'Mappentypen der Ansicht' });
  const gewaehlt = bearbeitung.getByRole('list', { name: 'Mappentypen der Ansicht' });
  const hinweis = bearbeitung.getByText(/^Bei mehreren Mappentypen gibt es kein „\+ Neu“/);
  const vorschlaege = s.getByRole('listbox', { name: 'Mappentypen der Ansicht' });
  // Mit Pfeil nach unten bis zum genauen Namen: Andere Bereiche legen eigene Typen an („Handwerkerrechnung“), die stehen davor.
  const waehle = async (tippe, name) => {
    await s.keyboard.type(tippe);
    const aktiv = vorschlaege.getByRole('option', { name, exact: true, selected: true });
    for (let i = await vorschlaege.getByRole('option').count(); i > 0 && !(await aktiv.count()); i--) await s.keyboard.press('ArrowDown');
    await s.keyboard.press('Enter');
  };
  await suche.focus();
  await vorschlaege.getByRole('group').first().waitFor();
  await waehle('Rechn', 'Rechnung');
  await gewaehlt.getByText('Rechnung', { exact: true }).waitFor();
  assert.equal(await hinweis.count(), 0, 'Hinweis zu „+ Neu“ erst ab dem zweiten Mappentyp');
  await waehle('Zahl', 'Zahlung');
  await gewaehlt.getByText('Zahlung', { exact: true }).waitFor();
  await hinweis.waitFor();
  assert.deepEqual(await axePruefen(s, ['main']), []);
  // „Alle Mappentypen“: Das Feld verschwindet; wieder abgewählt ist die Auswahl noch da.
  const alle = bearbeitung.getByRole('checkbox', { name: /^Alle Mappentypen/ });
  await alle.check();
  assert.equal(await suche.count(), 0, 'Suchfeld bei „Alle Mappentypen“');
  await alle.uncheck();
  await gewaehlt.getByRole('button', { name: '„Zahlung“ entfernen' }).focus();
  await s.keyboard.press('Enter');
  await hinweis.waitFor({ state: 'detached' });
  await bearbeitung.getByRole('button', { name: 'Ansicht anlegen' }).click();
  await s.waitForURL(/\/werkbank\/sichten\/[0-9a-f-]{36}/);
  const typen = (await api('GET', '/api/typen', { cookie })).daten;
  const sichten = (await api('GET', '/api/sichten/definitionen', { cookie })).daten;
  const neu = sichten.find((x) => x.name === 'Rauchtest-Auswahl');
  assert.deepEqual(neu.typen, [typen.find((x) => x.name === 'Rechnung').id]);
});

/** Neue Mappe aus einer Ansicht (#2651): Bedingungen und eigene Werte füllen aus; was fehlt, steht vor dem Speichern da. */
rauchtest('Ansicht füllt eine neue Mappe aus und sagt, was für die Ansicht fehlt (#2651)', { als: LENA }, async (s) => {
  const cookie = await sitzung(LENA);
  await api('POST', '/api/konto/verwaltung', { cookie, body: { passwort: LENA.passwort } });
  await s.goto(BASIS + '/ablage/start');
  await verwalten(s);
  const typen = (await api('GET', '/api/typen', { cookie })).daten;
  const [partner, rechnung] = ['Vertragspartner', 'Rechnung'].map((n) => typen.find((x) => x.name === n));
  const legeAn = async (typId, werte) => (await api('POST', '/api/mappen', { cookie, body: { typId, werte } })).daten;
  const aussteller = await legeAn(partner.id, { name: 'Rauchtest Vorbelegt GmbH' });
  const ansicht = (
    await api('POST', '/api/sichten/definitionen', {
      cookie,
      body: {
        name: 'Rauchtest Vorbelegung',
        typen: [rechnung.id],
        bedingungen: [
          { art: 'feld', feld: 'aussteller', op: 'zeigtAuf', wert: { art: 'fest', wert: [aussteller.id] } },
          { art: 'feld', feld: 'rechnungsdatum', op: 'nichtLeer' },
        ],
      },
    })
  ).daten;

  // Werkbank: „Aussteller“ kommt schon aus den Bedingungen, dazu eine eigene Rechnungsnummer.
  await s.goto(BASIS + `/werkbank/sichten/${ansicht.id}#neue-mappe`);
  const bearbeitung = s.getByRole('region', { name: 'Bearbeitung' });
  await bearbeitung.getByText('weil die Bedingungen es festlegen: Aussteller.').waitFor();
  await bearbeitung.getByRole('combobox', { name: 'Feld ausfüllen' }).selectOption({ label: 'Rechnungsnummer' });
  await bearbeitung.getByRole('textbox', { name: /^Rechnungsnummer/ }).fill('RV-');
  assert.deepEqual(await axePruefen(s, ['main']), []);
  await bearbeitung.getByRole('button', { name: 'Ansicht speichern' }).click();
  await bearbeitung.getByRole('button', { name: 'Ansicht speichern', disabled: true }).waitFor();

  // Ablage: beides steht schon da und lässt sich ändern; das leere Datum meldet sich vor dem Speichern.
  await s.goto(BASIS + `/ablage/${ansicht.id}/neu`);
  const nummer = s.locator('[data-anker="mappe.feld:rechnungsnummer"]').getByRole('textbox');
  await nummer.waitFor();
  assert.equal(await nummer.inputValue(), 'RV-');
  await s.locator('[data-anker="mappe.feld:aussteller"]').getByRole('link', { name: 'Rauchtest Vorbelegt GmbH' }).waitFor();
  const fehlt = s.getByText(/^Erscheint so nicht in „Rauchtest Vorbelegung“\. Es fehlt: /);
  await fehlt.waitFor();
  await nummer.fill('RV-1');

  // Den Aussteller gibt es nicht mehr: Das Feld bleibt leer statt ein Fehler zu sein, und der Hinweis nennt es.
  await api('DELETE', `/api/mappen/${aussteller.id}`, { cookie });
  s.once('dialog', (d) => void d.accept());
  await s.goto(BASIS + `/ablage/${ansicht.id}/neu`);
  await s.getByText(/^Erscheint so nicht in .*Aussteller/).waitFor();
  assert.equal(await s.locator('[data-anker="mappe.feld:aussteller"]').getByRole('link').count(), 0);
  assert.equal(await nummer.inputValue(), 'RV-');
  await api('DELETE', `/api/sichten/definitionen/${ansicht.id}`, { cookie });
});

/** Dynamische Ansicht (#2652): je Wert mit Mappen ein Eintrag im Baum; viele sind gekürzt, „+“ füllt den Wert aus. */
rauchtest('Dynamische Ansicht: Einträge je Wert, Liste, neue Mappe und Auswahl am Handy (#2652)', { als: LENA }, async (s) => {
  const cookie = await sitzung(LENA);
  await api('POST', '/api/konto/verwaltung', { cookie, body: { passwort: LENA.passwort } });
  await s.goto(BASIS + '/ablage/start');
  await verwalten(s);
  const optionen = ['Bohrer/Schrauber', ...Array.from({ length: 13 }, (_, i) => `Sorte ${i + 1}`), 'Leere Sorte'];
  const typ = (
    await api('POST', '/api/typen', {
      cookie,
      body: {
        name: 'Leihgerät',
        titelVorlage: '{name}',
        felder: [
          { key: 'name', label: 'Name', typ: 'text', pflicht: true },
          { key: 'sorte', label: 'Sorte', typ: 'auswahl', optionen },
        ],
        register: [{ key: 'daten', name: 'Daten', art: 'felder', felder: ['name', 'sorte'] }],
      },
    })
  ).daten;
  for (const [i, sorte] of [optionen[0], ...optionen.slice(0, 14)].entries())
    await api('POST', '/api/mappen', { cookie, body: { typId: typ.id, werte: { name: `Leihgerät ${i + 1}`, sorte } } });
  const ansicht = (await api('POST', '/api/sichten/definitionen', { cookie, body: { name: 'Rauchtest Leihgeräte', typen: [typ.id] } }))
    .daten;

  // Werkbank: das Feld wählen.
  await s.goto(BASIS + `/werkbank/sichten/${ansicht.id}#mappentypen`);
  const bearbeitung = s.getByRole('region', { name: 'Bearbeitung' });
  await bearbeitung.getByRole('combobox', { name: 'Einträge je Feld' }).selectOption({ label: 'Sorte' });
  await bearbeitung.getByRole('button', { name: 'Ansicht speichern' }).click();
  await bearbeitung.getByRole('button', { name: 'Ansicht speichern', disabled: true }).waitFor();
  assert.deepEqual(await axePruefen(s, ['main']), []);

  // Ablage: je Wert mit Mappen ein Eintrag mit Zahl, erst zehn, dann alle; ein Wert ohne Mappen fehlt.
  await s.goto(BASIS + `/ablage/${ansicht.id}`);
  const baum = s.getByRole('complementary', { name: 'Ansichten' });
  await baum.getByRole('link', { name: /^Bohrer\/Schrauber\s*2$/ }).waitFor();
  assert.equal(await baum.getByRole('link', { name: /^Sorte 13/ }).count(), 0, 'mehr als zehn Einträge ungekürzt');
  await baum.getByRole('button', { name: 'Alle 14 anzeigen' }).click();
  await baum.getByRole('link', { name: /^Sorte 13\s*1$/ }).waitFor();
  assert.equal(await baum.getByRole('link', { name: /^Leere Sorte/ }).count(), 0, 'Eintrag ohne Mappen');

  // Ein Eintrag ist eine Liste: seine Mappen, und eine neue beginnt mit seinem Wert.
  await baum.getByRole('link', { name: /^Bohrer\/Schrauber/ }).click();
  const liste = s.getByRole('region', { name: 'Mappen' });
  await liste.getByRole('heading', { name: 'Bohrer/Schrauber' }).waitFor();
  await liste.getByText('2 × Leihgerät', { exact: true }).waitFor();
  await liste.getByRole('link', { name: '+ Leihgerät' }).click();
  const sorte = s.locator('[data-anker="mappe.feld:sorte"]').getByRole('combobox');
  await sorte.waitFor();
  assert.match(await sorte.evaluate((x) => x.value || x.textContent), /Bohrer\/Schrauber/);
  await s.locator('[data-anker="mappe.feld:name"]').getByRole('textbox').fill('Leihgerät neu');
  await s.getByRole('button', { name: 'Mappe speichern' }).click();
  await baum.getByRole('link', { name: /^Bohrer\/Schrauber\s*3$/ }).waitFor();

  // Neu geladen gilt die Adresse weiter; die Suche über dem Baum findet Einträge.
  await s.goto(BASIS + `/ablage/${ansicht.id}~${encodeURIComponent(optionen[0])}`);
  await liste.getByText('3 × Leihgerät', { exact: true }).waitFor();
  await baum.getByRole('searchbox', { name: 'Ansicht suchen' }).fill('Sorte 13');
  await baum.getByRole('link', { name: /^Sorte 13/ }).waitFor();

  // Handy: die Ansicht ist eine Gruppe mit denselben Einträgen.
  await s.setViewportSize({ width: 390, height: 844 });
  await s.goto(BASIS + `/ablage/${ansicht.id}~${encodeURIComponent(optionen[0])}`);
  await s.getByRole('button', { name: /^Ansicht\s*Bohrer\/Schrauber/ }).click();
  const blatt = s.getByRole('dialog', { name: 'Ansicht wählen' });
  await blatt.getByRole('button', { name: 'Alle 14 anzeigen' }).click();
  await blatt.getByRole('link', { name: /^Sorte 13/ }).click();
  await liste.getByRole('heading', { name: 'Sorte 13' }).waitFor();
  await api('DELETE', `/api/sichten/definitionen/${ansicht.id}`, { cookie });
});

rauchtest('Listenansicht: „⋯“ im Kopf, Anzahl mit Typ, Auswahlleiste, Spalte „Mappentyp“ (#1285)', { als: LENA }, async (s) => {
  const { verwaltung, geraet, haus, sicht } = await listenDaten();
  const liste = s.getByRole('region', { name: 'Mappen' });
  // Liste eines Mappentyps: „2 × Gartengerät“ statt „2 Mappen“.
  await s.goto(BASIS + `/ablage/${geraet.id}`);
  await liste.getByText('2 × Gartengerät', { exact: true }).waitFor();
  // Gemischte Ansicht mit nur einem Typ darin: Anzahl mit Typ, keine Spalte bzw. Zeile mit dem Typ.
  await s.goto(BASIS + `/ablage/${sicht.id}`);
  await liste.getByText('2 × Gartengerät', { exact: true }).waitFor();
  assert.equal(await liste.getByRole('columnheader', { name: 'Mappentyp' }).count(), 0, 'Spalte „Mappentyp“ bei einem Typ');
  assert.equal(await liste.locator('.unter', { hasText: /^Gartengerät$/ }).count(), 0, 'Typ unter dem Titel bei einem Typ');
  // „⋯“: Alle exportieren (ohne Auswahl) und „Ansicht bearbeiten“ (Lena ist Admin).
  const mehr = liste.getByRole('button', { name: 'Weitere Aktionen: Rauchtest Garten' });
  await mehr.click();
  await s.getByRole('menuitem', { name: 'Alle 2 exportieren …' }).click();
  const dialog = s.getByRole('dialog', { name: 'Exportieren' });
  await dialog.getByRole('button', { name: '2 Mappen exportieren' }).waitFor();
  assert.equal(await dialog.getByText('Welche Mappen?').count(), 0, 'Export aller Treffer fragt nicht nach der Auswahl');
  await dialog.getByRole('button', { name: 'Abbrechen' }).click();
  // Auswahl: Die Leiste steht an der Stelle der Anzahl, nicht zusätzlich darunter.
  await liste.getByRole('checkbox', { name: 'Rasenmäher auswählen' }).check();
  const leiste = liste.getByRole('region', { name: 'Auswahl' });
  await leiste.getByText('1 von 2 ausgewählt').waitFor();
  assert.equal(await liste.getByText('2 × Gartengerät', { exact: true }).count(), 0, 'Anzahl neben der Auswahlleiste');
  await leiste.getByRole('button', { name: 'Auswahl aufheben' }).click();
  await liste.getByText('2 × Gartengerät', { exact: true }).waitFor();
  // Ein Gartenhaus dazu: jetzt gemischt – „3 Mappen“ und der Typ je Zeile (Spalte oder klein unter dem Titel).
  await api('POST', '/api/mappen', { cookie: verwaltung, body: { typId: haus.id, werte: { name: 'Geräteschuppen' } } });
  await s.reload();
  await liste.getByText('3 Mappen', { exact: true }).waitFor();
  await liste
    .getByRole('columnheader', { name: 'Mappentyp' })
    .or(liste.locator('.unter', { hasText: /^Gartenhaus$/ }))
    .first()
    .waitFor();
  await keineWaagerechteRolle(s);
  // „Ansicht bearbeiten“ führt in die Werkbank.
  await mehr.click();
  await s.getByRole('menuitem', { name: 'Ansicht bearbeiten' }).click();
  await s.waitForURL(new RegExp(`/werkbank/sichten/${sicht.id}$`));
});

// Nachtrag 18.11. zu #1285: In der Liste eines Mappentyps ohne eigene Ansicht heißt der Eintrag „Mappentyp bearbeiten“
// und führt zum Mappentyp in der Werkbank.
rauchtest('Listenansicht: „Mappentyp bearbeiten“ in der Liste eines Mappentyps (Nachtrag zu #1285)', { als: LENA }, async (s) => {
  const verwaltung = await sitzung(LENA);
  await api('POST', '/api/konto/verwaltung', { cookie: verwaltung, body: { passwort: LENA.passwort } });
  const typ = (
    await api('POST', '/api/typen', {
      cookie: verwaltung,
      body: {
        name: 'Rauchtest-Fahrrad',
        schluessel: 'rauchtest_fahrrad',
        titelVorlage: '{name}',
        felder: [{ key: 'name', label: 'Name', typ: 'text', pflicht: true }],
      },
    })
  ).daten;
  await api('POST', '/api/mappen', { cookie: verwaltung, body: { typId: typ.id, werte: { name: 'Lastenrad' } } });
  // Ohne eigene Ansicht: Die Ansicht des Mappentyps (gleiche Id) entfernen – die Liste heißt dann „Alle Mappen: …“ (#888).
  await api('DELETE', `/api/sichten/definitionen/${typ.id}`, { cookie: verwaltung });
  const liste = s.getByRole('region', { name: 'Mappen' });
  await s.goto(BASIS + `/ablage/${typ.id}`);
  await liste.getByRole('heading', { name: /^Alle Mappen: Rauchtest-Fahrrad/, level: 1 }).waitFor();
  await liste.getByText('1 Rauchtest-Fahrrad', { exact: true }).waitFor();
  await liste.getByRole('button', { name: /^Weitere Aktionen/ }).click();
  const eintrag = s.getByRole('menuitem', { name: 'Mappentyp bearbeiten' });
  await eintrag.waitFor();
  assert.equal(await s.getByRole('menuitem', { name: 'Ansicht bearbeiten' }).count(), 0, '„Ansicht bearbeiten“ ohne Ansicht');
  await eintrag.click();
  await s.waitForURL(new RegExp(`/werkbank/typen/${typ.id}$`));
});

// Mehrzahl (#1446): in der Werkbank eintragen – danach „2 Rauchtest-Leitern“ statt
// „2 × Rauchtest-Leiter“; eine Mappe bleibt „1 Rauchtest-Leiter“.
rauchtest('Mappentyp: Mehrzahl in der Werkbank, Liste zeigt „2 Rauchtest-Leitern“ (#1446)', { als: LENA }, async (s) => {
  const verwaltung = await sitzung(LENA);
  await api('POST', '/api/konto/verwaltung', { cookie: verwaltung, body: { passwort: LENA.passwort } });
  const typ = (
    await api('POST', '/api/typen', {
      cookie: verwaltung,
      body: {
        name: 'Rauchtest-Leiter',
        schluessel: 'rauchtest_leiter',
        titelVorlage: '{name}',
        felder: [{ key: 'name', label: 'Name', typ: 'text', pflicht: true }],
      },
    })
  ).daten;
  const leiter = (await api('POST', '/api/mappen', { cookie: verwaltung, body: { typId: typ.id, werte: { name: 'Stehleiter' } } })).daten;
  const liste = s.getByRole('region', { name: 'Mappen' });
  await s.goto(BASIS + `/ablage/${typ.id}`);
  await liste.getByText('1 Rauchtest-Leiter', { exact: true }).waitFor();
  await api('POST', '/api/mappen', { cookie: verwaltung, body: { typId: typ.id, werte: { name: 'Anlegeleiter' } } });
  await s.reload();
  await liste.getByText('2 × Rauchtest-Leiter', { exact: true }).waitFor();
  // Werkbank → Mappentyp → Grunddaten: Mehrzahl eintragen und speichern.
  await verwalten(s);
  await s.goto(BASIS + `/werkbank/typen/${typ.id}#grunddaten`);
  const bearbeitung = s.getByRole('region', { name: 'Bearbeitung' });
  await bearbeitung.getByRole('heading', { name: 'Rauchtest-Leiter', level: 1 }).waitFor();
  const mehrzahl = bearbeitung.getByRole('textbox', { name: /^Mehrzahl/ });
  await mehrzahl.fill('Rauchtest-Leitern');
  const pfad = (r) => new URL(r.url()).pathname;
  const gespeichert = s.waitForResponse((r) => r.request().method() === 'PUT' && /^\/api\/typen\//.test(pfad(r)));
  await bearbeitung.getByRole('button', { name: 'Mappentyp speichern' }).click();
  await gespeichert;
  await bearbeitung.getByText('Mappentyp gespeichert.').waitFor();
  await bearbeitung.getByRole('button', { name: 'Mappentyp speichern', disabled: true }).waitFor();
  const gelesen = (await api('GET', '/api/typen', { cookie: verwaltung })).daten.find((x) => x.id === typ.id);
  assert.equal(gelesen.mehrzahl, 'Rauchtest-Leitern');
  await s.getByRole('button', { name: 'Verwaltung beenden' }).click();
  await s.getByRole('region', { name: 'Du verwaltest gerade Ablago.' }).waitFor({ state: 'detached' });
  await s.goto(BASIS + `/ablage/${typ.id}`);
  await liste.getByText('2 Rauchtest-Leitern', { exact: true }).waitFor();
  // Eine Mappe: Einzahl.
  await api('DELETE', `/api/mappen/${leiter.id}?grund=nicht_noetig`, { cookie: verwaltung });
  await s.reload();
  await liste.getByText('1 Rauchtest-Leiter', { exact: true }).waitFor();
});

// Export aller Treffer (#1335): Die Treffer kommen nur als Ids, die Mappen lädt der Export einmal – in der Datei steht
// jede Mappe der Liste genau einmal, in der Reihenfolge der Liste.
rauchtest('Listenansicht: „Alle exportieren“ als CSV, jede Mappe genau einmal (#1335)', { als: LENA }, async (s) => {
  const verwaltung = await sitzung(LENA);
  await api('POST', '/api/konto/verwaltung', { cookie: verwaltung, body: { passwort: LENA.passwort } });
  const typ = (
    await api('POST', '/api/typen', {
      cookie: verwaltung,
      body: {
        name: 'Rauchtest-Werkzeug',
        schluessel: 'rauchtest_werkzeug',
        titelVorlage: '{name}',
        felder: [{ key: 'name', label: 'Name', typ: 'text', pflicht: true }],
      },
    })
  ).daten;
  const namen = ['Bohrmaschine', 'Akkuschrauber', 'Stichsäge'];
  for (const name of namen) await api('POST', '/api/mappen', { cookie: verwaltung, body: { typId: typ.id, werte: { name } } });
  const liste = s.getByRole('region', { name: 'Mappen' });
  await s.goto(BASIS + `/ablage/${typ.id}`);
  await liste.getByText('3 × Rauchtest-Werkzeug', { exact: true }).waitFor();
  await liste.getByRole('button', { name: /^Weitere Aktionen/ }).click();
  await s.getByRole('menuitem', { name: 'Alle 3 exportieren …' }).click();
  const dialog = s.getByRole('dialog', { name: 'Exportieren' });
  await dialog.getByRole('radio', { name: /^CSV/ }).check();
  const [download] = await Promise.all([s.waitForEvent('download'), dialog.getByRole('button', { name: '3 Mappen exportieren' }).click()]);
  const text = await new Response(await download.createReadStream()).text();
  const zeilen = text.split(/\r?\n/).filter((z) => namen.some((n) => z.includes(n)));
  assert.deepEqual(
    zeilen.map((z) => namen.find((n) => z.includes(n))),
    [...namen].sort((a, b) => a.localeCompare(b, 'de')),
    'jede Mappe einmal, nach Titel sortiert',
  );
});

rauchtest('Listenansicht: „Ansicht bearbeiten“ nur mit Recht in der Werkbank (#1285)', { als: JONAS }, async (s) => {
  const cookie = await sitzung(JONAS);
  // Ohne die ersten Rundgänge – sie lägen beim Alleinstart über der Liste (werkbank.mjs prüft sie).
  await rundgaengeGesehen(cookie);
  const typen = (await api('GET', '/api/typen', { cookie })).daten;
  const vertrag = typen.find((x) => x.name === 'Vertrag');
  await s.goto(BASIS + `/ablage/${vertrag.id}`);
  const liste = s.getByRole('region', { name: 'Mappen' });
  // Der Beispiel-Mappentyp „Vertrag“ hat seine Mehrzahl (#1446).
  await liste.getByText(/^\d+ Verträge$/).waitFor();
  const mehr = liste.getByRole('button', { name: /^Weitere Aktionen: / });
  if (await mehr.count()) {
    await mehr.click();
    await s.getByRole('menuitem', { name: /^Alle \d+ exportieren …$/ }).waitFor();
    assert.equal(await s.getByRole('menuitem', { name: 'Ansicht bearbeiten' }).count(), 0, 'Jonas sieht „Ansicht bearbeiten“');
  }
  // Nachtrag zu #1285: ebenso kein „Mappentyp bearbeiten“ in der Liste eines Mappentyps ohne eigene Ansicht (den Typ legt
  // der Fall „Mappentyp bearbeiten“ oben an).
  const fahrrad = typen.find((x) => x.name === 'Rauchtest-Fahrrad');
  assert.ok(fahrrad, 'Mappentyp „Rauchtest-Fahrrad“ fehlt');
  await s.goto(BASIS + `/ablage/${fahrrad.id}`);
  await liste.getByRole('heading', { name: /^Alle Mappen: Rauchtest-Fahrrad/, level: 1 }).waitFor();
  await liste.getByText('1 Rauchtest-Fahrrad', { exact: true }).waitFor();
  if (await mehr.count()) {
    await mehr.click();
    await s.getByRole('menu').waitFor();
    assert.equal(await s.getByRole('menuitem', { name: 'Mappentyp bearbeiten' }).count(), 0, 'Jonas sieht „Mappentyp bearbeiten“');
  }
});

// Nachtrag 18.11. zu #1288: Mappen der Systemrollen tragen in der Ablage kein Kennzeichen „Systemrolle“ (setzt
// Werkbank-Wissen voraus); darunter steht je Rolle ein passender Hinweis.
rauchtest(
  'Mappen der Systemrollen: kein Kennzeichen „Systemrolle“, je Rolle ein passender Hinweis (Nachtrag zu #1288)',
  { als: LENA },
  async (s) => {
    const verwaltung = await sitzung(LENA);
    await api('POST', '/api/konto/verwaltung', { cookie: verwaltung, body: { passwort: LENA.passwort } });
    const mitglied = (await api('GET', '/api/rollen', { cookie: verwaltung })).daten.find((r) => r.system && r.name === 'Mitglied');
    assert.ok(mitglied, 'Systemrolle „Mitglied“ fehlt');
    const rolle = (await api('GET', '/api/typen', { cookie: verwaltung })).daten.find((x) => x.system === 'rolle');
    await s.goto(BASIS + `/ablage/${rolle.id}/${mitglied.id}`);
    const kopf = s.locator('.mappenkopf');
    await kopf.getByText('Die Systemrolle „Mitglied“ hat jede Person.').waitFor();
    assert.equal(await kopf.getByText('Systemrolle', { exact: true }).count(), 0, 'Kennzeichen „Systemrolle“ in der Ablage');
    // Je Systemrolle ein eigener Satz: „Systemkonto“ und „Paket“ nennen nicht „Mitglied“.
    const alle = (
      await api('GET', `/api/mappen?${new URLSearchParams({ sicht: rolle.id, von: '0', anzahl: '50' })}`, { cookie: verwaltung })
    ).daten.mappen;
    for (const [kennung, satz] of [
      [
        'rolle:systemkonto',
        'Diese Rolle haben die Konten, unter denen Ablago selbst arbeitet, etwa für Automatisierungen. Eine Person bekommt sie nie.',
      ],
      ['rolle:paket', 'Diese Rolle haben die Dienstkonten der Pakete mit Code. Eine Person bekommt sie nie.'],
    ]) {
      const m = alle.find((x) => x.systemKennung === kennung);
      assert.ok(m, `Mappe der Systemrolle ${kennung} fehlt`);
      await s.goto(BASIS + `/ablage/${rolle.id}/${m.id}`);
      await kopf.getByText(satz).waitFor();
      assert.equal(await kopf.getByText(/„Mitglied“/).count(), 0, `${kennung} nennt „Mitglied“`);
    }
  },
);

/* ---------- #1288: Verweisfelder ---------- */

/** Neue Rechnung: das Feld „Aussteller“ (Vertragspartner, Titel aus einem Textfeld „Name“). */
async function neueRechnung(s) {
  const typen = (await api('GET', '/api/typen', { cookie: await sitzung(LENA) })).daten;
  await s.goto(BASIS + `/ablage/${typen.find((x) => x.name === 'Rechnung').id}/neu`);
  const feld = s.locator('[data-anker="mappe.feld:aussteller"]');
  await feld.getByRole('combobox').waitFor();
  return feld;
}

rauchtest('Verweisfeld: anlegen über die Liste, ✕ entfernt, neu wählen (#1288)', { als: LENA }, async (s) => {
  const feld = await neueRechnung(s);
  // Kein grüner Knopf unter dem Feld, kein Chip „Bezug“ im Kopf.
  assert.equal(await feld.locator('[data-knopf="anlegen"]').count(), 0, 'Grüner Knopf am Verweisfeld');
  assert.equal(await feld.getByText(/^(Bezug|Zugehörigkeit)$/).count(), 0, 'Chip „Bezug“ am Verweisfeld');
  // Mit Treffern: der letzte Eintrag ist „+ Vertragspartner „Stadt“ anlegen …“.
  const suche = feld.getByRole('combobox');
  await suche.fill('Stadt');
  await feld.getByRole('option', { name: 'Stadtwerke Musterstadt' }).waitFor();
  assert.equal(await feld.getByRole('option').last().textContent(), '+ Vertragspartner „Stadt“ anlegen …');
  // Ohne Treffer: leise „nicht gefunden“, darunter Anlegen; Pfeil runter und Enter öffnen das Fenster.
  await suche.fill('Rauchtest Neu GmbH');
  // Sichtbar über dem Anlegen; derselbe Satz geht auch an Bildschirmleser (Status).
  await feld.locator('.ba-picker__nothing', { hasText: 'Vertragspartner „Rauchtest Neu GmbH“ nicht gefunden' }).waitFor();
  const anlegen = feld.getByRole('option', { name: '+ Vertragspartner „Rauchtest Neu GmbH“ anlegen …' });
  await anlegen.waitFor();
  await suche.press('ArrowDown');
  assert.equal(await suche.getAttribute('aria-activedescendant'), await anlegen.getAttribute('id'));
  await suche.press('Enter');
  const fenster = s.getByRole('dialog', { name: 'Vertragspartner anlegen' });
  const name = fenster.getByRole('textbox', { name: 'Name', exact: true });
  await name.waitFor();
  assert.equal(await name.inputValue(), 'Rauchtest Neu GmbH', 'Das Getippte als Name vorbelegt');
  await fenster.getByRole('button', { name: 'Mappe speichern' }).click();
  await fenster.waitFor({ state: 'detached' });
  // Gesetzt: Link und ✕, kein „Ändern“; danach steht der Fokus auf dem Link.
  const link = feld.getByRole('link', { name: 'Rauchtest Neu GmbH' });
  await link.waitFor();
  await s.waitForFunction(() => document.activeElement?.closest('[data-anker="mappe.feld:aussteller"]')?.contains(document.activeElement));
  assert.equal(await feld.getByRole('button', { name: 'Ändern' }).count(), 0, '„Ändern“ am Verweis');
  // ✕ entfernt; der Fokus springt ins leere Suchfeld, die Auswahl geht auf (#2192); Esc schließt nur sie.
  await feld.getByRole('button', { name: 'Aussteller entfernen' }).click();
  await s.waitForFunction(() => document.activeElement?.matches('[data-anker="mappe.feld:aussteller"] [role="combobox"]'));
  assert.equal(await suche.inputValue(), '');
  await suche.press('Escape');
  assert.equal(await suche.getAttribute('aria-expanded'), 'false');
  assert.equal(await s.getByRole('button', { name: 'Mappe speichern' }).count(), 1, 'Esc verwirft den Entwurf nicht');
  // Neu wählen.
  await suche.fill('Stadtwerke');
  await feld.getByRole('option', { name: 'Stadtwerke Musterstadt' }).click();
  await feld.getByRole('link', { name: 'Stadtwerke Musterstadt' }).waitFor();
});

rauchtest('Verweisfeld: Vorschläge oben, darunter alle, Name aus der Beschriftung (#2192)', { als: LENA }, async (s) => {
  const cookie = await sitzung(LENA);
  const typen = (await api('GET', '/api/typen', { cookie })).daten;
  const partner = typen.find((x) => x.name === 'Vertragspartner');
  const alle = (await api('GET', `/api/mappen?${new URLSearchParams({ sicht: partner.id, von: '0', anzahl: '50' })}`, { cookie })).daten;
  const stadtwerke = alle.mappen.find((m) => m.titel === 'Stadtwerke Musterstadt');
  // Einmal geöffnet: steht danach unter „Vorschläge“.
  await s.goto(BASIS + `/ablage/${partner.id}/${stadtwerke.id}`);
  await s.getByRole('heading', { name: 'Stadtwerke Musterstadt' }).first().waitFor();
  const feld = await neueRechnung(s);
  const suche = s.getByRole('combobox', { name: /^Aussteller/ });
  await suche.click();
  const vorschlaege = feld.getByRole('group', { name: 'Vorschläge' });
  await vorschlaege.getByRole('option', { name: 'Stadtwerke Musterstadt' }).waitFor();
  await feld.getByRole('group', { name: 'Alle' }).getByRole('option', { name: 'Stadtwerke Musterstadt' }).waitFor();
  assert.equal(await feld.getByRole('option').last().textContent(), '+ Vertragspartner anlegen …');
  // Beim Tippen ohne Vorschläge, der erste Treffer ist für Enter bereit.
  await suche.fill('Stadtwerke');
  await vorschlaege.waitFor({ state: 'detached' });
  // Gesucht wird auf dem Server: erst der Treffer und „+ … anlegen“, dann Enter.
  await s.waitForFunction((f) => document.querySelectorAll(`${f} [role="option"]`).length === 2, '[data-anker="mappe.feld:aussteller"]');
  await suche.press('Enter');
  await feld.getByRole('link', { name: 'Stadtwerke Musterstadt' }).waitFor();
});

rauchtest('Verweisfeld: axe mit offener Liste, hell und dunkel (#1288)', { als: LENA }, async (s) => {
  const feld = await neueRechnung(s);
  await feld.getByRole('combobox').fill('Rauchtest gibt es nicht');
  await feld.getByRole('option', { name: /^\+ Vertragspartner/ }).waitFor();
  const funde = [];
  for (const schema of ['light', 'dark']) {
    await schemaWechseln(s, schema);
    for (const v of await axePruefen(s, ABLAGE_BEREICHE)) funde.push(`${schema}: ${v}`);
  }
  await schemaWechseln(s, 'light');
  assert.deepEqual(funde, [], 'axe meldet Verstöße am Verweisfeld');
});

/** Nur das Verweisfeld samt Vorschlagsliste: Was daneben liegt, hängt vom Zustand früherer Bereiche ab. */
const FELD = '[data-anker="mappe.feld:aussteller"]';

rauchtest('Handy: Verweisfeld mit offener Liste und ✕ (#1288)', { handy: true, als: LENA }, async (s) => {
  const feld = await neueRechnung(s);
  await feld.getByRole('combobox').fill('Stadt');
  await feld.getByRole('option', { name: 'Stadtwerke Musterstadt' }).waitFor();
  const funde = (await axePruefen(s, [FELD])).map((v) => `offen: ${v}`);
  assert.deepEqual(await tippflaechenPruefen(s, [FELD]), [], 'Zu kleine Tippflächen (Liste)');
  await feld.getByRole('option', { name: 'Stadtwerke Musterstadt' }).click();
  await feld.getByRole('button', { name: 'Aussteller entfernen' }).waitFor();
  assert.deepEqual(await tippflaechenPruefen(s, [FELD]), [], 'Zu kleine Tippflächen (gesetzt)');
  for (const v of await axePruefen(s, [FELD])) funde.push(`gesetzt: ${v}`);
  assert.deepEqual(funde, [], 'axe meldet Verstöße am Verweisfeld (Handy)');
  await keineWaagerechteRolle(s);
});

/* ---------- #2653: Register „Verknüpfungen“ ---------- */

/** Ein Motorrad mit einem Vertrag, zwölf Belegen und mehreren Mappentypen, zu denen es noch nichts gibt. */
let fahrzeugDaten = null;
async function fahrzeug() {
  if (fahrzeugDaten) return fahrzeugDaten;
  const cookie = await sitzung(LENA);
  await api('POST', '/api/konto/verwaltung', { cookie, body: { passwort: LENA.passwort } });
  const lege = async (pfad, body) => (await api('POST', pfad, { cookie, body })).daten;
  const name = { key: 'name', label: 'Name', typ: 'text', pflicht: true };
  const ziel = await lege('/api/typen', { name: 'Motorrad', schluessel: 'rauchtest_motorrad', titelVorlage: '{name}', felder: [name] });
  const typ = async (n) =>
    lege('/api/typen', {
      name: n,
      titelVorlage: '{name}',
      felder: [name, { key: 'fahrzeug', label: 'Fahrzeug', typ: 'referenz', zielTypen: [ziel.id] }],
    });
  const beleg = await typ('Werkstattbeleg');
  const schutzbrief = await typ('Schutzbrief');
  for (const n of ['Gutachten', 'Hauptuntersuchung', 'Fahrzeugbescheid', 'Rückruf', 'Fahrzeugpapiere']) await typ(n);
  const motorrad = await lege('/api/mappen', { typId: ziel.id, werte: { name: 'Beispielrad 700' } });
  for (let i = 1; i <= 12; i++)
    await lege('/api/mappen', { typId: beleg.id, werte: { name: `Inspektion ${2014 + i}`, fahrzeug: motorrad.id } });
  await lege('/api/mappen', { typId: schutzbrief.id, werte: { name: 'Schutzbrief – Musterclub', fahrzeug: motorrad.id } });
  return (fahrzeugDaten = { pfad: `/ablage/${ziel.id}/${motorrad.id}`, motorrad });
}

/** Die Mappe mit offenem Register „Verknüpfungen“; gibt die Fläche des Registers zurück. */
async function oeffneVerknuepfungen(s) {
  const { pfad } = await fahrzeug();
  await s.goto(BASIS + pfad);
  await s.getByRole('tab', { name: /^Verknüpfungen/ }).click();
  await s.getByRole('heading', { name: 'Noch nicht gefüllt' }).waitFor();
  return s.getByRole('tabpanel', { name: /^Verknüpfungen/ });
}

rauchtest('Register „Verknüpfungen“: Gefülltes oben, Leeres als Knöpfe, „Mehr anzeigen“, klappen (#2653)', { als: LENA }, async (s) => {
  const flaeche = await oeffneVerknuepfungen(s);
  // Die Gruppe mit dem neuesten Eintrag zuerst, je Gruppe höchstens zehn.
  const koepfe = flaeche.locator('button[data-aufklapper]');
  assert.deepEqual(await koepfe.allTextContents(), ['Schutzbrief 1', 'Werkstattbeleg 12']);
  const belege = flaeche.getByRole('link', { name: /^Inspektion/ });
  assert.equal(await belege.count(), 10);
  assert.equal(await belege.first().textContent(), 'Inspektion 2026', 'neueste zuerst');
  await flaeche.getByRole('button', { name: 'Mehr anzeigen (2)' }).click();
  await flaeche.getByRole('link', { name: 'Inspektion 2015' }).waitFor();
  assert.equal(await belege.count(), 12);
  assert.equal(await flaeche.getByRole('button', { name: /^Mehr anzeigen/ }).count(), 0);
  await koepfe.nth(1).click();
  assert.equal(await belege.first().isVisible(), false, 'zugeklappt');
  // Leere Mappentypen: ohne Aufklappen sichtbar, der Klick legt schon verknüpft an.
  const neu = flaeche.getByRole('link', { name: '+ Gutachten', exact: true });
  await neu.click();
  await s.getByRole('link', { name: 'Beispielrad 700' }).first().waitFor();
  assert.match(new URL(s.url()).search, /verweis=fahrzeug/);
});

rauchtest('Handy: Register „Verknüpfungen“ ohne waagerechtes Rollen, axe (#2653)', { handy: true, als: LENA }, async (s) => {
  const flaeche = await oeffneVerknuepfungen(s);
  await flaeche.getByRole('link', { name: '+ Gutachten', exact: true }).waitFor();
  assert.deepEqual(await tippflaechenPruefen(s, ['[role="tabpanel"]']), [], 'Zu kleine Tippflächen');
  assert.deepEqual(await axePruefen(s, ['[role="tabpanel"]']), [], 'axe meldet Verstöße im Register');
  await keineWaagerechteRolle(s);
});

/* ---------- #2655: Felder je nach Mappe anders ---------- */

rauchtest(
  'Feld heißt je nach Mappe anders: Editor behält es, Formular wechselt sofort, Pflicht beim Speichern (#2655)',
  { als: LENA },
  async (s) => {
    const cookie = await sitzung(LENA);
    await api('POST', '/api/konto/verwaltung', { cookie, body: { passwort: LENA.passwort } });
    const typ = (
      await api('POST', '/api/typen', {
        cookie,
        body: {
          name: 'Probevertrag',
          titelVorlage: '{name}',
          felder: [
            { key: 'name', label: 'Name', typ: 'text' },
            { key: 'art', label: 'Art', typ: 'auswahl', optionen: ['Miete', 'Strom'] },
            { key: 'anbieter', label: 'Anbieter', typ: 'text' },
          ],
          register: [
            {
              key: 'a',
              name: 'Angaben',
              art: 'felder',
              felder: ['name', 'art', 'anbieter'],
              abschnitte: [{ vor: 'anbieter', titel: 'Weitere', eingeklappt: true }],
            },
          ],
        },
      })
    ).daten;
    // Im Editor anlegen: Bedingung „Art ist einer von Miete“, anderer Name, ganz oben, Pflicht.
    await s.goto(BASIS + '/ablage/start');
    await verwalten(s);
    await s.goto(`${BASIS}/werkbank/typen/${typ.id}#felder`);
    const bearbeitung = s.getByRole('region', { name: 'Bearbeitung' });
    await bearbeitung.locator('button.feldkopfknopf', { hasText: 'Anbieter' }).click();
    await bearbeitung.getByRole('button', { name: '+ Anderer Name oder Platz' }).click();
    const eintrag = bearbeitung.getByRole('group', { name: 'Eintrag 1 für Anbieter' });
    await eintrag.getByRole('button', { name: '+ Bedingung' }).click();
    await eintrag.getByRole('combobox', { name: 'Bedingung', exact: true }).selectOption('feld:art');
    await eintrag.getByRole('checkbox', { name: 'Miete' }).check();
    await eintrag.getByRole('textbox', { name: /^Heißt dann/ }).fill('Vermieter');
    await eintrag.getByRole('combobox', { name: 'Platz im Formular' }).selectOption('1');
    await eintrag.getByRole('checkbox', { name: 'Dann ein Pflichtfeld' }).check();
    assert.deepEqual(await axePruefen(s, ['[data-anker="mappentyp.abweichungen"]']), []);
    await bearbeitung.getByText('heißt auch „Vermieter“').waitFor();
    // Der Satz steht schon vor dem Speichern da – erst die Meldung sagt, dass der Server es hat.
    await bearbeitung.getByRole('button', { name: 'Mappentyp speichern' }).click();
    await bearbeitung.getByText('Mappentyp gespeichert.').waitFor();
    const gespeichert = (await api('GET', '/api/typen', { cookie })).daten.find((x) => x.id === typ.id).felder[2];
    assert.deepEqual(
      [gespeichert.label, gespeichert.abweichungen[0].label, gespeichert.abweichungen[0].oben],
      ['Anbieter', 'Vermieter', 1],
    );
    // In der Mappe: Mit „Miete“ steht der Vermieter sofort oben und ist Pflicht, mit „Strom“ heißt das Feld wieder Anbieter.
    await s.goto(`${BASIS}/ablage/${typ.id}/neu`);
    const vermieter = s.getByRole('textbox', { name: 'Vermieter' });
    const name = s.getByRole('textbox', { name: /^Name/ });
    await name.fill('Probe');
    assert.equal(await vermieter.count(), 0);
    const art = s.getByRole('combobox', { name: /^Art/ });
    await art.selectOption('Miete');
    await vermieter.waitFor();
    assert.ok((await vermieter.boundingBox()).x < (await name.boundingBox()).x, 'Vermieter steht vor Name');
    await s.getByRole('button', { name: 'Mappe speichern' }).click();
    await s.getByText('Pflichtfeld – bitte ausfüllen.').first().waitFor();
    await art.selectOption('Strom');
    await vermieter.waitFor({ state: 'detached' });
    await art.selectOption('Miete');
    await vermieter.fill('Muster');
    await s.getByRole('button', { name: 'Mappe speichern' }).click();
    await s.getByRole('heading', { name: 'Probe', exact: true }).waitFor();
  },
);
