/**
 * Dynamische Ansicht (#2652): je Wert eines Auswahl- oder Verweisfelds, der Mappen hat, ein Eintrag mit seiner Zahl.
 * Ein Eintrag verhält sich wie eine Ansicht – Liste, Rechte, Vorbelegung –, gespeichert wird er nie.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ansichtAbschnitte } from '../../shared/src/ansichtwahl';
import type { Mappentyp } from '../../shared/src/model';
import {
  eintragId,
  eintragSicht,
  jeFelder,
  jeFeldVon,
  mitEintrag,
  ordneEintraege,
  sichtVorbelegung,
  teileEintragId,
  type Sicht,
} from '../../shared/src/sichten';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Fachfehler } from '../src/grundlagen/fehler';
import { liesPaket } from '../src/pakete/verwaltung/index';
import type { Repo } from '../src/repo';
import { speicherRepo } from '../src/repo/speicher';
import { eigeneDatenbank } from './hilfe-db';

const HAUSHALT = '00000000-0000-4000-8000-000000000001';
const ADMIN = { id: '00000000-0000-4000-8000-0000000000aa', rolle: 'admin' as const };
const LENA = { id: '00000000-0000-4000-8000-0000000000bb', rolle: 'mitglied' as const };
const ALLES = { R: true, C: true, U: true, D: true };
const NICHTS = { R: false, C: false, U: false, D: false };

const typ = {
  id: 't1',
  name: 'Vertrag',
  felder: [
    { key: 'name', label: 'Name', typ: 'text' },
    {
      key: 'art',
      label: 'Art',
      typ: 'auswahl',
      optionen: ['Strom', 'Miete', 'Gas'],
      beschriftungen: { en: { optionen: { Miete: 'Rent' } } },
    },
    { key: 'partner', label: 'Partner', typ: 'referenz', zielTypen: ['p1'] },
    { key: 'marken', label: 'Marken', typ: 'auswahl', optionen: ['a/b', 'c'], mehrfach: true },
    { key: 'kennwort', label: 'Kennwort', typ: 'passwort' },
  ],
  register: [],
} as unknown as Mappentyp;
const typen = new Map([[typ.id, typ]]);
const sicht = (id: string, mehr: Partial<Sicht> = {}): Sicht => ({
  id,
  name: id,
  beschreibung: '',
  elternId: null,
  position: 0,
  typen: ['t1'],
  bedingungen: [],
  erstellt: '',
  geaendert: '',
  ...mehr,
});

describe('Dynamische Ansicht: Einträge (#2652)', () => {
  it('teilt nur nach Auswahl und Verweis auf, und nur mit genau einem Mappentyp', () => {
    assert.deepEqual(
      jeFelder(typ).map((f) => f.key),
      ['art', 'partner', 'marken'],
    );
    assert.equal(jeFeldVon({ jeFeld: 'art', typen: ['t1'] }, typen)?.key, 'art');
    for (const s of [
      { jeFeld: 'name', typen: ['t1'] },
      { jeFeld: 'weg', typen: ['t1'] },
      { jeFeld: 'art', typen: ['t1', 't2'] },
      { jeFeld: 'art', typen: ['*'] },
      { jeFeld: null, typen: ['t1'] },
    ])
      assert.equal(jeFeldVon(s, typen), undefined);
  });

  it('die Id trägt den Wert, auch mit Sonderzeichen; Unsinn ist kein Eintrag', () => {
    for (const wert of ['Miete', 'a/b', 'Grün & ~ 100 %', '?#']) {
      assert.deepEqual(teileEintragId(eintragId('s1', wert)), { sichtId: 's1', wert });
      // Die Adresse lässt sie, wie sie ist.
      const id = eintragId('s1', wert);
      assert.equal(new URL(`http://x/ablage/${id}`).pathname.split('/')[2], id);
    }
    for (const id of [undefined, 's1', '~x', 's1~', 's1~%E0%A4%A']) assert.equal(teileEintragId(id), null);
  });

  it('ein Eintrag ist die Ansicht mit einer Bedingung mehr – und füllt sein Feld in einer neuen Mappe aus', () => {
    const s = sicht('s1', { jeFeld: 'art', symbol: 'house', bedingungen: [{ art: 'feld', feld: 'partner', op: 'nichtLeer' }] });
    const alle = mitEintrag([s], eintragId('s1', 'Miete'), typen);
    assert.equal(alle.length, 2);
    assert.equal(alle[1].name, 'Miete');
    assert.equal(alle[1].elternId, 's1');
    assert.equal(alle[1].bedingungen.length, 2);
    const lage = { heute: '2026-05-04', ich: ADMIN.id };
    assert.deepEqual(sichtVorbelegung(alle, alle[1].id, typ, lage), { art: 'Miete' });
    const m = sicht('s2', { jeFeld: 'marken' });
    const mehrfach = mitEintrag([m], eintragId('s2', 'a/b'), typen);
    assert.deepEqual(sichtVorbelegung(mehrfach, mehrfach[1].id, typ, lage), { marken: ['a/b'] });
    // Ohne passendes Feld oder unbekannte Ansicht: nichts dazu – nie die ganze Liste unter falschem Namen.
    assert.equal(mitEintrag([sicht('s1')], eintragId('s1', 'Miete'), typen).length, 1);
    assert.equal(mitEintrag([s], eintragId('s9', 'Miete'), typen).length, 1);
  });

  it('Auswahl steht in der Reihenfolge des Felds, Verweise nach Titel', () => {
    const [, art, partner] = typ.felder;
    const e = (wert: string, titel?: string) => ({ wert, anzahl: 1, ...(titel ? { titel } : {}) });
    assert.deepEqual(
      ordneEintraege(art, [e('Alt'), e('Gas'), e('Strom')]).map((x) => x.wert),
      ['Strom', 'Gas', 'Alt'],
    );
    assert.deepEqual(
      ordneEintraege(partner, [e('1', 'Haus 10'), e('2', 'Haus 9'), e('3', 'Amt')]).map((x) => x.wert),
      ['3', '2', '1'],
    );
  });

  it('steht am Handy als eigene Gruppe, auch solange die Einträge noch nicht da sind', () => {
    const s = sicht('s1', { jeFeld: 'art' });
    const gruppen = (x: Sicht[]) => ansichtAbschnitte(x, {}).gruppen.map((g) => [g.schluessel, g.eintraege.length]);
    assert.deepEqual(gruppen([s, sicht('s2')]), [
      ['s1', 1],
      ['weitere', 1],
    ]);
    assert.deepEqual(gruppen([s, eintragSicht(s, typ.felder[1], 'Miete'), sicht('s2')]), [
      ['s1', 2],
      ['weitere', 1],
    ]);
  });
});

/* ---------- Dienst: zählen, Rechte, Liste ---------- */

