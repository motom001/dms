/**
 * Anmeldeart in der Werkbank (#2200): der Hinweis passt zum Ablauf, „Passwort abschalten“ ist nie eine Überschrift ohne
 * Aktion, und die Texte nennen den neuen Platz.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { abschaltenZeigen, anmeldeartHinweis } from '../src/werkbank/anmeldeart-wahl';

const texte = (sprache: string, datei: string) =>
  JSON.parse(readFileSync(new URL(`../../shared/src/sprachen/${sprache}/${datei}.json`, import.meta.url), 'utf8')) as Record<
    string,
    string
  >;

describe('Anmeldeart (#2200)', () => {
  it('sagt beim Lockern aus „E-Mail-Adresse und Passwort“, dass einmal nach dem Passwort gefragt wird', () => {
    assert.equal(anmeldeartHinweis(true, 'voll'), 'werkbank.anmeldeart.lockern');
    assert.equal(anmeldeartHinweis(true, 'passwort'), 'profil.anmeldung.fuer-alle');
    assert.equal(anmeldeartHinweis(false, 'voll'), 'profil.anmeldung.nur-verwaltung');
    assert.match(texte('de', 'werkbank/einstellungen')['anmeldeart.lockern'], /fragt einmal nach deinem Passwort/);
    assert.match(texte('en', 'werkbank/einstellungen')['anmeldeart.lockern'], /asks for your password once/);
  });

  it('zeigt „Passwort abschalten“ nur mit Knopf, sonst einen leisen Satz', () => {
    assert.equal(abschaltenZeigen(true, 1), 'knopf');
    assert.equal(abschaltenZeigen(true, 3), 'mehrere');
    assert.equal(abschaltenZeigen(false, 1), null);
    for (const sprache of ['de', 'en']) assert.equal(texte(sprache, 'profil')['anmeldung.abschalten.titel'], undefined);
  });

  it('nennt in Einrichtung und Mein Konto die Werkbank als Ort zum Ändern', () => {
    assert.match(texte('de', 'einrichtung')['konto.schutzart.spaeter'], /Werkbank/);
    assert.match(texte('en', 'einrichtung')['konto.schutzart.spaeter'], /Workbench/i);
    assert.ok(texte('de', 'profil')['anmeldung.aendern-werkbank-link']);
    assert.ok(texte('en', 'profil')['anmeldung.aendern-werkbank-link']);
  });
});
