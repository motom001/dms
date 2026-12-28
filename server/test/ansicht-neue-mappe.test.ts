/**
 * Neue Mappe aus einer Ansicht (#2651): was sich aus den Bedingungen ergibt, eigene Werte der Ansicht, was einer Mappe
 * fehlt, um dort zu erscheinen – und Werte aus Paketen, die eine Vorgabe über ihre feste Kennung nennen.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parse } from 'yaml';
import { beschreibeSicht } from '../../shared/src/fassungsvergleich';
import type { Mappentyp } from '../../shared/src/model';
import {
  bereinigeSichtVorbelegung,
  fehltFuerSicht,
  sichtVorbelegung,
  type Bedingung,
  type Sicht,
  type SichtDaten,
} from '../../shared/src/sichten';
import { vorgabeKennung } from '../../shared/src/vorgaben';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { zipPuffer } from '../src/formate/zip';
import { Fachfehler } from '../src/grundlagen/fehler';
import { Paketerstellung } from '../src/pakete/erstellung/index';
import { liesPaket, liesZip, Paketverwaltung } from '../src/pakete/verwaltung/index';
import type { Repo } from '../src/repo';
import { speicherRepo } from '../src/repo/speicher';
import { eigeneDatenbank } from './hilfe-db';

const ICH = { id: '00000000-0000-4000-8000-0000000000aa', email: 'admin@example.org' };
const LAGE = { heute: '2026-05-04', ich: ICH.id };
const MIETE = '11111111-1111-4111-8111-111111111111';

const typ = {
  id: 't1',
  name: 'Vertrag',
  felder: [
    { key: 'name', label: 'Name', typ: 'text' },
    { key: 'art', label: 'Art', typ: 'referenz', zielTypen: ['a1'] },
    { key: 'wohnung', label: 'Wohnung', typ: 'referenz', zielTypen: ['w1', 'h1'] },
    { key: 'zahlweise', label: 'Zahlweise', typ: 'auswahl', optionen: ['monatlich', 'jährlich'] },
    { key: 'marken', label: 'Marken', typ: 'auswahl', optionen: ['a', 'b'], mehrfach: true },
    { key: 'aktiv', label: 'Aktiv', typ: 'janein' },
    { key: 'zimmer', label: 'Zimmer', typ: 'zahl' },
    { key: 'miete', label: 'Miete', typ: 'betrag', waehrung: 'CHF' },
    { key: 'beginn', label: 'Beginn', typ: 'datum' },
    { key: 'kennwort', label: 'Kennwort', typ: 'passwort' },
    { key: 'betreut', label: 'Betreut von', typ: 'referenz', zielTypen: ['dms:benutzer'] },
  ],
  register: [],
} as unknown as Mappentyp;
const sicht = (id: string, bedingungen: Bedingung[], mehr: Partial<Sicht> = {}): Sicht => ({
  id,
  name: id,
  beschreibung: '',
  elternId: null,
  position: 0,
  typen: ['t1'],
  bedingungen,
  erstellt: '',
  geaendert: '',
  ...mehr,
});
const feld = (key: string, op: string, wert?: unknown): Bedingung =>
  ({ art: 'feld', feld: key, op, ...(wert === undefined ? {} : { wert: { art: 'fest', wert } }) }) as Bedingung;

describe('Neue Mappe aus einer Ansicht: Werte (#2651)', () => {
  it('nimmt aus den Bedingungen nur, was eindeutig ist', () => {
    const s = sicht('miete', [
      feld('art', 'zeigtAuf', [MIETE]),
      feld('zahlweise', 'einerVon', ['monatlich']),
      feld('marken', 'einerVon', ['a', 'b']),
      feld('aktiv', 'ja'),
      feld('zimmer', 'gleich', 3),
      feld('miete', 'gleich', 650),
      feld('name', 'enthaelt', 'Haus'),
      feld('wohnung', 'nichtLeer'),
      { art: 'feld', feld: 'beginn', op: 'gleich', wert: { art: 'heute', versatz: 1, einheit: 'tage' } },
      { art: 'feld', feld: 'betreut', op: 'zeigtAuf', wert: { art: 'ich' } },
    ]);
    assert.deepEqual(sichtVorbelegung([s], 'miete', typ, LAGE), {
      art: MIETE,
      zahlweise: 'monatlich',
      aktiv: true,
      zimmer: 3,
      miete: { betrag: 650, waehrung: 'CHF' },
      beginn: '2026-05-05',
      betreut: ICH.id,
    });
  });

  it('eigene Werte gehen vor; was es nicht mehr gibt, fällt weg', () => {
    const s = sicht('x', [feld('zahlweise', 'einerVon', ['monatlich'])], {
      vorbelegung: { zahlweise: 'jährlich', name: 'Neu', weg: 'x', marken: ['c'], kennwort: 'geheim' },
    });
    assert.deepEqual(sichtVorbelegung([s], 'x', typ, LAGE), { zahlweise: 'jährlich', name: 'Neu' });
  });

  it('eine Ansicht zum Gruppieren nimmt die einzige Unteransicht mit dem Typ – bei mehreren nichts', () => {
    const oben = sicht('oben', [], { typen: [] });
    const a = sicht('a', [feld('aktiv', 'ja')], { elternId: 'oben' });
    const b = sicht('b', [feld('aktiv', 'nein')], { elternId: 'oben' });
    assert.deepEqual(sichtVorbelegung([oben, a], 'oben', typ, LAGE), { aktiv: true });
    assert.deepEqual(sichtVorbelegung([oben, a, b], 'oben', typ, LAGE), {});
  });

  it('sagt, was fehlt, damit die Mappe in der Ansicht erscheint', () => {
    const s = sicht('miete', [
      feld('art', 'zeigtAuf', [MIETE]),
      feld('wohnung', 'zeigtAufTyp', ['w1']),
      { art: 'dokumenteGesamt', vergleich: 'mehr', anzahl: 0 },
      feld('_erstellt', 'nichtLeer'),
    ]);
    const fehlt = (werte: Record<string, unknown>) =>
      fehltFuerSicht([s], 'miete', typ, werte as never, { ...LAGE, typVon: (id) => (id === 'w' ? 'w1' : 'a1') }).map((b) => b.feld);
    assert.deepEqual(fehlt({}), ['art', 'wohnung']);
    assert.deepEqual(fehlt({ art: MIETE }), ['wohnung']);
    assert.deepEqual(fehlt({ art: 'andere', wohnung: 'w' }), ['art']);
    assert.deepEqual(fehlt({ art: MIETE, wohnung: 'w' }), [], 'Zahl der Dokumente und „erstellt“ zeigen sich erst nach dem Speichern');
  });

  it('bereinigt Eingaben', () => {
    assert.equal(bereinigeSichtVorbelegung({ name: '', art: null, marken: [], 'Ungültig!': 'x', miete: {} }), null);
    assert.deepEqual(bereinigeSichtVorbelegung({ name: 'A', aktiv: false, zimmer: 0, miete: { betrag: 5, waehrung: 'EUR' } }), {
      name: 'A',
      aktiv: false,
      zimmer: 0,
      miete: { betrag: 5, waehrung: 'EUR' },
    });
  });
});

/* ---------- Speichern und Pakete ---------- */

