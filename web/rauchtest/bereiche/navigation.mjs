// Reihenfolge im Gesamtlauf (#1775): 280
/**
 * Rauchtests: Navigation – Assistent immer an derselben Stelle (#1283), schlankes Benutzermenü und „Meine Meldungen“
 * (#1331), erster Rundgang mit sechstem Schritt und Karte an festem Platz (#1300, #1301), Weg zurück aus „Mein Konto“
 * (#1302), Laufwerk „erst erklären, dann tun“ (#1332).
 * Allein starten (frisch gestartetes Ablago, siehe rauchtest.mjs): node web/rauchtest/bereiche/navigation.mjs [fehlerordner] [musterordner]
 */
import assert from 'node:assert/strict';
import '../einrichtung.mjs';
import {
  api,
  BASIS,
  benutzermenue,
  JONAS,
  keineWaagerechteRolle,
  LENA,
  rauchtest,
  rundgaengeGesehen,
  sitzung,
  verwalten,
} from '../hilfen.mjs';
import { axePruefen, tippflaechenPruefen } from '../muster.mjs';

/** Jonas hat die ersten Rundgänge schon gesehen – sonst lägen sie beim Alleinstart über allen Tests (werkbank.mjs prüft sie). */
const ohneErstenRundgang = async () => rundgaengeGesehen(await sitzung(JONAS));

/* ---------- #1283: Assistent an derselben Stelle, nach dem Rollen ans Ende verdeckt er nichts ---------- */

/** Lage des Assistenten und die Bedienelemente, die er verdeckt – nachdem jede rollbare Fläche ans Ende gerollt ist. */
const lageUndVerdeckt = (s) =>
  s.evaluate(async () => {
    for (const el of [document.scrollingElement, ...document.querySelectorAll('*')])
      if (el === document.scrollingElement || /(auto|scroll)/.test(getComputedStyle(el).overflowY)) el.scrollTop = el.scrollHeight;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const k = document.querySelector('[data-anker="assistent"] button');
    if (!k) return { lage: null, verdeckt: [] };
    const r = k.getBoundingClientRect();
    const verdeckt = [];
    for (const el of document.querySelectorAll('a[href], button, input, select, textarea, summary, [role="button"], [tabindex="0"]')) {
      if (el.closest('[data-begleiter]')) continue;
      const q = el.getBoundingClientRect();
      const x = Math.min(r.right, q.right) - Math.max(r.left, q.left);
      const y = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top);
      if (!q.width || !q.height || x <= 0 || y <= 0) continue;
      // Nur, was dort wirklich zu sehen ist (nicht von seiner rollenden Fläche abgeschnitten).
      const unter = document.elementsFromPoint(Math.max(r.left, q.left) + x / 2, Math.max(r.top, q.top) + y / 2);
      if (unter.some((u) => u === el || el.contains(u)))
        verdeckt.push(`${el.tagName.toLowerCase()} „${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 40)}“`);
    }
    return { lage: [r.left, r.top, r.width, r.height].map(Math.round).join(','), verdeckt };
  });

/** Die Kernseiten aus #1283: Start, Ansicht, Mappe, Neue Post, Werkbank-Übersicht, eine Werkbank-Seite, Konto. */
async function kernseiten(s) {
  const typen = (await api('GET', '/api/typen', { cookie: await sitzung(LENA) })).daten;
  const vertrag = typen.find((x) => x.name === 'Vertrag').id;
  const ruhig = () => s.waitForLoadState('networkidle');
  return [
    ['Start', () => s.goto(BASIS + '/ablage/start').then(ruhig)],
    ['Ansicht', () => s.goto(BASIS + `/ablage/${vertrag}`).then(ruhig)],
    [
      'Mappe',
      async () => {
        await s.goto(BASIS + `/ablage/${vertrag}`);
        await s
          .getByRole('region', { name: 'Mappen' })
          .getByRole('link', { name: /Stromvertrag Wohnung/ })
          .first()
          .click();
        await s.getByRole('region', { name: 'Mappe' }).getByRole('button', { name: 'Mappe speichern' }).waitFor();
        await ruhig();
      },
    ],
    ['Neue Post', () => s.goto(BASIS + '/ablage/post').then(ruhig)],
    ['Werkbank-Übersicht', () => s.goto(BASIS + '/werkbank').then(ruhig)],
    ['Werkbank → Benutzer', () => s.goto(BASIS + '/werkbank/benutzer').then(ruhig)],
    ['Konto', () => s.goto(BASIS + '/profil/konto').then(ruhig)],
  ];
}

