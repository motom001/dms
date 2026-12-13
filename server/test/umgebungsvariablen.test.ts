/** Hinweis „Umgebungsvariable nicht mehr nötig“ mit Grund je Variable (#478). */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ueberfluessigeVariablen, variablenHinweis, VARIABLEN_GRUND } from '../../shared/src/umgebungsvariablen';
import {
  AnbindungVerwaltung,
  alsUrl,
  ausUrl,
  datenbankVomImage,
  passwortZumVerbinden,
  umgebungAusCompose,
} from '../src/datenbank/anbindung';

describe('Überflüssige Umgebungsvariablen (#478)', () => {
  it('nichts zu tun: kein Hinweis', () => {
    assert.deepEqual(ueberfluessigeVariablen({}), []);
    assert.equal(variablenHinweis([]), null);
  });

  it('nur eine Ordner-Variable: Grund feste Ordner, „die Variable“, zur Technik', () => {
    const v = ueberfluessigeVariablen({ ordner: ['ABLAGO_DATEIEN'] });
    assert.deepEqual(v, [{ name: 'ABLAGO_DATEIEN', art: 'ordner', grund: VARIABLEN_GRUND.ordner }]);
    const h = variablenHinweis(v)!;
    assert.match(h.zeilen[0].grund, /Ordner im Container sind fest/);
    assert.equal(h.schluss, 'Entferne die Variable beim nächsten Update aus der Compose-Datei.');
    assert.equal(h.ziel, '/werkbank/systemzustand#version');
  });

  it('nur ABLAGO_DATABASE_URL: Grund Datei, nicht „Ordner“, Knopf zur Anbindung', () => {
    const v = ueberfluessigeVariablen({ datenbank: true });
    assert.deepEqual(
      v.map((x) => x.name),
      ['ABLAGO_DATABASE_URL'],
    );
    const h = variablenHinweis(v)!;
    assert.equal(h.zeilen[0].grund, 'die Datenbank-Anbindung steht jetzt in einer Datei im Datenordner');
    assert.doesNotMatch(h.zeilen[0].grund, /Ordner im Container/);
    assert.match(h.schluss, /^Entferne die Variable /);
    assert.equal(h.ziel, '/werkbank/anbindung');
    assert.equal(h.knopf, 'Zur Anbindung');
  });

  it('nur HAUSHALT_ID: Grund Kennung gespeichert', () => {
    const h = variablenHinweis(ueberfluessigeVariablen({ haushalt: true }))!;
    assert.deepEqual(h.zeilen, [{ name: 'HAUSHALT_ID', grund: 'die Ablage-Id ist gespeichert' }]);
    assert.match(h.schluss, /^Entferne die Variable /);
    assert.equal(h.ziel, '/werkbank/systemzustand#version');
  });

  it('gemischt: Grund je Zeile, feste Reihenfolge, „diese Variablen“', () => {
    const v = ueberfluessigeVariablen({ ordner: ['ABLAGO_DATEIEN', 'ABLAGO_SICHERUNG'], datenbank: true, haushalt: true });
    assert.deepEqual(
      v.map((x) => [x.name, x.art]),
      [
        ['ABLAGO_DATEIEN', 'ordner'],
        ['ABLAGO_SICHERUNG', 'ordner'],
        ['ABLAGO_DATABASE_URL', 'datenbank'],
        ['HAUSHALT_ID', 'haushalt'],
      ],
    );
    const h = variablenHinweis(v)!;
    assert.equal(h.zeilen.length, 4);
    assert.match(h.zeilen[2].grund, /Datenbank-Anbindung/);
    assert.match(h.zeilen[3].grund, /Ablage-Id ist gespeichert/);
    assert.equal(h.schluss, 'Entferne diese Variablen beim nächsten Update aus der Compose-Datei.');
    assert.doesNotMatch(h.schluss, /\bsie\b/);
    assert.equal(h.ziel, '/werkbank/systemzustand#version');
  });
});

/**
 * #805: dms-komplett setzt ABLAGO_DATABASE_URL im Start-Skript selbst. Der Hinweis „nicht mehr nötig“ darf nur kommen,
 * wenn die Variable wirklich in der Compose-Datei steht. Geprüft wird der echte Abschnitt aus start.sh.
 */
