/**
 * Neue Post nachbearbeiten (#2186): Bei „Alles erledigen“ trägt Ablago Von, Datum und Betreff in die Post ein – auch in
 * Post, die vorher kam, und bei „Neu erkennen“. Texte und Firmen erfunden (Persona Lena Muster, example.org).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DARF_EINSTELLUNG } from '../../shared/src/darf';
import { betreffzeile, findeAngaben } from '../../shared/src/erkennung';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { betreffAusDatei, postWerte } from '../src/erkennung/erledigen';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';

const BRIEF = `Beispiel Versicherung AG, · Versicherungsweg 2 · 01067 Musterstadt
Lena Muster
Lindenweg 4
01234 Beispielort

Musterstadt, 14.01.2026

Versicherte Person          Versicherungsnummer
Lena Muster  12.03.1960     12 345 678 9
Versicherungsnummer: 123456789
Vers.-Nr. 12 345 678 9

Ihr Beitrag ab Februar

Sehr geehrte Frau Muster,
ab Februar gilt ein neuer Beitrag.`;

async function aufbau() {
  const einst = speicherEinstellungen();
  await einst.schreibe(DARF_EINSTELLUNG, { pakete: 'lokal', selbst: 'vorschlag', hoechstens: {}, herkunft: 'neu' });
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: einst });
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: lena } = await konten.einrichten({ email: 'lena@example.org', name: 'Lena Muster', passwort: 'ein-langes-passwort' });
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const A = await d.rechtepruefung.zugriff({ id: lena.id, rolle: 'admin' });
  const post = await d.post.legePostAn({ betreff: 'Scan_20260115_0001' }, { id: lena.id, name: 'Lena Muster' });
  const dok = (
    await d.dokumente.ladeHoch(
      post.id,
      { register: 'dokumente', name: 'Scan_20260115_0001.pdf', typ: 'application/pdf' },
      Buffer.from('%PDF-1.4 x'),
      lena.id,
    )
  ).dokument;
  await d.volltexte.schreibeVolltext(dok.id, { text: BRIEF }, { id: lena.id, herkunft: 'Test', paket: false });
  await d.erkennung.vorberechnung.fertig();
  return { d, einst, lena, A, post };
}

describe('Neue Post nachbearbeiten (#2186)', () => {
  it('bei „Erkennen und vorlegen“ bleibt die Post, wie sie ist; nach dem Wechsel trägt Ablago Von, Datum und Betreff ein', async () => {
    const x = await aufbau();
    const vorher = (await x.d.mappen.holeMappe(x.post.id)).mappe.werte;
    assert.equal(vorher.betreff, 'Scan_20260115_0001');
    assert.equal(vorher.von, null);
    assert.deepEqual(await x.d.erkennung.nachzubearbeiten(), [x.post.id]);
    await x.einst.schreibe(DARF_EINSTELLUNG, { pakete: 'lokal', selbst: 'alles', hoechstens: {}, herkunft: 'neu' });
    // „Neu erkennen“ wendet die Einstellung an.
    await x.d.erkennung.nachbearbeiten(x.post.id);
    const w = (await x.d.mappen.holeMappe(x.post.id)).mappe.werte;
    assert.equal(w.von, 'Beispiel Versicherung AG', 'ohne Komma am Ende');
    assert.equal(w.datum, '2026-01-14', 'das Datum des Schreibens, nicht das Geburtsdatum');
    assert.equal(w.betreff, 'Ihr Beitrag ab Februar', 'die Betreffzeile, nicht noch einmal der Absender (#2397)');
    const liste = await x.d.nachsehen.liste({ ich: { id: x.lena.id, rolle: 'admin' }, z: x.A });
    assert.equal(liste.length, 1);
    assert.equal(liste[0].art, 'ausgefuellt');
    assert.deepEqual(liste[0].felder.map((f) => f.key).sort(), ['betreff', 'datum', 'von']);
    // Noch einmal: nichts mehr zu tun, nichts überschrieben.
    await x.d.erkennung.nachbearbeiten(x.post.id);
    assert.equal((await x.d.nachsehen.liste({ ich: { id: x.lena.id, rolle: 'admin' }, z: x.A })).length, 1);
  });

  it('dieselbe Nummer steht nur einmal da, auch mit Leerzeichen', () => {
    const n = findeAngaben(BRIEF).nummern.map((y) => y.wert.replace(/\s/g, ''));
    assert.equal(n.filter((y) => y === '123456789').length, 1, JSON.stringify(n));
  });

  it('was jemand eingetragen hat, bleibt', () => {
    const e = {
      angaben: { datum: { wert: '2026-01-14', sicherheit: 'hoch' as const, fundstelle: '' }, betrag: null, nummern: [] },
      briefkopf: null,
    };
    const x = { dateinamen: ['brief.pdf'], typName: 'Rechnung', absender: 'Stadtwerke Muster' };
    const post = { erstellt: '2026-01-15T08:00:00Z', werte: { von: 'Von Hand', datum: '2026-01-10', betreff: 'Strom Januar' } };
    assert.deepEqual(postWerte(post, e, x), {});
    const neu = { erstellt: '2026-01-15T08:00:00Z', werte: { von: null, datum: '2026-01-15', betreff: 'brief' } };
    assert.deepEqual(postWerte(neu, e, x), { von: 'Stadtwerke Muster', datum: '2026-01-14', betreff: 'Rechnung – Stadtwerke Muster' });
    // Kurz nach Mitternacht angekommen: In UTC ist noch der Tag davor (#2397).
    const nachts = { erstellt: '2026-01-15T23:30:00Z', werte: { ...neu.werte, datum: '2026-01-16' } };
    assert.equal(postWerte(nachts, e, x).datum, '2026-01-14');
  });

  it('der Betreff ist nie nur der Absender (#2397)', () => {
    const e = { angaben: { datum: null, betrag: null, nummern: [] }, briefkopf: null };
    const x = { dateinamen: ['brief.pdf'], typName: '', absender: 'Stadtwerke Muster' };
    const neu = { erstellt: '2026-01-15T08:00:00Z', werte: { von: null, datum: '2026-01-15', betreff: 'brief' } };
    assert.deepEqual(postWerte(neu, e, x), { von: 'Stadtwerke Muster' }, 'ohne Betreffzeile bleibt der Dateiname');
    assert.deepEqual(postWerte(neu, e, { ...x, betreffzeile: 'Stadtwerke Muster' }), { von: 'Stadtwerke Muster' });
    assert.equal(postWerte(neu, e, { ...x, betreffzeile: 'Neue Preise ab März' }).betreff, 'Neue Preise ab März');
    assert.equal(postWerte(neu, e, { ...x, typName: 'Rechnung', betreffzeile: 'Neue Preise' }).betreff, 'Rechnung – Stadtwerke Muster');
  });

  it('Betreffzeile nach ihrem Platz im Brief (#2397)', () => {
    const kopf = 'Stadtwerke Muster · Werkweg 1 · 01067 Musterstadt\nLena Muster\nLindenweg 4\n01234 Beispielort\n\n';
    const brief = (mitte: string) => `${kopf}${mitte}\n\nSehr geehrte Frau Muster,\nvielen Dank.`;
    for (const [mitte, soll] of [
      ['Musterstadt, 14.01.2026\n\nNeue Preise ab März', 'Neue Preise ab März'],
      ['Ihr Antrag vom 03.01.2026\nVorgangsnummer: 4711-22', 'Ihr Antrag vom 03.01.2026'],
      ['Ihre neuen Gaspreise\n\nKundennummer: 600 4521 · Vertragsnummer: G-1', 'Ihre neuen Gaspreise'],
      ['Betreff: Zählertausch im Lindenweg\n\nMusterstadt, den 14. Januar 2026', 'Zählertausch im Lindenweg'],
      // Kein Betreff: nur Anschrift, Datum, Kennzahl, Informationsblock in Spalten oder unlesbarer Text.
      ['', null],
      ['Musterstadt, den 14. Januar 2026', null],
      ['Kundennummer: 4711 22 33', null],
      ['Ansprechpartner Max Beispiel', null],
      ['Rechnungsdatum      Kundennummer      Seite', null],
      ['|_ 7.;: Abr~ 3/% 11 ..', null],
    ] as const)
      assert.equal(betreffzeile(brief(mitte)), soll, mitte);
    assert.equal(betreffzeile('Lena Muster\nLindenweg 4\n01234 Beispielort'), null, 'ohne Anrede keine Vermutung');
  });

  it('Dateinamen vom Scanner erkennen', () => {
    for (const b of ['Scan_20260115_0001', 'IMG_4711', '20260115123456', 'scan.pdf', 'Neue Post'])
      assert.ok(betreffAusDatei(b, ['scan.pdf']), b);
    for (const b of ['Strom Januar', 'Ihre Rechnung 2026-117']) assert.ok(!betreffAusDatei(b, ['scan.pdf']), b);
  });
});
