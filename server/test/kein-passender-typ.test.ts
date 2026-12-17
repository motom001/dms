/**
 * „Kein passender Mappentyp“ als gültiges Ergebnis (#1694): Werbung, Newsletter und Ähnliches bekommen keinen Typ
 * vorgewählt, das Ergebnis sagt warum, und ohne Rückfrage legt Ablago so etwas nie ab. Hinweise auf Werbung kommen nur
 * aus Regionspaketen (`werbung` in inhalt/region.yaml), der Kern kennt keine. Firmen und Texte sind erfunden (Persona
 * Lena Muster, example.org).
 */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import {
  daempfe,
  keinTypGrund,
  SCHWELLE_STANDARD,
  SICHER_AB,
  WERBUNG_AB,
  werbungImText,
  type Einschaetzung,
} from '../../shared/src/klassifizierung';
import type { InstalliertesPaket } from '../../shared/src/pakete';
import { DMS_REGION_WERBUNG_AB, pruefeRegionsregeln, werbungAusPaketen, type Regionsregeln } from '../../shared/src/regionspaket';
import { pruefePakete } from '../src/pakete/paketpruefung';
import type { Register } from '../../shared/src/model';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { sichereZuordnung, type PostErkennung } from '../src/erkennung/erkennung';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';

const HINWEISE = ['Newsletter abbestellen', 'Gutscheincode', 'Jetzt wechseln', 'Angebot gültig bis', 'Werbung', 'unverbindlich'];

/** Ein Werbebrief eines Stromanbieters: sieht nach Vertrag aus (Laufzeit, Beitrag, Kündigung), ist aber keiner. */
const WERBEBRIEF = `Beispiel Energie GmbH · Musterweg 1 · 01067 Musterstadt
Lena Muster
Lindenweg 4
01234 Beispielort

Jetzt wechseln und 120 € sparen!
Unser Tarif Regional 12: Laufzeit 12 Monate, Beitrag ab 11,90 € im Monat, Kündigung jederzeit zum Monatsende.
Ihre Vertragsnummer bekommen Sie nach dem Wechsel. Gutscheincode SPAR120 – Angebot gültig bis 31.01.2027. Ganz unverbindlich.
Newsletter abbestellen: example.org/ab`;

/** Ein Versicherungsschein – echte Post, auch mit „Newsletter abbestellen“ im Fuß. */
const SCHEIN = `Beispiel Versicherung AG · Postfach 1 · 01067 Musterstadt
Lena Muster
Lindenweg 4
01234 Beispielort

Vertrag
Vertragsnummer HV-2026-4711
Laufzeit 01.01.2027 bis 31.12.2027, Beitrag 84,00 EUR jährlich, Kündigung drei Monate vor Ablauf.
Newsletter abbestellen: example.org/ab`;

const region = (werbung?: string[]): Regionsregeln => ({ land: 'DE', regionen: [], feiertage: [], ...(werbung ? { werbung } : {}) });
const installiert = (r: Regionsregeln, id = 'region_de'): InstalliertesPaket =>
  ({ id, name: 'Region Deutschland', version: '1.1.0', region: r }) as InstalliertesPaket;
const einschaetzung = (sicherheit: number): Einschaetzung => ({ typId: 't', sicherheit, belege: [] });

