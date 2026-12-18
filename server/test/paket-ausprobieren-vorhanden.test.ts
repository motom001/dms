/**
 * Ausprobieren mit einem vorhandenen Dokument (#1313): über die Route, mit den Rechten der Person, die ausprobiert.
 * Ohne Leserecht kein Dokument (auch nicht über die Schnittstelle); ohne Recht E bleiben erzeugte Dateien zurück;
 * der Verlauf nennt weder Titel noch Inhalt; das Paket kann nichts schreiben.
 */
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { NICHTS, type Regelwerk } from '../../shared/src/rechte';
import { PROBE_VORHANDEN, type ProbeAntwort } from '../../shared/src/paketreiter';
import type { InstalliertesPaket } from '../../shared/src/pakete';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Fachfehler } from '../src/grundlagen/fehler';
import { Tresor } from '../src/geheimnisse/tresor';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { Paketverwaltung, type PaketLaeufer } from '../src/pakete/verwaltung/index';
import { speicherRepo } from '../src/repo/speicher';
import { routen, type Anfrage } from '../src/http/routen';

const PDF = Buffer.from('%PDF-1.4\n% Probe\n');
const status = (s: number) => (e: unknown) => e instanceof Fachfehler && e.status === s;

async function aufbau() {
  const tresor = new Tresor(speicherEinstellungen(), join(await mkdtemp(join(tmpdir(), 'dms-probe-')), 'dms.schluessel'), () => null);
  await tresor.laden();
  await tresor.erzeuge();
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen(), tresor });
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: lena } = await konten.einrichten({ email: 'lena@example.org', name: 'Lena', passwort: 'ein-langes-passwort' });
  const jonas = (await konten.legeBenutzerAn({ email: 'jonas@example.org', name: 'Jonas' }, lena.id)).benutzer;
  const petra = (await konten.legeBenutzerAn({ email: 'petra@example.org', name: 'Petra' }, lena.id)).benutzer;
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const typ = await d.mappentypen.legeTypAn({
    name: 'Vertrag',
    titelVorlage: '{name}',
    felder: [{ key: 'name', label: 'Name', typ: 'text' }],
    register: [
      { key: 'daten', name: 'Daten', art: 'felder', felder: ['name'] },
      { key: 'dokumente', name: 'Dokumente', art: 'dokumente' },
    ],
  } as never);
  // Lena und Jonas lesen, Petra darf nichts; mitnehmen (E, an den Ansichten) darf nur Lena.
  const regeln: Regelwerk = {
    grund: NICHTS,
    regeln: [
      { id: 'l', name: 'Lena', wenn: [{ art: 'benutzer', benutzer: [lena.id] }], dann: { R: 'erteilen' }, stopp: false },
      { id: 'j', name: 'Jonas', wenn: [{ art: 'benutzer', benutzer: [jonas.id] }], dann: { R: 'erteilen' }, stopp: false },
    ],
  };
  await d.berechtigungen.setzeBerechtigungen(typ.id, regeln, true);
  // Recht E kommt über die Ansichten (#723): an allen Ansichten mit Verträgen für Jonas entzogen.
  for (const s of (await d.sichtenVerwaltung.listeSichten()).filter((x) => x.typen.includes(typ.id)))
    await d.sichtenVerwaltung.aendereSicht(s.id, {
      ...s,
      berechtigungen: {
        grund: { R: true, C: true, E: true },
        regeln: [
          { id: 'e', name: 'kein Export', wenn: [{ art: 'benutzer', benutzer: [jonas.id] }], dann: { E: 'entziehen' }, stopp: false },
        ],
      },
    });
  const mappe = await d.mappen.legeMappeAn({ typId: typ.id, werte: { name: 'Strom Wohnung' } }, lena.id);
  const dok = (await d.dokumente.ladeHoch(mappe.id, { register: 'dokumente', name: 'Vertrag.pdf', typ: 'application/pdf' }, PDF, lena.id))
    .dokument;
  const gesehen: Array<{ eingang: Record<string, unknown>; probe: { name: string; daten: string } }> = [];
  const laeufer: PaketLaeufer = {
    aktion: async () => '',
    ausprobieren: async (_p, eingang, probe) => {
      gesehen.push({ eingang, probe });
      return {
        ok: true,
        text: '{"zeilen":["Seite 1 gelesen"]}',
        fehler: null,
        ms: 10,
        speicherMB: 1,
        dateien: [{ name: 'archiv.pdf', typ: 'application/pdf', inhalt: Buffer.from('%PDF-A') }],
      };
    },
  };
  const p = new Paketverwaltung(d, {
    version: () => '0.66.0',
    abruf: async () => {
      throw new Error('kein Netz');
    },
    katalogUrl: 'https://katalog.test/k.json',
    laeufer,
  });
  await d.kern.repo.speicherePaket({
    id: 'trennblatt',
    name: 'Trennblatt',
    version: '1.0.0',
    beschreibung: '',
    lizenz: 'MIT',
    autor: { name: 'T', github: 't' },
    herkunft: { art: 'hochgeladen', von: null, am: '' },
    installiert: new Date().toISOString(),
    installiertVon: null,
    aktualisiert: null,
    aktualisiertVon: null,
    typen: {},
    sichten: {},
    abhaengigkeiten: {},
    code: true,
    laeufer: {
      sprache: 'c',
      ereignisse: ['post.angelegt'],
      rechte: { lesen: [], schreiben: [], dokumente: 'keine' },
      netz: [],
      reiter: { ausprobieren: { ereignis: 'post.angelegt', dateiarten: ['application/pdf'] } },
    },
  } as InstalliertesPaket);
  const tabelle = routen(d, konten, { pakete: p });
  const route = tabelle.find((x) => x.methode === 'POST' && x.pfad === '/api/werkbank/pakete/:id/ausprobieren')!;
  const ich = async (id: string) => (await konten.listeBenutzer()).find((b) => b.id === id)!;
  const probe = async (wer: { id: string }, body: unknown) =>
    (await route.handler({ body, params: { id: 'trennblatt' }, query: {}, ip: '1', benutzer: await ich(wer.id) } as Anfrage))
      .body as ProbeAntwort;
  return { d, p, lena, jonas, petra, mappe, dok, gesehen, probe };
}