async function repo(pg: boolean): Promise<Repo> {
  if (!pg) return speicherRepo();
  const { pgRepo } = await import('../src/repo/pg');
  const sql = (await eigeneDatenbank('dynamische_ansicht', { jeTest: true })).sql;
  await sql`INSERT INTO haushalte (id, name) VALUES (${HAUSHALT}, 'Test') ON CONFLICT DO NOTHING`;
  for (const [b, name] of [
    [ADMIN, 'Admin'],
    [LENA, 'Lena'],
  ] as const)
    await sql`INSERT INTO benutzer (id, haushalt_id, email, name, rolle) VALUES (${b.id}, ${HAUSHALT}, ${`${name.toLowerCase()}@example.org`}, ${name}, ${b.rolle}) ON CONFLICT DO NOTHING`;
  return pgRepo(sql, HAUSHALT) as never;
}

function faelle(pg: boolean) {
  describe(
    `Dynamische Ansicht: zählen und Rechte (#2652)${pg ? ' – PostgreSQL' : ''}`,
    { skip: pg && !process.env.TEST_DATABASE_URL && 'ohne TEST_DATABASE_URL' },
    () => {
      async function aufbau() {
        const r = await repo(pg);
        const d = new Dienst(r, speicherDateien(), { einstellungen: speicherEinstellungen() });
        const partner = await d.mappentypen.legeTypAn({
          name: 'Partner',
          titelVorlage: '{name}',
          felder: [
            { key: 'name', label: 'Name', typ: 'text' },
            { key: 'privat', label: 'Privat', typ: 'janein' },
          ],
        });
        const vertrag = await d.mappentypen.legeTypAn({
          name: 'Vertrag',
          titelVorlage: '{name}',
          felder: [
            { key: 'name', label: 'Name', typ: 'text' },
            { key: 'privat', label: 'Privat', typ: 'janein' },
            { key: 'art', label: 'Art', typ: 'auswahl', optionen: ['Strom', 'Miete', 'Gas'] },
            { key: 'marken', label: 'Marken', typ: 'auswahl', optionen: ['a/b', 'c'], mehrfach: true },
            { key: 'partner', label: 'Partner', typ: 'referenz', zielTypen: [partner.id] },
          ],
        });
        const mappe = (typId: string, werte: Record<string, unknown>) => d.mappen.legeMappeAn({ typId, werte }, ADMIN.id);
        const amt = await mappe(partner.id, { name: 'Amt' });
        const bank = await mappe(partner.id, { name: 'Bank', privat: true });
        await mappe(vertrag.id, { name: 'V1', art: 'Miete', marken: ['a/b', 'c'], partner: amt.id });
        await mappe(vertrag.id, { name: 'V2', art: 'Miete', marken: ['a/b'], partner: bank.id });
        await mappe(vertrag.id, { name: 'V3', art: 'Strom', privat: true, partner: amt.id });
        await mappe(vertrag.id, { name: 'V4' });
        const lege = (jeFeld: string, mehr: object = {}) =>
          d.sichtenVerwaltung.legeSichtAn({ name: `Je ${jeFeld}`, typen: [vertrag.id], jeFeld, ...mehr });
        const z = (b: typeof ADMIN | typeof LENA) =>
          d.rechtepruefung.zugriff({ ...b, email: `${b.id}@example.org`, name: 'Test' } as never);
        const eintraege = async (b: typeof ADMIN | typeof LENA) => d.sichten.eintraege(b, await z(b));
        const namen = async (b: typeof ADMIN | typeof LENA, id: string) => {
          const s = await d.sichten.seite(b, { sicht: id, sortierung: '_titel' }, await z(b));
          return s.mappen.map((m) => m.titel);
        };
        return { d, partner, vertrag, amt, bank, lege, eintraege, namen, z, mappe };
      }

      it('zählt je Wert, was Mappen hat; mehrere Werte zählen bei jedem, leere Felder nicht', async () => {
        const { lege, eintraege, namen, mappe, vertrag, amt, bank } = await aufbau();
        const [art, marken, partner] = [await lege('art'), await lege('marken'), await lege('partner')];
        const e = await eintraege(ADMIN);
        assert.deepEqual(e[art.id], [
          { wert: 'Strom', anzahl: 1 },
          { wert: 'Miete', anzahl: 2 },
        ]);
        assert.deepEqual(e[marken.id], [
          { wert: 'a/b', anzahl: 2 },
          { wert: 'c', anzahl: 1 },
        ]);
        assert.deepEqual(e[partner.id], [
          { wert: amt.id, anzahl: 2, titel: 'Amt' },
          { wert: bank.id, anzahl: 1, titel: 'Bank' },
        ]);
        // Die Liste eines Eintrags zeigt genau diese Mappen.
        assert.deepEqual(await namen(ADMIN, eintragId(art.id, 'Miete')), ['V1', 'V2']);
        assert.deepEqual(await namen(ADMIN, eintragId(marken.id, 'a/b')), ['V1', 'V2']);
        assert.deepEqual(await namen(ADMIN, eintragId(partner.id, amt.id)), ['V1', 'V3']);
        assert.deepEqual(await namen(ADMIN, art.id), ['V1', 'V2', 'V3', 'V4']);
        // Ein neuer Wert steht von selbst da.
        await mappe(vertrag.id, { name: 'V5', art: 'Gas' });
        assert.deepEqual(
          (await eintraege(ADMIN))[art.id].map((x) => x.wert),
          ['Strom', 'Miete', 'Gas'],
        );
      });

      it('die Bedingungen der Ansicht gelten auch für ihre Einträge', async () => {
        const { lege, eintraege, namen } = await aufbau();
        const s = await lege('art', { bedingungen: [{ art: 'feld', feld: 'marken', op: 'nichtLeer' }] });
        assert.deepEqual((await eintraege(ADMIN))[s.id], [{ wert: 'Miete', anzahl: 2 }]);
        assert.deepEqual(await namen(ADMIN, eintragId(s.id, 'Strom')), []);
      });

      it('zeigt nur, was die Person lesen darf – auch keinen Titel einer Mappe, die sie nicht lesen darf', async () => {
        const { d, partner, vertrag, amt, lege, eintraege, namen } = await aufbau();
        const [art, jePartner] = [await lege('art'), await lege('partner')];
        const verborgen = await lege('art', { berechtigungen: { grund: { R: false, C: false, E: false }, regeln: [] } });
        const nichtPrivat = {
          grund: ALLES,
          regeln: [
            {
              id: 'r1',
              name: 'Privat',
              wenn: [{ art: 'feld', bedingung: { art: 'feld', feld: 'privat', op: 'ja' } }],
              dann: Object.fromEntries(Object.keys(NICHTS).map((k) => [k, 'entziehen'])),
              stopp: true,
            },
          ],
        };
        for (const t of [partner, vertrag]) await d.berechtigungen.setzeBerechtigungen(t.id, nichtPrivat, true);
        const e = await eintraege(LENA);
        assert.deepEqual(e[art.id], [{ wert: 'Miete', anzahl: 2 }]);
        assert.deepEqual(e[jePartner.id], [{ wert: amt.id, anzahl: 1, titel: 'Amt' }]);
        assert.equal(e[verborgen.id], undefined);
        assert.deepEqual(await namen(LENA, eintragId(art.id, 'Strom')), []);
        assert.equal((await eintraege(ADMIN))[jePartner.id].length, 2);
        // Mappentyp ohne Zugriff (#2605): Sein Aufbau ist unbekannt, also auch keine Einträge – nicht einmal eine leere Liste.
        await d.berechtigungen.setzeBerechtigungen(vertrag.id, { grund: NICHTS, regeln: [] }, true);
        assert.equal((await eintraege(LENA))[art.id], undefined);
        assert.deepEqual(await namen(LENA, eintragId(art.id, 'Miete')), []);
      });

      it('abgeschaltet oder ohne passendes Feld: keine Einträge; ohne Angabe bleibt das Feld, null nimmt es weg', async () => {
        const { d, lege, eintraege } = await aufbau();
        const v = d.sichtenVerwaltung;
        const s = await lege('art');
        assert.deepEqual((await eintraege(ADMIN))[(await lege('name')).id], undefined);
        await v.schalteSicht(s.id, false);
        assert.equal((await eintraege(ADMIN))[s.id], undefined);
        await v.schalteSicht(s.id, true);
        await v.aendereSicht(s.id, { name: 'Neu', typen: s.typen });
        assert.equal((await v.listeSichten()).find((x) => x.id === s.id)?.jeFeld, 'art');
        await v.aendereSicht(s.id, { name: 'Neu', typen: s.typen, jeFeld: null });
        assert.equal((await v.listeSichten()).find((x) => x.id === s.id)?.jeFeld ?? null, null);
      });
    },
  );
}
faelle(false);
faelle(true);

