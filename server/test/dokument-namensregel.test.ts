/**
 * Namensregel am Dokumentenregister (#1595): Name aus Feldern und Angaben des Dokuments, Endung bleibt, Zähler bei
 * gleichem Namen, ohne Werte bleibt der Name; beim Zuordnen aus der Post (verschieben, kopieren, auflösen) und auf
 * Wunsch („Nach Regel benennen“). Arbeitsspeicher. Namen und Firmen sind erfunden.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { dokumentnameAus, pruefeDokumentregel, type Feld, type Register } from '../../shared/src/model';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Fachfehler } from '../src/grundlagen/fehler';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';

const FELDER: Feld[] = [
  { key: 'datum', label: 'Datum', typ: 'datum' },
  { key: 'art', label: 'Art', typ: 'text' },
  { key: 'geheim', label: 'PIN', typ: 'passwort' },
] as Feld[];
const DOK = { mappe: 'Stromvertrag', eingang: '2026-11-03T09:00:00.000Z', dateiname: 'scan_0042' };

describe('Name nach Regel (#1595, ohne Datenbank)', () => {
  it('setzt Felder, Filter und Angaben des Dokuments ein', () => {
    const w = { datum: '2026-11-03', art: 'Jahresabrechnung' };
    assert.equal(dokumentnameAus('{datum|datum:"JJJJ-MM-TT"} {art}', { felder: FELDER }, w, DOK), '2026-11-03 Jahresabrechnung');
    assert.equal(dokumentnameAus('{mappe} – {dateiname}', { felder: FELDER }, {}, DOK), 'Stromvertrag – scan_0042');
    assert.equal(dokumentnameAus('{eingang|datum:"JJJJ-MM-TT"} Brief', { felder: FELDER }, {}, DOK), '2026-11-03 Brief');
  });
  it('ohne einen einzigen Wert leer – dann bleibt der Dateiname; leere Teile fallen samt Trenner weg', () => {
    assert.equal(dokumentnameAus('Rechnung {art}', { felder: FELDER }, {}, DOK), '');
    assert.equal(dokumentnameAus('{art} – {datum}', { felder: FELDER }, { art: 'Mahnung' }, DOK), 'Mahnung');
  });
  it('störende Zeichen werden zu „-“, ein Feld geht dem gleichnamigen Platzhalter vor', () => {
    assert.equal(dokumentnameAus('{art}', { felder: FELDER }, { art: 'Strom/Gas: 2026?' }, DOK), 'Strom-Gas- 2026');
    const mitFeld = [...FELDER, { key: 'mappe', label: 'Mappe', typ: 'text' }] as Feld[];
    assert.equal(dokumentnameAus('{mappe}', { felder: mitFeld }, { mappe: 'Eigenes Feld' }, DOK), 'Eigenes Feld');
  });
  it('prüft unbekannte Platzhalter, Passwörter und Filter', () => {
    assert.deepEqual(pruefeDokumentregel('{datum} {art} {mappe} {eingang} {dateiname} {angelegt}', FELDER), []);
    assert.equal(pruefeDokumentregel('{gibtsnicht}', FELDER).length, 1);
    assert.equal(pruefeDokumentregel('{geheim}', FELDER).length, 1);
    assert.equal(pruefeDokumentregel('{art|jahr}', FELDER).length, 1, 'jahr passt nur zu einem Datum');
  });
});

const DOKS: Register = { key: 'dokumente', name: 'Dokumente', art: 'dokumente', namensregel: '{datum|datum:"JJJJ-MM-TT"} {art}' };

async function aufbau() {
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: lena } = await konten.einrichten({ email: 'lena@example.org', name: 'Lena Muster', passwort: 'ein-langes-passwort' });
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const typ = await d.mappentypen.legeTypAn({
    name: 'Beleg',
    felder: FELDER.filter((f) => f.typ !== 'passwort'),
    register: [{ key: 'allgemein', name: 'Allgemein', art: 'felder', felder: ['datum', 'art'] }, DOKS],
  });
  const A = await d.rechtepruefung.zugriff({ id: lena.id, rolle: 'admin' });
  const brief = async (name = 'brief.pdf') => {
    const p = await d.post.legePostAn({ betreff: 'Brief' }, { id: lena.id, name: 'Lena Muster' });
    const dok = (
      await d.dokumente.ladeHoch(p.id, { register: 'dokumente', name, typ: 'application/pdf' }, Buffer.from(`%PDF-1.4 ${name}`), lena.id)
    ).dokument;
    return { post: p, dok };
  };
  const beleg = (werte: Record<string, string>) => d.mappen.legeMappeAn({ typId: typ.id, werte }, lena.id);
  return { d, lena, A, typ, brief, beleg };
}

describe('Namensregel beim Ablegen (#1595)', () => {
  it('speichert die Regel nur am Dokumentenregister und weist unbekannte Platzhalter ab', async () => {
    const x = await aufbau();
    assert.equal(x.typ.register.find((r) => r.key === 'dokumente')?.namensregel, DOKS.namensregel);
    await assert.rejects(
      x.d.mappentypen.aendereTyp(x.typ.id, { ...x.typ, register: [x.typ.register[0], { ...DOKS, namensregel: '{gibtsnicht}' }] }),
      (e: unknown) => e instanceof Fachfehler && e.status === 422,
    );
  });

  it('Post zuordnen: das Dokument heißt nach der Regel, Endung und ursprünglicher Name bleiben, Historie', async () => {
    const x = await aufbau();
    const ziel = await x.beleg({ datum: '2026-11-03', art: 'Jahresabrechnung' });
    const b = await x.brief();
    await x.d.post.ordneZu(b.post.id, { ziel: ziel.id }, x.lena.id, x.A);
    const dok = (await x.d.kern.repo.holeDokument(b.dok.id))!;
    assert.equal(dok.name, '2026-11-03 Jahresabrechnung.pdf');
    assert.equal(dok.nameOriginal, 'brief.pdf');
    const h = (await x.d.kern.repo.historie(ziel.id)).find((e) => e.art === 'dokument_umbenannt');
    assert.equal(h?.daten.regel, true);
  });

  it('gleicher Name im Register bekommt einen Zähler; als Kopie heißt die Kopie so, die Post behält ihren Namen', async () => {
    const x = await aufbau();
    const ziel = await x.beleg({ datum: '2026-11-03', art: 'Mahnung' });
    const a = await x.brief('a.pdf');
    await x.d.post.ordneZu(a.post.id, { ziel: ziel.id }, x.lena.id, x.A);
    const b = await x.brief('b.pdf');
    await x.d.post.ordneZu(b.post.id, { ziel: ziel.id, kopieren: true }, x.lena.id, x.A);
    const namen = (await x.d.kern.repo.listeDokumente(ziel.id)).map((d) => d.name).sort();
    assert.deepEqual(namen, ['2026-11-03 Mahnung (2).pdf', '2026-11-03 Mahnung.pdf']);
    assert.equal((await x.d.kern.repo.holeDokument(b.dok.id))!.name, 'b.pdf', 'das Original in der Post bleibt');
  });

  it('auflösen in eine neue Mappe benennt ebenso; ohne Werte bleibt der Name', async () => {
    const x = await aufbau();
    const leer = await x.beleg({});
    const a = await x.brief('scan.pdf');
    await x.d.post.ordneZu(a.post.id, { ziel: leer.id }, x.lena.id, x.A);
    assert.equal((await x.d.kern.repo.holeDokument(a.dok.id))!.name, 'scan.pdf');
    const neu = await x.beleg({ datum: '2026-12-01', art: 'Gutschrift' });
    const b = await x.brief('x.pdf');
    await x.d.post.ordneZu(b.post.id, { ziel: neu.id, aufloesen: true }, x.lena.id, x.A);
    const docs = await x.d.kern.repo.listeDokumente((await x.d.kern.repo.holeDokument(b.dok.id))!.mappeId);
    assert.ok(
      docs.some((d) => d.name === '2026-12-01 Gutschrift.pdf'),
      docs.map((d) => d.name).join(', '),
    );
  });

  it('„Nach Regel benennen“ für vorhandene Dokumente; Dateien hochgeladen ohne Regelaufruf bleiben, wie sie heißen', async () => {
    const x = await aufbau();
    const m = await x.beleg({ datum: '2026-10-15', art: 'Vertrag' });
    const dok = (
      await x.d.dokumente.ladeHoch(m.id, { register: 'dokumente', name: 'IMG_1234.jpg', typ: 'image/jpeg' }, Buffer.from('jpg'), x.lena.id)
    ).dokument;
    assert.equal(dok.name, 'IMG_1234.jpg', 'ladeHoch selbst benennt nicht – das tut die Route beim Hochladen in der Mappe');
    const neu = await x.d.dokumente.benenneDokument(dok.id, { nachRegel: true }, x.lena.id);
    assert.equal(neu.name, '2026-10-15 Vertrag.jpg');
    // Noch einmal: schon passend – nichts geschieht.
    const gleich = await x.d.dokumente.benenneDokument(dok.id, { nachRegel: true }, x.lena.id);
    assert.equal(gleich.name, '2026-10-15 Vertrag.jpg');
    assert.equal((await x.d.kern.repo.historie(m.id)).filter((e) => e.art === 'dokument_umbenannt').length, 1);
  });
});
