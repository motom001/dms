/**
 * Die Videos (#2028), in der Reihenfolge der Aufnahme. Jedes baut auf dem vorigen auf: 1 richtet Ablago ein,
 * 2 installiert das Paket „Fahrzeuge“, 3 legt ein neues Schreiben ab, 4 sucht das Auto. Das Auto samt Rechnungen, Versicherung
 * und HU-Berichten kommt nach 2 aus den Demo-Daten (nachher, Satz „markus-m3-auto“ aus motom001/dms-grundlagen).
 * Ab 5 die Anwendungsfälle mit mehreren Personen: 5 lädt Tom und Jonas ein, die folgenden wechseln zwischen ihnen.
 * Texte, Schritte und Stichwörter stehen in videos.json; hier steht nur, was im Browser passiert.
 * Jedes Video gibt es auf Deutsch und Englisch: t(deutsch, englisch) wählt den Text der Oberfläche, nach dem gesucht wird
 * (aus shared/src/sprachen). Namen aus Paketen und Demo-Daten bleiben in beiden Sprachen deutsch.
 * Ein neues Video: Eintrag in videos.json (gleiche id) und hier eine Funktion, die h.schritt(1 …) aufruft.
 * Was nicht ins Bild gehört (eine Aufgabe, die schon da sein soll), legt `vorher` über die API an; `nachher` räumt auf.
 */

/**
 * Das Auto und was dazugehört, aus den Demo-Daten. Die Titel entstehen aus den Werten dort (`lebenslauf.yaml`); ändern
 * die sich, stimmen sie hier nicht mehr und der erste Film, der die Mappe sucht, meldet es. Das Datum im Titel schreibt
 * ein englisches Ablago mit Schrägstrichen.
 */
const AUTO = 'Vela Kombi – AF-MW 714';
// Ohne ^: Vor dem Titel einer geänderten Mappe steht in der Liste noch ein Punkt mit eigenem Text.
const VERSICHERUNG = /(Versicherung|Insurance) – Kfz-Versicherung/;
const HU = /^HU 05\/2025 – Vela Kombi/;
const RUECKRUF = /^Rückruf – Vela Kombi/;
/** Rechnungen der Werkstatt: Kennzeichenbeleuchtung, Bremsen und die Inspektion aus „Neue Post ablegen“. */
const RECHNUNG_LICHT = /Feldmann.*: 28[./]05[./]2025/;
const RECHNUNG_BREMSEN = /Feldmann.*: 17[./]10[./]2023/;
const RECHNUNG_INSPEKTION = /Feldmann.*: 03[./]09[./]2024/;

/** Suchfeld oben in der Kopfleiste. */
const suchfeld = (s) => s.getByRole('banner').getByRole('searchbox').first();
/** Die Spalte mit der Liste und die mit der geöffneten Mappe. */
const liste = (s) => s.getByRole('region', { name: 'Mappen', exact: true });
const mappe = (s) => s.getByRole('region', { name: 'Mappe', exact: true });
/** Das Menü „Mappe ▾“ neben dem Titel. */
const mappenMenue = (s) => mappe(s).getByRole('button', { name: 'Mappe', exact: true });
/** Der Knopf mit dem Namen oben rechts; abwesend trägt er einen Hinweis hinter dem Namen. */
const kontoKnopf = (s, name) => s.getByRole('banner').getByRole('button', { name: new RegExp(`^${name}(\\s|$)`) });
/** Das Textfeld der Notizen einer Mappe. */
const notizfeld = (s) => s.getByRole('region', { name: 'Notizen' }).getByRole('textbox', { name: 'Text' });

/**
 * Oben suchen und die Mappe mit diesem Titel aus der Trefferliste öffnen. Ein Text muss genau passen, denn der Titel des
 * Autos steht auch in denen seiner Gutachten und HU-Berichte.
 */
async function oeffne(h, suche, titel) {
  const { s, pause, klick, tippe } = h;
  await tippe(suchfeld(s), suche);
  await s.keyboard.press('Enter');
  await pause(1800);
  await klick(
    liste(s)
      .getByText(titel, { exact: typeof titel === 'string' })
      .first(),
  );
  await mappe(s).getByRole('tablist').waitFor({ timeout: 30000 });
  await pause(1200);
}

/** Eine Ansicht links öffnen (z. B. „Zu erledigen“), egal welche Zahl oder welcher Hinweis daneben steht. */
async function ansicht(h, name) {
  await h.klick(
    h.s
      .getByRole('link', { name: new RegExp(`^${name}(\\s|$)`) })
      .filter({ visible: true })
      .first(),
  );
  await h.pause(1200);
}

/** Text tippen und darin jemanden mit @ erwähnen: vor, @anfang, Vorschlag wählen, nach. */
async function mitErwaehnung(h, feld, vor, anfang, vorschlag, nach) {
  const { s, pause, hin } = h;
  await hin(feld);
  await feld.click();
  await feld.pressSequentially(`${vor}@${anfang}`, { delay: 90 });
  const option = s.getByRole('listbox').getByRole('option', { name: vorschlag });
  await option.waitFor({ timeout: 15000 });
  await pause(1500);
  await hin(option);
  await option.click();
  await pause(600);
  await feld.pressSequentially(nach, { delay: 90 });
  await pause(500);
}

/**
 * Benutzerwechsel im Bild: Menü unter dem Namen → Abmelden → Kachel → Passwort. Die Ablage meldet sich nur mit
 * Passwort an; darum stehen auf der Anmeldeseite die Kacheln aller Personen.
 */
