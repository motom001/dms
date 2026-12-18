/**
 * Beiblätter (#2188): Seiten wie AGB oder Erläuterungen liefern nur, was der Rest nicht hat – und dann „unsicher“, mit
 * der Seite. Texte erfunden („Prüfdienst Muster“, „Versicherung Muster AG“).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { beiblaetter, ohneBeiblaetter, seiteVon, vorschlaegeAus } from '../src/erkennung';
import type { Feld, Mappentyp } from '../src/model';

const BRIEF = `Prüfdienst Muster · Musterstraße 1 · 12345 Musterstadt
Prüfbericht Nr. 4711
Datum: 14.01.2026
Ergebnis: ohne festgestellte Mängel`;
const AGB = `Allgemeine Geschäftsbedingungen
§ 1 Geltung  § 2 Leistungen  § 3 Sicherheitsprüfung
Art der Untersuchung: Sicherheitsprüfung nach § 29 StVZO
§ 4 Haftung
Stand: 01/2026`;
const RECHTSBEHELF = `Rechtsbehelfsbelehrung
Gegen diesen Bescheid kann innerhalb eines Monats Widerspruch erhoben werden (§ 70 VwGO, § 84 SGG, § 355 AO).`;

const feld = (key: string, label: string, typ: Feld['typ'], x: Partial<Feld> = {}): Feld => ({ key, label, typ, ...x });
const HU: Pick<Mappentyp, 'felder'> = {
  felder: [
    feld('geprueft_am', 'Geprüft am', 'datum', { erkennung: {} }),
    feld('art', 'Art der Untersuchung', 'auswahl', {
      optionen: ['Hauptuntersuchung', 'Sicherheitsprüfung'],
      erkennung: { art: 'auswahl', woerter: { vor: ['Art der Untersuchung'] } },
    }),
  ],
};

describe('Beiblätter (#2188)', () => {
  it('erkennt AGB auf Seite 2, nie die erste Seite und nie eine Rechtsbehelfsbelehrung', () => {
    assert.deepEqual(beiblaetter(`${BRIEF}\f${AGB}`), [{ seite: 2, grund: 'Allgemeine Geschäftsbedingungen' }]);
    assert.deepEqual(beiblaetter(AGB), []);
    assert.deepEqual(beiblaetter(`${AGB}\f${BRIEF}`), []);
    assert.deepEqual(beiblaetter(`${BRIEF}\f${RECHTSBEHELF}`), []);
    assert.deepEqual(beiblaetter(`${BRIEF}\fSeite 2\nIhr Fahrzeug ist verkehrssicher.`), []);
  });

  it('ohne Beiblätter bleiben die Seitenzahlen; die Seite einer Fundstelle', () => {
    const text = `${BRIEF}\f${AGB}\fSeite 3`;
    const ohne = ohneBeiblaetter(text, beiblaetter(text));
    assert.equal(ohne.split('\f').length, 3);
    assert.ok(!ohne.includes('Sicherheitsprüfung'));
    assert.equal(seiteVon(text, '… Seite 3'), 3);
    assert.equal(seiteVon(text, 'Stand: 01/2026'), 2);
  });

  it('ein Wert, der nur auf dem Beiblatt steht, ist unsicher und nennt die Seite; Seite 1 geht vor', () => {
    const v = vorschlaegeAus(HU, `${BRIEF}\f${AGB}`);
    assert.equal(v.geprueft_am?.wert, '2026-01-14');
    assert.notEqual(v.geprueft_am?.sicherheit, 'niedrig');
    assert.equal(v.art?.wert, 'Sicherheitsprüfung');
    assert.equal(v.art?.sicherheit, 'niedrig');
    assert.match(v.art?.hinweis ?? '', /2/);
    // Steht es auf Seite 1, gilt Seite 1.
    const w = vorschlaegeAus(HU, `${BRIEF}\nArt der Untersuchung: Hauptuntersuchung\f${AGB}`);
    assert.equal(w.art?.wert, 'Hauptuntersuchung');
    assert.equal(w.art?.hinweis, undefined);
  });
});
