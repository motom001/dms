/**
 * Wege zu einer Rolle (#2244, #2245): Kennung, „An“ der Post, „Post für <Rolle>“, Automatisierung („eine für die Rolle“ oder
 * „jedem eine“), Ordner `rolle-<kennung>` im Eingangsordner, Zusammenfassung per E-Mail, Rolle löschen und Rolle verlassen.
 */
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import type { KatalogEreignis } from '../../shared/src/ereignisse';
import type { Aufgabe } from '../../shared/src/model';
import { rollenkennungAus } from '../../shared/src/rollen';
import { Aufgabenmail } from '../src/aufgaben/aufgabenmail';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Fachfehler } from '../src/grundlagen/fehler';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { Eingangsordner, EINGANG_STANDARD } from '../src/post/eingangsordner';
import { speicherRepo } from '../src/repo/speicher';
import { postFuerDich } from './hilfen';

const status = (s: number, text?: RegExp) => (e: unknown) => e instanceof Fachfehler && e.status === s && (!text || text.test(e.message));

/** Demo-Tischlerei: Petra verwaltet, Lena und Jonas machen die Buchhaltung, Markus nicht. */
async function aufbau() {
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: petra } = await konten.einrichten({ email: 'petra@example.org', name: 'Petra', passwort: 'ein-langes-passwort' });
  const neu = async (name: string) =>
    (await konten.legeBenutzerAn({ email: `${name.toLowerCase()}@example.org`, name }, petra.id)).benutzer;
  const [lena, jonas, markus] = [await neu('Lena'), await neu('Jonas'), await neu('Markus')];
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const { rolle, post } = await d.kern.system();
  const legeRolle = (name: string) => d.mappen.legeMappeAn({ typId: rolle.id, werte: { name } }, petra.id);
  const gib = (id: string, rollen: string[]) => d.postSystemmappen.setzeRollen(id, rollen, petra.id);
  const buch = await legeRolle('Buchhaltung');
  await gib(lena.id, [buch.id]);
  await gib(jonas.id, [buch.id]);
  const offen = async (b: { id: string }) => (await d.vertretung.meineAufgaben({ id: b.id, rolle: 'mitglied' })) as Aufgabe[];
  const legePost = (an: string, betreff = 'Rechnung Holz-Beispiel') => d.post.legePostAn({ betreff, an }, { id: petra.id, name: 'Petra' });
  const systemrolle = async (kennung: string) => (await d.kern.repo.listeMappen(rolle.id)).find((x) => x.systemKennung === kennung)!;
  return { d, konten, petra, lena, jonas, markus, buch, rolle, post, legeRolle, gib, offen, legePost, systemrolle };
}

describe('Kennung einer Rolle (#2244)', () => {
  it('aus dem Namen: Umlaute, Sonderzeichen, kurz, lang und schon vergeben', () => {
    assert.equal(rollenkennungAus('Steuern und Finanzen'), 'steuern-und-finanzen');
    assert.equal(rollenkennungAus('  Büro & Küche! '), 'buero-kueche');
    assert.equal(rollenkennungAus('A'), 'rolle-a');
    assert.equal(rollenkennungAus('…'), 'rolle');
    assert.equal(rollenkennungAus('Einkauf', ['einkauf', 'einkauf-2']), 'einkauf-3');
    assert.ok(rollenkennungAus('x'.repeat(80), ['x'.repeat(40)]).length <= 40);
  });

  it('entsteht beim Anlegen, bleibt beim Umbenennen und lässt sich nur am Eingangsordner ändern', async () => {
    const { d, petra, buch, rolle, legeRolle } = await aufbau();
    assert.equal(buch.werte.kennung, 'buchhaltung');
    assert.equal((await legeRolle('Buchhaltung!')).werte.kennung, 'buchhaltung-2');
    const selbst = await d.mappen.legeMappeAn({ typId: rolle.id, werte: { name: 'Einkauf', kennung: 'anders' } }, petra.id);
    assert.equal(selbst.werte.kennung, 'einkauf', 'eingegebene Kennung zählt nicht');
    await d.mappen.aendereMappe(buch.id, { werte: { name: 'Finanzen' } }, petra.id);
    assert.equal((await d.kern.repo.holeMappe(buch.id))!.werte.kennung, 'buchhaltung');
    const { aendereRollenkennung } = d.postSystemmappen;
    const aendere = aendereRollenkennung.bind(d.postSystemmappen);
    await assert.rejects(aendere(buch.id, 'Mit Leerzeichen', petra.id), status(422));
    await assert.rejects(aendere(buch.id, 'einkauf', petra.id), status(409));
    await aendere(buch.id, 'finanzen', petra.id);
    assert.equal((await d.kern.repo.holeMappe(buch.id))!.werte.kennung, 'finanzen');
  });

  it('Bestand ohne Kennung bekommt sie beim Start; Systemrollen bleiben ohne', async () => {
    const { d, buch, rolle } = await aufbau();
    const m = (await d.kern.repo.holeMappe(buch.id))!;
    const { kennung: _, ...ohne } = m.werte;
    await d.kern.repo.aendereMappe(m.id, ohne, [], null);
    await d.systemtypen.sichereSystemtypen();
    const alle = await d.kern.repo.listeMappen(rolle.id);
    assert.equal(alle.find((x) => x.id === buch.id)!.werte.kennung, 'buchhaltung');
    assert.ok(alle.filter((x) => x.systemKennung).every((x) => !x.werte.kennung));
  });
});

