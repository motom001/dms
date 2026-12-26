/** Katalog lesen (#2514): Die Basis-App prüft ihn, Ablago führt jede Angabe unter seinem eigenen Namen weiter. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { liesKatalog } from '../src/pakete/verwaltung/index';

const VERSION = {
  version: '1.0.0',
  dms: '>=0.100.0',
  abhaengigkeiten: { basis: '^1.0.0' },
  inhalt: {
    mappentypen: [{ schluessel: 'fahrzeug', name: 'Fahrzeug', erkennbarAn: 'Fahrzeugschein: Kennzeichen' }],
    sichten: [{ schluessel: 'fahrzeuge', name: 'Fahrzeuge' }],
    beispiele: 2,
  },
  code: true,
  archiv: 'archive/probe-1.0.0.zip',
  sha256: 'a'.repeat(64),
  groesse: 4096,
  veroeffentlicht: '2026-11-01T00:00:00Z',
  quelle: 'https://example.org/quelle',
  readme: 'https://example.org/readme',
  changelog: 'https://example.org/changelog',
  ergaenzt: { paket: 'basis', gruppe: 'Mehr' },
  sprache: { kennung: 'fr', maschinell: true, geprueftVon: 'Beispielverein', ablago: '0.300.0' },
  darf: {
    netz: ['https://api.example.org'],
    adressen: [{ schluessel: 'url', name: 'Server' }],
    adressenJeBenutzer: [{ schluessel: 'kalender', name: 'Kalender' }],
    schnittstellen: ['dms:texterkennung'],
    herausgeber: 'app.ablago',
  },
  bedarf: {
    mappentypen: [{ typ: 'basis:fahrzeug', name: 'Daten abrufen', felder: ['kennzeichen'] }],
    volltext: ['text/plain'],
    umwandeln: ['image/heic'],
  },
  dienst: {
    anbieter: 'Beispiel GmbH',
    ort: 'Deutschland',
    kosten: ['freikontingent', 'einmalig', 'abo', 'nutzung'],
    kostenText: { de: '5 € im Monat' },
    preise: 'https://example.org/preise',
    datenschutz: 'https://example.org/datenschutz',
    impressum: 'https://example.org/impressum',
    serverstandort: 'nicht_genannt',
    daten: { de: 'Das Kennzeichen' },
    auftragsverarbeitung: 'nicht_noetig',
  },
};
const PAKET = {
  id: 'probe',
  name: 'Probe',
  beschreibung: 'Ein Beispielpaket',
  autor: { name: 'Beispiel', github: 'beispiel' },
  lizenz: 'Apache-2.0',
  aktuell: '1.0.0',
  versionen: [VERSION],
  symbol: 'car',
  kuerzel: 'DE',
  kategorien: ['zuhause'],
  herausgeber: 'app.ablago',
  ersetzt: ['probe_alt'],
  plaketten: {
    pflege: 'verwaist',
    verwaistSeit: '2026-11-01',
    ablago: '0.356.0',
    passt: false,
    tests: 'rot',
    geprueft: '2026-12-01T00:00:00Z',
  },
  laender: ['DE', 'AT'],
};
const KATALOG = {
  format: 1,
  erstellt: '2026-12-01T00:00:00Z',
  quelle: 'https://example.org/registry',
  pakete: [PAKET],
  empfohlen: ['probe'],
};
const mit = (version: object, paket: object = {}) =>
  liesKatalog({ ...KATALOG, pakete: [{ ...PAKET, ...paket, versionen: [{ ...VERSION, ...version }] }] }).pakete[0];

describe('Katalog lesen (#2514)', () => {
  it('jede Angabe kommt unverändert an', () => {
    assert.deepEqual(liesKatalog(KATALOG), KATALOG);
    const frei = {
      ...VERSION.dienst,
      kosten: ['kostenlos'],
      serverstandort: 'Österreich',
      auftragsverarbeitung: 'https://example.org/avv',
    };
    assert.deepEqual(mit({ dienst: frei }).versionen[0].dienst, frei);
  });

  it('was fehlt, steht auch nicht leer da', () => {
    const { version, sha256, archiv } = VERSION;
    const k = liesKatalog({ format: 1, pakete: [{ id: 'probe', versionen: [{ version, sha256, archiv }] }] });
    assert.deepEqual(Object.keys(k).sort(), ['erstellt', 'format', 'pakete', 'quelle']);
    const [p] = k.pakete;
    assert.deepEqual([p.name, p.aktuell, p.versionen[0].dms, p.versionen[0].code], ['probe', '1.0.0', '>=0.0.0', false]);
    for (const feld of ['plaketten', 'laender', 'ersetzt', 'herausgeber', 'symbol']) assert.ok(!(feld in p), feld);
    for (const feld of ['darf', 'bedarf', 'dienst', 'sprache', 'ergaenzt']) assert.ok(!(feld in p.versionen[0]), feld);
  });

  it('Ungültiges zählt als fehlend, das Paket bleibt', () => {
    const p = mit({ darf: { ...VERSION.darf, netz: [1] }, dienst: { anbieter: 'x' }, bedarf: 'alles' }, { laender: 'DE' });
    assert.deepEqual(
      [p.laender, p.versionen[0].darf, p.versionen[0].dienst, p.versionen[0].bedarf],
      [undefined, undefined, undefined, undefined],
    );
    // „Was Ablago darf“ gibt es nur bei Paketen mit Code.
    assert.equal(mit({ code: false }).versionen[0].darf, undefined);
    assert.deepEqual(mit({ darf: { netz: [], adressen: [{ schluessel: 'u', name: '' }], schnittstellen: [] } }).versionen[0].darf, {
      netz: [],
      adressen: [{ schluessel: 'u', name: 'u' }],
      schnittstellen: [],
    });
  });

  it('lehnt anderes mit Ablagos Meldungen ab', () => {
    assert.throws(() => liesKatalog(null), /^Error: Das ist kein Paketkatalog \(katalog\.json\)\.$/);
    assert.throws(() => liesKatalog({ ...KATALOG, format: 2 }), /^Error: Katalogformat 2 kennt diese Ablago-Version nicht/);
  });
});
