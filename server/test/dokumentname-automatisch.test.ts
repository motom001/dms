/**
 * Passende Namen bei Post, die Ablago von sich aus zuordnet (#2608): nur statt Namen von Scanner oder Handy, mit Eintrag
 * unter „Zum Nachsehen“ und Rückweg. Arbeitsspeicher. Namen, Nummern und Firmen sind erfunden.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DARF_EINSTELLUNG } from '../../shared/src/darf';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';

const BRIEF = `Stadtwerke Musterstadt GmbH · Werkstraße 1 · 12345 Musterstadt

Lena Muster
Beispielweg 2
12345 Musterstadt

Musterstadt, 02.03.2026
Kundennummer: 100-4711

Ihre Jahresabrechnung Strom 2025

Sehr geehrte Frau Muster,

anbei erhalten Sie Ihre Abrechnung.
`;
const NEU = '2026-03-02 Jahresabrechnung Strom 2025.pdf';

/** Eine Organisation mit Kundennummer und genau ein Vertrag dazu: Der Brief gehört sicher dorthin. */
async function aufbau(namensregel?: string) {
  const einst = speicherEinstellungen();
  await einst.schreibe(DARF_EINSTELLUNG, { pakete: 'lokal', selbst: 'alles', hoechstens: {}, herkunft: 'neu' });
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: einst });
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: lena } = await konten.einrichten({ email: 'lena@example.org', name: 'Lena Muster', passwort: 'ein-langes-passwort' });
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const register = [
    { key: 'allgemein', name: 'Allgemein', art: 'felder' as const },
    { key: 'dokumente', name: 'Dokumente', art: 'dokumente' as const },
  ];
  const organisation = await d.mappentypen.legeTypAn({
    name: 'Organisation',
    schluessel: 'organisation',
    felder: [
      { key: 'name', label: 'Name', typ: 'text', pflicht: true, erkennung: {}, wiederfinden: true },
      { key: 'kundennummer', label: 'Kundennummer', typ: 'text', erkennung: { art: 'nummer' }, wiederfinden: true },
    ],
    register,
  });
  const vertrag = await d.mappentypen.legeTypAn({
    name: 'Vertrag',
    felder: [
      { key: 'titel', label: 'Titel', typ: 'text', pflicht: true },
      { key: 'partner', label: 'Vertragspartner', typ: 'referenz', zielTyp: organisation.id },
    ],
    register: [register[0], { ...register[1], ...(namensregel ? { namensregel } : {}) }],
  });
  await d.mappentypen.aendereTyp(vertrag.id, { ...vertrag, autoZuordnen: true });
  const sw = await d.mappen.legeMappeAn(
    { typId: organisation.id, werte: { name: 'Stadtwerke Musterstadt', kundennummer: '100-4711' } },
    lena.id,
  );
  const strom = await d.mappen.legeMappeAn({ typId: vertrag.id, werte: { titel: 'Strom', partner: sw.id } }, lena.id);
  const ich = { id: lena.id, rolle: 'admin' };
  const z = await d.rechtepruefung.zugriff(ich);
  /** Post mit einem Dokument; der Volltext stößt die Erkennung an, sie ordnet zu. */
  const brief = async (name: string, text = BRIEF) => {
    const post = await d.post.legePostAn({ betreff: 'Brief' }, { id: lena.id, name: 'Lena Muster' });
    const { dokument } = await d.dokumente.ladeHoch(
      post.id,
      { register: 'dokumente', name, typ: 'application/pdf' },
      Buffer.from(`%PDF-1.4 ${name} ${post.id}`),
      lena.id,
    );
    await d.volltexte.schreibeVolltext(dokument.id, { text }, { id: lena.id, herkunft: 'Test', paket: false });
    assert.equal((await d.dokumente.holeDokument(dokument.id)).mappeId, strom.id, 'von selbst zugeordnet');
    return { post, id: dokument.id };
  };
  const name = async (id: string) => (await d.dokumente.holeDokument(id)).name;
  const benannt = async () => (await d.nachsehen.liste({ ich, z }, { offen: true })).filter((e) => e.art === 'benannt');
  const eintrag = async (art: string) => (await d.nachsehen.liste({ ich, z }, { offen: true })).find((e) => e.art === art)!;
  return { d, ich, w: { ich, z }, z, strom, brief, name, benannt, eintrag };
}