const TYPEN = [
  '- schluessel: vertragsart',
  '  name: Vertragsart',
  '  titelVorlage: "{name}"',
  '  felder:',
  '    - { key: name, label: Name, typ: text, pflicht: true }',
  '  register:',
  '    - { key: allgemein, name: Allgemein, art: felder, felder: [name] }',
  '- schluessel: vertrag',
  '  name: Vertrag',
  '  titelVorlage: "{bezeichnung}"',
  '  felder:',
  '    - { key: bezeichnung, label: Bezeichnung, typ: text }',
  '    - { key: art, label: Vertragsart, typ: referenz, ziel: vertragsart }',
  '    - { key: kennwort, label: Kennwort, typ: passwort }',
  '  register:',
  '    - { key: daten, name: Daten, art: felder, felder: [bezeichnung, art, kennwort] }',
  '',
].join('\n');
const manifest = (id: string, version: string, extra: string) =>
  `schema: 1\nid: ${id}\nname: Paket ${id}\nversion: ${version}\nbeschreibung: Test.\nautor: { name: Lena Becker, github: lena-beispiel }\nlizenz: MIT\ndms: ">=0.223.0"\n${extra}`;
const vertraege = (version: string, sichten: string): Record<string, string> => ({
  'manifest.yaml': manifest(
    'vertraege',
    version,
    'inhalt:\n  mappentypen: inhalt/mappentypen.yaml\n  vorgaben: inhalt/vorgaben.yaml\n  sichten: inhalt/sichten.yaml\n',
  ),
  'inhalt/mappentypen.yaml': TYPEN,
  'inhalt/vorgaben.yaml':
    '- { kennung: strom, typ: vertragsart, werte: { name: Strom } }\n- { kennung: miete, typ: vertragsart, werte: { name: Miete } }\n',
  'inhalt/sichten.yaml': sichten,
});
const STROM = '- { schluessel: strom, name: Stromverträge, typen: [vertrag], vorbelegung: { art: { vorgabe: strom } } }\n';
const vermietung: Record<string, string> = {
  'manifest.yaml': manifest('vermietung', '1.0.0', 'abhaengigkeiten: { vertraege: ">=1.0.0" }\ninhalt:\n  sichten: inhalt/sichten.yaml\n'),
  'inhalt/sichten.yaml':
    '- { schluessel: miete, name: Mietverträge, typen: ["vertraege:vertrag"], vorbelegung: { art: { vorgabe: "vertraege:miete" }, bezeichnung: Wohnung } }\n',
};
const zip = (d: Record<string, string>) =>
  zipPuffer(
    Object.entries(d).map(([name, inhalt]) => ({ name, daten: Buffer.from(inhalt) })),
    new Date('2026-01-01T12:00:00Z'),
  );
