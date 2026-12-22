/**
 * Erkennung lernt aus Zuordnungen (#2013): Wohin die Post eines Absenders ging, bleibt auch nach „Übernehmen“ (die Post
 * wird aufgelöst) bekannt – für den Absender als Beleg bei „Wohin gehört das?“ (#1680); die Zielvorschläge prüft
 * erkennung.test.ts. Firmen und Texte sind erfunden (Persona Lena Muster, example.org).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Register } from '../../shared/src/model';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { gemerkterAbsender, sichererAbsender } from '../../shared/src/erkennung';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';

const FELDER: Register = { key: 'allgemein', name: 'Allgemein', art: 'felder' };
const DOKS: Register = { key: 'dokumente', name: 'Dokumente', art: 'dokumente' };

async function aufbau() {
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: lena } = await konten.einrichten({ email: 'lena@example.org', name: 'Lena Muster', passwort: 'ein-langes-passwort' });
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const typ = (name: string, erkennbarAn: string) =>
    d.mappentypen.legeTypAn({
      name,
      erkennbarAn,
      felder: [{ key: 'nr', label: 'Nummer', typ: 'text' }],
      register: [{ ...FELDER, felder: ['nr'] }, DOKS],
    });
  const wartung = await typ('Wartung', 'Wartung, Prüfbericht, Inspektion einer Anlage');
  const rechnung = await typ('Rechnung', 'Rechnungsnummer, Betrag, Zahlungsziel');
  const firma = await d.mappentypen.legeTypAn({
    name: 'Organisation',
    felder: [{ key: 'name', label: 'Name', typ: 'text', erkennung: { art: 'name' }, wiederfinden: true }],
    register: [{ ...FELDER, felder: ['name'] }, DOKS],
  });
  const A = await d.rechtepruefung.zugriff({ id: lena.id, rolle: 'admin' });
  const firmaHeizung = await d.mappen.legeMappeAn({ typId: firma.id, werte: { name: 'Heizungsbau Beispiel GmbH' } }, lena.id);
  /** Post mit einem Brief, vom Heizungsbauer – oder mit einem anderen Ergebnis der Erkennung. */
  const brief = async (text: string, ergebnis: Record<string, unknown> = { eindeutig: firmaHeizung.id }) => {
    const p = await d.post.legePostAn({ betreff: 'Brief' }, { id: lena.id, name: 'Lena Muster' });
    const dok = (
      await d.dokumente.ladeHoch(
        p.id,
        { register: 'dokumente', name: 'brief.pdf', typ: 'application/pdf' },
        Buffer.from('%PDF-1.4 x'),
        lena.id,
      )
    ).dokument;
    await d.volltexte.schreibeVolltext(dok.id, { text }, { id: lena.id, herkunft: 'Test', paket: false });
    await d.kern.repo.erkennungSchreibe(p.id, ergebnis, gemerkterAbsender(ergebnis));
    return { post: p, dok: dok.id };
  };
  return { d, lena, A, wartung, rechnung, firma, firmaHeizung, brief };
}

const TEXT = 'Heizungsbau Beispiel GmbH\nLena Muster\nLindenweg 4\n01234 Beispielort\n\nIhr Termin am 12.03.2027\nSehr geehrte Frau Muster';

