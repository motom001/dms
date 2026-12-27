/**
 * Passender Dokumentname beim Zuordnen (#2598): Vorschlag aus dem Volltext, gewählter Name an verschobenen, kopierten und
 * aufgelösten Dokumenten, Vorrang vor der Namensregel. Arbeitsspeicher. Namen und Firmen sind erfunden.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { NICHTS } from '../../shared/src/rechte';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Fachfehler } from '../src/grundlagen/fehler';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';

const BRIEF = `Stadtwerke Musterstadt GmbH · Werkstraße 1 · 12345 Musterstadt

Lena Muster
Beispielweg 2
12345 Musterstadt

Musterstadt, 02.03.2026

Ihre Jahresabrechnung Strom 2025

Sehr geehrte Frau Muster,

anbei erhalten Sie Ihre Abrechnung.
`;

async function aufbau(namensregel?: string) {
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: lena } = await konten.einrichten({ email: 'lena@example.org', name: 'Lena Muster', passwort: 'ein-langes-passwort' });
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const typ = await d.mappentypen.legeTypAn({
    name: 'Beleg',
    felder: [{ key: 'art', label: 'Art', typ: 'text' }],
    register: [
      { key: 'allgemein', name: 'Allgemein', art: 'felder', felder: ['art'] },
      { key: 'dokumente', name: 'Dokumente', art: 'dokumente', ...(namensregel ? { namensregel } : {}) },
    ],
  });
  const A = await d.rechtepruefung.zugriff({ id: lena.id, rolle: 'admin' });
  const repo = d.kern.repo;
  const brief = async (name: string, text?: string) => {
    const post = await d.post.legePostAn({ betreff: 'Brief' }, { id: lena.id, name: 'Lena Muster' });
    const { dokument } = await d.dokumente.ladeHoch(
      post.id,
      { register: 'dokumente', name, typ: 'application/pdf' },
      Buffer.from(`%PDF-1.4 ${name}`),
      lena.id,
    );
    if (text) await repo.ocrSetze(dokument.id, { stand: 'fertig', text, seiten: 1, info: null });
    return { post, dok: dokument };
  };
  const mappe = () => d.mappen.legeMappeAn({ typId: typ.id, werte: { art: 'Mahnung' } }, lena.id);
  const name = async (id: string) => (await repo.holeDokument(id))!.name;
  return { d, lena, A, repo, brief, mappe, name };
}

describe('Vorschlag für den Dokumentnamen (#2598)', () => {
  it('Datum und Betreffzeile aus dem Volltext; ohne Text keiner', async () => {
    const x = await aufbau();
    const a = await x.brief('Scan_0001.pdf', BRIEF);
    const b = await x.brief('Scan_0002.pdf');
    const r = await x.d.erkennung.dokumentnamen({ dokumente: [a.dok.id, b.dok.id] }, x.A);
    assert.deepEqual(r.namen, { [a.dok.id]: '2026-03-02 Jahresabrechnung Strom 2025' });
    assert.equal(await x.name(a.dok.id), 'Scan_0001.pdf', 'vorschlagen ändert nichts');
  });

  it('nur für Dokumente, die die Person lesen darf', async () => {
    const x = await aufbau();
    const m = await x.mappe();
    const { dokument } = await x.d.dokumente.ladeHoch(
      m.id,
      { register: 'dokumente', name: 'Scan_0001.pdf', typ: 'application/pdf' },
      Buffer.from('%PDF-1.4 geheim'),
      x.lena.id,
    );
    await x.d.berechtigungen.setzeBerechtigungen(m.typId, { grund: NICHTS, regeln: [] }, true);
    const fremd = await x.d.rechtepruefung.zugriff({ id: '00000000-0000-4000-8000-000000000001', rolle: 'mitglied' });
    await assert.rejects(x.d.erkennung.dokumentnamen({ dokumente: [dokument.id] }, fremd), Fachfehler);
  });
});

describe('Gewählter Name beim Zuordnen (#2598)', () => {
  it('gilt beim Verschieben, die Endung bleibt, der Name des Scanners steht in der Historie', async () => {
    const x = await aufbau();
    const ziel = await x.mappe();
    const { post, dok } = await x.brief('Scan_0001.pdf');
    await x.d.post.ordneZu(post.id, { ziel: ziel.id, namen: { [dok.id]: 'Strom/Gas 2025.pdf' } }, x.lena.id, x.A);
    assert.equal(await x.name(dok.id), 'Strom-Gas 2025.pdf');
    assert.equal((await x.repo.holeDokument(dok.id))!.nameOriginal, 'Scan_0001.pdf');
    const h = (await x.repo.historie(ziel.id)).find((e) => e.art === 'dokument_umbenannt');
    assert.equal(h?.daten.vorher, 'Scan_0001.pdf');
  });

  it('gilt beim Auflösen; gleiche Namen bekommen einen Zähler', async () => {
    const x = await aufbau();
    const ziel = await x.mappe();
    for (const [scan, soll] of [
      ['Scan_0001.pdf', 'Abrechnung.pdf'],
      ['Scan_0002.pdf', 'Abrechnung (2).pdf'],
    ]) {
      const { post, dok } = await x.brief(scan);
      await x.d.post.ordneZu(post.id, { ziel: ziel.id, aufloesen: true, namen: { [dok.id]: 'Abrechnung' } }, x.lena.id, x.A);
      assert.equal(await x.name(dok.id), soll);
    }
  });

  it('gilt bei einer Kopie nur der Kopie', async () => {
    const x = await aufbau();
    const ziel = await x.mappe();
    const { post, dok } = await x.brief('Scan_0001.pdf');
    await x.d.post.ordneZu(post.id, { ziel: ziel.id, kopieren: true, namen: { [dok.id]: 'Abrechnung' } }, x.lena.id, x.A);
    assert.deepEqual(
      (await x.repo.listeDokumente(ziel.id)).map((y) => y.name),
      ['Abrechnung.pdf'],
    );
    assert.equal(await x.name(dok.id), 'Scan_0001.pdf');
  });

  it('geht der Namensregel vor – auch wenn der bisherige Name bleiben soll; ohne Wahl gilt die Regel', async () => {
    const x = await aufbau('{art}');
    const ziel = await x.mappe();
    const a = await x.brief('brief.pdf');
    await x.d.post.ordneZu(a.post.id, { ziel: ziel.id, namen: { [a.dok.id]: 'brief' } }, x.lena.id, x.A);
    assert.equal(await x.name(a.dok.id), 'brief.pdf');
    const b = await x.brief('b.pdf');
    await x.d.post.ordneZu(b.post.id, { ziel: ziel.id, namen: { [b.dok.id]: ' ' } }, x.lena.id, x.A);
    assert.equal(await x.name(b.dok.id), 'Mahnung.pdf');
  });
});
