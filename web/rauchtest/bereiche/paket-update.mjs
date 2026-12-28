// Reihenfolge im Gesamtlauf (#1775): 70
/**
 * Rauchtest (#1658): Ein Paket-Update übernimmt Änderungen an einem vorhandenen Mappentyp. Ein kleines Test-Paket wie
 * Finanzen 2.2.0 → 3.1.0: „Zeitraum“ entfällt (zwei Mappen haben einen Wert), neue Titel-Vorlage. Die Vorschau sagt es
 * in einem Satz, „Feld behalten“ gibt es nur aufgeklappt; nach dem Update stehen die Werte in der Notiz der Mappen. Danach
 * ist das Paket wieder weg.
 * Dazu ein Regionspaket (#1696): Regionen und Feiertage kommen aus dem Paket, Werkbank → Sprache und Region nennt es; danach wieder
 * ohne Bundesland und ohne Paket.
 * Allein starten (frisch gestartetes Ablago, siehe rauchtest.mjs): node web/rauchtest/bereiche/paket-update.mjs [fehlerordner]
 */
import assert from 'node:assert/strict';
import { crc32 } from 'node:zlib';
import '../einrichtung.mjs';
import { api, BASIS, LENA, rauchtest, schemaWechseln, sitzung, verwalten } from '../hilfen.mjs';
import { axePruefen } from '../muster.mjs';

const ID = 'updateprobe';

/** ZIP ohne Komprimierung (genügt für das kleine Test-Paket; wie in paket-netz.mjs). */
function zip(dateien) {
  const lokal = [];
  const zentral = [];
  let ort = 0;
  for (const [name, inhalt] of Object.entries(dateien)) {
    const n = Buffer.from(name);
    const d = Buffer.from(inhalt);
    const c = crc32(d);
    const kopf = Buffer.alloc(30);
    kopf.writeUInt32LE(0x04034b50, 0);
    kopf.writeUInt16LE(20, 4);
    kopf.writeUInt32LE(c, 14);
    kopf.writeUInt32LE(d.length, 18);
    kopf.writeUInt32LE(d.length, 22);
    kopf.writeUInt16LE(n.length, 26);
    const z = Buffer.alloc(46);
    z.writeUInt32LE(0x02014b50, 0);
    z.writeUInt16LE(20, 4);
    z.writeUInt16LE(20, 6);
    z.writeUInt32LE(c, 16);
    z.writeUInt32LE(d.length, 20);
    z.writeUInt32LE(d.length, 24);
    z.writeUInt16LE(n.length, 28);
    z.writeUInt32LE(ort, 42);
    lokal.push(kopf, n, d);
    zentral.push(z, n);
    ort += 30 + n.length + d.length;
  }
  const zl = Buffer.concat(zentral);
  const ende = Buffer.alloc(22);
  ende.writeUInt32LE(0x06054b50, 0);
  ende.writeUInt16LE(Object.keys(dateien).length, 8);
  ende.writeUInt16LE(Object.keys(dateien).length, 10);
  ende.writeUInt32LE(zl.length, 12);
  ende.writeUInt32LE(ort, 16);
  return Buffer.concat([...lokal, zl, ende]);
}

/** Register mit Verknüpfungen (#2669): 3.1.0 bringt statt des alten eines mit dem Namen „Verknüpfungen“. */
const ALT = ['    - { key: darueber, name: Läuft darüber, art: verknuepfungen }'];
const NEU = ['    - { key: verknuepfungen, name: Verknüpfungen, art: verknuepfungen }'];

const paket = (version, titel, felder, register) =>
  zip({
    'manifest.yaml': [
      'schema: 1',
      `id: ${ID}`,
      'name: Update-Probe',
      `version: ${version}`,
      'beschreibung: Rauchtest für das Update vorhandener Mappentypen.',
      'autor: { name: Rauchtest, github: "" }',
      'lizenz: MIT',
      'dms: ">=0.124.0"',
      'inhalt:',
      '  mappentypen: inhalt/mappentypen.yaml',
      '',
    ].join('\n'),
    'inhalt/mappentypen.yaml': [
      '- schluessel: auszug',
      '  name: Probeauszug',
      `  titelVorlage: "${titel}"`,
      '  felder:',
      ...felder.map((f) => `    - { key: ${f}, label: ${f[0].toUpperCase()}${f.slice(1)}, typ: text }`),
      '  register:',
      `    - { key: allgemein, name: Allgemein, art: felder, felder: [${felder.join(', ')}] }`,
      ...register,
      '',
    ].join('\n'),
  });

