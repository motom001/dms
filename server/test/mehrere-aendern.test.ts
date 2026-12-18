/**
 * Felder für mehrere Mappen auf einmal ändern (#1414): Recht an der Rolle, Vorschau über verschiedene Mappentypen, der
 * Lauf Mappe für Mappe mit Historie, Automatisierungen (eine setzt zurück, eine schlägt fehl), Abbrechen und
 * gleichzeitige Änderungen desselben und eines anderen Felds. Arbeitsspeicher und – mit TEST_DATABASE_URL –
 * PostgreSQL. Erfundene Beispieldaten: Rechnungen und Verträge mit Kostenstellen.
 */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Automatisierungen, speicherAutomatisierungRepo } from '../src/automatisierung';
import '../src/automatisierung/automatisierung-karten';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Fachfehler } from '../src/grundlagen/fehler';
import type { Zugriff } from '../src/kern';
import { Konten } from '../src/konten';
import { pgKontoRepo, speicherKontoRepo } from '../src/konten/konto-repo';
import { pgRepo } from '../src/repo/pg';
import { speicherRepo } from '../src/repo/speicher';
import { EREIGNISKATALOG } from '../../shared/src/ereignisse';
import type { MehrereAendernLauf } from '../../shared/src/mehrere-aendern';
import { eigeneDatenbank } from './hilfe-db';

const status = (s: number) => (e: unknown) => e instanceof Fachfehler && e.status === s;
const H = '00000000-0000-4000-8000-000000000001';

// Gebündelte Ereignisse (5 s) würden jeden Test um Sekunden je Mappe verlängern – hier ohne Bündeln.
const katalog = EREIGNISKATALOG['mappe.geaendert'] as { buendelS?: number };
const buendelS = katalog.buendelS;
before(() => {
  katalog.buendelS = 0;
});
after(() => {
  katalog.buendelS = buendelS;
});

async function aufbau(pg: boolean) {
  let repo = speicherRepo();
  let kontoRepo = speicherKontoRepo();
  if (pg) {
    const db = await eigeneDatenbank('mehrere_aendern');
    repo = pgRepo(db.sql, H) as never;
    kontoRepo = pgKontoRepo(db.sql, H) as never;
  }
  const d = new Dienst(repo, speicherDateien(), { einstellungen: speicherEinstellungen() });
  const konten = new Konten(kontoRepo, null, 'http://nas', d.systemtypen.benutzerspiegel());
  const { benutzer: admin } = await konten.einrichten({ email: 'verwalter@example.org', name: 'Vera', passwort: 'ein-langes-passwort' });
  const { benutzer: ben } = await konten.legeBenutzerAn({ email: 'ben@example.org', name: 'Ben' }, admin.id);
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  await konten.systemkonto('automatisierung');
  d.systemkonten = (k) => konten.systemkonto(k);
  const motor = new Automatisierungen({ dienst: d, repo: speicherAutomatisierungRepo() });
  d.ereignisse.abonniere('automatisierungen', (e) => motor.ereignis(e));
  const rechnung = await d.mappentypen.legeTypAn({
    name: 'Rechnung',
    titelVorlage: '{nr}',
    felder: [
      { key: 'nr', label: 'Nummer', typ: 'text' },
      { key: 'kostenstelle', label: 'Kostenstelle', typ: 'text' },
      { key: 'stand', label: 'Stand', typ: 'auswahl', optionen: ['offen', 'bezahlt'] },
      { key: 'notiz', label: 'Notiz', typ: 'text' },
    ],
  });
  const vertrag = await d.mappentypen.legeTypAn({
    name: 'Vertrag',
    titelVorlage: '{nr}',
    felder: [
      { key: 'nr', label: 'Nummer', typ: 'text' },
      { key: 'kostenstelle', label: 'Kostenstelle', typ: 'text' },
      { key: 'stand', label: 'Stand', typ: 'auswahl', optionen: ['aktiv', 'gekündigt'] },
    ],
  });
  const neu = (typId: string, werte: Record<string, unknown>) => d.mappen.legeMappeAn({ typId, werte }, admin.id);
  const r1 = await neu(rechnung.id, { nr: 'R-1', kostenstelle: 'K-1' });
  const r2 = await neu(rechnung.id, { nr: 'R-2' });
  const r3 = await neu(rechnung.id, { nr: 'R-3' });
  const v1 = await neu(vertrag.id, { nr: 'V-1' });
  const za = await d.rechtepruefung.zugriff({ id: admin.id, rolle: 'admin' });
  const zVera = { ...za, ich: { ...za.ich, verwaltung: ['*'] } } as Zugriff;
  const zb = await d.rechtepruefung.zugriff({ id: ben.id, rolle: 'mitglied' });
  const rolleTyp = (await d.mappentypen.listeTypen()).find((t) => t.system === 'rolle')!;
  const rolle = await neu(rolleTyp.id, { name: 'Buchhaltung', mehrere_aendern: true });
  const zBen = { ...zb, wer: { ...zb.wer, rollen: [rolle.id] } } as Zugriff;
  return { d, motor, admin, ben, rechnung, vertrag, r1, r2, r3, v1, zVera, zb, zBen, rolleTyp };
}