describe('ABLAGO_DATABASE_URL vom Image oder aus der Compose-Datei (#805)', () => {
  const INTERN = 'postgres://dms@127.0.0.1:5432/dms';
  const skript = readFileSync(join(import.meta.dirname, '../../deploy/komplett/start.sh'), 'utf8');
  const abschnitt = skript.slice(skript.indexOf('# anfang-datenbank-variable'), skript.indexOf('# ende-datenbank-variable'));

  /** Umgebung, die Ablago nach start.sh sieht; `compose` sind die Variablen aus der Compose-Datei. */
  function nachStartSkript(compose: Record<string, string>): Record<string, string | undefined> {
    const aus = execFileSync('sh', ['-c', `set -eu\n${abschnitt}\nenv`], {
      env: { PATH: process.env.PATH, ABLAGO_VARIANTE: 'komplett', ...compose },
      encoding: 'utf8',
    });
    return Object.fromEntries(
      aus
        .split('\n')
        .filter((z) => z.includes('='))
        .map((z) => [z.slice(0, z.indexOf('=')), z.slice(z.indexOf('=') + 1)]),
    );
  }

  /** Was die Werkbank-Übersicht zu ABLAGO_DATABASE_URL meldet (wie in werkbank/werkbank.routen.ts). */
  async function hinweis(env: Record<string, string | undefined>, laufend = ausUrl(INTERN)!) {
    const variante = process.env.ABLAGO_VARIANTE;
    try {
      if (env.ABLAGO_VARIANTE) process.env.ABLAGO_VARIANTE = env.ABLAGO_VARIANTE;
      else delete process.env.ABLAGO_VARIANTE;
      const v = new AnbindungVerwaltung('/gibt-es-nicht', laufend, umgebungAusCompose(env, ausUrl(env.ABLAGO_DATABASE_URL)), () => {});
      const umgebung = (await v.stand()).umgebung;
      return { umgebung, variablen: ueberfluessigeVariablen({ datenbank: umgebung === 'gleich' }).map((x) => x.name) };
    } finally {
      if (variante === undefined) delete process.env.ABLAGO_VARIANTE;
      else process.env.ABLAGO_VARIANTE = variante;
    }
  }

  it('Abschnitt im Start-Skript gefunden, ABLAGO_DATABASE_URL zeigt auf die Datenbank im Container', () => {
    assert.match(abschnitt, /export ABLAGO_DATABASE_URL=/);
    assert.equal(nachStartSkript({}).ABLAGO_DATABASE_URL, INTERN);
  });

  it('dms-komplett mit minimaler Compose-Datei: Variable vom Image, kein Hinweis', async () => {
    const env = nachStartSkript({ ABLAGO_EINRICHTUNGSCODE: '123456' });
    assert.equal(env.ABLAGO_DATENBANK_VOM_IMAGE, '1');
    assert.equal(datenbankVomImage(env), true);
    assert.deepEqual(await hinweis(env), { umgebung: 'fehlt', variablen: [] });
  });

  it('dms-komplett, Anbindung später geändert: auch kein „weicht ab“ wegen der Variable vom Image', async () => {
    const env = nachStartSkript({});
    assert.equal((await hinweis(env, { ...ausUrl(INTERN)!, host: 'db.example.org' })).umgebung, 'fehlt');
  });

  it('dms-komplett mit ABLAGO_DATABASE_URL in der Compose-Datei: Hinweis wie bisher', async () => {
    const env = nachStartSkript({ ABLAGO_DATABASE_URL: INTERN });
    assert.equal(env.ABLAGO_DATENBANK_VOM_IMAGE, undefined);
    assert.equal(datenbankVomImage(env), false);
    assert.deepEqual(await hinweis(env), { umgebung: 'gleich', variablen: ['ABLAGO_DATABASE_URL'] });
  });

  it('dms-komplett: eine Kennzeichnung aus der Compose-Datei hebelt den Hinweis nicht aus', async () => {
    const env = nachStartSkript({ ABLAGO_DATABASE_URL: INTERN, ABLAGO_DATENBANK_VOM_IMAGE: '1' });
    assert.equal(env.ABLAGO_DATENBANK_VOM_IMAGE, undefined);
    assert.deepEqual((await hinweis(env)).variablen, ['ABLAGO_DATABASE_URL']);
  });

  it('Image dms: ABLAGO_DATABASE_URL steht immer in der Compose-Datei, Hinweis wie bisher', async () => {
    const url = 'postgres://dms:geheim@db:5432/dms';
    assert.deepEqual(await hinweis({ ABLAGO_DATABASE_URL: url }, ausUrl(url)!), { umgebung: 'gleich', variablen: ['ABLAGO_DATABASE_URL'] });
    assert.equal((await hinweis({ ABLAGO_DATABASE_URL: url }, { ...ausUrl(url)!, host: 'anders' })).umgebung, 'abweichend');
    // Die Kennzeichnung gilt nur für dms-komplett.
    assert.equal(datenbankVomImage({ ABLAGO_DATABASE_URL: url, ABLAGO_DATENBANK_VOM_IMAGE: '1' }), false);
    assert.deepEqual((await hinweis({ ABLAGO_DATABASE_URL: url, ABLAGO_DATENBANK_VOM_IMAGE: '1' }, ausUrl(url)!)).variablen, [
      'ABLAGO_DATABASE_URL',
    ]);
    assert.deepEqual(await hinweis({}, ausUrl(url)!), { umgebung: 'fehlt', variablen: [] });
  });
});

