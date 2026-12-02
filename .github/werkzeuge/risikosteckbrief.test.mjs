// Risikosteckbrief (#1469): Auswertung der Quellen, Markierungen, Ablauf mit nachgestellten Antworten, Ausgabe.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gzipSync } from 'node:zlib';
import {
  apkIndex,
  ausAnitya,
  ausDebian,
  ausEol,
  ausNpm,
  bewertet,
  ANITYA_ID,
  githubVon,
  grenzeNeuUeberschritten,
  major,
  monatsAbstand,
  zeitfensterSeit,
  markdown,
  markierenNpm,
  osvZaehlung,
  quartal,
  sammeln,
  tarDateien,
  versionOderNull,
  zweigVon,
} from './risikosteckbrief.mjs';

const JETZT = Date.parse('2027-01-02T06:00:00Z');
const SEIT = Date.parse('2026-10-01T00:00:00Z');
const tage = (n) => new Date(JETZT - n * 86400e3).toISOString();

function npmDoc({ name, versionen, latest, deprecated = {}, maintainer = {}, nachweis = [] }) {
  return {
    name,
    'dist-tags': { latest },
    repository: { url: `git+https://github.com/beispiel/${name}.git` },
    time: { created: tage(5000), modified: tage(1), ...Object.fromEntries(Object.entries(versionen).map(([v, t]) => [v, tage(t)])) },
    versions: Object.fromEntries(
      Object.keys(versionen).map((v) => [
        v,
        {
          maintainers: (maintainer[v] ?? ['anna']).map((n) => ({ name: n })),
          ...(deprecated[v] ? { deprecated: deprecated[v] } : {}),
          dist: nachweis.includes(v) ? { attestations: { url: 'x' } } : {},
        },
      ]),
    ),
  };
}

test('major, quartal, zweigVon, githubVon', () => {
  assert.equal(major('^1.17.1'), '1');
  assert.equal(major('0.28.2'), '0.28');
  assert.equal(major('25.12.0-r1'), '25');
  assert.equal(quartal(JETZT), 'Q1/2027');
  assert.equal(quartal(Date.parse('2026-12-31T23:00:00Z')), 'Q4/2026');
  assert.equal(zweigVon('https://pkgs.alpinelinux.org/packages?name=qpdf&branch=v3.24'), 'v3.24');
  assert.equal(githubVon('git+https://github.com/Hopding/pdf-lib.git'), 'Hopding/pdf-lib');
  assert.equal(githubVon('git@github.com:eemeli/yaml.git'), 'eemeli/yaml');
  assert.equal(githubVon('github:fastify/fastify'), 'fastify/fastify');
  assert.equal(githubVon('https://gitlab.com/x/y'), null);
});

test('ausNpm: letzte Version, Takt, Pflegende, veraltet, Herkunftsnachweis', () => {
  const doc = npmDoc({
    name: 'p',
    versionen: { '1.0.0': 1200, '2.0.0': 400, '2.1.0': 100, '3.0.0-beta.1': 50 },
    latest: '2.1.0',
    maintainer: { '1.0.0': ['anna'], '2.1.0': ['bernd'] },
    deprecated: { '2.1.0': 'nicht mehr gepflegt' },
    nachweis: ['1.0.0'],
  });
  const n = ausNpm(doc, '1.0.0', { jetzt: JETZT });
  assert.equal(n.latest, '2.1.0');
  assert.equal(n.versionen24, 2); // Vorabversionen zählen nicht
  assert.equal(n.majors36, 1);
  assert.deepEqual(n.pflegende, ['bernd']);
  assert.deepEqual(n.gewechselt, ['anna']);
  assert.equal(n.veraltet, 'nicht mehr gepflegt');
  assert.equal(n.nachweis, true);
  assert.equal(n.github, 'beispiel/p');
  // Neue Person dazu, alte bleibt: kein Wechsel, aber genannt
  const d2 = npmDoc({ name: 'q', versionen: { '1.0.0': 10, '1.1.0': 5 }, latest: '1.1.0', maintainer: { '1.1.0': ['anna', 'carla'] } });
  const n2 = ausNpm(d2, '1.0.0', { jetzt: JETZT });
  assert.equal(n2.gewechselt, null);
  assert.deepEqual(n2.neuePflegende, ['carla']);
});

