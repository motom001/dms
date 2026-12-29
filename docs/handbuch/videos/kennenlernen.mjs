/**
 * Die beiden Videos zum Kennenlernen (#2530): Lena zu Hause und Sabine Brandt im Betrieb, nach den Personas und
 * Lebensläufen aus motom001/dms-grundlagen. Jedes spielt in einem eigenen, frischen Ablago („ablage“ in videos.json),
 * denn das Gespräch beginnt beim ersten Besuch. `vorabEinrichten` geht davor ohne Aufnahme durch den
 * Einrichtungsassistenten; das passende Fragenpaket ist dort schon vorgewählt.
 * Was im Gespräch genannt wird, liegt danach in der Ablage: Das Papier am Ende ist aus demselben Lebenslauf.
 */

/** Je Ablage: Name, Person und wofür sie gedacht ist. */
const ABLAGEN = {
  zuhause: { name: ['Familie Becker', 'The Becker Family'], person: 'Lena Becker', wofuer: [/^Für zu Hause/, /^For home/] },
  betrieb: { name: ['Tischlerei Brandt', 'Brandt Joinery'], person: 'Sabine Brandt', wofuer: [/^Für die Arbeit/, /^For work/] },
};

/** Der Einrichtungsassistent ohne Umwege: nur mit Passwort, ohne Demo-Daten, mit den vorgeschlagenen Paketen. */
export async function vorabEinrichten(h, ablage) {
  const { s, t } = h;
  const a = ABLAGEN[ablage];
  const knopf = (de, en) => s.getByRole('button', { name: t(de, en), exact: true });
  const seite = (de, en) => s.getByRole('heading', { name: t(de, en) }).waitFor({ timeout: 120000 });
  const weiter = () => knopf('Weiter', 'Continue').click();
  await s.goto(`${h.basis}/`);
  await seite('Sprache', 'Language');
  // Beide Haushalte wohnen in Deutschland; der englische Browser schlägt sonst das Vereinigte Königreich vor (#2635).
  const land = s.locator('#einrichtung-land');
  await land.click();
  await land.fill(t('Deutschland', 'Germany'));
  await s.getByRole('option', { name: t(/^Deutschland/, /^Germany/) }).click();
  await weiter();
  await s.getByRole('button', { name: t(/^Neu einrichten/, /^Set up new/) }).click();
  await s.getByLabel(t(/Name deiner Ablage/, /Name of your library/)).fill(t(...a.name));
  await weiter();
  await s.getByRole('radio', { name: t(/^Nur mit Passwort/, /^With a password only/) }).check();
  await s.getByLabel('Name', { exact: true }).fill(a.person);
  await s.getByLabel(t('Passwort', 'Password'), { exact: true }).fill(h.passwort);
  await s.getByLabel(t('Passwort wiederholen', 'Repeat password')).fill(h.passwort);
  await weiter();
  await s.getByRole('radio', { name: t(...a.wofuer) }).check();
  await weiter();
  await seite('Was darf Ablago?', 'What may Ablago do?');
  await weiter();
  await seite('Was soll Ablago im Hintergrund können?', 'What should Ablago be able to do in the background?');
  await weiter();
  await seite('Optionales', 'Optional');
  await weiter();
  await knopf('Jetzt einrichten', 'Set up now').click();
  await s.getByRole('heading', { name: t(/ist eingerichtet/, /is set up/) }).waitFor({ timeout: 240000 });
  const blatt = s.waitForEvent('download');
  await s.getByRole('button', { name: t('Notfallblatt herunterladen', 'Download emergency sheet') }).click();
  await (await blatt).cancel().catch(() => {});
  await s
    .getByRole('button', { name: t('Später', 'Later') })
    .first()
    .click();
  await knopf('Einrichtung abschließen', 'Finish setup').click();
  await s
    .getByRole('link', { name: t('Werkbank', 'Workbench'), exact: true })
    .first()
    .waitFor({ timeout: 60000 });
  await h.rundgaengeGesehen();
  // Ablago hat sich eben schon vorgestellt und merkt sich das; im Video soll es der erste Besuch sein.
  await s.goto('about:blank');
  await h.ctx.request.post(`${h.basis}/api/konto/verwaltung/beenden`, { headers: { 'x-dms': '1' } });
  const optionen = { headers: { 'x-dms': '1' } };
  const { gespraech } = await (await h.ctx.request.get(`${h.basis}/api/kennenlernen`, optionen)).json();
  if (!gespraech) throw new Error('Das Paket mit den Fragen zum Kennenlernen fehlt');
  await h.ctx.request.put(`${h.basis}/api/kennenlernen/${gespraech.paket}`, {
    ...optionen,
    data: { zustand: 'neu', antworten: {}, andere: {} },
  });
}

