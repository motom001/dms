/** Abgleich „steht im Dokument“ (#1717): Werte der verknüpften Mappe im Text, Eingaben und Prüfung am Mappentyp. */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { abgleichProbleme, abgleichWerte, bereinigeDokumentabgleich, gleicheMitDokumentAb } from '../src/dokumentabgleich';
import type { Feld } from '../src/model';

const ABE = 'Allgemeine Betriebserlaubnis – gilt für Fahrzeuge mit Typgenehmigung e1 2007/46 0123 und HSN/TSN 0005/ABC.';

describe('gleicheMitDokumentAb', () => {
  it('findet Werte ohne Leerzeichen, *, / und Bindestriche', () => {
    assert.equal(gleicheMitDokumentAb('HSN 0005 TSN ABC', ['0005/ABC']).ergebnis, 'gefunden');
    assert.equal(gleicheMitDokumentAb('HSN 0005 TSN ABCD', ['0005/ABC']).ergebnis, 'nichtGefunden');
    assert.deepEqual(gleicheMitDokumentAb(ABE, ['e1*2007/46*0123*05', 'e1*2007/46*0123']), {
      ergebnis: 'gefunden',
      wert: 'e1*2007/46*0123',
    });
    assert.equal(gleicheMitDokumentAb(ABE, ['0005-ABC']).ergebnis, 'gefunden');
  });
  it('nicht gefunden heißt: selbst prüfen; ohne brauchbare Werte: nicht geprüft', () => {
    assert.equal(gleicheMitDokumentAb(ABE, ['e9*2007/46*0412*05']).ergebnis, 'nichtGefunden');
    assert.equal(gleicheMitDokumentAb(ABE, ['e1', '']).ergebnis, 'nichtGeprueft');
    assert.equal(gleicheMitDokumentAb(ABE, []).ergebnis, 'nichtGeprueft');
  });
});

describe('Angabe am Feld', () => {
  it('bereinigt Eingaben', () => {
    assert.deepEqual(bereinigeDokumentabgleich({ verweis: 'fahrzeug', felder: 'typgenehmigung' }), {
      verweis: 'fahrzeug',
      felder: ['typgenehmigung'],
    });
    assert.deepEqual(bereinigeDokumentabgleich({ verweis: 'fahrzeug', felder: ['a', 'a'], werte: ['ja', 'nein', 'offen'] }), {
      verweis: 'fahrzeug',
      felder: ['a'],
      werte: ['ja', 'nein', 'offen'],
    });
    assert.equal(bereinigeDokumentabgleich({ verweis: 'Fahrzeug!', felder: ['a'] }), undefined);
    assert.equal(bereinigeDokumentabgleich({ verweis: 'fahrzeug', felder: [] }), undefined);
  });
  const passt: Feld = {
    key: 'passt',
    label: 'Passt zum Fahrzeug',
    typ: 'auswahl',
    optionen: ['gefunden', 'nicht gefunden', 'nicht geprüft'],
    abgleich: { verweis: 'fahrzeug', felder: ['typgenehmigung'] },
  };
  const fahrzeug: Feld = { key: 'fahrzeug', label: 'Fahrzeug', typ: 'referenz', zielTypen: ['typ-fahrzeug'] };
  const zielFelder: Feld[] = [{ key: 'typgenehmigung', label: 'Typgenehmigung', typ: 'text' }];
  it('nimmt die ersten drei Optionen, wenn werte fehlt', () => {
    assert.deepEqual(abgleichWerte(passt), { gefunden: 'gefunden', nichtGefunden: 'nicht gefunden', nichtGeprueft: 'nicht geprüft' });
  });
  it('prüft Feldart, Optionen, Verweis und Felder des Ziels', () => {
    assert.deepEqual(
      abgleichProbleme([passt, fahrzeug], passt, () => zielFelder),
      [],
    );
    assert.equal(abgleichProbleme([passt], passt, () => zielFelder).length, 1);
    assert.equal(abgleichProbleme([passt, fahrzeug], { ...passt, optionen: ['ja', 'nein'] }, () => zielFelder).length, 1);
    assert.equal(
      abgleichProbleme([passt, fahrzeug], { ...passt, abgleich: { verweis: 'fahrzeug', felder: ['fin'] } }, () => zielFelder).length,
      1,
    );
  });
});