for (const handy of [false, true])
  rauchtest(
    `${handy ? 'Handy' : 'Rechner'}: Assistent überall an derselben Stelle, verdeckt nach dem Rollen nichts (#1283)`,
    { als: LENA, handy, timeout: 90_000 },
    async (s) => {
      await s.goto(BASIS + '/ablage/start');
      await verwalten(s);
      const lagen = {};
      const funde = [];
      for (const [name, oeffne] of await kernseiten(s)) {
        await oeffne();
        const r = await lageUndVerdeckt(s);
        assert.ok(r.lage, `${name}: kein Assistent`);
        lagen[name] = r.lage;
        for (const v of r.verdeckt) funde.push(`${name}: ${v}`);
      }
      assert.equal(new Set(Object.values(lagen)).size, 1, `Der Assistent steht nicht überall gleich:\n${JSON.stringify(lagen, null, 1)}`);
      assert.deepEqual(funde, [], `Der Assistent verdeckt nach dem Rollen ans Ende:\n${funde.join('\n')}`);
      // Am Handy steht er nicht mehr in der Kopfzeile der Werkbank (früher `imKopf`).
      if (handy) assert.equal(await s.locator('.kopf [data-begleiter]').count(), 0);
    },
  );

rauchtest('Handy: Benutzermenü als Blatt – der Assistent liegt nicht darüber (#1283)', { als: LENA, handy: true }, async (s) => {
  await s.goto(BASIS + '/ablage/start');
  const menue = await benutzermenue(s, LENA);
  await menue.getByRole('button', { name: 'Abmelden' }).waitFor();
  assert.equal(await s.locator('[data-anker="assistent"] button').isVisible(), false, 'Assistent über dem offenen Blatt');
  await s.keyboard.press('Escape');
  await s.locator('[data-anker="assistent"] button').waitFor();
});

/* ---------- #1331: Benutzermenü und „Meine Meldungen“ ---------- */

rauchtest('Benutzermenü: jeder Weg nur einmal – ohne Hilfe, Laufwerk und „Ablago entdecken“ (#1331)', { als: JONAS }, async (s) => {
  await ohneErstenRundgang();
  await s.goto(BASIS + '/ablage/start');
  const menue = await benutzermenue(s, JONAS);
  await menue.getByRole('link', { name: 'Mein Konto' }).waitFor();
  const eintraege = await menue.locator('.menuepunkt').allInnerTexts();
  assert.deepEqual(
    eintraege.map((x) => x.trim()),
    ['Mein Konto', 'Melden', 'Über Ablago', 'Abmelden'],
  );
  // „Ablago entdecken“ steckt im Assistenten unter „Tipps“.
  await s.keyboard.press('Escape');
  await s.getByRole('button', { name: /^Assistent öffnen/ }).click();
  await s.getByRole('radio', { name: /^Tipps/ }).click();
  await s.getByRole('dialog', { name: 'Assistent' }).getByRole('link', { name: 'Alle Tipps und Rundgänge ›' }).click();
  await s.getByRole('dialog', { name: 'Ablago entdecken' }).waitFor();
});