test('markierenNpm: Alter, Major, neu, Wechsel, feste Auslöser', () => {
  const basis = {
    version: '1.17.1',
    latest: '1.17.1',
    letzteVersion: Date.parse(tage(400)),
    neuePflegende: [],
    gewechselt: null,
    veraltet: '',
  };
  assert.deepEqual(markierenNpm(basis, { name: 'yaml', jetzt: JETZT, seit: SEIT, neu: false, meldungenSeit: 0 }), []);
  // 400 Tage: die 12 Monate wurden seit dem letzten Steckbrief (SEIT, vor 93 Tagen) überschritten
  const pdf = markierenNpm(basis, { name: 'pdf-lib', jetzt: JETZT, seit: SEIT, neu: false, meldungenSeit: 1 });
  assert.ok(pdf.some((m) => m.includes('12 Monate ohne Version')));
  assert.ok(pdf.some((m) => m.includes('neue Meldung (fremde Dateien)')));
  const alt = markierenNpm(
    { ...basis, letzteVersion: Date.parse(tage(800)), latest: '2.0.0', gewechselt: ['anna'], veraltet: 'x' },
    { name: 'p', jetzt: JETZT, seit: SEIT, neu: true, meldungenSeit: 3 },
  );
  assert.deepEqual(alt.slice(0, 2), ['als veraltet markiert', 'seit 10/2024 keine Version']);
  assert.ok(alt.includes('neue Major-Version 2.0.0') && alt.includes('neu im Baum') && alt.includes('Pflegende gewechselt'));
  assert.ok(!alt.some((m) => m.includes('fremde Dateien'))); // p liest keine fremden Dateien
});

test('Zeitgrenzen markieren nur beim Überschreiten seit dem letzten Steckbrief (#1819, Punkt 6)', () => {
  // pdf-lib: letzte Version 11/2021, seit Jahren über beiden Grenzen → keine Markierung mehr, Alter bleibt sichtbar
  const alt = {
    version: '1.17.1',
    latest: '1.17.1',
    letzteVersion: Date.parse('2021-11-06T00:00:00Z'),
    neuePflegende: [],
    gewechselt: null,
    veraltet: '',
  };
  assert.deepEqual(markierenNpm(alt, { name: 'pdf-lib', jetzt: JETZT, seit: SEIT, neu: false, meldungenSeit: 0 }), []);
  // Neue Meldung seit dem letzten Steckbrief markiert weiterhin (fremde Dateien)
  assert.deepEqual(markierenNpm(alt, { name: 'pdf-lib', jetzt: JETZT, seit: SEIT, neu: false, meldungenSeit: 1 }), [
    '**fester Auslöser:** neue Meldung (fremde Dateien)',
  ]);
  // Als veraltet markiert: weiterhin
  assert.deepEqual(markierenNpm({ ...alt, veraltet: 'x' }, { name: 'pdf-lib', jetzt: JETZT, seit: SEIT, neu: false, meldungenSeit: 0 }), [
    'als veraltet markiert',
  ]);
  assert.equal(grenzeNeuUeberschritten(Date.parse(tage(750)), 24, { jetzt: JETZT, seit: SEIT }), true);
  assert.equal(grenzeNeuUeberschritten(Date.parse(tage(900)), 24, { jetzt: JETZT, seit: SEIT }), false);
  assert.equal(grenzeNeuUeberschritten(Date.parse(tage(300)), 12, { jetzt: JETZT, seit: SEIT }), false);
});

