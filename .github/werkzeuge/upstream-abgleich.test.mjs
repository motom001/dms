// Tests für upstream-abgleich.mjs (#1417): node --test .github/werkzeuge/upstream-abgleich.test.mjs
// Ohne Netz: NVD und secdb kommen aus den Testdaten unten. Der Fall „bekannter CVE in festgehaltener Version“ läuft
// zusätzlich echt gegen NVD im Workflow (Schritt „Probe“).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  abfragen,
  abgleich,
  alpineZweige,
  apkVergleich,
  behoben,
  betrifft,
  CVEORG,
  cnaStand,
  holer,
  inventar,
  NVD,
  sarif,
  schwere,
  secfixes,
  upstreamVersion,
  versionStand,
} from './upstream-abgleich.mjs';

const { programme } = JSON.parse(readFileSync(join(import.meta.dirname, 'upstream-programme.json'), 'utf8'));
const prog = (n) => programme.find((p) => p.name === n);
const JETZT = Date.parse('2026-11-19T12:00:00Z');

/** Stückliste wie von Syft 1.55 (nur die Felder, die das Werkzeug liest). */
const syft = (artifacts) => ({ distro: { id: 'alpine', versionID: '3.24.4' }, artifacts });
const apk = (name, version, origin = name) => ({ type: 'apk', name, version, metadata: { originPackage: origin } });
const LISTEN = [
  {
    ort: 'stabil/dms',
    syft: syft([
      apk('poppler', '24.02.0-r3'),
      apk('poppler-utils', '24.02.0-r3', 'poppler'),
      apk('qpdf', '11.9.0-r0'),
      { type: 'binary', name: 'node', version: '24.1.0' },
    ]),
  },
  {
    ort: 'stabil/dms-komplett',
    syft: syft([apk('poppler-utils', '24.02.0-r3', 'poppler'), apk('postgresql17', '17.1-r0'), apk('postgresql-common', '1.3-r0')]),
  },
];

const cve = (id, { text = 'x', konfig = true, stufe = 'HIGH', punkte = 7.8 } = {}) => ({
  cve: {
    id,
    descriptions: [{ lang: 'en', value: text }],
    configurations: konfig ? [{ nodes: [] }] : [],
    metrics: { cvssMetricV31: [{ type: 'Primary', cvssData: { baseSeverity: stufe, baseScore: punkte } }] },
  },
});

test('Alpine-Versionen vergleichen', () => {
  assert.ok(apkVergleich('24.02.0-r3', '24.02.0-r4') < 0);
  assert.ok(apkVergleich('3.1.0-r10', '3.1.0-r9') > 0);
  assert.ok(apkVergleich('25.10.0-r0', '25.9.0-r5') > 0);
  assert.equal(apkVergleich('17.1-r0', '17.1-r0'), 0);
  assert.ok(apkVergleich('1.2.1-r0', '1.2-r0') > 0);
  assert.ok(apkVergleich('1.2_rc1-r0', '1.2-r0') < 0);
  assert.equal(upstreamVersion('24.02.0-r3'), '24.02.0');
  assert.equal(upstreamVersion('1.2.3_git20260101-r0'), '1.2.3');
  assert.equal(upstreamVersion('24.1.0'), '24.1.0');
});

test('Programme aus den Stücklisten, je Version und Herkunft einmal', () => {
  const t = inventar(LISTEN, programme);
  const namen = [...t.values()].map((x) => `${x.programm.name} ${x.version} ${x.paket}`).sort();
  assert.deepEqual(namen, ['Node.js 24.1.0 node', 'PostgreSQL 17.1-r0 postgresql17', 'poppler 24.02.0-r3 poppler', 'qpdf 11.9.0-r0 qpdf']);
  const poppler = [...t.values()].find((x) => x.programm.name === 'poppler');
  assert.deepEqual([...poppler.orte].sort(), ['stabil/dms', 'stabil/dms-komplett']);
  assert.equal(poppler.herkunft, 'poppler');
  assert.deepEqual(alpineZweige(LISTEN), ['v3.24']);
});

test('secdb: behoben nur in gleicher oder älterer Paketversion', () => {
  const f = secfixes([
    { packages: [{ pkg: { name: 'poppler', secfixes: { '24.02.0-r4': ['CVE-1999-9010'], 0: ['CVE-2020-1 nie betroffen'] } } }] },
  ]);
  assert.equal(behoben(f, 'poppler', '24.02.0-r3', 'CVE-1999-9010'), false);
  assert.equal(behoben(f, 'poppler', '24.02.0-r4', 'CVE-1999-9010'), true);
  assert.equal(behoben(f, 'poppler', '24.02.0-r3', 'CVE-2020-1'), true);
  assert.equal(behoben(f, 'qpdf', '1-r0', 'CVE-1999-9010'), false);
});

