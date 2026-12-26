// Reihenfolge im Gesamtlauf (#1775): 10
/**
 * Rauchtests: Werkbank-Übersicht nach der Einrichtung – ein Hinweis „Empfohlene Pakete“ (#1511), Hinweise ohne
 * „Neu laden“ aktuell (#1513) und die Karte „Was Ablago darf“ (#1562). Läuft direkt nach der Einrichtung (ohne Pakete).
 * Allein starten (frisch gestartetes Ablago, siehe rauchtest.mjs): node web/rauchtest/bereiche/werkbank-uebersicht.mjs [fehlerordner]
 */
import assert from 'node:assert/strict';
import '../einrichtung.mjs';
import {
  api,
  BASIS,
  keineWaagerechteRolle,
  LENA,
  rauchtest,
  schemaWechseln,
  sitzung,
  TABLET_HOCH,
  verwalten,
  WERKBANK_BEREICHE,
} from '../hilfen.mjs';
import { axePruefen } from '../muster.mjs';

/** Texte der offenen Hinweise in der Übersicht. */
const hinweisTexte = (s) =>
  s.locator('main').evaluate((m) => [...m.querySelectorAll('.ba-wb-notices .ba-wb-notice__text')].map((p) => p.textContent.trim()));

/**
 * #2194: In jedem offenen Hinweis stehen Hauptknopf und Neben-Knopf in einer Reihe nebeneinander (Muster „Hinweis in der
 * Übersicht“), nicht untereinander oder an entgegengesetzten Rändern.
 */
async function knoepfeNebeneinander(s) {
  const reihen = await s.locator('.ba-wb-notices .ba-wb-notices__list > li').evaluateAll((l) =>
    l.map((li) => ({
      text: li.querySelector('p')?.textContent?.slice(0, 40),
      knoepfe: [...li.querySelectorAll(':scope > .ba-button-row > a, :scope > .ba-button-row > button')].map((k) => {
        const r = k.getBoundingClientRect();
        return { links: r.left, rechts: r.right, oben: r.top };
      }),
    })),
  );
  assert.ok(reihen.length > 0, 'Hinweise da');
  for (const { text, knoepfe } of reihen) {
    assert.ok(knoepfe.length >= 1, `Knöpfe: ${text}`);
    for (let i = 1; i < knoepfe.length; i++) {
      assert.ok(Math.abs(knoepfe[i].oben - knoepfe[0].oben) < 2, `in einer Reihe: ${text}`);
      assert.ok(knoepfe[i].links - knoepfe[i - 1].rechts <= 24, `direkt nebeneinander: ${text}`);
    }
  }
}

async function zurUebersicht(s) {
  await s.goto(BASIS + '/ablage/start');
  await verwalten(s);
  await s.goto(BASIS + '/werkbank');
  await s.locator('.ba-wb-notices').waitFor();
}