test('Pflegende: umbenanntes Konto und GitHub Actions mit Herkunftsnachweis sind kein Wechsel (#1819, Punkt 5)', () => {
  // htmlparser2: Konto feedic heißt jetzt fb55 (gleiche E-Mail), neueste Version über Trusted Publishing
  const doc = npmDoc({ name: 'htmlparser2', versionen: { '10.0.0': 300, '12.0.0': 10 }, latest: '12.0.0', nachweis: ['12.0.0'] });
  doc.versions['10.0.0'].maintainers = [{ name: 'feedic', email: 'me@example.org' }];
  doc.versions['12.0.0'].maintainers = [{ name: 'fb55', email: 'me@example.org' }];
  doc.versions['12.0.0']._npmUser = { name: 'GitHub Actions', trustedPublisher: { id: 'github' } };
  const n = ausNpm(doc, '10.0.0', { jetzt: JETZT });
  assert.equal(n.gewechselt, null);
  assert.deepEqual(n.neuePflegende, []);
  assert.equal(n.jetztMitNachweis, false);
  // Andere Konten, aber über Actions mit Herkunftsnachweis: kein Wechsel, getrennt genannt
  doc.versions['12.0.0'].maintainers = [{ name: 'neu', email: 'neu@example.org' }];
  const n2 = ausNpm(doc, '10.0.0', { jetzt: JETZT });
  assert.equal(n2.gewechselt, null);
  assert.equal(n2.jetztMitNachweis, true);
  // … aber die neuen Konten markieren weiter: der Nachweis belegt, wo gebaut wurde, nicht wer (Prüfung Sicherheit, #1830)
  assert.deepEqual(n2.neuePflegende, ['neu']);
  assert.ok(
    markierenNpm(n2, { name: 'htmlparser2', jetzt: JETZT, seit: SEIT, neu: false, meldungenSeit: 0 }).includes('neu Pflegende: neu'),
  );
  // Andere Konten ohne Actions: Wechsel wie bisher
  delete doc.versions['12.0.0']._npmUser;
  assert.deepEqual(ausNpm(doc, '10.0.0', { jetzt: JETZT }).gewechselt, ['feedic']);
});

test('Pflegende: neues Konto neben einem bleibenden oder umbenannten markiert (Prüfung Sicherheit, #1830)', () => {
  const doc = npmDoc({ name: 'p', versionen: { '1.0.0': 300, '1.1.0': 10 }, latest: '1.1.0' });
  doc.versions['1.0.0'].maintainers = [{ name: 'alice', email: 'alice@example.org' }];
  // alice bleibt, mallory kommt dazu
  doc.versions['1.1.0'].maintainers = [
    { name: 'alice', email: 'alice@example.org' },
    { name: 'mallory', email: 'm@example.org' },
  ];
  const n = ausNpm(doc, '1.0.0', { jetzt: JETZT });
  assert.equal(n.gewechselt, null);
  assert.deepEqual(markierenNpm(n, { name: 'p', jetzt: JETZT, seit: SEIT, neu: false, meldungenSeit: 0 }), ['neu Pflegende: mallory']);
  // alice umbenannt (gleiche E-Mail), mallory kommt dazu: nur mallory ist neu
  doc.versions['1.1.0'].maintainers[0].name = 'alice2';
  assert.deepEqual(ausNpm(doc, '1.0.0', { jetzt: JETZT }).neuePflegende, ['mallory']);
});

test('Zeitfenster der Grenzen: keine Lücke zwischen zwei Läufen (Prüfung Sicherheit, #1830)', () => {
  // Läufe am 02.10.2026 und 02.01.2027, Vergleichsrelease 84 Tage alt (10.10.2026); 12 Monate am 05.10.2026 überschritten
  const okt = Date.parse('2026-10-02T06:00:00Z');
  const seit = JETZT - 84 * 86400e3;
  const letzte = Date.parse('2025-10-05T00:00:00Z') - 2 * 86400e3; // so, dass die 12 Monate (30,44 Tage) Anfang Oktober enden
  assert.equal(grenzeNeuUeberschritten(letzte, 12, { jetzt: okt, seit: zeitfensterSeit(okt - 84 * 86400e3, okt) }), false);
  assert.equal(grenzeNeuUeberschritten(letzte, 12, { jetzt: JETZT, seit }), false); // ohne Zuschlag: durchgefallen
  assert.equal(grenzeNeuUeberschritten(letzte, 12, { jetzt: JETZT, seit: zeitfensterSeit(seit, JETZT) }), true);
  assert.equal(zeitfensterSeit(SEIT - 200 * 86400e3, JETZT), SEIT - 200 * 86400e3); // längeres Fenster bleibt
});

test('Kalender-Versionen und feste Projekt-IDs bei release-monitoring.org (#1819, Punkte 2 und 4)', () => {
  assert.equal(monatsAbstand('26.11.0', '25.12.0'), 11);
  assert.equal(monatsAbstand('27.01.0', '25.12.0'), 13);
  assert.equal(monatsAbstand('1.4.1', '25.12.0'), null);
  // qpdf: zuerst das gleichnamige R-Paket, gewählt wird das Projekt mit der festen ID
  const qpdf = {
    items: [
      { id: 19075, name: 'qpdf', stable_versions: ['1.4.1'] },
      { id: ANITYA_ID.qpdf, name: 'qpdf', stable_versions: ['12.4.2'] },
    ],
  };
  assert.equal(ausAnitya(qpdf, 'qpdf'), '12.4.2');
  assert.equal(ausAnitya({ items: [qpdf.items[0]] }, 'qpdf'), null);
});

