import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { auswahlSkript, entscheidung, freigabe, stichworte } from './stabil-freigabe.mjs';

const TAG = 86_400_000;
// stabil-auswahl.sh rechnet mit der echten Uhr, deshalb liegen alle Zeiten relativ zu jetzt.
const JETZT = Date.now();
const vor = (tage) => new Date(JETZT - tage * TAG).toISOString();
const ordner = mkdtempSync(join(tmpdir(), 'stabil-'));
after(() => rmSync(ordner, { recursive: true }));
for (const v of ['0.357.0', '0.358.0', '0.359.0', '0.360.0']) writeFileSync(join(ordner, `v${v}.md`), '## Neu\n');

const releases = (...paare) => paare.map(([v, tage, labels = '']) => `${v}\t${vor(tage)}\t${labels}`);
const vorschlag = (version, tage, mehr) => ({
  number: 50,
  title: `:stabil: Ablago ${version} freigeben?`,
  state: 'open',
  created_at: vor(tage),
  ...mehr,
});
const von = (login, body, type = 'User') => ({ body, user: { login, type } });
const ich = (body) => von('thomas', body);

/** Ein Lauf gegen ein nachgestelltes GitHub, aber mit dem echten stabil-auswahl.sh. */
async function lauf({ bisher = '0.357.0', liste, issues = [], kommentare = {}, fehler = '', befehl = 'auswahl', version, wunsch }) {
  const datei = join(ordner, 'fehler.tsv');
  writeFileSync(datei, fehler);
  const geschrieben = [];
  const gruende = [];
  const api = async (methode, pfad, daten) => {
    if (methode === 'GET') return pfad.includes('/comments') ? (kommentare[pfad.split('/')[1]] ?? []) : issues;
    geschrieben.push({ methode, pfad, ...daten });
    return { number: 60 };
  };
  const f = freigabe({
    api,
    pruefen: auswahlSkript(bisher, { ...process.env, NOTIZEN: ordner, FEHLER: datei }),
    notiz: (v) => `## Neu\n\n- **Neues in ${v}** (#7): Text`,
    repo: 'thomas/dms',
    jetzt: JETZT,
    melden: (g) => gruende.push(g),
  });
  const ergebnis = befehl === 'auswahl' ? await f.auswahl(bisher, liste, wunsch) : await f[befehl](version, 'https://lauf');
  return {
    ...ergebnis,
    gruende: gruende.join('\n'),
    neu: geschrieben.find((g) => g.pfad === 'issues'),
    texte: geschrieben.filter((g) => g.pfad.endsWith('/comments')).map((g) => g.body),
    zu: geschrieben.filter((g) => g.state === 'closed').map((g) => `${g.pfad.slice(7)} ${g.state_reason}`),
  };
}

test('Antworten: 1 nur allein, 2 mit Grund dahinter, darunter oder danach', () => {
  const art = (...t) => entscheidung(t).art;
  assert.equal(art(), 'keine');
  assert.equal(art('1'), 'freigeben');
  assert.equal(art('**1**\n\nDanke!'), 'freigeben');
  assert.equal(art('> 2 alt\n\n1'), 'freigeben');
  assert.equal(art('1 Frage noch'), 'frei');
  assert.equal(art('10'), 'frei');
  assert.equal(art('20 Tage warten'), 'frei');
  assert.equal(art('2.5 ist komisch'), 'frei');
  assert.equal(art('2'), 'grundfehlt');
  assert.deepEqual(entscheidung(['2 – großer Umbau']), { art: 'ablehnen', grund: 'großer Umbau' });
  assert.deepEqual(entscheidung(['2\ngroßer Umbau']), { art: 'ablehnen', grund: 'großer Umbau' });
  assert.deepEqual(entscheidung(['2', 'großer Umbau']), { art: 'ablehnen', grund: 'großer Umbau' });
  assert.equal(art('2 großer Umbau', 'noch etwas'), 'ablehnen');
  assert.equal(art('2 großer Umbau', '1'), 'freigeben');
  assert.equal(art('1', 'halt, warte'), 'frei');
});

test('0.357.0 geht noch nach 72 Stunden ohne Nachfrage, 0.358.0 nicht', async () => {
  const liste = releases(['0.358.0', 3.5], ['0.357.0', 4]);
  const alt = await lauf({ bisher: '0.356.0', liste });
  assert.equal(alt.version, '0.357.0');
  assert.equal(alt.neu, undefined);
  const neu = await lauf({ liste: releases(['0.358.0', 6.9]) });
  assert.deepEqual([neu.version, neu.laeuft, neu.neu], [null, false, undefined]);
  assert.match(neu.gruende, /0\.358\.0: jünger als 168 Stunden/);
});

