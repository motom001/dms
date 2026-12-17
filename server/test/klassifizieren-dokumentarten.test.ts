/**
 * Rechnung statt Vertrag (#2012): Die Dokumentarten vom Anfang von „Woran man ihn erkennt“ zählen beim Klassifizieren wie
 * der Name des Typs, und „Ihre Jahresabrechnung“ ist eine Überschrift. So schlägt eine Jahresabrechnung Erdgas mit
 * Vertragsnummer die Rechnung vor, nicht den Vertrag, und „Lohnsteuerbescheinigung“ den Steuernachweis, nicht die
 * Bescheinigung. Firmen und Texte sind erfunden (Persona Lena Muster, example.org).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { dokumentarten } from '../../shared/src/klassifizierung';
import type { Mappentyp, Register } from '../../shared/src/model';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { artenAlsNamen } from '../src/erkennung/klassifizierung-wege';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';

const FELDER: Register = { key: 'allgemein', name: 'Allgemein', art: 'felder' };
const DOKS: Register = { key: 'dokumente', name: 'Dokumente', art: 'dokumente' };

const RECHNUNG = 'Rechnung, Beitragsrechnung, Jahresabrechnung oder Schlussrechnung mit Rechnungsnummer, Netto, Gesamtbetrag';
const STEUER = 'Lohnsteuerbescheinigung, Zuwendungsbestätigung oder Bescheinigung für das Finanzamt: Lohnsteuer, Zuwendung';

const JAHRESABRECHNUNG = `Beispielwerke Musterstadt GmbH
Strom, Gas, Wasser
Beispielwerke Musterstadt GmbH · Werkweg 1 · 01067 Musterstadt

Lena Muster                                                     Musterstadt, 09.03.2026
Lindenweg 4
01234 Beispielort

Ihre Jahresabrechnung Erdgas

Kundennummer: 600 1234 · Vertragsnummer: G-12345 · Abrechnungszeitraum: 01.03.2025 bis 28.02.2026

 Arbeitspreis           13.960 kWh      7,20 ct/kWh         1.005,12 €
 Grundpreis             12 Monate         12,00 €           144,00 €
 Guthaben                                                     5,88 €`;

describe('Dokumentarten vom Anfang (#2012)', () => {
  it('nur eine Aufzählung mit „oder“ vor dem ersten Doppelpunkt oder „mit“', () => {
    assert.deepEqual(dokumentarten(RECHNUNG), ['Rechnung', 'Beitragsrechnung', 'Jahresabrechnung', 'Schlussrechnung']);
    assert.deepEqual(dokumentarten(STEUER), ['Lohnsteuerbescheinigung', 'Zuwendungsbestätigung', 'Bescheinigung für das Finanzamt']);
    assert.deepEqual(dokumentarten('Vertrag mit Vertragsnummer, Preis oder Tarif'), [], 'ohne „oder“ vorn keine Arten');
    assert.deepEqual(dokumentarten('Steuerbescheinigung: Lohnsteuer oder Kirchensteuer'), []);
    assert.deepEqual(dokumentarten(undefined), []);
    assert.deepEqual(
      dokumentarten('Bescheinigung über die Beiträge zu einer privaten Rentenversicherung oder Rentenbescheid: Beitrag'),
      ['Rentenbescheid'],
      'mehr als fünf Wörter ist keine Überschrift',
    );
  });

  const typ = (id: string, name: string, erkennbarAn: string) => ({ id, name, erkennbarAn, felder: [] }) as unknown as Mappentyp;
  const namen = (text: string, ziele: Mappentyp[]) =>
    Object.fromEntries([...artenAlsNamen(text, ziele)].map(([id, n]) => [id, n.map((x) => x.name)]));

  it('zählt als Überschrift, nicht als Feldname, nicht als Fortsetzung eines Satzes', () => {
    const ziele = [typ('steuer', 'Steuernachweis', STEUER), typ('b', 'Bescheinigung', 'Bescheinigung oder Meldebescheinigung: Anschrift')];
    assert.deepEqual(namen('Beispiel GmbH\nLohnsteuerbescheinigung 2025\nLena Muster', ziele), { steuer: ['Lohnsteuerbescheinigung'] });
    assert.deepEqual(namen('Beispiel GmbH\nBescheinigung für das Finanzamt – Beiträge 2025', ziele), {
      steuer: ['Bescheinigung für das Finanzamt'],
      b: ['Bescheinigung'],
    });
    assert.deepEqual(namen('Beispiel GmbH\nZuwendungsbestätigung: siehe Anlage', ziele), {}, 'Feldname');
    assert.deepEqual(
      namen(
        'Beispiel GmbH\nIm Garantiefall brauchen wir den Kaufbeleg und die Bescheinigung und die\nLohnsteuerbescheinigung. Bitte aufbewahren.',
        ziele,
      ),
      {},
      'Fortsetzung eines Satzes',
    );
  });

  it('der Name eines anderen Kandidaten gehört diesem', () => {
    const ziele = [
      typ('fz', 'Fahrzeug', 'Zulassungsbescheinigung oder Kaufvertrag zum Fahrzeug: Kennzeichen'),
      typ('zb', 'Zulassungsbescheinigung', 'Zulassungsbescheinigung: Fahrzeugschein, Halter'),
    ];
    assert.deepEqual(namen('Stadt Musterstadt\nZulassungsbescheinigung Teil I\nMU-LM 123', ziele), {});
  });
});

async function aufbau() {
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: lena } = await konten.einrichten({ email: 'lena@example.org', name: 'Lena Muster', passwort: 'ein-langes-passwort' });
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const art = await d.mappentypen.legeTypAn({
    name: 'Vertragsart',
    ausPost: false,
    felder: [
      { key: 'name', label: 'Name', typ: 'text', pflicht: true },
      { key: 'erkennungswoerter', label: 'Erkennungswörter', typ: 'text' },
    ],
    titelFeld: 'name',
    register: [{ ...FELDER, felder: ['name', 'erkennungswoerter'] }],
  });
  const vertrag = await d.mappentypen.legeTypAn({
    name: 'Vertrag',
    erkennbarAn: 'Vertrag mit Vertragsnummer, Beginn oder Laufzeit, Preis oder Tarif, Kündigung',
    felder: [
      { key: 'art', label: 'Vertragsart', typ: 'referenz', zielTyp: art.id, erkennung: {} },
      { key: 'nr', label: 'Vertragsnummer', typ: 'text' },
    ],
    register: [{ ...FELDER, felder: ['art', 'nr'] }, DOKS],
  });
  const rechnung = await d.mappentypen.legeTypAn({
    name: 'Rechnung',
    erkennbarAn: RECHNUNG,
    felder: [{ key: 'nr', label: 'Rechnungsnummer', typ: 'text' }],
    register: [{ ...FELDER, felder: ['nr'] }, DOKS],
  });
  await d.mappen.legeMappeAn({ typId: art.id, werte: { name: 'Gas', erkennungswoerter: 'Gaslieferung, Erdgas, Arbeitspreis' } }, lena.id);
  const A = await d.rechtepruefung.zugriff({ id: lena.id, rolle: 'admin' });
  const brief = async (text: string) => {
    const p = await d.post.legePostAn({ betreff: 'Brief' }, { id: lena.id, name: 'Lena Muster' });
    const x = (
      await d.dokumente.ladeHoch(
        p.id,
        { register: 'dokumente', name: 'brief.pdf', typ: 'application/pdf' },
        Buffer.from('%PDF-1.4 x'),
        lena.id,
      )
    ).dokument;
    await d.volltexte.schreibeVolltext(x.id, { text }, { id: lena.id, herkunft: 'Test', paket: false });
    return x.id;
  };
  return { d, A, vertrag, rechnung, brief };
}

describe('Rechnung statt Vertrag (#2012)', () => {
  it('Jahresabrechnung Erdgas mit Vertragsnummer: Rechnung vorn, ohne „Überschrift fehlt“', async () => {
    const x = await aufbau();
    const k = await x.d.erkennung.klassifizierung.klassifiziere({ dokumente: [await x.brief(JAHRESABRECHNUNG)] }, x.A);
    assert.equal(k.typen[0]?.typId, x.rechnung.id, JSON.stringify(k.typen));
    assert.equal(k.typen[0].belege.find((b) => b.weg === 'kern')?.wort, 'Jahresabrechnung');
    assert.ok(!k.gruende?.[x.rechnung.id]?.some((g) => g.art === 'ueberschrift-fehlt'));
    const v = k.typen.find((t) => t.typId === x.vertrag.id);
    assert.ok(!v || v.sicherheit < k.typen[0].sicherheit, 'der Vertrag höchstens dahinter');
  });

  it('„Ihr Vertrag verlängert sich …“ im Satz ist keine Überschrift', async () => {
    const x = await aufbau();
    const text = 'Beispielwerke GmbH\nLena Muster\n\nIhr Vertrag verlängert sich um ein weiteres Jahr, wenn Sie nicht kündigen.\n';
    const k = await x.d.erkennung.klassifizierung.klassifiziere({ dokumente: [await x.brief(text)] }, x.A);
    assert.ok(!k.typen.some((t) => t.belege.some((b) => b.weg === 'kern')), JSON.stringify(k.typen));
  });
});
