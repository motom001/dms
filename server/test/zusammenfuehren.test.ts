/**
 * Doppelte zusammenführen (#1554): Vorschau mit den Unterschieden, Wahl je Feld, Verweise anderer Mappen und Post auf die
 * bleibende, Dokumente und Notizen mit, die zweite im Papierkorb (wiederherstellbar), Historie an beiden. Rechte: beide
 * ändern, die zweite löschen, verweisende Mappen ändern. Arbeitsspeicher und – mit TEST_DATABASE_URL – PostgreSQL.
 * Erfundene Beispieldaten: eine Musterbank, doppelt angelegt.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { NICHTS, type Regelwerk } from '../../shared/src/rechte';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Fachfehler } from '../src/grundlagen/fehler';
import { Konten } from '../src/konten';
import { pgKontoRepo, speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';
import { pgRepo } from '../src/repo/pg';
import { eigeneDatenbank } from './hilfe-db';

const status = (s: number) => (e: unknown) => e instanceof Fachfehler && e.status === s;
const H = '00000000-0000-4000-8000-000000000001';

async function aufbau(pg: boolean) {
  let repo = speicherRepo();
  let kontoRepo = speicherKontoRepo();
  if (pg) {
    const db = await eigeneDatenbank('zusammenfuehren');
    repo = pgRepo(db.sql, H) as never;
    kontoRepo = pgKontoRepo(db.sql, H) as never;
  }
  const einstellungen = speicherEinstellungen();
  await einstellungen.schreibe('papierkorb_tage', 30);
  const d = new Dienst(repo, speicherDateien(), { einstellungen });
  const konten = new Konten(kontoRepo, null, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: admin } = await konten.einrichten({ email: 'verwalter@example.org', name: 'Vera', passwort: 'ein-langes-passwort' });
  const { benutzer: ben } = await konten.legeBenutzerAn({ email: 'ben@example.org', name: 'Ben' }, admin.id);
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const reg = [
    { key: 'daten', name: 'Daten', art: 'felder' as const },
    { key: 'dok', name: 'Unterlagen', art: 'dokumente' as const },
  ];
  const org = await d.mappentypen.legeTypAn({
    name: 'Organisation',
    titelVorlage: '{name}',
    felder: [
      { key: 'name', label: 'Name', typ: 'text' },
      { key: 'iban', label: 'IBAN', typ: 'text' },
      { key: 'ort', label: 'Ort', typ: 'text' },
    ],
    register: reg,
  });
  const vertrag = await d.mappentypen.legeTypAn({
    name: 'Vertrag',
    titelVorlage: '{nr}',
    felder: [
      { key: 'nr', label: 'Nummer', typ: 'text' },
      { key: 'partner', label: 'Partner', typ: 'referenz', zielTyp: org.id },
      { key: 'beteiligt', label: 'Beteiligt', typ: 'referenz', zielTyp: org.id, mehrfach: true },
    ],
    register: reg,
  });
  const za = await d.rechtepruefung.zugriff({ id: admin.id, rolle: 'admin' });
  const a = await d.mappen.legeMappeAn({ typId: org.id, werte: { name: 'Musterbank', ort: 'Musterstadt' } }, admin.id);
  const b = await d.mappen.legeMappeAn(
    { typId: org.id, werte: { name: 'Musterbank AG', iban: 'DE00 1234', ort: 'Musterstadt' } },
    admin.id,
  );
  const v1 = await d.mappen.legeMappeAn({ typId: vertrag.id, werte: { nr: 'V-1', partner: b.id } }, admin.id);
  const v2 = await d.mappen.legeMappeAn({ typId: vertrag.id, werte: { nr: 'V-2', partner: a.id, beteiligt: [a.id, b.id] } }, admin.id);
  await d.dokumente.ladeHoch(b.id, { register: 'dok', name: 'brief.pdf', typ: 'application/pdf' }, Buffer.from('%PDF-1.4 b'), admin.id);
  await d.mappenNotizen.legeNotizAn(b.id, 'Kundennummer 4711', admin.id);
  const post = await d.post.legePostAn({ betreff: 'Brief der Musterbank' }, { id: admin.id, name: 'Vera' }, za);
  await d.post.ordneZu(post.id, { ziel: b.id, dokumente: [] }, admin.id, za);
  return { d, repo, admin, ben, org, vertrag, a, b, v1, v2, post, za };
}

for (const pg of [false, ...(process.env.TEST_DATABASE_URL ? [true] : [])]) {
  describe(`Doppelte zusammenführen (#1554)${pg ? ' – PostgreSQL' : ''}`, () => {
    it('Vorschau: Felder mit verschiedenen Werten, Dokumente, Notizen, Verweise und Post', async () => {
      const { d, a, b, za } = await aufbau(pg);
      const v = await d.zusammenfuehren.vorschau(a.id, b.id, za);
      assert.deepEqual(
        v.felder.map((f) => [f.key, f.bleibtText, f.gehtText]),
        [
          ['name', 'Musterbank', 'Musterbank AG'],
          ['iban', '', 'DE00 1234'],
        ],
      );
      assert.equal(v.dokumente, 1);
      assert.equal(v.notizen, 1);
      assert.equal(v.verweise, 2);
      assert.equal(v.post, 1);
      assert.equal(v.gesperrt, 0);
      assert.equal(v.grund, undefined);
    });

    it('führt zusammen: gewählte Felder, Verweise und Post zeigen auf die bleibende, die zweite liegt im Papierkorb', async () => {
      const { d, repo, admin, a, b, v1, v2, post, za } = await aufbau(pg);
      const r = await d.zusammenfuehren.fuehreZusammen(a.id, { mit: b.id, felder: { iban: 'geht' } }, admin.id, za);
      assert.equal(r.mappe.werte.name, 'Musterbank', 'Name der bleibenden bleibt');
      assert.equal(r.mappe.werte.iban, 'DE00 1234', 'IBAN der zweiten gewählt');
      assert.equal((await repo.holeMappe(v1.id))!.werte.partner, a.id);
      assert.deepEqual((await repo.holeMappe(v2.id))!.werte.beteiligt, [a.id], 'keine doppelten Einträge');
      assert.deepEqual((await repo.holeMappe(post.id))!.werte.bezug, [a.id]);
      assert.equal((await repo.listeDokumente(a.id)).length, 1);
      assert.equal((await repo.notizen(a.id)).length, 1);
      assert.equal(await repo.holeMappe(b.id), undefined, 'die zweite ist weg');
      const korb = await d.papierkorbVerwaltung.papierkorb({ id: admin.id, rolle: 'admin' } as never);
      assert.ok(JSON.stringify(korb).includes(b.id), 'und liegt im Papierkorb');
      const h = await repo.historie(a.id);
      const e = h.find((x) => x.art === 'zusammengefuehrt')!;
      assert.equal(e.daten.mit, b.id);
      assert.deepEqual(e.daten.verworfen, ['Name: Musterbank AG'], 'der verworfene Wert steht in der Historie');
      // Wiederherstellen geht – leer, mit ihrer eigenen Historie.
      await d.papierkorbVerwaltung.stelleWiederHer(b.id, { id: admin.id, rolle: 'admin' } as never);
      assert.ok(await repo.holeMappe(b.id));
      assert.ok((await repo.historie(b.id)).some((x) => x.art === 'zusammengefuehrt'));
    });

    it('lehnt ab: dieselbe Mappe, anderer Typ, ohne Recht zum Löschen, verweisende Mappe ohne Recht', async () => {
      const { d, repo, a, b, v1, ben, org, vertrag, za } = await aufbau(pg);
      await assert.rejects(d.zusammenfuehren.vorschau(a.id, a.id, za), status(422));
      await assert.rejects(d.zusammenfuehren.vorschau(a.id, v1.id, za), status(422));
      // Ben darf Organisationen ändern, aber nicht löschen.
      const ohneLoeschen: Regelwerk = { grund: { ...NICHTS, R: true, U: true, C: true }, regeln: [] };
      await d.berechtigungen.setzeBerechtigungen(org.id, ohneLoeschen, true);
      const zb = await d.rechtepruefung.zugriff({ id: ben.id, rolle: 'mitglied' });
      await assert.rejects(d.zusammenfuehren.vorschau(a.id, b.id, zb), status(403));
      // Mit Löschen, aber Verträge nur lesen: Die Vorschau nennt den Grund, Zusammenführen lehnt ab.
      await d.berechtigungen.setzeBerechtigungen(org.id, { grund: { ...NICHTS, R: true, U: true, D: true }, regeln: [] }, true);
      await d.berechtigungen.setzeBerechtigungen(vertrag.id, { grund: { ...NICHTS, R: true }, regeln: [] }, true);
      const zb2 = await d.rechtepruefung.zugriff({ id: ben.id, rolle: 'mitglied' });
      const v = await d.zusammenfuehren.vorschau(a.id, b.id, zb2);
      assert.equal(v.gesperrt, 2);
      assert.ok(v.grund);
      await assert.rejects(d.zusammenfuehren.fuehreZusammen(a.id, { mit: b.id }, ben.id, zb2), status(403));
      assert.ok(await repo.holeMappe(b.id), 'nichts geändert');
    });
  });
}