/* ---------- Paketformat ---------- */

describe('Dynamische Ansicht: Paketformat (#2652)', () => {
  const paket = (sichten: string) =>
    liesPaket(
      new Map(
        Object.entries({
          'manifest.yaml':
            'schema: 1\nid: probe\nname: Probe\nversion: 1.0.0\nbeschreibung: Test.\nautor: { name: Lena Becker, github: lena-beispiel }\nlizenz: MIT\ndms: ">=0.359.0"\ninhalt:\n  mappentypen: inhalt/mappentypen.yaml\n  sichten: inhalt/sichten.yaml\n',
          'inhalt/mappentypen.yaml':
            '- schluessel: vertrag\n  name: Vertrag\n  titelVorlage: "{name}"\n  felder:\n    - { key: name, label: Name, typ: text }\n    - { key: art, label: Art, typ: auswahl, optionen: [Strom, Miete] }\n  register:\n    - { key: daten, name: Daten, art: felder, felder: [name, art] }\n',
          'inhalt/sichten.yaml': sichten,
        }).map(([k, v]) => [k, Buffer.from(v)]),
      ),
    );
  const fehler = (sichten: string) => {
    try {
      paket(sichten);
    } catch (e) {
      if (e instanceof Fachfehler) return ((e.details as { gruende?: string[] })?.gruende ?? [e.message]).join('\n');
      throw e;
    }
    return '';
  };

  it('liest je_feld und lehnt ab, was nicht passt', () => {
    assert.equal(paket('- { schluessel: je_art, name: Je Art, typen: [vertrag], je_feld: art }\n').sichten[0].jeFeld, 'art');
    assert.match(fehler('- { schluessel: x, name: X, typen: [vertrag], je_feld: name }\n'), /„x“: je_feld „name“/);
    assert.match(fehler('- { schluessel: x, name: X, typen: [vertrag], je_feld: weg }\n'), /je_feld „weg“/);
    assert.match(fehler('- { schluessel: x, name: X, typen: ["*"], je_feld: art }\n'), /genau einen Mappentyp/);
    assert.match(fehler('- { schluessel: x, name: X, typen: [vertrag], je_feld: [art] }\n'), /je_feld nennt ein Feld/);
  });
});