rauchtest(
  'Paket-Update: entfallendes Feld mit Werten in die Notiz, neue Titel-Vorlage, „Feld behalten“ aufgeklappt, axe (#1658)',
  { als: LENA, timeout: 90_000 },
  async (s) => {
    const cookie = await sitzung(LENA);
    await api('POST', '/api/konto/verwaltung', { cookie, body: { passwort: LENA.passwort } });
    const ids = [];
    try {
      const hoch = async (z) => (await api('POST', '/api/werkbank/pakete/hochladen', { cookie, body: z, roh: true })).daten.upload;
      await api('POST', '/api/werkbank/pakete/installieren', {
        cookie,
        body: { upload: await hoch(paket('2.2.0', '{konto} {zeitraum}', ['konto', 'zeitraum'], ALT)), bestaetigt: true },
      });
      const typ = (await api('GET', '/api/typen', { cookie })).daten.find((x) => x.schluessel === `${ID}:auszug`);
      for (const zeitraum of ['Januar 2026', 'Februar 2026'])
        ids.push((await api('POST', '/api/mappen', { cookie, body: { typId: typ.id, werte: { konto: 'Giro', zeitraum } } })).daten.id);

      // Die neue Version über „Paket hochladen“ in der Werkbank – die Vorschau sagt, was geschieht.
      await s.goto(BASIS + '/ablage/start');
      await verwalten(s);
      await s.goto(BASIS + '/werkbank/pakete');
      await s.getByRole('button', { name: /^Expertenmodus/ }).click();
      await s.getByLabel('Paket als ZIP hochladen').setInputFiles({
        name: 'update-probe-3.1.0.zip',
        mimeType: 'application/zip',
        buffer: paket('3.1.0', '{konto}', ['konto'], NEU),
      });
      // Update in Schritten (#1817): hochgeladen, nicht signiert – erst die Herkunft bestätigen, dann „Was sich ändert“.
      await s.getByRole('checkbox', { name: /Ich weiß, woher das Paket stammt/ }).check();
      await s.getByRole('button', { name: 'Weiter: Was sich ändert' }).click();
      await s.getByText('„Zeitraum“ entfällt – die Werte aus 2 Mappen stehen danach in deren Notiz.').waitFor();
      await s.getByText('Das Register „Läuft darüber“ entfällt. Seine Verknüpfungen findest du im Register „Verknüpfungen“.').waitFor();
      await s.getByText(/Übernimmt aus dem Paket: Mappentyp \(Titel-Vorlage\)/).waitFor();
      assert.equal(await s.getByRole('checkbox', { name: '„Zeitraum“ als eigenes Feld behalten' }).count(), 0, 'nur aufgeklappt');
      await s.getByRole('button', { name: /^Für Fortgeschrittene: behalten/ }).click();
      await s.getByRole('checkbox', { name: '„Zeitraum“ als eigenes Feld behalten' }).waitFor();
      await s.getByRole('checkbox', { name: 'Register „Läuft darüber“ behalten' }).waitFor();
      for (const schema of ['light', 'dark']) {
        await schemaWechseln(s, schema);
        assert.deepEqual(await axePruefen(s, ['main']), [], `axe ${schema}`);
      }
      await schemaWechseln(s, 'light');
      await s.getByRole('button', { name: 'Aktualisieren', exact: true }).click();
      await s.waitForURL(new RegExp(`/werkbank/pakete/${ID}`));

      // Danach: Feld weg, Titel-Vorlage neu, Werte in der Notiz (im Hintergrund – kurz warten).
      const nachher = (await api('GET', '/api/typen', { cookie })).daten.find((x) => x.id === typ.id);
      assert.equal(nachher.titelVorlage, '{konto}');
      assert.ok(!nachher.felder.some((f) => f.key === 'zeitraum'));
      assert.deepEqual(
        nachher.register.map((r) => r.name),
        ['Allgemein', 'Verknüpfungen'],
        'altes Verknüpfungsregister weg (#2669)',
      );
      let notizen = [];
      for (let i = 0; i < 40 && notizen.length < 1; i++) {
        notizen = (await api('GET', `/api/mappen/${ids[0]}/notizen`, { cookie })).daten;
        if (!notizen.length) await new Promise((f) => setTimeout(f, 250));
      }
      assert.match(notizen[0]?.text ?? '', /^Aus dem Update von „Update-Probe“ 3\.1\.0:\nZeitraum: Januar 2026/);
    } finally {
      for (const id of ids) await api('DELETE', `/api/mappen/${id}`, { cookie }).catch(() => {});
      await api('DELETE', `/api/werkbank/pakete/${ID}`, { cookie }).catch(() => {});
    }
  },
);

