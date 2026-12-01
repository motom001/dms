// Lizenzen überwachen (#1395): Einteilung, Befunde, Kennzeichnung, Meldung als Issue, wöchentliche Neuprüfung.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  MARKE_AN,
  MARKE_AUS,
  ausdruckKlasse,
  block,
  blockErsetzen,
  gruendeNachListe,
  issueTitel,
  kennung,
  listeLesen,
  melden,
  pruefen,
  pruefstatus,
  woche,
} from './lizenzen.mjs';
import { ausCsv, csv } from './bestandteile.mjs';

const LISTE = {
  erlaubt: ['MIT', 'BSD-3-Clause', 'Apache-2.0', 'Public Domain'],
  eigenstaendig: { lizenzen: ['GPL-2.0-or-later', 'LGPL-2.1-or-later'], pakete: { poppler: 'eigenständiges Programm' } },
  gesperrt: ['AGPL-*'],
  ausnahmen: { mailsplit: { lizenz: 'MIT OR EUPL-1.1', gewaehlt: 'MIT', grund: 'MIT gewählt' } },
};
const b = (art, name, lizenz, mehr = {}) => ({
  art,
  name,
  version: '1.0',
  lizenz,
  varianten: ['dms'],
  architekturen: ['amd64'],
  einsatz: ['Betrieb'],
  ...mehr,
});

test('Ausdrücke: OR nimmt die günstigste Wahl, AND die strengste Kennung', () => {
  assert.equal(ausdruckKlasse('MIT', LISTE), 'erlaubt');
  assert.equal(ausdruckKlasse('MIT AND Public Domain', LISTE), 'erlaubt');
  assert.equal(ausdruckKlasse('MIT AND GPL-2.0-or-later', LISTE), 'eigenstaendig');
  assert.equal(ausdruckKlasse('GPL-2.0-or-later OR MIT', LISTE), 'erlaubt');
  assert.equal(ausdruckKlasse('MIT AND EUPL-1.1', LISTE), 'nicht-auf-liste');
  assert.equal(ausdruckKlasse('AGPL-3.0-only OR MIT', LISTE), 'erlaubt');
  assert.equal(ausdruckKlasse('AGPL-3.0-only', LISTE), 'gesperrt');
  assert.equal(ausdruckKlasse('MIT AND AGPL-3.0-or-later', LISTE), 'gesperrt');
  assert.equal(ausdruckKlasse('GPL-2.0-or-later WITH Classpath-exception-2.0', LISTE), 'eigenstaendig');
  // Klammern werden nicht aufgelöst: vorsichtig alles als AND.
  assert.equal(ausdruckKlasse('MIT AND (GPL-2.0-or-later OR BSD-3-Clause)', LISTE), 'eigenstaendig');
  assert.equal(ausdruckKlasse('', LISTE), 'ohne');
});

test('Eigenständig nur für vermerkte Alpine-Pakete, Ausnahmen nur für genau den Ausdruck', () => {
  assert.deepEqual(gruendeNachListe(b('Alpine-Paket', 'poppler', 'GPL-2.0-or-later'), LISTE), []);
  assert.deepEqual(gruendeNachListe(b('Alpine-Paket', 'neu', 'GPL-2.0-or-later'), LISTE), ['eigenstaendig']);
  assert.deepEqual(gruendeNachListe(b('npm (Server)', 'poppler', 'GPL-2.0-or-later'), LISTE), ['eigenstaendig']);
  assert.deepEqual(gruendeNachListe(b('npm (Server)', 'mailsplit', 'MIT OR EUPL-1.1'), LISTE), []);
  assert.deepEqual(gruendeNachListe(b('npm (Server)', 'mailsplit', 'EUPL-1.2'), LISTE), ['ausnahme']);
  assert.deepEqual(gruendeNachListe(b('npm (Server)', 'x', ''), LISTE), ['ohne']);
  assert.deepEqual(gruendeNachListe(b('npm (Server)', 'x', 'SSPL-1.0'), LISTE), ['nicht-auf-liste']);
});