describe('Hinweise auf Werbung (#1694, rein)', () => {
  it('zählt verschiedene Hinweise als ganze Wörter – Groß- und Kleinschreibung und Satzzeichen egal', () => {
    assert.equal(werbungImText(HINWEISE, WERBEBRIEF), 5);
    assert.equal(werbungImText(HINWEISE, 'NEWSLETTER-ABBESTELLEN · newsletter abbestellen'), 1, 'derselbe Hinweis zählt einmal');
    assert.equal(werbungImText(HINWEISE, 'Werbungskosten 2026'), 0, 'nur ganze Wörter');
    assert.equal(werbungImText([], WERBEBRIEF), 0, 'ohne Regionspaket kennt der Kern keine Hinweise');
  });

  it('senkt erst ab zwei Hinweisen: dann ein Gegenanzeichen und nie „sicher“; mit fehlender Überschrift „unsicher“', () => {
    const werbung = (gefunden: number) => ({ art: 'werbung' as const, gefunden });
    assert.equal(daempfe(0.9, [werbung(1)], SCHWELLE_STANDARD), 0.9, 'ein Hinweis allein spricht nicht dagegen');
    assert.equal(daempfe(0.9, [werbung(WERBUNG_AB)], SCHWELLE_STANDARD), 0.72);
    assert.ok(daempfe(0.95, [werbung(5)], SCHWELLE_STANDARD) < SICHER_AB);
    assert.ok(daempfe(0.95, [werbung(5), { art: 'ueberschrift-fehlt' }], SCHWELLE_STANDARD) < SCHWELLE_STANDARD);
  });

  it('„kein passender Mappentyp“ mit Grund – nur, wenn kein Typ über der Schwelle liegt', () => {
    assert.equal(keinTypGrund([einschaetzung(0.5)], 0.3), null);
    assert.deepEqual(keinTypGrund([einschaetzung(0.2)], 0.3), { grund: 'belege' });
    assert.deepEqual(keinTypGrund([], 0.3), { grund: 'belege' });
    assert.deepEqual(keinTypGrund([einschaetzung(0.2)], 0.3, 3), { grund: 'werbung', werbung: 3 });
    assert.deepEqual(keinTypGrund([einschaetzung(0.2)], 0.3, 1), { grund: 'belege' });
  });

  it('Regionspaket: `werbung` streng geprüft, aus allen installierten Paketen zusammen', () => {
    const ok = pruefeRegionsregeln({ land: 'DE', regionen: [], feiertage: [], werbung: [' Gutscheincode ', 'Werbung'] });
    assert.deepEqual(ok.fehler, []);
    assert.deepEqual(ok.regeln?.werbung, ['Gutscheincode', 'Werbung']);
    assert.equal(pruefeRegionsregeln({ land: 'DE', regionen: [], feiertage: [] }).regeln?.werbung, undefined, 'freiwillig');
    const kaputt = pruefeRegionsregeln({ land: 'DE', regionen: [], feiertage: [], werbung: ['ab', 'Werbung', 'werbung', 7] });
    assert.equal(kaputt.regeln, null);
    assert.deepEqual(kaputt.fehler, [
      'werbung[1]: erwartet einen Hinweis auf Werbung mit 3 bis 60 Zeichen, z. B. „Newsletter abbestellen“.',
      'werbung[3]: der Hinweis „werbung“ steht doppelt unter werbung.',
      'werbung[4]: erwartet einen Hinweis auf Werbung mit 3 bis 60 Zeichen, z. B. „Newsletter abbestellen“.',
    ]);
    assert.deepEqual(
      werbungAusPaketen([
        installiert(region(['Werbung', 'Gutscheincode'])),
        installiert(region(['Werbung', 'Publicité']), 'region_fr'),
        {},
      ]),
      ['Werbung', 'Gutscheincode', 'Publicité'],
    );
  });

  it('Regionspaket mit `werbung`: der echte Installer speichert die Hinweise am Paket', async () => {
    const tmp = mkdtempSync(join(tmpdir(), 'werbung-'));
    after(() => rmSync(tmp, { recursive: true, force: true }));
    mkdirSync(join(tmp, 'inhalt'));
    writeFileSync(
      join(tmp, 'manifest.yaml'),
      `schema: 1\nid: region_de\nname: Region Deutschland\nversion: 1.1.0\nbeschreibung: Feiertage.\nautor: { name: Test, github: test }\nlizenz: MIT\ndms: ">=${DMS_REGION_WERBUNG_AB}"\ninhalt:\n  region: inhalt/region.yaml\n`,
    );
    writeFileSync(
      join(tmp, 'inhalt/region.yaml'),
      'land: DE\nregionen: []\nfeiertage: []\nwerbung: [Newsletter abbestellen, Gutscheincode]\n',
    );
    const repo = speicherRepo();
    const [erg] = await pruefePakete([tmp], { version: DMS_REGION_WERBUNG_AB, repo });
    assert.deepEqual(erg.gruende, []);
    assert.deepEqual(werbungAusPaketen(await repo.listePakete()), ['Newsletter abbestellen', 'Gutscheincode']);
  });

  it('nie ohne Rückfrage zuordnen, wenn die Post nach Werbung aussieht – auch beim eindeutigen Absender', () => {
    const e: Pick<PostErkennung, 'absender' | 'eindeutig' | 'ziele' | 'ausgehend' | 'werbung'> = {
      absender: [{ mappeId: 'org', typId: 'o', punkte: 5, stark: true, gruende: ['Name'] }],
      eindeutig: 'org',
      ziele: [{ mappeId: 'vertrag', typId: 'v', punkte: 3, direkt: true, gruende: ['Vertragsnummer'] }],
    } as Pick<PostErkennung, 'absender' | 'eindeutig' | 'ziele' | 'ausgehend' | 'werbung'>;
    assert.equal(sichereZuordnung(e, new Set(['v'])).ziel?.mappeId, 'vertrag');
    assert.equal(sichereZuordnung({ ...e, werbung: 1 }, new Set(['v'])).ziel?.mappeId, 'vertrag', 'ein Hinweis allein nicht');
    const w = sichereZuordnung({ ...e, werbung: WERBUNG_AB }, new Set(['v']));
    assert.equal(w.ziel, null);
    assert.match(w.grund, /Werbung/);
  });
});

const FELDER: Register = { key: 'allgemein', name: 'Allgemein', art: 'felder' };
const DOKS: Register = { key: 'dokumente', name: 'Dokumente', art: 'dokumente' };