describe('Passender Name bei von selbst zugeordneter Post (#2608)', () => {
  it('statt des Scannernamens; „Zum Nachsehen“ zeigt beide Namen, die Historie auch', async () => {
    const x = await aufbau();
    const { post, id } = await x.brief('Scan_0001.pdf');
    assert.equal(await x.name(id), NEU);
    assert.equal((await x.d.dokumente.holeDokument(id)).nameOriginal, 'Scan_0001.pdf');
    const [e, ...rest] = await x.benannt();
    assert.deepEqual(rest, []);
    assert.deepEqual([e.mappe, e.post, e.darf], [x.strom.id, post.id, true]);
    assert.deepEqual([e.labels, e.texte], [{ [id]: 'Scan_0001.pdf' }, { [id]: NEU }]);
    const h = (await x.d.mappenHistorie.historie(x.strom.id)).find((y) => y.art === 'dokument_umbenannt')!;
    assert.deepEqual([h.daten.automatisch, h.daten.vorher, h.daten.dokument], [true, 'Scan_0001.pdf', NEU]);
  });

  it('ein Name, der schon etwas sagt, bleibt – auch der aus der Namensregel, selbst wenn er nur ein Datum ist', async () => {
    const x = await aufbau();
    const a = await x.brief('Abrechnung vom Versorger.pdf');
    assert.equal(await x.name(a.id), 'Abrechnung vom Versorger.pdf');
    assert.deepEqual(await x.benannt(), []);

    const mitRegel = await aufbau('{eingang}');
    const b = await mitRegel.brief('Scan_0001.pdf');
    assert.match(await mitRegel.name(b.id), /^[\d.-]+\.pdf$/);
    assert.deepEqual(await mitRegel.benannt(), []);
  });

  it('der erkannte Absender zählt auch nach dem Zuordnen, obwohl in der Mappe mehr liegt', async () => {
    const x = await aufbau();
    const ohneBetreff = 'Musterstadt, 02.03.2026\nKundennummer: 100-4711\nGesamtbetrag 84,20 €';
    await x.brief('Erster Brief.pdf');
    const { id } = await x.brief('IMG0042.pdf', ohneBetreff);
    assert.equal(await x.name(id), '2026-03-02 Stadtwerke Musterstadt.pdf');
  });

  it('Rückgängig am Eintrag nimmt nur den Namen zurück, das Dokument bleibt in der Mappe', async () => {
    const x = await aufbau();
    const { id } = await x.brief('Scan_0001.pdf');
    const r = await x.d.nachsehen.rueckgaengig((await x.eintrag('benannt')).id, x.w);
    assert.equal(r.hinweis, undefined);
    assert.equal(await x.name(id), 'Scan_0001.pdf');
    assert.equal((await x.d.dokumente.holeDokument(id)).mappeId, x.strom.id);
  });

  it('seitdem umbenannt: bleibt, mit Grund in Worten', async () => {
    const x = await aufbau();
    const { id } = await x.brief('Scan_0001.pdf');
    await x.d.dokumente.benenneDokument(id, { name: 'Strom 2025' }, x.ich.id);
    await assert.rejects(x.d.nachsehen.rueckgaengig((await x.eintrag('benannt')).id, x.w), /seitdem umbenannt/);
    assert.equal(await x.name(id), 'Strom 2025.pdf');
  });

  it('Zuordnung rückgängig nimmt den Namen mit – hier und aus der Aufgabe', async () => {
    const x = await aufbau();
    const a = await x.brief('Scan_0001.pdf');
    const r = await x.d.nachsehen.rueckgaengig((await x.eintrag('zugeordnet')).id, x.w);
    assert.equal(r.hinweis, undefined);
    assert.equal((await x.d.dokumente.holeDokument(a.id)).mappeId, a.post.id);
    assert.equal(await x.name(a.id), 'Scan_0001.pdf');
    assert.deepEqual(await x.benannt(), []);

    const b = await x.brief('Scan_0002.pdf');
    const { aufgabe } = await x.eintrag('zugeordnet');
    await x.d.post.automatikRueckgaengig(aufgabe!, x.ich, x.z);
    await x.d.nachsehen.rueckgaengigAusAufgabe(aufgabe!, x.w);
    assert.equal(await x.name(b.id), 'Scan_0002.pdf');
  });
});