rauchtest('Melden: Bereich in „Mein Konto“, „Meine Meldungen“ offen und erledigt, nur eigene (#1331)', { als: JONAS }, async (s) => {
  await ohneErstenRundgang();
  // Eine Meldung von Lena: die darf Jonas nie sehen.
  await api('POST', '/api/konto/fehlermeldung', { cookie: await sitzung(LENA), body: { text: 'Rauchtest Lena: fremde Meldung' } });
  await s.goto(BASIS + '/ablage/start');
  const menue = await benutzermenue(s, JONAS);
  await menue.getByRole('link', { name: 'Melden' }).click();
  const leiste = s.getByRole('complementary', { name: 'Bereiche des Profils' });
  const eintrag = leiste.getByRole('link', { name: 'Melden' });
  await eintrag.waitFor();
  assert.equal(await eintrag.getAttribute('aria-current'), 'page');
  assert.match((await eintrag.getAttribute('class')) ?? '', /\ban\b/, '„Melden“ ist in der Leiste hervorgehoben');
  const meine = s.getByRole('region', { name: 'Meine Meldungen' });
  await meine.waitFor();
  await s.getByRole('textbox', { name: 'Was ist passiert?' }).fill('Rauchtest Jonas: Knopf reagiert nicht');
  await s.getByRole('button', { name: 'Meldung senden' }).click();
  await s.getByText('Deine Meldung ist angekommen.').waitFor();
  const zeile = meine.getByRole('listitem').filter({ hasText: 'Rauchtest Jonas: Knopf reagiert nicht' });
  await zeile.getByText('offen').waitFor();
  assert.equal(await meine.getByText(/Rauchtest Lena/).count(), 0, 'fremde Meldung sichtbar');
  // Die Verwaltung löscht die Meldung: für Jonas „erledigt“, ohne Text.
  const verwaltung = await sitzung(LENA);
  await api('POST', '/api/konto/verwaltung', { cookie: verwaltung, body: { passwort: LENA.passwort } });
  const liste = (await api('GET', '/api/werkbank/fehlermeldungen', { cookie: verwaltung })).daten;
  const id = (text) => liste.find((m) => m.text.startsWith(text)).id;
  await api('DELETE', `/api/werkbank/fehlermeldungen/${id('Rauchtest Jonas')}`, { cookie: verwaltung });
  // Lenas Meldung wieder weg: Spätere Tests sehen keinen zusätzlichen Hinweis in der Werkbank.
  await api('DELETE', `/api/werkbank/fehlermeldungen/${id('Rauchtest Lena')}`, { cookie: verwaltung });
  await s.reload();
  await meine.getByRole('listitem').first().waitFor();
  assert.equal(await meine.getByText(/Rauchtest Jonas/).count(), 0, 'Text einer gelöschten Meldung sichtbar');
  await meine
    .getByText(/^erledigt am /)
    .first()
    .waitFor();
  const funde = await axePruefen(s, ['.kontofenster']);
  assert.deepEqual(funde, [], `axe meldet Verstöße:\n${funde.join('\n')}`);
});

/* ---------- #1302, #2198: Mein Konto als Fenster über der Ablage ---------- */

rauchtest('Mein Konto: Fenster über der Ablage, ✕ und Esc führen zur zuletzt besuchten Seite (#1302, #2198)', { als: JONAS }, async (s) => {
  await ohneErstenRundgang();
  await s.goto(BASIS + '/ablage/post');
  await s.waitForLoadState('networkidle');
  for (const bereich of ['konto', 'darstellung', 'fehler-melden', 'abwesenheit']) {
    // Ein Link auf /profil/… öffnet das Fenster gleich; darunter steht die Ablage.
    await s.goto(BASIS + `/profil/${bereich}`);
    await s.getByRole('dialog', { name: 'Mein Konto' }).waitFor();
    assert.ok(await s.locator('.rahmen.ablage').count(), `${bereich}: Ablage fehlt unter dem Fenster`);
  }
  await s.getByRole('dialog', { name: 'Mein Konto' }).getByRole('button', { name: 'Schließen' }).click();
  await s.waitForURL(/\/ablage\/post$/);
  await s.getByRole('dialog', { name: 'Mein Konto' }).waitFor({ state: 'detached' });
  await s.goto(BASIS + '/profil/sicherheit');
  await s.getByRole('dialog', { name: 'Mein Konto' }).waitFor();
  await s.keyboard.press('Escape');
  await s.waitForURL(/\/ablage\/post$/);
  // Die Zurück-Taste geht im Konto einen Schritt zurück und schließt das Fenster, sobald sie in der Ablage ankommt.
  await s.goto(BASIS + '/ablage/post');
  await s.waitForLoadState('networkidle');
  await s.evaluate(() => {
    history.pushState(null, '', '/profil');
    dispatchEvent(new PopStateEvent('popstate'));
  });
  await s.getByRole('dialog', { name: 'Mein Konto' }).getByRole('link', { name: 'Darstellung' }).click();
  await s.waitForURL(/\/profil\/darstellung$/);
  await s.goBack();
  await s.waitForURL(/\/profil$/);
  await s.goBack();
  await s.waitForURL(/\/ablage\/post$/);
  await s.getByRole('dialog', { name: 'Mein Konto' }).waitFor({ state: 'detached' });
});

