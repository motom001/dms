import assert from 'node:assert/strict';
import { test } from 'node:test';
import { abnahme, auswahl } from './abnahme.mjs';

const JETZT = Date.parse('2027-01-20T06:00:00Z');
const vor = (tage) => new Date(JETZT - tage * 86_400_000).toISOString();
const ERSTELLER = { id: 7, login: 'melder', type: 'User' };
const ANGEFRAGT = [{ name: 'bug' }, { name: 'abnahme: angefragt' }];
const issue = (mehr) => ({
  number: 5,
  title: 'Suche geht nicht',
  body: 'Die Seite ist leer, wenn ich suche.',
  state: 'open',
  state_reason: null,
  user: ERSTELLER,
  author_association: 'NONE',
  labels: ANGEFRAGT,
  ...mehr,
});
const kommentar = (body, tage = 1, mehr) => ({ body, created_at: vor(tage), user: ERSTELLER, author_association: 'NONE', ...mehr });
const bot = (body, tage) => kommentar(body, tage, { user: { id: 1, type: 'Bot' }, author_association: 'CONTRIBUTOR' });

/** Führt einen Befehl gegen ein nachgestelltes GitHub aus und liefert die schreibenden Aufrufe. */
async function lauf(befehl, { i = issue(), gefragt = 2, kommentare = [], closer = null, releases = [] } = {}) {
  const geschrieben = [];
  const api = async (methode, pfad, daten) => {
    if (methode === 'GRAPHQL') return { data: { repository: { issue: { timelineItems: { nodes: [{ closer, createdAt: vor(9) }] } } } } };
    if (methode !== 'GET') return void geschrieben.push([methode, decodeURIComponent(pfad), daten?.body ?? daten]);
    if (pfad.startsWith('releases')) return releases;
    if (pfad.includes('/events')) return [{ event: 'labeled', label: { name: 'abnahme: angefragt' }, created_at: vor(gefragt) }];
    if (pfad.includes('/comments')) return kommentare;
    return pfad.startsWith('issues?') ? [i] : i;
  };
  await abnahme(api, 'o/r', JETZT)[befehl]('5');
  return {
    text: geschrieben.find(([, p]) => p.endsWith('/comments'))?.[2],
    rest: geschrieben
      .filter(([, p]) => !p.endsWith('/comments'))
      .map(([m, p, d]) => [m, p.slice(9), d && JSON.stringify(d)].filter(Boolean).join(' ')),
  };
}
const ZU = ['PATCH {"state":"closed","state_reason":"completed"}', 'DELETE labels/abnahme: angefragt'];

test('nur eindeutige Antworten zählen', () => {
  for (const [text, soll] of [
    ['1', 1],
    [' 2. ', 2],
    ['**3**\nEs bleibt leer.', 3],
    ['3️⃣', 3],
    ['Ja!', 1],
    ['No', 3],
    ['> 1 – Ja\n\n3', 3],
    ['1\r\nDanke', 1],
    ['1 Woche später geht es wieder nicht', null],
    ['1. Schritt: öffnen', null],
    ['-1', null],
    ['12', null],
    ['Ja, aber', null],
    ['', null],
  ])
    assert.equal(auswahl(text), soll, text);
});

test('ein Merge schließt: wieder öffnen; von Hand geschlossen, Team und Bot bleiben zu', async () => {
  const zu = { state: 'closed', state_reason: 'completed', labels: [] };
  const merge = { closer: { __typename: 'PullRequest' } };
  assert.deepEqual((await lauf('geschlossen', { i: issue(zu), ...merge })).rest, [
    'PATCH {"state":"open"}',
    'POST labels {"labels":["abnahme: offen"]}',
    'PATCH {"status":"In review"}',
  ]);
  assert.deepEqual((await lauf('geschlossen', { i: issue({ ...zu, labels: ANGEFRAGT }) })).rest, ['DELETE labels/abnahme: angefragt']);
  for (const mehr of [{ author_association: 'OWNER' }, { user: { type: 'Bot' } }, { state_reason: 'not_planned' }])
    assert.deepEqual((await lauf('geschlossen', { i: issue({ ...zu, ...mehr }), ...merge })).rest, []);
});

