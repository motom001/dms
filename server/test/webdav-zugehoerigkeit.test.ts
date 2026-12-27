/** WebDAV-Laufwerk „Nach Zugehörigkeit“ (#2576): Ordner ineinander, Windows-Verknüpfungen, Rechte, Kreise, Ablegen. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ApiSchluesselDienst, speicherApiSchluesselRepo } from '../src/anmeldung/apischluessel';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Konten } from '../src/konten';
import { type KontoRepo, pgKontoRepo, speicherKontoRepo } from '../src/konten/konto-repo';
import type { Repo } from '../src/repo';
import { pgRepo } from '../src/repo/pg';
import { speicherRepo } from '../src/repo/speicher';
import { Webdav } from '../src/webdav/webdav';
import { ordnername } from '../src/webdav/webdav-baum';
import { freigabeVon, istWindows, verknuepfungsdatei } from '../src/webdav/webdav-lnk';
import { eigeneDatenbank } from './hilfe-db';

const PDF = (t: string) => Buffer.from(`%PDF-1.4\n% ${t}\n`);
const ALLES = { C: true, R: true, U: true, D: true, P: true };
const WINDOWS = 'Microsoft-WebDAV-MiniRedir/10.0.26200';
const dokumente = { key: 'dokumente', name: 'Dokumente', art: 'dokumente', versionierung: true };
const verweis = (key: string, zielTyp: string, verweisart?: string) => ({ key, label: key, typ: 'referenz', zielTyp, verweisart });

type Ablage = [Repo, KontoRepo];

/** Haus mit Heizung und Wartungen, eine Firma als Bezug; „Akte“ gehört zu Akten (Kreis möglich), „Geheim“ liest Anna nicht. */
async function aufbau([repo, kontoRepo]: Ablage = [speicherRepo(), speicherKontoRepo()]) {
  const d = new Dienst(repo, speicherDateien(), { einstellungen: speicherEinstellungen() });
  const konten = new Konten(kontoRepo, null, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: admin } = await konten.einrichten({ email: 'admin@example.org', name: 'Admin', passwort: 'ein-langes-passwort' });
  const anna = (await konten.legeBenutzerAn({ email: 'anna@example.org', name: 'Anna' }, admin.id)).benutzer;
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const schluessel = new ApiSchluesselDienst(speicherApiSchluesselRepo());
  const key = (await schluessel.lege(anna, { name: 'Laufwerk', recht: 'schreiben' })).schluessel;
  const daten = { key: 'daten', name: 'Daten', art: 'felder' };
  const typ = (x: { register?: object[]; [k: string]: unknown }) =>
    d.mappentypen.legeTypAn({ titelVorlage: '{name}', ...x, register: [daten, ...(x.register ?? [])] } as never);
  const name = { key: 'name', label: 'Name', typ: 'text' };
  const firma = await typ({ name: 'Firma', mehrzahl: 'Firmen', felder: [name], register: [dokumente] });
  const haus = await typ({ name: 'Haus', mehrzahl: 'Häuser', felder: [name, verweis('verwalter', firma.id)], register: [dokumente] });
  const heizung = await typ({
    name: 'Heizung',
    mehrzahl: 'Heizungen',
    titelVorlage: '{name} – {haus}',
    felder: [name, verweis('haus', haus.id, 'zugehoerigkeit')],
    register: [dokumente, { key: 'bilder', name: 'Bilder', art: 'dokumente' }],
  });
  const wartung = await typ({
    name: 'Wartung',
    mehrzahl: 'Wartungen',
    felder: [name, verweis('anlage', heizung.id, 'zugehoerigkeit'), verweis('firma', firma.id)],
    register: [dokumente],
  });
  const leer = await typ({ name: 'Leer', mehrzahl: 'Leere', felder: [name] });
  const geheim = await typ({
    name: 'Geheim',
    mehrzahl: 'Geheimes',
    felder: [name],
    berechtigungen: {
      grund: ALLES,
      regeln: [{ id: 'x', name: 'nicht Anna', wenn: [{ art: 'benutzer', benutzer: [anna.id] }], dann: { R: 'entziehen' }, stopp: false }],
    },
  });
  const akte0 = await typ({
    name: 'Akte',
    mehrzahl: 'Akten',
    felder: [name, verweis('zu', geheim.id, 'zugehoerigkeit')],
    register: [dokumente],
  });
  const akte = await d.mappentypen.aendereTyp(akte0.id, {
    ...akte0,
    felder: [...akte0.felder, { ...verweis('teilvon', akte0.id, 'zugehoerigkeit') } as never],
  });
  await d.mappentypen.aendereTyp(haus.id, {
    ...haus,
    register: [
      ...haus.register,
      { key: 'technik', name: 'Technik', art: 'verknuepfungen', quellen: [{ typId: heizung.id, feldKey: 'haus' }] },
    ],
  });
  const lege = (typId: string, werte: object) => d.mappen.legeMappeAn({ typId, werte: werte as never }, admin.id);
  const f = await lege(firma.id, { name: 'Muster & Söhne – Heizungsbau' });
  const h = await lege(haus.id, { name: 'Musterweg 1', verwalter: f.id });
  const hz = await lege(heizung.id, { name: 'Gastherme', haus: h.id });
  const w = await lege(wartung.id, { name: 'Wartung 2026', anlage: hz.id, firma: f.id });
  await d.dokumente.ladeHoch(w.id, { register: 'dokumente', name: 'Protokoll.pdf' }, PDF('p'), admin.id);
  const einstellungen = speicherEinstellungen();
  const wd = new Webdav({ dienst: d, konten, schluessel, einstellungen, adresse: () => 'https://dms.example.org' });
  await wd.speichere({ aktiv: true, stempel: null, aufbau: 'zugehoerigkeit' }, 'admin');
  const rufe = async (methode: string, pfad: string, x: { depth?: string; body?: Buffer; windows?: boolean; ursprung?: string } = {}) => {
    const kopf: Record<string, string> = {
      authorization: `Basic ${Buffer.from(`anna@example.org:${key}`).toString('base64')}`,
      depth: x.depth ?? '1',
      ...(x.windows ? { 'user-agent': WINDOWS } : {}),
    };
    const url = `/webdav/${pfad}`.split('/').map(encodeURIComponent).join('/');
    const r = await wd.anfrage({ methode, url, ip: '10.0.0.1', ursprung: x.ursprung, kopf: (n) => kopf[n], koerper: x.body ?? null });
    return { ...r, text: Buffer.isBuffer(r.body) ? r.body.toString('latin1') : typeof r.body === 'string' ? r.body : '' };
  };
  const inhalt = async (pfad: string, windows = false) => {
    const r = await rufe('PROPFIND', pfad, { windows });
    assert.equal(r.status, 207, `${pfad}: ${r.status}`);
    return [...r.text.matchAll(/<D:displayname>([^<]*)<\/D:displayname>/g)].slice(1).map((m) => m[1].replace(/&amp;/g, '&'));
  };
  return { d, wd, rufe, inhalt, lege, admin, typen: { firma, haus, heizung, wartung, leer, geheim, akte }, f, h, hz, w };
}