rauchtest('Handy: Mein Konto füllt den Bildschirm, Tippflächen (#1302, #2198)', { als: JONAS, handy: true }, async (s) => {
  await ohneErstenRundgang();
  // Am Handy Schritt für Schritt (#1826); jeder Schritt darunter führt oben einen zurück.
  await s.goto(BASIS + '/profil/darstellung/schrift');
  const fenster = s.getByRole('dialog', { name: 'Mein Konto' });
  await fenster.getByRole('link', { name: 'Darstellung', exact: true }).click();
  await fenster.getByRole('link', { name: 'Mein Konto', exact: true }).click();
  await fenster.getByRole('button', { name: 'Schließen' }).waitFor();
  const box = await s.locator('.kontofenster .ba-dialog__window').boundingBox();
  const breite = await s.evaluate(() => innerWidth);
  assert.ok(box && Math.round(box.width) >= breite - 1, 'Fenster füllt den Bildschirm nicht');
  await keineWaagerechteRolle(s);
  const zuKlein = await tippflaechenPruefen(s, ['.ba-dialog__close', '.kontoleiste']);
  assert.deepEqual(zuKlein, [], `Zu kleine Tippflächen:\n${zuKlein.join('\n')}`);
});

/* ---------- #1300, #1301, #1522: Rundgang der Ablage in Leserichtung ---------- */

for (const handy of [false, true])
  rauchtest(
    `${handy ? 'Handy' : 'Rechner'}: Rundgang „Deine Ablage im Überblick“ – Karte an festem Platz, Leserichtung, Schluss beim Assistenten (#1300, #1301, #1522)`,
    { als: JONAS, handy, timeout: 60_000 },
    async (s) => {
      await ohneErstenRundgang();
      await s.goto(BASIS + '/entdecken/rundgaenge/ablago');
      await s.getByRole('button', { name: 'Rundgang starten' }).click();
      const rundgang = s.getByRole('dialog');
      const karte = s.locator('dialog.rundgang .rg-karte');
      const lagen = [];
      const licht = [];
      const anzahl = 7;
      for (let i = 1; i <= anzahl; i++) {
        await rundgang.getByText(`Schritt ${i} von ${anzahl}`).waitFor();
        await s.waitForTimeout(500);
        const b = await karte.boundingBox();
        // Unterkante und Mitte: Die Höhe hängt vom Text ab, der Platz nicht.
        lagen.push(`${Math.round(b.x + b.width / 2)},${Math.round(b.y + b.height)}`);
        const l = await s.locator('.rg-licht').boundingBox();
        if (l) licht.push(l);
        if (i < anzahl) await rundgang.getByRole('button', { name: 'Weiter' }).click();
      }
      assert.equal(new Set(lagen).size, 1, `Die Karte wandert: ${lagen.join(' | ')}`);
      // #1522: Leserichtung – erst die Kopfzeile von links nach rechts, dann die Spalten darunter von links nach rechts
      // bis zum Assistenten unten rechts.
      if (!handy) {
        assert.equal(licht.length, anzahl, 'jeder Schritt hebt etwas hervor');
        const x = (von, bis) => licht.slice(von, bis).map((l) => Math.round(l.x));
        for (const reihe of [x(0, 4), x(4, 7)])
          assert.deepEqual(
            [...reihe].sort((a, b) => a - b),
            reihe,
            `nicht von links nach rechts: ${reihe.join(', ')}`,
          );
        // Mitten vergleichen: Die Hervorhebung ist mindestens 64 px hoch (#1738) und ragt bei der Kopfzeile darunter.
        const mitte = (l) => l.y + l.height / 2;
        const kopfUnten = Math.max(...licht.slice(0, 4).map(mitte));
        assert.ok(
          licht.slice(4).every((l) => mitte(l) >= kopfUnten),
          'die Spalten kommen nach der Kopfzeile',
        );
      }
      // Der letzte Schritt hebt den Assistenten hervor, der Schlusssatz nennt „Tipps“ im Assistenten.
      await rundgang.getByRole('heading', { name: 'Hilfe ist immer da' }).waitFor();
      const zuletzt = await s.locator('.rg-licht').boundingBox();
      const knopf = await s.locator('[data-anker="assistent"]').boundingBox();
      assert.ok(zuletzt.x <= knopf.x && zuletzt.x + zuletzt.width >= knopf.x + knopf.width, 'Hervorhebung nicht am Assistenten');
      await rundgang.getByText(/im Assistenten unter „Tipps“/).waitFor();
      assert.equal(await rundgang.getByText(/auf der Startseite/).count(), 0);
      await rundgang.getByRole('button', { name: 'Fertig' }).click();
      await rundgang.waitFor({ state: 'detached' });
    },
  );

/* ---------- #1332: Laufwerk – erst erklären, dann tun ---------- */

