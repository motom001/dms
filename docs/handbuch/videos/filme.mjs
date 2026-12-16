/**
 * Die Videos (#2028), in der Reihenfolge der Aufnahme. Jedes baut auf dem vorigen auf: 1 richtet Ablago ein,
 * 2 installiert das Paket „Fahrzeuge“ mit Beispiel-Mappen, 3 legt ein neues Schreiben ab, 4 sucht das Auto.
 * Texte, Schritte und Stichwörter stehen in videos.json; hier steht nur, was im Browser passiert.
 * Ein neues Video: Eintrag in videos.json (gleiche id) und hier eine Funktion, die h.schritt(1 …) aufruft.
 */
export const filme = {
  async einrichten(h) {
    const { s, pause, schritt, hin, sanft, klick, tippe } = h;
    await s.goto(`${h.basis}/`);
    await s.getByRole('heading', { name: 'Sprache' }).waitFor({ timeout: 60000 });
    await schritt(1);
    await pause(1200);
    await klick(s.getByRole('button', { name: 'Weiter' }));
    await s.getByRole('heading', { name: 'Neu einrichten oder wiederherstellen?' }).waitFor({ timeout: 60000 });
    await schritt(2);
    await pause(1500);
    await klick(s.getByRole('button', { name: /^Neu einrichten/ }));
    await schritt(3);
    await tippe(s.getByLabel(/Name deiner Ablage/), 'Familie Beispiel');
    await klick(s.getByRole('button', { name: 'Weiter' }));
    await s.getByRole('heading', { name: 'Dein Konto' }).waitFor();
    await schritt(4);
    await hin(s.getByRole('radio', { name: /Nur mit Passwort/ }));
    await pause(1200);
    await tippe(s.getByLabel('Name', { exact: true }), 'Lena');
    await tippe(s.getByLabel('Passwort', { exact: true }), h.passwort);
    await tippe(s.getByLabel('Passwort wiederholen'), h.passwort);
    await klick(s.getByRole('button', { name: 'Weiter' }));
    await s.getByRole('heading', { name: 'Wofür nutzt du Ablago?' }).waitFor();
    await schritt(5);
    await klick(s.getByRole('radio', { name: /^Für zu Hause/ }));
    await pause(800);
    await klick(s.getByRole('button', { name: 'Weiter' }));
    await s.getByRole('heading', { name: 'Was darf Ablago?' }).waitFor();
    await schritt(6);
    await pause(1500);
    await sanft(450);
    await pause(1200);
    await klick(s.getByRole('button', { name: 'Weiter' }));
    await s.getByRole('heading', { name: 'Diese Pakete richtet Ablago für euch ein' }).waitFor();
    await schritt(7);
    // Erst warten, bis Ablago den Katalog fragt, dann bis die Vorschläge da sind.
    const fragt = s.getByText(/Ablago fragt den offiziellen Paketkatalog/);
    await fragt.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
    await fragt.waitFor({ state: 'hidden', timeout: 120000 }).catch(() => {});
    await s.getByRole('button', { name: 'Selbst auswählen' }).waitFor({ timeout: 120000 });
    await pause(2500);
    await sanft(350);
    await pause(2000);
    await schritt(8);
    await klick(s.getByRole('button', { name: 'Selbst auswählen' }));
    await pause(1500);
    const fz = s.getByRole('checkbox', { name: /^Gesundheit/ }).first();
    await hin(fz);
    await pause(600);
    await fz.check();
    await pause(1500);
    await sanft(500);
    await pause(1000);
    await schritt(9);
    for (let i = 0; i < 10; i++) {
      if (
        await s
          .getByRole('heading', { name: 'Optionales' })
          .isVisible()
          .catch(() => false)
      )
        break;
      const b = s.getByRole('button', { name: /weiter/i }).last();
      if (await b.isVisible().catch(() => false)) {
        await klick(b);
        await pause(1800);
        await sanft(300);
      } else await pause(1000);
    }
    await s.getByRole('heading', { name: 'Optionales' }).waitFor();
    await schritt(10);
    await pause(1500);
    await klick(s.getByRole('button', { name: 'Weiter', exact: true }));
    await s.getByRole('heading', { name: 'Zusammenfassung' }).waitFor();
    await schritt(11);
    await pause(1500);
    await sanft(400);
    await pause(1200);
    await klick(s.getByRole('button', { name: 'Jetzt einrichten' }));
    await schritt(12);
    await s.getByRole('heading', { name: /ist eingerichtet/ }).waitFor({ timeout: 240000 });
    await schritt(13);
    await pause(1500);
    const dl = s.waitForEvent('download');
    await klick(s.getByRole('button', { name: 'Notfallblatt herunterladen' }));
    await (await dl).cancel().catch(() => {});
    await s.getByText(/Notfallblatt heruntergeladen/).waitFor({ timeout: 15000 });
    await pause(1000);
    await klick(s.getByRole('button', { name: 'Später' }).first());
    await klick(s.getByRole('button', { name: 'Einrichtung abschließen' }));
    // Danach geht es je nach Lage in die Werkbank oder auf die Startseite der Ablage; beide haben die Kopfleiste.
    await s
      .getByRole('link', { name: 'Werkbank', exact: true })
      .or(s.getByRole('button', { name: 'Werkbank', exact: true }))
      .first()
      .waitFor({ timeout: 60000 });
    // Rundgänge als gesehen markieren, sonst legt sich ihr Fenster über die folgenden Videos.
    await h.rundgaengeGesehen();
    await s.reload();
    const ablage = s
      .getByRole('link', { name: 'Ablage', exact: true })
      .or(s.getByRole('button', { name: 'Ablage', exact: true }))
      .first();
    await ablage.waitFor({ timeout: 60000 });
    await pause(1500);
    await schritt(14);
    await klick(ablage);
    await pause(3500);
  },

  async 'paket-installieren'(h) {
    const { s, pause, schritt, hin, sanft, klick, tippe } = h;
    await s.goto(`${h.basis}/`);
    await pause(1500);
    await schritt(1);
    await klick(
      s
        .getByRole('link', { name: 'Werkbank', exact: true })
        .or(s.getByRole('button', { name: 'Werkbank', exact: true }))
        .first(),
    );
    await pause(1200);
    await schritt(2);
    const verwalten = s.getByRole('button', { name: 'Ablago verwalten' });
    if (await verwalten.isVisible().catch(() => false)) await klick(verwalten);
    await pause(1200);
    await schritt(3);
    await klick(s.getByRole('link', { name: /^Pakete/ }).first());
    await pause(1500);
    await schritt(4);
    await klick(s.getByRole('button', { name: 'Nach neuen Versionen suchen' }));
    await pause(2500);
    await tippe(
      s
        .getByRole('searchbox')
        .or(s.getByRole('textbox', { name: /Pakete durchsuchen/ }))
        .last(),
      'Fahrzeug',
    );
    await pause(1000);
    await klick(s.getByText(/Fahrzeuge/).first());
    await pause(2000);
    await schritt(5);
    await s.mouse.move(h.breite * 0.7, h.hoehe * 0.55, { steps: 20 });
    await sanft(250);
    await pause(1500);
    await sanft(250);
    await pause(1500);
    await sanft(-500);
    await pause(800);
    await schritt(6);
    await klick(s.getByRole('button', { name: /^Installieren/ }));
    await pause(1500);
    const blatt = s.locator('section.blatt.stapel').last();
    await hin(blatt.getByText(/Weitere Funktionen/));
    await pause(1500);
    await klick(blatt.getByRole('button', { name: /^Weiter mit/ }));
    let beispiele = false;
    for (let i = 0; i < 6; i++) {
      await pause(1500);
      const kasten = s.getByLabel(/Beispiel-Mappen von/);
      if (!beispiele) await kasten.waitFor({ state: 'visible', timeout: 6000 }).catch(() => {});
      if (!beispiele && (await kasten.isVisible().catch(() => false))) {
        beispiele = true;
        await schritt(7);
        if (!(await kasten.isChecked())) {
          await hin(kasten);
          await kasten.check();
          await pause(1200);
        }
      }
      const b = s.getByRole('button', { name: /^(Weiter|.*installieren$)/i }).last();
      if (!(await b.isVisible().catch(() => false))) break;
      if (/installieren/i.test(await b.innerText())) {
        await schritt(8);
        await sanft(300);
        await pause(1500);
        await sanft(300);
        await pause(1200);
        const fertig = s.waitForResponse((r) => r.url().includes('/ablauf/installieren') && r.request().method() === 'POST', {
          timeout: 180000,
        });
        await klick(b);
        await fertig;
        break;
      }
      await klick(b);
    }
    if (!beispiele) throw new Error('Kasten „Beispiel-Mappen“ nicht gefunden');
    await schritt(9);
    await pause(3000);
    await sanft(300);
    await pause(2000);
    await schritt(10);
    await klick(s.getByRole('button', { name: 'Verwaltung beenden' }));
    await pause(2000);
    await klick(s.getByRole('link', { name: /^Fahrzeuge/ }).last());
    await pause(2000);
    const auto = s.getByText(/Familienauto/).first();
    if (await auto.isVisible().catch(() => false)) {
      await klick(auto);
      await pause(3500);
    }
  },

  async 'neue-post-ablegen'(h) {
    const { s, pause, schritt, hin, sanft, klick } = h;
    await s.goto(`${h.basis}/`);
    await pause(1500);
    await schritt(1);
    await klick(s.getByRole('link', { name: /^Neue Post/ }).first());
    await pause(2500);
    await schritt(2);
    // In der Liste steht das Datum des Eingangs als Titel, solange Ablago noch keinen besseren kennt.
    await klick(s.getByText(h.postText).last());
    await s.getByText('Wohin gehört das?').waitFor({ timeout: 60000 });
    await pause(2000);
    await schritt(3);
    await hin(s.getByText(/Vorschlag – woran Ablago das erkennt/));
    await pause(2500);
    await s.mouse.move(h.breite * 0.7, h.hoehe * 0.55, { steps: 20 });
    await schritt(4);
    for (let i = 0; i < 4; i++) {
      await sanft(200);
      await pause(1600);
    }
    await schritt(5);
    await klick(s.getByRole('button', { name: 'Mappe anlegen' }));
    await pause(4500);
  },

  async 'fahrzeug-mappe'(h) {
    const { s, pause, schritt, sanft, klick, tippe } = h;
    await s.goto(`${h.basis}/`);
    await pause(1500);
    await schritt(1);
    await tippe(s.getByPlaceholder(/Suchen in deiner Ablage/), 'Auto');
    await pause(1000);
    await s.keyboard.press('Enter');
    await pause(2500);
    await schritt(2);
    await klick(s.getByText('Familienauto – MU-ST 123', { exact: true }).first());
    await pause(2500);
    await schritt(3);
    await s.mouse.move(h.breite * 0.7, h.hoehe * 0.55, { steps: 20 });
    await sanft(250);
    await pause(1800);
    await sanft(250);
    await pause(1800);
    await sanft(-500);
    await pause(800);
    await schritt(4);
    await klick(s.getByRole('tab', { name: /Verknüpfungen/ }));
    await pause(1500);
    await s.mouse.move(h.breite * 0.7, h.hoehe * 0.55, { steps: 20 });
    for (let i = 0; i < 4; i++) {
      await sanft(200);
      await pause(1400);
    }
    await schritt(5);
    await klick(s.getByText(/^Rechnung: /).first());
    await pause(3500);
    await schritt(6);
    await s.goBack();
    await pause(2000);
    await klick(s.getByRole('tab', { name: /Verknüpfungen/ }));
    await pause(1200);
    await klick(s.getByText(/^HU .* – Familienauto/).last());
    await pause(4000);
  },
};