test('osvZaehlung: 12 Monate und seit dem letzten Steckbrief, zurückgezogene nicht', () => {
  const v = [{ published: tage(10) }, { published: tage(200) }, { published: tage(500) }, { published: tage(5), withdrawn: tage(1) }];
  assert.deepEqual(osvZaehlung(v, { jetzt: JETZT, seit: SEIT }), { jahr: 2, seit: 1 });
});

/** tar-Eintrag (ustar) für den Test. */
function tarEintrag(name, inhalt) {
  const kopf = Buffer.alloc(512);
  kopf.write(name, 0, 'latin1');
  kopf.write(`${inhalt.length.toString(8).padStart(11, '0')}\0`, 124, 'latin1');
  kopf.write('0', 156, 'latin1');
  return Buffer.concat([kopf, inhalt, Buffer.alloc((512 - (inhalt.length % 512)) % 512)]);
}

test('apkIndex: zwei gzip-Glieder (Signatur, Index), neueste Version je Paket', () => {
  const sig = gzipSync(tarEintrag('.SIGN.RSA.x.pub', Buffer.from('sig')));
  const text =
    'P:qpdf\nV:12.3.2-r0\nt:1760000000\no:qpdf\nm:Jemand <a@example.org>\n\nP:qpdf\nV:12.3.3-r0\nt:1765000000\no:qpdf\n\nP:poppler-utils\nV:25.12.0-r1\nt:1750000000\no:poppler\n\n';
  const idx = gzipSync(
    Buffer.concat([tarEintrag('DESCRIPTION', Buffer.from('v3.24')), tarEintrag('APKINDEX', Buffer.from(text)), Buffer.alloc(1024)]),
  );
  const m = apkIndex(Buffer.concat([sig, idx]));
  assert.deepEqual(m.get('qpdf'), { version: '12.3.3-r0', zeit: 1765000000000, herkunft: 'qpdf', pflege: '' });
  assert.equal(m.get('poppler-utils').herkunft, 'poppler');
  assert.deepEqual(Object.keys(tarDateien(Buffer.concat([tarEintrag('A', Buffer.from('1')), Buffer.alloc(1024)]))), ['A']);
});

test('Upstream, Debian, endoflife.date', () => {
  assert.equal(
    ausAnitya(
      { items: [{ id: ANITYA_ID.poppler, name: 'Poppler', stable_versions: ['26.01.0'], latest_version: '26.02.0-rc' }] },
      'poppler',
    ),
    '26.01.0',
  );
  assert.equal(ausAnitya({ items: [] }, 'x'), null);
  // Nur der exakte Name, nur Versionen ohne Text, Links oder Erwähnungen (Prüfung Sicherheit)
  assert.equal(ausAnitya({ items: [{ name: 'poppler-fremd', stable_versions: ['99.0'] }] }, 'poppler'), null);
  assert.equal(
    ausAnitya(
      { items: [{ id: ANITYA_ID.poppler, name: 'poppler', stable_versions: ['1.0 @jemand [x](https://example.org)'] }] },
      'poppler',
    ),
    null,
  );
  assert.equal(ausAnitya({ items: [{ name: 'tini', stable_versions: ['0.19.0'] }] }, 'tini'), '0.19.0'); // ohne feste ID: Name
  assert.equal(ausDebian({ versions: [{ version: '<b>1</b>', suites: ['sid'] }] }), null);
  assert.equal(ausDebian({ versions: [{ version: '1.0-1', suites: ['sid', '@x y'] }] }), '1.0-1 (sid)');
  assert.equal(versionOderNull('2:12.3.2-1+b1~deb13'), '2:12.3.2-1+b1~deb13');
  assert.equal(ausDebian({ versions: [{ version: '12.3.2-1', suites: ['sid', 'forky'] }] }), '12.3.2-1 (sid, forky)');
  const eol = [
    { cycle: '26', eol: '2029-04-30', latest: '26.14.0' },
    { cycle: '24', eol: '2028-04-30', latest: '24.9.0' },
  ];
  assert.deepEqual(ausEol(eol, '26.13.1'), { zyklus: '26', eol: Date.parse('2029-04-30'), latest: '26.14.0' });
  assert.equal(ausEol([{ cycle: '3.24', eol: '2028-05-01', latest: '3.24.1' }], '3.24').zyklus, '3.24');
});

