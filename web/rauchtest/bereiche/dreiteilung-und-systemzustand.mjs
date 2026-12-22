// Reihenfolge im Gesamtlauf (#1775): 150
/**
 * Rauchtests: Dreiteilung fest im Fenster (#1063), Werte vorschlagen, Systemzustand (mit automatisch verkleinern, #1190),
 * Passkey, API-Schlüssel nach neuem Passwort, Ansichten-Baum, Debug- und Wartungsmodus im Systemzustand (#1528, #1549).
 * Allein starten (frisch gestartetes Ablago, siehe rauchtest.mjs): node web/rauchtest/bereiche/dreiteilung-und-systemzustand.mjs [fehlerordner] [musterordner]
 */
import assert from 'node:assert/strict';
import '../einrichtung.mjs';
import { api, BASIS, daten, JONAS, LENA, rauchtest, sitzung, verwalten } from '../hilfen.mjs';
import { axePruefen } from '../muster.mjs';

/* ---------- Dreiteilung fest im Fenster (#1063) ---------- */

/**
 * Die Dreiteilung steht fest im Fenster (#1063): Nur die Spalten rollen, nie die Seite unter ihnen. Rollt die rechte
 * Spalte ans Ende; dann ist die Seite genau so hoch wie das Fenster. Die rechte Spalte muss dafür länger sein als ihr
 * Platz – sonst prüft der Test nichts.
 */
async function dreiteilungSteht(s, wo) {
  const r = await s.evaluate(() => {
    const rechts = document.querySelector('.drei .spalte.mappe');
    rechts.scrollTop = rechts.scrollHeight;
    return { seite: document.scrollingElement.scrollHeight, fenster: innerHeight, spalte: rechts.scrollHeight, platz: rechts.clientHeight };
  });
  assert.ok(
    r.spalte > r.platz + 50,
    `${wo}: Die rechte Spalte ist nicht länger als ihr Platz (${r.spalte} / ${r.platz} px) – der Test prüft so nichts`,
  );
  assert.equal(r.seite, r.fenster, `${wo}: Die Seite rollt unter der Dreiteilung weiter (Seite ${r.seite} px, Fenster ${r.fenster} px)`);
}

rauchtest(
  'Ablage und Werkbank: Die Seite rollt nicht unter der Dreiteilung, versteckte Beschriftungen bleiben lesbar (#1063)',
  { als: LENA },
  async (s) => {
    // 560 statt 640 px (#1590): Die Spalten reichen jetzt bis unten (76 px mehr Platz) – die Mappe soll weiter länger sein.
    await s.setViewportSize({ width: 1366, height: 560 });
    const mappeOeffnen = async () => {
      await s.goto(BASIS + '/ablage/start');
      await s
        .getByRole('complementary', { name: 'Ansichten' })
        .getByRole('link', { name: /^Vertrag \d/ })
        .click();
      await s
        .getByRole('region', { name: 'Mappen' })
        .getByRole('link', { name: /Stromvertrag Haus/ })
        .first()
        .click();
      await s.getByRole('region', { name: 'Mappe' }).getByRole('button', { name: 'Mappe speichern' }).waitFor();
      await s.waitForLoadState('networkidle');
    };
    // Ablage: eine Mappe rechts, ohne und mit Verwaltungsmodus (roter Balken oben).
    await mappeOeffnen();
    await dreiteilungSteht(s, 'Ablage → Mappe');
    await verwalten(s);
    await mappeOeffnen();
    await s.getByRole('region', { name: 'Du verwaltest gerade Ablago.' }).waitFor();
    await dreiteilungSteht(s, 'Ablage → Mappe im Verwaltungsmodus');
    // Werkbank → Automatisierungen: In „Ausprobieren“ steht die versteckte Beschriftung „Mappe suchen …“.
    await s.goto(BASIS + '/werkbank/automatisierungen');
    await s
      .getByRole('region', { name: 'Elemente' })
      .getByRole('link', { name: /Rauchtest Vertrag angelegt/ })
      .click();
    const bearbeitung = s.getByRole('region', { name: 'Bearbeitung' });
    // „Ausprobieren“ ist ein Bereich (#1000): über die Sprungleiste aufklappen.
    await bearbeitung
      .getByRole('navigation', { name: 'Bereiche der Automatisierung' })
      .getByRole('button', { name: 'Ausprobieren' })
      .click();
    const suche = bearbeitung.getByRole('combobox', { name: 'Mappe suchen …' });
    await suche.waitFor();
    await s.waitForLoadState('networkidle');
    await dreiteilungSteht(s, 'Werkbank → Automatisierung');
    // Gegenprobe: Die Beschriftungen bleiben unsichtbar, aber im Barrierefreiheitsbaum – auch die der Marke oben.
    const beschriftung = bearbeitung.locator('label[for="ausprobieren-mappe"]');
    const kasten = await beschriftung.boundingBox();
    assert.ok(
      kasten && kasten.width <= 1 && kasten.height <= 1,
      `Die Beschriftung „Mappe suchen …“ ist zu sehen (${JSON.stringify(kasten)})`,
    );
    assert.equal(await suche.count(), 1, 'Das Suchfeld ist über seine versteckte Beschriftung zu finden');
    await s
      .getByRole('banner')
      .getByRole('link', { name: /– Startseite$/ })
      .waitFor();
  },
);