test('Befunde: nur Bestandteile im Image, geänderte Lizenz zählt auch, wenn sie erlaubt ist; je Bestandteil einmal', () => {
  const liste = [
    b('npm (Server)', 'a', 'MIT'),
    b('npm (Server)', 'b', 'MIT', { einsatz: ['Entwicklung'] }),
    b('npm (Server)', 'c', 'EUPL-1.2'),
    b('npm (Server)', 'c', 'EUPL-1.2', { version: '2.0', architekturen: ['arm64'] }),
    b('Alpine-Paket', 'd', 'BSD-3-Clause'),
    b('npm (Server)', 'e', 'EUPL-1.2', { einsatz: ['Test'] }),
  ];
  const befunde = pruefen(liste, LISTE, [{ art: 'Alpine-Paket', name: 'd', vorher: 'MIT', jetzt: 'BSD-3-Clause' }]);
  assert.deepEqual(
    befunde.map((f) => [f.name, f.version, f.gruende, f.vorher]),
    [
      ['d', '1.0', ['geaendert'], 'MIT'],
      ['c', '1.0, 2.0', ['nicht-auf-liste'], undefined],
    ],
  );
  assert.equal(pruefstatus(liste[0], befunde), 'geprüft');
  assert.equal(pruefstatus(liste[1], befunde), '');
  assert.equal(pruefstatus(liste[2], befunde), 'nicht geprüft');
  assert.equal(pruefstatus(liste[2], befunde, { 'npm (Server) c': 41 }), 'nicht geprüft (#41)');
});

