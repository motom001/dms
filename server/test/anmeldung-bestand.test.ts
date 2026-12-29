/**
 * Was Ablago bis 0.359.0 gespeichert hat, gilt weiter, seit die Prüfungen bei der Anmeldung aus basis-app kommen:
 * Passwörter, Code-App, Wiederherstellungscodes, Passkeys, Pflichten und laufende Sperren. Die Einträge stehen hier so,
 * wie sie in der Datenbank liegen – ändert sich die Form, fällt dieser Test um.
 */
import assert from 'node:assert/strict';
import { createHash, randomBytes, scryptSync } from 'node:crypto';
import { describe, it } from 'node:test';
import { Anmeldesperre } from '../src/anmeldung/anmeldesperre';
import { Passkeys } from '../src/anmeldung/passkeys';
import { hashePasswort, pruefePasswort } from '../src/anmeldung/passwort';
import { base32, totp, Zweifaktor } from '../src/anmeldung/zweifaktor';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Fachfehler } from '../src/grundlagen/fehler';
import { speicherKurzzustand } from '../src/zwischenspeicher/kurzzustand';
import { Authenticator } from './hilfen-authenticator';

const JETZT = Date.UTC(2026, 11, 29, 12);
const MIN = 60_000;
const LENA = '3f0c6f0e-0000-4000-8000-000000000001';
const ADRESSE = 'https://ablago.example.org';
const status = (s: number, text?: RegExp) => (e: unknown) => e instanceof Fachfehler && e.status === s && (!text || text.test(e.message));
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