rauchtest(
  'Werkbank-Übersicht: Neueinrichtung ohne Pakete – genau ein Paket-Hinweis „Empfohlene Pakete“ (#1511)',
  { als: LENA },
  async (s) => {
    await zurUebersicht(s);
    const texte = await hinweisTexte(s);
    const paket = texte.filter((x) => /Paket/.test(x));
    assert.equal(paket.length, 1, `genau ein Paket-Hinweis, nicht:\n${paket.join('\n')}`);
    assert.match(paket[0], /Empfohlene Pakete\./);
    assert.ok(!texte.some((x) => /jetzt ein Paket|wieder Text/.test(x)), 'kein Umstiegs-Hinweis nach einer Neueinrichtung');
    const hinweis = s.locator('.ba-wb-notice', { hasText: 'Empfohlene Pakete.' });
    // Je Paket eine Zeile mit demselben Knopf, darunter der Hauptknopf zu allen Paketen.
    assert.equal(await hinweis.getByRole('link', { name: /^Installieren: / }).count(), 2);
    await hinweis.getByRole('link', { name: 'Alle empfohlenen installieren' }).waitFor();
    // Reiner Hinweis (#1587): „Ausblenden“ statt „Zur Kenntnis nehmen“.
    await hinweis.getByRole('button', { name: 'Ausblenden' }).waitFor();
    // #2194: „Installieren“ steht gleich hinter dem Satz, nicht am rechten Rand.
    const [zeileText, knopf, rahmen] = await Promise.all([
      hinweis.locator('.empfohlen-zeile > span').first().boundingBox(),
      hinweis.getByRole('link', { name: 'Installieren: Texterkennung' }).boundingBox(),
      hinweis.boundingBox(),
    ]);
    assert.ok(
      knopf.x - (zeileText.x + zeileText.width) <= 40,
      `Installieren gleich hinter dem Satz: ${JSON.stringify({ zeileText, knopf })}`,
    );
    assert.ok(knopf.x + knopf.width < rahmen.x + rahmen.width - 100, 'nicht am rechten Rand');
    await knoepfeNebeneinander(s);
    const reihe = await hinweis.locator('.empfohlen-zeile').allTextContents();
    assert.match(reihe[0], /^Texterkennung – damit Scans durchsuchbar werden\./);
    assert.match(reihe[1], /^Benachrichtigungen – tägliche Zusammenfassung, Post für dich\./);
    // Gleiche Breite untereinander.
    const breiten = await hinweis
      .getByRole('link', { name: /^Installieren: / })
      .evaluateAll((l) => l.map((a) => Math.round(a.getBoundingClientRect().width)));
    assert.equal(breiten[0], breiten[1], `gleich breit: ${breiten.join(', ')}`);
    // Installieren führt in den Ablauf „Installieren per Link“ (ohne Internet hier nicht weiter verfolgt).
    assert.equal(
      await hinweis.getByRole('link', { name: 'Installieren: Texterkennung' }).getAttribute('href'),
      '/werkbank/pakete?installieren=texterkennung',
    );
  },
);

rauchtest(
  'Werkbank-Übersicht: Kachel „Zu tun für dich“ zählt die offenen Hinweise und springt zu ihnen (#2202)',
  { als: LENA },
  async (s) => {
    await zurUebersicht(s);
    const kachel = s.locator('[data-kachel="zu-tun"]');
    await kachel.getByText('Zu tun für dich').waitFor();
    const offen = await s.locator('.ba-wb-notices .ba-wb-notices__list > li').count();
    assert.ok(offen > 0, 'nach der Einrichtung gibt es offene Hinweise');
    assert.equal(Number(await kachel.locator('a > span').nth(1).textContent()), offen, 'Zahl = offene Hinweise');
    await kachel.getByText(offen === 1 ? 'offener Hinweis' : 'offene Hinweise', { exact: true }).waitFor();
    // Die Aufgaben der Benutzer stehen beim Bestand, nicht als eigene Kachel.
    assert.equal(await s.locator('[data-kachel]', { hasText: /^Aufgaben/ }).count(), 0);
    await s
      .getByRole('link', { name: /^Bestand/ })
      .getByText(/Aufgaben? in der Ablage offen$/)
      .waitFor();
    // Ein Klick bleibt auf der Seite und bringt die Hinweise in den Blick.
    await s.setViewportSize({ width: 1366, height: 500 });
    await kachel.click();
    await s.waitForFunction(() => {
      const r = document.getElementById('ba-wb-notices-title').getBoundingClientRect();
      return r.top >= 0 && r.top < innerHeight / 2;
    });
    assert.equal(new URL(s.url()).pathname, '/werkbank');
  },
);

