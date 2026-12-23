/**
 * „Neu seit Version X“ (#2384): Release-Notizen zerlegen und zusammenfassen, Ausgangspunkt nach einem Update, Verlauf
 * aus dem Nachweis-Journal und die Datei `aktualisierungen.log`.
 */
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { before, describe, it } from 'node:test';
import { abschnittVon, zerlegeNotizen } from '../../shared/src/neuigkeiten';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import {
  merkeVersion,
  Nachweisjournal,
  nachweis,
  pgJournal,
  setzeMitschrift,
  setzeNachweisjournal,
  speicherJournal,
  versionVorDemStart,
} from '../src/protokoll/nachweisjournal';
import { Aktualisierungslog, kurzerGrund, zeitstempel } from '../src/system/aktualisierungslog';
import { merkeNeuigkeiten, neuigkeitenGelesen, neuigkeitenHinweis, neuigkeitenStand, notizenSeit } from '../src/system/neuigkeiten';
import { eigeneDatenbank } from './hilfe-db';

const ordnerNeu = () => mkdtempSync(join(tmpdir(), 'neuigkeiten-'));

function notizen(): string {
  const o = ordnerNeu();
  const schreibe = (v: string, md: string) => writeFileSync(join(o, `v${v}.md`), md);
  schreibe('0.9.0', '## Neu\n\n- **Alt** (#1): vor dem Update.\n');
  schreibe('0.10.0', '## Neu\n\n- **Suche** (#2, motom001/dms-website#3): findet mehr.\n  - auch Zahlen\n\n## Intern\n\n- Tests\n');
  schreibe('0.10.1', '## Behoben\n\n- **Absturz** (#4)\n');
  schreibe('0.11.0', '## Beim Update beachten\n\n- Erst sichern.\n\n## Neu\n\n- **Kalender** (#5)\n');
  schreibe('0.12.0', '## Neu\n\n- **Zukunft** (#6)\n');
  return o;
}

describe('Release-Notizen zerlegen (#2384)', () => {
  it('Überschriften aller Versionen: bekannte zugeordnet, Entwickler-Abschnitte weggelassen', () => {
    assert.equal(abschnittVon('Neu'), 'neu');
    assert.equal(abschnittVon('Neu in 0.8.0'), 'neu');
    assert.equal(abschnittVon('Neu im Handbuch'), 'handbuch');
    assert.equal(abschnittVon('Beim Aktualisieren beachten'), 'beachten');
    assert.equal(abschnittVon('Sicherheitsupdate – bitte aktualisieren'), 'sicherheit');
    assert.equal(abschnittVon('Korrigiert'), 'behoben');
    assert.equal(abschnittVon('Für Administratoren'), 'verwaltung');
    assert.equal(abschnittVon('Werkbank aufgeräumt'), 'geaendert');
    for (const weg of ['Für Entwickler', 'Technik', 'Intern', 'Messwerte vorher/nachher']) assert.equal(abschnittVon(weg), null, weg);
  });

  it('je Listenpunkt eine Änderung, ohne Issue-Nummern, relative Links und Tabellen', () => {
    const md = [
      '## Geändert',
      '',
      '- **Eins** (#12): Text,',
      '  zweite Zeile.',
      '- Siehe [Handbuch](../admin/) und [Web](https://ablago.app).',
      '',
      'Ein Absatz',
      'über zwei Zeilen.',
      '',
      '| a | b |',
      '| --- | --- |',
      '',
      'Noch einer.',
      '',
      '## Technik',
      '',
      '- nicht zeigen',
    ].join('\n');
    assert.deepEqual(
      zerlegeNotizen(md).map((p) => p.text),
      ['**Eins**: Text,\nzweite Zeile.', 'Siehe Handbuch und [Web](https://ablago.app).', 'Ein Absatz\nüber zwei Zeilen.', 'Noch einer.'],
    );
  });

  it('merkt sich die eigenen Issues einer Änderung für „Zeig es mir“ (#2398)', () => {
    const md = '## Neu\n\n- **Eins** (#12, #13): Text.\n- **Zwei** (dms-registry #151): Text.\n- **Drei** (#12) und (#14).\n';
    assert.deepEqual(
      zerlegeNotizen(md).map((p) => p.issues),
      [[12, 13], undefined, [12, 14]],
    );
  });

  it('alle ausgelieferten Notizen seit 0.300 ergeben Änderungen', async () => {
    const alle = readdirSync(new URL('../../docs/releases/', import.meta.url)).filter((n) => /^v0\.3\d\d\.\d+\.md$/.test(n));
    const gelesen = await notizenSeit('0.299.9', '0.399.0');
    assert.equal(gelesen.length, alle.length);
    assert.ok(gelesen.filter((r) => zerlegeNotizen(r.notizen).length > 0).length > alle.length * 0.9);
  });
});

