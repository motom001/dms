/**
 * Selbsttest der Erkennung (#1675) und Korrektur-Protokoll (#1676): reine Teile (Vergleich, Zusammenfassung, Schwelle,
 * „Zahlen kopieren“, Trefferquote, Aufbewahrung) und im Kern (Auftrag nur lesend, die Mappe zählt nicht als Beispiel,
 * Ergebnis ohne Titel, Protokoll beim Zuordnen ohne Werte, Routen nur mit Verwaltungsrecht, Vollexport). Firmen und Texte
 * sind erfunden (Persona Lena Muster, example.org).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Auftrag } from '../../shared/src/auftrag';
import { DARF_EINSTELLUNG } from '../../shared/src/darf';
import { aufgeraeumt, bereinigeFelder, korrekturAus, KORREKTUREN_MAX, trefferquote, type Korrektur } from '../../shared/src/korrekturen';
import type { Register } from '../../shared/src/model';
import {
  fasseZusammen,
  gleicherWert,
  schwellenVorschlag,
  SELBSTTEST_EINSTELLUNG,
  zahlenText,
  type SelbsttestFall,
} from '../../shared/src/selbsttest';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { vollexport } from '../src/export/vollexport';
import { routen } from '../src/http/routen';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { speicherRepo } from '../src/repo/speicher';

const fall = (typ: string, bekommen: string | null, sicherheit: number, felder: SelbsttestFall['felder'] = []): SelbsttestFall => ({
  mappe: `m-${Math.random()}`,
  typ,
  bekommen,
  sicherheit,
  top3: bekommen === typ,
  felder,
});

describe('Selbsttest (rein, #1675)', () => {
  it('Werte vergleichen: Text ohne Groß/klein und Leerraum, Betrag auf den Cent, Listen als Menge', () => {
    assert.ok(gleicherWert({ typ: 'text' }, 'R-2026 001', 'r-2026001'));
    assert.ok(!gleicherWert({ typ: 'text' }, 'R-1', 'R-2'));
    assert.ok(gleicherWert({ typ: 'betrag' }, { betrag: 58, waehrung: 'EUR' }, { betrag: 58.001, waehrung: 'EUR' }));
    assert.ok(!gleicherWert({ typ: 'betrag' }, { betrag: 58, waehrung: 'EUR' }, { betrag: 58, waehrung: 'CHF' }));
    assert.ok(gleicherWert({ typ: 'referenz' }, ['a', 'b'], ['b', 'a']));
    assert.ok(!gleicherWert({ typ: 'text' }, 'x', null));
  });

  it('Zusammenfassung: Platz 1, unter den ersten drei, „sicher, aber falsch“, Verwechslungen, Fehlgriffe zuerst die sicheren', () => {
    const faelle = [
      fall('rechnung', 'rechnung', 0.9, [{ feld: 'nr', ergebnis: 'richtig', sicher: true }]),
      fall('rechnung', 'vertrag', 0.8, [{ feld: 'nr', ergebnis: 'falsch', sicher: true }]),
      fall('vertrag', 'rechnung', 0.4),
      fall('vertrag', null, 0),
    ];
    const e = fasseZusammen(faelle, 0.3, {
      am: '2026-12-02T00:00:00Z',
      von: 'u',
      umfang: 'stichprobe',
      mitKi: false,
      dauerMs: 1,
      bestand: 4,
      uebersprungen: 0,
    });
    assert.deepEqual(e.typ, { platz1: { richtig: 1, von: 4 }, top3: { richtig: 1, von: 4 }, sicherFalsch: 1 });
    assert.deepEqual(
      e.verwechslungen.map((v) => [v.erwartet, v.bekommen, v.anzahl]),
      [
        ['rechnung', 'vertrag', 1],
        ['vertrag', 'rechnung', 1],
      ],
    );
    assert.equal(e.fehlgriffe[0].art, 'typ');
    assert.equal(e.fehlgriffe[0].sicherheit, 0.8, 'sicher, aber falsch zuerst');
    assert.deepEqual(e.jeFeld, [{ typId: 'rechnung', feld: 'nr', richtig: 1, falsch: 1, fehlt: 0, sicherFalsch: 1 }]);
  });

  it('Schwelle: passt, Vorschlag mit Kosten, unerreichbar', () => {
    // 100 Dokumente, keins sicher und falsch: passt.
    const gut = Array.from({ length: 100 }, () => fall('a', 'a', 0.9));
    assert.equal(schwellenVorschlag(gut, 0.3).vorschlag, null);
    assert.ok(schwellenVorschlag(gut, 0.3).erreichbar);
    // 5 % sicher und falsch bei 0,8 – ab 0,85 wären es 0: Vorschlag 85 %, dafür weniger Vorschläge.
    const mittel = [...Array.from({ length: 95 }, () => fall('a', 'a', 0.9)), ...Array.from({ length: 5 }, () => fall('a', 'b', 0.8))];
    const s = schwellenVorschlag(mittel, 0.3);
    assert.equal(s.vorschlag, 0.85);
    assert.equal(s.sicherFalschJetzt, 0.05);
    assert.equal(s.sicherFalschDann, 0);
    assert.equal(s.vorschlagDann, 0.95);
    // Falsch mit 0,99: keine Schwelle bis 95 % hilft.
    const schlecht = [...Array.from({ length: 90 }, () => fall('a', 'a', 0.9)), ...Array.from({ length: 10 }, () => fall('a', 'b', 0.99))];
    assert.deepEqual([schwellenVorschlag(schlecht, 0.3).vorschlag, schwellenVorschlag(schlecht, 0.3).erreichbar], [null, false]);
  });

  it('„Zahlen kopieren“: nur Zahlen; Paket-Typen mit Kennung, eigene nummeriert, keine Titel', () => {
    const e = fasseZusammen([fall('t1', 't2', 0.9, [{ feld: 'geheim_feld', ergebnis: 'fehlt' }]), fall('t2', 't2', 0.5)], 0.3, {
      am: '2026-12-02T00:00:00Z',
      von: 'u',
      umfang: 'alle',
      mitKi: false,
      dauerMs: 1,
      bestand: 2,
      uebersprungen: 0,
    });
    const text = zahlenText(e, (id) => (id === 't2' ? 'finanzen:kontoauszug' : null), '0.349.0');
    assert.match(text, /finanzen:kontoauszug/);
    assert.match(text, /eigener Typ 1/);
    assert.doesNotMatch(text, /geheim_feld/, 'eigene Felder nur nummeriert');
    assert.doesNotMatch(text, /m-0/, 'keine Mappen-Ids');
  });
});

describe('Korrektur-Protokoll (rein, #1676)', () => {
  const jetzt = new Date('2026-12-02T12:00:00Z');
  const k = (am: string, x: Partial<Korrektur> = {}): Korrektur => ({ id: am, am, von: 'u', ziel: 'z', ...x });
  it('Trefferquote der letzten 30 Tage je Typ, Stufe, Weg, Mappe und Feld', () => {
    const liste = [
      k('2026-12-01T00:00:00Z', {
        typ: { vorgeschlagen: 'rechnung', stufe: 0.9, weg: 'kern', gewaehlt: 'rechnung' },
        mappe: { vorgeschlagen: null, gewaehlt: 'z', neu: true },
        felder: [
          { feld: 'nr', ergebnis: 'uebernommen', stufe: 'hoch' },
          { feld: 'betrag', ergebnis: 'geaendert', stufe: 'mittel' },
        ],
      }),
      k('2026-11-20T00:00:00Z', {
        typ: { vorgeschlagen: 'rechnung', stufe: 0.5, weg: 'aehnlichkeit', gewaehlt: 'vertrag' },
        mappe: { vorgeschlagen: 'v1', gewaehlt: 'v1' },
      }),
      k('2026-11-25T00:00:00Z', {
        typ: { vorgeschlagen: null, stufe: 0, gewaehlt: 'vertrag' },
        mappe: { vorgeschlagen: 'v1', gewaehlt: 'v2' },
      }),
      // Älter als 30 Tage: zählt nicht.
      k('2026-10-01T00:00:00Z', { typ: { vorgeschlagen: 'x', stufe: 0.9, gewaehlt: 'y' } }),
    ];
    const q = trefferquote(liste, jetzt, { schwelle: 0.3, sicherAb: 0.75 });
    assert.equal(q.anzahl, 3);
    assert.deepEqual(q.typ, { richtig: 1, von: 3 });
    assert.deepEqual(q.mappe, { richtig: 1, von: 2 }, 'neue Mappe ohne Vorschlag zählt nicht');
    assert.deepEqual(q.felder, { richtig: 1, von: 2 });
    assert.deepEqual(
      q.jeStufe.map((s) => [s.stufe, s.richtig, s.von]),
      [
        ['sicher', 1, 1],
        ['wahrscheinlich', 0, 1],
        ['ohne', 0, 1],
      ],
    );
    assert.deepEqual(q.jeWeg.map((w) => w.weg).sort(), ['aehnlichkeit', 'kern']);
    assert.equal(q.gesamt, 4);
    assert.equal(q.seit, '2026-10-01T00:00:00Z');
  });
  it('vorgeschlagener Typ nur, wenn es ihn gibt – kein freier Text im Protokoll', () => {
    const o = { id: 'k', am: '2026-12-02T00:00:00Z', von: 'u', ziel: 'z', typId: 'vertrag', felder: new Set<string>(), vorher: null };
    const roh = (typId: string) => ({ vorgeschlagen: { typId, sicherheit: 0.5, weg: 'kern' } });
    const typen = new Set(['rechnung', 'vertrag']);
    assert.equal(korrekturAus(roh('rechnung'), { ...o, typen }).typ?.vorgeschlagen, 'rechnung');
    assert.equal(korrekturAus(roh('Frei erfundener Text'), { ...o, typen }).typ?.vorgeschlagen, null);
  });
  it('Aufbewahrung höchstens zwölf Monate und höchstens KORREKTUREN_MAX; Felder nur des Typs', () => {
    const r = aufgeraeumt([k('2025-11-01T00:00:00Z'), k('2026-01-01T00:00:00Z')], jetzt);
    assert.deepEqual(
      r.map((x) => x.am),
      ['2026-01-01T00:00:00Z'],
    );
    const viele = Array.from({ length: KORREKTUREN_MAX + 3 }, (_, i) => k(new Date(jetzt.getTime() - i * 60_000).toISOString()));
    assert.equal(aufgeraeumt(viele, jetzt).length, KORREKTUREN_MAX);
    assert.deepEqual(
      bereinigeFelder(
        [
          { feld: 'nr', ergebnis: 'uebernommen', stufe: 'hoch', wert: 'R-1' },
          { feld: 'fremd', ergebnis: 'uebernommen' },
          { feld: 'nr', ergebnis: 'geaendert' },
          { feld: 'betrag', ergebnis: 'unsinn' },
        ],
        new Set(['nr', 'betrag']),
      ),
      [{ feld: 'nr', ergebnis: 'uebernommen', stufe: 'hoch' }],
      'nur bekannte Felder und Ergebnisse, kein Wert',
    );
  });
});

const FELDER: Register = { key: 'allgemein', name: 'Allgemein', art: 'felder' };
const DOKS: Register = { key: 'dokumente', name: 'Dokumente', art: 'dokumente' };

const RECHNUNG = (nr: string) => `Stadtwerke Beispielstadt · Postfach 9 · 01067 Musterstadt
Lena Muster, Lindenweg 4, 01234 Beispielort

Rechnung
Rechnungsnummer: ${nr}
Bitte zahlen Sie den Betrag bis zum Monatsende. Fragen: service@example.org`;

async function aufbau() {
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
  const konten = new Konten(speicherKontoRepo(), null, 'http://nas', d.systemtypen.benutzerspiegel());
  d.verbindeKonten(konten.papierkorbHaken());
  const { benutzer: lena } = await konten.einrichten({ email: 'lena@example.org', name: 'Lena Muster', passwort: 'ein-langes-passwort' });
  await d.postSystemmappen.gleicheBenutzerAb(await konten.listeBenutzer());
  const rechnung = await d.mappentypen.legeTypAn({
    name: 'Rechnung',
    felder: [{ key: 'nr', label: 'Rechnungsnummer', typ: 'text', erkennung: {} }],
    register: [{ ...FELDER, felder: ['nr'] }, DOKS],
  });
  const vertrag = await d.mappentypen.legeTypAn({
    name: 'Vertrag',
    felder: [{ key: 'nr', label: 'Vertragsnummer', typ: 'text', erkennung: {} }],
    register: [{ ...FELDER, felder: ['nr'] }, DOKS],
  });
  const A = await d.rechtepruefung.zugriff({ id: lena.id, rolle: 'admin' });
  /** Eine abgelegte Mappe mit einem Dokument und seinem Text. */
  const ablegen = async (typId: string, werte: Record<string, string>, text: string) => {
    const m = await d.mappen.legeMappeAn({ typId, werte }, lena.id);
    const dok = (
      await d.dokumente.ladeHoch(
        m.id,
        { register: 'dokumente', name: 'brief.pdf', typ: 'application/pdf' },
        Buffer.from('%PDF-1.4 x'),
        lena.id,
      )
    ).dokument;
    await d.volltexte.schreibeVolltext(dok.id, { text }, { id: lena.id, herkunft: 'Test', paket: false });
    return { mappe: m, dok: dok.id };
  };
  return { d, konten, lena, A, rechnung, vertrag, ablegen };
}