describe('Anmeldung mit dem Bestand', () => {
  it('Passwort: Form scrypt$N$r$p$salz$hash, lesen und schreiben', async () => {
    const salz = randomBytes(16);
    const hash = scryptSync('ein-langes-paßwort', salz, 64, { N: 16384, r: 8, p: 5, maxmem: 64 * 2 ** 20 });
    const alt = `scrypt$16384$8$5$${salz.toString('base64')}$${hash.toString('base64')}`;
    assert.equal(await pruefePasswort('ein-langes-paßwort', alt), true);
    assert.equal(await pruefePasswort('ein-langes-passwort', alt), false);
    // Auch eine ältere Version liest, was diese schreibt.
    const [art, N, r, p, s, h] = (await hashePasswort('noch-ein-passwort')).split('$');
    assert.equal(art, 'scrypt');
    const selbst = scryptSync('noch-ein-passwort', Buffer.from(s, 'base64'), 64, { N: Number(N), r: Number(r), p: Number(p) });
    assert.equal(selbst.toString('base64'), h);
  });

  it('Code-App und Wiederherstellungscode: derselbe Eintrag, jeder Code einmal', async () => {
    const geheimnis = randomBytes(20);
    const schritt = Math.floor(JETZT / 30_000);
    const speicher = speicherEinstellungen();
    const eintrag = {
      geheimnis: `v:${base32(geheimnis)}`,
      seit: '2026-10-01T08:00:00.000Z',
      letzterSchritt: schritt - 1,
      codes: ['', sha('K7PX3MNAQ9'), sha('ABCD2345EF')],
    };
    await speicher.schreibe(`zweifaktor_${LENA}`, eintrag);
    await speicher.schreibe('zweifaktor_pflicht', { admin: true });
    const zf = new Zweifaktor(
      speicher,
      (k) => `v:${k}`,
      (w) => w.slice(2),
      () => JETZT,
    );
    assert.deepEqual(await zf.status(LENA), { aktiv: true, seit: eintrag.seit, codesUebrig: 2 });
    assert.equal(await zf.pruefe(LENA, totp(geheimnis, schritt - 1)), null, 'vor dem Update schon benutzt');
    assert.equal(await zf.pruefe(LENA, totp(geheimnis, schritt)), 'totp');
    assert.equal(await zf.pruefe(LENA, 'k7px-3mna-q9'), 'wiederherstellung');
    assert.equal(await zf.pruefe(LENA, 'K7PX-3MNA-Q9'), null);
    assert.deepEqual(await speicher.lies(`zweifaktor_${LENA}`), {
      ...eintrag,
      letzterSchritt: schritt,
      codes: ['', '', eintrag.codes[2]],
    });
    // Eine Pflicht ohne Zeitpunkt gilt für jede Sitzung; umgeschaltet steht sie wie bisher in den Einstellungen.
    const verwalter = { id: 'x', verwaltung: ['alles'] };
    assert.equal(await zf.lage(verwalter, new Date(JETZT - MIN)), 'fehlt');
    await zf.setzePflicht({ mitglied: true }, 'test');
    assert.deepEqual(await speicher.lies('zweifaktor_pflicht'), { admin: true, mitglied: true });
    assert.deepEqual(await speicher.lies('zweifaktor_pflicht_seit'), { mitglied: new Date(JETZT).toISOString() });
    assert.equal(await zf.lage({ id: 'y', verwaltung: [] }, new Date(JETZT - MIN)), 'ausstehend');
  });

  it('Passkey: derselbe Eintrag, Zähler und „zuletzt“ werden darin weitergeschrieben', async () => {
    const speicher = speicherEinstellungen();
    const handy = new Authenticator();
    const vorher = new Passkeys(speicher, () => ADRESSE, { jetzt: () => JETZT });
    const neu = await vorher.beginneRegistrierung({ id: LENA, email: 'lena@example.org', name: 'Lena' });
    await vorher.bestaetigeRegistrierung({ id: LENA, email: 'lena@example.org' }, handy.anlegen(neu as never), 'Handy');
    const gespeichert = (await speicher.lies(`passkeys_${LENA}`)) as { liste: Array<Record<string, unknown>> };
    assert.deepEqual(Object.keys(gespeichert.liste[0]).sort(), [
      'erstellt',
      'id',
      'mehrgeraete',
      'name',
      'nr',
      'oeffentlich',
      'rpId',
      'transports',
      'zaehler',
      'zuletzt',
    ]);
    // Von Hand geschrieben, wie der Eintrag seit #811 aussieht.
    const eintrag = {
      nr: '3f0c6f0e-0000-4000-8000-0000000000aa',
      id: gespeichert.liste[0].id,
      oeffentlich: gespeichert.liste[0].oeffentlich,
      zaehler: 0,
      name: 'Handy von Lena',
      rpId: 'ablago.example.org',
      erstellt: '2026-10-01T08:00:00.000Z',
      zuletzt: null,
      transports: ['internal'],
      mehrgeraete: false,
    };
    await speicher.schreibe(`passkeys_${LENA}`, { liste: [eintrag] });
    const pk = new Passkeys(speicher, () => ADRESSE, { jetzt: () => JETZT });
    const { kennung, optionen } = await pk.beginneAnmeldung('zweiter-schritt', LENA, 'bezug');
    const antwort = handy.anmelden(optionen as never);
    assert.deepEqual(await pk.pruefeAnmeldung(kennung, antwort, { zweck: 'zweiter-schritt', benutzerId: LENA }), {
      benutzerId: LENA,
      name: 'Handy von Lena',
      zweck: 'zweiter-schritt',
      bezug: 'bezug',
    });
    assert.deepEqual(await speicher.lies(`passkeys_${LENA}`), {
      liste: [{ ...eintrag, zaehler: handy.zaehler, zuletzt: new Date(JETZT).toISOString() }],
    });
  });

  it('Laufende Sperren und Zähler gelten über das Update hinweg', async () => {
    const zustand = speicherKurzzustand(() => JETZT);
    const bis = JETZT + 30 * MIN;
    const seit = '2026-12-29T11:30:00.000Z';
    await zustand.setze('anmeldung-konto', '192.0.2.1|lena@example.org', null, JETZT + MIN, 5);
    await zustand.setze('anmeldung-konto-gesamt', 'tom@example.org', null, bis, 30);
    await zustand.setze('anmeldung-konto-gesamt-seit', 'tom@example.org', { seit }, bis);
    await zustand.setze('anmeldung-ip', '198.51.100.7', null, bis, 29);
    await zustand.setze('anmeldung-ip-sperre', '203.0.113.9', { seit, grund: '30 fehlgeschlagene Anmeldungen', versuche: 30 }, bis);
    const s = new Anmeldesperre(speicherEinstellungen(), undefined, () => JETZT, zustand);
    await assert.rejects(s.versuch('lena@example.org', '192.0.2.1'), status(429, /einer Minute/));
    await assert.rejects(s.versuch('tom@example.org', '192.0.2.2'), status(429, /für 30 Minuten/));
    await assert.rejects(s.versuch('', '203.0.113.9'), status(429, /Gesperrt bis/));
    assert.deepEqual(
      (await s.aktiveSperren()).map((x) => [x.art, x.email, x.ip, x.versuche, x.seit, x.grund]),
      [
        ['konto', 'tom@example.org', null, 30, seit, undefined],
        ['konto-ip', 'lena@example.org', '192.0.2.1', 5, '2026-12-29T12:00:00.000Z', undefined],
        ['ip', null, '203.0.113.9', 30, seit, '30 fehlgeschlagene Anmeldungen'],
      ],
    );
    // Der dreißigste Fehlversuch einer Adresse sperrt sie, auch wenn 29 davon vor dem Update lagen.
    await s.fehlschlag('neu@example.org', '198.51.100.7', false, await s.versuch('neu@example.org', '198.51.100.7'));
    await assert.rejects(s.pruefe('', '198.51.100.7'), status(429));
  });
});