async function laufe(d: Dienst, z: Zugriff, eingabe: unknown): Promise<MehrereAendernLauf> {
  const l = await d.mehrereAendern.starte(z, eingabe);
  await d.mehrereAendern.warte(l.id);
  return d.mehrereAendern.stand(z, l.id);
}

for (const pg of [false, ...(process.env.TEST_DATABASE_URL ? [true] : [])]) {
  describe(`Felder für mehrere Mappen ändern (#1414)${pg ? ' – PostgreSQL' : ''}`, () => {
    it('Recht: Gesamte Verwaltung oder eine Rolle mit dem Recht, nie in einer Vertretung; die Rolle hat das Feld', async () => {
      const { d, zVera, zb, zBen, r1, rolleTyp } = await aufbau(pg);
      assert.ok(
        rolleTyp.felder.some((f) => f.key === 'mehrere_aendern' && f.typ === 'janein'),
        'Systemfeld an der Rolle',
      );
      assert.equal(await d.mehrereAendern.darf(zVera), true);
      assert.equal(await d.mehrereAendern.darf(zb), false);
      assert.equal(await d.mehrereAendern.darf(zBen), true);
      assert.equal(await d.mehrereAendern.darf(zBen, true), false, 'Vertretung');
      await assert.rejects(d.mehrereAendern.starte(zb, { ids: [r1.id], feld: 'notiz', wert: 'x' }), status(403));
      const v = await d.mehrereAendern.vorschau(zb, { ids: [r1.id] });
      assert.equal(v.darf, false);
    });

    it('Vorschau: gemeinsame Felder über Mappentypen, Zählung gesetzt und leer, Automatisierungen', async () => {
      const { d, motor, admin, zVera, r1, r2, r3, v1, rechnung } = await aufbau(pg);
      const ids = [r1.id, r2.id, r3.id, v1.id];
      const v = await d.mehrereAendern.vorschau(zVera, { ids });
      assert.equal(v.anzahl, 4);
      assert.deepEqual(
        v.felder.map((f) => f.key),
        ['nr', 'kostenstelle'],
        '„Stand“ hat andere Werte, „Notiz“ fehlt im Vertrag',
      );
      await motor.lege(
        {
          name: 'Kostenstelle melden',
          aktiv: true,
          wenn: { art: 'mappe.geaendert', typ: rechnung.id, felder: ['kostenstelle'] },
          dann: [{ id: 'm', art: 'email', an: [{ art: 'adresse', adresse: 'buchhaltung@example.org' }], betreff: 'x', text: 'y' }],
        } as never,
        admin.id,
      );
      const f = await d.mehrereAendern.vorschau(zVera, { ids, feld: 'kostenstelle', modus: 'leere', wert: 'K-2' });
      assert.equal(f.feld?.gesetzt, 1);
      assert.equal(f.feld?.leer, 3);
      assert.equal(f.feld?.aendern, 3);
      assert.equal(f.feld?.ausgelassen, 1);
      assert.equal(f.feld?.liste[0].grund, 'gesetzt');
      assert.deepEqual(
        f.feld?.automatisierungen.map((a) => [a.name, a.aussen]),
        [['Kostenstelle melden', true]],
      );
    });

    it('Lauf: nur leere füllen, überschreiben, leeren – mit Historie je Mappe und Benachrichtigung', async () => {
      const { d, admin, zVera, r1, r2, r3, v1 } = await aufbau(pg);
      const ids = [r1.id, r2.id, r3.id, v1.id];
      const l = await laufe(d, zVera, { ids, feld: 'kostenstelle', modus: 'leere', wert: 'K-2' });
      assert.equal(l.zustand, 'fertig');
      assert.deepEqual([l.geaendert, l.ausgelassen, l.nichtUebernommen], [3, 1, 0]);
      assert.equal(l.liste[0].id, r1.id);
      assert.equal((await d.kern.repo.holeMappe(r1.id))!.werte.kostenstelle, 'K-1', 'gesetzter Wert bleibt');
      assert.equal((await d.kern.repo.holeMappe(v1.id))!.werte.kostenstelle, 'K-2');
      const h = (await d.kern.repo.historie(r2.id)).find((x) => x.art === 'geaendert');
      assert.equal((h?.daten.massenaenderung as { lauf?: string })?.lauf, l.id, 'Historie gekennzeichnet');
      const note = (await d.kern.repo.offeneAufgaben({ mappeIds: [admin.id] })).find((a) => a.art === 'aenderung');
      assert.match(note?.text ?? '', /Kostenstelle.*3 von 4/, 'Benachrichtigung am Ende');
      const u = await laufe(d, zVera, { ids, feld: 'kostenstelle', modus: 'ueberschreiben', wert: 'K-3' });
      assert.deepEqual([u.geaendert, u.ausgelassen], [4, 0]);
      const leer = await laufe(d, zVera, { ids: [r1.id, r2.id], feld: 'kostenstelle', modus: 'leeren' });
      assert.equal(leer.geaendert, 2);
      assert.equal((await d.kern.repo.holeMappe(r1.id))!.werte.kostenstelle ?? null, null);
      await assert.rejects(laufe(d, zVera, { ids, feld: 'stand', wert: 'offen' }), status(422), 'kein gemeinsames Feld');
    });

    it('Läufe anderer Personen sind nicht zu sehen und nicht abzubrechen', async () => {
      const { d, zVera, zBen, r1, r2 } = await aufbau(pg);
      const l = await laufe(d, zVera, { ids: [r1.id, r2.id], feld: 'notiz', wert: 'geprüft' });
      assert.equal(l.geaendert, 2);
      await assert.rejects(d.mehrereAendern.stand(zBen, l.id), status(404));
      await assert.rejects(d.mehrereAendern.abbrechen(zBen, l.id), status(404));
    });

    it('Automatisierungen: eine setzt den Wert zurück, eine schlägt fehl – „nicht übernommen“ mit Namen', async () => {
      const { d, motor, admin, zVera, r1, r2, rechnung, vertrag, v1 } = await aufbau(pg);
      await motor.lege(
        {
          name: 'Kostenstelle zurück',
          aktiv: true,
          wenn: { art: 'mappe.geaendert', typ: rechnung.id, felder: ['kostenstelle'] },
          dann: [{ id: 'f', art: 'feld', werte: { kostenstelle: 'K-1' } }],
        } as never,
        admin.id,
      );
      await motor.lege(
        {
          name: 'Stand kaputt',
          aktiv: true,
          wenn: { art: 'mappe.geaendert', typ: vertrag.id, felder: ['kostenstelle'] },
          dann: [{ id: 'f', art: 'feld', werte: { stand: 'gibt-es-nicht' } }],
        } as never,
        admin.id,
      );
      const l = await laufe(d, zVera, { ids: [r1.id, r2.id, v1.id], feld: 'kostenstelle', wert: 'K-9' });
      assert.equal(l.zustand, 'fertig');
      assert.equal(l.nichtUebernommen, 3, JSON.stringify(l.liste));
      const zurueck = l.liste.filter((x) => x.grund === 'automatisierung');
      assert.equal(zurueck.length, 2, 'R-1 und R-2 setzt die Automatisierung zurück');
      assert.match(zurueck[0].text, /Kostenstelle zurück/);
      const fehler = l.liste.find((x) => x.grund === 'fehler');
      assert.match(fehler?.text ?? '', /Stand kaputt/);
      assert.ok(fehler?.automatisierung);
    });

    it('gleichzeitig: dasselbe Feld zwischendurch geändert – ausgelassen; ein anderes Feld hält nicht auf', async () => {
      const { d, admin, zVera, r1, r2, r3 } = await aufbau(pg);
      const za = await d.rechtepruefung.zugriff({ id: admin.id, rolle: 'admin' });
      const orig = d.mappen.aendereMappe.bind(d.mappen);
      let einmal = false;
      d.mappen.aendereMappe = (async (...a: Parameters<typeof orig>) => {
        if (!einmal) {
          einmal = true;
          await new Promise((r) => setTimeout(r, 5));
          await orig(r2.id, { werte: { kostenstelle: 'K-7' } }, admin.id, za);
          await orig(r3.id, { werte: { notiz: 'anderes Feld' } }, admin.id, za);
        }
        return orig(...a);
      }) as typeof orig;
      const l = await laufe(d, zVera, { ids: [r1.id, r2.id, r3.id], feld: 'kostenstelle', wert: 'K-5' });
      assert.deepEqual([l.geaendert, l.ausgelassen], [2, 1], JSON.stringify(l.liste));
      assert.equal(l.liste[0].id, r2.id);
      assert.equal(l.liste[0].grund, 'zwischendurch');
      assert.equal(l.liste[0].name, 'Vera');
      assert.equal((await d.kern.repo.holeMappe(r2.id))!.werte.kostenstelle, 'K-7', 'der neuere Wert bleibt');
      assert.equal((await d.kern.repo.holeMappe(r3.id))!.werte.kostenstelle, 'K-5');
    });

    it('Abbrechen: Der Lauf hört nach der laufenden Mappe auf', async () => {
      const { d, zVera, r1, r2, r3 } = await aufbau(pg);
      const orig = d.mappen.aendereMappe.bind(d.mappen);
      let lauf = '';
      d.mappen.aendereMappe = (async (...a: Parameters<typeof orig>) => {
        if (lauf) await d.mehrereAendern.abbrechen(zVera, lauf);
        return orig(...a);
      }) as typeof orig;
      const l = await d.mehrereAendern.starte(zVera, { ids: [r1.id, r2.id, r3.id], feld: 'notiz', wert: 'x' });
      lauf = l.id;
      await d.mehrereAendern.warte(l.id);
      const s = await d.mehrereAendern.stand(zVera, l.id);
      assert.equal(s.zustand, 'abgebrochen');
      assert.ok(s.geaendert < 3, `geändert ${s.geaendert}`);
    });
  });
}