async function aufbau() {
  const repo = speicherRepo();
  const d = new Dienst(repo, speicherDateien(), { einstellungen: speicherEinstellungen() });
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: lena } = await konten.einrichten({ email: 'lena@example.org', name: 'Lena Muster', passwort: 'ein-langes-passwort' });
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const vertrag = await d.mappentypen.legeTypAn({
    name: 'Vertrag',
    erkennbarAn: 'Vertrag oder Versicherungsschein: Vertragsnummer, Laufzeit, Beitrag, Kündigung, Versicherungsnehmer',
    felder: [{ key: 'vnr', label: 'Vertragsnummer', typ: 'text' }],
    register: [{ ...FELDER, felder: ['vnr'] }, DOKS],
  });
  await d.mappentypen.legeTypAn({
    name: 'Kontoauszug',
    erkennbarAn: 'Kontoauszug einer Bank: Kontostand, Buchungen, Saldo',
    felder: [{ key: 'nr', label: 'Auszugsnummer', typ: 'text' }],
    register: [{ ...FELDER, felder: ['nr'] }, DOKS],
  });
  // Je Typ eine abgelegte Mappe – sonst wäre jeder Typ schon ohne Beispiele höchstens „wahrscheinlich“ (#1673).
  await d.mappen.legeMappeAn({ typId: vertrag.id, werte: { vnr: 'X-1' } }, null);
  const A = await d.rechtepruefung.zugriff({ id: lena.id, rolle: 'admin' });
  const brief = async (text: string) => {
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
    return { post: p, dok: dok.id };
  };
  return { d, repo, A, vertrag, brief };
}

describe('„Wohin gehört das?“ ohne passenden Mappentyp (#1694)', () => {
  it('Werbung: mit den Hinweisen aus dem Regionspaket nichts vorgewählt, Grund „werbung“ – ohne Paket wie bisher', async () => {
    const x = await aufbau();
    const { dok } = await x.brief(WERBEBRIEF);
    const ohne = await x.d.erkennung.klassifizierung.klassifiziere({ dokumente: [dok] }, x.A);
    assert.equal(ohne.vorschlag?.typId, x.vertrag.id, 'ohne Regionspaket: Laufzeit, Beitrag und Kündigung reichen für „Vertrag“');
    assert.equal(ohne.keinTyp, undefined);

    await x.repo.speicherePaket(installiert(region(HINWEISE)));
    const mit = await x.d.erkennung.klassifizierung.klassifiziere({ dokumente: [dok] }, x.A);
    assert.equal(mit.vorschlag, null, JSON.stringify(mit.typen));
    assert.deepEqual(mit.keinTyp, { grund: 'werbung', werbung: 5 });
    assert.ok(
      mit.gruende?.[x.vertrag.id]?.some((g) => g.art === 'werbung' && g.gefunden === 5),
      'der Grund steht bei jedem Typ („Wie sicher ist Ablago?“)',
    );
    // Der Typ bleibt als Möglichkeit sichtbar, nur nicht vorgewählt.
    assert.equal(mit.typen[0]?.typId, x.vertrag.id);
    assert.ok(mit.typen[0].sicherheit < (mit.schwelle ?? SCHWELLE_STANDARD));
  });

  it('echte Post mit „Newsletter abbestellen“ im Fuß bleibt beim Typ', async () => {
    const x = await aufbau();
    await x.repo.speicherePaket(installiert(region(HINWEISE)));
    const { dok } = await x.brief(SCHEIN);
    const r = await x.d.erkennung.klassifizierung.klassifiziere({ dokumente: [dok] }, x.A);
    assert.equal(r.vorschlag?.typId, x.vertrag.id);
    assert.equal(r.keinTyp, undefined);
  });

  it('ohne Belege: „kein passender Mappentyp“ mit Grund „belege“', async () => {
    const x = await aufbau();
    const { dok } = await x.brief('Liebe Nachbarn, am Samstag feiern wir unser Hoffest im Lindenweg. Bringt gute Laune mit!');
    const r = await x.d.erkennung.klassifizierung.klassifiziere({ dokumente: [dok] }, x.A);
    assert.equal(r.vorschlag, null);
    assert.deepEqual(r.keinTyp, { grund: 'belege' });
  });

  it('die Erkennung der Post merkt sich die Hinweise auf Werbung – für das automatische Zuordnen', async () => {
    const x = await aufbau();
    await x.repo.speicherePaket(installiert(region(HINWEISE)));
    const { post } = await x.brief(WERBEBRIEF);
    const e = await x.d.erkennung.fuerPost(post.id);
    assert.equal(e?.werbung, 5);
    const ohne = await x.brief(SCHEIN);
    assert.equal((await x.d.erkennung.fuerPost(ohne.post.id))?.werbung, undefined, 'ein Hinweis wird nicht gespeichert');
  });
});
