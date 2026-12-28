/** Felder je nach Mappe anders (#2655): Name, Hilfetext, Platz oben und Pflicht unter einer Bedingung. Beispiele erfunden. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { feldRegeln, mitFeldRegeln } from '../src/abweichungen';
import { abweichungenEingabeFehler, bereinigeAbweichungen } from '../src/abweichungen-eingabe';
import { anzeigeProblemeVon, anzeigestand, pruefeMitAnzeige, typBeiWerten } from '../src/anzeige';
import { feldLabel } from '../src/beschriftung';
import type { Anzeigeregel, Feld, Feldabweichung, Mappentyp } from '../src/model';

const beiMiete: Anzeigeregel = {
  modus: 'alle',
  bedingungen: [{ art: 'feld', bedingung: { art: 'feld', feld: 'art', op: 'einerVon', wert: { art: 'fest', wert: ['Miete'] } } }],
};
const feld = (key: string, x: Partial<Feld> = {}): Feld => ({ key, label: key, typ: 'text', ...x });
const typ = (abweichungen: Record<string, Array<Omit<Feldabweichung, 'wenn'>>>): Mappentyp =>
  ({
    id: 't',
    name: 'Vertrag',
    felder: [
      feld('name'),
      feld('art', { typ: 'auswahl', optionen: ['Miete', 'Strom'] }),
      feld('kunde', { label: 'Kunde', beschriftungen: { en: { label: 'Customer', hilfe: 'Who buys' } } }),
      feld('betrifft', { label: 'Betrifft' }),
      feld('notiz'),
    ].map((f) => ({ ...f, ...(abweichungen[f.key] ? { abweichungen: abweichungen[f.key].map((a) => ({ wenn: beiMiete, ...a })) } : {}) })),
    register: [
      {
        key: 'a',
        name: 'A',
        art: 'felder',
        felder: ['name', 'art', 'kunde', 'betrifft', 'notiz'],
        abschnitte: [{ vor: 'kunde', titel: 'Mehr', eingeklappt: true }],
      },
    ],
  }) as unknown as Mappentyp;
const ctx = { typVon: () => undefined, doppelt: () => undefined };

describe('Abweichungen am Feld (#2655)', () => {
  it('Name und Platz nur, wenn die Bedingung zutrifft; sonst derselbe Typ', () => {
    const t = typ({
      kunde: [{ label: 'Mieter', oben: 2, beschriftungen: { en: { label: 'Tenant' } } }],
      betrifft: [{ label: 'Wohnung', oben: 1 }],
    });
    assert.equal(typBeiWerten(t, { art: 'Strom' }), t);
    const m = typBeiWerten(t, { art: 'Miete' });
    assert.deepEqual(
      m.felder.map((f) => f.key),
      ['betrifft', 'kunde', 'name', 'art', 'notiz'],
    );
    // Der eingeklappte Abschnitt begann mit „kunde“ und beginnt jetzt beim nächsten Feld, das dort bleibt.
    assert.deepEqual(m.register[0].abschnitte, [{ vor: 'notiz', titel: 'Mehr', eingeklappt: true }]);
    const kunde = m.felder.find((f) => f.key === 'kunde')!;
    assert.equal(kunde.label, 'Mieter');
    assert.deepEqual(kunde.beschriftungen, { en: { label: 'Tenant', hilfe: 'Who buys' } });
    // Ohne eigene Übersetzung gilt der andere Name, nie der allgemeine der Sprache.
    const ohne = typBeiWerten(typ({ kunde: [{ label: 'Mieter' }] }), { art: 'Miete' }).felder.find((f) => f.key === 'kunde')!;
    assert.deepEqual(ohne.beschriftungen, { en: { hilfe: 'Who buys' } });
    assert.equal(feldLabel(t.felder[2]), 'Kunde', 'der Typ selbst bleibt');
    // Zweimal angewendet bleibt es gleich.
    assert.deepEqual(typBeiWerten(m, { art: 'Miete' }), m);
  });

  it('ein Abschnitt ohne übriges Feld fällt weg; Felder aus einem ausgeblendeten Abschnitt sind oben zu sehen', () => {
    const t = typ({ kunde: [{ oben: 1 }], betrifft: [{ oben: 2 }], notiz: [{ oben: 3 }] });
    assert.deepEqual(typBeiWerten(t, { art: 'Miete' }).register[0].abschnitte, []);
    const zu = typ({ kunde: [{ oben: 1 }] });
    zu.register[0].abschnitte![0].anzeigen = { modus: 'alle', bedingungen: [{ art: 'merkmal', merkmal: 'beruflich' }] };
    assert.deepEqual([...anzeigestand(typBeiWerten(zu, { art: 'Miete' }), { art: 'Miete' }).verborgen], ['betrifft', 'notiz']);
  });

  it('Pflicht nur unter der Bedingung – gleich in Oberfläche und Server; nie an ausgeblendeten Feldern', () => {
    const t = typ({ kunde: [{ pflicht: true }] });
    assert.deepEqual(Object.keys(pruefeMitAnzeige(t, { art: 'Miete' }, ctx).felder), ['kunde']);
    assert.deepEqual(Object.keys(pruefeMitAnzeige(t, { art: 'Miete', kunde: 'Muster' }, ctx).felder), []);
    assert.deepEqual(Object.keys(pruefeMitAnzeige(t, { art: 'Strom' }, ctx).felder), []);
    t.felder[2].ausgeblendet = true;
    assert.deepEqual(Object.keys(pruefeMitAnzeige(t, { art: 'Miete' }, ctx).felder), []);
  });

  it('verbergen: nicht zu sehen, nicht Pflicht und nicht oben; ein Wert bleibt gemeldet', () => {
    const t = typ({ kunde: [{ verbergen: true, oben: 1 }] });
    t.felder[2].pflicht = true;
    assert.deepEqual([...anzeigestand(typBeiWerten(t, { art: 'Miete' }), { art: 'Miete' }).verborgen], ['kunde']);
    assert.deepEqual([...anzeigestand(typBeiWerten(t, { art: 'Strom' }), { art: 'Strom' }).verborgen], []);
    assert.deepEqual(Object.keys(pruefeMitAnzeige(t, { art: 'Miete' }, ctx).felder), []);
    assert.deepEqual(Object.keys(pruefeMitAnzeige(t, { art: 'Strom' }, ctx).felder), ['kunde']);
    assert.deepEqual(bereinigeAbweichungen([{ wenn: beiMiete, verbergen: true }]), [{ wenn: beiMiete, verbergen: true }]);
  });

  it('mehrere treffen zu: je Angabe die erste; eine Regel ohne gültige Bedingung trifft nie zu', () => {
    const t = typ({ kunde: [{ label: 'Mieter' }, { label: 'Bewohner', hilfe: 'Wer dort wohnt' }] });
    const k = typBeiWerten(t, { art: 'Miete' }).felder.find((f) => f.key === 'kunde')!;
    assert.deepEqual([k.label, k.hilfe], ['Mieter', 'Wer dort wohnt']);
    t.felder[2].abweichungen = [
      { wenn: { modus: 'alle', bedingungen: [{ art: 'feld', bedingung: { art: 'feld', feld: 'weg', op: 'leer' } }] }, label: 'X' },
    ];
    assert.equal(typBeiWerten(t, {}), t);
    assert.deepEqual(Object.keys(anzeigeProblemeVon(t)), ['feld:kunde'], 'der Editor meldet sie');
  });

  it('Eingabe: Leeres fällt weg, Pakete bekommen dafür einen Fehler', () => {
    assert.equal(bereinigeAbweichungen([{ wenn: beiMiete }, { label: 'X' }, { wenn: { bedingungen: [] }, label: 'X' }]), undefined);
    assert.deepEqual(
      bereinigeAbweichungen([
        { wenn: beiMiete, label: ' Mieter ', oben: 99, pflicht: 'ja', beschriftungen: { en: { label: 'Tenant', hilfe: 'x' } } },
      ]),
      [{ wenn: beiMiete, label: 'Mieter', beschriftungen: { en: { label: 'Tenant' } } }],
    );
    assert.deepEqual(abweichungenEingabeFehler([{ wenn: beiMiete, label: 'Mieter' }]), []);
    assert.equal(abweichungenEingabeFehler([{ wenn: beiMiete }]).length, 1);
    assert.equal(abweichungenEingabeFehler([{ label: 'X', oben: 0 }]).length, 2);
    assert.equal(abweichungenEingabeFehler({}).length, 1);
  });

  it('Regeln eines Felds lesen und ersetzen', () => {
    const f = { anzeigen: beiMiete, abweichungen: [{ wenn: beiMiete, label: 'X' }] };
    assert.equal(feldRegeln<Anzeigeregel>(f).length, 2);
    assert.equal(
      mitFeldRegeln<Anzeigeregel, typeof f>(f, (r) => r),
      f,
    );
    const neu = mitFeldRegeln<Anzeigeregel, typeof f>(f, (r) => ({ ...r, modus: 'eine' }));
    assert.deepEqual([neu.anzeigen.modus, neu.abweichungen[0].wenn.modus, neu.abweichungen[0].label], ['eine', 'eine', 'X']);
  });
});
