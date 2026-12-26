/**
 * Firmen eines Konzerns mit derselben IBAN und Umsatzsteuer-Id (#2472): Der Briefkopf entscheidet, wer der Absender ist –
 * beim Ausfüllen, im Abgleich, bei Neuer Post und beim Merken. Alle Firmen, Personen und Nummern sind erfunden.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { gemerkterAbsender, sichererAbsender } from '../../shared/src/erkennung';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { speicherRepo } from '../src/repo/speicher';

const IBAN = 'DE02 1203 0000 0000 2020 51';
const USTID = 'DE123456789';
const NUTZER = '00000000-0000-4000-8000-000000002472';

const brief = (o: { kopf?: string; mehr?: string } = {}) => `${o.kopf ?? 'Beispiel Versicherung AG, Postanschrift: 12345 Musterstadt'}
Lena Muster
Lindenweg 4
01234 Beispielort

Ihre Kfz-Versicherung vom 12.03.2026
${o.mehr ?? ''}
Bitte überweisen Sie auf unser Konto IBAN ${IBAN}
USt-IdNr. ${USTID}`;

async function aufbau() {
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
  const register = [
    { key: 'allgemein', name: 'Allgemein', art: 'felder' as const },
    { key: 'dokumente', name: 'Dokumente', art: 'dokumente' as const },
  ];
  const text = (key: string, label: string, x: object = {}) => ({
    key,
    label,
    typ: 'text' as const,
    erkennung: {},
    wiederfinden: true,
    ...x,
  });
  const org = await d.mappentypen.legeTypAn({
    name: 'Organisation',
    schluessel: 'organisation',
    felder: [
      text('name', 'Name', { pflicht: true }),
      text('iban', 'IBAN'),
      text('ustid', 'USt-IdNr.'),
      text('email', 'E-Mail'),
      text('kundennummer', 'Kundennummer', { erkennung: { art: 'nummer' } }),
      text('plz', 'PLZ', { wiederfinden: false }),
      text('ort', 'Ort', { wiederfinden: false }),
    ],
    register,
  });
  const person = await d.mappentypen.legeTypAn({
    name: 'Person',
    schluessel: 'person',
    felder: [text('vorname', 'Vorname'), text('nachname', 'Nachname'), text('email', 'E-Mail')],
    register,
  });
  const vertrag = await d.mappentypen.legeTypAn({
    name: 'Vertrag',
    felder: [
      { key: 'titel', label: 'Titel', typ: 'text', pflicht: true },
      { key: 'anbieter', label: 'Anbieter', typ: 'referenz', zielTypen: [org.id, person.id], erkennung: {}, wiederfinden: true },
    ],
    register,
  });
  const lege = (werte: Record<string, string>) => d.mappen.legeMappeAn({ typId: org.id, werte }, NUTZER);
  const fuelle = async (t: string) => {
    const r = await d.erkennung.fuerTyp(vertrag.id, { text: t });
    return { v: r.vorschlaege.anbieter, neu: r.neu.anbieter };
  };
  const post = async (t: string) => {
    const p = await d.post.legePostAn({ betreff: 'Brief' }, { id: NUTZER, name: 'Lena' });
    const { dokument } = await d.dokumente.ladeHoch(
      p.id,
      { register: 'dokumente', name: 'brief.pdf', typ: 'application/pdf' },
      Buffer.from('%PDF-1.4 brief'),
      NUTZER,
    );
    await d.volltexte.schreibeVolltext(dokument.id, { text: t }, { id: NUTZER, herkunft: 'Test', paket: false });
    return { e: await d.erkennung.fuerBenutzer(p.id), roh: (await d.kern.repo.erkennungLies(p.id))?.ergebnis };
  };
  return { d, org, vertrag, lege, fuelle, post };
}

const SCHWESTER = { name: 'Muster Krankenversicherung AG', iban: IBAN, ustid: USTID };

describe('Gemeinsame IBAN und Umsatzsteuer-Id im Konzern (#2472)', () => {
  it('andere Firma im Briefkopf: unsicher mit Hinweis, daneben „neu anlegen“ mit ihrem Namen', async () => {
    const x = await aufbau();
    const schwester = await x.lege(SCHWESTER);
    const { v, neu } = await x.fuelle(brief());
    assert.equal(v?.wert, schwester.id);
    assert.equal(v?.sicherheit, 'niedrig');
    assert.equal(v?.strittig, true, 'nur zur Wahl, nie eingetragen');
    assert.match(v?.hinweis ?? '', /Im Briefkopf steht „Beispiel Versicherung AG“/);
    assert.equal(neu?.werte.name, 'Beispiel Versicherung AG');
    assert.equal(neu?.werte.plz, '12345');
  });

  it('gibt es die Organisation aus dem Briefkopf, geht sie vor – auch mit Komma am Namen', async () => {
    for (const name of ['Beispiel Versicherung AG', 'Beispiel Versicherung,']) {
      const x = await aufbau();
      await x.lege(SCHWESTER);
      const richtig = await x.lege({ name });
      const { v, neu } = await x.fuelle(brief());
      assert.equal(v?.wert, richtig.id);
      assert.equal(v?.sicherheit, 'mittel');
      assert.equal(v?.hinweis, undefined);
      assert.equal(neu, undefined);
      const { e } = await x.post(brief());
      assert.equal(e.absender[0].mappeId, richtig.id);
      assert.equal(e.eindeutig, null);
      assert.equal(e.neuerAbsender, null);
    }
  });

  it('tragen beide dieselbe IBAN, ist die aus dem Briefkopf sicher', async () => {
    const x = await aufbau();
    await x.lege(SCHWESTER);
    const richtig = await x.lege({ name: 'Beispiel Versicherung', iban: IBAN });
    const { v } = await x.fuelle(brief());
    assert.deepEqual([v?.wert, v?.sicherheit], [richtig.id, 'hoch']);
    assert.equal((await x.post(brief())).e.eindeutig, richtig.id);
  });

  it('Kundennummer und E-Mail bleiben stark, andere Schreibweisen derselben Firma auch', async () => {
    const x = await aufbau();
    const m = await x.lege({ ...SCHWESTER, kundennummer: '100-4711' });
    const mitNummer = await x.fuelle(brief({ mehr: 'Kundennummer: 100-4711' }));
    assert.deepEqual([mitNummer.v?.wert, mitNummer.v?.sicherheit, mitNummer.neu], [m.id, 'hoch', undefined]);
    for (const kopf of [
      'Muster Krankenversicherung · Hafenstraße 12 · 12345 Musterstadt',
      'Muster Krankenversicherung a. G., Kundenservice, Hafenstraße 12, 12345 Musterstadt',
      'Lena Beispiel · Hafenstraße 12 · 12345 Musterstadt',
    ]) {
      const { v } = await x.fuelle(brief({ kopf }));
      assert.deepEqual([v?.wert, v?.sicherheit], [m.id, 'hoch'], kopf);
    }
  });

  it('Neue Post: kein eindeutiger Absender, „neu anlegen“, nichts gemerkt', async () => {
    const x = await aufbau();
    const schwester = await x.lege(SCHWESTER);
    await x.d.mappen.legeMappeAn({ typId: x.vertrag.id, werte: { titel: 'Kranken', anbieter: schwester.id } }, NUTZER);
    const { e, roh } = await x.post(brief());
    assert.equal(e.eindeutig, null);
    assert.equal(e.absender[0].widerspruch, 'Beispiel Versicherung AG');
    assert.equal(e.neuerAbsender?.werte.name, 'Beispiel Versicherung AG');
    assert.equal(e.ziele.length, 0, 'der Vertrag der anderen Firma ist kein Ziel');
    assert.equal(gemerkterAbsender(roh), null);
    assert.equal(sichererAbsender(roh), null);
  });

  it('Abgleich: der Treffer und der Vertrag, der ihn erbt, sind unsicher; die gleichnamige steht vorn', async () => {
    const x = await aufbau();
    const schwester = await x.lege(SCHWESTER);
    const kranken = await x.d.mappen.legeMappeAn({ typId: x.vertrag.id, werte: { titel: 'Kranken', anbieter: schwester.id } }, NUTZER);
    const a = await x.d.erkennung.abgleich(brief(), x.vertrag.id);
    for (const id of [schwester.id, kranken.id]) {
      const t = a.treffer.find((y) => y.mappeId === id)!;
      assert.deepEqual([t.sicherheit, t.unsicher, t.widerspruch], ['niedrig', true, 'Beispiel Versicherung AG']);
    }
    const richtig = await x.lege({ name: 'Beispiel Versicherung AG' });
    const b = await x.d.erkennung.abgleich(brief(), x.vertrag.id);
    assert.deepEqual([b.verweise.anbieter[0].mappeId, b.verweise.anbieter[0].unsicher], [richtig.id, false]);
  });
});