describe('Post an eine Rolle (#2245)', () => {
  it('eine Aufgabe „Post für Buchhaltung“; das Ereignis nennt die Rolle; geht die Post an jemand anderen, erledigt sie sich', async () => {
    const { d, konten, petra, lena, jonas, markus, buch, offen, legePost } = await aufbau();
    const ereignisse: Array<{ art: string; daten: Record<string, unknown> }> = [];
    const echt = d.kern.ereignis.bind(d.kern);
    d.kern.ereignis = async (art, daten, von) => {
      ereignisse.push({ art, daten: daten as Record<string, unknown> });
      return echt(art, daten, von);
    };
    const { motor, automatisierung, verteile } = await postFuerDich(d, konten);
    await motor.aendere(
      automatisierung.id,
      { dann: automatisierung.dann.map((k) => ({ ...k, text: 'Post für {fuer_wen} – bitte zuordnen' })) },
      null,
    );
    const p = await legePost(buch.id);
    const e = ereignisse.find((x) => x.art === 'post.angelegt')!.daten;
    assert.deepEqual([e.an, e.fuer, e.rolle], [null, null, buch.id]);
    await verteile();
    const [a] = await offen(lena);
    assert.deepEqual([a.art, a.rolle, a.text, a.feldKey], ['post', buch.id, 'Post für Buchhaltung – bitte zuordnen', `an:${buch.id}`]);
    assert.deepEqual(
      (await offen(jonas)).map((x) => x.id),
      [a.id],
      'dieselbe Aufgabe',
    );
    assert.equal((await offen(markus)).length, 0);
    await d.mappen.aendereMappe(p.id, { werte: { an: markus.id } }, petra.id);
    await verteile();
    assert.equal((await offen(lena)).length, 0);
    assert.equal((await offen(markus))[0].text, 'Post für dich – bitte zuordnen');
  });

  it('nur eigene Rollen: „Mitglied“ geht nicht', async () => {
    const { d, petra, buch, legePost, systemrolle } = await aufbau();
    const mitglied = await systemrolle('rolle:mitglied');
    const p = await legePost(buch.id);
    await assert.rejects(d.mappen.aendereMappe(p.id, { werte: { an: mitglied.id } }, petra.id), status(422));
  });
});

