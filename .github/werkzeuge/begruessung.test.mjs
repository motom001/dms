import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { antwort, artVon, fehlend, sprache, vonAussen } from './begruessung.mjs';

const lies = (datei) => readFileSync(new URL(`../ISSUE_TEMPLATE/${datei}`, import.meta.url), 'utf8');
/** So schreibt GitHub ein ausgefülltes Formular in das Issue. */
const formular = (felder) =>
  Object.entries({ 'Sprache · Language': 'Deutsch', 'Was passiert? · What happens?': 'Seite leer.', ...felder })
    .map(([feld, wert]) => `### ${feld}\n\n${wert}`)
    .join('\n\n');

test('leere Angaben: Beschriftungen des Formulars zählen nicht', () => {
  assert.deepEqual(fehlend(formular({ 'Protokoll · Log': '_No response_' })), ['version', 'installation', 'client']);
});

test('ausgefüllte Angaben werden erkannt', () => {
  const voll = {
    'Ablago-Version · Ablago version': '0.356.0',
    'Wie hast du Ablago installiert? · How did you install Ablago?': 'TrueNAS Custom App',
    'Womit benutzt du Ablago? · What do you use Ablago with?': 'Firefox',
  };
  assert.deepEqual(fehlend(formular(voll)), []);
  assert.deepEqual(fehlend('TrueNAS Scale Version 25.10.10\nAblago Version 1.0.21\nTexterkennung scheitert'), ['client']);
  assert.deepEqual(fehlend('TrueNAS Scale Version 25.10.10, im Browser'), ['version']);
});

test('Sprache: Label vor Feld vor Text', () => {
  for (const datei of ['fehler.yml', 'wunsch.yml'])
    assert.match(lies(datei), /label: Sprache · Language\n.*\n\s+options:\n\s+- Deutsch\n\s+- English\n/);
  assert.equal(sprache('', formular({})), 'de');
  assert.equal(sprache('', formular({ 'Sprache · Language': 'English' })), 'en');
  assert.equal(sprache('', formular({}), ['language: english']), 'en');
  assert.equal(sprache('Search does not work', 'When I open the search, the page is empty.'), 'en');
  assert.equal(sprache('Suche geht nicht', 'Wenn ich die Suche öffne, ist die Seite leer.'), 'de');
});

test('Protokoll: Es zählt, was die Person selbst dazu schreibt', () => {
  const zeile = '2026-12-22 16:23:14.111+00:00 INFO [suche] Die Suche ist nicht bereit und der Index ist leer\n';
  const satz = 'Hint: the inbox folder works, only the document tools do not.';
  assert.equal(sprache('Ablago 1.0.0', `TrueNAS\n\n${zeile.repeat(40)}\n${satz}`), 'en');
  assert.equal(
    sprache('Ablago 1.0.0', `\`\`\`\n${'the log is not for the user\n'.repeat(9)}\`\`\`\nDer Ordner geht, nur die Suche nicht.`),
    'de',
  );
  assert.equal(sprache('Ablago 1.0.0', `TrueNAS\n\n${zeile.repeat(40)}`), null);
});

test('Sprache unklar: Deutsch und Englisch untereinander', () => {
  const a = antwort({ titel: 'Ablago', text: '', labels: [], erstes: true, name: 'melder' });
  assert.ok(a.indexOf('Hallo @melder,') < a.indexOf('Hello @melder,') && a.includes('Hello @melder,'));
});

test('erste Meldung bekommt Dank, Rückfragen und Ablauf', () => {
  const a = antwort({ titel: 'Suche geht nicht', text: '', labels: ['bug'], erstes: true, name: 'melder' });
  for (const stelle of ['Hallo @melder,', 'vielen Dank', 'Übersicht für GitHub kopieren', 'So geht es weiter', 'dienstags', 'automatisch'])
    assert.ok(a.includes(stelle), stelle);
});

test('spätere Meldung: nur Rückfragen, sonst nichts', () => {
  const a = antwort({ titel: 'Suche geht nicht', text: '', labels: [], erstes: false, name: 'melder' });
  assert.ok(a.includes('Übersicht für GitHub') && !a.includes('So geht es weiter'));
  assert.equal(antwort({ titel: 'x', text: 'Ablago 0.356.0, Docker, Firefox', labels: [], erstes: false, name: 'melder' }), null);
});

test('Wünsche und Hinweise ohne Rückfragen', () => {
  assert.equal(artVon(['bug', 'kaputter-link']), 'hinweis');
  assert.equal(artVon(['bug', 'documentation']), 'hinweis');
  for (const labels of [['wunsch'], ['bug', 'kaputter-link']]) {
    const a = antwort({ titel: 'x', text: '', labels, erstes: true, name: 'melder' });
    assert.ok(!a.includes('Übersicht für GitHub'));
    assert.equal(antwort({ titel: 'x', text: '', labels, erstes: false, name: 'melder' }), null);
  }
});

test('nichts aus der Meldung landet in der Antwort', () => {
  const boese = '@alle $(touch x) ${{ secrets.X }} <img src=x>';
  assert.ok(!/@alle|touch|secrets|<img/.test(antwort({ titel: boese, text: boese, labels: [boese], erstes: true, name: 'melder' })));
});

test('Team, Bots und Pull Requests werden nicht begrüßt', () => {
  const i = { user: { type: 'User' }, author_association: 'NONE' };
  assert.ok(vonAussen(i));
  assert.ok(vonAussen({ ...i, author_association: 'CONTRIBUTOR' }));
  assert.ok(!vonAussen({ ...i, author_association: 'OWNER' }));
  assert.ok(!vonAussen({ ...i, user: { type: 'Bot' } }));
  assert.ok(!vonAussen({ ...i, pull_request: {} }));
});
