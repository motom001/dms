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
  githubVon,
  major,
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
  assert.deepEqual(markierenNpm(basis, { name: 'yaml', jetzt: JETZT, neu: false, meldungenSeit: 0 }), []);
  const pdf = markierenNpm(basis, { name: 'pdf-lib', jetzt: JETZT, neu: false, meldungenSeit: 1 });
  assert.ok(pdf.some((m) => m.includes('12 Monate ohne Version')));
  assert.ok(pdf.some((m) => m.includes('neue Meldung (fremde Dateien)')));
  const alt = markierenNpm(
    { ...basis, letzteVersion: Date.parse(tage(800)), latest: '2.0.0', gewechselt: ['anna'], veraltet: 'x' },
    { name: 'p', jetzt: JETZT, neu: true, meldungenSeit: 3 },
  );
  assert.deepEqual(alt.slice(0, 2), ['als veraltet markiert', 'seit 10/2024 keine Version']);
  assert.ok(alt.includes('neue Major-Version 2.0.0') && alt.includes('neu im Baum') && alt.includes('Pflegende gewechselt'));
  assert.ok(!alt.some((m) => m.includes('fremde Dateien'))); // p liest keine fremden Dateien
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
    ausAnitya({ items: [{ name: 'Poppler', stable_versions: ['26.01.0'], latest_version: '26.02.0-rc' }] }, 'poppler'),
    '26.01.0',
  );
  assert.equal(ausAnitya({ items: [] }, 'x'), null);
  // Nur der exakte Name, nur Versionen ohne Text, Links oder Erwähnungen (Prüfung Sicherheit)
  assert.equal(ausAnitya({ items: [{ name: 'poppler-fremd', stable_versions: ['99.0'] }] }, 'poppler'), null);
  assert.equal(ausAnitya({ items: [{ name: 'poppler', stable_versions: ['1.0 @jemand [x](https://example.org)'] }] }, 'poppler'), null);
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
      const t = 'P:poppler-utils\nV:25.12.1-r0\nt:1765000000\no:poppler\n\n';
      return gzipSync(Buffer.concat([tarEintrag('APKINDEX', Buffer.from(t)), Buffer.alloc(1024)]));
    }
    if (host === 'release-monitoring.org') return { items: [{ name: 'poppler', stable_versions: ['26.01.0'] }] };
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
  assert.ok(pdf.markiert.some((m) => m.includes('12 Monate ohne Version')));
  assert.ok(pdf.markiert.some((m) => m.includes('fremde Dateien')));
  // Werkzeuge (nicht im Image) fragt der Steckbrief nicht ab
  assert.ok(!abgefragt.some((u) => u.includes('eslint')));
  // OSV fragt nie nach einer Version (sonst stünde im Ergebnis, was uns betrifft)
  const osv = abgefragt.filter((u) => u.includes('api.osv.dev'));
  assert.ok(osv.length > 0);
  for (const u of osv) {
    assert.doesNotMatch(u, /"version"/);
    for (const b of BESTAND) assert.ok(!u.includes(`"${b.version}"`), `${u} enthält ${b.version}`);
  }
  const [popp] = daten.alpine;
  assert.equal(popp.neueste.version, '25.12.1-r0');
  assert.deepEqual(popp.osv, { jahr: 2, seit: 1 }); // zwei Seiten bei OSV
  assert.deepEqual(popp.markiert, [
    'Alpine hat 25.12.1-r0',
    'neue Major-Version upstream 26.01.0',
    '**fester Auslöser:** neue Meldung (fremde Dateien)',
  ]);
  assert.equal(popp.debian, '25.03.0-5 (sid)');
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
    vorherTag: 'v0.9.0',
    jetzt: JETZT,
    seit: SEIT,
    bewertung: { stand: 'Test', pakete: { 'pdf-lib': { risiko: 'mittel', vorschlag: 'behalten' } } },
  });
  assert.match(md, /^## Risikosteckbrief der Abhängigkeiten – Q1\/2027/);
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