test('nach 7 Tagen entsteht ein Vorschlag für den Maintainer', async () => {
  const r = await lauf({ liste: releases(['0.360.0', 1], ['0.359.0', 8], ['0.358.0', 9]) });
  assert.deepEqual([r.version, r.laeuft], [null, true]);
  assert.equal(r.neu.title, ':stabil: Ablago 0.359.0 freigeben?');
  assert.deepEqual(r.neu.assignees, ['thomas']);
  assert.match(r.neu.body, /Neues in 0\.359\.0[^]*Neues in 0\.358\.0/);
  assert.doesNotMatch(r.neu.body, /0\.360\.0|#7/);
});

test('ein schwerer Fehler verhindert den Vorschlag, auch wenn er erst nach dem Release behoben wurde', async () => {
  const liste = releases(['0.359.0', 8], ['0.358.0', 15]);
  const offen = await lauf({ liste, fehler: `7\t0.358.0\t${vor(9)}\tschwere: hoch\n` });
  assert.equal(offen.neu, undefined);
  const behoben = await lauf({ liste: releases(['0.358.0', 15]), fehler: `7\t0.358.0\t${vor(9)}\tschwere: hoch\t${vor(8.5)}\n` });
  assert.equal(behoben.neu, undefined);
  const mitKorrektur = await lauf({ liste, fehler: `7\t0.358.0\t${vor(9)}\tschwere: hoch\t${vor(8.5)}\n` });
  assert.match(mitKorrektur.neu.title, /0\.359\.0/);
});

test('ohne Antwort: erst nach weiteren 7 Tagen, und solange nur ein Vorschlag', async () => {
  const liste = releases(['0.359.0', 8], ['0.358.0', 14]);
  const frueh = await lauf({ liste, issues: [vorschlag('0.358.0', 6.9)] });
  assert.deepEqual([frueh.version, frueh.laeuft, frueh.neu], [null, true, undefined]);
  const spaet = await lauf({ liste, issues: [vorschlag('0.358.0', 7)] });
  assert.equal(spaet.version, '0.358.0');
});

test('1 gibt sofort frei; von anderen zählt sie nicht', async () => {
  const liste = releases(['0.358.0', 8]);
  const issues = [vorschlag('0.358.0', 1)];
  assert.equal((await lauf({ liste, issues, kommentare: { 50: [ich('1')] } })).version, '0.358.0');
  assert.equal((await lauf({ liste, issues, kommentare: { 50: [von('fremd', '1')] } })).version, null);
});

test('2 mit Grund lehnt ab, und der nächste Vorschlag nennt den Grund', async () => {
  const kommentare = { 50: [ich('2 großer Umbau der Sicherung, siehe @team')] };
  const r = await lauf({ liste: releases(['0.359.0', 8], ['0.358.0', 15]), issues: [vorschlag('0.358.0', 7)], kommentare });
  assert.equal(r.version, null);
  assert.deepEqual(r.zu, ['50 not_planned']);
  assert.match(r.neu.title, /0\.359\.0/);
  assert.match(r.neu.body, /0\.358\.0 \(#50\): großer Umbau der Sicherung, siehe @\u200bteam/);
  // Danach bleibt die Version draußen, auch ohne neueren Kandidaten.
  const zu = await lauf({ liste: releases(['0.358.0', 30]), issues: [vorschlag('0.358.0', 22, { state: 'closed' })], kommentare });
  assert.deepEqual([zu.version, zu.laeuft, zu.neu], [null, false, undefined]);
});

test('2 ohne Grund und freier Text halten die Frist an und melden sich einmal', async () => {
  const liste = releases(['0.358.0', 20]);
  const issues = [vorschlag('0.358.0', 12)];
  for (const text of ['2', 'Ich schaue es mir an.']) {
    const r = await lauf({ liste, issues, kommentare: { 50: [ich(text)] } });
    assert.deepEqual([r.version, r.laeuft, r.zu.length, r.texte.length], [null, true, 0, 1]);
    const wieder = await lauf({ liste, issues, kommentare: { 50: [ich(text), von('github-actions[bot]', r.texte[0], 'Bot')] } });
    assert.equal(wieder.texte.length, 0);
  }
});

test('ein neuer schwerer Fehler hält an; eine neuere Version ohne ihn wird stattdessen vorgeschlagen', async () => {
  const issues = [vorschlag('0.358.0', 8)];
  const fehler = `7\t0.358.0\t${vor(3)}\tschwere: kritisch\n`;
  const halt = await lauf({ liste: releases(['0.358.0', 16]), issues, fehler });
  assert.deepEqual([halt.version, halt.laeuft], [null, true]);
  assert.match(halt.texte[0], /Angehalten: offenes Issue #7/);
  const trotzdem = await lauf({ liste: releases(['0.358.0', 16]), issues, fehler, kommentare: { 50: [ich('1')] } });
  assert.equal(trotzdem.version, '0.358.0');
  const behoben = `7\t0.358.0\t${vor(9.5)}\tschwere: kritisch\t${vor(9)}\n`;
  const ersatz = await lauf({ liste: releases(['0.359.0', 8], ['0.358.0', 16]), issues, fehler: behoben });
  assert.deepEqual(ersatz.zu, ['50 not_planned']);
  assert.match(ersatz.neu.title, /0\.359\.0/);
});

test('„nicht-stabil“ hält auch einen offenen Vorschlag an', async () => {
  const r = await lauf({ liste: releases(['0.358.0', 16, 'nicht-stabil']), issues: [vorschlag('0.358.0', 8)] });
  assert.equal(r.version, null);
  assert.match(r.texte[0], /Angehalten: .*nicht-stabil/);
});

test('befördert: der Vorschlag ist erledigt, ein älterer überholt', async () => {
  const issues = [vorschlag('0.358.0', 8)];
  assert.deepEqual((await lauf({ befehl: 'befoerdert', version: '0.358.0', issues })).zu, ['50 completed']);
  assert.deepEqual((await lauf({ befehl: 'befoerdert', version: '0.359.0', issues })).zu, ['50 not_planned']);
  const nachgeholt = await lauf({ bisher: '0.359.0', liste: [], issues });
  assert.deepEqual([nachgeholt.zu, nachgeholt.laeuft], [['50 not_planned'], false]);
});

test('gescheitert: der Vorschlag bleibt offen und nennt den Lauf', async () => {
  const r = await lauf({ befehl: 'gescheitert', version: '0.358.0', issues: [vorschlag('0.358.0', 8)] });
  assert.equal(r.zu.length, 0);
  assert.match(r.texte[0], /https:\/\/lauf/);
});

test('Stichworte einer Release-Notiz ohne Issue-Nummern', () => {
  assert.deepEqual(stichworte('## Neu\n\n- **Eins** (#1): Text **fett**\nText\n- **Zwei**: x'), ['Eins', 'Zwei']);
});

const anfrage = (version) => vorschlag(version, 1, { number: 70, title: `:stabil: Ablago ${version} vorziehen?` });

test('Vorziehen: der Handstart legt sofort ein Issue an und nennt, was dagegen spricht', async () => {
  const liste = releases(['0.358.0', 0.5], ['0.357.0', 1.5]);
  const r = await lauf({ bisher: '0.356.0', liste, wunsch: '0.357.0', fehler: `7\t0.357.0\t${vor(1)}\tschwere: hoch\n` });
  assert.equal(r.version, null);
  assert.equal(r.neu.title, ':stabil: Ablago 0.357.0 vorziehen?');
  assert.match(r.neu.body, /seit 36 Stunden[^]*spricht dagegen[^]*offenes Issue #7/);
  const neueste = await lauf({ bisher: '0.356.0', liste, wunsch: 'neueste' });
  assert.match(neueste.neu.title, /0\.358\.0 vorziehen/);
  assert.doesNotMatch(neueste.neu.body, /spricht dagegen/);
  await assert.rejects(
    lauf({ bisher: '0.357.0', liste: releases(['0.358.0', 1]), wunsch: '0.357.0' }),
    /nur mit einem veröffentlichten Release/,
  );
  assert.equal((await lauf({ bisher: '0.356.0', liste, wunsch: '0.357.0', issues: [anfrage('0.357.0')] })).neu, undefined);
});

test('Vorziehen: 1 braucht einen Grund, 2 lässt die Version im normalen Ablauf, ohne Antwort geschieht nichts', async () => {
  const liste = releases(['0.358.0', 1]);
  const mit = (...texte) => lauf({ liste, issues: [anfrage('0.358.0')], kommentare: { 70: texte.map(ich) } });
  assert.equal((await mit('1 – Sicherheitslücke')).version, '0.358.0');
  assert.equal((await mit('1\nSicherheitslücke')).version, '0.358.0');
  assert.equal((await mit('1', 'Sicherheitslücke')).version, '0.358.0');
  const ohneGrund = await mit('1');
  assert.deepEqual([ohneGrund.version, ohneGrund.texte.length], [null, 1]);
  assert.equal((await mit()).version, null);
  const nein = await mit('2 lieber warten');
  assert.deepEqual([nein.version, nein.zu], [null, ['70 not_planned']]);
  // Nicht vorgezogen heißt nicht abgelehnt: Nach 7 Tagen wird sie normal vorgeschlagen.
  const spaeter = await lauf({ liste: releases(['0.358.0', 8]), issues: [{ ...anfrage('0.358.0'), state: 'closed' }] });
  assert.match(spaeter.neu.title, /0\.358\.0 freigeben/);
  assert.deepEqual((await lauf({ befehl: 'befoerdert', version: '0.358.0', issues: [anfrage('0.358.0')] })).zu, ['70 completed']);
});