describe('Neu seit der vorigen Version (#2384)', () => {
  it('nimmt alle übersprungenen Versionen, neueste zuerst, und zählt Nummern als Zahlen', async () => {
    const o = notizen();
    assert.deepEqual(
      (await notizenSeit('0.9.0', '0.11.0', o)).map((r) => r.version),
      ['0.11.0', '0.10.1', '0.10.0'],
    );
    assert.deepEqual(
      (await notizenSeit(null, '0.10.1', o)).map((r) => r.version),
      ['0.10.1'],
    );
  });

  it('Hinweis nach dem Update; ein zweites Update vor dem Ausblenden behält den Ausgangspunkt', async () => {
    const o = notizen();
    const e = speicherEinstellungen();
    assert.equal(await neuigkeitenHinweis(e, '0.10.0', o), null, 'neu eingerichtet: kein Hinweis');
    await merkeNeuigkeiten(e, '0.9.0', '0.10.0');
    assert.deepEqual(await neuigkeitenHinweis(e, '0.10.0', o), { seit: '0.9.0', versionen: 1, neu: 1 });
    await merkeNeuigkeiten(e, '0.10.0', '0.11.0');
    assert.deepEqual(await neuigkeitenHinweis(e, '0.11.0', o), { seit: '0.9.0', versionen: 3, neu: 2 });
    await neuigkeitenGelesen(e);
    assert.equal(await neuigkeitenHinweis(e, '0.11.0', o), null);
    await merkeNeuigkeiten(e, '0.11.0', '0.12.0');
    assert.deepEqual(await neuigkeitenHinweis(e, '0.12.0', o), { seit: '0.11.0', versionen: 1, neu: 1 });
  });

  it('Stände von :main derselben Version, ältere Versionen und Entwicklung zählen nicht', async () => {
    const e = speicherEinstellungen();
    await merkeNeuigkeiten(e, '0.10.0+aaaaaaa', '0.10.0+bbbbbbb');
    await merkeNeuigkeiten(e, '0.11.0', '0.10.0');
    await merkeNeuigkeiten(e, 'unbekannt', '0.10.0');
    assert.equal(await e.lies('neuigkeiten_seit'), null);
    await merkeNeuigkeiten(e, '0.10.0+aaaaaaa', '0.11.0');
    assert.equal(await e.lies('neuigkeiten_seit'), '0.10.0');
  });

  it('Stand für den Systemzustand: Abschnitte in fester Folge, Verlauf ohne Personen, auch nach dem Ausblenden', async () => {
    const o = notizen();
    const einst = speicherEinstellungen();
    let uhr = Date.parse('2026-12-01T08:00:00Z');
    const journal = new Nachweisjournal(speicherJournal(), () => new Date((uhr += 60_000)));
    setzeNachweisjournal(journal);
    try {
      assert.equal(await merkeVersion(einst, '0.9.0'), null);
      await nachweis('betrieb.paket', {
        aktion: 'aktualisiert',
        paket: 'finanzen',
        version: '1.1.0',
        vorher: '1.0.0',
        von: 'lena@example.org',
      });
      await nachweis('betrieb.paket', { aktion: 'angehalten', paket: 'finanzen', version: '1.1.0', von: 'lena@example.org' });
      await nachweis('betrieb.paket', { aktion: 'entfernt', paket: 'haus', version: '2.0.0', vorher: null, von: 'lena@example.org' });
      const alt = await merkeVersion(einst, '0.11.0');
      assert.equal(alt, '0.9.0');
      await merkeNeuigkeiten(einst, alt!, '0.11.0');
      assert.equal(await merkeVersion(einst, '0.11.0'), null, 'Neustart ohne neue Version');
    } finally {
      setzeNachweisjournal(null);
    }
    const q = { einst, journal, namen: new Map([['finanzen', 'Finanzen']]), version: '0.11.0', datei: null, ordner: o };
    const s = await neuigkeitenStand(q);
    assert.equal(s.offen, true);
    assert.equal(s.seit, '0.9.0');
    assert.deepEqual(
      s.abschnitte.map((a) => [a.art, a.punkte.map((p) => p.version)]),
      [
        ['beachten', ['0.11.0']],
        ['neu', ['0.11.0', '0.10.0']],
        ['behoben', ['0.10.1']],
      ],
    );
    assert.deepEqual(
      s.verlauf.map(({ zeit: _zeit, ...x }) => x),
      [
        { paket: null, name: null, aktion: 'aktualisiert', von: '0.9.0', nach: '0.11.0' },
        { paket: 'haus', name: null, aktion: 'entfernt', von: '2.0.0', nach: null },
        { paket: 'finanzen', name: 'Finanzen', aktion: 'aktualisiert', von: '1.0.0', nach: '1.1.0' },
      ],
    );
    assert.ok(!JSON.stringify(s).includes('lena@'));
    await neuigkeitenGelesen(einst);
    const danach = await neuigkeitenStand(q);
    assert.equal(danach.offen, false);
    assert.equal(danach.seit, '0.9.0');
    assert.deepEqual(danach.abschnitte, s.abschnitte);
  });
});