describe('Ausprobieren mit einem vorhandenen Dokument (#1313)', () => {
  it('liest mit den Rechten der Person: ohne Leserecht nichts, ohne Recht E keine Dateien, Verlauf ohne Titel', async () => {
    const t = await aufbau();
    const vorher = await t.d.kern.repo.alleDateien();
    // Petra darf die Mappe nicht lesen: auch über die Schnittstelle kein Probelauf, das Paket sieht nichts.
    await assert.rejects(t.probe(t.petra, { dokument: t.dok.id, werte: null }), (e) => status(403)(e) || status(404)(e));
    assert.equal(t.gesehen.length, 0);
    // Lena liest und nimmt mit: Das Paket bekommt das Dokument, die erzeugte Datei kommt zurück.
    const r = await t.probe(t.lena, { dokument: t.dok.id, werte: null });
    assert.deepEqual(r.zeilen, ['Seite 1 gelesen']);
    assert.equal(r.dateien.length, 1);
    assert.equal(r.dateienZurueckgehalten, undefined);
    assert.equal(t.gesehen[0].probe.name, 'Vertrag.pdf');
    assert.equal(Buffer.from(t.gesehen[0].probe.daten, 'base64').toString(), PDF.toString(), 'das Original');
    assert.equal(t.gesehen[0].eingang.probe, true);
    // Jonas liest, darf aber nicht mitnehmen: Ergebnis als Text, die Datei bleibt zurück.
    const j = await t.probe(t.jonas, { dokument: t.dok.id, werte: null });
    assert.deepEqual(j.dateien, []);
    assert.equal(j.dateienZurueckgehalten, 1);
    assert.deepEqual(j.zeilen, ['Seite 1 gelesen']);
    // Verlauf: „mit einem vorhandenen Dokument“, ohne Titel, Dateiname und Inhalt.
    const v = await t.p.verlauf('trennblatt', {}, { lesen: null } as never);
    const probiert = v.eintraege.filter((e) => e.art === 'ausprobiert');
    assert.equal(probiert.length, 2);
    assert.ok(probiert.every((e) => e.was === PROBE_VORHANDEN));
    assert.ok(!JSON.stringify(probiert).includes('Vertrag.pdf') && !JSON.stringify(probiert).includes('Strom'));
    // Nichts Neues in der Ablage.
    assert.deepEqual(await t.d.kern.repo.alleDateien(), vorher);
  });

  it('Dateiart muss passen; ein unbekanntes Dokument gibt es nicht', async () => {
    const t = await aufbau();
    const txt = (await t.d.dokumente.ladeHoch(t.mappe.id, { register: 'dokumente', name: 'notiz.txt' }, Buffer.from('nur Text'), t.lena.id))
      .dokument;
    await assert.rejects(t.probe(t.lena, { dokument: txt.id, werte: null }), status(422));
    await assert.rejects(
      t.probe(t.lena, { dokument: '00000000-0000-4000-8000-00000000dead', werte: null }),
      (e) => e instanceof Fachfehler,
    );
    assert.equal(t.gesehen.length, 0);
  });
});
