/**
 * Anmeldeverfahren der Datenbank (#1612): PostgreSQL sagt nach der Startnachricht, welches Verfahren es verlangt. Ein
 * kleiner Server im Test antwortet wie PostgreSQL mit MD5, SCRAM oder „ohne Passwort“; die Werkbank zeigt den Hinweis
 * nur bei MD5.
 */
import assert from 'node:assert/strict';
import { createServer, type AddressInfo, type Server } from 'node:net';
import { after, describe, it } from 'node:test';
import { AnbindungVerwaltung } from '../src/datenbank/anbindung';

/** Antwort „Authentication“ (R) mit Kennzahl, wie PostgreSQL sie nach der Startnachricht schickt. */
const antwortR = (kennzahl: number, rest = Buffer.alloc(0)) => {
  const b = Buffer.alloc(9);
  b.write('R', 0);
  b.writeInt32BE(8 + rest.length, 1);
  b.writeInt32BE(kennzahl, 5);
  return Buffer.concat([b, rest]);
};

const server: Server[] = [];
/** Ein Server, der nach der Startnachricht `antwort` schickt. */
function postgresAttrappe(antwort: Buffer): Promise<number> {
  const s = createServer((c) => {
    c.on('data', () => c.write(antwort));
    c.on('error', () => {});
  });
  server.push(s);
  return new Promise((fertig) => s.listen(0, '127.0.0.1', () => fertig((s.address() as AddressInfo).port)));
}
after(() => {
  for (const s of server) s.close();
});

describe('Anmeldeverfahren der Datenbank (#1612)', () => {
  it('Stand der Anbindung: MD5, SCRAM, ohne Passwort – mit den Namen, die die Werkbank kennt; ohne Antwort kein Hinweis', async () => {
    const stand = async (port: number) => {
      const a = { host: '127.0.0.1', port, datenbank: 'dms', benutzer: 'dms', passwort: 'x' };
      return (await new AnbindungVerwaltung('/gibt-es-nicht', a, null, () => {}, undefined, false).stand()).anmeldung;
    };
    assert.equal(await stand(await postgresAttrappe(antwortR(5, Buffer.from([1, 2, 3, 4])))), 'md5');
    assert.equal(await stand(await postgresAttrappe(antwortR(10, Buffer.from('SCRAM-SHA-256\0\0')))), 'scram');
    assert.equal(await stand(await postgresAttrappe(antwortR(0))), 'ohne');
    assert.equal(await stand(await postgresAttrappe(antwortR(3))), 'klartext');
    assert.equal(await stand(await postgresAttrappe(antwortR(7))), 'andere');
    assert.equal(await stand(1), null);
  });

  it('Stand der Anbindung nennt das Verfahren (einmal gefragt, dann gemerkt)', async () => {
    let gefragt = 0;
    const a = { host: 'db', port: 5432, datenbank: 'dms', benutzer: 'dms', passwort: 'x' };
    const v = new AnbindungVerwaltung(
      '/gibt-es-nicht',
      a,
      null,
      () => {},
      undefined,
      false,
      async () => {
        gefragt++;
        return 'md5';
      },
    );
    assert.equal((await v.stand()).anmeldung, 'md5');
    assert.equal((await v.stand()).anmeldung, 'md5');
    assert.equal(gefragt, 1);
  });
});
