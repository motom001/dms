import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  Erreichbarkeit,
  istAusfall,
  istDatenbankAusfall,
  wartezeit,
  ZURUECK_MS,
  GEPLANT_MS,
  PRUEF_ABSTAND_MS,
  type Gesundheit,
} from '../../shared/src/erreichbarkeit';

/** Uhr und Timer zum Weiterdrehen, Server zum Umschalten. */
function aufbau() {
  let jetzt = 1_000_000;
  let timer: { f: () => void; bis: number; id: number }[] = [];
  let id = 0;
  const server: { antwort: Gesundheit | null; abfragen: number } = { antwort: { ok: true, stand: 'a' }, abfragen: 0 };
  let wieder = 0;
  const e = new Erreichbarkeit(
    {
      gesundheit: async () => {
        server.abfragen++;
        return server.antwort;
      },
      jetzt: () => jetzt,
      spaeter: (f, ms) => {
        timer.push({ f, bis: jetzt + ms, id: ++id });
        return id;
      },
      abbrechen: (t) => {
        timer = timer.filter((x) => x.id !== t);
      },
    },
    () => {
      wieder++;
    },
  );
  const warte = async (ms: number) => {
    jetzt += ms;
    for (const t of timer.filter((x) => x.bis <= jetzt)) {
      timer = timer.filter((x) => x !== t);
      t.f();
    }
    await new Promise((r) => setImmediate(r));
  };
  return { e, server, warte, wieder: () => wieder, offeneTimer: () => timer.length };
}

test('istAusfall: Proxy-Antworten und keine Verbindung, nicht aber Antworten von Ablago', () => {
  assert.equal(istAusfall(0, null), true);
  assert.equal(istAusfall(502, null), true);
  assert.equal(istAusfall(504, '<html>'), true);
  assert.equal(istAusfall(503, null), true);
  assert.equal(istAusfall(503, { fehler: 'Wartung' }), false, 'Wartungsmodus von Ablago');
  assert.equal(istAusfall(500, null), false);
  assert.equal(istAusfall(404, null), false);
});

test('wartezeit wächst von 2 auf 30 Sekunden', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(wartezeit), [2000, 4000, 8000, 16000, 30000, 30000]);
});

test('Ausfall, Nachfragen mit wachsendem Abstand, wieder erreichbar', async () => {
  const { e, server, warte, wieder } = aufbau();
  await e.pruefe();
  assert.equal(e.zustand.stufe, 'ok');
  server.antwort = null;
  e.ausfall();
  e.ausfall();
  assert.equal(e.zustand.stufe, 'weg');
  assert.equal(server.abfragen, 1);
  await warte(2000);
  assert.equal(server.abfragen, 2);
  await warte(3999);
  assert.equal(server.abfragen, 2, 'zweiter Versuch erst nach 4 s');
  await warte(1);
  assert.equal(server.abfragen, 3);
  server.antwort = { ok: true, stand: 'a' };
  await warte(8000);
  assert.equal(e.zustand.stufe, 'zurueck');
  assert.equal(e.zustand.neueVersion, false);
  assert.equal(wieder(), 1);
  await warte(ZURUECK_MS);
  assert.equal(e.zustand.stufe, 'ok');
});

test('geplanter Neustart (#1747): kein „Wieder erreichbar“, Ereignis kommt trotzdem; der nächste echte Ausfall wieder mit', async () => {
  const { e, server, warte, wieder } = aufbau();
  await e.pruefe();
  e.geplanterNeustart();
  server.antwort = null;
  e.ausfall();
  assert.equal(e.zustand.stufe, 'weg');
  server.antwort = { ok: true, stand: 'a' };
  await warte(2000);
  assert.equal(e.zustand.stufe, 'ok', 'kein grüner Balken nach dem geplanten Neustart');
  assert.equal(e.zustand.naechsterVersuch, null);
  assert.equal(wieder(), 1, 'wer auf „wieder da“ wartet, erfährt es trotzdem');
  // Unerwartete Unterbrechung danach: Balken wie gewohnt.
  server.antwort = null;
  e.ausfall();
  server.antwort = { ok: true, stand: 'a' };
  await warte(2000);
  assert.equal(e.zustand.stufe, 'zurueck');
  assert.equal(wieder(), 2);
});

test('geplanter Neustart (#1747): Ankündigung verfällt, ein späterer Ausfall zeigt den Balken', async () => {
  const { e, server, warte } = aufbau();
  await e.pruefe();
  e.geplanterNeustart();
  await warte(GEPLANT_MS + 1);
  server.antwort = null;
  e.ausfall();
  server.antwort = { ok: true, stand: 'a' };
  await warte(2000);
  assert.equal(e.zustand.stufe, 'zurueck');
});

test('anderer Stand nach dem Neustart: neue Version', async () => {
  const { e, server, warte } = aufbau();
  await e.pruefe();
  server.antwort = null;
  e.ausfall();
  server.antwort = { ok: true, stand: 'b' };
  await warte(2000);
  assert.equal(e.zustand.stufe, 'zurueck');
  assert.equal(e.zustand.neueVersion, true);
});

test('Antwort einer Anfrage während des Ausfalls: sofort nachsehen', async () => {
  const { e, server, warte } = aufbau();
  await e.pruefe();
  server.antwort = null;
  e.ausfall();
  server.antwort = { ok: true, stand: 'a' };
  e.antwort();
  await warte(0);
  assert.equal(e.zustand.stufe, 'zurueck');
});

