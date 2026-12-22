/**
 * Ablageorte und Archivnummern (#2283): Überschneidung beim Speichern, Vorschlag für „Verbleib Original“ aus der
 * Archivnummer oder dem bisherigen Ort, Hinweis beim Aufkleberbogen. Arbeitsspeicher und – mit TEST_DATABASE_URL –
 * PostgreSQL. Daten erfunden.
 */
import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Fachfehler } from '../src/grundlagen/fehler';
import type { Repo } from '../src/repo';
import { speicherRepo } from '../src/repo/speicher';
import { eigeneDatenbank } from './hilfe-db';

const ANNA = '00000000-0000-4000-8000-0000000000bb';
const HAUSHALT = '00000000-0000-4000-8000-000000000001';
const feldfehler = (key: string, text: RegExp) => (e: unknown) =>
  e instanceof Fachfehler &&
  e.status === 422 &&
  text.test(JSON.stringify((e as { details?: { felder?: Record<string, string[]> } }).details?.felder?.[key] ?? ''));

const offen: Array<{ end(): Promise<void> }> = [];
async function repo(pg: boolean): Promise<Repo> {
  if (!pg) return speicherRepo();
  const { migriere } = await import('../src/datenbank/db');
  const { pgRepo } = await import('../src/repo/pg');
  const sql = (await eigeneDatenbank('ablageorte', { migrieren: false })).sql;
  offen.push(sql);
  await migriere(sql, fileURLToPath(new URL('../migrations', import.meta.url)), () => {});
  await sql`INSERT INTO haushalte (id, name) VALUES (${HAUSHALT}, 'Test') ON CONFLICT DO NOTHING`;
  await sql`INSERT INTO benutzer (id, haushalt_id, email, name, rolle) VALUES (${ANNA}, ${HAUSHALT}, 'anna@example.org', 'Anna', 'mitglied')`;
  return pgRepo(sql, HAUSHALT) as never;
}

async function aufbau(pg: boolean) {
  const d = new Dienst(await repo(pg), speicherDateien(), { einstellungen: speicherEinstellungen() });
  await d.nummernkreise.auswahl(); // legt den Kreis der Archivnummern an
  await d.nummernkreise.speichereNummernkreis({ neu: true, schluessel: 'steuer', name: 'Steuer', muster: 'S-{zaehler:6}' }, 'admin');
  const register = (felder: string[]) => [
    { key: 'allgemein', name: 'Allgemein', art: 'felder' as const, felder },
    { key: 'dokumente', name: 'Dokumente', art: 'dokumente' as const },
  ];
  const ort = await d.mappentypen.legeTypAn({
    name: 'Ablageort',
    titelVorlage: '{name}',
    felder: [
      { key: 'name', label: 'Name', typ: 'text' },
      { key: 'archivnummern', label: 'Archivnummern', typ: 'text', format: 'nummernbereich' },
    ],
    register: register(['name', 'archivnummern']),
  });
  const beleg = await d.mappentypen.legeTypAn({
    name: 'Bescheid',
    mehrzahl: 'Bescheide',
    titelVorlage: '{nr}',
    felder: [
      { key: 'nr', label: 'Nr', typ: 'text' },
      { key: 'verbleib', label: 'Verbleib Original', typ: 'referenz', zielTyp: ort.id },
    ],
    register: register(['nr', 'verbleib']),
  });
  const lege = (typId: string, werte: Record<string, unknown>) => d.mappen.legeMappeAn({ typId, werte }, ANNA);
  const dokument = async (mappeId: string, name: string, nr?: string) => {
    const x = (await d.dokumente.ladeHoch(mappeId, { register: 'dokumente', name }, Buffer.from(`%PDF-1.4 ${name}`), ANNA)).dokument;
    if (nr) await d.mappenArchiv.setzeArchivnummer(x.id, nr, ANNA);
    return x.id;
  };
  return { d, ort, beleg, lege, dokument };
}

