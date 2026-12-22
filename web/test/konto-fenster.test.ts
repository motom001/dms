/**
 * Mein Konto als Fenster über der Ablage (#2198): Unter dem Fenster steht die zuletzt besuchte Seite der Ablage – nie die
 * Adresse ohne Sicht, denn dorthin leitet die Ablage weiter und schlösse damit das Fenster.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ablageUnterKonto, merkeVorEntdecken, vorEntdecken } from '../src/profil/rueckweg';

describe('Ablage unter Mein Konto (#2198)', () => {
  it('behält eine Seite der Ablage samt Suche', () => {
    assert.equal(ablageUnterKonto('/ablage/post', true), '/ablage/post');
    assert.equal(ablageUnterKonto('/ablage/suche?typ=vertrag', true), '/ablage/suche?typ=vertrag');
  });

  it('nimmt ohne Sicht gleich die Startseite oder „Zu erledigen“', () => {
    assert.equal(ablageUnterKonto('/ablage', true), '/ablage/start');
    assert.equal(ablageUnterKonto('/ablage/', true), '/ablage/start');
    assert.equal(ablageUnterKonto('/ablage', false), '/ablage/eingang');
  });
});

describe('Zurück aus „Ablago entdecken“ (#2405)', () => {
  it('führt dorthin, wo man war – auch in die Werkbank; ohne Merker in die Ablage', () => {
    assert.equal(vorEntdecken(), '/ablage');
    merkeVorEntdecken('/werkbank/typen?bereiche');
    assert.equal(vorEntdecken(), '/werkbank/typen?bereiche');
    merkeVorEntdecken('/entdecken/post');
    assert.equal(vorEntdecken(), '/ablage', 'nie zurück in das Fenster selbst');
  });
});