test('Abfragen: CPE mit Version, Zeitraum höchstens 120 Tage', () => {
  const q = abfragen(prog('poppler'), '24.02.0', JETZT);
  assert.equal(q.version, `${NVD}?cpeName=${encodeURIComponent('cpe:2.3:a:freedesktop:poppler:24.02.0:*:*:*:*:*:*:*')}&isVulnerable`);
  const u = new URL(q.neu);
  assert.equal(u.searchParams.get('keywordSearch'), 'poppler');
  const tage = (Date.parse(`${u.searchParams.get('pubEndDate')}Z`) - Date.parse(`${u.searchParams.get('pubStartDate')}Z`)) / 86_400_000;
  assert.ok(tage <= 120 && tage > 119, String(tage));
});

test('Muster: Meldungen ohne Einordnung nur, wenn sie das Programm meinen', () => {
  const t = (p, text) => betrifft(prog(p), cve('CVE-1', { text }).cve);
  assert.equal(t('poppler', 'A crafted file crashes Poppler …'), true);
  assert.equal(t('poppler', 'A flaw in pdf.js …'), false);
  assert.equal(t('Node.js', 'A flaw in Node.js core allows …'), true);
  assert.equal(t('Node.js', 'The foo package for Node.js allows prototype pollution'), false);
  assert.equal(t('PostgreSQL', 'In PostgreSQL before 17.13, a crafted query …'), true);
  assert.equal(t('PostgreSQL', 'The pgjdbc JDBC driver for PostgreSQL allows …'), false);
});

test('Schwere: CVSS 3.1 Primary, sonst leer', () => {
  assert.deepEqual(schwere(cve('CVE-1').cve), { stufe: 'HIGH', punkte: 7.8 });
  assert.deepEqual(schwere({ id: 'CVE-2' }), { stufe: '', punkte: 0 });
});

/** CVE-Eintrag (CVE JSON 5) mit Angaben der meldenden Stelle. */
const eintrag = (...affected) => ({ containers: { cna: { affected } } });

test('CVE-Eintrag: Versionsbereiche, Kurzformen und Standardwert', () => {
  const bereich = { product: 'node', versions: [{ version: '26.0.0', lessThan: '26.13.1', status: 'affected', versionType: 'semver' }] };
  assert.equal(versionStand(bereich, '26.13.0'), 'affected');
  assert.equal(versionStand(bereich, '26.13.1'), 'unaffected'); // nennt nur Betroffene, ausgelieferte nicht darunter
  assert.equal(versionStand(bereich, '25.9.0'), 'unaffected');
  assert.equal(versionStand({ ...bereich, defaultStatus: 'unknown' }, '26.13.1'), 'unknown');
  assert.equal(versionStand({ versions: [{ version: '0', lessThanOrEqual: '26.11.0', status: 'affected' }] }, '26.11.0'), 'affected');
  assert.equal(versionStand({ versions: [{ version: '<= 26.11.0', status: 'affected' }] }, '26.12.0'), 'unaffected');
  assert.equal(versionStand({ versions: [{ version: '< 17.13', status: 'affected' }] }, '17.12'), 'affected');
  assert.equal(versionStand({ versions: [{ version: 'v26.x', status: 'affected' }] }, '26.13.1'), 'affected');
  assert.equal(versionStand({ versions: [{ version: 'v24.x', status: 'affected' }] }, '26.13.1'), 'unaffected');
  assert.equal(versionStand({ versions: [{ version: '18.0', status: 'unaffected' }], defaultStatus: 'affected' }, '18.0'), 'unaffected');
  const wechsel = { versions: [{ version: '1.0', lessThan: '*', status: 'affected', changes: [{ at: '1.4', status: 'unaffected' }] }] };
  assert.equal(versionStand(wechsel, '1.3'), 'affected');
  assert.equal(versionStand(wechsel, '1.5'), 'unaffected');
  assert.equal(versionStand({ versions: [{ version: 'abc123', versionType: 'git', status: 'affected' }] }, '1.0'), 'unknown');
  assert.equal(versionStand({}, '1.0'), 'unknown');
});

