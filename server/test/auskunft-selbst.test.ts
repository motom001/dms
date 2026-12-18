/**
 * „Auskunft anfragen“ in Mein Konto (#2201): Ist „Meine Daten exportieren“ aus, bittet die Person selbst um Auskunft –
 * eine Antwortfrist an ihrer eigenen Mappe für die Administratoren, höchstens eine offene, in der Liste der Auskünfte.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { FRIST_SCHLUESSEL, fristBis } from '../../shared/src/auskunft';
import { heuteIn } from '../../shared/src/sichten';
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
  const { benutzer } = await konten.einrichten({ email: 'lena@example.org', name: 'Lena Beispiel', passwort: 'ein-langes-passwort' });
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  return { d, benutzer };
}

describe('Auskunft anfragen in Mein Konto (#2201)', () => {
  it('legt eine Antwortfrist für die Administratoren an der eigenen Mappe an – nur einmal', async () => {
    const { d, benutzer } = await aufbau();
    const anfragen = d.datenschutzDienst.anfragen;
    assert.equal(await anfragen.selbstStand(benutzer.id), null);
    const r = await anfragen.selbstAnfragen(benutzer.id, benutzer.id);
    assert.equal(r.bis, fristBis(heuteIn()));
    const offen = await d.kern.repo.offeneAufgaben({ mappeIds: [benutzer.id] });
    assert.equal(offen.length, 1);
    const [a] = offen;
    assert.equal(a.empfaengerId, null, 'für die Administratoren');
    assert.equal(a.feldKey, FRIST_SCHLUESSEL);
    assert.deepEqual(a.anlass, { art: 'auskunft', anfrage: benutzer.id });
    assert.match(a.text, /Mein Konto \(von der Person selbst\)/);
    const nochmal = await anfragen.selbstAnfragen(benutzer.id, benutzer.id);
    assert.equal(nochmal.bis, r.bis);
    assert.equal((await d.kern.repo.offeneAufgaben({ mappeIds: [benutzer.id] })).length, 1, 'keine zweite Frist');
    assert.equal((await anfragen.selbstStand(benutzer.id))?.bis, r.bis);
    const liste = await d.datenschutzDienst.auskunftVerzeichnis([]);
    assert.equal(liste.find((e) => e.mappeId === benutzer.id)?.zustand, 'angefragt');
  });
});