/* ---------- Regionspaket (#1696) ---------- */

const REGION_ID = 'regionsprobe';
const regionspaket = () =>
  zip({
    'manifest.yaml': [
      'schema: 1',
      `id: ${REGION_ID}`,
      'name: Regionsprobe',
      'version: 1.0.0',
      'beschreibung: Rauchtest für Regionspakete.',
      'autor: { name: Rauchtest, github: "" }',
      'lizenz: MIT',
      'dms: ">=0.124.0"',
      'inhalt:',
      '  region: inhalt/region.yaml',
      '',
    ].join('\n'),
    'inhalt/region.yaml': [
      'land: DE',
      'regionen:',
      '  - { id: SN, name: { de: Sachsen (Probe), en: Saxony (test) } }',
      'feiertage:',
      "  - { name: { de: Probetag, en: Test day }, datum: '01-02', regionen: [SN] }",
      '',
    ].join('\n'),
  });

rauchtest(
  'Regionspaket: Bundesländer und Feiertage aus dem Paket, Werkbank → Sprache und Region nennt es (#1696)',
  { als: LENA },
  async (s) => {
    const cookie = await sitzung(LENA);
    await api('POST', '/api/konto/verwaltung', { cookie, body: { passwort: LENA.passwort } });
    try {
      const upload = (await api('POST', '/api/werkbank/pakete/hochladen', { cookie, body: regionspaket(), roh: true })).daten.upload;
      await api('POST', '/api/werkbank/pakete/installieren', { cookie, body: { upload, bestaetigt: true } });
      await s.goto(BASIS + '/ablage/start');
      await verwalten(s);
      await s.goto(BASIS + '/werkbank/region');
      const wahl = s.locator('#region-bundesland');
      await wahl.locator('option', { hasText: 'Sachsen (Probe)' }).waitFor({ state: 'attached' });
      assert.equal(await wahl.locator('option').count(), 2, 'keins und die Region aus dem Paket');
      await wahl.selectOption('SN');
      await s.getByRole('button', { name: 'Region speichern' }).click();
      await s.getByText('Die Feiertage kommen aus dem Paket „Regionsprobe“; Bundesland oder Region wählst du oben.').waitFor();
      await s.getByText('Probetag').waitFor();
      // Ein Land ohne Regionspaket (#2436): Ablago sagt es, die Regionen des alten Landes verschwinden.
      // Das Land wird eingetippt; auch der englische Name findet es (#2616).
      const land = s.locator('#region-land');
      await land.click();
      await land.fill('Austria');
      await s.getByRole('option', { name: /^Österreich/ }).click();
      await s.getByText('Für dieses Land gibt es noch keine Feiertage und Regionen.').waitFor();
      assert.equal(await wahl.count(), 0);
    } finally {
      await api('PUT', '/api/werkbank/region', { cookie, body: { bundesland: null } }).catch(() => {});
      await api('DELETE', `/api/werkbank/pakete/${REGION_ID}`, { cookie }).catch(() => {});
    }
  },
);

/* ---------- Inhalte aus Paketen abschalten (#2314) ---------- */

const SCHALTER_ID = 'schalterprobe';
const schalterpaket = (version, woerter) =>
  zip({
    'manifest.yaml': [
      'schema: 1',
      `id: ${SCHALTER_ID}`,
      'name: Fahrzeug-Probe',
      `version: ${version}`,
      'beschreibung: Rauchtest für abgeschaltete Inhalte.',
      'autor: { name: Rauchtest, github: "" }',
      'lizenz: MIT',
      'dms: ">=0.127.0"',
      'inhalt:',
      '  mappentypen: inhalt/mappentypen.yaml',
      '  sichten: inhalt/sichten.yaml',
      '  wortlisten: inhalt/wortlisten.yaml',
      '',
    ].join('\n'),
    'inhalt/mappentypen.yaml': [
      '- schluessel: probewagen',
      '  name: Probewagen',
      '  titelVorlage: "{name}"',
      '  felder:',
      '    - { key: name, label: Name, typ: text }',
      '  register:',
      '    - { key: allgemein, name: Allgemein, art: felder, felder: [name] }',
      '',
    ].join('\n'),
    'inhalt/sichten.yaml': `- { schluessel: fuhrpark, name: Fuhrpark, beschreibung: "Stand ${version}", typen: [probewagen] }\n`,
    'inhalt/wortlisten.yaml': `- woerter: [${woerter.join(', ')}]\n`,
  });