/** Das Gesprächsfenster und was man darin antippt, im Tempo der Videos. */
function gespraech(h) {
  const { s, t, pause } = h;
  const d = s.getByRole('dialog', { name: t('Kennenlernen', 'Getting to know you') });
  const knopf = (de, en) => d.getByRole('button', { name: t(de, en), exact: true }).first();
  // Kennt Ablago schon Namen, schlägt das Feld sie vor und ist ein Auswahlfeld (#2658).
  const feld = (de, en) => {
    const o = { name: t(de, en), exact: true };
    return d.getByRole('textbox', o).or(d.getByRole('combobox', o)).first();
  };
  return {
    d,
    knopf,
    feld,
    /** Wartet auf die Seite mit dieser Überschrift und lässt Zeit zum Lesen. */
    async seite(de, en) {
      await d.getByRole('heading', { name: t(de, en) }).waitFor({ timeout: 30000 });
      await pause(900);
    },
    /** Antworten antippen, dann weiter. */
    async antworte(...antworten) {
      for (const [de, en] of antworten) await h.klick(knopf(de, en));
      await pause(500);
      await h.klick(knopf('Weiter', 'Next'));
    },
    /**
     * Die erste Seite „Wie heißt du?“ (dms-registry#455): Den Namen kennt Ablago vom Konto, die Anrede ist ein Klick.
     * Die Anschrift fragt es nur zu Hause.
     */
    async stelleVor(anschrift = []) {
      await this.seite('Wie heißt du?', 'What is your name?');
      await h.klick(knopf('Frau', 'Ms'));
      const felder = [
        ['Straße', 'Street'],
        ['Hausnummer', 'House number'],
        ['Postleitzahl', 'Postcode'],
        ['Ort', 'Town'],
      ];
      for (const [i, wert] of anschrift.entries()) await h.tippe(feld(...felder[i]), wert);
      await pause(1000);
      await h.klick(knopf('Weiter', 'Next'));
    },
    /** Ein Thema aus der Übersicht öffnen. */
    async thema(de, en) {
      await h.klick(d.getByRole('button', { name: new RegExp(`^${t(de, en)}: `) }));
    },
    /** „So einrichten“: Pakete und Mappen kommen mit einem Klick; warten, bis alles steht. */
    async richteEin() {
      await h.klick(knopf('So einrichten', 'Set it up'));
      const fertig = knopf('Zu meiner Ablage', 'To my library');
      await d
        .getByRole('heading', { name: t(/^(Fertig, alles|Fast fertig)/, /^(Done, everything|Almost done)/) })
        .waitFor({ timeout: 180000 });
      await pause(3500);
      await h.klick(fertig);
    },
  };
}

/**
 * Das Papier aus dem Lebenslauf auf der Startseite ablegen. Ablago erkennt daran eine Mappe aus dem Gespräch (`grund`
 * ist die Stelle, die es zeigt); der Film legt die neue Mappe an und zeigt, dass sie auf die aus
 * dem Gespräch (`ziel`) verweist; mit `reiter` geht er dorthin und öffnet diesen Reiter.
 */