const gruende = (re: RegExp) => (e: unknown) =>
  e instanceof Fachfehler && ((e.details as { gruende?: string[] })?.gruende ?? [e.message]).some((g) => re.test(g));

async function repo(pg: boolean): Promise<Repo> {
  if (!pg) return speicherRepo();
  const { pgRepo } = await import('../src/repo/pg');
  const sql = (await eigeneDatenbank('ansicht_neue_mappe', { jeTest: true })).sql;
  await sql`INSERT INTO haushalte (id, name) VALUES ('00000000-0000-4000-8000-000000000001', 'Test') ON CONFLICT DO NOTHING`;
  await sql`INSERT INTO benutzer (id, haushalt_id, email, name, rolle) VALUES (${ICH.id}, '00000000-0000-4000-8000-000000000001', ${ICH.email}, 'Admin', 'admin') ON CONFLICT DO NOTHING`;
  return pgRepo(sql, '00000000-0000-4000-8000-000000000001') as never;
}

function faelle(pg: boolean) {
  describe(
    `Neue Mappe an Ansichten: speichern und Pakete (#2651)${pg ? ' – PostgreSQL' : ''}`,
    { skip: pg && !process.env.TEST_DATABASE_URL && 'ohne TEST_DATABASE_URL' },
    () => {
      async function aufbau() {
        const r = await repo(pg);
        const d = new Dienst(r, speicherDateien(), { einstellungen: speicherEinstellungen() });
        const p = new Paketverwaltung(d, {
          version: () => '0.400.0',
          katalogUrl: 'https://katalog.test/katalog.json',
          abruf: async () => {
            throw new Error('ohne Netz');
          },
          dienstkonto: async () => (pg ? ICH.id : '00000000-0000-4000-8000-0000000000dd'),
        });
        const installiere = async (dateien: Record<string, string>) => {
          const h = await p.hochladen(zip(dateien), ICH);
          return { vorschau: h.vorschau, paket: await p.installiere({ upload: h.upload, bestaetigt: true }, ICH) };
        };
        const vorgabe = async (paket: string, s: string) =>
          (await r.mappenMitVorgabe(vorgabeKennung(paket, s))).find((m) => m.vorgabe === vorgabeKennung(paket, s))!;
        const sichtVon = async (id: string) => (await d.sichtenVerwaltung.listeSichten()).find((s) => s.id === id)!;
        return { d, p, r, installiere, vorgabe, sichtVon };
      }

      it('speichert, behält ohne Angabe und leert mit null', async () => {
        const { d, sichtVon } = await aufbau();
        const v = d.sichtenVerwaltung;
        const s = await v.legeSichtAn({ name: 'A', typen: [], vorbelegung: { name: 'x', leer: '' } });
        assert.deepEqual((await sichtVon(s.id)).vorbelegung, { name: 'x' });
        await v.aendereSicht(s.id, { name: 'B', typen: [] });
        assert.deepEqual((await sichtVon(s.id)).vorbelegung, { name: 'x' });
        await v.aendereSicht(s.id, { name: 'B', typen: [], vorbelegung: null });
        assert.equal((await sichtVon(s.id)).vorbelegung ?? null, null);
      });

      it('Paket nennt eine Vorgabe über ihre Kennung – eigene und die einer Abhängigkeit; umbenennen ändert nichts', async () => {
        const { d, installiere, vorgabe, sichtVon } = await aufbau();
        const v = await installiere(vertraege('1.0.0', STROM));
        const m = await installiere(vermietung);
        const strom = await vorgabe('vertraege', 'strom');
        const miete = await vorgabe('vertraege', 'miete');
        assert.deepEqual((await sichtVon(v.paket.sichten.strom)).vorbelegung, { art: strom.id });
        assert.deepEqual((await sichtVon(m.paket.sichten.miete)).vorbelegung, { art: miete.id, bezeichnung: 'Wohnung' });
        await d.mappen.aendereMappe(miete.id, { typId: miete.typId, werte: { ...miete.werte, name: 'Mietvertrag' } });
        const typen = await d.mappentypen.listeTypen();
        const vt = typen.find((x) => x.schluessel === 'vertraege:vertrag')!;
        const alle = await d.sichtenVerwaltung.listeSichten();
        assert.deepEqual(sichtVorbelegung(alle, m.paket.sichten.miete, vt, LAGE), { art: miete.id, bezeichnung: 'Wohnung' });
      });

      it('Update bringt Werte an eine unveränderte Ansicht; eine geänderte bleibt', async () => {
        const { d, p, installiere, vorgabe, sichtVon } = await aufbau();
        const ohne =
          '- { schluessel: strom, name: Stromverträge, typen: [vertrag] }\n- { schluessel: alle, name: Alle, typen: [vertrag] }\n';
        const v = await installiere(vertraege('1.0.0', ohne));
        await d.sichtenVerwaltung.aendereSicht(v.paket.sichten.alle, {
          ...(await sichtVon(v.paket.sichten.alle)),
          vorbelegung: { bezeichnung: 'Meins' },
        });
        const mit = `${STROM}- { schluessel: alle, name: Alle, typen: [vertrag], vorbelegung: { bezeichnung: Paket } }\n`;
        const h = await p.hochladen(zip(vertraege('1.1.0', mit)), ICH);
        assert.deepEqual(Object.fromEntries(h.vorschau.sichten.map((s) => [s.schluessel, s.zustand])), {
          strom: 'aktualisiert',
          alle: 'geaendert',
        });
        await p.installiere({ upload: h.upload, bestaetigt: true }, ICH);
        assert.deepEqual((await sichtVon(v.paket.sichten.strom)).vorbelegung, { art: (await vorgabe('vertraege', 'strom')).id });
        assert.deepEqual((await sichtVon(v.paket.sichten.alle)).vorbelegung, { bezeichnung: 'Meins' });
        // Noch einmal dieselbe Fassung: nichts zu tun.
        const nochmal = await p.hochladen(zip(vertraege('1.1.1', mit)), ICH);
        assert.equal(nochmal.vorschau.sichten.find((s) => s.schluessel === 'strom')?.zustand, 'gleich');
      });

      it('Update macht aus einer unveränderten Ansicht unter derselben Kennung eine dynamische; eine geänderte bleibt (#2652)', async () => {
        const { d, p, installiere, sichtVon } = await aufbau();
        const v1 = '- { schluessel: arten, name: Vertragsarten, typen: [vertragsart] }\n';
        const v2 = '- { schluessel: arten, name: Verträge je Art, typen: [vertrag], je_feld: art }\n';
        const { paket } = await installiere(vertraege('1.0.0', v1));
        const typId = async (k: string) => (await d.mappentypen.listeTypen()).find((x) => x.schluessel === k)!.id;
        const hoch = async (version: string, sichten: string) => {
          const h = await p.hochladen(zip(vertraege(version, sichten)), ICH);
          await p.installiere({ upload: h.upload, bestaetigt: true }, ICH);
          return h.vorschau.sichten.find((s) => s.schluessel === 'arten')?.zustand;
        };
        assert.equal(await hoch('1.1.0', v2), 'aktualisiert');
        const neu = await sichtVon(paket.sichten.arten);
        assert.deepEqual([neu.jeFeld, neu.typen], ['art', [await typId('vertraege:vertrag')]]);
        assert.equal(await hoch('1.1.1', v2), 'gleich');
        // Die Verwaltung nimmt das Feld weg: Das ist eine Änderung, ein Update lässt sie stehen.
        await d.sichtenVerwaltung.aendereSicht(neu.id, { ...neu, jeFeld: null });
        assert.equal(await hoch('1.2.0', v2.replace('Verträge je Art', 'Je Vertragsart')), 'geaendert');
        assert.equal((await sichtVon(neu.id)).jeFeld ?? null, null);
      });

      it('„Paket erstellen“ nimmt die Werte mit: Vorgaben mit Kennung, eigene Mappen nur als Hinweis', async () => {
        const { d, installiere, vorgabe } = await aufbau();
        await installiere(vertraege('1.0.0', STROM));
        const typen = await d.mappentypen.listeTypen();
        const vt = typen.find((x) => x.schluessel === 'vertraege:vertrag')!;
        const art = typen.find((x) => x.schluessel === 'vertraege:vertragsart')!;
        const eigene = await d.mappen.legeMappeAn({ typId: art.id, werte: { name: 'Eigene' } });
        const v = d.sichtenVerwaltung;
        const a = await v.legeSichtAn({
          name: 'Mieten',
          typen: [vt.id],
          jeFeld: 'art',
          vorbelegung: { art: (await vorgabe('vertraege', 'miete')).id, bezeichnung: 'Wohnung' },
        });
        const b = await v.legeSichtAn({ name: 'Eigene Art', typen: [vt.id], vorbelegung: { art: eigene.id } });
        const e = new Paketerstellung(d, { version: () => '0.400.0' });
        const eingabe = {
          typen: [],
          sichten: [a.id, b.id],
          beispiele: [],
          id: 'mieten',
          name: 'Mieten',
          version: '1.0.0',
          beschreibung: 'Ansichten für Mieten.',
          autor: { name: 'Lena Becker', github: 'lena-beispiel' },
          lizenz: 'MIT',
          dms: '>=0.400.0',
          aenderungen: '',
        };
        const pr = await e.pruefe(eingabe);
        assert.deepEqual(pr.probleme, []);
        assert.ok(pr.hinweise.some((h) => /Eigene Art/.test(h) && /„art“/.test(h)));
        const dateien = liesZip((await e.exportiere(eingabe, ICH)).daten);
        const datei = [...dateien.keys()].find((n) => n.endsWith('inhalt/sichten.yaml'))!;
        const sichten = parse(dateien.get(datei)!.toString('utf8')) as Array<{ name: string; vorbelegung?: unknown; je_feld?: string }>;
        // Dynamische Ansicht (#2652): das Feld geht mit.
        assert.deepEqual(
          sichten.map((s) => s.je_feld),
          ['art', undefined],
        );
        assert.deepEqual(
          sichten.map((s) => [s.name, s.vorbelegung]),
          [
            ['Mieten', { art: { vorgabe: 'vertraege:miete' }, bezeichnung: 'Wohnung' }],
            ['Eigene Art', undefined],
          ],
        );
      });
    },
  );
}
faelle(false);
faelle(true);