rauchtest(
  'Wortgruppe und Ansicht aus einem Paket abschalten: ohne Wirkung, noch da, auch nach dem Update aus (#2314)',
  { als: LENA },
  async (s) => {
    const cookie = await sitzung(LENA);
    await api('POST', '/api/konto/verwaltung', { cookie, body: { passwort: LENA.passwort } });
    const installiere = async (version, woerter) => {
      const upload = (await api('POST', '/api/werkbank/pakete/hochladen', { cookie, body: schalterpaket(version, woerter), roh: true }))
        .daten.upload;
      await api('POST', '/api/werkbank/pakete/installieren', { cookie, body: { upload, bestaetigt: true } });
    };
    try {
      await installiere('1.0.0', ['Schnauferl', 'Oldtimer']);
      await s.goto(BASIS + '/ablage/start');
      await verwalten(s);
      await s.goto(BASIS + '/ablage/start');
      const ansichten = s.getByRole('complementary', { name: 'Ansichten' });
      await ansichten.getByRole('link', { name: /^Fuhrpark/ }).waitFor();
      const bearbeitung = s.getByRole('region', { name: 'Bearbeitung' });
      const schalter = bearbeitung.getByRole('switch', { name: 'Aktiv' });

      await s.goto(BASIS + '/werkbank/woerter');
      await s.getByRole('link', { name: /^Schnauferl/ }).click();
      assert.equal(await schalter.getAttribute('aria-checked'), 'true');
      await schalter.click();
      await bearbeitung.getByText(/^Abgeschaltet: Die Suche nutzt diese Gruppe nicht/).waitFor();
      assert.deepEqual(await axePruefen(s, ['main']), []);

      await s.goto(BASIS + '/werkbank/sichten');
      await s.getByRole('link', { name: /^Fuhrpark/ }).click();
      // Löschen bietet zuerst das Abschalten an (#2643).
      await bearbeitung.getByRole('button', { name: 'Löschen' }).click();
      const frage = s.getByRole('alertdialog').or(s.getByRole('dialog'));
      await frage.getByText('Die Ansicht kommt aus dem Paket „Fahrzeug-Probe“.', { exact: false }).waitFor();
      await frage.getByRole('button', { name: 'Abschalten' }).click();
      await frage.waitFor({ state: 'detached' });
      await bearbeitung.getByText(/^Abgeschaltet: Die Ansicht und ihre Unteransichten fehlen in der Ablage/).waitFor();
      assert.deepEqual(await axePruefen(s, ['main']), []);

      await installiere('1.1.0', ['Schnauferl', 'Oldtimer', 'Klassiker']);
      const gruppen = (await api('GET', '/api/werkbank/suche', { cookie })).daten.synonyme.filter((g) => g.quelle === SCHALTER_ID);
      assert.deepEqual(
        gruppen.map((g) => [g.woerter.length, g.aktiv]),
        [[3, false]],
      );
      const sicht = (await api('GET', '/api/sichten/definitionen', { cookie })).daten.find((x) => x.name === 'Fuhrpark');
      assert.deepEqual([sicht.beschreibung, sicht.aus], ['Stand 1.1.0', true], 'aktualisiert und weiter aus');
      await s.goto(BASIS + '/ablage/start');
      await ansichten.getByRole('link').first().waitFor();
      assert.equal(await ansichten.getByRole('link', { name: /^Fuhrpark/ }).count(), 0);
    } finally {
      await api('DELETE', `/api/werkbank/pakete/${SCHALTER_ID}`, { cookie }).catch(() => {});
    }
  },
);

/* ---------- Gegenseite und die Frage nach der eigenen Organisation (#2654) ---------- */

const GEGENSEITE_ID = 'gegenseiteprobe';
const gegenseitepaket = () =>
  zip({
    'manifest.yaml': [
      'schema: 1',
      `id: ${GEGENSEITE_ID}`,
      'name: Gegenseite-Probe',
      'version: 1.0.0',
      'beschreibung: Rauchtest für die Gegenseite in Titeln.',
      'autor: { name: Rauchtest, github: "" }',
      'lizenz: MIT',
      'dms: ">=0.124.0"',
      'inhalt:',
      '  mappentypen: inhalt/mappentypen.yaml',
      '',
    ].join('\n'),
    'inhalt/mappentypen.yaml': [
      '- schluessel: firma',
      '  name: Probefirma',
      '  titelVorlage: "{name}"',
      '  felder:',
      '    - { key: name, label: Name, typ: text, erkennung: { art: name } }',
      '    - { key: eigene, label: Eigene Organisation, typ: janein, merkmal: eigeneOrganisation, schreibschutz: verwaltung }',
      '  register:',
      '    - { key: allgemein, name: Allgemein, art: felder, felder: [name, eigene] }',
      '- schluessel: rechnung',
      '  name: Proberechnung',
      '  titelVorlage: "{nummer} – {gegenseite}"',
      '  felder:',
      '    - { key: nummer, label: Nummer, typ: text }',
      '    - { key: von, label: Von, typ: referenz, ziel: firma, gegenseite: kunde }',
      '    - { key: kunde, label: Kunde, typ: referenz, ziel: firma }',
      '  register:',
      '    - { key: allgemein, name: Allgemein, art: felder, felder: [nummer, von, kunde] }',
      '  trefferliste: [nummer, _gegenseite, _erstellt]',
      '',
    ].join('\n'),
  });