describe('Automatisierung an eine Rolle (#2245)', () => {
  async function mitMotor() {
    const x = await aufbau();
    const { motor } = await postFuerDich(x.d, x.konten);
    const typ = await x.d.mappentypen.legeTypAn({ name: 'Vorgang', felder: [{ key: 'nr', label: 'Nummer', typ: 'text' }] });
    const m = await x.d.mappen.legeMappeAn({ typId: typ.id, werte: { nr: '7' } }, x.petra.id);
    const lauf = async (als: 'aufgabe' | 'benachrichtigung', empfaenger: Record<string, unknown>, trocken = false) => {
      const a = await motor.lege(
        {
          name: 'Prüfen',
          aktiv: true,
          wenn: { art: 'mappe.notiz', typ: typ.id },
          dann: [{ art: 'aufgabe', als, empfaenger: [empfaenger], text: 'Nr. {nr} für {fuer_wen}' }],
        },
        x.petra.id,
      );
      if (trocken) return motor.wiedergeben(a.id, m.id, true);
      const e: KatalogEreignis = {
        id: crypto.randomUUID(),
        art: 'mappe.notiz',
        daten: { mappe: m.id, typ: typ.id },
        ausloeser: { art: 'benutzer', id: x.petra.id, konto: x.petra.id },
        erstellt: new Date().toISOString(),
      };
      await motor.ereignis(e);
      return (await motor.laeufe(a.id))[0];
    };
    const an = async () => (await x.d.ohneLeserecht.alleAufgaben()).filter((a) => a.mappeId === m.id);
    return { ...x, lauf, an };
  }

  it('„eine für die Rolle“: eine Aufgabe mit dem Namen der Rolle im Text', async () => {
    const { buch, lauf, an } = await mitMotor();
    const l = await lauf('aufgabe', { art: 'rolle', id: buch.id, einer: true });
    assert.equal(l.zustand, 'abgeschlossen', JSON.stringify(l.schritte));
    assert.deepEqual(
      (await an()).map((a) => [a.rolle, a.empfaengerId, a.text]),
      [[buch.id, null, 'Nr. 7 für Buchhaltung']],
    );
  });

  it('„jedem eine“ (bestehende Karten ohne Angabe) und Benachrichtigungen gehen je an jedes Mitglied', async () => {
    const { buch, lena, jonas, lauf, an } = await mitMotor();
    await lauf('aufgabe', { art: 'rolle', id: buch.id });
    assert.deepEqual((await an()).map((a) => a.empfaengerId).sort(), [lena.id, jonas.id].sort());
    assert.ok((await an()).every((a) => !a.rolle && a.text === 'Nr. 7 für dich'));
    const { an: an2, lauf: lauf2, buch: buch2 } = await mitMotor();
    await lauf2('benachrichtigung', { art: 'rolle', id: buch2.id, einer: true });
    assert.equal((await an2()).length, 2);
    assert.ok((await an2()).every((a) => !a.rolle));
  });
});

describe('Ordner je Rolle im Eingangsordner (#2245)', () => {
  it('Ordner nur für angehakte Rollen; Post daraus ist an die Rolle gerichtet; eine neue Kennung benennt den Ordner um', async () => {
    const { d, konten, petra, buch, legeRolle } = await aufbau();
    const einkauf = await legeRolle('Einkauf');
    const ordner = await mkdtemp(join(tmpdir(), 'dms-rollen-'));
    const einstellungen = speicherEinstellungen();
    const e = new Eingangsordner(ordner, {
      dienst: d,
      einstellungen,
      benutzer: () => konten.listeBenutzer(),
      rollen: () => d.postSystemmappen.rollenMitKennung(),
      pause: () => null,
    });
    await einstellungen.schreibe('eingangsordner', { ...EINGANG_STANDARD, nachher: 'erledigt', rollen: [buch.id] });
    await e.ordnerFuerAlle('Petra');
    assert.ok(existsSync(join(ordner, 'rolle-buchhaltung')));
    assert.ok(!existsSync(join(ordner, 'rolle-einkauf')), 'nicht angehakt');
    await mkdir(join(ordner, 'rolle-einkauf'));
    await writeFile(join(ordner, 'rolle-buchhaltung', 'a.pdf'), '%PDF a');
    await writeFile(join(ordner, 'rolle-einkauf', 'b.pdf'), '%PDF b');
    await mkdir(join(ordner, 'rolle-lager'));
    await writeFile(join(ordner, 'rolle-lager', 'c.pdf'), '%PDF c');
    await e.pruefe();
    assert.equal(await e.pruefe(), 3);
    const post = await d.mappen.listeMappen((await d.eingangskanaele.postTyp()).id);
    const an = new Map(post.map((m) => [m.werte.betreff, m.werte.an ?? null]));
    assert.deepEqual([an.get('a'), an.get('b'), an.get('c')], [buch.id, einkauf.id, null]);
    assert.deepEqual((await e.stand()).ohnePerson, ['rolle-lager']);
    await d.postSystemmappen.aendereRollenkennung(buch.id, 'finanzen', petra.id);
    await e.pruefe();
    assert.ok(existsSync(join(ordner, 'rolle-finanzen')) && !existsSync(join(ordner, 'rolle-buchhaltung')));
    assert.equal((await e.stand()).rollen.find((r) => r.id === buch.id)?.kennung, 'finanzen');
  });
});

