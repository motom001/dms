import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { kontext, MAX_EINTRAEGE, Protokoll, zeile } from '../src/protokoll/protokoll';

describe('Protokoll', () => {
  it('schreibt Module, Stufen und Benutzer aus dem Anfragekontext', () => {
    const zeilen: string[] = [];
    const p = new Protokoll('info', (z) => zeilen.push(z));
    p.modul('ablage').debug('nicht sichtbar');
    kontext.run({ anfrage: 'a1', benutzer: 'sabine@example.org', db: { anzahl: 0, ms: 0 } }, () =>
      p.modul('ablage').info('Mappe angelegt', { titel: 'Strom 2026' }),
    );
    p.modul('konto').warn('Anmeldung fehlgeschlagen', { email: 'x@example.org' });
    const alle = p.eintraege();
    assert.equal(alle.length, 2);
    assert.deepEqual([alle[0].modul, alle[0].stufe], ['konto', 'warn'], 'neueste zuerst');
    assert.equal(alle[1].benutzer, 'sabine@example.org');
    assert.equal(alle[1].anfrage, 'a1');
    assert.match(zeilen[0], /INFO +\[ablage\] Mappe angelegt benutzer=sabine@example.org titel="Strom 2026"/);
    assert.equal(p.eintraege({ modul: 'konto' }).length, 1);
    assert.equal(p.eintraege({ stufe: 'warn' }).length, 1);
    assert.equal(p.eintraege({ benutzer: 'sabine@example.org' }).length, 1);
    assert.equal(p.eintraege({ suche: 'STROM' }).length, 1);
    assert.equal(p.eintraege({ seit: alle[1].nr }).length, 1, 'nur neuere als seit');
  });

  it('schaltet den Debug-Modus ein und nach Ablauf wieder aus', () => {
    const p = new Protokoll('info', () => {});
    assert.equal(p.debugAn, false);
    const st = p.setzeDebug(true);
    assert.equal(st.an, true);
    assert.ok(Date.parse(st.bis!) - Date.now() > 59 * 60_000);
    p.modul('datenbank').debug('sichtbar');
    assert.equal(p.eintraege().length, 1);
    p.setzeDebug(false);
    p.modul('datenbank').debug('wieder unsichtbar');
    assert.equal(p.eintraege().length, 1);
  });

  it('behält höchstens 10.000 Einträge', () => {
    const p = new Protokoll('info', () => {});
    for (let i = 0; i < MAX_EINTRAEGE + 50; i++) p.modul('http').info(`Nr ${i}`);
    assert.equal(p.anzahl, MAX_EINTRAEGE);
    assert.equal(p.eintraege({ max: 1 })[0].text, `Nr ${MAX_EINTRAEGE + 49}`);
  });

  it('nimmt Meldungen von Fastify im Pino-Format an', () => {
    const p = new Protokoll('info', () => {});
    const f = p.fuerFastify();
    f.info('Server listening at http://0.0.0.0:3000');
    f.child({ reqId: 'r1' }).error({ err: new Error('kaputt'), req: { method: 'GET', url: '/api/x' } }, 'fehlgeschlagen');
    const [e, s] = p.eintraege();
    assert.deepEqual([s.modul, s.text], ['system', 'Server listening at http://0.0.0.0:3000']);
    assert.equal(e.modul, 'http');
    assert.equal(e.daten?.anfrage, 'GET /api/x');
    assert.match(String(e.daten?.fehler), /kaputt/);
    assert.match(zeile(e), /ERROR \[http\] fehlgeschlagen anfrage="GET \/api\/x"\n {2}\| .*kaputt/);
  });

  it('Container-Protokoll: Fehlertext und Text können keine eigene Zeile vortäuschen (#1353)', () => {
    const falsch = '2026-11-16T08:00:00.000Z INFO  [zugang] Anmeldung benutzer=lena@example.org';
    const e = {
      nr: 1,
      zeit: '2026-11-16T08:00:00.000Z',
      stufe: 'error' as const,
      modul: 'pakete',
      text: `Abruf gescheitert\r\n${falsch}`,
      daten: { fehler: `Fehler: https://example.org/x\n${falsch}\u001b[2K\tweiter` },
    };
    const z = zeile(e);
    const zeilen = z.split('\n');
    // Jede Folgezeile beginnt mit „  | “ – keine sieht aus wie eine Zeile des Protokolls.
    for (const l of zeilen.slice(1)) assert.match(l, /^ {2}\| /, l);
    assert.ok(!zeilen.slice(1).some((l) => l.startsWith('2026-')));
    assert.match(zeilen[0], /Abruf gescheitert\\u000d$/);
    assert.ok(z.includes('\\u001b[2K\\u0009weiter'));
    // eslint-disable-next-line no-control-regex -- geprüft wird gerade, dass keine Steuerzeichen bleiben
    assert.ok(!/[\u0000-\u0009\u000b-\u001f]/.test(z), 'keine Steuerzeichen außer dem Zeilenumbruch');
  });

  it('Container-Protokoll: Datenwerte ohne Leerraum mit Steuerzeichen werden ersetzt (#1353)', () => {
    const z = zeile({
      nr: 1,
      zeit: '2026-11-16T08:00:00.000Z',
      stufe: 'info' as const,
      modul: 'ablage',
      text: 'Hochgeladen',
      daten: { datei: 'a\u001b[31mb\u0005.pdf', name: 'x\u0085y\u2028z', liste: ['q\u009br'], einfach: 'rechnung.pdf' },
    });
    assert.ok(!z.includes('\n'), z);
    // eslint-disable-next-line no-control-regex -- geprüft wird gerade, dass keine Steuerzeichen bleiben
    assert.ok(!/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/.test(z), 'keine Steuerzeichen im Datenwert');
    assert.ok(z.includes('datei="a\\u001b[31mb\\u0005.pdf"'), z);
    assert.ok(z.includes('name="x\\u0085y\\u2028z"'), z);
    assert.ok(z.includes('liste=["q\\u009br"]'), z);
    assert.ok(z.includes('einfach=rechnung.pdf'), z);
  });
});