async function fertig(a: Auftrag) {
  for (let i = 0; i < 500 && a.status === 'laeuft'; i++) await new Promise((r) => setTimeout(r, 10));
  assert.equal(a.status, 'fertig', a.fehler);
}

describe('Selbsttest im Kern (#1675)', () => {
  it('die Mappe zählt nicht als Beispiel: einzige Mappe ihres Typs → „noch keine Mappe dieses Typs“', async () => {
    const x = await aufbau();
    const r = await x.ablegen(x.rechnung.id, { nr: 'R-2026-001' }, RECHNUNG('R-2026-001'));
    const mit = await x.d.erkennung.klassifizierung.klassifiziere({ dokumente: [r.dok] }, x.A);
    const ohne = await x.d.erkennung.klassifizierung.klassifiziere({ dokumente: [r.dok] }, x.A, {
      ohne: { id: r.mappe.id, typId: x.rechnung.id },
    });
    assert.ok(!mit.gruende?.[x.rechnung.id]?.some((g) => g.art === 'ohne-beispiele'));
    assert.ok(ohne.gruende?.[x.rechnung.id]?.some((g) => g.art === 'ohne-beispiele'));
  });

  it('läuft als Auftrag, nur lesend, Ergebnis nur Kennungen und Zahlen; Titel erst beim Anzeigen', async () => {
    const x = await aufbau();
    for (const nr of ['R-2026-001', 'R-2026-002', 'R-2026-003']) await x.ablegen(x.rechnung.id, { nr }, RECHNUNG(nr));
    // Abgelegt als Vertrag, steht aber „Rechnung“ drauf: ein Fehlgriff beim Typ.
    const v = await x.ablegen(x.vertrag.id, { nr: 'V-77' }, RECHNUNG('R-2026-004'));
    const vorher = JSON.stringify(await x.d.kern.repo.listeMappen());
    const a = await x.d.erkennung.selbsttest.starte({}, x.A, { id: x.lena.id, email: 'lena@example.org' });
    assert.equal(a.abbrechbar, true);
    await fertig(a);
    assert.equal(JSON.stringify(await x.d.kern.repo.listeMappen()), vorher, 'nichts geändert');
    assert.deepEqual(await x.d.erkennung.gelerntes.alle(), [], 'nichts gelernt');
    const roh = await x.d.kern.einstellungen!.lies(SELBSTTEST_EINSTELLUNG);
    assert.doesNotMatch(JSON.stringify(roh), /R-2026|Stadtwerke|Rechnungsnummer:/, 'keine Werte oder Inhalte im Ergebnis');
    const e = (await x.d.erkennung.selbsttest.letztes(x.A))!;
    assert.equal(e.geprueft, 4);
    assert.equal(e.typ.platz1.richtig, 3);
    assert.deepEqual(
      e.verwechslungen.map((y) => [y.erwartet, y.bekommen]),
      [[x.vertrag.id, x.rechnung.id]],
    );
    const fg = e.fehlgriffe.find((f) => f.art === 'typ')!;
    assert.equal(fg.mappe, v.mappe.id);
    assert.ok(e.titel[v.mappe.id] !== undefined, 'Titel beim Anzeigen');
    // Felder: Die Rechnungsnummer steht hinter „Rechnungsnummer:“ und wird gefunden.
    const nr = e.jeFeld.find((f) => f.typId === x.rechnung.id && f.feld === 'nr')!;
    assert.equal(nr.richtig, 3);
    // Mit Sprachmodell nur, wenn eins gewählt ist.
    await assert.rejects(
      x.d.erkennung.selbsttest.starte({ ki: true }, x.A, { id: x.lena.id, email: 'lena@example.org' }),
      (f: { status?: number }) => f.status === 409,
    );
    await x.d.erkennung.selbsttest.loesche('lena@example.org');
    assert.equal(await x.d.erkennung.selbsttest.letztes(x.A), null);
  });

  it('Rechte: nur lesbare Mappen werden gezogen; Titel und Fehlgriffe nur, wo die anzeigende Person lesen darf', async () => {
    const x = await aufbau();
    for (const nr of ['R-2026-001', 'R-2026-002']) await x.ablegen(x.rechnung.id, { nr }, RECHNUNG(nr));
    // Abgelegt als Vertrag, steht aber „Rechnung“ drauf: ein Fehlgriff – aber nur für Leute, die Verträge lesen dürfen.
    const v = await x.ablegen(x.vertrag.id, { nr: 'V-77' }, RECHNUNG('R-2026-004'));
    // Eine verwaltende Person, die nur Rechnungen lesen darf.
    const nurRechnung = { ...x.A, admin: false, lesen: { offen: [x.rechnung.id], je: [] } };
    assert.deepEqual([...(await x.d.rechtepruefung.lesbare(nurRechnung, [v.mappe.id]))], [], 'Vertrag nicht lesbar');
    const eng = await x.d.erkennung.selbsttest.starte({ umfang: 'alle' }, nurRechnung, { id: x.lena.id, email: 'lena@example.org' });
    await fertig(eng);
    const e1 = (await x.d.erkennung.selbsttest.letztes(x.A))!;
    assert.equal(e1.bestand, 2, 'die nicht lesbare Mappe wird nicht gezogen');
    assert.equal(e1.geprueft, 2);
    assert.ok(!e1.fehlgriffe.some((f) => f.mappe === v.mappe.id));
    // Mit allen Rechten gerechnet, eng angezeigt: kein Titel und kein Fehlgriff zur nicht lesbaren Mappe.
    await fertig(await x.d.erkennung.selbsttest.starte({ umfang: 'alle' }, x.A, { id: x.lena.id, email: 'lena@example.org' }));
    const voll = (await x.d.erkennung.selbsttest.letztes(x.A))!;
    assert.ok(voll.fehlgriffe.some((f) => f.mappe === v.mappe.id));
    assert.ok(voll.titel[v.mappe.id] !== undefined);
    const e2 = (await x.d.erkennung.selbsttest.letztes(nurRechnung))!;
    assert.equal(e2.titel[v.mappe.id], undefined, 'kein Titel ohne Leserecht');
    assert.ok(!e2.fehlgriffe.some((f) => f.mappe === v.mappe.id), 'kein Fehlgriff ohne Leserecht');
  });

  it('ohne Haken kein Paket mit Netz, auch wenn eins gewählt und der Datenabfluss bestätigt ist', async () => {
    const x = await aufbau();
    for (const nr of ['R-2026-001', 'R-2026-002']) await x.ablegen(x.rechnung.id, { nr }, RECHNUNG(nr));
    const aufrufe: string[] = [];
    x.d.erkennung.klassifizierung.anbieter = {
      pakete: () => [{ id: 'ki_assistent', name: 'KI-Assistent', netz: true, vektoren: false }],
      klassifiziere: async (p) => {
        aufrufe.push(`klassifiziere:${p}`);
        return { text: '{"typen":[]}', ms: 1 };
      },
    };
    x.d.erkennung.anbieter = {
      pakete: () => [{ id: 'ki_assistent', name: 'KI-Assistent', netz: true }],
      erkenne: async (p) => {
        aufrufe.push(`erkenne:${p}`);
        return { text: '{}', ms: 1 };
      },
    };
    // Gewählt und Datenabfluss bestätigt; Pakete mit Netz erlaubt, beide Typen dürfen hinaus.
    await x.d.kern.einstellungen!.schreibe('erkennung_engine', { paket: 'ki_assistent', abfluss: true });
    await x.d.kern.einstellungen!.schreibe(DARF_EINSTELLUNG, { pakete: 'netz', selbst: 'nichts', hoechstens: {}, herkunft: 'neu' });
    for (const t of [x.rechnung.id, x.vertrag.id]) await x.d.ki.setzeKiTyp(t, true, null);
    await fertig(await x.d.erkennung.selbsttest.starte({ umfang: 'alle' }, x.A, { id: x.lena.id, email: 'lena@example.org' }));
    assert.deepEqual(aufrufe, [], 'ohne Haken geht nichts hinaus');
    // Gegenprobe: mit Haken fragt der Selbsttest das gewählte Paket.
    await fertig(await x.d.erkennung.selbsttest.starte({ umfang: 'alle', ki: true }, x.A, { id: x.lena.id, email: 'lena@example.org' }));
    assert.ok(aufrufe.length > 0);
  });

  it('Routen nur mit Verwaltungsrecht', async () => {
    const x = await aufbau();
    const r = routen(x.d, x.konten, {}).filter(
      (y) => y.pfad === '/api/werkbank/erkennung/selbsttest' || y.pfad === '/api/werkbank/erkennung/korrekturen',
    );
    assert.equal(r.length, 5);
    assert.ok(r.every((y) => y.zugang === 'admin'));
  });
});