/** Mein Konto ist ein Fenster über der Ablage (#2198): mit dem Kreuz oben rechts schließen, zurück in die Ablage. */
async function kontoSchliessen(h) {
  await h.klick(h.s.locator('.kontofenster .ba-dialog__close'));
  await h.pause(1200);
}

async function wechsle(h, name) {
  const { s, pause, klick, tippe } = h;
  await klick(kontoKnopf(s, h.wer));
  await klick(
    s
      .getByRole('menuitem', { name: 'Abmelden' })
      .or(s.getByRole('button', { name: 'Abmelden', exact: true }))
      .first(),
  );
  const kacheln = s.getByRole('list', { name: 'Wer bist du?' });
  await kacheln.waitFor({ timeout: 30000 });
  await pause(1200);
  await klick(kacheln.getByRole('button', { name, exact: true }));
  await tippe(s.getByLabel('Passwort', { exact: true }), h.passwort);
  await klick(s.getByRole('button', { name: 'Anmelden', exact: true }));
  await kontoKnopf(s, name).waitFor({ timeout: 60000 });
  h.wer = name;
  h.gewechselt = true;
  // Wer verwalten darf, landet nach der Anmeldung in der Werkbank; die Videos spielen in der Ablage.
  if (/\/werkbank/.test(s.url())) await klick(s.getByRole('banner').getByRole('link', { name: 'Ablage', exact: true }));
  await pause(1500);
}

/** Vorbereitung über die API, vor der Aufnahme (Werkzeug w aus aufnehmen.mjs). Gibt Daten für den Film zurück. */
export const vorher = {
  async 'aufgabe-vergeben'(w) {
    // Jonas braucht ein Passwort; die Einladung liegt seit „Personen einladen“ bereit (nachher dort).
    return { rueckruf: await w.mappe(RUECKRUF) };
  },
  async abwesenheit(w) {
    // Eine offene Aufgabe von Tom, damit Ablago beim Einschalten an sie erinnert.
    const id = await w.mappe(VERSICHERUNG);
    await w.api('Tom', 'POST', `/api/mappen/${id}/aufgaben`, {
      empfaengerId: await w.benutzer('Lena'),
      text: 'Beitragsrechnung prüfen',
    });
  },
  async 'zu-erledigen'(w) {
    await w.allesErledigt('Lena');
    const lena = await w.benutzer('Lena');
    const auto = await w.mappe(new RegExp(`^${AUTO}`));
    const versicherung = await w.mappe(VERSICHERUNG);
    const rechnung = await w.mappe(RECHNUNG_LICHT);
    await w.api('Tom', 'POST', `/api/mappen/${rechnung}/aufgaben`, { empfaengerId: lena, text: 'Bitte ablegen, ist bezahlt' });
    await w.api('Jonas', 'POST', `/api/mappen/${auto}/aufgaben`, { empfaengerId: lena, text: 'Darf ich am Samstag das Auto haben?' });
    await w.api('Lena', 'POST', `/api/mappen/${versicherung}/ablaeufe`, {
      vorlage: 'erinnern',
      empfaengerId: lena,
      datum: w.tag(0),
      text: 'Schadenfreiheitsrabatt prüfen',
    });
  },
};

/** Aufräumen nach einem Video, damit das nächste wie gewohnt beginnt. */
export const nachher = {
  async 'paket-installieren'(w) {
    // Ab hier hat die Ablage ein Auto. Die Mappen, die ein Film öffnet, bekommen ihr Dokument.
    await w.demodaten();
    await w.hochladen(VERSICHERUNG, '03-versicherungsschein.pdf');
    await w.hochladen(RECHNUNG_BREMSEN, '09-bremsen-2023.pdf');
    await w.hochladen(HU, '12-hu-bericht-2025.pdf');
    await w.hochladen(RECHNUNG_LICHT, '13-kennzeichenbeleuchtung-2025.pdf');
    await w.hochladen(RUECKRUF, '23-rueckruf-anschreiben.pdf');
  },
  async 'personen-einladen'(w, d) {
    // Jonas nimmt seine Einladung außerhalb des Bildes an; Tom hat es im Video getan.
    if (d.jonas) await w.einladungAnnehmen(d.jonas);
  },
  async abwesenheit(w) {
    await w.api('Lena', 'PUT', '/api/konto/abwesenheit', { an: false, von: null, bis: null, vertreterId: await w.benutzer('Tom') });
    for (const name of ['Lena', 'Tom']) await w.allesErledigt(name);
  },
};

