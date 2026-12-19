/**
 * Passwort setzen (#2246): Jeder Grund gehört zu genau einem Feld, und er steht erst da, wenn er dastehen soll.
 * Anmeldeart (#2253): die sichere Wahl zuerst.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PASSWORT_MINDESTLAENGE } from '../../shared/src/model';
import { SCHUTZART_WAHL } from '../../shared/src/schutzart';
import { erstesFehlerfeld, passendeFelder, passwortGruende, sichtbareGruende } from '../src/passwort-pruefung';

const gut = 'Apfelbaum-Sommer-7';
const nie = new Set<never>();

describe('Passwortfelder (#2246)', () => {
  it('markiert bei falscher Wiederholung nur die Wiederholung', () => {
    assert.deepEqual(passwortGruende({ passwort: gut, wiederholung: `${gut}x` }), { wiederholung: 'ungleich' });
  });

  it('markiert bei zu kurzem Passwort nur das Passwort, wenn die Wiederholung passt', () => {
    assert.deepEqual(passwortGruende({ passwort: 'kurz', wiederholung: 'kurz' }), { passwort: 'kurz' });
    assert.equal('kurz'.length < PASSWORT_MINDESTLAENGE, true);
  });

  it('markiert einen Kennworthinweis, der das Passwort enthält, nur am Hinweis', () => {
    assert.deepEqual(passwortGruende({ passwort: gut, wiederholung: gut, hinweis: `es ist ${gut.toUpperCase()}` }), {
      hinweis: 'verraet',
    });
    assert.deepEqual(passwortGruende({ passwort: gut, wiederholung: gut, hinweis: 'der Baum im Garten' }), {});
  });

  it('schimpft nicht beim ersten Zeichen, aber beim Verlassen und sobald die Wiederholung so lang ist', () => {
    assert.deepEqual(sichtbareGruende({ passwort: 'Ap', wiederholung: '' }, nie), {});
    assert.deepEqual(sichtbareGruende({ passwort: 'Ap', wiederholung: '' }, new Set(['passwort'])), { passwort: 'kurz' });
    // Die Wiederholung ist noch kürzer als das Passwort: man tippt noch.
    assert.deepEqual(sichtbareGruende({ passwort: gut, wiederholung: 'Apf' }, nie), {});
    assert.deepEqual(sichtbareGruende({ passwort: gut, wiederholung: `${gut.slice(0, -1)}8` }, nie), { wiederholung: 'ungleich' });
    // Der Hinweis zeigt sofort, wenn er das Passwort verrät.
    assert.deepEqual(sichtbareGruende({ passwort: gut, wiederholung: '', hinweis: gut }, nie), { hinweis: 'verraet' });
  });

  it('zeigt nach „Weiter“ alle Gründe und nennt das erste Feld', () => {
    const g = sichtbareGruende({ passwort: 'kurz', wiederholung: '' }, nie, true);
    assert.deepEqual(g, { passwort: 'kurz', wiederholung: 'ungleich' });
    assert.equal(erstesFehlerfeld(g), 'passwort');
    assert.equal(erstesFehlerfeld({ hinweis: 'verraet', wiederholung: 'ungleich' }), 'wiederholung');
    assert.equal(erstesFehlerfeld({}), null);
  });

  it('gibt passenden Feldern einen Haken', () => {
    assert.deepEqual(passendeFelder({ passwort: gut, wiederholung: gut }), ['passwort', 'wiederholung']);
    assert.deepEqual(passendeFelder({ passwort: 'kurz', wiederholung: 'kurz' }), []);
    assert.deepEqual(passendeFelder({ passwort: gut, wiederholung: '' }), ['passwort']);
  });
});

describe('Anmeldeart (#2253)', () => {
  it('stellt „Mit E-Mail-Adresse und Passwort“ links vor „Nur mit Passwort“', () => {
    assert.deepEqual([...SCHUTZART_WAHL], ['voll', 'passwort']);
  });
});