// #1037: Beim Auswählen übernehmen – Vorschläge nur in leere Felder, markiert; eine andere Wahl ersetzt nur Unberührtes.
rauchtest('Werte aus der gewählten Mappe vorschlagen (#1037)', { als: LENA }, async (s) => {
  const { abo } = daten.vorbelegen;
  await s.goto(BASIS + `/ablage/${abo.id}/neu`);
  const mappe = s.getByRole('region', { name: 'Mappe' });
  await mappe.getByRole('heading', { name: 'Neue Mappe', level: 1 }).waitFor();
  await mappe.getByRole('textbox', { name: 'Bezeichnung', exact: true }).fill('Handy Lena');
  const tarifart = mappe.locator('[data-anker="mappe.feld:tarifart"]');
  await tarifart.getByRole('combobox').fill('Mobil');
  await tarifart.getByRole('option', { name: 'Mobilfunk' }).click();
  const notiz = mappe.locator('[data-anker="mappe.feld:notiz"]');
  const frist = mappe.locator('[data-anker="mappe.feld:frist"]');
  await notiz.getByText('vorgeschlagen aus Tarifart Mobilfunk').waitFor();
  await frist.getByText('vorgeschlagen aus Tarifart Mobilfunk').waitFor();
  assert.equal(await notiz.getByRole('textbox').inputValue(), 'Rufnummer mitnehmen');
  // Selbst geändert: bleibt, auch wenn eine andere Tarifart kommt; die unberührte Frist wechselt.
  await notiz.getByRole('textbox').fill('Vertrag läuft über Jonas');
  await notiz.getByText('vorgeschlagen aus Tarifart Mobilfunk').waitFor({ state: 'detached' });
  await tarifart.getByRole('button', { name: 'Tarifart entfernen' }).click();
  await tarifart.getByRole('combobox').fill('Strom');
  await tarifart.getByRole('option', { name: 'Strom', exact: true }).click();
  await frist.getByText('vorgeschlagen aus Tarifart Strom').waitFor();
  assert.equal(await notiz.getByRole('textbox').inputValue(), 'Vertrag läuft über Jonas');
  await mappe.getByRole('button', { name: 'Mappe speichern' }).click();
  await s.waitForURL(new RegExp(`/ablage/${abo.id}/[0-9a-f-]{36}$`));
  const id = s.url().split('/').pop();
  const gespeichert = (await api('GET', `/api/mappen/${id}`, { cookie: await sitzung(LENA) })).daten.mappe.werte;
  assert.deepEqual([gespeichert.frist, gespeichert.notiz], [{ anzahl: 2, einheit: 'wochen' }, 'Vertrag läuft über Jonas']);
});

