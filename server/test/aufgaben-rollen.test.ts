/**
 * Aufgaben für eine Rolle (#2244): eine Aufgabe, viele Augen. Wer sie sieht, zählt beim Lesen; einer erledigt sie für alle,
 * wer sich kümmert, übernimmt sie. Fehlen alle Mitglieder, sehen sie ihre Vertreter, sonst die Person für Aufgaben ohne
 * Empfänger. Ohne eigene Rolle ändert sich nichts.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Aufgabe } from '../../shared/src/model';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Fachfehler } from '../src/grundlagen/fehler';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';

const status = (s: number, text?: RegExp) => (e: unknown) => e instanceof Fachfehler && e.status === s && (!text || text.test(e.message));

async function aufbau() {
  const einst = speicherEinstellungen();
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: einst });
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: petra } = await konten.einrichten({ email: 'petra@example.org', name: 'Petra', passwort: 'ein-langes-passwort' });
  const neu = async (name: string) =>
    (await konten.legeBenutzerAn({ email: `${name.toLowerCase()}@example.org`, name }, petra.id)).benutzer;
  const lena = await neu('Lena');
  const jonas = await neu('Jonas');
  const markus = await neu('Markus');
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const { rolle } = await d.kern.system();
  const buch = await d.mappen.legeMappeAn({ typId: rolle.id, werte: { name: 'Buchhaltung' } }, petra.id);
  const gib = (id: string, rollen: string[]) => d.postSystemmappen.setzeRollen(id, rollen, petra.id);
  await gib(lena.id, [buch.id]);
  await gib(jonas.id, [buch.id]);
  const typ = await d.mappentypen.legeTypAn({ name: 'Vorgang', felder: [{ key: 'nr', label: 'Nummer', typ: 'text' }] });
  const m = await d.mappen.legeMappeAn({ typId: typ.id, werte: { nr: '1' } }, petra.id);
  const ereignisse: Array<{ art: string; daten: Record<string, unknown> }> = [];
  const echt = d.kern.ereignis.bind(d.kern);
  d.kern.ereignis = async (art, daten, von) => {
    ereignisse.push({ art, daten: daten as Record<string, unknown> });
    return echt(art, daten, von);
  };
  const ich = (b: { id: string }, rolle: 'admin' | 'mitglied' = 'mitglied') => ({ id: b.id, rolle });
  const offen = async (b: { id: string }) => (await d.vertretung.meineAufgaben(ich(b))) as Aufgabe[];
  const texte = async (id: string) =>
    (await d.mappenHistorie.historie(id)).filter((h) => h.art === 'aufgabe').map((h) => String(h.daten.text));
  const vergib = async (text = 'Bitte prüfen') =>
    (await d.ablaeufe.anwenden(m.id, 'aufgabe_vergeben', { rolle: buch.id, text }, petra.id)).aufgaben[0];
  const nutzer = async (id: string) => (await konten.listeBenutzer()).find((b) => b.id === id)!;
  const abwesend = async (id: string, vertreterId: string | null) =>
    konten.setzeAbwesenheit(await nutzer(id), id, vertreterId ? { an: true, vertreterId } : { an: false });
  return { d, konten, petra, lena, jonas, markus, buch, typ, m, ereignisse, ich, offen, texte, vergib, gib, abwesend, rolle };
}

describe('Aufgaben für eine Rolle (#2244)', () => {
  it('vergeben: eine Aufgabe, alle Mitglieder sehen sie, ein Ereignis mit Rolle; Zahlen und Liste zählen mit', async () => {
    const { d, lena, jonas, markus, buch, m, ereignisse, ich, offen, texte, vergib } = await aufbau();
    ereignisse.length = 0;
    const a = await vergib();
    assert.deepEqual([a.empfaengerId, a.rolle], [null, buch.id]);
    const neu = ereignisse.filter((e) => e.art === 'aufgabe.neu');
    assert.equal(neu.length, 1);
    assert.deepEqual([neu[0].daten.empfaenger, neu[0].daten.rolle], [null, buch.id]);
    for (const b of [lena, jonas]) {
      const [x] = await offen(b);
      assert.deepEqual([x.id, x.rolleName, x.vertretungsweise], [a.id, 'Buchhaltung', undefined]);
      assert.equal((await d.sichten.zaehler(ich(b))).eingang, 1);
      const s = await d.sichten.seite(ich(b), { sicht: 'eingang' });
      assert.equal(s.gesamt, 1);
      assert.equal((s as { aufgaben: Record<string, string> }).aufgaben[m.id], 'Für Buchhaltung: Bitte prüfen');
    }
    assert.equal((await offen(markus)).length, 0);
    assert.equal((await d.sichten.zaehler(ich(markus))).eingang, 0);
    assert.ok((await texte(m.id)).includes('für Buchhaltung: Bitte prüfen'));
  });

  it('nennt der Text die Rolle schon, steht sie in der Liste nicht doppelt (#2245)', async () => {
    const { d, lena, buch, m, ich, petra } = await aufbau();
    await d.vertretung.legeAufgabeAn(m.id, { text: 'Post für Buchhaltung – bitte zuordnen', rolle: buch.id }, petra.id);
    const s = (await d.sichten.seite(ich(lena), { sicht: 'eingang' })) as { aufgaben: Record<string, string> };
    assert.equal(s.aufgaben[m.id], 'Post für Buchhaltung – bitte zuordnen');
  });

  it('erledigt einer, ist sie für alle erledigt; der zweite erfährt, von wem', async () => {
    const { d, lena, jonas, markus, m, ich, offen, texte, vergib } = await aufbau();
    const a = await vergib();
    await assert.rejects(d.vertretung.erledigeAufgabe(a.id, ich(markus)), status(403));
    const e = await d.vertretung.erledigeAufgabe(a.id, ich(jonas));
    assert.equal(e.erledigtVon, jonas.id);
    assert.equal((await offen(lena)).length, 0);
    const zweiter = await d.vertretung.erledigeAufgabe(a.id, ich(lena));
    assert.match(zweiter.hinweis ?? '', /^Schon erledigt von Jonas um \d{1,2}:\d\d/);
    assert.equal((await texte(m.id)).filter((x) => x === 'erledigt, für Buchhaltung: Bitte prüfen').length, 1);
    await assert.rejects(d.vertretung.erledigeAufgabe(a.id, ich(markus)), status(403));
  });

  it('gleichzeitig zweimal Erledigt: ein Eintrag, ein Hinweis', async () => {
    const { d, lena, jonas, m, ich, texte, vergib } = await aufbau();
    const a = await vergib();
    const r = await Promise.all([d.vertretung.erledigeAufgabe(a.id, ich(lena)), d.vertretung.erledigeAufgabe(a.id, ich(jonas))]);
    assert.equal(r.filter((x) => x.hinweis).length, 1);
    assert.equal((await texte(m.id)).filter((x) => x.startsWith('erledigt')).length, 1);
  });

  it('übernehmen: wird eine eigene, die anderen sehen sie nicht mehr und erfahren, wer sich kümmert', async () => {
    const { d, lena, jonas, buch, m, ich, offen, texte, vergib, gib, ereignisse } = await aufbau();
    const a = await vergib();
    const u = await d.vertretung.uebernehmen(a.id, ich(jonas));
    assert.deepEqual([u.empfaengerId, u.rolle ?? null, u.vorherRolle], [jonas.id, null, buch.id]);
    assert.equal((await offen(lena)).length, 0);
    assert.equal((await offen(jonas))[0].vorherRolleName, 'Buchhaltung');
    assert.ok((await texte(m.id)).includes('hat die Aufgabe für Buchhaltung übernommen: Bitte prüfen'));
    const g = ereignisse.filter((e) => e.art === 'aufgabe.geaendert').at(-1)!;
    assert.deepEqual([g.daten.empfaenger, g.daten.vorherRolle], [jonas.id, buch.id]);
    await assert.rejects(d.vertretung.uebernehmen(a.id, ich(lena)), status(409, /Jonas kümmert sich schon/));
    await assert.rejects(d.vertretung.erledigeAufgabe(a.id, ich(lena)), status(409, /Jonas kümmert sich schon/));
    // Verlässt Jonas die Rolle, bleibt die übernommene Aufgabe bei ihm.
    await gib(jonas.id, []);
    assert.equal((await offen(jonas)).length, 1);
    await assert.rejects(d.vertretung.uebernehmen(a.id, ich(jonas)), status(409, /nur bei Aufgaben für eine Rolle/));
  });

  it('weitergeben: an eine Rolle, an eine Person und gesammelt; nie an Mitglied oder eine leere Rolle', async () => {
    const { d, petra, lena, jonas, markus, buch, m, ich, offen, texte, rolle, vergib } = await aufbau();
    const a = (await d.ablaeufe.anwenden(m.id, 'aufgabe_vergeben', { empfaengerId: markus.id, text: 'Rechnung' }, petra.id)).aufgaben[0];
    await d.vertretung.delegiereAufgabe(a.id, { rolle: buch.id }, ich(markus));
    assert.equal((await offen(markus)).length, 0);
    assert.equal((await offen(lena)).length, 1);
    assert.ok((await texte(m.id)).includes('weitergegeben von Markus an Buchhaltung: Rechnung'));
    await d.vertretung.delegiereAufgabe(a.id, markus.id, ich(lena));
    assert.ok((await texte(m.id)).includes('weitergegeben von Buchhaltung an Markus: Rechnung'));
    const b = await vergib('Zweite');
    const r = await d.vertretung.aufgabenWeitergeben([a.id, b.id], { rolle: buch.id }, ich(petra, 'admin'));
    assert.deepEqual([r.weitergegeben, r.nicht.map((x) => x.grund)], [[a.id], ['liegt schon bei Buchhaltung']]);
    assert.equal((await offen(jonas)).length, 2);
    const mitglied = (await d.kern.repo.listeMappen(rolle.id)).find((x) => x.systemKennung === 'rolle:mitglied')!;
    await assert.rejects(d.vertretung.delegiereAufgabe(b.id, { rolle: mitglied.id }, ich(lena)), status(422, /eigene Rolle/));
    const leer = await d.mappen.legeMappeAn({ typId: rolle.id, werte: { name: 'Einkauf' } }, petra.id);
    await assert.rejects(d.vertretung.delegiereAufgabe(b.id, { rolle: leer.id }, ich(lena)), status(422, /keine aktiven Mitglieder/));
    await assert.rejects(
      d.ablaeufe.anwenden(m.id, 'aufgabe_vergeben', { rolle: buch.id, empfaengerId: lena.id, text: 'x' }, petra.id),
      status(422),
    );
    await assert.rejects(
      d.ablaeufe.anwenden(m.id, 'erinnern', { rolle: buch.id, datum: '2099-01-01', text: 'x' }, petra.id),
      status(422, /nur an eine Person/),
    );
  });

  it('Mitgliedschaft zählt beim Lesen', async () => {
    const { lena, markus, buch, offen, vergib, gib } = await aufbau();
    await vergib();
    await gib(markus.id, [buch.id]);
    assert.equal((await offen(markus)).length, 1);
    await gib(lena.id, []);
    assert.equal((await offen(lena)).length, 0);
  });

  it('Vertretung: einige weg ändert nichts; alle weg – die Vertreter sehen sie mit; niemand da – wer Aufgaben ohne Empfänger bekommt', async () => {
    const { d, petra, lena, jonas, markus, ich, offen, vergib, gib, abwesend, konten } = await aufbau();
    const a = await vergib();
    await abwesend(lena.id, markus.id);
    assert.equal((await offen(lena)).length, 1, 'Abwesende sehen sie weiter');
    assert.equal((await offen(markus)).length, 0);
    await abwesend(jonas.id, markus.id);
    const [x] = await offen(markus);
    assert.deepEqual([x.id, x.vertretungsweise, x.fuerMich], [a.id, true, true]);
    assert.equal((await d.vertretung.meineAufgaben(ich(petra, 'admin'))).filter((y) => y.id === a.id).length, 0);
    assert.deepEqual(await d.aufgabenRollen.verwaiste(), []);
    // „Alle offenen Aufgaben an den Vertreter“ betrifft nur eigene.
    assert.equal(await d.vertretung.aufgabenUebergeben(lena.id, markus.id, null), 0);
    await abwesend(jonas.id, null);
    assert.equal((await offen(markus)).length, 0, 'ein Mitglied ist zurück');
    await abwesend(lena.id, null);
    // Niemand mehr in der Rolle.
    await gib(lena.id, []);
    await gib(jonas.id, []);
    const admin = (await d.vertretung.meineAufgaben(ich(petra, 'admin'))).find((y) => y.id === a.id);
    assert.equal(admin?.vertretungsweise, true);
    assert.equal((await d.aufgabenRollen.verwaiste()).length, 1);
    assert.equal((await konten.listeBenutzer()).length, 4);
  });

  it('Rechte: „Offene Aufgabe für den Benutzer“ zählt Rollen mit; ohne Leserecht ein Fall je Rolle', async () => {
    const { d, petra, lena, jonas, markus, buch, typ, m, vergib } = await aufbau();
    const NEIN = { C: false, R: false, U: false, D: false, P: false };
    const lesen = (wenn: unknown[]) => ({ grund: NEIN, regeln: [{ id: 'r', name: 'Lesen', wenn, dann: { R: 'erteilen' }, stopp: false }] });
    const darf = (id: string) => d.rechtepruefung.kannLesen(id, m.id);
    await d.berechtigungen.setzeBerechtigungen(typ.id, lesen([{ art: 'aufgabe' }]), true);
    assert.equal(await darf(lena.id), false);
    const a = await vergib();
    assert.deepEqual([await darf(lena.id), await darf(jonas.id), await darf(markus.id)], [true, true, false]);
    // Nur Lena darf lesen: Jonas sieht den Hinweis, in der Werkbank steht ein Fall für die Rolle.
    await d.berechtigungen.setzeBerechtigungen(typ.id, lesen([{ art: 'benutzer', benutzer: [lena.id] }]), true);
    const f = await d.ohneLeserecht.faelleUebersicht();
    assert.equal(f.offen.length, 1);
    assert.deepEqual(
      [f.offen[0].benutzerId, f.offen[0].rolle, f.offen[0].rolleName, f.offen[0].mitglieder, f.offen[0].ohneRecht],
      [null, buch.id, 'Buchhaltung', 2, ['Jonas']],
    );
    await assert.rejects(d.ohneLeserecht.leserechtAufZeitGeben(f.offen[0].id, petra.id), status(422));
    const zj = await d.rechtepruefung.zugriff({ id: jonas.id, rolle: 'mitglied' });
    assert.equal(
      ((await d.vertretung.meineAufgaben({ id: jonas.id, rolle: 'mitglied' }, zj))[0] as { verborgen?: boolean }).verborgen,
      true,
    );
    assert.deepEqual(await d.ohneLeserecht.leserechtRolle(buch.id, m.id), { mitglieder: 2, lesen: 1, ohne: [jonas.id] });
    await d.vertretung.uebernehmen(a.id, { id: lena.id, rolle: 'mitglied' });
    const nachher = await d.ohneLeserecht.faelleUebersicht();
    assert.deepEqual([nachher.offen.length, nachher.vergangen[0].endeGrund], [0, 'weitergegeben']);
  });

  it('ein Haushalt ohne eigene Rolle: keine zusätzliche Rolle zur Auswahl, Aufgaben wie bisher', async () => {
    const { d, petra, lena, buch, m, gib, jonas, offen } = await aufbau();
    await gib(lena.id, []);
    await gib(jonas.id, []);
    await d.loeschen.loescheMappeIntern(buch.id, undefined);
    assert.deepEqual(await d.aufgabenRollen.empfaengerRollen(), []);
    const a = await d.vertretung.legeAufgabeAn(m.id, { empfaengerId: lena.id, text: 'Prüfen' }, petra.id);
    assert.equal(a.rolle ?? null, null);
    assert.equal((await offen(lena))[0].text, 'Prüfen');
  });
});
