/** Melden an einer Stelle (#2494): welches Paket ein Text meint. Pakete und Beschreibungen sind erfunden, aber typisch. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { paketAusText, type PaketWorte } from '../src/anliegen';

const p = (id: string, name: string, beschreibung: string, typen: Array<[string, string?]> = []): PaketWorte => ({
  id,
  name,
  beschreibung,
  typen: typen.map(([n, e]) => ({ name: n, ...(e ? { erkennbarAn: e } : {}) })),
});
const PAKETE = [
  p('fahrzeuge', 'Fahrzeuge', 'Auto, Motorrad und Anhänger mit HU-Termin und allen Rechnungen.', [['Fahrzeug'], ['Hauptuntersuchung']]),
  p('vertraege', 'Verträge', 'Strom, Handy und Miete mit Kündigungsfrist.', [['Vertrag', 'Vertragsnummer, Kündigungsfrist']]),
  p('gesundheit', 'Gesundheit', 'Impfungen, Befunde und Rechnungen vom Arzt.', [['Impfung'], ['Befund', 'Labor, Diagnose']]),
  p('uebersetzen', 'Übersetzen', 'Übersetzt Notizen und Dokumente auf dem Gerät.'),
  p('uebersetzen.fr', 'Übersetzen – Französisch', 'Übersetzt aus dem Französischen.'),
];
const id = (text: string) => paketAusText(text, PAKETE)?.id ?? null;

describe('Paket aus eigenen Worten (#2494)', () => {
  it('findet das Paket über Beschreibung, Namen und Mappentyp, auch gebeugt und als Teil eines Worts', () => {
    assert.equal(id('Ich möchte die Papiere vom Auto ablegen'), 'fahrzeuge');
    assert.equal(id('Wohin mit den Verträgen?'), 'vertraege');
    assert.equal(id('Ich brauche etwas für den Impfpass und die Impfungen der Kinder'), 'gesundheit');
    assert.equal(id('Laborbefunde'), 'gesundheit');
  });

  it('nimmt das Hauptpaket vor seiner Ergänzung, die Ergänzung nur, wenn sie gemeint ist', () => {
    assert.equal(id('Dokumente übersetzen'), 'uebersetzen');
    assert.equal(id('Aus dem Französischen übersetzen'), 'uebersetzen.fr');
  });

  it('behauptet keinen Treffer: nichts Passendes, nur Allerweltswörter, mehrere gleich gut', () => {
    assert.equal(id('Ich sammle Briefmarken'), null);
    assert.equal(id('Ich möchte bitte alle Dokumente und Briefe in einer Mappe ablegen'), null);
    assert.equal(id('Die Schrift auf meinem Gerät ist zu klein'), null);
    assert.equal(id('Rechnungen'), null);
    assert.equal(id(''), null);
  });
});