test('CVE-Eintrag: fremdes Produkt, behoben, betroffen, ohne Angaben', () => {
  const node = prog('Node.js');
  const pg = prog('PostgreSQL');
  // npm-Paket, dessen Beschreibung „in Node.js“ nennt
  assert.equal(
    cnaStand(
      node,
      eintrag({ vendor: 'patriksimek', product: 'vm2', versions: [{ version: '3.10.2', lessThan: '3.11.7', status: 'affected' }] }),
      '26.13.1',
    ),
    'fremd',
  );
  assert.equal(cnaStand(node, eintrag({ vendor: 'nvm-sh', product: 'nvm' }), '26.13.1'), 'fremd');
  assert.equal(cnaStand(pg, eintrag({ vendor: 'EnterpriseDB', product: 'Postgres Enterprise Manager' }), '18.1'), 'fremd');
  assert.equal(cnaStand(pg, eintrag({ vendor: 'awslabs', product: 'postgres-mcp-server' }), '18.1'), 'fremd');
  assert.equal(cnaStand(prog('poppler'), eintrag({ vendor: 'getomni-ai', product: 'zerox' }), '26.02.0'), 'fremd');
  // Node.js selbst: in der ausgelieferten Version schon behoben bzw. noch betroffen
  const nodeLuecke = eintrag({
    vendor: 'nodejs',
    product: 'node',
    versions: [
      { version: '24.0.0', lessThan: '24.22.3', status: 'affected', versionType: 'semver' },
      { version: '26.0.0', lessThan: '26.13.1', status: 'affected', versionType: 'semver' },
    ],
  });
  assert.equal(cnaStand(node, nodeLuecke, '26.13.1'), 'nicht betroffen');
  assert.equal(cnaStand(node, nodeLuecke, '26.12.1'), 'betroffen');
  assert.equal(
    cnaStand(
      prog('poppler'),
      eintrag({ vendor: 'freedesktop', product: 'Poppler', versions: [{ version: '0', lessThanOrEqual: '26.11.0', status: 'affected' }] }),
      '26.02.0',
    ),
    'betroffen',
  );
  assert.equal(cnaStand(pg, eintrag({ vendor: 'PostgreSQL', product: 'PostgreSQL', defaultStatus: 'unknown' }), '18.1'), 'unklar');
  // ohne verwertbare Angaben (n/a, fehlt, Dienst gestört): bleibt zur Prüfung von Hand
  assert.equal(
    cnaStand(node, eintrag({ vendor: 'n/a', product: 'n/a', versions: [{ version: 'n/a', status: 'affected' }] }), '26.13.1'),
    'unklar',
  );
  assert.equal(cnaStand(node, { containers: { cna: {} } }, '26.13.1'), 'unklar');
  assert.equal(cnaStand(node, null, '26.13.1'), 'unklar');
  // Angaben der CISA (adp) zählen mit
  assert.equal(cnaStand(node, { containers: { cna: {}, adp: [{ affected: [{ vendor: 'x', product: 'vm2' }] }] } }, '26.13.1'), 'fremd');
});