test('bewertet: übernommen, bei Markierung oder ohne Eintrag „neu bewerten“', () => {
  const bw = { pakete: { yaml: { risiko: 'niedrig', vorschlag: 'behalten' } } };
  assert.deepEqual(bewertet(bw, 'yaml', []), { risiko: 'niedrig', vorschlag: 'behalten' });
  assert.equal(bewertet(bw, 'yaml', ['x']).risiko, 'niedrig · **neu bewerten**');
  assert.deepEqual(bewertet(bw, 'neu', []), { risiko: '**neu bewerten**', vorschlag: '–' });
});

// ---------------------------------------------------------------------------------------------------------------
// Ablauf mit nachgestellten Quellen

const zeile = (art, name, version, ebene, mehr = {}) => ({
  art,
  name,
  version,
  lizenz: 'MIT',
  varianten: ['dms', 'dms-komplett'],
  architekturen: ['amd64', 'arm64'],
  herkunft: '',
  quelle: '',
  ebene,
  durch: [],
  einsatz: ['Betrieb'],
  zweck: '',
  ...mehr,
});
const BESTAND = [
  zeile('npm (Server)', 'pdf-lib', '1.17.1', 1, { zweck: 'PDFs | zusammenstellen' }),
  zeile('npm (Server)', 'pako', '1.0.11', 2, { durch: ['pdf-lib'] }),
  zeile('npm (Server)', 'neuling', '1.0.0', 2, { durch: ['pdf-lib'] }),
  zeile('npm (Werkzeug)', 'eslint', '10.0.0', 1, { einsatz: ['Entwicklung'] }),
  zeile('Alpine-Paket', 'poppler-utils', '25.12.0-r1', 1, {
    herkunft: 'poppler',
    quelle: 'https://pkgs.alpinelinux.org/packages?name=poppler-utils&branch=v3.24',
  }),
  zeile('Alpine-Paket', 'font-liberation', '2.1.5-r2', 1, {
    quelle: 'https://pkgs.alpinelinux.org/packages?name=font-liberation&branch=v3.24',
  }),
  zeile('Alpine-Paket', 'qpdf', '12.3.2-r0', 1, { quelle: 'https://pkgs.alpinelinux.org/packages?name=qpdf&branch=v3.24' }),
  zeile('Laufzeit', 'node', '26.13.1', 1),
];
const VORHER = BESTAND.filter((b) => b.name !== 'neuling');

