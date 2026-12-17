/**
 * Vorschläge in die verknüpfte Mappe (#1717): Vorschau für das Formular – was sich am Fahrzeug ändern würde, Prüffeld,
 * nur das jüngste Papier, nur mit Leserecht. Daten erfunden (Demo-Fahrzeug).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { NICHTS } from '../../shared/src/rechte';
import { DMS_UEBERNAHME_AB } from '../../shared/src/uebernahme';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { routen } from '../src/http/routen';
import { genutzteFunktionen, mindestversion } from '../src/pakete/erstellung/index';
import { speicherRepo } from '../src/repo/speicher';

async function aufbau(gesperrt = false) {
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
  const fahrzeug = await d.mappentypen.legeTypAn({
    name: 'Fahrzeug',
    titelVorlage: '{kennzeichen}',
    felder: [
      { key: 'kennzeichen', label: 'Kennzeichen', typ: 'text' },
      { key: 'hu_faellig', label: 'Nächste HU', typ: 'datum' },
      { key: 'fin', label: 'FIN', typ: 'text' },
    ],
    ...(gesperrt ? { berechtigungen: { grund: NICHTS, regeln: [] } } : {}),
  });
  const zb = await d.mappentypen.legeTypAn({
    name: 'Zulassungsbescheinigung',
    felder: [
      {
        key: 'fahrzeug',
        label: 'Fahrzeug',
        typ: 'referenz',
        zielTypen: [fahrzeug.id],
        uebernehmen: { felder: { kennzeichen: 'kennzeichen', naechste_hu: 'hu_faellig' }, pruefen: { fin: 'fin' }, datum: 'ausgestellt' },
      },
      { key: 'kennzeichen', label: 'Kennzeichen', typ: 'text' },
      { key: 'naechste_hu', label: 'Nächste HU', typ: 'datum' },
      { key: 'fin', label: 'FIN', typ: 'text' },
      { key: 'ausgestellt', label: 'Ausgestellt am', typ: 'datum' },
    ],
  });
  const auto = await d.mappen.legeMappeAn({ typId: fahrzeug.id, werte: { kennzeichen: 'AF-MW 714', fin: 'VEL1K0T0000012345' } });
  return { d, fahrzeug, zb, auto };
}

describe('Vorschläge in die verknüpfte Mappe (#1717)', () => {
  it('leere Zielfelder und neue Werte; Prüffeld warnt', async () => {
    const { d, zb, auto } = await aufbau();
    const werte = {
      fahrzeug: auto.id,
      kennzeichen: 'AF-MW 715',
      naechste_hu: '2027-06-30',
      fin: 'VEL1K0T0000012345',
      ausgestellt: '2025-06-12',
    };
    const v = await d.mappenEingaben.uebernahme({ typId: zb.id, feldKey: 'fahrzeug', werte });
    assert.equal(v.ziel?.id, auto.id);
    assert.deepEqual(v.aenderungen, [
      { feld: 'kennzeichen', von: 'kennzeichen', wert: 'AF-MW 715', alt: 'AF-MW 714' },
      { feld: 'hu_faellig', von: 'naechste_hu', wert: '2027-06-30', alt: null },
    ]);
    assert.deepEqual(v.pruefungen, []);
    const falsch = await d.mappenEingaben.uebernahme({ typId: zb.id, feldKey: 'fahrzeug', werte: { ...werte, fin: 'WVW1K0T0000099999' } });
    assert.equal(falsch.pruefungen[0]?.feld, 'fin');
    // Geändert wird nichts.
    assert.equal((await d.mappen.holeMappe(auto.id)).mappe.werte.kennzeichen, 'AF-MW 714');
  });
  it('nur das jüngste Papier schlägt vor', async () => {
    const { d, zb, auto } = await aufbau();
    const neu = await d.mappen.legeMappeAn({
      typId: zb.id,
      werte: { fahrzeug: auto.id, kennzeichen: 'AF-MW 714', ausgestellt: '2024-03-09' },
    });
    const alt = { fahrzeug: auto.id, kennzeichen: 'AF-K 1', ausgestellt: '2018-05-02' };
    const v = await d.mappenEingaben.uebernahme({ typId: zb.id, feldKey: 'fahrzeug', werte: alt });
    assert.deepEqual(v.aenderungen, []);
    assert.equal(v.neuere?.id, neu.id);
    // Die Mappe selbst zählt nicht gegen sich.
    const selbst = await d.mappenEingaben.uebernahme({
      typId: zb.id,
      feldKey: 'fahrzeug',
      werte: { ...alt, ausgestellt: '2024-03-09', kennzeichen: 'AF-MW 716' },
      mappe: neu.id,
    });
    assert.equal(selbst.neuere, undefined);
    assert.equal(selbst.aenderungen[0]?.wert, 'AF-MW 716');
  });
  it('ohne Leserecht am Ziel: nichts', async () => {
    const x = await aufbau(true);
    const konten = new Konten(speicherKontoRepo(), null, 'http://nas', x.d.systemtypen.benutzerspiegel());
    const { benutzer: lena } = await konten.einrichten({ email: 'lena@example.org', name: 'Lena', passwort: 'ein-langes-passwort' });
    const jonas = (await konten.legeBenutzerAn({ email: 'jonas@example.org', name: 'Jonas' }, lena.id)).benutzer;
    await x.d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
    const zJ = await x.d.rechtepruefung.zugriff((await konten.listeBenutzer()).find((b) => b.id === jonas.id)!);
    const v = await x.d.mappenEingaben.uebernahme(
      { typId: x.zb.id, feldKey: 'fahrzeug', werte: { fahrzeug: x.auto.id, kennzeichen: 'X' } },
      zJ,
    );
    assert.equal(v.ziel, null);
    assert.ok(
      routen(x.d, konten, {}).some((r) => r.methode === 'POST' && r.pfad === '/api/mappen/uebernahme' && r.zugang === 'angemeldet'),
    );
  });
  it('Paket erstellen: uebernehmen hebt die Mindestversion', () => {
    const x = { dmsVerweise: false, beispielVerweise: false, dokumente: 0, fremdeTypen: false, wortlisten: 0, automatisierungen: 0 };
    const typ = { felder: [{ key: 'fahrzeug', label: 'Fahrzeug', typ: 'referenz', uebernehmen: { felder: { a: 'b' } } }] } as never;
    assert.ok(genutzteFunktionen({ ...x, paketTypen: [typ] }).includes('uebernahme'));
    assert.equal(mindestversion(['uebernahme']).version, DMS_UEBERNAHME_AB);
  });
});