test('CVE-Eintrag: im Zweifel unklar statt nicht betroffen (Prüfung Sicherheit)', () => {
  const poppler = prog('poppler');
  const node = prog('Node.js');
  // 1. Distribution als product, Programm nur unter packageName
  const distro = eintrag(
    { vendor: 'Beispiel', product: 'Beispiel-Linux 9', packageName: 'poppler', defaultStatus: 'affected' },
    { vendor: 'Beispiel', product: 'Beispiel-Linux 10', packageName: 'poppler', defaultStatus: 'affected' },
  );
  assert.equal(cnaStand(poppler, distro, '26.02.0'), 'betroffen');
  assert.equal(cnaStand(poppler, eintrag({ packageName: 'poppler', defaultStatus: 'affected' }), '26.02.0'), 'betroffen');
  assert.equal(cnaStand(poppler, eintrag({ product: 'Beispiel-Linux 9', packageName: 'evince' }), '26.02.0'), 'fremd');
  // Unterpaket unter packageName (Paketnamen aus „pakete“), Programm ohne „produkt“ → unklar statt fremd
  assert.equal(
    cnaStand(poppler, eintrag({ product: 'Beispiel-Linux 9', packageName: 'poppler-glib', defaultStatus: 'affected' }), '26.02.0'),
    'betroffen',
  );
  assert.equal(cnaStand({ ...poppler, produkt: undefined }, eintrag({ product: 'poppler' }), '26.02.0'), 'unklar');
  // 2. nicht lesbare Versionsangaben (Freitext) → unklar, nicht „nicht betroffen“
  const frei = (text) => eintrag({ vendor: 'freedesktop', product: 'poppler', versions: [{ version: text, status: 'affected' }] });
  assert.equal(cnaStand(poppler, frei('before 26.01.0'), '26.02.0'), 'unklar');
  assert.equal(cnaStand(poppler, frei('>= 21.0, < 26.01'), '26.02.0'), 'unklar');
  // ein lesbarer und ein unlesbarer Bereich: Version außerhalb des lesbaren → trotzdem unklar
  const gemischt = eintrag({
    product: 'poppler',
    versions: [
      { version: '0', lessThan: '24.01.0', status: 'affected' },
      { version: 'before 26.03.0 (Reihe 26)', status: 'affected' },
    ],
  });
  assert.equal(cnaStand(poppler, gemischt, '26.02.0'), 'unklar');
  // 3. Platzhalter in der Obergrenze → nicht lesbar → unklar
  const reihe = eintrag({
    vendor: 'nodejs',
    product: 'node',
    versions: [{ version: '22.0.0', lessThan: '22.*', status: 'affected', versionType: 'semver' }],
  });
  assert.equal(cnaStand(node, reihe, '22.12.0'), 'unklar');
  assert.equal(
    cnaStand(node, eintrag({ product: 'node', versions: [{ version: '22.0.0', lessThan: '22.x', status: 'affected' }] }), '22.12.0'),
    'unklar',
  );
  assert.equal(versionStand({ versions: [{ version: '26.*', status: 'affected' }] }, '26.13.1'), 'affected');
  // 4. unerwartete Formen werfen nicht
  assert.equal(cnaStand(node, { containers: { cna: { affected: { product: 'node' } } } }, '26.13.1'), 'unklar');
  assert.equal(
    cnaStand(
      node,
      eintrag({ product: 'node', versions: [null, { version: '26.0.0', lessThan: '26.13.1', status: 'affected' }] }),
      '26.13.1',
    ),
    'unklar',
  );
  assert.equal(cnaStand(node, eintrag({ product: 'node', versions: { version: '26.0.0' } }), '26.13.1'), 'unklar');
  assert.equal(
    cnaStand(
      node,
      eintrag({ product: 'node', versions: [{ version: '26.0.0', lessThan: '*', status: 'affected', changes: 'x' }] }),
      '26.13.1',
    ),
    'unklar',
  );
  assert.equal(cnaStand(node, { containers: { cna: {}, adp: { affected: [] } } }, '26.13.1'), 'unklar');
});

/** NVD und secdb aus Testdaten: eine Meldung ohne Einordnung bei NVD und ohne Korrektur in der secdb muss anschlagen. */
function nvdTestdaten(url) {
  if (url.startsWith(CVEORG)) return cveorgTestdaten(url);
  const u = new URL(url);
  const cpe = u.searchParams.get('cpeName') ?? '';
  const wort = u.searchParams.get('keywordSearch') ?? '';
  if (cpe.includes(':qpdf:')) return { vulnerabilities: [cve('CVE-1999-9001', { stufe: 'MEDIUM', punkte: 5.5 })] };
  if (cpe.includes(':poppler:')) return { vulnerabilities: [cve('CVE-1999-9002'), cve('CVE-1999-9003')] };
  if (wort === 'poppler')
    return {
      vulnerabilities: [
        cve('CVE-1999-9010', { text: 'Poppler: a crafted file causes a crash', konfig: false }),
        cve('CVE-1999-9004', { text: 'poppler: already analysed', konfig: true }),
        cve('CVE-1999-9005', { text: 'pdf.js flaw', konfig: false }),
        cve('CVE-1999-9011', { text: 'zerox passes the file to poppler unchecked', konfig: false }),
        cve('CVE-1999-9012', { text: 'Poppler through 24.01.0 crashes', konfig: false }),
        cve('CVE-1999-9013', { text: 'Poppler: crafted font', konfig: false }),
        cve('CVE-1999-9014', { text: 'Poppler: odd record', konfig: false }),
      ],
    };
  return { vulnerabilities: [] };
}