rauchtest(
  'Gegenseite: Frage nach der eigenen Organisation einmal, Titel zieht nach, Spalte in der Liste, axe (#2654)',
  { als: LENA },
  async (s) => {
    const cookie = await sitzung(LENA);
    await api('POST', '/api/konto/verwaltung', { cookie, body: { passwort: LENA.passwort } });
    const ids = [];
    const { beruflich } = (await api('GET', '/api/werkbank/merkmale', { cookie })).daten;
    try {
      await api('PUT', '/api/werkbank/merkmale', { cookie, body: { beruflich: true } });
      const upload = (await api('POST', '/api/werkbank/pakete/hochladen', { cookie, body: gegenseitepaket(), roh: true })).daten.upload;
      await api('POST', '/api/werkbank/pakete/installieren', { cookie, body: { upload, bestaetigt: true } });
      const typen = (await api('GET', '/api/typen', { cookie })).daten;
      const typ = (k) => typen.find((x) => x.schluessel === `${GEGENSEITE_ID}:${k}`).id;
      const lege = async (k, werte) => {
        const m = (await api('POST', '/api/mappen', { cookie, body: { typId: typ(k), werte } })).daten;
        ids.unshift(m.id);
        return m.id;
      };
      const wir = await lege('firma', { name: `${LENA.name} Fotografie` });
      const kunde = await lege('firma', { name: 'Musterwerk GmbH' });
      const rechnung = await lege('rechnung', { nummer: 'R-1', von: wir, kunde });
      await lege('rechnung', { nummer: 'M-7', von: kunde, kunde: wir });

      await s.goto(BASIS + '/ablage/start');
      await verwalten(s);
      const mappe = `${BASIS}/ablage/${typ('rechnung')}/${rechnung}`;
      await s.goto(mappe);
      await s.getByRole('heading', { name: `R-1 – ${LENA.name} Fotografie` }).waitFor();
      const frage = s.getByRole('group', { name: 'Eigene Organisation' });
      await frage.getByText(`Ist ${LENA.name} Fotografie deine eigene Organisation?`).waitFor();
      assert.deepEqual(await axePruefen(s, ['[data-anker="mappe.eigene-frage"]']), []);
      await frage.getByRole('button', { name: 'Ja, das sind wir' }).click();
      await s.getByRole('heading', { name: 'R-1 – Musterwerk GmbH' }).waitFor();
      assert.equal(await frage.count(), 0);
      // In der Liste: beide Rechnungen mit der anderen Partei.
      await s.goto(`${BASIS}/ablage/${typ('rechnung')}`);
      const liste = s.getByRole('region', { name: 'Mappen' });
      await liste.getByText('Musterwerk GmbH').nth(1).waitFor();
      assert.equal(await liste.getByText(`${LENA.name} Fotografie`).count(), 0);

      // „Nein“ gilt auch nach dem Neuladen.
      await api('PUT', `/api/mappen/${wir}`, { cookie, body: { werte: { eigene: false } } });
      await s.goto(mappe);
      await frage.getByRole('button', { name: 'Nein', exact: true }).click();
      await frage.waitFor({ state: 'detached' });
      await s.waitForTimeout(500);
      await s.goto(mappe);
      await s.getByRole('heading', { name: `R-1 – ${LENA.name} Fotografie` }).waitFor();
      assert.equal(await frage.count(), 0);
    } finally {
      for (const id of ids) await api('DELETE', `/api/mappen/${id}`, { cookie }).catch(() => {});
      await api('DELETE', `/api/werkbank/pakete/${GEGENSEITE_ID}`, { cookie }).catch(() => {});
      await api('PUT', '/api/werkbank/merkmale', { cookie, body: { beruflich } }).catch(() => {});
    }
  },
);
