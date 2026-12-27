/**
 * Kennenlernen einrichten mit echter Ablage: Ein langes Gespräch passt in den gemerkten Stand (#2584). Pakete
 * und Personen sind erfunden.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bereinigeStand } from '../../shared/src/kennenlernen-stand';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { zipPuffer } from '../src/formate/zip';
import { Fachfehler } from '../src/grundlagen/fehler';
import { kontextTeile } from '../src/http/routen-kontext-teile';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { Paketverwaltung } from '../src/pakete/verwaltung/index';
import { speicherRepo } from '../src/repo/speicher';
import { imModus } from './hilfen';

const PW = 'ein-langes-passwort';
const paket = (id: string, inhalt: Record<string, string>) =>
  zipPuffer(
    Object.entries({
      'manifest.yaml': `schema: 1\nid: ${id}\nname: ${id}\nversion: 1.0.0\nbeschreibung: Test.\nautor: { name: Test, github: test }\nlizenz: MIT\ndms: ">=0.285.0"\ninhalt:\n${Object.keys(
        inhalt,
      )
        .map((x) => `  ${x}: inhalt/${x}.yaml`)
        .join('\n')}\n`,
      ...Object.fromEntries(Object.entries(inhalt).map(([k, x]) => [`inhalt/${k}.yaml`, x])),
    }).map(([name, x]) => ({ name, daten: Buffer.from(x) })),
    new Date('2026-01-01T12:00:00Z'),
  );
const typ = (schluessel: string, name: string) => `- schluessel: ${schluessel}
  name: ${name}
  felder:
    - { key: name, label: Name, typ: text }
    - { key: notiz, label: Notiz, typ: text }
    - { key: iban, label: IBAN, typ: text, format: iban }
  register:
    - { key: allgemein, name: Allgemein, art: felder, felder: [name, notiz, iban] }
`;
const VERTRAEGE = 40;
const FRAGEN = `fuer: privat
vorstellung: { titel: Hallo, text: Ich bin Ablago., bitte: Hast du Zeit? }
dank: { titel: Danke, text: Bis bald. }
seiten:
  - schluessel: vertraege
    titel: Welche Verträge?
    wozu: Für Fristen.
    fragen:
      - schluessel: iban
        art: eingabe
        text: IBAN
        folgt: [{ mappe: { typ: "vertraege:vertrag", kennung: konto, name: Konto, werte: { name: Konto, iban: "{iban}" } } }]
      - schluessel: vertraege
        art: auswahl
        text: Verträge
        mehrere: true
        antworten:
${Array.from({ length: VERTRAEGE }, (_, i) => `          - { schluessel: v${i}, text: Vertrag ${i}, folgt: [{ mappe: { typ: "vertraege:vertrag", kennung: v${i}, name: Vertrag Nummer ${i}, werte: { name: Vertrag Nummer ${i}, notiz: Beim Kennenlernen erzählt } } }] }`).join('\n')}
`;

async function aufbau() {
  const d = new Dienst(speicherRepo(), speicherDateien());
  const konten = new Konten(
    speicherKontoRepo(),
    () => null,
    () => 'http://localhost',
    d.systemtypen.benutzerspiegel(),
  );
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: lena } = await konten.einrichten({ email: 'lena@example.org', name: 'Lena Muster', passwort: PW });
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const p = new Paketverwaltung(d, { version: () => '0.357.0', benutzer: async () => [] });
  for (const x of [paket('vertraege', { mappentypen: typ('vertrag', 'Vertrag') }), paket('zuhause', { kennenlernen: FRAGEN })]) {
    const { upload } = await p.hochladen(x, lena);
    await p.installiere({ upload, bestaetigt: true, rechteBestaetigt: true }, lena);
  }
  const { kennenlernen } = kontextTeile(d, konten, {});
  const typId = async (paketId: string, t: string) => (await d.kern.repo.listePakete()).find((x) => x.id === paketId)!.typen[t];
  const mappen = async (paketId: string, t: string) => d.kern.repo.listeMappen(await typId(paketId, t));
  const einrichten = async (antworten: Record<string, string | string[]>, mehr = {}) => {
    const wer = imModus(lena);
    await kennenlernen.merke(wer, 'zuhause', { zustand: 'pause', antworten, ...mehr });
    return kennenlernen.einrichten(wer, 'zuhause');
  };
  return { konten, lena, kennenlernen, mappen, einrichten };
}

describe('Kennenlernen: ein langes Gespräch (#2584)', () => {
  it('passt mit allen Mappen in den gemerkten Stand; die Person selbst schreibt weiter nur kurze Einstellungen', async () => {
    const x = await aufbau();
    const alle = Array.from({ length: VERTRAEGE }, (_, i) => `v${i}`);
    const e = await x.einrichten({ vertraege: alle });
    assert.deepEqual([e.mappen.length, e.offen.length], [VERTRAEGE, 0]);
    assert.ok(JSON.stringify((await x.konten.einstellungen(x.lena)).kennenlernen).length > 4000, 'länger als eine übliche Einstellung');
    assert.equal((await x.kennenlernen.stand(imModus(x.lena))).gespraech?.stand.zustand, 'fertig');
    await assert.rejects(
      x.konten.setzeEinstellung(x.lena, 'kennenlernen', { text: 'x'.repeat(4000) }),
      (f) => f instanceof Fachfehler && f.status === 422,
    );
  });

  it('geht dort weiter, wo es an der alten Grenze hängen geblieben ist, ohne doppelte Mappen', async () => {
    const x = await aufbau();
    const erste = ['v0', 'v1', 'v2'];
    await x.einrichten({ vertraege: erste });
    // So stand es danach da: Mappen angelegt, aber der letzte Schritt nicht gemerkt.
    const { kennenlernen } = (await x.konten.einstellungen(x.lena)) as { kennenlernen: Record<string, ReturnType<typeof bereinigeStand>> };
    const alt = structuredClone(kennenlernen.zuhause);
    delete alt.ergebnis!.mappen['mappe:vertraege:vertrag:v2'];
    await x.konten.setzeEinstellung(x.lena, 'kennenlernen', { zuhause: { ...alt, zustand: 'pause' } });
    const e = await x.einrichten({ vertraege: [...erste, 'v3'] });
    assert.equal(e.mappen.length, 4);
    assert.equal((await x.mappen('vertraege', 'vertrag')).length, 4);
  });

  it('eine vertippte IBAN hält die Mappe nicht auf, sie steht unter „Fehlt noch“ (#2620)', async () => {
    const x = await aufbau();
    const e = await x.einrichten({ iban: 'DE00 1234' });
    assert.deepEqual([e.mappen.map((m) => m.text), e.offen], [['Konto'], []]);
    assert.deepEqual(
      e.ergebnis.liste.map((y) => y.text),
      ['Konto: IBAN'],
    );
    const [konto] = await x.mappen('vertraege', 'vertrag');
    assert.deepEqual([konto.werte.name, konto.werte.iban ?? null], ['Konto', null]);
    // Mit der richtigen beim nächsten Mal kommt sie dazu.
    const e2 = await x.einrichten({ iban: 'DE89 3704 0044 0532 0130 00' });
    assert.deepEqual(e2.ergebnis.liste, []);
    assert.ok((await x.mappen('vertraege', 'vertrag'))[0].werte.iban);
  });
});