rauchtest('Werkbank-Übersicht: Hinweis erledigt, zurück – weg ohne „Neu laden“ (#1513)', { als: LENA }, async (s) => {
  const satz = 'Ein Werkzeug zum Bearbeiten von PDFs fehlt.';
  // Bis der Knopf geklickt ist, meldet der Server ein fehlendes Werkzeug; danach ist es „erledigt“.
  let fehlt = true;
  await s.route(/\/api\/werkbank\/uebersicht$/, async (r) => {
    if (r.request().method() !== 'GET') return r.fallback();
    const echt = await (await r.fetch()).json();
    await r.fulfill({ json: fehlt ? { ...echt, werkzeugeFehlen: ['qpdf'] } : echt });
  });
  await zurUebersicht(s);
  const hinweis = s.locator('.ba-wb-notice', { hasText: satz });
  await hinweis.waitFor();
  await hinweis.getByRole('link', { name: 'Ansehen und erneut prüfen' }).click();
  await s.waitForURL(/\/werkbank\/systemzustand#werkzeuge$/);
  fehlt = false;
  // Zurück über die Navigation der Werkbank – nicht über „Neu laden“.
  await s.locator('a[data-anchor="workbench.area:overview"]').first().click();
  await s.waitForURL(/\/werkbank$/);
  await hinweis.waitFor({ state: 'detached' });
  // Dasselbe beim Zurückholen des Tabs: wieder da, Tab vorn, wieder weg.
  fehlt = true;
  await s.getByRole('button', { name: 'Neu laden' }).click();
  await hinweis.waitFor();
  assert.equal(await s.getByRole('button', { name: 'Neu laden' }).getAttribute('title'), 'Hinweise und Stand neu laden');
  fehlt = false;
  await s.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await hinweis.waitFor({ state: 'detached' });
});

rauchtest('Werkbank-Übersicht: Ausblenden wirkt sofort, „Rückgängig“ und Begründung danach (#1587)', { als: LENA }, async (s) => {
  await zurUebersicht(s);
  const liste = s.locator('.ba-wb-notices');
  const hinweis = s.locator('.ba-wb-notice', { hasText: 'Empfohlene Pakete.' });
  await hinweis.getByRole('button', { name: 'Ausblenden' }).click();
  // Sofort weg, ohne Formular; oben steht „Rückgängig“.
  await hinweis.waitFor({ state: 'detached' });
  const eben = liste.getByRole('status').filter({ hasText: 'Ausgeblendet.' });
  await eben.waitFor();
  assert.equal(await s.getByRole('textbox', { name: /Begründung/ }).count(), 0, 'kein Formular vorher');
  await eben.getByRole('button', { name: 'Rückgängig' }).click();
  await hinweis.waitFor();
  await eben.waitFor({ state: 'detached' });
  // Noch einmal – diesmal mit Begründung danach.
  await hinweis.getByRole('button', { name: 'Ausblenden' }).click();
  await eben.getByRole('button', { name: 'Begründung ergänzen' }).click();
  await eben.getByRole('textbox', { name: /Begründung/ }).fill('Testinstallation');
  // Mit offener Begründung bleibt der Hinweis stehen – Zeit für axe, hell und dunkel.
  const funde = [];
  for (const schema of ['light', 'dark']) {
    await schemaWechseln(s, schema);
    for (const v of await axePruefen(s, WERKBANK_BEREICHE)) funde.push(`${schema}: ${v}`);
  }
  await schemaWechseln(s, 'light');
  assert.deepEqual(funde, [], `axe an „Ausgeblendet“ mit Begründung:\n${funde.join('\n')}`);
  await eben.getByRole('button', { name: 'Begründung speichern' }).click();
  await eben.waitFor({ state: 'detached' });
  const akzeptiert = s.locator('.ba-wb-accepted');
  await akzeptiert.getByRole('button', { name: /Bewusst akzeptiert \(1\)/ }).click();
  const zeile = akzeptiert.locator('li', { hasText: 'Empfohlene Pakete.' });
  await zeile.getByText('Begründung: Testinstallation', { exact: false }).waitFor();
  assert.equal(await zeile.getByRole('button', { name: 'Begründung ergänzen' }).count(), 0, 'mit Begründung kein „ergänzen“');
  // Aufräumen für die anderen Fälle: wieder einblenden.
  await zeile.getByRole('button', { name: 'Wieder einblenden' }).click();
  await hinweis.waitFor();
});

/* ---------- Was Ablago darf (#1562): Karte oben in der Übersicht ---------- */

const GERAETE = [
  ['PC', {}],
  ['iPad', { geraet: TABLET_HOCH }],
  ['Handy', { handy: true }],
];

for (const [name, geraet] of GERAETE)
  rauchtest(`Werkbank-Übersicht: Karte „Was Ablago darf“ – ${name}, hell und dunkel, axe (#1562)`, { als: LENA, ...geraet }, async (s) => {
    await zurUebersicht(s);
    const karte = s.getByRole('region', { name: 'Was Ablago darf' });
    await karte.waitFor();
    // Ganz oben: vor den Kacheln und den Hinweisen.
    assert.equal(await s.locator('.uebersicht > *').first().getAttribute('id'), 'was-ablago-darf');
    // Neue Installation: die empfohlenen Antworten, als zwei Sätze, ohne Stufennummern.
    const satz = (await karte.locator('p').first().textContent()).trim();
    assert.equal(satz, 'Ablago nutzt auch Helfer mit eigenem Code, die nur hier arbeiten. Von sich aus erkennt Ablago und legt euch vor.');
    assert.doesNotMatch(await karte.textContent(), /Stufe|\d/);
    await karte.getByRole('button', { name: 'Ändern …' }).click();
    const pakete = karte.getByRole('group', { name: 'Welche Pakete darf Ablago nutzen?' });
    const selbst = karte.getByRole('group', { name: 'Wie viel soll Ablago von sich aus tun?' });
    assert.equal(await pakete.getByRole('radio').count(), 4);
    assert.equal(await selbst.getByRole('radio').count(), 3);
    assert.ok(await pakete.getByRole('radio', { name: /^Nur hier/ }).isChecked());
    // Der Satz steht nur unter der gewählten Antwort; mit ihrem vollen Namen (#2385).
    await pakete.getByText('Nichts verlässt Ablago.', { exact: false }).waitFor();
    assert.equal(await pakete.getByText('ohne eigenen Code', { exact: false }).count(), 0);
    await pakete.getByRole('radio', { name: 'Nur Vorlagen' }).click();
    await pakete.getByText('Fertige Mappentypen und Ansichten', { exact: false }).waitFor();
    const hilfe = karte.getByRole('link', { name: 'Was passt zu uns?' });
    assert.match(await hilfe.getAttribute('href'), /was-ablago-darf\/#was-passt$/);
    if (name === 'Handy') await keineWaagerechteRolle(s);
    const funde = [];
    for (const schema of ['light', 'dark']) {
      await schemaWechseln(s, schema);
      for (const v of await axePruefen(s, WERKBANK_BEREICHE)) funde.push(`${schema}: ${v}`);
    }
    assert.deepEqual(funde, [], `axe an der Karte „Was Ablago darf“:\n${funde.join('\n')}`);
    await karte.getByRole('button', { name: 'Abbrechen' }).click();
    await karte.getByRole('button', { name: 'Ändern …' }).waitFor();
  });

rauchtest('Werkbank-Übersicht: Was Ablago darf senken und wieder erhöhen (#1562)', { als: LENA }, async (s) => {
  await zurUebersicht(s);
  const karte = s.getByRole('region', { name: 'Was Ablago darf' });
  const aendern = async (pakete, selbst) => {
    await karte.getByRole('button', { name: 'Ändern …' }).click();
    await karte.getByRole('radio', { name: pakete }).click();
    await karte.getByRole('radio', { name: selbst }).click();
    await karte.getByRole('button', { name: 'Speichern' }).click();
    await karte.getByRole('button', { name: 'Ändern …' }).waitFor();
  };
  // Senken: ohne installierte Pakete gibt es nichts anzuhalten.
  await aendern(/^Keine/, /^Nichts/);
  await karte.getByText('Ablago nutzt keine Pakete, nur was es mitbringt. Von sich aus tut Ablago nichts.').waitFor();
  // Wieder auf die Vorgabe: Erhöhen geht mit frischer Anmeldung (gerade angemeldet).
  await aendern(/^Nur hier/, /^Vorlegen/);
  await karte.getByText('Ablago nutzt auch Helfer mit eigenem Code, die nur hier arbeiten.', { exact: false }).waitFor();
});

// #1568: Erhöhen auf „Alles erledigen“ nennt erst, was dann direkt ändert; gespeichert wird mit „Verstanden und speichern“.
rauchtest(
  'Werkbank-Übersicht: „Alles erledigen“ zeigt vorher, was direkt ändert (#1568)',
  { als: LENA, erwartet: [{ status: 409, pfad: /^\/api\/werkbank\/darf$/ }] },
  async (s) => {
    await zurUebersicht(s);
    const karte = s.getByRole('region', { name: 'Was Ablago darf' });
    await karte.getByRole('button', { name: 'Ändern …' }).click();
    await karte.getByRole('radio', { name: 'Alles erledigen' }).click();
    await karte.getByText('Unter „Zum Nachsehen“ seht ihr alles', { exact: false }).waitFor();
    // #2389: Die Folge steht vor der Wahl da und passt zur ersten Antwort.
    await karte.getByRole('radio', { name: 'Nur Vorlagen' }).click();
    await karte.getByText('Fehlt für einen Brief ein Paket mit Vorlagen', { exact: false }).waitFor();
    await karte.getByRole('radio', { name: /^Nur hier/ }).click();
    await karte.getByText('Das gilt auch für Pakete mit eigenem Code, die nur hier arbeiten.', { exact: false }).waitFor();
    await karte.getByRole('button', { name: 'Speichern' }).click();
    const liste = karte.getByRole('alert').filter({ hasText: 'Das ändert dann direkt' });
    await liste.getByText('Ablago selbst: ordnet Post zu, füllt leere Felder und legt Mappen an', { exact: false }).waitFor();
    await karte.getByRole('button', { name: 'Verstanden und speichern' }).click();
    await karte.getByText('Von sich aus erledigt Ablago alles, ihr prüft danach.').waitFor();
    // Zurück auf die Vorgabe für die übrigen Tests: Senken fragt nichts.
    await karte.getByRole('button', { name: 'Ändern …' }).click();
    await karte.getByRole('radio', { name: /^Vorlegen/ }).click();
    await karte.getByRole('button', { name: 'Speichern' }).click();
    await karte.getByText('Von sich aus erkennt Ablago und legt euch vor.').waitFor();
  },
);

// #2487: Nach dem Lockern steht da, was neu möglich ist und was Ablago gleich erledigen kann; ein Fehler hält nichts auf.
for (const [name, geraet] of GERAETE)
  rauchtest(
    `Werkbank-Übersicht: nach mehr Rechten nachholen – ${name}, hell und dunkel, axe (#2487)`,
    { als: LENA, ...geraet },
    async (s) => {
      const PUNKTE = [
        { art: 'fortsetzen', anzahl: 1, namen: ['KI-Assistent'] },
        { art: 'pakete', anzahl: 2, namen: ['Texterkennung', 'Benachrichtigungen'] },
        { art: 'texterkennung', anzahl: 3 },
        { art: 'post', anzahl: 12 },
      ];
      let darf = null;
      let punkte = PUNKTE;
      const gelaufen = [];
      await s.route(/\/api\/werkbank\/uebersicht$/, async (r) => {
        const a = await r.fetch();
        const u = await a.json();
        await r.fulfill({ response: a, json: darf ? { ...u, darf: { ...u.darf, ...darf } } : u });
      });
      await s.route(/\/api\/werkbank\/darf$/, (r) => {
        const { pakete, selbst } = r.request().postDataJSON();
        darf = { pakete, selbst };
        return r.fulfill({ json: { ...darf, hoechstens: {}, herkunft: 'neu' } });
      });
      await s.route(/\/api\/werkbank\/darf\/nachholen$/, (r) => r.fulfill({ json: punkte }));
      await s.route(/\/api\/werkbank\/darf\/nachholen\/\w+$/, (r) => {
        const art = r.request().url().split('/').at(-1);
        gelaufen.push(art);
        const nicht = art === 'pakete' ? [{ name: 'Benachrichtigungen', grund: 'Der Katalog ist nicht erreichbar.' }] : [];
        return r.fulfill({ json: { anzahl: 1, nicht } });
      });
      await zurUebersicht(s);
      const karte = s.getByRole('region', { name: 'Was Ablago darf' });
      await karte.getByRole('button', { name: 'Ändern …' }).click();
      await karte.getByRole('radio', { name: 'Auch im Netz' }).click();
      await karte.getByRole('radio', { name: 'Alles erledigen' }).click();
      await karte.getByRole('button', { name: 'Speichern' }).click();
      await karte.getByRole('heading', { name: 'Ablago darf jetzt mehr' }).waitFor();
      await karte.getByText('den Prüfbericht beim KBA', { exact: false }).waitFor();
      assert.equal(await karte.getByText('Vorlagen aus Paketen nutzen', { exact: false }).count(), 0, 'ging vorher schon');
      assert.equal(await karte.getByRole('checkbox', { checked: true }).count(), 4);
      if (name === 'Handy') await keineWaagerechteRolle(s);
      const funde = [];
      for (const schema of ['light', 'dark']) {
        await schemaWechseln(s, schema);
        for (const v of await axePruefen(s, WERKBANK_BEREICHE)) funde.push(`${schema}: ${v}`);
      }
      assert.deepEqual(funde, [], `axe an „Nachholen“:\n${funde.join('\n')}`);
      await karte.getByRole('checkbox', { name: '3 Dokumente mit Fehler noch einmal lesen' }).uncheck();
      await karte.getByRole('button', { name: 'Ausgewähltes erledigen' }).click();
      await karte.getByRole('link', { name: '„Zum Nachsehen“ öffnen' }).waitFor();
      assert.deepEqual(gelaufen, ['fortsetzen', 'pakete', 'post'], 'nacheinander, ohne das Abgewählte');
      await karte.getByText('1 von 2 erledigt.', { exact: false }).waitFor();
      await karte.getByText('„Benachrichtigungen“ ging nicht: Der Katalog ist nicht erreichbar.').waitFor();
      await karte.getByRole('button', { name: 'Schließen' }).click();
      punkte = [];
      await karte.getByRole('button', { name: 'Nachsehen, was zu tun ist' }).click();
      await karte.getByText('Gerade gibt es nichts nachzuholen.').waitFor();
    },
  );

// #2389: Wer „Alles erledigen“ schon vorher gewählt hatte, wird einmal gefragt – mit der Folge zur ersten Antwort.
rauchtest('Werkbank-Übersicht: einmal fragen, ob Ablago fehlende Pakete selbst lädt (#2389)', { als: LENA }, async (s) => {
  let gefragt = true;
  await s.route(/\/api\/werkbank\/uebersicht$/, async (r) => {
    const a = await r.fetch();
    const u = await a.json();
    await r.fulfill({ response: a, json: { ...u, darf: { ...u.darf, pakete: 'netz', selbst: 'alles' }, paketeBeiBedarf: gefragt } });
  });
  await s.route(/\/api\/werkbank\/uebersicht\/erledigt$/, (r) => {
    assert.deepEqual(r.request().postDataJSON(), { schluessel: 'pakete.bei-bedarf' });
    gefragt = false;
    return r.fulfill({ json: null });
  });
  await zurUebersicht(s);
  const hinweis = s.getByRole('listitem').filter({ hasText: 'Darf Ablago fehlende Pakete jetzt selbst laden?' });
  await hinweis.getByText('ans Kraftfahrt-Bundesamt', { exact: false }).waitFor();
  assert.deepEqual(await axePruefen(s, WERKBANK_BEREICHE), []);
  await hinweis.getByRole('button', { name: 'Einverstanden' }).click();
  await hinweis.waitFor({ state: 'detached' });
});

/* ---------- Dienste im Netz (#1635): eine Entscheidung, Feinabstimmung unter „Was Ablago darf“ ---------- */

rauchtest('Werkbank-Übersicht: Feinabstimmung „Dienste im Netz“ – alle Bereiche, Post ausnehmen, axe (#1635)', { als: LENA }, async (s) => {
  const cookie = await sitzung(LENA);
  await api('POST', '/api/konto/verwaltung', { cookie, body: { passwort: LENA.passwort } });
  const vorher = (await api('GET', '/api/werkbank/darf', { cookie })).daten;
  try {
    await zurUebersicht(s);
    const karte = s.getByRole('region', { name: 'Was Ablago darf' });
    await karte.waitFor();
    const aufklapper = karte.getByRole('button', { name: /^Feinabstimmung: Welche Mappentypen dürfen an Dienste im Netz gehen\?/ });
    assert.equal(await aufklapper.count(), 0, 'nur bei „Auch Helfer, die Dienste im Netz nutzen“');
    await api('PUT', '/api/werkbank/darf', { cookie, body: { pakete: 'netz' } });
    await s.reload();
    await s.locator('.ba-wb-notices').waitFor();
    // Neue Installation: alle Mappentypen dürfen hinaus – auch Post.
    await aufklapper.getByText('Alle', { exact: true }).waitFor();
    await aufklapper.click();
    const post = karte.getByRole('checkbox', { name: 'Post' });
    assert.ok(await post.isChecked());
    await karte.getByText('Neue Mappentypen dürfen ebenfalls hinaus', { exact: false }).waitFor();
    for (const schema of ['light', 'dark']) {
      await schemaWechseln(s, schema);
      assert.deepEqual(await axePruefen(s, ['#dienste-im-netz']), [], `axe ${schema}`);
    }
    await schemaWechseln(s, 'light');
    // Ausnehmen wirkt sofort (steht so am Abschnitt).
    // Der Haken zeigt den Stand des Servers – erst nach der Antwort ist er weg.
    await post.click();
    await karte.getByText('„Post“ bleibt in Ablago.').waitFor();
    await aufklapper.getByText('Alle außer 1', { exact: true }).waitFor();
    assert.equal(await post.isChecked(), false);
    const k = (await api('GET', '/api/werkbank/ki-typen', { cookie })).daten;
    assert.equal(k.typen.find((t) => t.name === 'Post').zugelassen, false);
    // Der Weg von außen (Paketseite, Meldung bei Sperre): /werkbank#dienste-im-netz öffnet die Feinabstimmung.
    await s.goto(BASIS + '/werkbank#dienste-im-netz');
    await karte.getByRole('checkbox', { name: 'Post', checked: false }).click();
    await karte.getByText('„Post“ darf an Dienste im Netz gehen.').waitFor();
  } finally {
    await api('PUT', '/api/werkbank/darf', { cookie, body: { pakete: vorher.pakete, bestaetigt: true } });
  }
});

/* ---------- Werkbank-Suche (#2204): Einstellungen mit Pfad und Wert ---------- */

rauchtest('Werkbank-Suche: Einstellungen mit Pfad und Wert, Glossar, „Meintest du“, Tab, Sprung (#2204)', { als: LENA }, async (s) => {
  await zurUebersicht(s);
  const leiste = s.locator('.ba-wb-nav');
  const feld = leiste.getByRole('searchbox', { name: 'Schnellsuche: Bereiche und Einstellungen' });
  // „Urlaub“ steht im Glossar bei der Abwesenheit; der Treffer nennt Pfad, Art und Wert.
  await feld.fill('urlaub lena');
  const abwesenheit = leiste.getByRole('link', { name: /Benutzer › Lena .* › Vertretung › Abwesenheit/ });
  await abwesenheit.waitFor();
  assert.match(await abwesenheit.innerText(), /Schalter · (an|aus)/);
  // Tiefster Treffer zuerst, der Abschnitt darunter.
  const reihe = await leiste.locator('.wbs-treffer').allInnerTexts();
  assert.match(reihe[0], /› Abwesenheit/);
  assert.match(reihe[1], /› Vertretung\n.*Abschnitt · enthält: Abwesenheit/);
  // Tippfehler: „Meintest du …“ sucht mit einem Klick richtig.
  await feld.fill('papierkrob');
  await leiste.getByRole('button', { name: 'Meintest du Papierkorb?' }).click();
  assert.equal(await feld.inputValue(), 'Papierkorb');
  await leiste.getByRole('link', { name: /^Papierkorb › Aufbewahrung › Tage im Papierkorb/ }).waitFor();
  // Tab vervollständigt das letzte Wort und bleibt im Feld.
  await feld.fill('lena abwes');
  await leiste.getByText('Tab ergänzt: lena Abwesenheit').waitFor();
  await feld.press('Tab');
  assert.equal(await feld.inputValue(), 'lena Abwesenheit ');
  // Ein Klick springt hin und öffnet den Abschnitt.
  await abwesenheit.click();
  await s.waitForURL(/\/werkbank\/benutzer\/[^#]+#vertretung$/);
  await s.locator('#vertretung').getByRole('switch').first().waitFor();
});

rauchtest(
  'Werkbank-Übersicht: „Neu seit Version …“ führt zu „Was ist neu“ und lässt sich dort abschließen (#2384)',
  { als: LENA },
  async (s) => {
    let offen = true;
    // Ein Update lässt sich hier nicht nachstellen (dafür müsste Ablago mit einer anderen Version neu starten): Antworten vorgeben.
    await s.route('**/api/werkbank/uebersicht', async (r) => {
      const antwort = await r.fetch();
      await r.fulfill({
        response: antwort,
        json: { ...(await antwort.json()), neuigkeiten: offen ? { seit: '0.340.0', versionen: 2, neu: 1 } : null },
      });
    });
    await s.route('**/api/werkbank/uebersicht/erledigt', async (r) => {
      assert.equal(r.request().postDataJSON().schluessel, 'version.neu');
      offen = false;
      await r.fulfill({ status: 204 });
    });
    await s.route('**/api/werkbank/system/neuigkeiten', (r) =>
      r.fulfill({
        json: {
          version: '0.342.0',
          seit: '0.340.0',
          offen,
          versionen: ['0.342.0', '0.341.0'],
          abschnitte: [
            {
              art: 'neu',
              punkte: [
                { version: '0.341.0', text: '**Mappen zusammenführen**: zwei Mappen werden eine.' },
                { version: '0.341.0', text: '**Zum Nachsehen**: was Ablago selbst erledigt hat.', issues: [2392] },
              ],
            },
          ],
          verlauf: [{ zeit: '2026-12-01T08:00:00.000Z', paket: null, name: null, aktion: 'aktualisiert', von: '0.340.0', nach: '0.342.0' }],
          datei: '/data/sicherung/aktualisierungen.log',
        },
      }),
    );
    await zurUebersicht(s);
    const hinweis = s.locator('.ba-wb-notices .ba-wb-notices__list > li', { hasText: 'Neu seit Version 0.340.0' });
    await hinweis.getByRole('link', { name: 'Ansehen' }).click();
    const neu = s.getByRole('region', { name: 'Was ist neu' });
    await neu.getByText('Mappen zusammenführen').waitFor();
    await s.getByRole('region', { name: 'Verlauf der Updates' }).getByText('0.340.0 → 0.342.0').waitFor();
    assert.deepEqual(await axePruefen(s, ['#neu', '#update-verlauf']), []);
    await neu.getByRole('button', { name: 'Gelesen' }).click();
    await neu.getByRole('button', { name: 'Gelesen' }).waitFor({ state: 'detached' });
    // „Zeig es mir“ (#2398) nur an der Änderung, zu der es einen Tipp gibt.
    await neu.getByRole('button', { name: 'Zeig es mir' }).click();
    await s.waitForURL('**/ablage/nachsehen');
  },
);