function nachgestellt({ ohne = [] } = {}) {
  const abgefragt = [];
  const hole = async (url, o = {}) => {
    abgefragt.push(o.inhalt ? `${url} ${JSON.stringify(o.inhalt)}` : url);
    const host = new URL(url).host;
    if (ohne.includes(host)) throw new Error('kein Netz');
    if (url.includes('registry.npmjs.org/pdf-lib')) return npmDoc({ name: 'pdf-lib', versionen: { '1.17.1': 1800 }, latest: '1.17.1' });
    if (url.includes('registry.npmjs.org/pako'))
      return npmDoc({ name: 'pako', versionen: { '1.0.11': 2000, '2.1.0': 900 }, latest: '2.1.0', deprecated: { '1.0.11': 'alt' } });
    if (url.includes('registry.npmjs.org/neuling')) return npmDoc({ name: 'neuling', versionen: { '1.0.0': 30 }, latest: '1.0.0' });
    if (host === 'api.osv.dev') {
      const n = o.inhalt.package.name;
      if (n === 'pdf-lib') return { vulns: [{ id: 'GHSA-aaaa', published: tage(20) }] };
      if (n === 'poppler' && !o.inhalt.page_token) return { vulns: [{ id: 'CVE-1', published: tage(50) }], next_page_token: 'z' };
      if (n === 'poppler') return { vulns: [{ id: 'CVE-2', published: tage(300) }] };
      return {};
    }
    if (host === 'api.securityscorecards.dev') return { score: 4.2 };
    if (host === 'dl-cdn.alpinelinux.org') {
      if (url.includes('/community/')) return null;
      const t =
        'P:poppler-utils\nV:25.12.1-r0\nt:1765000000\no:poppler\n\nP:font-liberation\nV:2.1.5-r2\nt:1655000000\no:font-liberation\n\n' +
        'P:qpdf\nV:12.3.2-r0\nt:1765000000\no:qpdf\n\n';
      return gzipSync(Buffer.concat([tarEintrag('APKINDEX', Buffer.from(t)), Buffer.alloc(1024)]));
    }
    if (host === 'release-monitoring.org')
      return url.includes('qpdf')
        ? {
            items: [
              { id: 19075, name: 'qpdf', stable_versions: ['1.4.1'] },
              { id: 5542, name: 'qpdf', stable_versions: ['12.4.2'] },
            ],
          }
        : url.includes('liberation')
          ? { items: [{ name: 'liberation-fonts', stable_versions: ['2.1.5'] }] }
          : { items: [{ id: 3686, name: 'poppler', stable_versions: ['27.01.0'] }] };
    if (host === 'sources.debian.org') return { versions: [{ version: '25.03.0-5', suites: ['sid'] }] };
    if (url.endsWith('/nodejs.json')) return [{ cycle: '26', eol: '2027-04-30', latest: '26.14.0' }];
    if (url.endsWith('/alpine.json')) return [{ cycle: '3.24', eol: '2028-05-01', latest: '3.24.1' }];
    throw new Error(`unerwartet: ${url}`);
  };
  return { hole, abgefragt };
}