/** Ziel einer Verknüpfung aus dem Umgebungsblock. */
function zielVon(b: Buffer): string {
  const i = b.indexOf(Buffer.from('0100 00a0'.replace(' ', ''), 'hex'));
  return b
    .subarray(i + 4 + 260, i + 4 + 780)
    .toString('utf16le')
    .replace(/\0.*$/s, '');
}
const alsPfad = (ziel: string) => ziel.replace(/^\\\\[^\\]+\\DavWWWRoot\\webdav\\/, '').replaceAll('\\', '/');

const LAEUFE: Array<[string, () => Promise<Ablage>]> = [['Arbeitsspeicher', async () => [speicherRepo(), speicherKontoRepo()]]];
if (process.env.TEST_DATABASE_URL)
  LAEUFE.push([
    'PostgreSQL',
    async () => {
      const { sql } = await eigeneDatenbank('webdav_zug', { jeTest: true });
      const id = '00000000-0000-0000-0000-000000000001';
      await sql`INSERT INTO haushalte (id, name) VALUES (${id}, 'T')`;
      return [pgRepo(sql, id), pgKontoRepo(sql, id)];
    },
  ]);

for (const [wo, repo] of LAEUFE)
  describe(`WebDAV nach Zugehörigkeit (${wo})`, () => {
    it('Typen oben, Zugehöriges ineinander, Dateien direkt in der Mappe', async () => {
      const a = await aufbau(await repo());
      assert.deepEqual(await a.inhalt('Ablage'), ['Firmen', 'Häuser'], 'nur Typen mit obersten Mappen; Leere und Geheimes fehlen');
      assert.deepEqual(await a.inhalt('Ablage/Häuser'), ['Musterweg 1']);
      assert.deepEqual(await a.inhalt('Ablage/Häuser/Musterweg 1'), ['Technik', 'Verknüpft'], 'Name des Verknüpfungsregisters');
      assert.deepEqual(await a.inhalt('Ablage/Häuser/Musterweg 1/Technik'), ['Gastherme'], 'ohne den Titel des Hauses');
      assert.deepEqual(await a.inhalt('Ablage/Häuser/Musterweg 1/Technik/Gastherme'), ['Dokumente', 'Bilder', 'Wartungen']);
      const w = 'Ablage/Häuser/Musterweg 1/Technik/Gastherme/Wartungen/Wartung 2026';
      assert.deepEqual(await a.inhalt(w), ['Verknüpft', 'Protokoll.pdf']);
      const datei = await a.rufe('GET', `${w}/Protokoll.pdf`);
      assert.equal(datei.status, 200);
      assert.deepEqual(await a.inhalt(`${w}/Verknüpft`), ['Muster & Söhne – Heizungsbau'], 'andere Programme: ein Ordner');
    });

    it('Windows: Verknüpfungen zeigen auf einen Ordner, den es gibt; Größe wie angekündigt', async () => {
      const a = await aufbau(await repo());
      const w = 'Ablage/Häuser/Musterweg 1/Technik/Gastherme/Wartungen/Wartung 2026/Verknüpft';
      assert.deepEqual(await a.inhalt(w, true), ['Muster & Söhne – Heizungsbau.lnk']);
      const lnk = await a.rufe('GET', `${w}/Muster & Söhne – Heizungsbau.lnk`, { windows: true, ursprung: 'https://dms.example.org' });
      assert.equal(lnk.status, 200);
      const ziel = zielVon(lnk.body as Buffer);
      assert.equal(ziel, '\\\\dms.example.org@SSL\\DavWWWRoot\\webdav\\Ablage\\Firmen\\Muster & Söhne – Heizungsbau');
      const liste = await a.rufe('PROPFIND', w, { windows: true });
      assert.ok(liste.text.includes(`<D:getcontentlength>${(lnk.body as Buffer).length}</D:getcontentlength>`));
      // Von der Firma zurück zur Wartung: tief im Haus.
      const zurueck = await a.rufe('GET', `${alsPfad(ziel)}/Verknüpft/Wartung 2026.lnk`, { windows: true });
      const pfad = alsPfad(zielVon(zurueck.body as Buffer));
      assert.equal(pfad, 'Ablage/Häuser/Musterweg 1/Technik/Gastherme/Wartungen/Wartung 2026');
      assert.deepEqual(await a.inhalt(pfad), ['Verknüpft', 'Protokoll.pdf']);
      assert.equal((await a.rufe('PUT', `${w}/neu.pdf`, { windows: true, body: PDF('x') })).status, 403, 'nichts ablegen');
      assert.equal((await a.rufe('PUT', `${w}/Muster & Söhne – Heizungsbau.lnk`, { windows: true, body: PDF('x') })).status, 403);
    });

    it('Kreise: jede Mappe bleibt erreichbar, kein Weg läuft endlos', async () => {
      const a = await aufbau(await repo());
      const typId = a.typen.akte.id;
      const eins = await a.lege(typId, { name: 'Eins' });
      const zwei = await a.lege(typId, { name: 'Zwei', teilvon: eins.id });
      await a.lege(typId, { name: 'Drei', teilvon: zwei.id });
      assert.deepEqual(await a.inhalt('Ablage/Akten'), ['Eins']);
      await a.d.mappen.aendereMappe(eins.id, { werte: { name: 'Eins', teilvon: zwei.id } } as never, a.admin.id);
      assert.deepEqual(await a.inhalt('Ablage/Akten'), ['Eins', 'Zwei'], 'die beiden im Kreis stehen oben, Drei liegt in Zwei');
      assert.deepEqual(await a.inhalt('Ablage/Akten/Eins/Akten'), ['Zwei']);
      assert.deepEqual(await a.inhalt('Ablage/Akten/Eins/Akten/Zwei/Akten'), ['Drei'], 'Eins wiederholt sich nicht');
    });

    it('Rechte: Wem das Übergeordnete fehlt, der findet die Mappe oben – ohne dessen Namen', async () => {
      const a = await aufbau(await repo());
      const g = await a.lege(a.typen.geheim.id, { name: 'Streng geheim' });
      await a.lege(a.typen.akte.id, { name: 'Offen', zu: g.id });
      assert.deepEqual(await a.inhalt('Ablage/Akten'), ['Offen']);
      assert.deepEqual(await a.inhalt('Ablage/Akten/Offen'), []);
      assert.equal((await a.rufe('PROPFIND', 'Ablage/Geheimes/Streng geheim')).status, 404);
    });
  });