async function ersterBrief(h, { papier, grund, ziel, reiter }) {
  const { s, t, pause, klick } = h;
  const waehler = s.waitForEvent('filechooser');
  await klick(s.getByRole('button', { name: t('Datei auswählen', 'Choose a file') }).first());
  await (await waehler).setFiles(h.dokument(papier));
  await grund.waitFor({ timeout: 90000 });
  await pause(2500);
  await h.hin(grund);
  await pause(4000);
  await klick(s.getByRole('button', { name: t('Mappe anlegen', 'Create folder'), exact: true }).last());
  const mappe = s.getByRole('region', { name: t('Mappe', 'Folder'), exact: true });
  const verweis = mappe.getByRole('link', { name: ziel }).first();
  await verweis.waitFor({ timeout: 60000 });
  await pause(1500);
  await h.schritt(10);
  if (reiter) {
    await klick(verweis);
    await mappe.getByRole('heading', { level: 1, name: ziel }).waitFor({ timeout: 30000 });
    await pause(1500);
    await klick(mappe.getByRole('tab', { name: reiter }));
  } else await h.hin(verweis);
  await pause(4000);
}

const ANSCHRIFT = ['Lindenstraße', '23', '34569', 'Ahornfeld'];
const TOM = 'Tom';
const RAD = 'Vento Trek 9';
const SAEGE = 'Formatkreissäge FK 3200';
const LIEFERANT = 'Maschinen Gerlach GmbH';
const JONAS = 'Jonas';