describe('aktualisierungen.log (#2384)', () => {
  const jetzt = () => new Date('2026-12-22T22:39:02Z');
  const lies = (l: Aktualisierungslog) =>
    readFileSync(l.datei, 'utf8')
      .split('\n')
      .slice(1)
      .filter(Boolean)
      .map((z) => z.replace(/^\S+ \S+ \S+ {2}/, ''));

  it('Beginn und Ende eines Updates; ein Neustart ohne neue Version schreibt nichts', () => {
    const o = ordnerNeu();
    const l = new Aktualisierungslog(o, jetzt);
    l.beginne('0.9.0', '0.11.0');
    l.schritt(1, '141_a.sql');
    l.schritt(2, '142_b.sql');
    l.migriert();
    l.fertig('0.11.0');
    const neustart = new Aktualisierungslog(o, jetzt);
    neustart.beginne('0.11.0', '0.11.0');
    neustart.gescheitert(new Error('Port belegt'));
    neustart.fertig('0.11.0');
    assert.deepEqual(lies(l), ['Ablago 0.9.0 → 0.11.0: begonnen', 'Ablago 0.9.0 → 0.11.0: fertig (2 Migrationen)']);
    assert.match(readFileSync(l.datei, 'utf8').split('\n')[1], /^2026-12-2\d \d\d:\d\d:02 [+-]\d\d:\d\d {2}Ablago/);
  });

  it('gescheitert: Grund einmal, auch bei mehreren Neustarts, danach fertig', () => {
    const o = ordnerNeu();
    const start = (f: (l: Aktualisierungslog) => void) => {
      const l = new Aktualisierungslog(o, jetzt);
      l.beginne('0.9.0', '0.11.0');
      f(l);
      return l;
    };
    const kaputt = (l: Aktualisierungslog) => {
      l.schritt(1, '141_a.sql');
      l.gescheitert(Object.assign(new Error('invalid input syntax: "Müller"'), { code: '22P02' }));
    };
    start(kaputt);
    start(kaputt);
    const l = start((x) => x.fertig('0.11.0'));
    assert.deepEqual(lies(l), [
      'Ablago 0.9.0 → 0.11.0: begonnen',
      'Ablago 0.9.0 → 0.11.0: gescheitert (Migration 141_a.sql) – Datenbankfehler 22P02',
      'Ablago 0.9.0 → 0.11.0: fertig',
    ]);
  });

  it('scheitert der Start nach dem Merken der Version, bleibt das Update offen bis „fertig“', () => {
    const o = ordnerNeu();
    const erster = new Aktualisierungslog(o, jetzt);
    erster.beginne('0.9.0', '0.11.0');
    erster.migriert();
    erster.gescheitert(new Error('Port belegt'));
    const zweiter = new Aktualisierungslog(o, jetzt);
    zweiter.beginne('0.11.0', '0.11.0');
    zweiter.fertig('0.11.0');
    assert.deepEqual(lies(zweiter), [
      'Ablago 0.9.0 → 0.11.0: begonnen',
      'Ablago 0.9.0 → 0.11.0: gescheitert – Port belegt',
      'Ablago 0.9.0 → 0.11.0: fertig',
    ]);
  });

  it('neu eingerichtet und Pakete, ohne Personen; nicht schreibbar hält den Start nicht auf', () => {
    const l = new Aktualisierungslog(ordnerNeu(), jetzt);
    l.beginne(null, '0.11.0');
    l.fertig('0.11.0');
    l.paket({ aktion: 'installiert', paket: 'basis', version: '1.0.0', vorher: null, von: 'lena@example.org' });
    l.paket({ aktion: 'aktualisiert', paket: 'basis', version: '1.1.0', vorher: '1.0.0', von: 'lena@example.org' });
    l.paket({ aktion: 'angehalten', paket: 'basis', version: '1.1.0' });
    assert.deepEqual(lies(l), ['Ablago 0.11.0: eingerichtet', 'Paket basis 1.0.0: installiert', 'Paket basis 1.0.0 → 1.1.0: aktualisiert']);
    const ohne = new Aktualisierungslog(join(ordnerNeu(), 'gibt', 'es', 'nicht'), jetzt);
    ohne.beginne('0.9.0', '0.11.0');
    ohne.fertig('0.11.0');
    assert.equal(ohne.vorhanden, false);
  });

  it('bekommt Paket-Einträge des Nachweis-Journals mit', async () => {
    const l = new Aktualisierungslog(ordnerNeu(), jetzt);
    setzeMitschrift((art, daten) => art === 'betrieb.paket' && l.paket(daten));
    try {
      await nachweis('betrieb.paket', { aktion: 'entfernt', paket: 'haus', version: '2.0.0', vorher: null, von: 'x' });
      await nachweis('betrieb.wartung', { nr: 1 });
    } finally {
      setzeMitschrift(null);
    }
    assert.deepEqual(lies(l), ['Paket haus 2.0.0: entfernt']);
  });

  it('Zeitstempel mit Abstand zu UTC, Grund einzeilig', () => {
    assert.match(zeitstempel(jetzt()), /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d [+-]\d\d:\d\d$/);
    assert.equal(kurzerGrund(new Error('eins\nzwei')), 'eins');
  });
});

