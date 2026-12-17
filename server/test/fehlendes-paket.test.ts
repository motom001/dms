/**
 * Fehlendes Paket anbieten (#1920): Passt ein Brief sicher zu einem Mappentyp aus einem nicht installierten Paket, sagt
 * „Wohin gehört das?“ es; Familienmitglieder bitten die Verwaltenden darum. Texte und Firmen sind erfunden
 * (Persona Lena Muster, example.org).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DARF_EINSTELLUNG } from '../../shared/src/darf';
import type { Register } from '../../shared/src/model';
import type { Katalog } from '../../shared/src/pakete/katalog';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { katalogSicher } from '../src/erkennung/fehlendes-paket';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';

const FELDER: Register = { key: 'allgemein', name: 'Allgemein', art: 'felder' };
const DOKS: Register = { key: 'dokumente', name: 'Dokumente', art: 'dokumente' };

const HU = `Prüfstelle Beispiel GmbH · Prüfweg 1 · 01067 Musterstadt
Lena Muster, Lindenweg 4, 01234 Beispielort

Untersuchungsbericht Hauptuntersuchung
Amtliches Kennzeichen B-XY 123, Fahrzeug-Identifizierungsnummer WVWZZZ1KZ0W000001
Ergebnis: ohne festgestellte Mängel. Nächste Hauptuntersuchung 12/2028. Prüfplakette zugeteilt.`;

const KATALOG = {
  pakete: [
    {
      id: 'fahrzeuge',
      name: 'Fahrzeuge',
      versionen: [
        {
          inhalt: {
            mappentypen: [
              {
                schluessel: 'hu_bericht',
                name: 'Hauptuntersuchung',
                erkennbarAn:
                  'Untersuchungsbericht oder Prüfbericht: amtliches Kennzeichen, Fahrzeug-Identifizierungsnummer, Prüfplakette, Mängel',
              },
              { schluessel: 'fahrzeug', name: 'Fahrzeug' },
            ],
          },
        },
      ],
    },
  ],
} as unknown as Katalog;

async function aufbau() {
  const einst = speicherEinstellungen();
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: einst });
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: lena } = await konten.einrichten({ email: 'lena@example.org', name: 'Lena Muster', passwort: 'ein-langes-passwort' });
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  await d.mappentypen.legeTypAn({
    name: 'Rechnung',
    erkennbarAn: 'Rechnungsnummer, Betrag, zahlbar bis',
    felder: [{ key: 'nr', label: 'Rechnungsnummer', typ: 'text' }],
    register: [{ ...FELDER, felder: ['nr'] }, DOKS],
  });
  const A = await d.rechtepruefung.zugriff({ id: lena.id, rolle: 'admin' });
  const post = await d.post.legePostAn({ betreff: 'Brief' }, { id: lena.id, name: 'Lena Muster' });
  const dok = (
    await d.dokumente.ladeHoch(
      post.id,
      { register: 'dokumente', name: 'hu.pdf', typ: 'application/pdf' },
      Buffer.from('%PDF-1.4 x'),
      lena.id,
    )
  ).dokument;
  await d.volltexte.schreibeVolltext(dok.id, { text: HU }, { id: lena.id, herkunft: 'Test', paket: false });
  await d.erkennung.vorberechnung.fertig();
  return { d, lena, A, post, dok, einst };
}

describe('Fehlendes Paket anbieten (#1920)', () => {
  it('sicher nur mit Überschrift und „Woran man ihn erkennt“ zusammen, und nur sicherer als installierte Typen', () => {
    const typen = [
      {
        paket: 'fahrzeuge',
        paketName: 'Fahrzeuge',
        schluessel: 'hu_bericht',
        name: 'Hauptuntersuchung',
        erkennbarAn: 'Untersuchungsbericht oder Prüfbericht: amtliches Kennzeichen, Fahrzeug-Identifizierungsnummer, Prüfplakette, Mängel',
      },
    ];
    const t = katalogSicher(HU, typen);
    assert.equal(t?.paket, 'fahrzeuge');
    assert.equal(t?.paketName, 'Fahrzeuge');
    assert.ok(t!.sicherheit >= 0.75, String(t?.sicherheit));
    assert.equal(katalogSicher(HU, typen, 0.95), null, 'ein installierter Typ ist sicherer');
    // Nur die Überschrift reicht nicht (60 %), nur ein paar Wörter auch nicht.
    assert.equal(katalogSicher('Hauptuntersuchung\nTermin am Montag.', typen), null);
    assert.equal(katalogSicher('Ihr Untersuchungsbericht und die Prüfplakette liegen bei.', typen), null);
  });

  it('„Wohin gehört das?“ nennt das Paket nach einem Abruf des Katalogs; abschaltbar und bei „nichts von sich aus“ aus', async () => {
    const x = await aufbau();
    const eingabe = { dokumente: [x.dok.id] };
    assert.equal((await x.d.erkennung.klassifizierung.klassifiziere(eingabe, x.A)).fehlendesPaket, undefined, 'ohne Katalog nichts');
    await x.d.erkennung.fehlendePakete.merkeKatalog(KATALOG);
    const k = await x.d.erkennung.klassifizierung.klassifiziere(eingabe, x.A);
    assert.equal(k.fehlendesPaket?.paket, 'fahrzeuge');
    assert.equal(k.fehlendesPaket?.name, 'Hauptuntersuchung');
    await x.d.erkennung.setzeStandard({ paketvorschlag: false });
    assert.equal((await x.d.erkennung.engineStand()).paketvorschlag, false);
    assert.equal((await x.d.erkennung.klassifizierung.klassifiziere(eingabe, x.A)).fehlendesPaket, undefined);
    await x.d.erkennung.setzeStandard({ paketvorschlag: true });
    await x.einst.schreibe(DARF_EINSTELLUNG, { pakete: 'lokal', selbst: 'nichts', hoechstens: {}, herkunft: 'neu' });
    assert.equal((await x.d.erkennung.klassifizierung.klassifiziere(eingabe, x.A)).fehlendesPaket, undefined);
  });

  it('Bitte um das Paket: nur bekannte, nicht installierte Pakete; Namen aus dem Katalog; je Person einmal', async () => {
    const x = await aufbau();
    const f = x.d.erkennung.fehlendePakete;
    await assert.rejects(f.bitteUm('fahrzeuge', 'hu_bericht', x.post.id, { id: x.lena.id, name: 'Lena Muster' }), /kennt Ablago nicht/);
    await f.merkeKatalog(KATALOG);
    await assert.rejects(f.bitteUm('fremd', 'hu_bericht', x.post.id, { id: x.lena.id, name: 'Lena Muster' }), /kennt Ablago nicht/);
    const b = await f.bitteUm('fahrzeuge', 'hu_bericht', x.post.id, { id: x.lena.id, name: 'Lena Muster' });
    assert.equal(b.paketName, 'Fahrzeuge');
    assert.equal(b.typName, 'Hauptuntersuchung');
    await f.bitteUm('fahrzeuge', 'hu_bericht', x.post.id, { id: x.lena.id, name: 'Lena Muster' });
    assert.equal((await f.bitten()).length, 1);
  });
});