test('bedarf: höchstens einmal pro Minute, während eines Ausfalls immer', async () => {
  const { e, server, warte } = aufbau();
  await e.pruefe();
  e.bedarf();
  await warte(0);
  assert.equal(server.abfragen, 1);
  await warte(PRUEF_ABSTAND_MS);
  server.antwort = { ok: true, stand: 'neu' };
  e.bedarf();
  await warte(0);
  assert.equal(server.abfragen, 2);
  assert.equal(e.zustand.neueVersion, true, 'Update im Hintergrund ohne bemerkten Ausfall');
  assert.equal(e.zustand.stufe, 'ok');
});

test('fehlschlagende Prüfung ohne vorherigen Ausfall meldet ihn; schliessen blendet aus', async () => {
  const { e, server, warte, offeneTimer } = aufbau();
  server.antwort = null;
  await e.pruefe();
  assert.equal(e.zustand.stufe, 'weg');
  server.antwort = { ok: true };
  await e.pruefe();
  assert.equal(e.zustand.stufe, 'zurueck');
  e.schliessen();
  assert.equal(e.zustand.stufe, 'ok');
  assert.equal(offeneTimer(), 0);
  await warte(ZURUECK_MS);
  assert.equal(e.zustand.stufe, 'ok');
});

test('veraltet: nachgeladene Teile fehlen', () => {
  const { e } = aufbau();
  let gemeldet = 0;
  e.abonniere(() => gemeldet++);
  e.veraltet();
  e.veraltet();
  assert.equal(e.zustand.neueVersion, true);
  assert.equal(gemeldet, 1);
});

test('standKennung (#122): kurzer Hash, ändert sich mit dem Commit', async () => {
  const { standKennung } = await import('../src/system/system');
  const alt = process.env.ABLAGO_COMMIT;
  try {
    process.env.ABLAGO_COMMIT = 'aaa';
    const a = standKennung();
    assert.match(a, /^[0-9a-f]{12}$/);
    process.env.ABLAGO_COMMIT = 'bbb';
    assert.notEqual(standKennung(), a);
  } finally {
    if (alt === undefined) delete process.env.ABLAGO_COMMIT;
    else process.env.ABLAGO_COMMIT = alt;
  }
});

test('standKennung (#1067): mit Zufallswert der Installation – von außen nicht der Version zuzuordnen, für alle Prozesse gleich', async () => {
  const { standKennung, setzeStandSalz } = await import('../src/system/system');
  const { mkdtemp, readFile, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const a = await mkdtemp(join(tmpdir(), 'dms-stand-'));
  const b = await mkdtemp(join(tmpdir(), 'dms-stand-'));
  try {
    setzeStandSalz(a);
    const erste = standKennung();
    assert.match(erste, /^[0-9a-f]{12}$/);
    assert.match(await readFile(join(a, 'stand-salz'), 'utf8'), /^[0-9a-f]{32}$/);
    // Zweiter Prozess mit demselben Ordner: dieselbe Kennung.
    setzeStandSalz(a);
    assert.equal(standKennung(), erste);
    // Andere Installation, gleiche Version: andere Kennung.
    setzeStandSalz(b);
    assert.notEqual(standKennung(), erste);
    // Erster Start (#1473): Der Ordner fehlt noch, wenn der Leiter den Zufallswert setzt; Prozess 2 legt die Datei
    // später an. Danach muss der Leiter dieselbe Kennung liefern wie Prozess 2.
    const c = join(b, 'spaeter');
    setzeStandSalz(c);
    const { mkdir } = await import('node:fs/promises');
    await mkdir(c);
    const { writeFile } = await import('node:fs/promises');
    await writeFile(join(c, 'stand-salz'), 'a'.repeat(32));
    const leiter = standKennung();
    setzeStandSalz(c);
    assert.equal(standKennung(), leiter, 'Leiter und Prozess 2 mit derselben Kennung');
  } finally {
    await rm(a, { recursive: true, force: true });
    await rm(b, { recursive: true, force: true });
  }
});

test('Datenbank antwortet nicht (#1198): „beschäftigt“ statt „wieder erreichbar“, erst mit Datenbank zurück', async () => {
  const { e, server, warte, wieder } = aufbau();
  await e.pruefe();
  // Eine Anfrage bekam 503 mit „datenbank“: Ausfall, gleich als beschäftigt markiert.
  assert.equal(istAusfall(503, { fehler: 'beschäftigt', datenbank: true }), true);
  assert.equal(istDatenbankAusfall(503, { fehler: 'beschäftigt', datenbank: true }), true);
  assert.equal(istDatenbankAusfall(503, { fehler: 'Wartung' }), false);
  server.antwort = { ok: false, zustand: 'datenbank', stand: 'a' };
  e.ausfall(true);
  assert.deepEqual([e.zustand.stufe, e.zustand.datenbank], ['weg', true]);
  // Die Gesundheitsprüfung antwortet (200 vom Server, aber ohne Datenbank): nicht „wieder erreichbar“.
  await warte(2000);
  assert.deepEqual([e.zustand.stufe, e.zustand.datenbank], ['weg', true]);
  assert.equal(wieder(), 0);
  // Server ganz weg: wieder „nicht erreichbar“.
  server.antwort = null;
  await warte(4000);
  assert.deepEqual([e.zustand.stufe, e.zustand.datenbank], ['weg', false]);
  // Wieder mit Datenbank: zurück.
  server.antwort = { ok: true, stand: 'a' };
  await warte(8000);
  assert.deepEqual([e.zustand.stufe, e.zustand.datenbank], ['zurueck', false]);
  assert.equal(wieder(), 1);
});

test('Datenbank antwortet nicht, ohne vorherigen Ausfall: Prüfung beim Zurückkehren erkennt „beschäftigt“', async () => {
  const { e, server } = aufbau();
  await e.pruefe();
  server.antwort = { ok: false, zustand: 'datenbank' };
  await e.pruefe();
  assert.deepEqual([e.zustand.stufe, e.zustand.datenbank], ['weg', true]);
});