describe('Zusammenfassung per E-Mail (#2244)', () => {
  it('eigene Aufgaben zuerst, dann ein Abschnitt je Rolle', async () => {
    const { d, konten, petra, lena, buch, legePost } = await aufbau();
    const p = await legePost(buch.id);
    await d.vertretung.legeAufgabeAn(p.id, { rolle: buch.id, text: 'Rechnung prüfen' }, petra.id);
    await d.vertretung.legeAufgabeAn(p.id, { empfaengerId: lena.id, text: 'Selbst ansehen' }, petra.id);
    const texte: string[] = [];
    const mail = new Aufgabenmail(
      {
        benutzer: () => konten.listeBenutzer(),
        einstellungenVon: async () => ({}),
        aufgabenVon: (b) => d.vertretung.meineAufgaben(b),
        typName: async () => 'Post',
      },
      () => ({ sende: async (_an, _betreff, text) => void texte.push(String(text)) }),
      () => 'http://nas',
    );
    assert.equal((await mail.fuerAutomatisierung(lena.id, false)).gesendet, true);
    const [text] = texte;
    const stelle = (x: string) => {
      assert.ok(text.includes(x), `${x} fehlt in:\n${text}`);
      return text.indexOf(x);
    };
    assert.ok(stelle('Selbst ansehen') < stelle('Für Buchhaltung:'));
    assert.ok(stelle('Für Buchhaltung:') < stelle('Rechnung prüfen'));
  });
});

describe('Rolle löschen und verlassen (#2244)', () => {
  async function mitArbeit() {
    const x = await aufbau();
    const neu = await x.legePost(x.buch.id, 'Neu');
    const alt = await x.legePost(x.buch.id, 'Alt');
    await x.d.mappen.aendereMappe(alt.id, { werte: { stand: 'Erledigt' } }, x.petra.id);
    const a = await x.d.vertretung.legeAufgabeAn(neu.id, { rolle: x.buch.id, text: 'Rechnung prüfen' }, x.petra.id);
    const z = await x.d.rechtepruefung.zugriff({ id: x.petra.id, rolle: 'admin' });
    const anVon = async (id: string) => (await x.d.kern.repo.holeMappe(id))!.werte.an ?? null;
    return { ...x, neu, alt, a, z, anVon };
  }

  it('die Rückfrage zählt offene Aufgaben und neue Post', async () => {
    const { d, buch, z } = await mitArbeit();
    const { loeschbar } = await d.mappen.holeMappe(buch.id, z);
    assert.deepEqual([loeschbar.ok, (loeschbar as { rolle?: unknown }).rolle], [true, { aufgaben: 1, post: 1 }]);
  });

  it('mit Nachfolge: offene Aufgaben und neue Post gehen dorthin, Erledigtes verliert nur sein „An“', async () => {
    const { d, petra, markus, buch, neu, alt, a, z, anVon, offen } = await mitArbeit();
    await assert.rejects(
      d.loeschen.loescheMappe(buch.id, petra.id, z, { nachfolge: { rolle: buch.id } } as never),
      status(422),
      'nicht an sich selbst',
    );
    assert.ok(await d.kern.repo.holeMappe(buch.id));
    await d.loeschen.loescheMappe(buch.id, petra.id, z, { nachfolge: markus.id } as never);
    assert.deepEqual(
      (await offen(markus)).map((x) => x.id),
      [a.id],
    );
    assert.deepEqual([await anVon(neu.id), await anVon(alt.id)], [markus.id, null]);
  });

  it('ohne Nachfolge: Aufgaben liegen bei denen, die verwalten, „An“ ist leer', async () => {
    const { d, petra, lena, buch, neu, a, z, anVon, offen } = await mitArbeit();
    await d.loeschen.loescheMappe(buch.id, petra.id, z);
    assert.equal((await offen(lena)).length, 0);
    const x = (await d.kern.repo.holeAufgabe(a.id))!;
    assert.deepEqual([x.empfaengerId, x.rolle ?? null], [null, null]);
    assert.equal(await anVon(neu.id), null);
  });

  it('verlässt jemand die Rolle, nennt der Dienst, was er übernommen hat', async () => {
    const { d, jonas, buch, a, gib } = await mitArbeit();
    await d.vertretung.uebernehmen(a.id, { id: jonas.id, rolle: 'mitglied' });
    await gib(jonas.id, []);
    assert.deepEqual(await d.vertretung.uebernommenAus(jonas.id, [buch.id]), [{ rolle: buch.id, name: 'Buchhaltung', anzahl: 1 }]);
  });
});