/** Laufwerk für die Dauer eines Tests einschalten (Lena im Verwaltungsmodus über die Schnittstelle), danach wieder aus. */
async function mitLaufwerk(ablauf) {
  const verwaltung = await sitzung(LENA);
  await api('POST', '/api/konto/verwaltung', { cookie: verwaltung, body: { passwort: LENA.passwort } });
  const setze = (aktiv) => api('PUT', '/api/werkbank/webdav', { cookie: verwaltung, body: { aktiv, stempel: null, nurLesend: false } });
  await setze(true);
  try {
    await ablauf();
  } finally {
    await setze(false);
  }
}

rauchtest('Mein Konto → Laufwerk: oben Erklärung und Gerätewahl, darunter die Schritte der Reihe nach (#1332)', { als: LENA }, async (s) =>
  mitLaufwerk(async () => {
    await s.goto(BASIS + '/profil/schnittstellen/laufwerk');
    const geraet = s.getByRole('radiogroup', { name: 'Dein Gerät' });
    await geraet.waitFor();
    // Reihenfolge: Erklärung, Gerät, dann die drei Schritte.
    const titel = (await s.locator('.kontofenster h2, .kontofenster h3').allTextContents()).map((x) => x.trim());
    const stelle = (t) => titel.findIndex((x) => x.startsWith(t));
    const folge = [
      'Als Laufwerk einbinden',
      'So geht es auf deinem Gerät',
      'Der Reihe nach',
      'Schlüssel anlegen',
      'Adresse und Benutzername kopieren',
      'Im Gerät eintragen',
    ].map(stelle);
    assert.ok(
      folge.every((x, i) => x >= 0 && (i === 0 || x > folge[i - 1])),
      `Reihenfolge der Überschriften: ${titel.join(' | ')}`,
    );
    // Die Schritte sind eine nummerierte Liste; der Knopf für den Schlüssel steht im ersten Schritt.
    const schritte = s.locator('ol.laufwerk-schritte > li');
    assert.equal(await schritte.count(), 3);
    await schritte.nth(0).getByRole('button', { name: 'Schlüssel für das Laufwerk anlegen' }).waitFor();
    await schritte.nth(1).getByRole('textbox', { name: 'Adresse' }).waitFor();
    // Gerät wechseln: Anleitung und Verweis im dritten Schritt folgen der Wahl.
    await geraet.getByRole('radio', { name: 'Mac' }).click();
    await s
      .locator('#laufwerk-anleitung')
      .getByText(/^Im Finder im Menü/)
      .waitFor();
    await schritte
      .nth(2)
      .getByText(/Anleitung für Mac \(Finder\)/)
      .waitFor();
    await schritte.nth(2).getByRole('link', { name: 'Zur Anleitung' }).click();
    await s.waitForURL(/#laufwerk-geraete$/);
  }),
);

rauchtest('Mein Konto → Laufwerk: Datei für das Ordnersymbol, nur unter Windows (#2582)', { als: LENA }, async (s) =>
  mitLaufwerk(async () => {
    // Die Datei gibt es nur mit https:// und einem Namen; die Rauchtests laufen über http://localhost.
    await s.route('**/api/konto/laufwerk', (r) =>
      r.fulfill({
        json: { adresse: 'https://ablago.example.org/webdav/', https: true, benutzername: LENA.email, verknuepfungen: true },
      }),
    );
    await s.goto(BASIS + '/profil/schnittstellen/laufwerk');
    const geraet = s.getByRole('radiogroup', { name: 'Dein Gerät' });
    await geraet.getByRole('radio', { name: 'Windows' }).click();
    const symbol = s.getByRole('region', { name: /^Ordnersymbol für Verknüpfungen/ });
    const [datei] = await Promise.all([s.waitForEvent('download'), symbol.getByRole('button', { name: 'Datei herunterladen' }).click()]);
    assert.equal(datei.suggestedFilename(), 'Ablago-Ordnersymbol.reg');
    await geraet.getByRole('radio', { name: 'Mac' }).click();
    await symbol.waitFor({ state: 'detached' });
  }),
);

rauchtest('Handy: Laufwerk ohne waagerechtes Rollen, Gerätewahl mit 44-px-Tippflächen (#1332)', { handy: true, als: LENA }, async (s) =>
  mitLaufwerk(async () => {
    await s.goto(BASIS + '/profil/schnittstellen/laufwerk');
    await s.getByRole('radiogroup', { name: 'Dein Gerät' }).waitFor();
    await keineWaagerechteRolle(s);
    const funde = await tippflaechenPruefen(s, ['.kontofenster']);
    assert.deepEqual(funde, [], `Zu kleine Tippflächen am Handy:\n${funde.join('\n')}`);
  }),
);