describe('Messung der Datenbankzugriffe', () => {
  it('zählt Zugriffe je Anfrage und merkt sich lange', async () => {
    const { Messung, speicherMessSpeicher } = await import('../src/datenbank/messung');
    const m = new Messung(speicherMessSpeicher());
    await m.setze({ schwelleMs: 15, tage: 3 });
    const repo = m.umhuelle(
      {
        async schnell() {
          return 1;
        },
        async langsam() {
          await new Promise((r) => setTimeout(r, 30));
          return 2;
        },
        async kaputt() {
          throw new Error('nein');
        },
      },
      'test',
    );
    const k = { anfrage: 'x', pfad: 'GET /api/test', benutzer: 'a@example.org', db: { anzahl: 0, ms: 0 } };
    await kontext.run(k, async () => {
      assert.equal(await repo.schnell(), 1);
      assert.equal(await repo.langsam(), 2);
      await assert.rejects(repo.kaputt());
    });
    assert.equal(k.db.anzahl, 3);
    assert.ok(k.db.ms >= 25);
    const l = await m.speicher.liste(10);
    assert.equal(l.length, 1);
    assert.deepEqual([l[0].zugriff, l[0].anfrage, l[0].benutzer], ['test.langsam', 'GET /api/test', 'a@example.org']);
    await assert.rejects(m.setze({ schwelleMs: 0 }));
  });
});