describe('Neue Mappe an Ansichten: Paketformat und Fassungen (#2651)', () => {
  const lies = (sichten: string) => liesPaket(liesZip(zip(vertraege('1.0.0', sichten))));
  it('lehnt unbekannte Felder, Passwörter, falsche Form und unbekannte Vorgaben ab', () => {
    const s = (v: string) => `- { schluessel: a, name: A, typen: [vertrag], vorbelegung: ${v} }\n`;
    assert.throws(() => lies(s('{ gibtsnicht: x }')), gruende(/gibtsnicht/));
    assert.throws(() => lies(s('{ kennwort: x }')), gruende(/kennwort/));
    assert.throws(() => lies(s('[art]')), gruende(/vorbelegung nennt je Feld/));
    assert.throws(() => lies(s('{ art: { vorgabe: gas } }')), gruende(/gas/));
    assert.throws(() => lies(s('{ art: { vorgabe: "fremd:gas" } }')), gruende(/fremd/));
    assert.deepEqual(lies(STROM).sichten[0].vorbelegung, { art: { vorgabe: 'strom' } });
  });

  it('die Historie der Ansicht nennt geänderte Werte', () => {
    const s = { name: 'A', beschreibung: '', elternId: null, typen: [], bedingungen: [] } as Omit<SichtDaten, 'position'>;
    assert.deepEqual(beschreibeSicht(s, { ...s, vorbelegung: { name: 'x' } }), ['Werte für neue Mappen geändert']);
    assert.deepEqual(beschreibeSicht(s, { ...s, vorbelegung: null }), []);
  });
});
