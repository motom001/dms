/**
 * „URL aufrufen“ und „E-Mail senden“ als Leistung des offiziellen Pakets (#1564): frei nur mit dem Paket (belegt, nicht
 * angehalten) oder im Bestand, und nur, wenn „Was Ablago darf“ Dienste im Netz erlaubt; neue Karten sonst abgelehnt,
 * vorhandene brechen mit Grund ab; der Bestand wird beim Start genau einmal vermerkt; Senken nennt die Automatisierungen;
 * die Stufe des Pakets ist „Dienste im Netz“. Paket, Personen und Adressen sind erfunden.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DARF_EINSTELLUNG } from '../../shared/src/darf';
import type { KatalogEreignis } from '../../shared/src/ereignisse';
import { paketStufe, type InstalliertesPaket, type PaketCode } from '../../shared/src/pakete';
import { Automatisierungen, speicherAutomatisierungRepo } from '../src/automatisierung';
import '../src/automatisierung/automatisierung-karten';
import { speicherAusgangRepo, speicherAussenGeheimnisRepo } from '../src/automatisierung/index';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { NACH_AUSSEN_BESTAND, nachAussen, nachAussenBestand, setzeDarf } from '../src/pakete';
import { speicherRepo } from '../src/repo/speicher';

const CODE = {
  ereignisse: [],
  rechte: { lesen: [], schreiben: [], dokumente: 'keine', schnittstellen: ['dms:nach-aussen'] },
  netz: [],
} as unknown as PaketCode;
const paket = (x: Partial<InstalliertesPaket> = {}) =>
  ({
    id: 'nach_aussen',
    name: 'Nach außen',
    herausgeber: 'app.ablago',
    herausgeberGeprueft: true,
    laeufer: CODE,
    ...x,
  }) as InstalliertesPaket;
const darf = async (pakete: 'lokal' | 'netz') => {
  const e = speicherEinstellungen();
  await e.schreibe(DARF_EINSTELLUNG, { pakete, selbst: 'vorschlag', hoechstens: {}, herkunft: 'neu' });
  return e;
};

describe('Nach außen als offizielles Paket (#1564)', () => {
  it('frei nur mit dem offiziellen Paket oder im Bestand, und nur mit „Dienste im Netz“', async () => {
    assert.equal(paketStufe(CODE), 'netz', 'die Schnittstelle zählt als Netz');
    const netz = await darf('netz');
    assert.deepEqual(await nachAussen(netz, [paket()]), { frei: true, paket: 'Nach außen' });
    const ohne = await nachAussen(netz, []);
    assert.equal(ohne.frei, false);
    assert.match(ohne.grund ?? '', /Paket „Nach außen“/);
    assert.equal((await nachAussen(netz, [paket({ herausgeber: 'de.example' })])).frei, false, 'nur der offizielle Herausgeber');
    assert.equal((await nachAussen(netz, [paket({ herausgeberGeprueft: false })])).frei, false, 'nur belegt aus dem Katalog');
    const angehalten = await nachAussen(netz, [paket({ angehalten: { grund: 'hand', am: '2026-12-18T00:00:00Z', von: 'x' } })]);
    assert.match(angehalten.grund ?? '', /angehalten/);
    await netz.schreibe(NACH_AUSSEN_BESTAND, true);
    assert.deepEqual(await nachAussen(netz, []), { frei: true, bestand: true });
    const lokal = await darf('lokal');
    await lokal.schreibe(NACH_AUSSEN_BESTAND, true);
    const nein = await nachAussen(lokal, [paket()]);
    assert.equal(nein.frei, false, 'unterhalb von „Dienste im Netz“ weder mit Paket noch im Bestand');
    assert.match(nein.grund ?? '', /Dienste im Netz/);
  });

  it('Bestand: beim Start genau einmal vermerkt – ja nur, wenn schon Automatisierungen die Karten nutzen', async () => {
    const e = speicherEinstellungen();
    await nachAussenBestand(e, async () => true);
    assert.equal(await e.lies(NACH_AUSSEN_BESTAND), true);
    await nachAussenBestand(e, async () => false);
    assert.equal(await e.lies(NACH_AUSSEN_BESTAND), true, 'bleibt beim nächsten Start');
    const neu = speicherEinstellungen();
    await nachAussenBestand(neu, async () => false);
    assert.equal(await neu.lies(NACH_AUSSEN_BESTAND), false);
  });

  it('Motor: neue Karten nur, wenn frei; vorhandene brechen mit dem Grund ab', async () => {
    const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
    const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
    d.verbindeKonten(konten.papierkorbHaken());
    const { benutzer: markus } = await konten.einrichten({ email: 'markus@example.org', name: 'Markus', passwort: 'ein-langes-passwort' });
    await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
    await konten.systemkonto('automatisierung');
    d.systemkonten = (k) => konten.systemkonto(k);
    const typ = await d.mappentypen.legeTypAn({ name: 'Vertrag', felder: [{ key: 'name', label: 'Name', typ: 'text' }] });
    const motor = new Automatisierungen({
      dienst: d,
      repo: speicherAutomatisierungRepo(),
      aussen: {
        repo: speicherAusgangRepo(),
        geheimnisse: speicherAussenGeheimnisRepo(),
        verschluessele: (x) => x,
        entschluessele: (x) => x,
        mailer: () => ({ async sende() {} }),
        basis: () => 'https://ablago.example.org',
      },
    });
    const mail = { id: 'm', art: 'email', an: [{ art: 'adresse', adresse: 'info@example.org' }], betreff: 'Neu', text: 'Neuer Vertrag' };
    const daten = { name: 'Melden', aktiv: true, wenn: { art: 'mappe.angelegt', typ: typ.id }, dann: [mail] };
    let frei = { frei: true } as { frei: boolean; grund?: string };
    d.nachAussen = async () => frei;
    const a = await motor.lege(daten, markus.id);
    assert.deepEqual((await motor.kontext()).nachAussen, { frei: true });

    frei = { frei: false, grund: '„URL aufrufen“ und „E-Mail senden“ bringt das Paket „Nach außen“ mit.' };
    await assert.rejects(() => motor.lege({ ...daten, name: 'Noch eine' }, markus.id), /Paket „Nach außen“/);
    await motor.aendere(a.id, { name: 'Melden (umbenannt)' }, markus.id);
    assert.equal((await motor.kontext()).nachAussen?.frei, false);

    const m = await d.mappen.legeMappeAn({ typId: typ.id, werte: { name: 'Strom' } }, markus.id);
    await motor.ereignis({
      id: crypto.randomUUID(),
      art: 'mappe.angelegt',
      daten: { mappe: m.id, typ: typ.id },
      ausloeser: { art: 'benutzer', id: markus.id, konto: markus.id },
      erstellt: new Date().toISOString(),
    } as KatalogEreignis);
    let lauf;
    for (let i = 0; i < 300 && !lauf; i++) {
      lauf = (await motor.laeufe(a.id)).find((x) => x.zustand !== 'laeuft');
      if (!lauf) await new Promise((r) => setTimeout(r, 10));
    }
    assert.equal(lauf?.zustand, 'fehlgeschlagen');
    assert.match(lauf?.fehler ?? '', /Paket „Nach außen“/);
  });

  it('Senken unter „Dienste im Netz“ nennt die Automatisierungen mit Karten nach außen', async () => {
    const e = await darf('netz');
    const k = {
      pakete: async () => [],
      einrichtungOffen: async () => false,
      frisch: () => undefined,
      mail: async () => undefined,
      anhalten: async () => [],
      nachAussen: async () => [{ id: 'a1', name: 'Vertrag melden' }],
      von: 'admin@example.org',
    };
    await assert.rejects(
      () => setzeDarf(e, { pakete: 'lokal', selbst: 'vorschlag' }, k),
      (f: { details?: { betroffen?: Array<{ grund: string }> } }) => /Vertrag melden/.test(f.details?.betroffen?.[0]?.grund ?? ''),
    );
    const stand = await setzeDarf(e, { pakete: 'lokal', selbst: 'vorschlag', bestaetigt: true }, k);
    assert.equal(stand.pakete, 'lokal');
  });
});
