/**
 * Die Videos (#2028), in der Reihenfolge der Aufnahme. Jedes baut auf dem vorigen auf: 1 richtet Ablago ein,
 * 2 installiert das Paket „Fahrzeuge“ mit Beispiel-Mappen, 3 legt ein neues Schreiben ab, 4 sucht das Auto.
 * Texte, Schritte und Stichwörter stehen in videos.json; hier steht nur, was im Browser passiert.
 * Jedes Video gibt es auf Deutsch und Englisch: t(deutsch, englisch) wählt den Text der Oberfläche, nach dem gesucht wird
 * (aus shared/src/sprachen). Namen aus Paketen und Beispieldaten bleiben in beiden Sprachen deutsch.
 * Ein neues Video: Eintrag in videos.json (gleiche id) und hier eine Funktion, die h.schritt(1 …) aufruft.
 */
export const filme = {
  async einrichten(h) {
    const { s, t, pause, schritt, hin, sanft, klick, tippe } = h;
    await s.goto(`${h.basis}/`);
    await s.getByRole('heading', { name: t('Sprache', 'Language') }).waitFor({ timeout: 60000 });
    await schritt(1);
    await pause(1200);
    // Der Browser spricht schon die Sprache des Videos; die Wahl wird trotzdem einmal gezeigt.
    await h.hin(s.locator('label.wahlkarte', { hasText: t('Deutsch', 'English') })).catch(() => {});
    await pause(600);
    await klick(s.getByRole('button', { name: t('Weiter', 'Continue') }));
    await s
      .getByRole('heading', { name: t('Neu einrichten oder wiederherstellen?', 'Set up new or restore?') })
      .waitFor({ timeout: 60000 });
    await schritt(2);
    await pause(1500);
    await klick(s.getByRole('button', { name: t(/^Neu einrichten/, /^Set up new/) }));
    await schritt(3);
    await tippe(s.getByLabel(t(/Name deiner Ablage/, /Name of your library/)), t('Familie Beispiel', 'The Example Family'));
    await klick(s.getByRole('button', { name: t('Weiter', 'Continue') }));
    await s.getByRole('heading', { name: t('Dein Konto', 'Your account') }).waitFor();
    await schritt(4);
    await hin(s.getByRole('radio', { name: t(/Nur mit Passwort/, /With a password only/) }));
    await pause(1200);
    await tippe(s.getByLabel('Name', { exact: true }), 'Lena');
    await tippe(s.getByLabel(t('Passwort', 'Password'), { exact: true }), h.passwort);
    await tippe(s.getByLabel(t('Passwort wiederholen', 'Repeat password')), h.passwort);
    await klick(s.getByRole('button', { name: t('Weiter', 'Continue') }));
    await s.getByRole('heading', { name: t('Wofür nutzt du Ablago?', 'What will you use Ablago for?') }).waitFor();
    await schritt(5);
    await klick(s.getByRole('radio', { name: t(/^Für zu Hause/, /^For home/) }));
    await pause(800);
    await klick(s.getByRole('button', { name: t('Weiter', 'Continue') }));
    await s.getByRole('heading', { name: t('Was darf Ablago?', 'What may Ablago do?') }).waitFor();
    await schritt(6);
    await pause(1500);
    await sanft(450);
    await pause(1200);
    await klick(s.getByRole('button', { name: t('Weiter', 'Continue') }));
    await s
      .getByRole('heading', { name: t('Diese Pakete richtet Ablago für euch ein', 'Ablago sets up these packages for you') })
      .waitFor();
    await schritt(7);
    // Erst warten, bis Ablago den Katalog fragt, dann bis die Vorschläge da sind.
    const fragt = s.getByText(t(/Ablago fragt den offiziellen Paketkatalog/, /Ablago is asking the official package catalogue/));
    await fragt.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
    await fragt.waitFor({ state: 'hidden', timeout: 120000 }).catch(() => {});
    await s.getByRole('button', { name: t('Selbst auswählen', 'Choose yourself') }).waitFor({ timeout: 120000 });
    await pause(2500);
    await sanft(350);
    await pause(2000);
    await schritt(8);
    await klick(s.getByRole('button', { name: t('Selbst auswählen', 'Choose yourself') }));
    await pause(1500);
    const fz = s.getByRole('checkbox', { name: /^(Gesundheit|Health)/ }).first();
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
          .getByRole('heading', { name: t('Optionales', 'Optional') })
          .isVisible()
          .catch(() => false)
      )
        break;
      const b = s.getByRole('button', { name: t(/weiter/i, /continue|next/i) }).last();
      if (await b.isVisible().catch(() => false)) {
        await klick(b);
        await pause(1800);
        await sanft(300);
      } else await pause(1000);
    }
    await s.getByRole('heading', { name: t('Optionales', 'Optional') }).waitFor();
    await schritt(10);
    await pause(1500);
    await klick(s.getByRole('button', { name: t('Weiter', 'Continue'), exact: true }));
    await s.getByRole('heading', { name: t('Zusammenfassung', 'Summary') }).waitFor();
    await schritt(11);
    await pause(1500);
    await sanft(400);
    await pause(1200);
    await klick(s.getByRole('button', { name: t('Jetzt einrichten', 'Set up now') }));
    await schritt(12);
    await s.getByRole('heading', { name: t(/ist eingerichtet/, /is set up/) }).waitFor({ timeout: 240000 });
    await schritt(13);
    await pause(1500);
    const dl = s.waitForEvent('download');
    await klick(s.getByRole('button', { name: t('Notfallblatt herunterladen', 'Download emergency sheet') }));
    await (await dl).cancel().catch(() => {});
    await s.getByText(t(/Notfallblatt heruntergeladen/, /Emergency sheet downloaded/)).waitFor({ timeout: 15000 });
    await pause(1000);
    await klick(s.getByRole('button', { name: t('Später', 'Later') }).first());
    await klick(s.getByRole('button', { name: t('Einrichtung abschließen', 'Finish setup') }));
    // Danach geht es je nach Lage in die Werkbank oder auf die Startseite der Ablage; beide haben die Kopfleiste.
    await s
      .getByRole('link', { name: t('Werkbank', 'Workbench'), exact: true })
      .or(s.getByRole('button', { name: t('Werkbank', 'Workbench'), exact: true }))
      .first()
      .waitFor({ timeout: 60000 });
    // Rundgänge als gesehen markieren, sonst legt sich ihr Fenster über die folgenden Videos.
    await h.rundgaengeGesehen();
    await s.reload();
    const ablage = s
      .getByRole('link', { name: t('Ablage', 'Library'), exact: true })
      .or(s.getByRole('button', { name: t('Ablage', 'Library'), exact: true }))
      .first();
    await ablage.waitFor({ timeout: 60000 });
    await pause(1500);
    await schritt(14);
    await klick(ablage);
    await pause(3500);
  },

  async 'paket-installieren'(h) {
    const { s, t, pause, schritt, hin, sanft, klick, tippe } = h;
    await s.goto(`${h.basis}/`);
    await pause(1500);
    await schritt(1);
    await klick(
      s
        .getByRole('link', { name: t('Werkbank', 'Workbench'), exact: true })
        .or(s.getByRole('button', { name: t('Werkbank', 'Workbench'), exact: true }))
        .first(),
    );
    await pause(1200);
    await schritt(2);
    const verwalten = s.getByRole('button', { name: t('Ablago verwalten', 'Administer Ablago') });
    if (await verwalten.isVisible().catch(() => false)) await klick(verwalten);
    await pause(1200);
    await schritt(3);
    await klick(s.getByRole('link', { name: t(/^Pakete/, /^Packages/) }).first());
    await pause(1500);
    await schritt(4);
    await klick(s.getByRole('button', { name: t('Nach neuen Versionen suchen', 'Look for new versions') }));
    await pause(2500);
    await tippe(
      s
        .getByRole('searchbox')
        .or(s.getByRole('textbox', { name: t(/Pakete durchsuchen/, /Search available packages/) }))
        .last(),
      'Fahrzeug',
    );
    await pause(1000);
    await klick(s.getByText(/Fahrzeuge|Vehicles/).first());
    await pause(2000);
    await schritt(5);
    await h.zeige(h.breite * 0.7, h.hoehe * 0.55);
    await sanft(250);
    await pause(1500);
    await sanft(250);
    await pause(1500);
    await sanft(-500);
    await pause(800);
    await schritt(6);
    await klick(s.getByRole('button', { name: t(/^Installieren/, /^Install/) }));
    await pause(1500);
    const blatt = s.locator('section.blatt.stapel').last();
    await hin(blatt.getByText(/Weitere Funktionen|More functions|Further functions/).first());
    await pause(1500);
    await klick(blatt.getByRole('button', { name: t(/^Weiter mit/, /^Continue with/) }));
    let beispiele = false;
    for (let i = 0; i < 6; i++) {
      await pause(1500);
      const kasten = s.getByLabel(t(/Beispiel-Mappen von/, /example folders of/));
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
      const b = s.getByRole('button', { name: t(/^(Weiter|.*installieren$)/i, /^(Continue|Next|Install\b.*)/i) }).last();
      if (!(await b.isVisible().catch(() => false))) break;
      if (t(/installieren/i, /^Install/i).test(await b.innerText())) {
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
    await klick(s.getByRole('button', { name: t('Verwaltung beenden', 'End administration') }));
    await pause(2000);
    await klick(s.getByRole('link', { name: /^(Fahrzeuge|Vehicles)/ }).last());
    await pause(2000);
    const auto = s.getByText(/Familienauto/).first();
    if (await auto.isVisible().catch(() => false)) {
      await klick(auto);
      await pause(3500);
    }
  },

  async 'neue-post-ablegen'(h) {
    const { s, t, pause, schritt, hin, sanft, klick } = h;
    await s.goto(`${h.basis}/`);
    await pause(1500);
    await schritt(1);
    await klick(s.getByRole('link', { name: t(/^Neue Post/, /^(New post|Neue Post)/) }).first());
    await pause(2500);
    await schritt(2);
    // In der Liste steht das Datum des Eingangs als Titel, solange Ablago noch keinen besseren kennt.
    await klick(s.getByText(h.postText).last());
    await s.getByText(t('Wohin gehört das?', 'Where does this belong?')).waitFor({ timeout: 60000 });
    await pause(2000);
    await schritt(3);
    await hin(s.getByText(t(/Vorschlag – woran Ablago das erkennt/, /Suggestion – how Ablago recognises it/)));
    await pause(2500);
    await h.zeige(h.breite * 0.7, h.hoehe * 0.55);
    await schritt(4);
    for (let i = 0; i < 4; i++) {
      await sanft(200);
      await pause(1600);
    }
    await schritt(5);
    await klick(s.getByRole('button', { name: t('Mappe anlegen', 'Create folder') }));
    await pause(4500);
  },

  async 'fahrzeug-mappe'(h) {
    const { s, t, pause, schritt, sanft, klick, tippe } = h;
    await s.goto(`${h.basis}/`);
    await pause(1500);
    await schritt(1);
    await tippe(s.getByPlaceholder(t(/Suchen in deiner Ablage/, /Search your library/)), 'Auto');
    await pause(1000);
    await s.keyboard.press('Enter');
    await pause(2500);
    await schritt(2);
    await klick(s.getByText('Familienauto – MU-ST 123', { exact: true }).first());
    await pause(2500);
    await schritt(3);
    await h.zeige(h.breite * 0.7, h.hoehe * 0.55);
    await sanft(250);
    await pause(1800);
    await sanft(250);
    await pause(1800);
    await sanft(-500);
    await pause(800);
    await schritt(4);
    await klick(s.getByRole('tab', { name: t(/Verknüpfungen/, /^Links/) }));
    await pause(1500);
    await h.zeige(h.breite * 0.7, h.hoehe * 0.55);
    for (let i = 0; i < 4; i++) {
      await sanft(200);
      await pause(1400);
    }
    await schritt(5);
    await klick(s.getByText(/^(Rechnung|Invoice): /).first());
    await pause(3500);
    await schritt(6);
    await s.goBack();
    await pause(2000);
    await klick(s.getByRole('tab', { name: t(/Verknüpfungen/, /^Links/) }));
    await pause(1200);
    await klick(s.getByText(/^HU .* – Familienauto/).last());
    await pause(4000);
  },
};