test('Kennzeichnung im Release-Text: oben, mit Issue; alles geprüft mit Verweis auf die Liste dieser Version', () => {
  const befunde = pruefen([b('npm (Server)', 'c|x', 'EUPL-1.2')], LISTE);
  const text = block(befunde, { tag: 'v1.2.3', issues: { 'npm (Server) c|x': 7 } });
  assert.ok(text.startsWith(MARKE_AN) && text.endsWith(MARKE_AUS));
  assert.match(text, /Lizenz noch nicht geprüft/);
  assert.match(text, /\| `c\\\|x` \(npm \(Server\)\) \| 1\.0 \| EUPL-1\.2 \| Lizenz nicht auf der Liste \| #7 \|/);
  assert.match(text, /blob\/v1\.2\.3\/\.github\/lizenzen-erlaubt\.json/);
  const gut = block([], { tag: 'v1.2.3', datum: '2026-12-07' });
  assert.match(gut, /\*\*Alle Lizenzen geprüft\*\*/);
  assert.match(gut, /Zuletzt geprüft: 2026-12-07/);

  // Ersetzen: zwischen den Marken, sonst direkt unter der Überschrift; ohne Abschnitt null.
  const release = `## Neu\n\nx\n\n## Bestandteile und Lizenzen\n\n${text}\n\nAutomatisch …\n`;
  const ersetzt = blockErsetzen(release, gut);
  assert.ok(ersetzt.includes(gut) && !ersetzt.includes('noch nicht geprüft'));
  assert.ok(ersetzt.endsWith('Automatisch …\n'));
  const alt = blockErsetzen('## Bestandteile und Lizenzen\n\nAutomatisch …\n', gut);
  assert.equal(alt, `## Bestandteile und Lizenzen\n\n${gut}\n\nAutomatisch …\n`);
  assert.equal(blockErsetzen('## Neu\n', gut), null);
});

test('Melden: neues Issue mit Labels, offenes bekommt nur bei Neuem einen Kommentar, Fehler halten nicht auf', () => {
  const befunde = pruefen(
    ['neu', 'alt', 'gleich', 'kaputt', '@scope/x'].map((n) => b('npm (Server)', n, 'EUPL-1.2')),
    LISTE,
  );
  const f = (n) => befunde.find((x) => x.name === n);
  const aufrufe = [];
  const gh = (args, eingabe) => {
    const pfad = args[1];
    if (eingabe) aufrufe.push([pfad, JSON.parse(eingabe)]);
    if (pfad.includes('/issues?state=open'))
      return JSON.stringify([
        { number: 5, title: issueTitel(f('alt')) },
        { number: 7, title: issueTitel(f('gleich')) },
        { number: 6, title: issueTitel(f('neu')), pull_request: {} },
      ]);
    // #5: zuletzt für eine andere Version gemeldet; #7: genau dieser Befund steht schon im letzten Kommentar.
    if (pfad === 'repos/x/y/issues/5') return JSON.stringify({ body: kennung(f('alt'), 'v1.2.2') });
    if (pfad === 'repos/x/y/issues/7') return JSON.stringify({ body: kennung(f('gleich'), 'v1.2.2') });
    if (pfad.startsWith('repos/x/y/issues/7/comments?')) return JSON.stringify([{ body: `x\n${kennung(f('gleich'), 'v1.2.3')}` }]);
    if (pfad.includes('/comments?')) return '[]';
    if (eingabe && JSON.parse(eingabe).title?.includes('kaputt')) throw new Error('kein Recht');
    return JSON.stringify({ number: 9 });
  };
  const warnungen = [];
  const issues = melden(befunde, { tag: 'v1.2.3', repo: 'x/y', gh, warnen: (w) => warnungen.push(w) });
  assert.deepEqual(issues, { 'npm (Server) alt': 5, 'npm (Server) gleich': 7, 'npm (Server) neu': 9, 'npm (Server) @scope/x': 9 });
  assert.deepEqual(
    aufrufe.map(([pfad, e]) => [pfad, e.title ?? null, e.labels ?? null]),
    [
      ['repos/x/y/issues', 'Lizenz prüfen: `@scope/x` (npm (Server))', ['bug', 'Kleinbetrieb', 'Mittelstand']],
      ['repos/x/y/issues/5/comments', null, null],
      ['repos/x/y/issues', 'Lizenz prüfen: `kaputt` (npm (Server))', ['bug', 'Kleinbetrieb', 'Mittelstand']],
      ['repos/x/y/issues', 'Lizenz prüfen: `neu` (npm (Server))', ['bug', 'Kleinbetrieb', 'Mittelstand']],
    ],
  );
  assert.match(aufrufe[0][1].body, /`@scope\/x`/);
  assert.ok(aufrufe[0][1].body.includes(kennung(f('@scope/x'), 'v1.2.3')));
  assert.equal(warnungen.length, 1);
  assert.deepEqual(melden([], { tag: 'v1', gh: () => assert.fail('kein Aufruf') }), {});
});

test('Woche: gleicher Bestandteil, heute anders erkannt → geändert; danach gegen die Liste', () => {
  const zeilen = ausCsv(
    csv([
      { ...b('Alpine-Paket', 'p', 'MIT'), herkunft: 'p', quelle: 'q', ebene: 2, durch: [], zweck: '' },
      { ...b('Alpine-Paket', 'q', 'MIT'), herkunft: 'q', quelle: 'q', ebene: 2, durch: [], zweck: '' },
    ]),
  );
  const heute = [
    { art: 'Alpine-Paket', name: 'p', version: '1.0', lizenz: 'EUPL-1.2' },
    { art: 'Alpine-Paket', name: 'q', version: '1.0', lizenz: 'MIT' },
  ];
  assert.deepEqual(
    woche(zeilen, heute, LISTE).map((f) => [f.name, f.vorher, f.lizenz, f.gruende]),
    [['p', 'MIT', 'EUPL-1.2', ['geaendert', 'nicht-auf-liste']]],
  );
});

test('Die Liste im Repository ist gültig und deckt das zuletzt veröffentlichte Image ab (Stand 0.313.1)', () => {
  const liste = listeLesen(new URL('../lizenzen-erlaubt.json', import.meta.url));
  for (const k of ['erlaubt', 'gesperrt']) assert.ok(Array.isArray(liste[k]) && liste[k].length, k);
  for (const [name, a] of Object.entries(liste.ausnahmen)) assert.ok(a.lizenz && a.grund, name);
  for (const [name, grund] of Object.entries(liste.eigenstaendig.pakete)) assert.ok(grund, name);
  const bestand = [
    ['Alpine-Paket', 'busybox', 'GPL-2.0-only'],
    ['Alpine-Paket', 'freetype', 'FTL AND GPL-2.0-or-later'],
    ['Alpine-Paket', 'cairo', 'LGPL-2.1-or-later AND MPL-1.1'],
    ['Alpine-Paket', 'libmd', 'BSD-3-Clause AND BSD-2-Clause AND ISC AND Beerware AND Public Domain'],
    ['Alpine-Paket', 'libsasl', 'BSD-3-Clause-Attribution AND BSD-4-Clause'],
    ['Alpine-Paket', 'xz-libs', 'GPL-2.0-or-later AND 0BSD AND Public Domain AND LGPL-2.1-or-later'],
    ['Alpine-Paket', 'libncursesw', 'X-11'],
    ['Alpine-Paket', 'libbz2', 'bzip-2-1.0.6'],
    ['Alpine-Paket', 'libjpeg-turbo', 'BSD-3-Clause AND IJG AND Zlib'],
    ['Schrift (Alpine)', 'font-dejavu', 'Bitstream-Vera'],
    ['npm (Server)', '@zone-eu/mailsplit', 'MIT OR EUPL-1.1'],
    ['npm (Server)', 'pako', 'MIT AND Zlib'],
    ['npm (Server)', 'nodemailer', 'MIT-0'],
    ['npm (Server)', 'postgres', 'Unlicense'],
    ['npm (Server)', 'x', 'BlueOak-1.0.0'],
  ];
  assert.deepEqual(
    pruefen(
      bestand.map(([art, name, lizenz]) => b(art, name, lizenz)),
      liste,
    ),
    [],
  );
  // Ein GPL-Paket im Code von Ablago fiele auf.
  assert.equal(pruefen([b('npm (Server)', 'busybox', 'GPL-2.0-only')], liste).length, 1);
});