test('Nachfrage in der Sprache der Meldung', async () => {
  assert.match((await lauf('fragen')).text, /Hat alles geklappt\?/);
  assert.match(
    (await lauf('fragen', { i: issue({ title: 'Search is broken', body: 'The page is empty when I search.' }) })).text,
    /Did everything work\?/,
  );
  assert.equal((await lauf('fragen', { i: issue({ author_association: 'OWNER' }) })).text, undefined);
});

test('Nachfrage nennt die erste Version nach dem Merge, deren Notiz das Issue nennt', async () => {
  const closer = { __typename: 'PullRequest' };
  const version = (tag_name, tage, body) => ({ tag_name, published_at: vor(tage), body });
  const releases = [
    version('v1.3.0', 1, '- **Suche** (#5)'),
    version('v1.2.1', 5, '- **Suche** (#5): geht wieder'),
    version('v1.2.0', 6, '- **Anderes** (#55)'),
    version('v1.1.0', 12, '- **Suche** (#5), erster Versuch'),
  ];
  const { text } = await lauf('fragen', { closer, releases });
  assert.ok(text.startsWith('Hallo @melder,'));
  assert.match(text, /\[1\.2\.1\]\(https:\/\/github\.com\/o\/r\/releases\/tag\/v1\.2\.1\)/);
  for (const ohne of [{ closer, releases: releases.slice(2) }, { releases }])
    assert.match((await lauf('fragen', ohne)).text, /in der neuen Version/);
});

test('Sprache der Texte folgt dem Label', async () => {
  const labels = [...ANGEFRAGT, { name: 'language: english' }];
  assert.match((await lauf('antwort', { i: issue({ labels }), kommentare: [kommentar('1')] })).text, /We are glad/);
});

test('1 und 2 schließen, 3 geht zurück', async () => {
  const eins = await lauf('antwort', { kommentare: [kommentar('1')] });
  assert.deepEqual(eins.rest, ZU);
  const zwei = await lauf('antwort', { kommentare: [kommentar('2')] });
  assert.deepEqual(zwei.rest, ZU);
  assert.match(zwei.text, /\]\(https:\/\/github\.com\/o\/r\/issues\/new\/choose\)/);
  const drei = await lauf('antwort', { kommentare: [kommentar('1', 1.5), kommentar('3')] });
  assert.deepEqual(drei.rest, ['DELETE labels/abnahme: angefragt', 'PATCH {"status":"Backlog"}']);
});

test('freier Text, fremde und alte Antworten ändern nichts', async () => {
  for (const k of [kommentar('Danke, probiere ich'), kommentar('1', 1, { user: { id: 8, type: 'User' } }), kommentar('1', 3)])
    assert.deepEqual(await lauf('antwort', { kommentare: [k] }), { text: undefined, rest: [] });
  assert.deepEqual((await lauf('antwort', { i: issue({ labels: [] }), kommentare: [kommentar('1')] })).rest, []);
});

test('Frist: erinnern, dann schließen, nie ohne Erinnerung', async () => {
  const marke = '<!-- ablago-abnahme-erinnerung -->';
  assert.equal((await lauf('frist', { gefragt: 10.9 })).text, undefined);
  assert.ok((await lauf('frist', { gefragt: 11 })).text.includes(marke));
  assert.equal((await lauf('frist', { gefragt: 12, kommentare: [bot(marke, 1)] })).text, undefined);
  assert.deepEqual((await lauf('frist', { gefragt: 14, kommentare: [bot(marke, 3)] })).rest, ZU);
  assert.deepEqual((await lauf('frist', { gefragt: 20, kommentare: [bot(marke, 1)] })).rest, []);
  assert.deepEqual((await lauf('frist', { gefragt: 20 })).rest, []);
  assert.deepEqual(await lauf('frist', { gefragt: 20, kommentare: [kommentar('Moment noch')] }), { text: undefined, rest: [] });
});