describe('Vorige Version und Verlauf in PostgreSQL (#2384)', { skip: !process.env.TEST_DATABASE_URL && 'TEST_DATABASE_URL fehlt' }, () => {
  const haushalt = '00000000-0000-4000-8000-000000002384';
  let sql: Awaited<ReturnType<typeof eigeneDatenbank>>['sql'];
  before(async () => {
    sql = (await eigeneDatenbank('neuigkeiten')).sql;
    await sql`INSERT INTO haushalte (id, name) VALUES (${haushalt}, 'Neuigkeiten')`;
  });

  it('liest die Version des letzten Starts, bevor der Mandant feststeht', async () => {
    assert.equal(await versionVorDemStart(sql), null);
    await sql`INSERT INTO einstellungen (haushalt_id, schluessel, wert) VALUES (${haushalt}, 'nachweise_version', ${sql.json('0.9.0')})`;
    assert.equal(await versionVorDemStart(sql), '0.9.0');
  });

  it('die letzten Einträge über Monate hinweg, neueste zuerst, nur die gefragten Arten', async () => {
    let zeit = '2026-11-30T10:00:00.000Z';
    const j = new Nachweisjournal(pgJournal(sql, haushalt), () => new Date(zeit));
    await j.schreibe('betrieb.update', { von: '0.8.0', nach: '0.9.0' });
    await j.schreibe('betrieb.wartung', { nr: 1 });
    zeit = '2026-12-01T10:00:00.000Z';
    await j.schreibe('betrieb.update', { von: '0.9.0', nach: '0.10.0' });
    const l = await j.letzte(['betrieb.update', 'betrieb.paket'], 10);
    assert.deepEqual(
      l.map((e) => e.daten.nach),
      ['0.10.0', '0.9.0'],
    );
    assert.equal((await j.letzte(['betrieb.update'], 1)).length, 1);
  });
});
