/**
 * Abgleich „steht im Dokument“ (#1717) beim Ausfüllen aus dem Dokument: Werte der verknüpften Mappe im Text – nur mit
 * den Rechten der Person, gefunden sicher, sonst unsicher. Daten erfunden (Demo-Fahrzeug).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { speicherRepo } from '../src/repo/speicher';
import { genutzteFunktionen, mindestversion } from '../src/pakete/erstellung/index';
import { DMS_KENNUNG_AB } from '../../shared/src/erkennung/kennung';

async function aufbau() {
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
  const fahrzeug = await d.mappentypen.legeTypAn({
    name: 'Fahrzeug',
    titelVorlage: '{kennzeichen}',
    felder: [
      { key: 'kennzeichen', label: 'Kennzeichen', typ: 'text' },
      { key: 'typgenehmigung', label: 'Typgenehmigung', typ: 'text' },
      { key: 'hsn_tsn', label: 'HSN/TSN', typ: 'text' },
    ],
  });
  const abe = await d.mappentypen.legeTypAn({
    name: 'Betriebserlaubnis',
    felder: [
      { key: 'titel', label: 'Titel', typ: 'text' },
      { key: 'fahrzeug', label: 'Fahrzeug', typ: 'referenz', zielTypen: [fahrzeug.id] },
      {
        key: 'passt',
        label: 'Passt zum Fahrzeug',
        typ: 'auswahl',
        optionen: ['ja', 'nein', 'offen'],
        abgleich: { verweis: 'fahrzeug', felder: ['typgenehmigung', 'hsn_tsn'], werte: ['ja', 'nein', 'offen'] },
      },
    ],
  });
  const auto = await d.mappen.legeMappeAn({
    typId: fahrzeug.id,
    werte: { kennzeichen: 'AF-MW 714', typgenehmigung: 'e9*2007/46*0412*05', hsn_tsn: '9911/KCA' },
  });
  return { d, fahrzeug, abe, auto };
}

describe('Abgleich „steht im Dokument“ (#1717)', () => {
  it('gefunden ist sicher, nicht gefunden unsicher, ohne Fahrzeug nicht geprüft', async () => {
    const { d, abe, auto } = await aufbau();
    const m = await d.mappen.legeMappeAn({ typId: abe.id, werte: { titel: 'Felgen', fahrzeug: auto.id } });
    const ja = await d.erkennung.fuerTyp(abe.id, { text: 'Gutachten Felgen\nfür Typgenehmigung e9 2007/46 0412', mappe: m.id });
    assert.equal(ja.vorschlaege.passt?.wert, 'nein', 'nur ein Teil der Typgenehmigung zählt nicht');
    const voll = await d.erkennung.fuerTyp(abe.id, { text: 'Gutachten Felgen\nVerwendungsbereich: HSN 9911 TSN KCA', mappe: m.id });
    assert.equal(voll.vorschlaege.passt?.wert, 'ja');
    assert.equal(voll.vorschlaege.passt?.sicherheit, 'hoch');
    assert.match(voll.vorschlaege.passt?.fundstelle ?? '', /AF-MW 714/);
    const nein = await d.erkennung.fuerTyp(abe.id, { text: 'Gutachten Felgen\nTypgenehmigung e1*2001/116*0042', mappe: m.id });
    assert.equal(nein.vorschlaege.passt?.wert, 'nein');
    assert.equal(nein.vorschlaege.passt?.sicherheit, 'niedrig');
    const ohne = await d.erkennung.fuerTyp(abe.id, { text: 'Gutachten Felgen\nTypgenehmigung e9*2007/46*0412*05' });
    assert.equal(ohne.vorschlaege.passt?.wert, 'offen');
  });
  it('der Mappentyp prüft Verweis und Felder', async () => {
    const { d, fahrzeug } = await aufbau();
    await assert.rejects(
      d.mappentypen.legeTypAn({
        name: 'Schief',
        felder: [
          { key: 'fahrzeug', label: 'Fahrzeug', typ: 'referenz', zielTypen: [fahrzeug.id] },
          {
            key: 'passt',
            label: 'Passt',
            typ: 'auswahl',
            optionen: ['ja', 'nein', 'offen'],
            abgleich: { verweis: 'fahrzeug', felder: ['fin'] },
          },
        ],
      }),
    );
  });
});

describe('Paket erstellen (#1717)', () => {
  it('Feldkennung oder Abgleich heben die Mindestversion', () => {
    const typ = (f: Record<string, unknown>) => ({ felder: [{ key: 'x', label: 'X', typ: 'text', ...f }] }) as never;
    const x = { dmsVerweise: false, beispielVerweise: false, dokumente: 0, fremdeTypen: false, wortlisten: 0, automatisierungen: 0 };
    assert.ok(genutzteFunktionen({ ...x, paketTypen: [typ({ erkennung: { kennung: ['K'] } })] }).includes('kennung'));
    assert.ok(genutzteFunktionen({ ...x, paketTypen: [typ({ abgleich: { verweis: 'fahrzeug', felder: ['fin'] } })] }).includes('kennung'));
    assert.ok(!genutzteFunktionen({ ...x, paketTypen: [typ({ erkennung: { art: 'nummer' } })] }).includes('kennung'));
    assert.equal(mindestversion(['kennung']).version, DMS_KENNUNG_AB);
  });
});
