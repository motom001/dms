/** Titel anderer Mappen in Historie, Konflikt und Vorschau: nur, wenn der Leser diese Mappen lesen darf (#124). */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Historieneintrag } from '../../shared/src/model';
import { ALLES, NICHTS } from '../../shared/src/rechte';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Fachfehler } from '../src/grundlagen/fehler';
import { routen } from '../src/http/routen';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';
import { imModus } from './hilfen';

const VERBORGEN = 'nicht sichtbare Mappe';

/** Max sieht Vorgänge und Firmen, aber keine Akten. */
async function aufbau() {
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: admin } = await konten.einrichten({ email: 'admin@example.org', name: 'Admin', passwort: 'ein-langes-passwort' });
  const max = (await konten.legeBenutzerAn({ email: 'max@example.org', name: 'Max' }, admin.id)).benutzer;
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const felder = [{ key: 'name', label: 'Name', typ: 'text' }];
  const akte = await d.mappentypen.legeTypAn({ name: 'Akte', felder });
  const firma = await d.mappentypen.legeTypAn({ name: 'Firma', felder });
  const vorgang = await d.mappentypen.legeTypAn({
    name: 'Vorgang',
    felder: [
      { key: 'nr', label: 'Nr', typ: 'text' },
      { key: 'bezug', label: 'Bezug', typ: 'referenz', zielTypen: [akte.id, firma.id], mehrfach: true },
      { key: 'firma', label: 'Firma', typ: 'referenz', zielTyp: firma.id },
    ],
  });
  await d.berechtigungen.setzeBerechtigungen(akte.id, { grund: NICHTS, regeln: [] }, true);
  for (const typ of [firma, vorgang]) await d.berechtigungen.setzeBerechtigungen(typ.id, { grund: ALLES, regeln: [] }, true);
  const lege = (typId: string, werte: Record<string, unknown>) => d.mappen.legeMappeAn({ typId, werte }, admin.id);
  const geheim = await lege(akte.id, { name: 'Geheimsache' });
  const muster = await lege(firma.id, { name: 'Muster GmbH' });
  const tab = routen(d, konten, {});
  const historie = async (id: string, wer: string): Promise<Historieneintrag[]> => {
    const b = (await konten.listeBenutzer()).find((x) => x.id === wer)!;
    // Admin im Verwaltungsmodus: liest alles.
    const benutzer = b.verwaltung?.length ? imModus(b) : b;
    const r = tab.find((x) => x.methode === 'GET' && x.pfad === '/api/mappen/:id/historie')!;
    const a = await r.handler({ body: {}, params: { id }, query: {}, ip: '1', benutzer } as never);
    return (a as { body: Historieneintrag[] }).body;
  };
  return { d, admin, max, akte, firma, vorgang, geheim, muster, lege, historie };
}

