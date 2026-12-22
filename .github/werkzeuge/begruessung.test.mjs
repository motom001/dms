import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { antwort, artVon, fehlend, sprache, vonAussen } from './begruessung.mjs';

const vorlage = readFileSync(new URL('../ISSUE_TEMPLATE/fehler.md', import.meta.url), 'utf8').replace(/^---[\s\S]*?---\n/, '');

test('leere Fehlervorlage: Beispiele in den Kommentaren zählen nicht als Angaben', () => {
  assert.deepEqual(fehlend(vorlage), ['version', 'installation', 'client']);
});

test('ausgefüllte Angaben werden erkannt', () => {
  const voll = vorlage
    .replace('Ablago version: ', 'Ablago version: 0.356.0')
    .replace('Installation type: ', 'Installation type: Docker Compose')
    .replace('### Was passiert', 'In Firefox bleibt die Seite leer.\n### Was passiert');
  assert.deepEqual(fehlend(voll), []);
  assert.deepEqual(fehlend('TrueNAS Scale Version 25.10.10\nAblago Version 1.0.21\nTexterkennung scheitert'), ['client']);
  assert.deepEqual(fehlend('TrueNAS Scale Version 25.10.10, im Browser'), ['version']);
});

test('Sprache der Meldung, nicht der zweisprachigen Vorlage', () => {
  assert.equal(sprache('Search does not work', `${vorlage}\nWhen I open the search, the page is empty.`), 'en');
  assert.equal(sprache('Suche geht nicht', `${vorlage}\nWenn ich die Suche öffne, ist die Seite leer.`), 'de');
  assert.equal(sprache('', ''), 'de');
});

test('erste Meldung bekommt Dank, Rückfragen und Ablauf', () => {
  const a = antwort({ titel: 'Suche geht nicht', text: '', labels: ['bug'], erstes: true });
  for (const stelle of ['vielen Dank', 'Welche Ablago-Version', 'So geht es weiter', 'dienstags', 'automatisch'])
    assert.ok(a.includes(stelle), stelle);
});

test('spätere Meldung: nur Rückfragen, sonst nichts', () => {
  const a = antwort({ titel: 'Suche geht nicht', text: '', labels: [], erstes: false });
  assert.ok(a.includes('Welche Ablago-Version') && !a.includes('So geht es weiter'));
  assert.equal(antwort({ titel: 'x', text: 'Ablago 0.356.0, Docker, Firefox', labels: [], erstes: false }), null);
});

test('Wünsche und Hinweise ohne Rückfragen', () => {
  assert.equal(artVon(['bug', 'kaputter-link']), 'hinweis');
  assert.equal(artVon(['bug', 'documentation']), 'hinweis');
  for (const labels of [['wunsch'], ['bug', 'kaputter-link']]) {
    const a = antwort({ titel: 'x', text: '', labels, erstes: true });
    assert.ok(!a.includes('Welche Ablago-Version'));
    assert.equal(antwort({ titel: 'x', text: '', labels, erstes: false }), null);
  }
});

test('nichts aus der Meldung landet in der Antwort', () => {
  const boese = '@alle $(touch x) ${{ secrets.X }} <img src=x>';
  assert.ok(!/@alle|touch|secrets|<img/.test(antwort({ titel: boese, text: boese, labels: [boese], erstes: true })));
});

test('Team, Bots und Pull Requests werden nicht begrüßt', () => {
  const i = { user: { type: 'User' }, author_association: 'NONE' };
  assert.ok(vonAussen(i));
  assert.ok(vonAussen({ ...i, author_association: 'CONTRIBUTOR' }));
  assert.ok(!vonAussen({ ...i, author_association: 'OWNER' }));
  assert.ok(!vonAussen({ ...i, user: { type: 'Bot' } }));
  assert.ok(!vonAussen({ ...i, pull_request: {} }));
});