/** Nachgestellte Antworten für „Postfach verbinden“: eine eigene Domain bei einem Hoster und zwei passende E-Mails. */
const MAILSERVER = {
  domain: 'example.org',
  gefragt: ['DNS (example.org)'],
  fund: { host: 'imap.ionos.de', port: 993, verbindung: 'ssl', quelle: 'mx', anbieter: 'ionos', benutzer: 'adresse', bei: null },
};
const MAILPROBE = {
  ok: true,
  anzahl: 2,
  mails: [
    { betreff: 'Ihre Rechnung für November', absender: 'Stadtwerke Musterstadt', datum: '2026-11-20T08:15:00.000Z' },
    { betreff: 'Kontoauszug 11/2026', absender: 'Musterbank', datum: '2026-11-18T06:00:00.000Z' },
  ],
};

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
    await tippe(s.getByLabel(t(/Name deiner Ablage/, /Name of your library/)), t('Familie Becker', 'The Becker Family'));
    await klick(s.getByRole('button', { name: t('Weiter', 'Continue') }));
    await s.getByRole('heading', { name: t('Dein Konto', 'Your account') }).waitFor();
    await schritt(4);
    // #2253: vorgewählt ist „Mit E-Mail-Adresse und Passwort“; der Film wählt „Nur mit Passwort“, weil die übrigen Filme
    // sich über die Kachel anmelden (aufnehmen.mjs).
    await klick(s.getByRole('radio', { name: t(/^Nur mit Passwort/, /^With a password only/) }));
    await pause(1200);
    await tippe(s.getByLabel('Name', { exact: true }), 'Lena');
    await tippe(s.getByLabel(t('Passwort', 'Password'), { exact: true }), h.passwort);
    await tippe(s.getByLabel(t('Passwort wiederholen', 'Repeat password')), h.passwort);
    await klick(s.getByRole('button', { name: t('Weiter', 'Continue') }));
    await s.getByRole('heading', { name: t('Wofür nutzt du Ablago?', 'What will you use Ablago for?') }).waitFor();
    await schritt(5);
    await klick(s.getByRole('radio', { name: t(/^Für zu Hause/, /^For home/) }));
    await pause(800);
    // Ohne die Demo-Daten von Lena (#1918): Sie legen über 80 Schreiben in „Neue Post“, und die Post der folgenden Videos
    // ginge darin unter. Was die Videos brauchen, lädt nachher['paket-installieren'].
    await klick(s.getByRole('radio', { name: t(/^Nein, gleich leer/, /^No, start empty/) }));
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
    // Seit #2208 im Reiter „Verfügbar“.
    await klick(s.getByRole('tab', { name: t(/^Verfügbar/, /^Available/) }));
    await pause(1000);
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
    // Der Ablauf läuft im großen Fenster (#2208).
    const blatt = s.getByRole('dialog');
    await hin(blatt.getByText(/Weitere Funktionen|More functions|Further functions/).first());
    await pause(1500);
    await klick(blatt.getByRole('button', { name: t(/^Weiter mit/, /^Continue with/) }));
    for (let i = 0; i < 6; i++) {
      await pause(1500);
      const b = s.getByRole('button', { name: t(/^(Weiter|.*installieren$)/i, /^(Continue|Next|Install\b.*)/i) }).last();
      if (!(await b.isVisible().catch(() => false))) break;
      if (t(/installieren/i, /^Install/i).test(await b.innerText())) {
        await schritt(7);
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
    await schritt(8);
    await pause(3000);
    await sanft(300);
    await pause(2000);
    await schritt(9);
    await klick(s.getByRole('button', { name: t('Verwaltung beenden', 'End administration') }));
    await pause(2000);
    await klick(s.getByRole('link', { name: /^(Fahrzeuge|Vehicles)/ }).last());
    await pause(3500);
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
    await hin(s.getByRole('group', { name: t('Vorschläge', 'Suggestions') }));
    await pause(2500);
    await h.zeige(h.breite * 0.7, h.hoehe * 0.55);
    await schritt(4);
    // Bis „Betrifft“ mit dem Auto, vorbei an Betrag, Rechnungsnummer, Fälligkeit, „Bezahlt per“ und Konto.
    for (let i = 0; i < 6; i++) {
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
    await klick(s.getByText(AUTO, { exact: true }).first());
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
    // In der Mappe, nicht in den Treffern links daneben, wo dieselben Titel stehen.
    const verknuepft = s.getByRole('region', { name: t('Mappe', 'Folder'), exact: true });
    await klick(verknuepft.getByText(RECHNUNG_INSPEKTION).first());
    await pause(3500);
    await schritt(6);
    await s.goBack();
    await pause(2000);
    await klick(s.getByRole('tab', { name: t(/Verknüpfungen/, /^Links/) }));
    await pause(1200);
    await klick(verknuepft.getByText(HU).first());
    await pause(4000);
  },
  async 'personen-einladen'(h) {
    const { s, pause, schritt, hin, sanft, klick, tippe } = h;
    await s.goto(`${h.basis}/ablage`);
    await pause(1500);
    await schritt(1);
    await klick(s.getByRole('banner').getByRole('link', { name: 'Werkbank', exact: true }));
    await pause(1200);
    const verwalten = s.getByRole('button', { name: 'Ablago verwalten' });
    if (await verwalten.isVisible().catch(() => false)) await klick(verwalten);
    await pause(1200);
    await schritt(2);
    await klick(s.getByRole('link', { name: /^Benutzer\s*\d*$/ }).first());
    await pause(2000);
    /** Legt eine Person an und gibt den Link zurück, mit dem sie ihr Passwort setzt. */
    const anlegen = async (name) => {
      await klick(s.getByRole('link', { name: '+ Benutzer' }));
      await pause(1200);
      await tippe(s.getByLabel('Name', { exact: true }), name);
      await pause(800);
      await klick(s.getByRole('button', { name: /^Benutzer anlegen/ }));
      await s.getByRole('heading', { name: `${name} ist angelegt` }).waitFor({ timeout: 30000 });
      return await s.getByRole('textbox', { name: 'Link zum Passwort setzen' }).inputValue();
    };
    await schritt(3);
    const tom = await anlegen('Tom');
    await pause(1500);
    await schritt(4);
    await hin(s.getByRole('textbox', { name: 'Link zum Passwort setzen' }));
    await pause(1500);
    await hin(s.getByRole('button', { name: 'Kopieren' }));
    await pause(800);
    await hin(s.getByRole('button', { name: 'Als QR-Code zeigen' }));
    await pause(2000);
    await schritt(5);
    // Erst zu Tom, sonst bleibt „+ Benutzer“ auf derselben Adresse und öffnet kein neues Formular.
    await klick(
      s
        .getByRole('link', { name: 'Zum Benutzer' })
        .or(s.getByRole('button', { name: 'Zum Benutzer' }))
        .first(),
    );
    await pause(1200);
    h.daten.jonas = await anlegen('Jonas');
    await pause(1500);
    await schritt(6);
    await klick(
      s
        .getByRole('link', { name: 'Zum Benutzer' })
        .or(s.getByRole('button', { name: 'Zum Benutzer' }))
        .first(),
    );
    await pause(1500);
    await klick(s.getByText('Rollen und Rechte', { exact: true }).last());
    await pause(1200);
    await klick(s.getByRole('button', { name: 'Anzeigen', exact: true }));
    await pause(2000);
    await h.zeige(h.breite * 0.7, h.hoehe * 0.55);
    await sanft(300);
    await pause(2000);
    await schritt(7);
    await klick(s.getByRole('button', { name: 'Verwaltung beenden' }).first());
    await pause(1200);
    await klick(kontoKnopf(s, 'Lena'));
    await klick(
      s
        .getByRole('menuitem', { name: 'Abmelden' })
        .or(s.getByRole('button', { name: 'Abmelden', exact: true }))
        .first(),
    );
    await s.getByRole('list', { name: 'Wer bist du?' }).waitFor({ timeout: 30000 });
    await pause(1200);
    await s.goto(tom);
    h.gewechselt = true;
    await schritt(8);
    await tippe(s.getByLabel('Passwort', { exact: true }), h.passwort);
    await tippe(s.getByLabel('Passwort wiederholen'), h.passwort);
    // Rundgänge für Tom als gesehen markieren, sobald er angemeldet ist – sonst verdeckt das erste Fenster die Ablage.
    const angemeldet = s.waitForResponse((r) => r.url().includes('/api/konto/passwort-setzen'), { timeout: 30000 });
    await klick(s.getByRole('button', { name: 'Passwort speichern und anmelden' }));
    await angemeldet;
    await h.rundgaengeGesehen();
    h.wer = 'Tom';
    await kontoKnopf(s, 'Tom').waitFor({ timeout: 60000 });
    await s.goto(`${h.basis}/ablage`);
    await schritt(9);
    await pause(2000);
    await hin(kontoKnopf(s, 'Tom'));
    await pause(2500);
  },

  async 'notiz-erwaehnen'(h) {
    const { s, pause, schritt, hin, klick } = h;
    await s.goto(`${h.basis}/ablage`);
    await pause(1500);
    await schritt(1);
    await oeffne(h, 'Kombi', AUTO);
    await schritt(2);
    await klick(mappe(s).getByRole('tab', { name: /^Notizen/ }));
    await pause(1500);
    await schritt(3);
    await mitErwaehnung(h, notizfeld(s), 'Die HU ist im Mai fällig. ', 'To', 'Benutzer · Tom', ' machst du bitte einen Termin?');
    await pause(1000);
    await schritt(4);
    await klick(s.getByRole('button', { name: 'Notiz hinzufügen' }));
    await pause(2500);
    await schritt(5);
    await wechsle(h, 'Tom');
    await schritt(6);
    await ansicht(h, 'Zu erledigen');
    await pause(1500);
    await schritt(7);
    await klick(liste(s).getByText(AUTO).first());
    await pause(1500);
    await hin(mappe(s).getByText('Du wurdest erwähnt').first());
    await pause(2500);
    await schritt(8);
    await mitErwaehnung(h, notizfeld(s), 'Termin steht: 12.05., 8 Uhr. ', 'Le', 'Benutzer · Lena', ' Danke!');
    await klick(s.getByRole('button', { name: 'Notiz hinzufügen' }));
    await pause(2000);
    await schritt(9);
    await klick(mappe(s).getByRole('button', { name: 'Erledigt', exact: true }).first());
    await pause(2500);
    await schritt(10);
    await wechsle(h, 'Lena');
    await ansicht(h, 'Zu erledigen');
    await klick(liste(s).getByText(AUTO).first());
    await pause(1500);
    await h.zeige(h.breite * 0.7, h.hoehe * 0.6);
    await pause(3000);
    await klick(mappe(s).getByRole('button', { name: 'Erledigt', exact: true }).first());
    await pause(1500);
    await schritt(11);
    await klick(mappe(s).getByRole('tab', { name: /^Historie/ }));
    await pause(2000);
    await h.zeige(h.breite * 0.7, h.hoehe * 0.6);
    await pause(3000);
  },

  async 'aufgabe-vergeben'(h) {
    const { s, pause, schritt, hin, klick, tippe } = h;
    const titel = RUECKRUF;
    await s.goto(`${h.basis}/ablage`);
    await pause(1500);
    await schritt(1);
    await oeffne(h, 'Rückruf', titel);
    await hin(mappe(s).getByRole('heading', { level: 1 }));
    await pause(2000);
    await schritt(2);
    await klick(mappenMenue(s));
    await klick(s.getByRole('menuitem', { name: 'Aufgabe vergeben' }));
    await pause(1200);
    await schritt(3);
    const fuer = mappe(s).getByRole('combobox', { name: 'Für' });
    await hin(fuer);
    await fuer.selectOption({ label: 'Tom' });
    await pause(800);
    await tippe(mappe(s).getByRole('textbox', { name: 'Was ist zu tun?' }), 'Werkstatttermin für das Software-Update machen');
    await klick(mappe(s).getByRole('button', { name: 'Aufgabe vergeben' }));
    await pause(2500);
    await schritt(4);
    await wechsle(h, 'Tom');
    await ansicht(h, 'Zu erledigen');
    await klick(liste(s).getByText(titel).first());
    await pause(2500);
    await schritt(5);
    await klick(mappe(s).getByRole('button', { name: 'Weitergeben', exact: true }).first());
    await pause(1000);
    const an = s
      .getByRole('combobox')
      .filter({ has: s.getByRole('option', { name: 'Jonas' }) })
      .last();
    await hin(an);
    await an.selectOption({ label: 'Jonas' });
    await pause(800);
    await klick(s.getByRole('button', { name: 'Weitergeben', exact: true }).last());
    await pause(2500);
    await schritt(6);
    await wechsle(h, 'Jonas');
    await ansicht(h, 'Zu erledigen');
    await klick(liste(s).getByText(titel).first());
    await pause(2500);
    await schritt(7);
    await klick(mappe(s).getByRole('button', { name: 'Erledigt', exact: true }).first());
    await pause(2500);
    await schritt(8);
    await wechsle(h, 'Lena');
    await oeffne(h, 'Rückruf', titel);
    await klick(mappe(s).getByRole('tab', { name: /^Historie/ }));
    await pause(2000);
    await h.zeige(h.breite * 0.7, h.hoehe * 0.6);
    await pause(3500);
  },

  async 'favorit-benachrichtigung'(h) {
    const { s, pause, schritt, hin, sanft, klick, tippe } = h;
    const titel = VERSICHERUNG;
    await s.goto(`${h.basis}/ablage`);
    await pause(1000);
    await wechsle(h, 'Tom');
    await schritt(1);
    await oeffne(h, 'Kfz', titel);
    await schritt(2);
    const stern = mappe(s).getByRole('button', { name: 'Zu den Favoriten' });
    await hin(stern);
    await pause(2000);
    await stern.click();
    await pause(2000);
    await schritt(3);
    await klick(kontoKnopf(s, 'Tom'));
    await klick(
      s
        .getByRole('menuitem', { name: 'Mein Konto' })
        .or(s.getByRole('link', { name: 'Mein Konto' }))
        .first(),
    );
    await pause(1200);
    await klick(
      s
        .getByRole('link', { name: /^Benachrichtigungen/ })
        .or(s.getByText('Benachrichtigungen', { exact: true }))
        .first(),
    );
    await pause(1500);
    await klick(s.getByText('Favoriten', { exact: true }).last());
    await pause(1500);
    await h.zeige(h.breite * 0.7, h.hoehe * 0.45);
    await pause(3000);
    await kontoSchliessen(h);
    await schritt(4);
    await wechsle(h, 'Lena');
    await oeffne(h, 'Kfz', titel);
    const betrag = mappe(s)
      .getByRole('textbox', { name: /^Betrag/ })
      .first();
    await tippe(betrag, '548,60');
    await pause(800);
    await klick(s.getByRole('button', { name: 'Mappe speichern' }));
    await pause(2500);
    await schritt(5);
    await wechsle(h, 'Tom');
    await hin(s.getByRole('main').getByText('Zu erledigen').first());
    await pause(2000);
    await schritt(6);
    await ansicht(h, 'Zu erledigen');
    await hin(liste(s).getByText(titel).first());
    await pause(3000);
    await schritt(7);
    await klick(liste(s).getByText(titel).first());
    await pause(1500);
    await klick(mappe(s).getByRole('tab', { name: /^Historie/ }));
    await pause(1500);
    const auf = mappe(s).getByRole('button', { name: 'Alle Einträge aufklappen' });
    if (await auf.isVisible().catch(() => false)) await klick(auf);
    await pause(1000);
    await h.zeige(h.breite * 0.7, h.hoehe * 0.6);
    await sanft(150);
    await pause(3500);
  },

  async abwesenheit(h) {
    const { s, pause, schritt, hin, klick } = h;
    await s.goto(`${h.basis}/ablage`);
    await pause(1500);
    await schritt(1);
    await klick(kontoKnopf(s, 'Lena'));
    await klick(
      s
        .getByRole('menuitem', { name: 'Mein Konto' })
        .or(s.getByRole('link', { name: 'Mein Konto' }))
        .first(),
    );
    await pause(1200);
    await klick(
      s
        .getByRole('link', { name: /^Abwesenheit/ })
        .or(s.getByText('Abwesenheit', { exact: true }))
        .first(),
    );
    await pause(1500);
    await schritt(2);
    await klick(
      s
        .getByRole('switch', { name: /Abwesend/ })
        .or(s.getByRole('checkbox', { name: /Abwesend/ }))
        .first(),
    );
    await pause(800);
    const tag = (n) => new Date(Date.now() + n * 86400000).toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
    await hin(s.getByLabel(/^Von/));
    await s.getByLabel(/^Von/).fill(tag(0));
    await pause(800);
    await hin(s.getByLabel(/^Bis/));
    await s.getByLabel(/^Bis/).fill(tag(14));
    await pause(800);
    const vertreter = s.getByRole('combobox', { name: /^Vertreter/ });
    await hin(vertreter);
    await vertreter.selectOption({ label: 'Tom' });
    await pause(800);
    await klick(s.getByRole('button', { name: 'Speichern', exact: true }));
    await pause(2500);
    await schritt(3);
    await h.zeige(h.breite * 0.5, h.hoehe * 0.5);
    await pause(3500);
    await kontoSchliessen(h);
    await schritt(4);
    await klick(kontoKnopf(s, 'Lena'));
    await pause(2500);
    await s.keyboard.press('Escape');
    await pause(800);
    await schritt(5);
    await wechsle(h, 'Jonas');
    await oeffne(h, 'Kombi', AUTO);
    await klick(mappe(s).getByRole('tab', { name: /^Notizen/ }));
    await pause(1200);
    await schritt(6);
    await mitErwaehnung(h, notizfeld(s), 'Die Reifen sind runter. ', 'Le', /^Benutzer · Lena/, ' Brauchen wir neue?');
    await klick(s.getByRole('button', { name: 'Notiz hinzufügen' }));
    await pause(2500);
    await schritt(7);
    await wechsle(h, 'Tom');
    await ansicht(h, 'Zu erledigen');
    await h.zeige(h.breite * 0.3, h.hoehe * 0.45);
    await pause(3500);
    await schritt(8);
    await klick(liste(s).getByText(AUTO).first());
    await pause(1500);
    await klick(mappe(s).getByRole('tab', { name: /^Historie/ }));
    await pause(2000);
    await h.zeige(h.breite * 0.7, h.hoehe * 0.6);
    await pause(3500);
  },

  async erinnern(h) {
    const { s, pause, schritt, hin, klick, tippe } = h;
    const titel = VERSICHERUNG;
    await s.goto(`${h.basis}/ablage`);
    await pause(1500);
    await schritt(1);
    await oeffne(h, 'Kfz', titel);
    await pause(1500);
    await schritt(2);
    await klick(mappenMenue(s));
    await klick(s.getByRole('menuitem', { name: 'Erinnern', exact: true }));
    await pause(1200);
    await schritt(3);
    const am = mappe(s).getByLabel('Am', { exact: true });
    await hin(am);
    await am.fill(new Date(Date.now() + 10 * 86400000).toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' }));
    await pause(800);
    await tippe(mappe(s).getByRole('textbox', { name: 'Woran?' }), 'Angebote vergleichen');
    await klick(mappe(s).getByRole('button', { name: 'Erinnern', exact: true }));
    await pause(2500);
    await schritt(4);
    await hin(mappe(s).getByText('Geplant').first());
    await pause(3000);
    await schritt(5);
    await ansicht(h, 'Zu erledigen');
    await klick(
      s
        .getByRole('radio', { name: 'Monat' })
        .or(s.getByRole('button', { name: 'Monat', exact: true }))
        .or(s.getByRole('tab', { name: 'Monat' }))
        .first(),
    );
    await pause(2000);
    // Der Kalender zeigt die Mappe am Tag der Erinnerung; liegt er im nächsten Monat, einmal weiterblättern.
    const eintrag = s.getByText(/Versicherung – Kfz-Versicherung/).first();
    const imMonat = new Date(Date.now() + 10 * 86400000).getMonth() === new Date().getMonth();
    if (!imMonat) {
      await klick(s.getByRole('button', { name: /Nächster Monat|nächsten Monat|weiter/i }).first());
      await pause(1500);
    }
    await hin(eintrag);
    await pause(3000);
    await schritt(6);
    await klick(
      s
        .getByRole('radio', { name: 'Jahr' })
        .or(s.getByRole('button', { name: 'Jahr', exact: true }))
        .or(s.getByRole('tab', { name: 'Jahr' }))
        .first(),
    );
    await pause(2000);
    await h.zeige(h.breite * 0.6, h.hoehe * 0.5);
    await pause(3500);
  },

  async 'zu-erledigen'(h) {
    const { s, pause, schritt, hin, klick } = h;
    await s.goto(`${h.basis}/ablage/start`);
    await pause(1500);
    await schritt(1);
    await hin(s.getByRole('main').getByText('Zu erledigen').first());
    await pause(2000);
    await ansicht(h, 'Zu erledigen');
    await klick(
      s
        .getByRole('radio', { name: 'Liste' })
        .or(s.getByRole('button', { name: 'Liste', exact: true }))
        .or(s.getByRole('tab', { name: 'Liste' }))
        .first(),
    ).catch(() => {});
    await pause(1500);
    await schritt(2);
    await h.zeige(h.breite * 0.3, h.hoehe * 0.35);
    await pause(1200);
    await h.zeige(h.breite * 0.3, h.hoehe * 0.6);
    await pause(1500);
    // Dasselbe als Monat und zurück; daraus schneidet nachbearbeiten.py den Loop für die Startseite (#1914).
    await klick(s.getByRole('radio', { name: 'Monat', exact: true }));
    await pause(3000);
    await klick(s.getByRole('radio', { name: 'Liste', exact: true }));
    await pause(1500);
    /** Eintrag öffnen und erledigen. */
    const erledigen = async (titel) => {
      await klick(liste(s).getByText(titel).first());
      await pause(2000);
      await klick(mappe(s).getByRole('button', { name: 'Erledigt', exact: true }).first());
      await pause(2000);
    };
    await schritt(3);
    await erledigen(RECHNUNG_LICHT);
    await schritt(4);
    await erledigen(VERSICHERUNG);
    await schritt(5);
    await klick(liste(s).getByText(AUTO).first());
    await pause(2000);
    await klick(mappe(s).getByRole('button', { name: 'Weitergeben', exact: true }).first());
    await pause(1000);
    const an = s
      .getByRole('combobox')
      .filter({ has: s.getByRole('option', { name: 'Tom' }) })
      .last();
    await hin(an);
    await an.selectOption({ label: 'Tom' });
    await pause(800);
    await klick(s.getByRole('button', { name: 'Weitergeben', exact: true }).last());
    await pause(2500);
    await schritt(6);
    await ansicht(h, 'Start');
    await hin(s.getByRole('main').getByText('Zu erledigen').first());
    await pause(3500);
  },

  async papierkorb(h) {
    const { s, pause, schritt, hin, klick } = h;
    const titel = RECHNUNG_BREMSEN;
    await s.goto(`${h.basis}/ablage`);
    await pause(1500);
    await schritt(1);
    await oeffne(h, 'Bremsen', titel);
    await pause(1200);
    await klick(mappe(s).getByRole('button', { name: 'Mappe löschen', exact: true }));
    await pause(1500);
    // Die Rückfrage: ihr letzter Knopf bestätigt.
    await klick(s.getByRole('alertdialog').getByRole('button').last());
    await pause(2500);
    await schritt(2);
    await h.zeige(h.breite * 0.3, h.hoehe * 0.5);
    await pause(2000);
    await schritt(3);
    await ansicht(h, 'Papierkorb');
    await pause(1500);
    await h.zeige(h.breite * 0.55, h.hoehe * 0.3);
    await pause(2500);
    await schritt(4);
    await klick(s.getByText(titel).first());
    await pause(1500);
    await klick(s.getByRole('button', { name: /^Wiederherstellen/ }).first());
    await pause(2500);
    await schritt(5);
    // Ablago öffnet die wiederhergestellte Mappe; „Betrifft“ zeigt das Auto wie vorher.
    await hin(mappe(s).getByText(AUTO).first());
    await pause(3500);
  },

  async 'schwaerzen-stempel'(h) {
    const { s, pause, schritt, hin, sanft, klick, tippe } = h;
    const titel = RECHNUNG_INSPEKTION;
    await s.goto(`${h.basis}/ablage`);
    await pause(1500);
    await schritt(1);
    await oeffne(h, 'Inspektion', titel);
    await klick(mappe(s).getByRole('tab', { name: /^Dokumente/ }));
    await pause(2000);
    await schritt(2);
    await klick(
      mappe(s)
        .getByRole('button', { name: /^Weitere Handlungen für/ })
        .first(),
    );
    await klick(s.getByText('Schwärzen …', { exact: true }));
    await pause(2500);
    await schritt(3);
    await tippe(mappe(s).getByPlaceholder(/Name oder IBAN/), 'Winkler');
    await klick(mappe(s).getByRole('button', { name: 'Hinzufügen', exact: true }));
    await pause(1200);
    const iban = mappe(s).getByRole('checkbox', { name: /IBAN/ }).first();
    if (await iban.isVisible().catch(() => false)) {
      await hin(iban);
      await iban.check();
      await pause(1000);
    }
    await schritt(4);
    await klick(mappe(s).getByRole('button', { name: 'Geschwärzt speichern' }));
    await pause(1500);
    // „Endgültig schwärzen?“ – bestätigen.
    await klick(s.getByRole('alertdialog').getByRole('button', { name: 'Schwärzen', exact: true }));
    await pause(4000);
    await schritt(5);
    await klick(
      mappe(s)
        .getByRole('button', { name: /^Weitere Handlungen für/ })
        .first(),
    );
    await klick(s.getByText('Mit Stempel …', { exact: true }));
    await pause(2000);
    await schritt(6);
    const text = s.getByRole('textbox', { name: /Text|Stempel/ }).last();
    if (await text.isVisible().catch(() => false)) await tippe(text, 'Kopie für Kfz-Versicherung');
    await pause(3000);
    await schritt(7);
    const dl = s.waitForEvent('download', { timeout: 60000 });
    await klick(mappe(s).getByRole('button', { name: 'Herunterladen', exact: true }).last());
    await (await dl).cancel().catch(() => {});
    await pause(2500);
    await klick(mappe(s).getByRole('tab', { name: /^Historie/ }));
    await pause(2000);
    await h.zeige(h.breite * 0.7, h.hoehe * 0.6);
    await pause(3000);
  },

  async sicherung(h) {
    const { s, pause, schritt, hin, klick, tippe } = h;
    await s.goto(`${h.basis}/ablage`);
    await pause(1500);
    await schritt(1);
    await klick(s.getByRole('banner').getByRole('link', { name: 'Werkbank', exact: true }));
    await pause(1200);
    const verwalten = s.getByRole('button', { name: 'Ablago verwalten' });
    if (await verwalten.isVisible().catch(() => false)) await klick(verwalten);
    await pause(1500);
    await schritt(2);
    await klick(s.getByRole('link', { name: /^Sicherung/ }).first());
    await pause(1500);
    await hin(s.getByText(/Erste Sicherung und Probe erfolgreich|Letzte Sicherung/).first());
    await pause(3500);
    await schritt(3);
    await tippe(s.getByRole('textbox', { name: /^Wozu/ }), 'Vor dem Aufräumen');
    await klick(s.getByRole('button', { name: 'Jetzt sichern', exact: true }));
    await s
      .getByText('Vor dem Aufräumen')
      .nth(1)
      .waitFor({ timeout: 180000 })
      .catch(() => {});
    await pause(2500);
    await schritt(4);
    await klick(s.getByRole('button', { name: 'Prüfen', exact: true }).first());
    await pause(3000);
    await schritt(5);
    await klick(s.getByRole('link', { name: /^Übersicht/ }).first());
    await pause(2500);
    await h.zeige(h.breite * 0.6, h.hoehe * 0.45);
    await pause(3000);
    await schritt(6);
    await klick(s.getByRole('button', { name: 'Verwaltung beenden' }).first());
    await pause(2500);
  },

  async 'postfach-verbinden'(h) {
    const { s, pause, schritt, klick, tippe } = h;
    // Kein echtes Postfach in der Aufnahme: Server-Suche, Probe und Speichern sind nachgestellt, es geht nichts ins Netz.
    let angelegt = [];
    await s.route('**/api/werkbank/postfaecher/finden', (r) => r.fulfill({ json: MAILSERVER }));
    await s.route('**/api/werkbank/postfaecher/probe', (r) => r.fulfill({ json: MAILPROBE }));
    await s.route('**/api/werkbank/postfaecher', (r) => {
      if (r.request().method() === 'POST') {
        const stand = { letzterAbruf: null, naechsterAbruf: null, fehlerFolge: 0, uebernommen: [], fehler: [] };
        const { passwort: _, absender, ...rest } = r.request().postDataJSON();
        angelegt = [{ ...rest, id: 'video-postfach', absender: [absender], passwortGesetzt: true, oauth: null, stand }];
      }
      return r.fulfill({ json: angelegt });
    });
    await s.goto(`${h.basis}/werkbank/postfaecher`);
    // Ist die Verwaltung noch an, steht die Liste schon da.
    const verwalten = s.getByRole('button', { name: 'Ablago verwalten' }).first();
    const neu = s.getByRole('link', { name: '+ Postfach', exact: true });
    await verwalten.or(neu).first().waitFor();
    if (!(await neu.isVisible())) await klick(verwalten);
    await neu.waitFor();
    await pause(1200);
    await schritt(1);
    await klick(neu);
    await pause(1500);
    await schritt(2);
    await tippe(s.locator('#pf-adresse'), 'lena@example.org');
    await s.keyboard.press('Tab');
    await pause(1200);
    await schritt(3);
    await pause(1500);
    await klick(s.getByRole('button', { name: /^(Ja, frag nach|Server suchen)$/ }));
    await schritt(4);
    await pause(2000);
    await klick(s.getByRole('button', { name: 'Ja, übernehmen' }));
    await schritt(5);
    await pause(2500);
    await tippe(s.locator('#pf-passwort'), 'nur-fuer-das-video');
    await schritt(6);
    await klick(s.getByRole('radio', { name: /Nur von bestimmten Absendern/ }));
    await tippe(s.locator('#pf-absender'), 'stadtwerke.example, musterbank.example');
    await pause(1000);
    await schritt(7);
    await klick(s.getByRole('button', { name: 'Zeigen, was ich holen würde' }));
    await s.getByText('Kontoauszug').first().waitFor();
    await pause(3500);
    await schritt(8);
    await klick(s.getByRole('button', { name: 'Postfach anlegen' }));
    await s.getByRole('heading', { name: 'lena@example.org' }).waitFor();
    await pause(3000);
    await s.unrouteAll({ behavior: 'wait' });
  },

  async 'paket-wuenschen'(h) {
    const { s, pause, schritt, klick, tippe } = h;
    // Der Katalog und die Meldung sind nachgestellt: Welche Pakete es gibt, ändert sich, und die Ablage der übrigen Videos
    // soll keine offene Bitte behalten.
    const haus = { id: 'haus', name: 'Haus', beschreibung: 'Zählerstände, Handwerker, Wartungen und Unterlagen zum Haus.' };
    let bitte = null;
    await s.goto(`${h.basis}/ablage`);
    await wechsle(h, 'Tom');
    const { benutzer } = await (await s.request.get(`${h.basis}/api/konto/status`, { headers: { 'x-dms': '1' } })).json();
    await s.route('**/api/konto/melden/pakete', (r) => r.fulfill({ json: [haus] }));
    await s.route('**/api/konto/melden/vorschlag', (r) =>
      r.fulfill({ json: { paket: /Handwerker/.test(r.request().postDataJSON().text) ? haus : null } }),
    );
    await s.route('**/api/konto/fehlermeldung', (r) => {
      const paket = { id: haus.id, name: haus.name };
      const offen = { angaben: {}, bilder: [], erledigt: null, erledigtVon: null, ausgang: null, antwort: null };
      const { text } = r.request().postDataJSON();
      bitte = { ...offen, id: 'video-bitte', anlass: 'paket', benutzerId: benutzer.id, erstellt: new Date().toISOString(), text, paket };
      return r.fulfill({ status: 201, json: { id: bitte.id } });
    });
    await s.route('**/api/konto/fehlermeldungen', (r) =>
      r.fulfill({ json: bitte ? [{ ...bitte, anfang: bitte.text, paket: haus.name }] : [] }),
    );
    await s.route(/\/api\/werkbank\/fehlermeldungen(\/video-bitte)?$/, (r) =>
      r.fulfill({ json: r.request().url().endsWith('video-bitte') ? bitte : [bitte] }),
    );
    await schritt(1);
    await klick(kontoKnopf(s, h.wer));
    const melden = s.getByRole('menuitem', { name: 'Melden' }).or(s.getByRole('link', { name: 'Melden', exact: true }));
    await klick(melden.first());
    await pause(1500);
    await schritt(2);
    await klick(s.getByRole('radio', { name: 'Ich brauche ein Paket' }));
    await pause(1000);
    await schritt(3);
    await tippe(s.getByRole('textbox', { name: 'Wofür brauchst du es?' }), 'Ich möchte Zählerstände und Rechnungen vom Handwerker sammeln');
    await s.getByText('Meinst du das Paket').first().waitFor();
    await schritt(4);
    await pause(2500);
    await klick(s.getByRole('button', { name: 'Ja, das meine ich' }));
    await pause(1000);
    await schritt(5);
    await klick(s.getByRole('button', { name: 'Meldung senden' }));
    await pause(2500);
    await kontoSchliessen(h);
    await wechsle(h, 'Lena');
    await schritt(6);
    await s.goto(`${h.basis}/werkbank/fehlermeldungen`);
    // Ist die Verwaltung noch an, steht die Liste schon da.
    const verwalten = s.getByRole('button', { name: 'Ablago verwalten' }).first();
    const eintrag = s.getByRole('link', { name: /^Paket „Haus“/ });
    await verwalten.or(eintrag).first().waitFor();
    if (!(await eintrag.isVisible())) await klick(verwalten);
    await klick(eintrag);
    await s.getByRole('link', { name: 'Paket ansehen' }).waitFor();
    await pause(3500);
    await s.unrouteAll({ behavior: 'wait' });
  },
};