/** cve.org: 9010 ohne Eintrag (Störung), 9011 fremdes Produkt, 9012 in der ausgelieferten Version behoben, 9013 betroffen. */
function cveorgTestdaten(url) {
  const id = decodeURIComponent(url.slice(CVEORG.length + 1));
  if (id === 'CVE-1999-9011') return eintrag({ vendor: 'getomni-ai', product: 'zerox' });
  if (id === 'CVE-1999-9012')
    return eintrag({
      vendor: 'freedesktop',
      product: 'poppler',
      versions: [{ version: '0', lessThanOrEqual: '24.01.0', status: 'affected' }],
    });
  if (id === 'CVE-1999-9013')
    return eintrag({ vendor: 'freedesktop', product: 'poppler', versions: [{ version: '0', lessThan: '24.03.0', status: 'affected' }] });
  if (id === 'CVE-1999-9014')
    return {
      get containers() {
        throw new TypeError('unerwartete Form');
      },
    };
  throw new Error('Abruf gescheitert (503)');
}

test('Abgleich: bekannter Fall schlägt an, behobene und fremde fallen weg', async () => {
  const fixes = secfixes([{ packages: [{ pkg: { name: 'poppler', secfixes: { '24.02.0-r2': ['CVE-1999-9002'] } } }] }]);
  const hole = async (url) => nvdTestdaten(url);
  const statistik = {};
  const funde = await abgleich(inventar(LISTEN, programme), fixes, hole, JETZT, statistik);
  const kurz = funde.map((f) => `${f.cve} ${f.programm} ${f.art} ${f.cna}`.trim());
  assert.deepEqual(kurz.sort(), [
    'CVE-1999-9001 qpdf version',
    'CVE-1999-9003 poppler version',
    'CVE-1999-9010 poppler neu unklar',
    'CVE-1999-9013 poppler neu betroffen',
    'CVE-1999-9014 poppler neu unklar',
  ]);
  assert.deepEqual(statistik, { cveorgFehler: 2, verworfen: 2 });
  const p = funde.find((f) => f.cve === 'CVE-1999-9010');
  assert.equal(p.stufe, 'HIGH');
  assert.deepEqual(p.orte, ['stabil/dms', 'stabil/dms-komplett']);
});

test('SARIF: Kategorie, Ebenen, stabile Fingerabdrücke', async () => {
  const funde = await abgleich(inventar(LISTEN, programme), new Map(), async (u) => nvdTestdaten(u), JETZT);
  const s = sarif(funde);
  const run = s.runs[0];
  assert.equal(run.automationDetails.id, 'upstream-abgleich/');
  assert.equal(run.results.length, funde.length);
  const r = run.results.find((x) => x.ruleId === 'CVE-1999-9010/poppler');
  assert.equal(r.level, 'warning');
  assert.equal(r.partialFingerprints['ablago/upstream/v1'], 'CVE-1999-9010|poppler|24.02.0-r3');
  assert.equal(run.tool.driver.name, 'Ablago Upstream-Abgleich'); // gleich lassen, sonst schließt GitHub alte Funde nicht
  assert.match(r.message.text, /bitte von Hand prüfen/);
  assert.match(
    run.results.find((x) => x.ruleId === 'CVE-1999-9013/poppler').message.text,
    /laut CVE-Eintrag ist poppler 24\.02\.0 betroffen/,
  );
  assert.equal(run.results.find((x) => x.ruleId === 'CVE-1999-9001/qpdf').level, 'warning');
  assert.equal(run.results.find((x) => x.ruleId === 'CVE-1999-9003/poppler').level, 'error');
  for (const regel of run.tool.driver.rules) assert.match(regel.properties['security-severity'], /^\d+(\.\d+)?$/);
});

test('Abruf: wiederholt bei Überlast, bricht sonst ab, wartet zwischen NVD-Abfragen', async () => {
  const antworten = [
    { ok: false, status: 503 },
    { ok: true, json: async () => ({ a: 1 }) },
  ];
  const gewartet = [];
  const hole = holer({ fetchen: async () => antworten.shift(), warte: async (ms) => gewartet.push(ms), schluessel: '' });
  assert.deepEqual(await hole(`${NVD}?x`), { a: 1 });
  assert.ok(gewartet.includes(15_000));
  // Antwort reißt beim Lesen ab (#1820): wiederholen statt abbrechen.
  const abriss = [
    {
      ok: true,
      json: async () => {
        throw new TypeError('terminated');
      },
    },
    { ok: true, json: async () => ({ b: 2 }) },
  ];
  const zaeh = holer({ fetchen: async () => abriss.shift(), warte: async () => {}, schluessel: '' });
  assert.deepEqual(await zaeh(`${NVD}?z`), { b: 2 });
  const kaputt = holer({ fetchen: async () => ({ ok: false, status: 404 }), warte: async () => {}, schluessel: '' });
  await assert.rejects(kaputt(`${NVD}?y`), /Abruf gescheitert \(404\)/);
});