describe('Erkennung lernt aus Zuordnungen, auch wenn die Post aufgelöst wird (#2013)', () => {
  it('Nach „Übernehmen“ in eine vorhandene Mappe zählt der Absender beim nächsten Brief', async () => {
    const x = await aufbau();
    const ziel = await x.d.mappen.legeMappeAn({ typId: x.wartung.id, werte: { nr: 'W-1' } }, x.lena.id);
    const erst = await x.brief(TEXT);
    const r = await x.d.post.ordneZu(erst.post.id, { ziel: ziel.id, aufloesen: true }, x.lena.id, x.A);
    assert.equal(r.aufgeloest, true, 'die Post ist aufgelöst');
    assert.equal(await x.d.kern.repo.holeMappe(erst.post.id), undefined);

    const zweit = await x.brief(TEXT);
    const k = await x.d.erkennung.klassifizierung.klassifiziere({ dokumente: [zweit.dok] }, x.A);
    const b = k.typen.find((t) => t.typId === x.wartung.id)?.belege.find((y) => y.weg === 'absender');
    assert.ok(b, `Beleg „Absender“ für Wartung fehlt: ${JSON.stringify(k.typen)}`);
    assert.equal(b.anzahl, 1);
    assert.equal(k.wege.find((w) => w.weg === 'absender')?.stand, 'ok');
  });

  it('Ohne Auflösen wie bisher – und jede Post zählt einmal, auch wenn sie zweimal zugeordnet wird', async () => {
    const x = await aufbau();
    const w = await x.d.mappen.legeMappeAn({ typId: x.wartung.id, werte: { nr: 'W-1' } }, x.lena.id);
    const w2 = await x.d.mappen.legeMappeAn({ typId: x.wartung.id, werte: { nr: 'W-2' } }, x.lena.id);
    const re = await x.d.mappen.legeMappeAn({ typId: x.rechnung.id, werte: { nr: 'R-1' } }, x.lena.id);
    const a = await x.brief(TEXT);
    await x.d.post.ordneZu(a.post.id, { ziel: w.id, dokumente: [] }, x.lena.id, x.A);
    await x.d.post.ordneZu(a.post.id, { ziel: w2.id, dokumente: [] }, x.lena.id, x.A);
    const b = await x.brief(TEXT);
    await x.d.post.ordneZu(b.post.id, { ziel: w.id, aufloesen: true }, x.lena.id, x.A);
    const c = await x.brief(TEXT);
    await x.d.post.ordneZu(c.post.id, { ziel: re.id, aufloesen: true }, x.lena.id, x.A);

    const neu = await x.brief(TEXT);
    const k = await x.d.erkennung.klassifizierung.klassifiziere({ dokumente: [neu.dok] }, x.A);
    const beleg = (typ: string) => k.typen.find((t) => t.typId === typ)?.belege.find((y) => y.weg === 'absender');
    assert.equal(beleg(x.wartung.id)?.anzahl, 2, 'zwei Post in Wartung');
    assert.equal(beleg(x.rechnung.id)?.anzahl, 1);
    assert.equal(k.typen[0].typId, x.wartung.id);
  });

  it('Verglichen wird nur mit Briefen derselben Art', async () => {
    const x = await aufbau();
    const w = await x.d.mappen.legeMappeAn({ typId: x.wartung.id, werte: { nr: 'W-1' } }, x.lena.id);
    const re = await x.d.mappen.legeMappeAn({ typId: x.rechnung.id, werte: { nr: 'R-1' } }, x.lena.id);
    const von = (briefart: string | null) => ({ briefabsender: { mappeId: x.firmaHeizung.id, sicher: true }, briefart });
    const lege = async (art: string | null, ziel: string) => {
      const p = await x.brief(TEXT, von(art));
      await x.d.post.ordneZu(p.post.id, { ziel, aufloesen: true }, x.lena.id, x.A);
    };
    for (let i = 0; i < 3; i++) await lege(x.wartung.id, w.id);
    await lege(x.rechnung.id, re.id);
    const belege = async (art: string | null) => {
      const p = await x.brief(TEXT, von(art));
      const k = await x.d.erkennung.klassifizierung.klassifiziere({ dokumente: [p.dok] }, x.A);
      return Object.fromEntries(
        k.typen.flatMap((t) => t.belege.filter((b) => b.weg === 'absender').map((b) => [t.typId, [b.anzahl, b.sicherheit]])),
      );
    };
    assert.deepEqual(await belege(x.rechnung.id), { [x.rechnung.id]: [1, 0.45] }, 'nur die eine Rechnung');
    assert.deepEqual(await belege(x.firma.id), {}, 'diese Art Brief kam noch nie');
    const alle = await belege(null);
    assert.equal(alle[x.wartung.id][0], 3, 'spricht der Text für keinen Typ, zählen alle');
    assert.equal(alle[x.rechnung.id][0], 1);
  });

  it('Das eigene Konto ist nie der Absender, auch wenn seine IBAN als einziges starkes Merkmal im Brief steht', async () => {
    const x = await aufbau();
    const konto = await x.d.mappentypen.legeTypAn({
      name: 'Konto',
      felder: [{ key: 'iban', label: 'IBAN', typ: 'text', erkennung: { art: 'iban' }, wiederfinden: true }],
      register: [{ ...FELDER, felder: ['iban'] }, DOKS],
    });
    const giro = await x.d.mappen.legeMappeAn({ typId: konto.id, werte: { iban: 'DE02 1203 0000 0000 2020 51' } }, x.lena.id);
    const text = `${TEXT}\n\nRechnungsnummer 4711, Betrag 84,00 EUR, Zahlungsziel 14 Tage\nWir buchen von DE02 1203 0000 0000 2020 51 ab.`;
    const p = await x.d.post.legePostAn({ betreff: 'Rechnung', nachricht: text }, { id: x.lena.id, name: 'Lena Muster' });
    const A = await x.d.rechtepruefung.zugriff({ id: x.lena.id, rolle: 'admin' });
    const e = await x.d.erkennung.fuerBenutzer(p.id, A);
    assert.equal(e.eindeutig, giro.id, 'für das automatische Zuordnen bleibt es beim einzigen starken Treffer');
    assert.ok(!('briefabsender' in e) && !('briefart' in e), 'bleibt auf dem Server');
    const g = (await x.d.kern.repo.erkennungLies(p.id))!.ergebnis as Record<string, unknown>;
    assert.deepEqual(g.briefabsender, { mappeId: x.firmaHeizung.id, sicher: false });
    assert.equal(g.briefart, x.rechnung.id, 'der Text sieht nach Rechnung aus');
    assert.equal(sichererAbsender(g), null, '„Gelerntes“ braucht einen sicheren Absender');

    const ziel = await x.d.mappen.legeMappeAn({ typId: x.rechnung.id, werte: { nr: 'R-1' } }, x.lena.id);
    await x.d.post.ordneZu(p.id, { ziel: ziel.id, aufloesen: true }, x.lena.id, A);
    const repo = x.d.kern.repo;
    assert.deepEqual(await repo.absenderZiele(x.firmaHeizung.id, 10), [{ post: p.id, ziele: [ziel.id], briefart: x.rechnung.id }]);
    assert.deepEqual(await repo.absenderZiele(giro.id, 10), []);
  });

  it('Ergebnisse von früher kennen nur den eindeutigen Absender', () => {
    assert.equal(gemerkterAbsender({ eindeutig: 'a' }), 'a');
    assert.equal(sichererAbsender({ eindeutig: 'a' }), 'a');
    assert.equal(gemerkterAbsender({ eindeutig: 'konto', briefabsender: null }), null);
    assert.equal(gemerkterAbsender(undefined), null);
  });
});
