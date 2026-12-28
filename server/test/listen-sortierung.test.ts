/** Voreingestellte Sortierung einer Trefferliste (#2649): Bereinigen, Reihenfolge der Seiten, Ansichten, Paketformat und Update. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bereinigeSortierung, standardliste, type Feld, type Mappentyp, type Sortierung } from '../../shared/src/model';
import { spaltenDerSicht } from '../../shared/src/sichten';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { zipPuffer } from '../src/formate/zip';
import { Fachfehler } from '../src/grundlagen/fehler';
import { liesPaket, liesZip, Paketverwaltung } from '../src/pakete/verwaltung/index';
import type { Repo } from '../src/repo';
import { speicherRepo } from '../src/repo/speicher';
import { eigeneDatenbank } from './hilfe-db';

const HAUSHALT_ID = '00000000-0000-4000-8000-000000000002';
const ICH = { id: '00000000-0000-4000-8000-0000000000ac', email: 'admin@example.org' };
const ADMIN = { id: ICH.id, rolle: 'admin' };
const ab = (spalte: string): Sortierung => ({ spalte, absteigend: true });
const auf = (spalte: string): Sortierung => ({ spalte, absteigend: false });

const FELDER: Feld[] = [
  { key: 'name', label: 'Name', typ: 'text' },
  { key: 'beginn', label: 'Beginn', typ: 'datum' },
  { key: 'betrag', label: 'Betrag', typ: 'zahl' },
  { key: 'notiz', label: 'Notiz', typ: 'langtext' },
  { key: 'pw', label: 'Kennwort', typ: 'passwort' },
];

describe('Sortierung einer Trefferliste bereinigen (#2649)', () => {
  it('höchstens zwei Schritte, jede Spalte einmal, nur Sortierbares', () => {
    assert.deepEqual(bereinigeSortierung([ab('beginn'), auf('name'), auf('betrag')], FELDER), [ab('beginn'), auf('name')]);
    assert.deepEqual(bereinigeSortierung([ab('beginn'), auf('beginn')], FELDER), [ab('beginn')]);
    assert.deepEqual(bereinigeSortierung([ab('notiz'), ab('pw'), ab('gibtsnicht'), ab('_geaendert')], FELDER), [ab('_geaendert')]);
    assert.deepEqual(bereinigeSortierung([{ spalte: 'name' }], FELDER), [auf('name')], 'ohne Richtung: aufsteigend');
  });
  it('nichts, Unsinn und „nach Titel aufsteigend“ sind keine Angabe', () => {
    for (const x of [undefined, null, [], 'name', [null, 3], [auf('_titel')]]) assert.deepEqual(bereinigeSortierung(x, FELDER), []);
  });
});

async function repo(pg: boolean): Promise<Repo> {
  if (!pg) return speicherRepo();
  const { pgRepo } = await import('../src/repo/pg');
  const sql = (await eigeneDatenbank('listensortierung', { jeTest: true })).sql;
  await sql`INSERT INTO haushalte (id, name) VALUES (${HAUSHALT_ID}, 'Test') ON CONFLICT DO NOTHING`;
  await sql`INSERT INTO benutzer (id, haushalt_id, email, name, rolle) VALUES (${ICH.id}, ${HAUSHALT_ID}, ${ICH.email}, 'Admin', 'admin') ON CONFLICT DO NOTHING`;
  return pgRepo(sql, HAUSHALT_ID) as never;
}

for (const pg of [false, true])
  describe(
    `Liste nach der Voreinstellung (#2649)${pg ? ' – PostgreSQL' : ''}`,
    { skip: pg && !process.env.TEST_DATABASE_URL ? 'TEST_DATABASE_URL nicht gesetzt' : false },
    () => {
      async function aufbau(sortierung?: Sortierung[]) {
        const d = new Dienst(await repo(pg), speicherDateien(), { einstellungen: speicherEinstellungen() });
        const liste = (s?: Sortierung[]) => [
          { key: 'standard', name: 'Standard', standard: true, spalten: ['name'], ...(s ? { sortierung: s } : {}) },
          { key: 'betrag', name: 'Nach Betrag', spalten: ['name'], sortierung: [ab('betrag')] },
        ];
        const typ = await d.mappentypen.legeTypAn({
          name: 'Wartung',
          titelVorlage: '{name}',
          felder: FELDER,
          trefferlisten: liste(sortierung),
        });
        const m = (name: string, beginn: string | null, betrag: number) =>
          d.mappen.legeMappeAn({ typId: typ.id, werte: { name, ...(beginn ? { beginn } : {}), betrag } }, pg ? ICH.id : undefined);
        await m('C', '2026-05-01', 1);
        await m('A', '2026-05-01', 2);
        await m('D', '2026-09-01', 3);
        await m('B', null, 4);
        await m('E', '2026-01-01', 5);
        const namen = async (q: Record<string, unknown>) =>
          (await d.sichten.seite(ADMIN, q)).mappen.map((x) => String(x.werte.name)).join('');
        return { d, typ, namen, liste };
      }

      it('ohne Angabe nach Titel, mit Angabe nach beiden Schritten, leere zuletzt; Blätter schließen aneinander an', async () => {
        const ohne = await aufbau();
        assert.equal(await ohne.namen({ sicht: ohne.typ.id }), 'ABCDE');
        const x = await aufbau([ab('beginn'), auf('name')]);
        assert.deepEqual(standardliste(x.typ).sortierung, [ab('beginn'), auf('name')]);
        assert.equal(await x.namen({ sicht: x.typ.id }), 'DACEB');
        assert.equal(
          (await x.namen({ sicht: x.typ.id, anzahl: 2 })) +
            (await x.namen({ sicht: x.typ.id, von: 2, anzahl: 2 })) +
            (await x.namen({ sicht: x.typ.id, von: 4, anzahl: 2 })),
          'DACEB',
        );
        await x.d.mappentypen.aendereTyp(x.typ.id, { ...x.typ, trefferlisten: x.liste([ab('beginn'), ab('name')]) });
        assert.equal(await x.namen({ sicht: x.typ.id }), 'DCAEB', 'zweiter Schritt umgekehrt');
      });

      it('eigene Sortierung geht vor, auch „nach Titel“', async () => {
        const x = await aufbau([ab('beginn')]);
        assert.equal(await x.namen({ sicht: x.typ.id, sortierung: '_titel' }), 'ABCDE');
        assert.equal(await x.namen({ sicht: x.typ.id, sortierung: 'betrag', absteigend: 'true' }), 'EBDAC');
        assert.equal(await x.namen({ sicht: x.typ.id, sortierung: 'gibtsnicht' }), 'DACEB', 'ungültige Spalte: Voreinstellung');
      });

      it('eine Ansicht nimmt die Sortierung ihrer Trefferliste; Auswahllisten bleiben nach Titel', async () => {
        const x = await aufbau([ab('beginn')]);
        const s = await x.d.sichtenVerwaltung.legeSichtAn({ name: 'Teuer', typen: [x.typ.id], bedingungen: [], trefferliste: 'betrag' });
        assert.equal(await x.namen({ sicht: s.id }), 'EBDAC');
        const t = await x.d.sichtenVerwaltung.legeSichtAn({ name: 'Alle', typen: [x.typ.id], bedingungen: [] });
        assert.equal(await x.namen({ sicht: t.id }), 'DACEB');
        assert.equal(await x.namen({ sicht: `typ:${x.typ.id}` }), 'ABCDE');
      });

      it('fällt das Feld weg, fällt die Sortierung weg; ohne Angabe beim Speichern bleibt sie', async () => {
        const x = await aufbau([ab('beginn')]);
        const alt = await x.d.mappentypen.aendereTyp(x.typ.id, {
          ...x.typ,
          trefferlisten: x.typ.trefferlisten!.map(({ sortierung: _, ...l }) => l),
        });
        assert.deepEqual(standardliste(alt).sortierung, [ab('beginn')], 'älteres Programm ohne die Angabe löscht sie nicht');
        const leer = await x.d.mappentypen.aendereTyp(x.typ.id, { ...alt, trefferlisten: x.liste([]) });
        assert.equal(standardliste(leer).sortierung, undefined, 'leere Angabe entfernt sie');
        await x.d.mappentypen.aendereTyp(x.typ.id, { ...leer, trefferlisten: x.liste([ab('beginn')]) });
        const weg = await x.d.mappentypen.aendereTyp(x.typ.id, { ...leer, felder: FELDER.filter((f) => f.key !== 'beginn') });
        assert.equal(standardliste(weg).sortierung, undefined);
        assert.equal(await x.namen({ sicht: x.typ.id }), 'ABCDE');
      });
    },
  );

describe('Ansicht mit mehreren Mappentypen (#2649)', () => {
  const typ = (id: string, sortierung?: Sortierung[]) =>
    ({
      id,
      name: id,
      felder: FELDER,
      trefferlisten: [{ key: 'standard', name: 'Standard', standard: true, spalten: ['name'], ...(sortierung ? { sortierung } : {}) }],
    }) as unknown as Mappentyp;
  it('nur, wenn alle dieselbe Sortierung nach Titel, Anlage oder Änderung haben', () => {
    const neueste = [ab('_geaendert')];
    assert.deepEqual(spaltenDerSicht([typ('a', neueste), typ('b', neueste)]).sortierung, neueste);
    assert.equal(spaltenDerSicht([typ('a', neueste), typ('b')]).sortierung, undefined);
    assert.equal(spaltenDerSicht([typ('a', [ab('beginn')]), typ('b', [ab('beginn')])]).sortierung, undefined, 'Felder: je Typ eigene');
  });
});

describe('Paket mit Sortierung (#2649)', () => {
  const paket = (version: string, sortierung = '') =>
    zipPuffer(
      Object.entries({
        'manifest.yaml': `schema: 1\nid: wartungen\nname: Wartungen\nversion: ${version}\nbeschreibung: Test.\nautor: { name: Lena Becker, github: lena-beispiel }\nlizenz: MIT\ndms: ">=0.230.0"\nherausgeber: org.example\ninhalt:\n  mappentypen: inhalt/mappentypen.yaml\n`,
        'inhalt/mappentypen.yaml': [
          '- schluessel: wartung',
          '  name: Wartung',
          '  titelVorlage: "{name}"',
          '  felder:',
          '    - { key: name, label: Name, typ: text }',
          '    - { key: beginn, label: Beginn, typ: datum }',
          '    - { key: notiz, label: Notiz, typ: langtext }',
          '  register:',
          '    - { key: allgemein, name: Allgemein, art: felder, felder: [name, beginn, notiz] }',
          '  trefferliste: [name, beginn]',
          sortierung,
          '',
        ].join('\n'),
      }).map(([name, inhalt]) => ({ name, daten: Buffer.from(inhalt) })),
      new Date('2026-01-01T12:00:00Z'),
    );
  const NEUESTE = '  sortierung: [{ spalte: beginn, absteigend: true }, { spalte: name }]';

  async function aufbau() {
    const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
    const p = new Paketverwaltung(d, {
      version: () => '0.358.0',
      katalogUrl: 'https://katalog.test/katalog.json',
      abruf: async () => {
        throw new Error('ohne Netz');
      },
      dienstkonto: async () => '00000000-0000-4000-8000-0000000000de',
    });
    const installiere = async (z: Buffer) => {
      const { upload, vorschau } = await p.hochladen(z, ICH);
      await p.installiere({ upload, bestaetigt: true }, ICH);
      return vorschau.typen[0];
    };
    const typ = async () => (await d.mappentypen.listeTypen()).find((x) => x.schluessel === 'wartungen:wartung')!;
    const stelle = async (sortierung: Sortierung[]) => {
      const t = await typ();
      return d.mappentypen.aendereTyp(t.id, { ...t, trefferlisten: t.trefferlisten!.map((l) => ({ ...l, sortierung })) });
    };
    return { installiere, typ, stelle, jetzt: async () => standardliste(await typ()).sortierung };
  }

  it('liest und prüft die Angabe', () => {
    assert.deepEqual(liesPaket(liesZip(paket('1.0.0', NEUESTE))).typen[0].sortierung, [ab('beginn'), auf('name')]);
    assert.equal(liesPaket(liesZip(paket('1.0.0'))).typen[0].sortierung, undefined);
    const grund = (angabe: string, re: RegExp) =>
      assert.throws(
        () => liesPaket(liesZip(paket('1.0.0', `  sortierung: ${angabe}`))),
        (e: unknown) => e instanceof Fachfehler && ((e.details as { gruende?: string[] })?.gruende ?? []).some((g) => re.test(g)),
        angabe,
      );
    grund('beginn', /höchstens 2/);
    grund('[{ spalte: name }, { spalte: beginn }, { spalte: _titel }]', /höchstens 2/);
    grund('[{ spalte: notiz }]', /„notiz“ lässt sich nicht sortieren/);
    grund('[{ spalte: gibtsnicht }]', /„gibtsnicht“/);
    grund('[{ spalte: name, absteigend: ja }]', /true oder false/);
  });

  it('kommt beim Installieren mit; Spalten bleiben', async () => {
    const x = await aufbau();
    await x.installiere(paket('1.0.0', NEUESTE));
    assert.deepEqual(await x.jetzt(), [ab('beginn'), auf('name')]);
    assert.deepEqual(standardliste(await x.typ()).spalten, ['name', 'beginn']);
  });

  it('ein Update setzt sie, solange niemand sie geändert hat – auch zweimal hintereinander', async () => {
    const x = await aufbau();
    await x.installiere(paket('1.0.0'));
    assert.equal((await x.installiere(paket('1.1.0', NEUESTE))).sortierung, true, 'die Vorschau nennt es');
    assert.deepEqual(await x.jetzt(), [ab('beginn'), auf('name')]);
    await x.installiere(paket('1.2.0', '  sortierung: [{ spalte: name, absteigend: true }]'));
    assert.deepEqual(await x.jetzt(), [ab('name')]);
  });

  it('eine eigene oder geleerte Einstellung bleibt beim Update', async () => {
    const x = await aufbau();
    await x.installiere(paket('1.0.0', NEUESTE));
    await x.stelle([auf('beginn')]);
    assert.equal((await x.installiere(paket('1.1.0', '  sortierung: [{ spalte: name, absteigend: true }]'))).sortierung, undefined);
    assert.deepEqual(await x.jetzt(), [auf('beginn')]);
    await x.stelle([]);
    await x.installiere(paket('1.2.0', NEUESTE));
    assert.equal(await x.jetzt(), undefined);
  });
});
