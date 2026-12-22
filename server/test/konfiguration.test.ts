/**
 * Konfigurationsfehler im Bestand (#2306) und die Zahl des Papierkorbs (#2315) in der Übersicht der Werkbank: die Daten,
 * aus denen Übersicht und Betriebszustand ihre Meldungen bilden.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Konfigurationsbefunde } from '../../shared/src/betriebszustand';
import type { Sicht } from '../../shared/src/sichten';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { routen, type Anfrage } from '../src/http/routen';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';
import { konfigurationsbefunde } from '../src/werkbank/index';

interface Uebersicht {
  konfiguration: Konfigurationsbefunde;
  aufgabenEmpfaenger: { ungueltig: boolean };
  papierkorb: { anzahl: number };
}

async function aufbau() {
  const repo = speicherRepo();
  const d = new Dienst(repo, speicherDateien(), { einstellungen: speicherEinstellungen() });
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
  const { benutzer: lena } = await konten.einrichten({ email: 'lena@example.org', name: 'Lena', passwort: 'ein-langes-passwort' });
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const route = routen(d, konten, {}).find((x) => x.methode === 'GET' && x.pfad === '/api/werkbank/uebersicht')!;
  const lade = async () =>
    ((await route.handler({ body: {}, params: {}, query: {}, ip: '1', benutzer: lena } as unknown as Anfrage)) as { body: Uebersicht })
      .body;
  const typ = await d.mappentypen.legeTypAn({
    name: 'Vertrag',
    titelVorlage: '{nr}',
    felder: [
      { key: 'nr', label: 'Nr', typ: 'text' },
      { key: 'ort', label: 'Ort', typ: 'text' },
    ],
    register: [
      { key: 'allgemein', name: 'Allgemein', art: 'felder', felder: ['nr', 'ort'] },
      { key: 'dokumente', name: 'Unterlagen', art: 'dokumente' },
    ],
  });
  return { d, repo, lena, lade, typ };
}

const LEER: Konfigurationsbefunde = { bedingungen: [], sichtrechte: [], nummernkreise: [], stempel: [], typen: [] };

describe('Konfigurationsfehler im Bestand (#2306)', () => {
  it('eine frische Installation und gültige Einträge melden nichts', async () => {
    const { d, lade, typ } = await aufbau();
    await d.sichtenVerwaltung.legeSichtAn({
      name: 'Dresden',
      typen: [typ.id],
      bedingungen: [{ art: 'feld', feld: 'ort', op: 'enthaelt', wert: { art: 'fest', wert: 'Dresden' } }],
    });
    assert.deepEqual((await lade()).konfiguration, LEER);
  });

  it('eine abgeschaltete Ansicht (#2314) wird nicht gemeldet', async () => {
    const { d, repo, lade, typ } = await aufbau();
    const sicht = await d.sichtenVerwaltung.legeSichtAn({
      name: 'Dresden',
      typen: [typ.id],
      bedingungen: [{ art: 'feld', feld: 'ort', op: 'enthaelt', wert: { art: 'fest', wert: 'Dresden' } }],
    });
    const { id: _id, ...rest } = sicht;
    const kaputt = { ...rest, bedingungen: [{ art: 'feld', feld: 'gibt-es-nicht', op: 'leer' }] };
    await repo.aendereSicht(sicht.id, kaputt as never);
    assert.equal((await lade()).konfiguration.bedingungen.length, 1);
    await repo.aendereSicht(sicht.id, { ...kaputt, aus: true } as never);
    assert.deepEqual((await lade()).konfiguration, LEER);
  });

  it('Feld eines Mappentyps entfernt: beide Ansichten darauf stehen mit Kennung und Name da', async () => {
    const { d, lade, typ } = await aufbau();
    for (const name of ['Dresden', 'Leipzig'])
      await d.sichtenVerwaltung.legeSichtAn({
        name,
        typen: [typ.id],
        bedingungen: [{ art: 'feld', feld: 'ort', op: 'enthaelt', wert: { art: 'fest', wert: name } }],
      });
    await d.mappentypen.aendereTyp(typ.id, {
      ...typ,
      felder: typ.felder.filter((f) => f.key !== 'ort'),
      register: typ.register.map((r) => (r.key === 'allgemein' ? { ...r, felder: ['nr'] } : r)),
    });
    const { bedingungen, ...rest } = (await lade()).konfiguration;
    assert.deepEqual(bedingungen.map((x) => x.name).sort(), ['Dresden', 'Leipzig']);
    assert.ok(bedingungen.every((x) => x.id));
    assert.deepEqual(rest, { sichtrechte: [], nummernkreise: [], stempel: [], typen: [] });
  });

  it('Rechte, Nummernkreise, Stempel und Mappentypen; nur aus den Bereichen der Person', async () => {
    const { d, typ } = await aufbau();
    const sicht = {
      id: 's1',
      typen: [],
      name: 'Rechte kaputt',
      bedingungen: [],
      berechtigungen: { regeln: [{ name: '', wenn: [], dann: {} }] },
    } as unknown as Sicht;
    const quellen = {
      typen: () => Promise.resolve([typ]),
      fehlerhafteTypen: () => Promise.resolve([typ]),
      sichten: () => Promise.resolve([sicht]),
      nummernkreise: () =>
        Promise.resolve([
          { schluessel: 'gut', name: 'Gut', muster: '{jjjj}{mm}-R{zaehler:7}' },
          { schluessel: 'kaputt', name: 'Kaputt', muster: 'ohne Nummer' },
        ]),
      stempel: async () => {
        const [erste] = await d.stempelvorlagen.stempelVorlagen();
        return [erste, { ...erste, id: 'x', name: 'Kaputt', text: '{gibtesnicht}' }];
      },
    };
    const alle = await konfigurationsbefunde(quellen, () => true);
    assert.deepEqual(alle, {
      bedingungen: [],
      sichtrechte: [{ id: 's1', name: 'Rechte kaputt' }],
      nummernkreise: [{ id: 'kaputt', name: 'Kaputt' }],
      stempel: [{ id: 'x', name: 'Kaputt' }],
      typen: [{ id: typ.id, name: 'Vertrag' }],
    });
    assert.deepEqual(await konfigurationsbefunde(quellen, () => false), LEER);
    assert.deepEqual(await konfigurationsbefunde(quellen, (b) => b === 'stempel'), { ...LEER, stempel: alle.stempel });
  });

  it('Mappentyp mit Verweis auf einen Typ, den es nicht mehr gibt', async () => {
    const { d, repo, typ } = await aufbau();
    assert.deepEqual(await d.mappentypen.fehlerhafteTypen(), []);
    await repo.aendereTyp(typ.id, {
      ...typ,
      felder: [...typ.felder, { key: 'zu', label: 'Zu', typ: 'referenz', zielTypen: ['gibt-es-nicht'] }],
    } as never);
    assert.deepEqual(
      (await d.mappentypen.fehlerhafteTypen()).map((x) => x.id),
      [typ.id],
    );
  });

  it('Aufgaben ohne Empfänger: ohne Fehler, solange die Person sie bekommen kann', async () => {
    const { lade } = await aufbau();
    assert.equal((await lade()).aufgabenEmpfaenger.ungueltig, false);
  });
});

describe('Papierkorb in der Übersicht (#2315)', () => {
  it('zählt Mappen und einzeln gelöschte Dokumente wie die Liste', async () => {
    const { d, lena, lade, typ } = await aufbau();
    const a = await d.mappen.legeMappeAn({ typId: typ.id, werte: { nr: 'A' } }, lena.id);
    const b = await d.mappen.legeMappeAn({ typId: typ.id, werte: { nr: 'B' } }, lena.id);
    const { dokument } = await d.dokumente.ladeHoch(a.id, { register: 'dokumente', name: 'a.pdf' }, Buffer.from('%PDF-1.4 a'), lena.id);
    assert.equal((await lade()).papierkorb.anzahl, 0);
    await d.dokumente.loescheDokument(dokument.id, lena.id);
    await d.loeschen.loescheMappe(b.id, lena.id);
    assert.equal((await lade()).papierkorb.anzahl, 2);
  });
});
