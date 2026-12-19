/** Änderungshistorie an der Mappe (#57). */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { speicherRepo } from '../src/repo/speicher';

const ich = { id: '00000000-0000-4000-8000-0000000000aa', rolle: 'admin' };

describe('Historie (#57)', () => {
  it('hält Anlegen, Änderungen je Speichern, Dokumente und Papierkorb fest', async () => {
    const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
    const p = await d.mappentypen.legeTypAn({ name: 'Partner', felder: [{ key: 'name', label: 'Name', typ: 'text', pflicht: true }] });
    const t = await d.mappentypen.legeTypAn({
      name: 'Vertrag',
      felder: [
        { key: 'nr', label: 'Nummer', typ: 'text', pflicht: true },
        { key: 'betrag', label: 'Betrag', typ: 'betrag' },
        { key: 'partner', label: 'Partner', typ: 'referenz', zielTyp: p.id },
        { key: 'pw', label: 'Kennwort', typ: 'passwort' },
      ],
    });
    const a = await d.mappen.legeMappeAn({ typId: p.id, werte: { name: 'Stadtwerke' } }, ich.id);
    const m = await d.mappen.legeMappeAn({ typId: t.id, werte: { nr: 'V-1', betrag: { betrag: 10, waehrung: 'EUR' } } }, ich.id);
    await d.mappen.aendereMappe(m.id, { werte: { nr: 'V-2', betrag: { betrag: 12.5, waehrung: 'EUR' }, partner: a.id } }, ich.id);
    await d.mappen.aendereMappe(m.id, { werte: { nr: 'V-2', betrag: { betrag: 12.5, waehrung: 'EUR' }, partner: a.id } }, ich.id);
    await d.dokumente.ladeHoch(m.id, { register: 'dokumente', name: 'v.pdf', typ: 'application/pdf' }, Buffer.from('%PDF-1.4 h'), ich.id);
    await d.loeschen.loescheMappe(m.id, ich.id);
    await d.papierkorbVerwaltung.stelleWiederHer(m.id, ich);
    const h = await d.mappenHistorie.historie(m.id);
    assert.deepEqual(
      h.map((e) => e.art),
      ['wiederhergestellt', 'papierkorb', 'dokument_hochgeladen', 'geaendert', 'angelegt'],
      'unverändertes Speichern ohne Eintrag',
    );
    const g = h.find((e) => e.art === 'geaendert')!;
    assert.equal(g.benutzerId, ich.id);
    assert.deepEqual(JSON.parse(JSON.stringify(g.daten.aenderungen).replace(/\u00a0/g, ' ')), [
      { feld: 'nr', label: 'Nummer', alt: 'V-1', neu: 'V-2' },
      { feld: 'betrag', label: 'Betrag', alt: '10,00 €', neu: '12,50 €' },
      { feld: 'partner', label: 'Partner', alt: '', neu: 'Stadtwerke' },
    ]);
    assert.equal(h.find((e) => e.art === 'dokument_hochgeladen')!.daten.dokument, 'v.pdf');
  });

  it('behält die Historie endgültig gelöschter Mappen bis zur Frist', async () => {
    const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
    const t = await d.mappentypen.legeTypAn({ name: 'X', felder: [{ key: 'n', label: 'N', typ: 'text' }] });
    const m = await d.mappen.legeMappeAn({ typId: t.id, werte: { n: 'a' } }, ich.id);
    await d.papierkorbVerwaltung.setzePapierkorbTage(0);
    await d.loeschen.loescheMappe(m.id, ich.id);
    assert.equal(await d.mappenHistorie.historieTage(), 365);
    await d.papierkorbVerwaltung.raeumePapierkorbAuf(Date.now() + 100 * 86_400_000);
    // Die Mappe gibt es nicht mehr; die Historie steht noch im Repo.
    const repo = (d as unknown as { repo: { historie(id: string): Promise<unknown[]> } }).repo;
    assert.equal((await repo.historie(m.id)).length, 2);
    await d.papierkorbVerwaltung.raeumePapierkorbAuf(Date.now() + 400 * 86_400_000);
    assert.equal((await repo.historie(m.id)).length, 0);
    await assert.rejects(d.mappenHistorie.setzeHistorieTage(-1), /ganze Zahl/);
  });

  it('zählt beim Anlegen nur Felder mit Wert – ein unberührtes Ja/Nein-Feld nicht (#1492, #2190)', async () => {
    const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
    const t = await d.mappentypen.legeTypAn({
      name: 'Rechnung',
      felder: [
        { key: 'nr', label: 'Nummer', typ: 'text' },
        { key: 'umlage', label: 'Umlagefähig', typ: 'janein' },
        { key: 'bezahlt', label: 'Bezahlt', typ: 'janein' },
      ],
    });
    const m = await d.mappen.legeMappeAn({ typId: t.id, werte: { nr: 'R-1', bezahlt: true } }, ich.id);
    assert.equal(m.werte.umlage, null, 'nie gesetzt bleibt leer, nicht „nein“ (#2190)');
    const angelegt = (await d.mappenHistorie.historie(m.id)).find((e) => e.art === 'angelegt')!;
    assert.deepEqual(
      (angelegt.daten.aenderungen as Array<{ feld: string }>).map((a) => a.feld),
      ['nr', 'bezahlt'],
    );
    // „Ja“ → „Nein“ ist eine echte Änderung und steht weiter in der Historie.
    await d.mappen.aendereMappe(m.id, { werte: { bezahlt: false } }, ich.id);
    const g = (await d.mappenHistorie.historie(m.id)).find((e) => e.art === 'geaendert')!;
    assert.deepEqual(
      (g.daten.aenderungen as Array<{ feld: string; alt: string; neu: string }>).map((a) => [a.feld, a.alt, a.neu]),
      [['bezahlt', 'Ja', 'Nein']],
    );
  });

  it('unterscheidet „nie gesetzt“ von „nein“: gespeichertes „nein“ bleibt, wie es ist (#2190)', async () => {
    const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
    const t = await d.mappentypen.legeTypAn({
      name: 'Rechnung',
      felder: [
        { key: 'nr', label: 'Nummer', typ: 'text' },
        { key: 'umlage', label: 'Umlagefähig', typ: 'janein' },
        { key: 'bezahlt', label: 'Bezahlt', typ: 'janein' },
      ],
    });
    const m = await d.mappen.legeMappeAn({ typId: t.id, werte: { nr: 'R-2', bezahlt: false } }, ich.id);
    assert.deepEqual([m.werte.umlage, m.werte.bezahlt], [null, false]);
    const n = await d.mappen.aendereMappe(m.id, { werte: { nr: 'R-3' } }, ich.id);
    assert.deepEqual([n.werte.umlage, n.werte.bezahlt], [null, false], 'nicht gesendet: beides bleibt');
    const o = await d.mappen.aendereMappe(m.id, { werte: { umlage: null } }, ich.id);
    assert.equal(o.werte.umlage, null);
    // Leer → gesetzt ist eine echte Änderung (etwa durch „Alles erledigen“ oder ein Paket).
    const p = await d.mappen.aendereMappe(m.id, { werte: { umlage: true } }, ich.id);
    assert.equal(p.werte.umlage, true);
  });
});