export const filme = {
  async 'kennenlernen-zuhause'(h) {
    const { s, pause, schritt, klick, tippe } = h;
    const g = gespraech(h);
    await s.goto(`${h.basis}/ablage`);
    await g.knopf('Ja, gern', 'Yes, please').waitFor({ timeout: 60000 });
    await schritt(1);
    // Der Auftritt dauert knapp sechs Sekunden, danach steht die Vorstellung da.
    await pause(7000);
    await klick(g.knopf('Ja, gern', 'Yes, please'));

    await schritt(2);
    await g.stelleVor(ANSCHRIFT);
    await g.seite(/Haushalt/, /household/);
    await tippe(g.feld('Wer noch?', 'Who else?'), TOM);
    await klick(g.knopf('Erwachsen', 'Adult'));
    await tippe(g.feld('Wer noch?', 'Who else?'), JONAS);
    await klick(g.knopf('Kind', 'Child'));
    await g.antworte();

    await g.seite('Wie wohnt ihr?', 'How do you all live?');
    await schritt(3);
    await g.antworte(['Zur Miete', 'Rented']);
    await g.seite(/unterwegs/, /get around/);
    await g.antworte(['Fahrrad oder E-Bike', 'Bicycle or e-bike']);
    await g.seite(/Papier heute/, /paper today/);
    await g.antworte(['Im Karton', 'In a box'], ['Im E-Mail-Postfach', 'In my mailbox']);

    await g.seite(/beruflich, Lena/, /do for a living/);
    await schritt(4);
    await g.antworte(['Angestellt', 'Employed']);
    await g.seite(/außerhalb eures Haushalts/, /outside your household/);
    await g.antworte(['Nein', 'No']);
    await g.seite(/nervt dich/, /annoys you/);
    await g.antworte(['Ich verpasse Fristen', 'I miss deadlines']);

    await g.seite(/^Danke, Lena/, /^Thank you, Lena/);
    await schritt(5);
    await pause(3000);
    await klick(g.knopf('Ja, gern', 'Yes, please'));
    await g.thema('Fahrzeuge', 'Vehicles');

    await g.seite(/das Fahrrad/, /the bicycle/);
    await schritt(6);
    await tippe(g.feld('Wie nennt ihr es?', 'What do you call it?'), RAD);
    await tippe(g.feld('Rahmennummer', 'Frame number'), 'VT9-25-104417');
    await pause(2500);
    await klick(g.knopf('Weiter', 'Next'));
    await g.seite(/früher/, /before/);
    await tippe(g.d.getByRole('textbox').first(), 'Vento Trek 7');
    await klick(g.knopf('Weiter', 'Next'));
    await klick(g.knopf('Fertig für heute', 'Done for today'));

    await g.seite(/bereite ich für dich vor/, /will prepare this for you/);
    await schritt(7);
    await pause(4000);
    await g.richteEin();

    await schritt(8);
    await pause(4500);
    await schritt(9);
    await ersterBrief(h, {
      papier: 'lena/l10-fahrrad/02-rechnung-neues-rad.pdf',
      grund: s.getByText(/VT9-25-104417/).first(),
      ziel: RAD,
      reiter: /^(Verknüpfungen|Links)/,
    });
  },

  async 'kennenlernen-betrieb'(h) {
    const { s, t, pause, schritt, klick, tippe } = h;
    const g = gespraech(h);
    await s.goto(`${h.basis}/ablage`);
    await g.knopf('Ja, bitte', 'Yes, please').waitFor({ timeout: 60000 });
    await schritt(1);
    // Der Auftritt dauert knapp sechs Sekunden, danach steht die Vorstellung da.
    await pause(7000);
    await klick(g.knopf('Ja, bitte', 'Yes, please'));

    await schritt(2);
    await g.stelleVor();
    await g.seite('Was macht ihr?', 'What do you do?');
    await g.antworte(['Handwerk', 'Trades']);
    await g.seite(/Betrieb aufgestellt/, /business set up/);
    await g.antworte(['GmbH oder UG', 'GmbH or UG (limited company)']);

    await g.seite('Wer arbeitet mit?', 'Who works with you?');
    await schritt(3);
    await tippe(g.d.getByRole('spinbutton').or(g.d.getByRole('textbox')).first(), '12');
    await g.antworte(['Büro', 'Office'], ['Werkstatt', 'Workshop'], ['Montage', 'Installation']);
    await g.seite(/Für wen arbeitet ihr/, /Who do you work for/);
    await g.antworte(['Firmen', 'Companies'], ['Privatleute', 'Private customers']);

    await g.seite(/größter Dokumentenberg/, /biggest pile/);
    await schritt(4);
    await g.antworte(['Lieferscheine', 'Delivery notes'], ['Per Post', 'By post'], ['Per E-Mail', 'By e-mail']);
    await g.seite(/Buchhaltung/, /bookkeeping/);
    await g.antworte(['Ein Steuerbüro', 'A tax adviser'], ['Als Download zum Steuerjahr', 'As a download for the tax year']);
    await g.seite(/am meisten Nerven/, /on your nerves/);
    await g.antworte(['Verpasste Prüfungen und Kündigungen', 'Missed inspections and notice periods']);

    await g.seite(/^Danke für das Gespräch/, /^Thank you for the talk/);
    await schritt(5);
    await pause(3000);
    await klick(g.knopf('Ja, bitte', 'Yes, please'));
    await g.thema('Einkauf', 'Purchasing');
    await g.seite(/liefert euch am meisten/, /supplies you most/);
    await tippe(g.feld('Name', 'Name'), LIEFERANT);
    await pause(1500);
    await klick(g.knopf('Weiter', 'Next'));

    await g.thema('Prüfungen und Fahrzeuge', 'Inspections and vehicles');
    await g.seite(/regelmäßig geprüft/, /inspected regularly/);
    await schritt(6);
    await klick(g.knopf('Maschinen', 'Machines'));
    await tippe(g.d.getByRole('textbox').first(), SAEGE);
    await pause(1500);
    await klick(g.knopf('Weiter', 'Next'));
    await klick(g.knopf('Fertig für heute', 'Done for today'));

    await g.seite(/bereite ich für euch vor/, /will prepare this for you/);
    await schritt(7);
    await pause(4000);
    await g.richteEin();

    await schritt(8);
    await pause(4500);
    await schritt(9);
    await ersterBrief(h, {
      papier: 'brandt/t3-formatkreissaege/06-wartung-2025-01.pdf',
      grund: s.getByRole('heading', { name: new RegExp(`^${LIEFERANT}: `) }),
      ziel: LIEFERANT,
    });
  },
};