describe('Korrektur-Protokoll im Kern (#1676)', () => {
  it('beim Zuordnen: vorgeschlagen → gewählt mit Stufe und Weg, Felder ohne Werte; Quote, Löschen, Vollexport', async () => {
    const x = await aufbau();
    const p = await x.d.post.legePostAn({ betreff: 'Brief' }, { id: x.lena.id, name: 'Lena Muster' });
    const dok = (
      await x.d.dokumente.ladeHoch(
        p.id,
        { register: 'dokumente', name: 'brief.pdf', typ: 'application/pdf' },
        Buffer.from('%PDF-1.4 x'),
        x.lena.id,
      )
    ).dokument;
    await x.d.volltexte.schreibeVolltext(dok.id, { text: RECHNUNG('R-9') }, { id: x.lena.id, herkunft: 'Test', paket: false });
    const k = x.d.erkennung.korrekturen;
    const vorher = await k.vorher(p.id);
    const ziel = await x.d.mappen.legeMappeAn({ typId: x.vertrag.id, werte: { nr: 'V-geheim-123' } }, x.lena.id);
    const e = {
      ziel: ziel.id,
      dokumente: [dok.id],
      aufloesen: true,
      protokoll: {
        vorgeschlagen: { typId: x.rechnung.id, sicherheit: 0.62, weg: 'kern' },
        neu: true,
        felder: [{ feld: 'nr', ergebnis: 'geaendert', stufe: 'hoch', wert: 'V-geheim-123' }],
      },
    };
    await x.d.post.ordneZu(p.id, e, x.lena.id, x.A);
    await k.merke(vorher, e, x.lena.id);
    const alle = await k.alle();
    assert.equal(alle.length, 1);
    assert.deepEqual(alle[0].typ, { vorgeschlagen: x.rechnung.id, stufe: 0.62, weg: 'kern', gewaehlt: x.vertrag.id });
    assert.deepEqual(alle[0].felder, [{ feld: 'nr', ergebnis: 'geaendert', stufe: 'hoch' }]);
    assert.doesNotMatch(JSON.stringify(alle), /geheim|R-9/, 'keine Werte');
    const q = await k.quote();
    assert.deepEqual(
      [q.typ, q.felder],
      [
        { richtig: 0, von: 1 },
        { richtig: 0, von: 1 },
      ],
    );
    // Vollexport: struktur/korrekturen.json.
    const quelle = x.d.vollexport.vollexportQuelle({
      mandant: 'Familie Muster',
      version: '0.0.0',
      benutzer: () => x.konten.exportDaten(),
      designs: async () => [],
      protokoll: () => [],
      korrekturen: () => k.alle(),
    });
    const ordner = await mkdtemp(join(tmpdir(), 'k49k-korrektur-'));
    try {
      const r = await vollexport(quelle, ordner, {});
      const j = JSON.parse(await readFile(join(r.ordner, 'struktur/korrekturen.json'), 'utf8')) as Korrektur[];
      assert.equal(j.length, 1);
    } finally {
      await rm(ordner, { recursive: true, force: true });
    }
    assert.equal((await k.loesche('lena@example.org')).geloescht, 1);
    assert.equal((await k.alle()).length, 0);
  });
});
