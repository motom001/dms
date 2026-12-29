/**
 * Konten aus 0.357.0 (#2703): Eine Sicherung, die Ablago 0.357.0 selbst geschrieben hat, wird zurückgespielt – danach
 * meldet sich jedes Konto auf seine Art an: Passwort, Code-App, Wiederherstellungscode, Passkey, Notfallcode.
 */
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Passkeys } from '../src/anmeldung/passkeys';
import { pruefePasswort } from '../src/anmeldung/passwort';
import { ausBase32, totp, Zweifaktor } from '../src/anmeldung/zweifaktor';
import { pgEinstellungen } from '../src/einstellungen/einstellungen';
import { entschluesseleMit } from '../src/geheimnisse/tresor';
import { Fachfehler } from '../src/grundlagen/fehler';
import { festesGeraet, SATZ_SCHLUESSEL } from './hilfen-anmeldung-0357';
import { frischesAblago, warteAufLauf } from './hilfen-frisches-ablago';

const SATZ = fileURLToPath(new URL('./daten/anmeldung-0357', import.meta.url));
const PW = 'ein-langes-passwort-0357';
const ADRESSE = 'http://localhost:18301';

describe('Anmeldung mit Konten aus 0.357.0', { skip: process.env.TEST_DATABASE_URL ? false : 'TEST_DATABASE_URL nicht gesetzt' }, () => {
  it('jede Art der Anmeldung gilt nach dem Zurückspielen weiter', async () => {
    const x = await frischesAblago(SATZ, 'anm357');
    const name = readdirSync(SATZ)
      .find((f) => f.endsWith('.json'))!
      .replace('.json', '');
    await x.w.starte({ name, schluessel: SATZ_SCHLUESSEL.toString('base64url') }, null);
    const lauf = await warteAufLauf(x.w);
    assert.equal(lauf.status, 'neustart', JSON.stringify(lauf, null, 1));

    const konten = await x.sql`SELECT id, email, passwort_hash FROM benutzer`;
    const konto = (wer: string) => konten.find((k) => k.email === `${wer}@example.org`)!;
    for (const wer of ['adm', 'anna', 'bea', 'carl']) assert.equal(await pruefePasswort(PW, konto(wer).passwort_hash), true, wer);
    assert.equal(await pruefePasswort('falsch', konto('adm').passwort_hash), false);
    const [{ hash }] = await x.sql`SELECT hash FROM notfallcode`;
    assert.equal(await pruefePasswort('J6SLH52J56YMWKQ7JKCQLVGAUAZY', hash), true, 'Notfallcode');

    const einstellungen = pgEinstellungen(x.sql, x.mandanten[0]);
    const auf = (wert: string) => entschluesseleMit(SATZ_SCHLUESSEL, wert);
    const nie = () => assert.fail('hier wird nichts neu verschlüsselt');
    const anna = konto('anna').id as string;
    const zf = new Zweifaktor(einstellungen, nie, auf);
    const { geheimnis } = (await einstellungen.lies(`zweifaktor_${anna}`)) as { geheimnis: string };
    const code = totp(ausBase32(auf(geheimnis)!), Math.floor(Date.now() / 30_000));
    assert.equal(await zf.pruefe(anna, code), 'totp');
    assert.equal(await zf.pruefe(anna, code), null, 'jeder Code nur einmal');
    assert.equal(await zf.pruefe(anna, '8WGK-PDMJ-CN'), 'wiederherstellung');
    assert.equal((await zf.status(anna)).codesUebrig, 9);

    const bea = konto('bea').id as string;
    const nutzer = Buffer.from(bea).toString('base64url');
    const pk = new Passkeys(einstellungen, () => ADRESSE);
    const mit = async (zaehler: number) => {
      const { kennung, optionen } = await pk.beginneAnmeldung('anmelden', null, null, '192.0.2.1');
      return pk.pruefeAnmeldung(kennung, festesGeraet({ zaehler, nutzer }).anmelden(optionen as never, ADRESSE), { zweck: 'anmelden' });
    };
    assert.equal((await mit(1)).benutzerId, bea);
    await assert.rejects(mit(0), (e) => e instanceof Fachfehler && e.status === 401, 'Zähler von vorher');
  });
});