// Externe Dienste und KI-Kosten (#565): Systemzustand zeigt beide Abschnitte; Zeitraum umschalten, Monatsbudget mit harter
// Grenze speichern und wieder leeren (ohne KI-Paket ohne Wirkung).
rauchtest(
  'Systemzustand: Externe Dienste und KI-Kosten, Monatsbudget speichern (#565)',
  { als: LENA, erwartet: [{ status: 409, pfad: /^\/api\/wiederherstellung\/sicherungen$/ }] },
  async (s) => {
    await s.goto(BASIS + '/ablage/start');
    await verwalten(s);
    await s.goto(BASIS + '/werkbank/systemzustand');
    const extern = s.locator('#externe-dienste');
    await extern.getByRole('heading', { name: 'Externe Dienste' }).waitFor();
    await extern.getByRole('button', { name: 'Letzte Stunde' }).click();
    await extern
      .getByText(/In der letzten Stunde hat Ablago keinen externen Dienst aufgerufen|Aufrufe/)
      .first()
      .waitFor();
    await s.locator('#ki-kosten').getByRole('heading', { name: 'KI-Kosten und Budget' }).waitFor();
    // Preise und Budget stellt man seit #1603 unter Einstellungen → Grenzen und Warnungen ein; der Systemzustand verweist hin.
    await s.locator('#ki-kosten-stand').getByRole('link', { name: 'Unter Grenzen und Warnungen ändern' }).click();
    await s.waitForURL(/\/werkbank\/grenzen#ki-kosten$/);
    const kosten = s.locator('#ki-kosten');
    await kosten.getByRole('heading', { name: 'Preise und Budget' }).waitFor();
    await kosten.getByLabel(/^Monatsbudget/).fill('20');
    await kosten.getByLabel(/^Harte Grenze/).check();
    // Eine Speicherleiste für die ganze Seite (#1290): unten „Grenzen und Warnungen speichern“.
    const leiste = s.getByRole('button', { name: 'Grenzen und Warnungen speichern' });
    assert.equal(await leiste.count(), 1, 'genau eine Speicherleiste auf Grenzen und Warnungen');
    await leiste.click();
    await kosten.getByText('Gespeichert.', { exact: true }).first().waitFor();
    assert.equal(await kosten.getByLabel(/^Monatsbudget/).inputValue(), '20');
    assert.ok(await kosten.getByLabel(/^Harte Grenze/).isChecked());
    await kosten.getByLabel(/^Monatsbudget/).fill('');
    await leiste.click();
    await s.waitForFunction(
      () => document.querySelector('#ki-kosten-budget')?.value === '' && !document.querySelector('#ki-kosten-hart')?.checked,
    );
  },
);

// Benutzer von Ablago (#1466): Der Systemzustand nennt Benutzer und Gruppe unter „Laufzeit“; die Herkunft („wie der
// Datenordner“, „Vorgabe“, „aus PUID/PGID“) und Änderungen kommen nur aus dem Start-Skript des Images – hier ohne.
rauchtest(
  'Systemzustand: Benutzer und Gruppe von Ablago unter Laufzeit (#1466)',
  { als: LENA, erwartet: [{ status: 409, pfad: /^\/api\/wiederherstellung\/sicherungen$/ }] },
  async (s) => {
    await s.goto(BASIS + '/ablage/start');
    await verwalten(s);
    await s.goto(BASIS + '/werkbank/systemzustand');
    const installiert = s.locator('#installiert');
    await installiert.getByText('Benutzer von Ablago', { exact: true }).waitFor();
    for (const name of ['Benutzer von Ablago', 'Gruppe von Ablago']) {
      const wert = await installiert.locator('dt', { hasText: name }).locator('xpath=following-sibling::dd[1]').innerText();
      assert.match(wert, /^\d+$/, `${name}: Zahl ohne Herkunft außerhalb des Images (${wert})`);
    }
  },
);

// Debug-Modus (#1528) und Wartungsmodus (#1549): Der Schalter in der Werkbank gilt 24 Stunden; der Systemzustand nennt
// unter den Einstellungen, ob Debug aktiv ist, woher und bis wann, und die Zeile zum Wartungsmodus.
rauchtest(
  'Systemzustand: Debug-Modus mit Quelle und Ende, Zeile zum Wartungsmodus (#1528, #1549)',
  { als: LENA, erwartet: [{ status: 409, pfad: /^\/api\/wiederherstellung\/sicherungen$/ }] },
  async (s) => {
    await s.goto(BASIS + '/ablage/start');
    await verwalten(s);
    await s.goto(BASIS + '/werkbank/protokoll');
    await s.getByRole('button', { name: 'Für 24 Stunden einschalten' }).click();
    await s.getByText('Eingeschaltet hier in der Werkbank – gilt für alle Prozesse, auch nach einem Neustart.').waitFor();
    await s.goto(BASIS + '/werkbank/systemzustand');
    const wert = (name) => s.locator('dt', { hasText: name }).first().locator('xpath=following-sibling::dd[1]');
    await wert('Debug-Modus').waitFor();
    assert.match(await wert('Debug-Modus').innerText(), /^aktiv bis .+ \(Schalter in der Werkbank\)$/);
    assert.equal(await wert('Wartungsmodus').innerText(), 'aus');
    await s.goto(BASIS + '/werkbank/protokoll');
    await s.getByRole('button', { name: 'Ausschalten', exact: true }).click();
    await s.getByRole('button', { name: 'Für 24 Stunden einschalten' }).waitFor();
  },
);

// Protokoll filtern (#2317, #2318): Module mit Einträgen oben, die übrigen in „Ohne Einträge“, tippen sucht; „Nur
// Sicherheit“ zeigt den Beginn des Verwaltungsmodus als Info.
rauchtest(
  'Protokoll: Modul über das Auswahlfeld mit Suche, „Ohne Einträge“ darunter, „Nur Sicherheit“ (#2317, #2318)',
  { als: LENA },
  async (s) => {
    await s.goto(BASIS + '/ablage/start');
    await verwalten(s);
    await s.goto(BASIS + '/werkbank/protokoll');
    const feld = s.getByRole('combobox', { name: 'Modul: Alle Module' });
    await feld.click();
    const liste = s.getByRole('listbox');
    await liste.getByText('Ohne Einträge', { exact: true }).waitFor();
    const text = await liste.innerText();
    assert.ok(text.indexOf('Benutzerkonten und Anmeldung') < text.search(/Ohne Einträge/i), 'Module mit Einträgen stehen oben');
    assert.ok(!text.includes('keine Einträge)'), 'kein Zusatz hinter den Namen');
    await feld.fill('benutzerk');
    await liste.getByRole('option', { name: 'Benutzerkonten und Anmeldung' }).click();
    await s.getByRole('combobox', { name: 'Modul: Benutzerkonten und Anmeldung' }).waitFor();
    await s.getByRole('checkbox', { name: 'Nur Sicherheit' }).check();
    await s.getByText('Verwaltungsmodus begonnen').first().waitFor();
    const antwort = await s.evaluate(() =>
      fetch('/api/werkbank/protokoll?stufe=trace&modul=konto&sicherheit=ja', { headers: { 'x-dms': '1' } }).then((r) => r.json()),
    );
    assert.ok(antwort.eintraege.length > 0 && antwort.eintraege.every((e) => e.daten?.sicherheit === true), 'nur „Sicherheit“');
    assert.equal(antwort.eintraege.find((e) => e.text === 'Verwaltungsmodus begonnen')?.stufe, 'info');
  },
);

// Dokumentwerkzeuge (#1449): Der Systemzustand nennt unter „Laufzeit“, ob sie getrennt laufen und mit welcher
// Speichergrenze. Außerhalb eines Containers (wie hier) laufen sie unter dem Benutzer von Ablago – ohne Warnung, die
// gilt nur im Container.
rauchtest(
  'Systemzustand: Dokumentwerkzeuge getrennt oder nicht, mit Speichergrenze (#1449)',
  { als: LENA, erwartet: [{ status: 409, pfad: /^\/api\/wiederherstellung\/sicherungen$/ }] },
  async (s) => {
    await s.goto(BASIS + '/ablage/start');
    await verwalten(s);
    await s.goto(BASIS + '/werkbank/systemzustand');
    const installiert = s.locator('#installiert');
    await installiert.getByText('Dokumentwerkzeuge', { exact: true }).waitFor();
    const wert = await installiert.locator('dt', { hasText: 'Dokumentwerkzeuge' }).locator('xpath=following-sibling::dd[1]').innerText();
    assert.match(wert, /^(getrennt|ohne eigenen Benutzer), (Speichergrenze \d+ MB|ohne Speichergrenze)$/, wert);
    const container = await s.evaluate(() =>
      fetch('/api/werkbank/system', { headers: { 'x-dms': '1' } }).then(async (r) => (await r.json()).laufzeit.container),
    );
    assert.equal(await s.locator('#werkzeuge-getrennt').count(), container && /^ohne/.test(wert) ? 1 : 0, 'Warnung nur im Container');
  },
);

// #1190, #1570: „Neue PDFs automatisch verkleinern“ stand beim Speicherplatz im Systemzustand und steht seit #1570 bei
// „PDF bearbeiten“ unter Pakete → Von Ablago mitgeliefert; alte Links auf beide Stellen führen dorthin.
rauchtest(
  'Werkbank: Neue PDFs automatisch verkleinern bei „PDF bearbeiten“, alte Links leiten um (#1190, #1570)',
  { als: LENA, erwartet: [{ status: 409, pfad: /^\/api\/wiederherstellung\/sicherungen$/ }] },
  async (s) => {
    await s.goto(BASIS + '/ablage/start');
    await verwalten(s);
    await s.goto(BASIS + '/werkbank/systemzustand');
    await s.locator('#verkleinern').waitFor();
    assert.equal(await s.locator('#automatisch-verkleinern').count(), 0, 'nicht mehr im Systemzustand');
    for (const alt of ['/werkbank/texterkennung#automatisch-verkleinern', '/werkbank/systemzustand#automatisch-verkleinern']) {
      await s.goto(BASIS + alt);
      await s.waitForURL(/\/werkbank\/pakete\/ablago\.pdf#automatisch-verkleinern$/);
      const form = s.locator('#automatisch-verkleinern');
      await form.getByRole('heading', { name: /Neue PDFs automatisch verkleinern/ }).waitFor();
      await form
        .getByRole('switch', { name: /verkleinern/i })
        .first()
        .waitFor();
    }
    await s.getByRole('heading', { name: /^PDF bearbeiten/, level: 1 }).waitFor();
  },
);

// Passkeys (#811): Chromium mit einem virtuellen Authenticator (DevTools-Protokoll, Fingerabdruck „ja“). Lena fügt in Mein
// Konto → Sicherheit einen Passkey hinzu, meldet sich ab und mit dem Passkey wieder an (ohne E-Mail-Adresse) und entfernt
// ihn – die Anmeldung mit Passkey ist frisch, also ohne erneute Abfrage. Am Ende ist kein Passkey mehr da.
rauchtest('Passkey: hinzufügen, damit anmelden, entfernen (#811)', { als: LENA }, async (s, k) => {
  const cdp = await k.newCDPSession(s);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  await s.goto(BASIS + '/profil/sicherheit/passkeys');
  const blatt = s.locator('#passkeys');
  await blatt.getByRole('heading', { name: 'Passkeys' }).waitFor();
  await blatt.getByRole('button', { name: 'Passkey hinzufügen' }).click();
  await blatt.getByLabel('Name').fill('Rauchtest-Laptop');
  await blatt.getByRole('button', { name: 'Weiter' }).click();
  await blatt.getByText(/„Rauchtest-Laptop“ ist hinzugefügt/).waitFor();
  await blatt.getByText('Rauchtest-Laptop', { exact: true }).waitFor();
  // Abmelden, dann mit dem Passkey wieder hinein.
  await k.clearCookies();
  await s.goto(BASIS + '/');
  await s.getByRole('heading', { name: 'Anmelden' }).waitFor();
  await s.getByRole('button', { name: 'Mit Passkey anmelden' }).click();
  await s.getByRole('heading', { name: 'Guten Tag, Lena', level: 1 }).waitFor();
  await s.goto(BASIS + '/profil/sicherheit/passkeys');
  await blatt.getByText(/zuletzt benutzt am/).waitFor();
  await blatt.getByRole('button', { name: 'Entfernen' }).click();
  await s.getByRole('alertdialog', { name: '„Rauchtest-Laptop“ entfernen?' }).getByRole('button', { name: 'Entfernen' }).click();
  await blatt.getByText('Rauchtest-Laptop', { exact: true }).waitFor({ state: 'detached' });
});

// API-Schlüssel (#1352): Jonas (eben angemeldet, also ohne erneute Abfrage) erzeugt einen Schlüssel „nur lesen“ mit
// „Passwörter lesen“ und ändert sein Passwort. Danach zeigt Ablago seine Schlüssel – dieser ist vorausgewählt – und
// löscht ihn nach der Rückfrage. Zum Schluss bekommt Jonas sein bisheriges Passwort zurück.
rauchtest('Mein Konto: API-Schlüssel nach neuem Passwort löschen (#1352)', { als: JONAS }, async (s) => {
  // Seit #1826 stehen die Schlüssel unter Schnittstellen, das Passwort unter Sicherheit.
  await s.goto(BASIS + '/profil/schnittstellen/api-schluessel');
  await s.getByText('+ Neuer Schlüssel').click();
  const formular = s.locator('form.schluesselformular').last();
  await formular.getByLabel('Name').fill('Rauchtest-Skript');
  await formular.getByLabel('Passwörter lesen').check();
  await formular.getByRole('button', { name: 'Erzeugen' }).click();
  await s.getByRole('button', { name: 'Habe ihn gesichert' }).click();
  await s.locator('.sitzungsliste').getByText('Rauchtest-Skript', { exact: true }).waitFor();
  await s.goto(BASIS + '/profil/sicherheit/passwort');
  const passwort = s.locator('form.blatt').filter({ has: s.getByRole('heading', { name: 'Passwort', exact: true }) });
  const aendern = async (alt, neu) => {
    await passwort.getByLabel('Aktuelles Passwort').fill(alt);
    await passwort.getByLabel('Neues Passwort', { exact: true }).fill(neu);
    await passwort.getByLabel('Neues Passwort wiederholen').fill(neu);
    await passwort.getByRole('button', { name: 'Passwort ändern' }).click();
    await passwort.getByText('Passwort geändert. Alle anderen Anmeldungen wurden beendet.').waitFor();
  };
  const neu = 'rauchtest-passwort-neu-2';
  await aendern(JONAS.passwort, neu);
  try {
    const pruefen = s.getByRole('group', { name: 'Deine API-Schlüssel' });
    assert.equal(await pruefen.getByRole('checkbox', { name: /^Rauchtest-Skript/ }).isChecked(), true, 'mit Passwörtern vorausgewählt');
    await pruefen.getByRole('button', { name: 'Ausgewählte löschen' }).click();
    await s.getByRole('alertdialog').getByRole('button', { name: 'Löschen' }).click();
    await passwort.getByText('1 Schlüssel gelöscht.').waitFor();
    // Unter Schnittstellen → API-Schlüssel ist der Schlüssel danach weg.
    await s.goto(BASIS + '/profil/schnittstellen/api-schluessel');
    await s.getByRole('heading', { name: 'API-Schlüssel' }).waitFor();
    await s.locator('.sitzungsliste').getByText('Rauchtest-Skript', { exact: true }).waitFor({ state: 'detached' });
    await s.goto(BASIS + '/profil/sicherheit/passwort');
  } finally {
    await aendern(neu, JONAS.passwort);
  }
});

// Baum der Ansichten ohne Neuladen (#888): Eine für alle gesperrte Ansicht (R entzogen) sieht Lena nur im
// Verwaltungsmodus. Beginnen und Beenden des Modus und Änderungen an Ansichten aus einer anderen Sitzung zeigt der Baum
// sofort bzw. nach dem nächsten Nachfragen (#919) – ohne F5. Ein Link auf einen Mappentyp zeigt „Alle Mappen: …“.
rauchtest('Ansichten: Baum ohne Neuladen nach Verwaltungsmodus und Änderungen (#888)', { als: LENA }, async (s) => {
  const verwaltung = await sitzung(LENA);
  await api('POST', '/api/konto/verwaltung', { cookie: verwaltung, body: { passwort: LENA.passwort } });
  const vertrag = (await api('GET', '/api/typen', { cookie: verwaltung })).daten.find((x) => x.name === 'Vertrag');
  const gesperrt = { grund: { R: false, C: false, E: false }, regeln: [] };
  const sicht = (
    await api('POST', '/api/sichten/definitionen', {
      cookie: verwaltung,
      body: { name: 'Rauchtest gesperrt', typen: [vertrag.id], berechtigungen: gesperrt },
    })
  ).daten;
  try {
    const baum = s.getByRole('complementary', { name: 'Ansichten' });
    const eintrag = (name) => baum.getByRole('link', { name: new RegExp(`^${name}`) });
    await s.goto(BASIS + '/ablage/start');
    await eintrag('Vertrag').first().waitFor();
    assert.equal(await eintrag('Rauchtest gesperrt').count(), 0, 'gesperrte Ansicht ohne Verwaltungsmodus nicht im Baum');
    // Im Verwaltungsmodus erscheint sie, nach „Verwaltung beenden“ ist sie wieder weg – ohne Neuladen.
    await verwalten(s);
    await s.getByRole('navigation', { name: 'Bereiche' }).getByRole('link', { name: 'Ablage' }).click();
    await eintrag('Rauchtest gesperrt').waitFor();
    await s.getByRole('button', { name: 'Verwaltung beenden' }).click();
    await s.getByRole('region', { name: 'Du verwaltest gerade Ablago.' }).waitFor({ state: 'detached' });
    await eintrag('Rauchtest gesperrt').waitFor({ state: 'detached' });
    // #1948: Der Reiter „Werkbank“ bleibt stehen und wirkt wie „Ablago verwalten“ – danach wieder beenden.
    const reiter = s.getByRole('navigation', { name: 'Bereiche' }).getByRole('link', { name: 'Werkbank' });
    await reiter.click();
    const balken = s.getByRole('region', { name: 'Du verwaltest gerade Ablago.' });
    const dialog = s.getByRole('dialog');
    await balken.or(dialog).first().waitFor();
    if (await dialog.isVisible()) {
      const passwort = dialog.getByLabel('Passwort');
      if (await passwort.count()) await passwort.fill(LENA.passwort);
      await dialog.locator('button[type="submit"]').click();
    }
    await balken.waitFor();
    assert.ok(new URL(s.url()).pathname.startsWith('/werkbank'), 'Reiter führt in die Werkbank');
    assert.equal(new URL(s.url()).searchParams.has('verwalten'), false, '?verwalten fällt aus der Adresse');
    await s.getByRole('button', { name: 'Verwaltung beenden' }).click();
    await balken.waitFor({ state: 'detached' });
    await reiter.waitFor();
    // Eine andere Sitzung gibt die Ansicht frei und benennt sie um: Der Baum holt den neuen Stand selbst.
    await api('PUT', `/api/sichten/definitionen/${sicht.id}`, {
      cookie: verwaltung,
      body: { name: 'Rauchtest offen', typen: [vertrag.id], berechtigungen: { grund: { R: true, C: true, E: true }, regeln: [] } },
    });
    await eintrag('Rauchtest offen').waitFor({ timeout: 40_000 });
    // Ist die Ansicht des Mappentyps (gleiche Id) gesperrt, zeigt ein Link auf den Mappentyp – wie nach einem Klick auf
    // eine Erwähnung – klar die Liste des Mappentyps, nicht die gesperrte Ansicht.
    const typSicht = (await api('GET', '/api/sichten/definitionen', { cookie: verwaltung })).daten.find((x) => x.id === vertrag.id);
    await api('PUT', `/api/sichten/definitionen/${vertrag.id}`, {
      cookie: verwaltung,
      body: { ...typSicht, name: 'Rauchtest Verträge gesperrt', berechtigungen: gesperrt },
    });
    try {
      await s.goto(BASIS + `/ablage/${vertrag.id}`);
      const liste = s.getByRole('region', { name: 'Mappen' });
      await liste.getByRole('heading', { name: /^Alle Mappen: Vertrag/, level: 1 }).waitFor();
      await liste
        .getByRole('link', { name: /Stromvertrag Haus/ })
        .first()
        .waitFor();
      assert.equal(await s.getByText('Rauchtest Verträge gesperrt').count(), 0, 'kein Name der gesperrten Ansicht');
    } finally {
      await api('PUT', `/api/sichten/definitionen/${vertrag.id}`, { cookie: verwaltung, body: typSicht });
    }
  } finally {
    await api('DELETE', `/api/sichten/definitionen/${sicht.id}`, { cookie: verwaltung });
  }
});

// #1627: Die Kosten-Tabellen rollen am Handy waagerecht und sind wie „Kennzahlen“ (#1619) mit der Tastatur erreichbar.
// Kosten fallen im Rauchtest nicht an (kein KI-Paket); die Antwort bekommt deshalb Zeilen wie aus einem Monat mit KI.
rauchtest(
  'Handy: Kosten-Tabellen unter Externe Dienste per Tastatur erreichbar, axe ohne Befund (#1627)',
  { als: LENA, handy: true, erwartet: [{ status: 409, pfad: /^\/api\/wiederherstellung\/sicherungen$/ }] },
  async (s) => {
    const zeile = (schluessel, kosten) => ({ schluessel, anzahl: 12, fehler: 1, ms: 5400, tokenEin: 18_000, tokenAus: 2_400, kosten });
    await s.route('**/api/werkbank/system/extern/kosten*', async (r) => {
      if (r.request().method() !== 'GET') return r.continue();
      const echt = await (await r.fetch()).json();
      const teuer = {
        id: 1,
        zeit: new Date().toISOString(),
        dienst: 'ki',
        paket: 'ki-assistent',
        funktion: 'fragen',
        benutzerId: null,
        ersteMs: 900,
        ms: 5400,
        hin: 2_000,
        zurueck: 8_000,
        ergebnis: 'ok',
        tokenEin: 18_000,
        tokenAus: 2_400,
        kosten: 0.42,
      };
      await r.fulfill({
        json: {
          ...echt,
          gesamt: zeile('gesamt', 0.42),
          jePaket: [zeile('ki-assistent', 0.42)],
          jePerson: [zeile(null, 0.42)],
          jeFunktion: [zeile('fragen', 0.42)],
          teuerste: [teuer],
        },
      });
    });
    await s.goto(BASIS + '/ablage/start');
    await verwalten(s);
    await s.goto(BASIS + '/werkbank/systemzustand');
    const kosten = s.locator('#ki-kosten');
    await kosten.getByRole('heading', { name: 'KI-Kosten und Budget' }).waitFor();
    const rahmen = kosten.locator('.tabellenrahmen');
    await rahmen.nth(3).waitFor();
    const namen = await rahmen.evaluateAll((l) =>
      l.map((e) => [e.getAttribute('tabindex'), e.getAttribute('role'), e.getAttribute('aria-label')]),
    );
    assert.deepEqual(namen, [
      ['0', 'region', 'Je Paket'],
      ['0', 'region', 'Je Person'],
      ['0', 'region', 'Je Funktion'],
      ['0', 'region', 'Teuerste Abfragen'],
    ]);
    // Mit der Tastatur: Der Fokus erreicht jede Tabelle; die breiteste („Teuerste Abfragen“) rollt am Handy waagerecht.
    const teuerste = s.getByRole('region', { name: 'Teuerste Abfragen' });
    await teuerste.focus();
    assert.ok(await teuerste.evaluate((e) => e.scrollWidth > e.clientWidth), 'rollt am Handy waagerecht');
    await s.keyboard.press('ArrowRight');
    await s.waitForFunction(() => document.activeElement?.scrollLeft > 0);
    assert.deepEqual(await axePruefen(s, ['#ki-kosten']), []);
  },
);