describe('Historie: Titel nicht lesbarer Mappen', () => {
  it('Feldänderung: nur der Titel der nicht lesbaren Mappe ist verborgen, Ids gehen nicht hinaus', async () => {
    const x = await aufbau();
    const m = await x.lege(x.vorgang.id, { nr: '1', bezug: [x.geheim.id, x.muster.id], firma: x.muster.id });
    const text = JSON.stringify(await x.historie(m.id, x.max.id));
    assert.doesNotMatch(text, /Geheimsache/);
    assert.doesNotMatch(text, /"verweise"/);
    const je = new Map((await x.historie(m.id, x.max.id))[0].daten.aenderungen!.map((a) => [a.feld, a.neu]));
    assert.equal(je.get('bezug'), `${VERBORGEN}, Muster GmbH`);
    assert.equal(je.get('firma'), 'Muster GmbH');
    assert.equal(je.get('nr'), '1');
    const admin = await x.historie(m.id, x.admin.id);
    assert.equal(admin[0].daten.aenderungen!.find((a) => a.feld === 'bezug')!.neu, 'Geheimsache, Muster GmbH');
    assert.doesNotMatch(JSON.stringify(admin), /"verweise"/);
  });

  it('Einträge ohne Ids (von früher): verborgen, außer der Leser darf alle Ziele lesen', async () => {
    const x = await aufbau();
    const m = await x.lege(x.vorgang.id, { nr: '1' });
    const aenderungen = [
      { feld: 'bezug', label: 'Bezug', alt: '', neu: 'Geheimsache' },
      { feld: 'firma', label: 'Firma', alt: 'Alte GmbH', neu: 'Muster GmbH' },
    ];
    await x.d.mappenHistorie.notiere(m.id, x.admin.id, 'geaendert', { aenderungen });
    const [e] = await x.historie(m.id, x.max.id);
    assert.deepEqual(e.daten.aenderungen, [{ ...aenderungen[0], neu: VERBORGEN }, aenderungen[1]]);
  });

  it('Zuordnung und Zusammenführen: Text ohne Titel, ohne Link und ohne Typ', async () => {
    const x = await aufbau();
    const m = await x.lege(x.vorgang.id, { nr: '1' });
    const daten = { text: 'Zugeordnet zu „Geheimsache“', ziel: x.geheim.id, zielTyp: x.akte.id, dokumente: 1 };
    await x.d.mappenHistorie.notiere(m.id, x.admin.id, 'zugeordnet', daten);
    await x.d.mappenHistorie.notiere(m.id, x.admin.id, 'zugeordnet', {
      ...daten,
      text: 'Zu „Muster“',
      ziel: x.muster.id,
      zielTyp: x.firma.id,
    });
    await x.d.mappenHistorie.notiere(m.id, x.admin.id, 'zusammengefuehrt', {
      text: 'Mit „2“ zusammengeführt',
      verworfen: ['Bezug: Geheimsache', 'Nr: 2'],
    });
    const [zusammen, offen, zu] = await x.historie(m.id, x.max.id);
    assert.deepEqual(zu.daten, { text: 'Betrifft eine nicht sichtbare Mappe', dokumente: 1 });
    assert.equal(offen.daten.text, 'Zu „Muster“');
    assert.deepEqual(zusammen.daten.verworfen, [`Bezug: ${VERBORGEN}`, 'Nr: 2']);
    assert.equal((await x.historie(m.id, x.admin.id))[2].daten.text, daten.text);
  });

  it('Werte als Text („Zum Nachsehen“): Titel nur, soweit lesbar', async () => {
    const x = await aufbau();
    const typ = (await x.d.kern.repo.holeTyp(x.vorgang.id))!;
    const z = await x.d.rechtepruefung.zugriff({ id: x.max.id, rolle: 'mitglied' });
    const [a] = await x.d.mappenHistorie.werteFuer(typ, { bezug: [x.geheim.id] }, z);
    assert.deepEqual(a, { feld: 'bezug', label: 'Bezug', alt: '', neu: VERBORGEN });
  });

  it('Gleichzeitig bearbeiten und Zusammenführen: Vergleich ohne den Titel', async () => {
    const x = await aufbau();
    const m = await x.lege(x.vorgang.id, { nr: '1' });
    const n = await x.lege(x.vorgang.id, { nr: '2', bezug: [x.geheim.id] });
    const z = await x.d.rechtepruefung.zugriff({ id: x.max.id, rolle: 'mitglied' });
    const v = await x.d.zusammenfuehren.vorschau(m.id, n.id, z);
    assert.equal(v.felder.find((f) => f.key === 'bezug')!.gehtText, VERBORGEN);
    const stand = '2000-01-01T00:00:00.000Z';
    await x.d.mappen.aendereMappe(m.id, { werte: { bezug: [x.geheim.id] } }, x.admin.id);
    await assert.rejects(x.d.mappen.aendereMappe(m.id, { werte: { bezug: [x.muster.id] }, stand }, x.max.id, z), (e: Fachfehler) => {
      const [k] = (e.details as { konflikte: Array<{ aktuell: string; deins: string }> }).konflikte;
      assert.deepEqual([k.aktuell, k.deins], [VERBORGEN, 'Muster GmbH']);
      return e.status === 409;
    });
  });
});