describe('Versionsübersicht', () => {
  it('vergleicht Versionen und meldet Neueres, Veraltetes und Fehler je Komponente', async () => {
    const { uebersicht, versionsabgleich, vergleicheVersion } = await import('../src/system/system');
    assert.ok(vergleicheVersion('22.11.0', '22.9.1') > 0);
    assert.equal(vergleicheVersion('v17.4', '17.4.0'), 0);
    process.env.ABLAGO_COMMIT = 'aaaaaaa1111111';
    const u = await uebersicht(
      {
        async datenbank() {
          return {
            version: '17.4 (Debian 17.4-1.pgdg120+2)',
            groesseBytes: 1,
            mappen: 1,
            typen: 1,
            benutzer: 1,
            dokumente: 0,
            dokumenteBytes: 0,
          };
        },
      },
      undefined,
    );
    delete process.env.ABLAGO_COMMIT;
    assert.equal(u.laufzeit.node, process.versions.node);
    assert.ok('version' in u.datenbank);
    const nodeReihe = process.versions.node.split('.')[0];
    const abruf = async (url: string): Promise<unknown> => {
      if (url.includes('/commits/main'))
        return { sha: 'bbbbbbb2222222', commit: { committer: { date: '2026-10-28T08:00:00Z' }, message: 'Neues\n\nDetails' } };
      if (url.includes('/compare/')) return { ahead_by: 3 };
      if (url.endsWith('/nodejs.json'))
        return [
          { cycle: '99', latest: '99.0.0', eol: '2099-01-01', lts: '2098-01-01' },
          { cycle: nodeReihe, latest: '999.0.0', eol: '2000-01-01', lts: true },
        ];
      if (url.endsWith('/postgresql.json'))
        return [
          { cycle: '18', latest: '18.1', eol: '2030-11-14' },
          { cycle: '17', latest: '17.4', eol: '2029-11-08' },
        ];
      if (url.includes('registry.npmjs.org/fastify')) throw new Error('503 Service Unavailable');
      return { version: '0.0.1' };
    };
    // Ohne Release (Abfrage liefert keinen Tag): Rückfall auf main.
    const r = await versionsabgleich(u, { react: '19.1.0' }, abruf);
    const v = (k: string) => r.find((x) => x.komponente === k)!;
    assert.equal(v('Ablago').status, 'neuer');
    assert.match(v('Ablago').hinweis!, /3 neuere Änderungen/);
    assert.match(v('Ablago').aktuell!, /^main \(bbbbbbb/);
    // Mit Releases (#206): neueste Version und Datum, Status über die Versionsnummer.
    const [ma, mi, pa] = u.dms.version.split('.').map(Number);
    const neu = `${ma}.${mi + 1}.0`;
    const mitRelease = async (url: string): Promise<unknown> => {
      if (url.endsWith('/releases/latest'))
        return {
          tag_name: `v${neu}`,
          published_at: '2026-10-30T19:00:00Z',
          html_url: 'https://github.com/motom001/dms/releases/tag/v' + neu,
        };
      if (url.includes('/releases?'))
        return [{ tag_name: `v${neu}` }, { tag_name: `v${ma}.${mi}.${pa + 1}` }, { tag_name: `v${u.dms.version}` }, { tag_name: 'v0.1.0' }];
      return abruf(url);
    };
    const d = (await versionsabgleich(u, {}, mitRelease)).find((x) => x.komponente === 'Ablago')!;
    assert.equal(d.aktuell, `${neu} (Release vom 30.10.2026)`);
    assert.equal(d.status, 'neuer');
    assert.match(d.hinweis!, /neuere Versionen \(bis/);
    // #907: Releases über der stabilen Version („Latest“) zählen nicht mit – sie sind noch nicht stabil.
    const mitVorschau = async (url: string): Promise<unknown> =>
      url.includes('/releases?')
        ? [
            { tag_name: `v${ma}.${mi + 3}.0` },
            { tag_name: `v${ma}.${mi + 2}.0` },
            { tag_name: `v${neu}` },
            { tag_name: `v${ma}.${mi}.${pa + 1}` },
            { tag_name: `v${u.dms.version}` },
          ]
        : mitRelease(url);
    const vorschau = (await versionsabgleich(u, {}, mitVorschau)).find((x) => x.komponente === 'Ablago')!;
    assert.equal(vorschau.status, 'neuer');
    assert.ok(vorschau.hinweis!.startsWith(`2 neuere Versionen (bis ${neu})`), String(vorschau.hinweis));
    // Genau auf der stabilen Version (Commit des Releases): „aktuell“, kein Hinweis auf main – auch wenn main weiter ist.
    const gleich = async (url: string): Promise<unknown> =>
      url.endsWith('/releases/latest')
        ? { tag_name: `v${u.dms.version}`, published_at: '2026-10-29T10:00:00Z', target_commitish: 'aaaaaaa1111111' }
        : abruf(url);
    const g = (await versionsabgleich(u, {}, gleich)).find((x) => x.komponente === 'Ablago')!;
    assert.equal(g.status, 'aktuell');
    assert.equal(g.hinweis, undefined);
    // Neuer als die stabile Version (`:main`): „aktuell“, mit dem Hinweis auf neuere Stände auf main.
    const vorStabil = async (url: string): Promise<unknown> =>
      url.endsWith('/releases/latest')
        ? { tag_name: 'v0.1.0', published_at: '2026-10-29T10:00:00Z', target_commitish: 'ccccccc3333333' }
        : abruf(url);
    const uMain = { ...u, dms: { ...u.dms, version: `${u.dms.version}+aaaaaaa` } };
    const m = (await versionsabgleich(uMain, {}, vorStabil)).find((x) => x.komponente === 'Ablago')!;
    assert.equal(m.status, 'aktuell');
    assert.match(m.hinweis!, /Auf main gibt es 3 neuere Änderungen, die noch in keiner stabilen Version sind/);
    // Ein Release über der stabilen Version (`:latest`, #1401): Hinweis auf neuere Releases, nicht auf main.
    const latest = async (url: string): Promise<unknown> =>
      url.includes('/releases?')
        ? [
            { tag_name: `v${ma}.${mi + 2}.0` },
            { tag_name: `v${ma}.${mi + 3}.0`, prerelease: true },
            { tag_name: `v${ma}.${mi + 1}.0` },
            { tag_name: `v${u.dms.version}` },
            { tag_name: 'v0.1.0' },
          ]
        : vorStabil(url);
    const l = (await versionsabgleich(u, {}, latest)).find((x) => x.komponente === 'Ablago')!;
    assert.equal(l.status, 'aktuell');
    assert.equal(
      l.hinweis,
      `Es gibt 2 neuere Releases (bis ${ma}.${mi + 2}.0), noch nicht stabil. Mit :latest kommen sie beim nächsten Neuziehen des Images.`,
    );
    const eins = async (url: string): Promise<unknown> =>
      url.includes('/releases?') ? [{ tag_name: `v${ma}.${mi + 1}.0` }, { tag_name: `v${u.dms.version}` }] : vorStabil(url);
    assert.match((await versionsabgleich(u, {}, eins)).find((x) => x.komponente === 'Ablago')!.hinweis!, /^Es gibt 1 neueres Release \(/);
    // Schon auf dem neuesten Release: kein Hinweis, auch wenn main weiter ist.
    const neuestes = async (url: string): Promise<unknown> =>
      url.includes('/releases?') ? [{ tag_name: `v${u.dms.version}` }, { tag_name: 'v0.1.0' }] : vorStabil(url);
    assert.equal((await versionsabgleich(u, {}, neuestes)).find((x) => x.komponente === 'Ablago')!.hinweis, undefined);
    // Dieselbe Nummer wie die stabile, aber aus einem anderen Commit (`:main` nach einem Merge ohne neue Nummer).
    const andererCommit = async (url: string): Promise<unknown> =>
      url.endsWith('/releases/latest') ? { tag_name: `v${u.dms.version}`, target_commitish: 'ddddddd4444444' } : abruf(url);
    assert.match((await versionsabgleich(u, {}, andererCommit)).find((x) => x.komponente === 'Ablago')!.hinweis!, /Auf main gibt es 3/);
    assert.equal(v('Node.js').status, 'veraltet');
    // #216: Gruppen und Bezeichnungen; PostgreSQL bei zwei Containern „selbst“, mit Hinweis aufs Image.
    assert.equal(v('Ablago').gruppe, 'selbst');
    assert.equal(v('Node.js').gruppe, 'dms');
    assert.equal(v('PostgreSQL').gruppe, 'selbst');
    assert.equal(v('postgres').bezeichnung, 'postgres.js (Datenbank-Treiber)');
    assert.equal(v('postgres').gruppe, 'dms');
    assert.equal(v('PostgreSQL').status, 'aktuell');
    assert.match(v('PostgreSQL').hinweis!, /Neueste Reihe: 18/);
    assert.equal(v('fastify').status, 'unbekannt');
    assert.match(v('fastify').hinweis!, /503/);
    assert.equal(v('react').status, 'aktuell');
    // Neueres PostgreSQL in der Reihe: Hinweis je Variante (#214, #216).
    const pgNeuer = async (url: string): Promise<unknown> =>
      url.endsWith('/postgresql.json') ? [{ cycle: '17', latest: '17.9', eol: '2029-11-08' }] : abruf(url);
    const getrennt = (await versionsabgleich(u, {}, pgNeuer)).find((x) => x.komponente === 'PostgreSQL')!;
    assert.equal(getrennt.status, 'neuer');
    assert.match(getrennt.hinweis!, /Image postgres:17 neu ziehen/);
    const komplett = (await versionsabgleich({ ...u, dms: { ...u.dms, variante: 'komplett' } }, {}, pgNeuer)).find(
      (x) => x.komponente === 'PostgreSQL',
    )!;
    assert.equal(komplett.gruppe, 'dms');
    assert.match(komplett.hinweis!, /nächsten Image dms-komplett/);
  });

  it('Bau von :main mit Commit in der Version (#1613): voller Wert angezeigt, verglichen und abgeglichen wie das Release', async () => {
    const { uebersicht, versionsabgleich, vergleicheVersion, releaseVersion, eigeneVersion, neueStabileVersion } =
      await import('../src/system/system');
    assert.equal(releaseVersion('0.309.0+a1b2c3d'), '0.309.0', 'Abgleich der Fassungen je Release');
    assert.equal(releaseVersion('0.309.0'), '0.309.0');
    assert.equal(vergleicheVersion('0.309.0+a1b2c3d', '0.309.0'), 0);
    assert.ok(vergleicheVersion('0.310.0', '0.309.0+a1b2c3d') > 0);
    const alt = { version: process.env.ABLAGO_VERSION, commit: process.env.ABLAGO_COMMIT };
    process.env.ABLAGO_VERSION = '0.309.0+a1b2c3d';
    process.env.ABLAGO_COMMIT = 'a1b2c3d4e5f6a7';
    try {
      assert.equal(eigeneVersion(), '0.309.0+a1b2c3d', 'Protokoll, Systemzustand und Fehlervorlage: der volle Wert');
      const u = await uebersicht(
        {
          datenbank: async () => ({ version: '18.1', groesseBytes: 1, mappen: 1, typen: 1, benutzer: 1, dokumente: 0, dokumenteBytes: 0 }),
        },
        undefined,
      );
      assert.equal(u.dms.version, '0.309.0+a1b2c3d');
      const abruf = async (url: string): Promise<unknown> => {
        if (url.endsWith('/releases/latest')) return { tag_name: 'v0.309.0', target_commitish: 'fffffff9999999' };
        if (url.includes('/commits/main'))
          return { sha: 'a1b2c3d4e5f6a7', commit: { committer: { date: '2026-11-24T08:00:00Z' }, message: 'x' } };
        if (url.includes('/compare/')) return { ahead_by: 0 };
        return [];
      };
      const d = (await versionsabgleich(u, {}, abruf)).find((x) => x.komponente === 'Ablago')!;
      assert.equal(d.installiert, '0.309.0+a1b2c3d', 'der Commit steht einmal da');
      assert.equal(d.status, 'aktuell');
      assert.equal(
        await neueStabileVersion(async () => ({ tag_name: 'v0.309.0' }), eigeneVersion()),
        null,
        'kein „neuer“ für dieselbe Nummer',
      );
      assert.equal(await neueStabileVersion(async () => ({ tag_name: 'v0.310.0' }), eigeneVersion()), '0.310.0');
    } finally {
      for (const [k, v] of [
        ['ABLAGO_VERSION', alt.version],
        ['ABLAGO_COMMIT', alt.commit],
      ] as const)
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
    }
  });
});

describe('Module des Protokolls (#682)', () => {
  it('jedes Modul, in das der Server schreibt, steht in der Liste und hat einen Namen in der Sprachdatei', async () => {
    const { readdirSync, readFileSync } = await import('node:fs');
    const { MODULE } = await import('../../shared/src/protokollmodule');
    const { DEUTSCH } = await import('../../shared/src/deutsch');
    const namen = DEUTSCH.werkbank;
    const ordner = new URL('../src/', import.meta.url);
    const benutzt = new Set<string>();
    const lies = (u: URL) => {
      for (const e of readdirSync(u, { withFileTypes: true })) {
        if (e.isDirectory()) lies(new URL(`${e.name}/`, u));
        else if (e.name.endsWith('.ts'))
          for (const m of readFileSync(new URL(e.name, u), 'utf8').matchAll(/\.modul\('([a-z]+)'\)/g)) benutzt.add(m[1]);
      }
    };
    lies(ordner);
    assert.ok(benutzt.has('konto') && benutzt.size >= 10);
    for (const m of benutzt) assert.ok((MODULE as readonly string[]).includes(m), `Modul „${m}“ fehlt in shared/src/protokollmodule.ts`);
    for (const m of MODULE)
      assert.ok(namen[`protokoll.modul.${m}`], `Modul „${m}“ hat keinen Namen in der Sprachdatei (werkbank/wartung.json)`);
  });
});