describe('WebDAV nach Zugehörigkeit: Ablegen und Einstellung', () => {
  it('Datei in die Mappe legen: Dokument im einzigen Register, gleicher Name = neue Version', async () => {
    const a = await aufbau();
    const m = 'Ablage/Häuser/Musterweg 1';
    assert.equal((await a.rufe('LOCK', `${m}/Grundriss.pdf`)).status, 201);
    assert.equal((await a.rufe('PUT', `${m}/Grundriss.pdf`, { body: PDF('1') })).status, 201);
    assert.deepEqual(await a.inhalt(m), ['Technik', 'Verknüpft', 'Grundriss.pdf']);
    assert.equal((await a.rufe('PUT', `${m}/Grundriss.pdf`, { body: PDF('2') })).status, 204);
    assert.equal((await a.rufe('PUT', `${m}/Technik/x.pdf`, { body: PDF('3') })).status, 403, 'nicht in eine Gruppe');
    assert.equal((await a.rufe('PUT', `${m}/Technik/Gastherme/x.pdf`, { body: PDF('3') })).status, 403, 'mehrere Register: Ordner wählen');
    assert.equal((await a.rufe('PUT', `${m}/Technik/Gastherme/Bilder/x.pdf`, { body: PDF('3') })).status, 201);
  });

  it('Heißt ein Dokument wie ein Ordner, behält der Ordner den Namen', async () => {
    const a = await aufbau();
    await a.d.dokumente.ladeHoch(a.h.id, { register: 'dokumente', name: 'Technik' }, PDF('t'), a.admin.id);
    assert.deepEqual(await a.inhalt('Ablage/Häuser/Musterweg 1'), ['Technik', 'Verknüpft', 'Technik (2)']);
  });

  it('Vorgabe bleibt „ansichten“; Unbekanntes lehnt die Werkbank ab', async () => {
    const a = await aufbau();
    await assert.rejects(a.wd.speichere({ aufbau: 'quer' }, 'admin'), /aufbau/);
    const s = await a.wd.speichere({ aufbau: 'ansichten' }, 'admin');
    assert.equal(s.einstellung.aufbau, 'ansichten');
    assert.ok(!(await a.inhalt('Ablage')).includes('Häuser'));
  });

  it('Verknüpfungen, deren Ziel für Windows zu tief liegt, fehlen', async () => {
    const a = await aufbau();
    let zu: string | undefined;
    const lang = 'Ein ziemlich langer Name für eine Akte im Keller';
    for (let i = 0; i < 6; i++) zu = (await a.lege(a.typen.akte.id, { name: `${lang} ${i}`, teilvon: zu })).id;
    const typ = a.typen.firma;
    await a.d.mappentypen.aendereTyp(typ.id, { ...typ, felder: [...typ.felder, verweis('akte', a.typen.akte.id) as never] });
    await a.lege(typ.id, { name: 'Tief', akte: zu });
    assert.deepEqual(await a.inhalt('Ablage/Firmen/Tief/Verknüpft', true), []);
    assert.equal((await a.rufe('GET', `Ablage/Firmen/Tief/Verknüpft/${lang} 5.lnk`, { windows: true })).status, 404);
  });
});

