/** Weitergeben von unterwegs (#2473): mögliche Empfänger einer Aufgabe und „Bei anderen“. */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';

async function aufbau() {
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: petra } = await konten.einrichten({ email: 'petra@example.org', name: 'Petra', passwort: 'ein-langes-passwort' });
  const neu = async (name: string) =>
    (await konten.legeBenutzerAn({ email: `${name.toLowerCase()}@example.org`, name }, petra.id)).benutzer;
  const lena = await neu('Lena');
  const jonas = await neu('Jonas');
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const { rolle } = await d.kern.system();
  const buch = await d.mappen.legeMappeAn({ typId: rolle.id, werte: { name: 'Buchhaltung' } }, petra.id);
  await d.postSystemmappen.setzeRollen(jonas.id, [buch.id], petra.id);
  const typ = await d.mappentypen.legeTypAn({ name: 'Vorgang', felder: [{ key: 'nr', label: 'Nummer', typ: 'text' }] });
  const m = await d.mappen.legeMappeAn({ typId: typ.id, werte: { nr: '1' } }, petra.id);
  const mitglied = (b: { id: string }) => ({ id: b.id, rolle: 'mitglied' as const });
  const zugriff = async (b: { id: string }) => d.rechtepruefung.zugriff((await konten.listeBenutzer()).find((x) => x.id === b.id)!);
  const vergib = async (von: { id: string }, an: { id: string }, text: string) =>
    (await d.ablaeufe.anwenden(m.id, 'aufgabe_vergeben', { empfaengerId: an.id, text }, von.id)).aufgaben[0];
  const beiAnderen = async (b: { id: string }) => d.aufgabenWeitergabe.beiAnderen(mitglied(b), await zugriff(b), await konten.personen());
  return { d, konten, petra, lena, jonas, buch, m, mitglied, zugriff, vergib, beiAnderen };
}

describe('Weitergeben von unterwegs (#2473)', () => {
  it('Empfänger: aktive Personen ohne mich, Rollen mit Mitgliedern, mit Leserecht', async () => {
    const { d, konten, petra, lena, jonas, buch, zugriff, vergib, mitglied } = await aufbau();
    const a = await vergib(petra, lena, 'Bitte prüfen');
    const ziele = async () => d.aufgabenWeitergabe.ziele(a, mitglied(lena), await zugriff(petra), await konten.personen());
    const z = await ziele();
    assert.deepEqual(z.personen.map((p) => p.name).sort(), ['Jonas', 'Petra']);
    assert.ok(z.personen.every((p) => p.liest));
    assert.deepEqual(z.rollen, [{ id: buch.id, name: 'Buchhaltung', mitglieder: 1, liest: true }]);

    const echt = d.rechtepruefung.kannLesen.bind(d.rechtepruefung);
    d.rechtepruefung.kannLesen = async (id, mappe) => id !== jonas.id && echt(id, mappe);
    const ohne = await ziele();
    assert.equal(ohne.personen.find((p) => p.id === jonas.id)?.liest, false);
    assert.equal(ohne.rollen[0].liest, false);
  });

  it('Bei anderen: vergeben und weitergegeben, nicht das Eigene; Erledigtes bleibt noch stehen', async () => {
    const { d, petra, lena, jonas, vergib, beiAnderen, mitglied } = await aufbau();
    const a = await vergib(petra, lena, 'Kündigen');
    await vergib(petra, petra, 'Selbst machen');
    assert.deepEqual(
      (await beiAnderen(petra)).map((x) => [x.text, x.empfaengerName]),
      [['Kündigen', 'Lena']],
    );
    assert.deepEqual(await beiAnderen(lena), []);

    await d.vertretung.delegiereAufgabe(a.id, jonas.id, mitglied(lena));
    assert.deepEqual(
      (await beiAnderen(lena)).map((x) => x.empfaengerId),
      [jonas.id],
    );
    // Wem sie gerade gehört, der sieht sie nicht unter „Bei anderen“.
    assert.deepEqual(await beiAnderen(jonas), []);

    await d.vertretung.erledigeAufgabe(a.id, mitglied(jonas));
    const [fertig] = await beiAnderen(lena);
    assert.equal(fertig.erledigtVon, jonas.id);
    assert.ok(fertig.erledigt);
  });
});