test('sammeln und markdown: alle Quellen, Markierungen, nichts zu „unserer Version“', async () => {
  const { hole, abgefragt } = nachgestellt();
  const daten = await sammeln({ bestandteile: BESTAND, vorher: VORHER, hole, jetzt: JETZT, seit: SEIT });
  assert.deepEqual(daten.fehler, []);
  assert.equal(daten.npm.length, 1);
  const pdf = daten.npm[0];
  assert.equal(pdf.mit, 2);
  assert.equal(pdf.score, 4.2);
  assert.deepEqual(pdf.osv, { jahr: 1, seit: 1 });
  // Seit Jahren ohne Version, das war schon beim letzten Steckbrief so: nur die neue Meldung markiert
  assert.deepEqual(pdf.markiert, ['**fester Auslöser:** neue Meldung (fremde Dateien)']);
  // Werkzeuge (nicht im Image) fragt der Steckbrief nicht ab
  assert.ok(!abgefragt.some((u) => u.includes('eslint')));
  // OSV fragt nie nach einer Version (sonst stünde im Ergebnis, was uns betrifft)
  const osv = abgefragt.filter((u) => u.includes('api.osv.dev'));
  assert.ok(osv.length > 0);
  for (const u of osv) {
    assert.doesNotMatch(u, /"version"/);
    for (const b of BESTAND) assert.ok(!u.includes(`"${b.version}"`), `${u} enthält ${b.version}`);
  }
  const popp = daten.alpine.find((a) => a.b.name === 'poppler-utils');
  assert.equal(popp.neueste.version, '25.12.1-r0');
  assert.deepEqual(popp.osv, { jahr: 2, seit: 1 }); // zwei Seiten bei OSV
  assert.deepEqual(popp.markiert, [
    'Alpine hat 25.12.1-r0',
    'upstream 13 Monate neuer',
    '**fester Auslöser:** neue Meldung (fremde Dateien)',
  ]);
  assert.equal(popp.debian, '25.03.0-5 (sid)');
  // Schrift ohne Paketbau seit 2022: keine Markierung; qpdf: richtiges Projekt, keine Markierung
  assert.deepEqual(daten.alpine.find((a) => a.b.name === 'font-liberation').markiert, []);
  const qpdf = daten.alpine.find((a) => a.b.name === 'qpdf');
  assert.equal(qpdf.upstream, '12.4.2');
  assert.deepEqual(qpdf.markiert, []);
  const node = daten.laufzeit.find((l) => l.name === 'Node.js');
  assert.deepEqual(node.markiert, ['Pflege endet 2027-04-30', '26.14.0 erschienen']);
  assert.equal(daten.laufzeit.find((l) => l.name === 'Alpine (Basis)').eol.zyklus, '3.24');
  assert.deepEqual(
    daten.auffaellig.veraltet.map((x) => x.b.name),
    ['pako'],
  );
  assert.deepEqual(
    daten.auffaellig.neu.map((x) => x.b.name),
    ['neuling'],
  );

  const md = markdown({
    daten,
    tag: 'v1.0.0',
    stabilTag: 'v0.8.2',
    vorherTag: 'v0.9.0',
    jetzt: JETZT,
    seit: SEIT,
    bewertung: { stand: 'Test', pakete: { 'pdf-lib': { risiko: 'mittel', vorschlag: 'behalten' } } },
  });
  assert.match(md, /^## Risikosteckbrief der Abhängigkeiten – Q1\/2027/);
  assert.match(md, /Bestandteilen von \*\*v1\.0\.0\*\* \(neuestes Release; `:stabil` ist gerade \*\*v0\.8\.2\*\*\)/);
  assert.match(md, /\| 27\.01\.0 \(13 Mon\. neuer\) \|/);
  assert.match(md, /\| `pdf-lib` \| 1\.17\.1 \(1\.17\.1\) \| PDFs \\\| zusammenstellen \| 2 \|/);
  assert.match(md, /mittel · \*\*neu bewerten\*\* \| behalten \|/);
  assert.match(md, /\*\*Als veraltet markiert:\*\* `pako`/);
  assert.match(md, /\*\*Neu im Baum seit v0\.9\.0:\*\* `neuling`/);
  assert.doesNotMatch(md, /GHSA-|CVE-/); // keine Kennungen von Meldungen
  assert.doesNotMatch(md, /Nicht abrufbar/);
});

test('sammeln: fehlende Quellen → „nicht abrufbar“, kein Abbruch', async () => {
  const { hole } = nachgestellt({ ohne: ['api.osv.dev', 'release-monitoring.org', 'endoflife.date', 'dl-cdn.alpinelinux.org'] });
  const daten = await sammeln({ bestandteile: BESTAND, vorher: null, hole, jetzt: JETZT, seit: SEIT });
  assert.deepEqual(daten.fehler, ['Alpine (APKINDEX)', 'OSV', 'endoflife.date', 'release-monitoring.org']);
  const md = markdown({ daten, tag: 'v1.0.0', vorherTag: null, jetzt: JETZT, seit: SEIT, bewertung: { pakete: {} } });
  assert.match(md, /OSV nicht abrufbar/);
  assert.match(md, /\*\*Nicht abrufbar in diesem Lauf:\*\* Alpine \(APKINDEX\), OSV, endoflife\.date, release-monitoring\.org/);
  assert.match(md, /\*\*Neu im Baum:\*\* kein Vergleich/);
});

test('Upstream ohne feste Projekt-ID oder unlesbare Kalender-Version: sichtbar markiert (Prüfung Sicherheit, #1830)', async () => {
  const { hole: basis } = nachgestellt();
  const hole = async (url, o) => {
    if (new URL(url).host !== 'release-monitoring.org') return basis(url, o);
    if (url.includes('qpdf')) return { items: [{ id: 19075, name: 'qpdf', stable_versions: ['1.4.1'] }] }; // 5542 fehlt
    if (url.includes('poppler')) return { items: [{ id: 3686, name: 'poppler', stable_versions: ['v2027'] }] };
    return basis(url, o);
  };
  const daten = await sammeln({ bestandteile: BESTAND, vorher: VORHER, hole, jetzt: JETZT, seit: SEIT });
  const qpdf = daten.alpine.find((a) => a.b.name === 'qpdf');
  assert.deepEqual(qpdf.markiert, ['Upstream-Projekt nicht zuzuordnen']);
  const popp = daten.alpine.find((a) => a.b.name === 'poppler-utils');
  assert.ok(popp.markiert.includes('Upstream-Version nicht lesbar'));
  const md = markdown({ daten, tag: 'v1.0.0', vorherTag: 'v0.9.0', jetzt: JETZT, seit: SEIT, bewertung: { pakete: {} } });
  assert.match(md, /\| qpdf \| 12\.3\.2-r0 \| v3\.24 \(12\.3\.2-r0\) \| nicht zuzuordnen \|/);
});