describe('Windows-Verknüpfung', () => {
  it('Netzpfad aus der Adresse der Anfrage; das Schema notfalls aus der eingetragenen', () => {
    assert.equal(freigabeVon('https://dms.example.org', undefined), '\\\\dms.example.org@SSL\\DavWWWRoot');
    assert.equal(freigabeVon('http://nas:8080', 'https://dms.example.org'), '\\\\nas@8080\\DavWWWRoot');
    assert.equal(freigabeVon('https://nas:8443', undefined), '\\\\nas@SSL@8443\\DavWWWRoot');
    assert.equal(freigabeVon('http://dms.example.org', 'https://dms.example.org/'), '\\\\dms.example.org@SSL\\DavWWWRoot');
    assert.equal(freigabeVon(undefined, 'https://dms.example.org'), '\\\\dms.example.org@SSL\\DavWWWRoot');
    assert.equal(freigabeVon('https://[2001:db8::1]', undefined), null);
    assert.equal(freigabeVon(undefined, ''), null);
  });
  it('erkennt nur den WebDAV-Client von Windows', () => {
    assert.ok(istWindows(WINDOWS));
    for (const x of ['WebDAVFS/3.0.0 (03008000) Darwin', 'gvfs/1.54', undefined]) assert.ok(!istWindows(x));
  });
  it('Aufbau nach MS-SHLLINK: Kopf, Längen, Zeichen außerhalb von Windows-1252', () => {
    const b = verknuepfungsdatei('\\\\nas@SSL\\DavWWWRoot', ['webdav', 'Straße – Łódź']);
    assert.equal(b.readUInt32LE(0), 76);
    assert.equal(b.readUInt32LE(20), 0x2c2);
    assert.equal(b.readUInt32LE(24), 0x10, 'Ziel ist ein Ordner');
    const info = b.subarray(76, 76 + b.readUInt32LE(76));
    const ansi = info.subarray(info.readUInt32LE(24));
    assert.equal(ansi.subarray(0, ansi.indexOf(0)).toString('latin1'), 'webdav\\Stra\u00dfe \u0096 _\u00f3d_');
    assert.equal(info.subarray(info.readUInt32LE(32)).toString('utf16le'), 'webdav\\Straße – Łódź\0');
    let i = 76 + info.length;
    i += 2 + 2 * b.readUInt16LE(i);
    const bloecke: number[] = [];
    while (b.readUInt32LE(i)) {
      bloecke.push(b.readUInt32LE(i + 4));
      i += b.readUInt32LE(i);
    }
    assert.deepEqual(bloecke, [0xa0000001, 0xa000000c]);
    assert.equal(i + 4, b.length, 'endet mit dem leeren Block');
  });
  it('lange Ordnernamen enden an einer Wortgrenze', () => {
    assert.equal(ordnername('Kurz'), 'Kurz');
    const n = ordnername('Mietvertrag für die Wohnung im zweiten Obergeschoss links – Musterweg 1');
    assert.equal(n, 'Mietvertrag für die Wohnung im zweiten Obergeschoss links');
    assert.equal(ordnername('x'.repeat(100)).length, 60);
  });
});