/**
 * #1354: In dms-komplett meldet sich die Rolle dms über 127.0.0.1 mit einem Passwort an, das start.sh bei jedem Start
 * neu setzt (ABLAGO_DB_KOMPLETT_PASSWORT). Es gehört nur in die Verbindung, nie in die Datei der Anbindung oder in
 * ABLAGO_DATABASE_URL – sonst stünde es in der Werkbank und jeder Neustart meldete „weicht ab“.
 */
describe('Passwort der Datenbank im Container (#1354)', () => {
  const INTERN = ausUrl('postgres://dms@127.0.0.1:5432/dms')!;
  const KOMPLETT = { ABLAGO_VARIANTE: 'komplett', ABLAGO_DB_KOMPLETT_PASSWORT: 'zufall123' };

  it('nur für die Datenbank im Container, nur ohne eigenes Passwort, nur in dms-komplett', () => {
    assert.equal(passwortZumVerbinden(INTERN, KOMPLETT), 'zufall123');
    assert.equal(passwortZumVerbinden({ ...INTERN, host: 'localhost' }, KOMPLETT), 'zufall123');
    assert.equal(passwortZumVerbinden({ ...INTERN, host: 'db' }, KOMPLETT), '', 'andere Datenbank');
    assert.equal(passwortZumVerbinden({ ...INTERN, benutzer: 'anders' }, KOMPLETT), '');
    assert.equal(passwortZumVerbinden({ ...INTERN, passwort: 'eigenes' }, KOMPLETT), 'eigenes');
    assert.equal(passwortZumVerbinden(INTERN, { ABLAGO_DB_KOMPLETT_PASSWORT: 'zufall123' }), '', 'Image dms');
    assert.equal(passwortZumVerbinden(INTERN, { ABLAGO_VARIANTE: 'komplett' }), '');
  });

  it('alsUrl verbindet mit dem Passwort; ABLAGO_DATABASE_URL aus start.sh bleibt ohne', () => {
    const vorher = { v: process.env.ABLAGO_VARIANTE, p: process.env.ABLAGO_DB_KOMPLETT_PASSWORT };
    Object.assign(process.env, KOMPLETT);
    try {
      assert.equal(alsUrl(INTERN), 'postgres://dms:zufall123@127.0.0.1:5432/dms');
      assert.equal(alsUrl(INTERN, 'postgres'), 'postgres://dms:zufall123@127.0.0.1:5432/postgres');
    } finally {
      for (const [k, v] of [
        ['ABLAGO_VARIANTE', vorher.v],
        ['ABLAGO_DB_KOMPLETT_PASSWORT', vorher.p],
      ] as const)
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
    }
    const skript = readFileSync(join(import.meta.dirname, '../../deploy/komplett/start.sh'), 'utf8');
    const abschnitt = skript.slice(skript.indexOf('# anfang-datenbank-variable'), skript.indexOf('# ende-datenbank-variable'));
    assert.doesNotMatch(abschnitt, /ABLAGO_DB_KOMPLETT_PASSWORT/);
    assert.match(skript, /^export ABLAGO_DB_KOMPLETT_PASSWORT$/m);
    // Das Passwort geht über die Standardeingabe an psql, nie in eine Befehlszeile.
    assert.match(skript, /printf "ALTER ROLE dms WITH LOGIN PASSWORD '%s';\\n" "\$ABLAGO_DB_KOMPLETT_PASSWORT" \| su-exec postgres psql/);
  });
});