for (const pg of [false, ...(process.env.TEST_DATABASE_URL ? [true] : [])]) {
  describe(`Ablageorte (#2283, ${pg ? 'PostgreSQL' : 'Arbeitsspeicher'})`, () => {
    after(async () => {
      for (const s of offen.splice(0)) await s.end();
    });

    it('Speichern: unbekannter Kreis, falsche Grenzen und Überschneidung sind Fehler am Feld', async () => {
      const { d, ort, lege } = await aufbau(pg);
      const kiste = await lege(ort.id, { name: 'Kiste 1', archivnummern: 'archivnummer A-000001 A-000100' });
      await assert.rejects(lege(ort.id, { name: 'x', archivnummern: 'gibtsnicht' }), feldfehler('archivnummern', /gibtsnicht/));
      await assert.rejects(lege(ort.id, { name: 'x', archivnummern: 'archivnummer S-1 S-2' }), feldfehler('archivnummern', /S-1/));
      await assert.rejects(
        lege(ort.id, { name: 'x', archivnummern: 'archivnummer A-000100 A-000200' }),
        feldfehler('archivnummern', /Kiste 1/),
      );
      await assert.rejects(lege(ort.id, { name: 'x', archivnummern: 'archivnummer' }), feldfehler('archivnummern', /Kiste 1/));
      await lege(ort.id, { name: 'Kiste 2', archivnummern: 'archivnummer A-000101 A-000200' });
      await lege(ort.id, { name: 'Ordner Steuer', archivnummern: 'steuer' });
      // Sich selbst überschneidet ein Ablageort nicht.
      await d.mappen.aendereMappe(kiste.id, { werte: { name: 'Kiste 1', archivnummern: 'archivnummer A-000001 A-000090' } } as never, ANNA);
    });

    it('Archivnummer → Ablageort; verschiedene Orte → kein Vorschlag mit Grund; unbekannte Nummer → leer', async () => {
      const { d, ort, beleg, lege, dokument } = await aufbau(pg);
      const kiste = await lege(ort.id, { name: 'Kiste 1', archivnummern: 'archivnummer A-000001 A-000100' });
      const steuer = await lege(ort.id, { name: 'Ordner Steuer', archivnummern: 'steuer' });
      const m = await lege(beleg.id, { nr: 'alt', verbleib: kiste.id });
      const s = await dokument(m.id, 's.pdf', 'S-000123');
      const s2 = await dokument(m.id, 's2.pdf', 'S-000124');
      const a = await dokument(m.id, 'a.pdf', 'A-000007');
      const fremd = await dokument(m.id, 'f.pdf', 'X-1');
      const vor = async (...dokumente: string[]) => {
        const v = { vorschlaege: {}, bezuege: {}, neu: {}, verworfen: 0, zeichen: 0 };
        return d.erkennung.mitAblageort(beleg.id, v as never, { dokumente });
      };
      const r = await vor(s, s2);
      assert.equal(r.vorschlaege.verbleib?.wert, steuer.id);
      assert.equal(r.vorschlaege.verbleib?.sicherheit, 'hoch');
      assert.match(r.vorschlaege.verbleib!.hinweis!, /S-000123/);
      assert.equal(r.bezuege[steuer.id].titel, 'Ordner Steuer');
      const beide = await vor(s, a);
      assert.equal(beide.vorschlaege.verbleib, undefined);
      assert.match(beide.ablageort!, /S-000123 \(Ordner Steuer\), A-000007 \(Kiste 1\)/);
      const ohne = await vor(fremd);
      assert.equal(ohne.vorschlaege.verbleib, undefined, 'mit Nummer wird nicht geraten');
      assert.equal(ohne.ablageort, undefined);
    });

    it('ohne Archivnummer: wahrscheinlich der Ort, an dem die meisten letzten Mappen des Typs liegen', async () => {
      const { d, ort, beleg, lege, dokument } = await aufbau(pg);
      const kiste = await lege(ort.id, { name: 'Kiste 1' });
      const steuer = await lege(ort.id, { name: 'Ordner Steuer' });
      const erste = await lege(beleg.id, { nr: '1', verbleib: kiste.id });
      const dok = await dokument(erste.id, 'x.pdf');
      const vor = () =>
        d.erkennung.mitAblageort(beleg.id, { vorschlaege: {}, bezuege: {}, neu: {}, verworfen: 0, zeichen: 0 } as never, {
          dokumente: [dok],
        });
      await lege(beleg.id, { nr: '2', verbleib: steuer.id });
      await lege(beleg.id, { nr: '3', verbleib: steuer.id });
      await lege(beleg.id, { nr: '4' });
      const r = await vor();
      assert.equal(r.vorschlaege.verbleib?.wert, steuer.id);
      assert.equal(r.vorschlaege.verbleib?.sicherheit, 'mittel');
      assert.match(r.vorschlaege.verbleib!.hinweis!, /Bescheide.*Ordner Steuer/);
    });

    it('ohne Archivnummer: der Ort, an dem Papier vom selben Absender zuletzt lag', async () => {
      const { d, ort, lege, dokument } = await aufbau(pg);
      const firma = await d.mappentypen.legeTypAn({
        name: 'Organisation',
        titelVorlage: '{name}',
        felder: [
          { key: 'name', label: 'Name', typ: 'text' },
          { key: 'iban', label: 'IBAN', typ: 'text', format: 'iban', wiederfinden: true },
        ],
        register: [{ key: 'allgemein', name: 'Allgemein', art: 'felder', felder: ['name', 'iban'] }],
      });
      const rechnung = await d.mappentypen.legeTypAn({
        name: 'Rechnung',
        titelVorlage: '{nr}',
        felder: [
          { key: 'nr', label: 'Nr', typ: 'text' },
          { key: 'von', label: 'Von', typ: 'referenz', zielTyp: firma.id },
          { key: 'verbleib', label: 'Verbleib Original', typ: 'referenz', zielTyp: ort.id },
        ],
        register: [
          { key: 'allgemein', name: 'Allgemein', art: 'felder', felder: ['nr', 'von', 'verbleib'] },
          { key: 'dokumente', name: 'Dokumente', art: 'dokumente' },
        ],
      });
      const stadtwerke = await lege(firma.id, { name: 'Stadtwerke Musterstadt' });
      const werkstatt = await lege(firma.id, { name: 'Werkstatt Beispiel' });
      const kiste = await lege(ort.id, { name: 'Kiste 1' });
      const auto = await lege(ort.id, { name: 'Ordner Auto' });
      const erste = await lege(rechnung.id, { nr: '1', von: werkstatt.id, verbleib: auto.id });
      await lege(rechnung.id, { nr: '2', von: stadtwerke.id, verbleib: kiste.id });
      await lege(rechnung.id, { nr: '3', von: stadtwerke.id, verbleib: kiste.id });
      const dok = await dokument(erste.id, 'x.pdf');
      const v = {
        vorschlaege: { von: { wert: werkstatt.id, sicherheit: 'hoch', fundstelle: '' } },
        bezuege: {},
        neu: {},
        verworfen: 0,
        zeichen: 0,
      };
      const r = await d.erkennung.mitAblageort(rechnung.id, v as never, { dokumente: [dok] });
      assert.equal(r.vorschlaege.verbleib?.wert, auto.id);
      assert.match(r.vorschlaege.verbleib!.hinweis!, /Werkstatt Beispiel.*Ordner Auto/);
    });

    it('Aufkleber: Vorschau warnt hinter dem Ende, verbraucht nichts; andere Kreise druckbar', async () => {
      const { d, ort, lege } = await aufbau(pg);
      await lege(ort.id, { name: 'Kiste 1', archivnummern: 'archivnummer A-000001 A-000010' });
      assert.equal((await d.mappenArchiv.aufkleberVorschau({ anzahl: '10' })).ohneAblageort, null);
      const v = await d.mappenArchiv.aufkleberVorschau({ anzahl: '15' });
      assert.deepEqual([v.erste, v.letzte], ['A-000001', 'A-000015']);
      assert.equal(v.ohneAblageort?.ab, 'A-000011');
      assert.equal(v.ohneAblageort?.anzahl, 5);
      assert.equal(v.ohneAblageort?.ort?.titel, 'Kiste 1');
      assert.deepEqual(v.ohneAblageort?.neu, { typId: ort.id, werte: { archivnummern: 'archivnummer A-000011 A-000015' } });
      assert.equal((await d.mappenArchiv.archivAufkleber({ anzahl: 2, kreis: 'steuer' }, 'admin')).letzte, 'S-000002');
      assert.equal((await d.mappenArchiv.archivAufkleber({ anzahl: 1 }, 'admin')).erste, 'A-000001');
      await d.nummernkreise.speichereNummernkreis({ neu: true, schluessel: 'leer', name: 'Leer', muster: 'L {zaehler}' }, 'admin');
      await assert.rejects(
        d.mappenArchiv.aufkleberVorschau({ anzahl: 1, kreis: 'leer' }),
        (e) => e instanceof Fachfehler && e.status === 422,
      );
    });
  });
}
