/** Demo-Daten (#1918): Verzeichnis lesen, Plan, Laden aus einer ZIP (Mappen, Post, Vorschlag), Entfernen. Ohne Netz. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { describe, it } from 'node:test';
import { DARF_EINSTELLUNG } from '../../shared/src/darf';
import { POST_STAND } from '../../shared/src/model';
import { demodatenDatei, DEMODATEN_QUELLE } from '../../shared/src/demodaten-release';
import { Demodaten, liesVerzeichnis } from '../src/beispiele/demodaten';
import { speicherDateien } from '../src/dateien/dateispeicher';
import { Dienst } from '../src/dienst/dienst';
import { speicherEinstellungen } from '../src/einstellungen/einstellungen';
import { Fachfehler } from '../src/grundlagen/fehler';
import { Paketverwaltung } from '../src/pakete/verwaltung/index';
import { speicherRepo } from '../src/repo/speicher';
import { zipPuffer } from '../src/formate/zip';
import { pdfMitText } from './hilfen';

const ICH = { id: '00000000-0000-4000-8000-0000000000aa', email: 'lena@example.org', name: 'Lena Becker' };

const zip = (dateien: Record<string, string | Buffer>) =>
  zipPuffer(
    Object.entries(dateien).map(([name, inhalt]) => ({ name, daten: Buffer.isBuffer(inhalt) ? inhalt : Buffer.from(inhalt) })),
    new Date('2026-01-01T12:00:00Z'),
  );

// Paket mit zwei Mappentypen (erfundene Namen, reservierte Domains).
const PAKET = zip({
  'manifest.yaml':
    'schema: 1\nid: haushalt\nname: Haushalt\nversion: 1.0.0\nbeschreibung: Test.\nautor: { name: Lena Becker, github: lena-beispiel }\nlizenz: MIT\ndms: ">=0.223.0"\nabhaengigkeiten: {}\ninhalt:\n  mappentypen: inhalt/mappentypen.yaml\n',
  'inhalt/mappentypen.yaml': [
    '- schluessel: firma',
    '  name: Firma',
    '  titelVorlage: "{name}"',
    '  felder:',
    '    - { key: name, label: Name, typ: text, pflicht: true, eindeutig: true }',
    '  register:',
    '    - { key: daten, name: Daten, art: felder, felder: [name] }',
    '- schluessel: vertrag',
    '  name: Vertrag',
    '  titelVorlage: "{nr}"',
    '  felder:',
    '    - { key: nr, label: Nummer, typ: text, pflicht: true }',
    '    - { key: firma, label: Firma, typ: referenz, ziel: firma }',
    '  register:',
    '    - { key: daten, name: Daten, art: felder, felder: [nr, firma] }',
    '    - { key: dokumente, name: Dokumente, art: dokumente }',
    '',
  ].join('\n'),
});

// Ein Lebenslauf im Aufbau des Demo-Satzes (dms-grundlagen, FORMAT.md): Mappen, ein Brief und seine Ausgabe.
const SATZ = zip({
  'LIESMICH.md': 'Demo-Daten',
  'lena/l1-strom/lebenslauf.yaml': [
    'mappen:',
    '  - { schluessel: vertrag_strom, typ: "haushalt:vertrag", werte: { nr: SV-4711, firma: { beispiel: org_stadtwerke } } }',
    '  - { schluessel: org_stadtwerke, typ: "haushalt:firma", werte: { name: Stadtwerke Beispiel } }',
    '  - { schluessel: unbekannt, typ: "gibtsnicht:typ", werte: {} }',
    '',
  ].join('\n'),
  'lena/l1-strom/01-abschlag.md':
    '---\nid: l1-01\ndatum: 2026-01-05\ntitel: Abschlagsplan 2026\nerwartung:\n  mappe: vertrag_strom\n---\nText\n',
  'lena/l1-strom/02-werbung.md': '---\nid: l1-02\ndatum: 2026-01-02\ntitel: Werbung\nerwartung:\n  mappe: keine\n---\n',
  'ausgabe/lena/l1-strom/01-abschlag.pdf': pdfMitText(['Abschlagsplan', 'Vertragsnummer SV-4711']),
  'ausgabe/lena/l1-strom/02-werbung.pdf': pdfMitText(['Angebot der Woche']),
});
const SUMME = createHash('sha256').update(SATZ).digest('hex');

const verzeichnis = (o: { sha256?: string } = {}) => ({
  format: 1,
  tag: 'demodaten-2026-12-17',
  erstellt: '2026-12-17T00:00:00Z',
  quelle: 'https://github.com/motom001/dms-grundlagen',
  lizenz: { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
  namensnennung: 'Demo-Daten',
  eintraege: [
    {
      id: 'lena',
      art: 'persona',
      persona: 'lena',
      titel: 'Lena',
      beschreibung: 'Erfunden.',
      datei: 'lena.zip',
      groesse: SATZ.length,
      sha256: o.sha256 ?? SUMME,
      dokumente: 2,
      formen: { pdf: 2 },
      pakete: ['haushalt'],
      lebenslaeufe: [],
      herkunft: '',
    },
    { id: 'kaputt', art: 'persona', titel: 'ohne Datei' },
  ],
});

/** Ein Vertrag mit zehn Rechnungen, eine Rechnung an die Firma ohne Dokumentregister und drei Werbebriefe (#2623). */
const VIEL = zip({
  'lena/l1-strom/lebenslauf.yaml': [
    'mappen:',
    '  - { schluessel: org, typ: "haushalt:firma", werte: { name: Stadtwerke Beispiel } }',
    '  - { schluessel: strom, typ: "haushalt:vertrag", werte: { nr: SV-4711, firma: { beispiel: org } } }',
    '',
  ].join('\n'),
  ...Object.fromEntries(
    [
      ...Array.from({ length: 10 }, (_, i) => [`rechnung-${String(i + 1).padStart(2, '0')}`, 'strom'] as const),
      ['anfrage-01', 'org'] as const,
      ...[1, 2, 3].map((i) => [`werbung-0${i}`, 'keine'] as const),
    ].flatMap(([titel, mappe], n) => {
      const name = `${String(n + 1).padStart(2, '0')}-${titel}`;
      return [
        [
          `lena/l1-strom/${name}.md`,
          `---\nid: ${name}\ndatum: 2026-01-${titel.slice(-2)}\ntitel: ${titel}\nerwartung:\n  mappe: ${mappe}\n---\n`,
        ],
        [`ausgabe/lena/l1-strom/${name}.pdf`, pdfMitText([name])],
      ];
    }),
  ),
});

async function aufbau(o: { sha256?: string } = {}) {
  const d = new Dienst(speicherRepo(), speicherDateien(), { einstellungen: speicherEinstellungen() });
  const p = new Paketverwaltung(d, {
    version: () => '0.223.0',
    katalogUrl: 'https://katalog.test/katalog.json',
    abruf: async () => {
      throw new Error('ohne Netz');
    },
  });
  const h = await p.hochladen(PAKET, ICH);
  await p.installiere({ upload: h.upload, bestaetigt: true, beispiele: false }, ICH);
  const geholt: string[] = [];
  const demo = new Demodaten(d, p, {
    holen: async (url) => {
      geholt.push(url);
      if (url === DEMODATEN_QUELLE) return Buffer.from(JSON.stringify(verzeichnis(o)));
      if (url.endsWith('/lena.zip')) return SATZ;
      throw new Error(`unbekannt: ${url}`);
    },
  });
  const typ = async (s: string) => (await d.mappentypen.listeTypen()).find((t) => t.schluessel === `haushalt:${s}`)!;
  return { d, demo, geholt, typ };
}

describe('Demo-Daten (#1918)', () => {
  it('liest das Verzeichnis und lässt unvollständige Einträge weg; ZIPs kommen aus dem Release mit dem Tag', () => {
    const v = liesVerzeichnis(verzeichnis());
    assert.deepEqual(
      v.eintraege.map((e) => e.id),
      ['lena'],
    );
    assert.throws(() => liesVerzeichnis({ format: 2 }), Fachfehler);
    assert.equal(
      demodatenDatei(DEMODATEN_QUELLE, 'demodaten-2026-12-17', 'lena.zip'),
      'https://github.com/motom001/dms-grundlagen/releases/download/demodaten-2026-12-17/lena.zip',
    );
  });

  it('lädt Mappen und Post, schlägt die Lösung vor und entfernt nur Unverändertes', async () => {
    const { d, demo, geholt, typ } = await aufbau();
    const plan = await demo.plan(['lena']);
    assert.deepEqual(plan.pakete, [], 'Haushalt ist schon installiert');
    const r = await demo.laden({ ids: ['lena'], rechteStand: plan.rechteStand }, ICH);
    assert.equal(r.mappen, 2);
    assert.equal(r.post, 2);
    assert.ok(
      r.hinweise.some((h) => h.includes('gibtsnicht:typ')),
      'fehlender Mappentyp als Hinweis',
    );
    assert.ok(geholt.some((u) => u.endsWith('/releases/download/demodaten-2026-12-17/lena.zip')));

    // Verweis auf eine Mappe, die im Satz erst danach steht: aufgelöst.
    const firma = (await d.mappen.listeMappen((await typ('firma')).id))[0];
    const vertrag = (await d.mappen.listeMappen((await typ('vertrag')).id))[0];
    assert.equal(vertrag.werte.firma, firma.id);

    // Die Briefe liegen als Post in „Neue Post“ (nach Datum); der zum Vertrag schlägt den Vertrag vor.
    const { post: postTyp } = await d.kern.system();
    const post = await d.mappen.listeMappen(postTyp.id);
    assert.equal(post.length, 2);
    const abschlag = post.find((p) => p.werte.betreff === 'Abschlagsplan 2026')!;
    const e = await d.erkennung.fuerBenutzer(abschlag.id);
    assert.equal(e.ziele[0]?.mappeId, vertrag.id);
    assert.equal(e.ziele[0]?.direkt, true);

    const stand = await demo.stand();
    assert.deepEqual(
      stand.geladen.map((g) => [g.id, g.mappen, g.post]),
      [['lena', 2, 2]],
    );

    // Ein zweites Mal: die Firma ist schon da (eindeutiger Name) und wird nicht doppelt angelegt.
    const plan2 = await demo.plan(['lena']);
    await demo.laden({ ids: ['lena'], rechteStand: plan2.rechteStand }, ICH);
    assert.equal((await d.mappen.listeMappen((await typ('firma')).id)).length, 1);

    // Geändert bleibt, und mit ihm die Firma, auf die der Vertrag verweist; alles andere geht weg.
    await d.mappen.aendereMappe(vertrag.id, { werte: { nr: 'SV-4712' } }, ICH.id);
    const weg = await demo.entfernen(ICH);
    assert.deepEqual(
      weg.behalten.map((b) => [b.id, b.grund]),
      [
        [vertrag.id, 'geaendert'],
        [firma.id, 'verwiesen'],
      ],
    );
    assert.equal((await d.mappen.listeMappen(postTyp.id)).length, 0);
    assert.equal((await demo.stand()).geladen.length, 0);
  });

  it('entfernt auch Mappen, an denen nur ein Paket berechnete Felder geschrieben hat', async () => {
    const { d, demo, typ } = await aufbau();
    const plan = await demo.plan(['lena']);
    await demo.laden({ ids: ['lena'], rechteStand: plan.rechteStand }, ICH);
    const vertragTyp = await typ('vertrag');
    const vertrag = (await d.mappen.listeMappen(vertragTyp.id))[0];
    await d.kern.repo.aendereTyp(vertragTyp.id, {
      ...vertragTyp,
      felder: [...vertragTyp.felder, { key: 'status', label: 'Status', typ: 'text', berechnetVon: 'haushalt' }],
    });
    await d.mappen.aendereMappe(vertrag.id, { werte: { status: 'läuft' } }, ICH.id);
    const weg = await demo.entfernen(ICH);
    assert.deepEqual(weg.behalten, []);
    assert.equal((await d.mappen.listeMappen(vertragTyp.id)).length, 0);
  });

  it('füllt die Mappen und lässt nur eine Handvoll neuer Post; Entfernen nimmt alles wieder mit (#2623)', async () => {
    const { d, demo, typ } = await aufbau();
    const { ergebnis } = await demo.datei(VIEL, '', ICH);
    assert.equal(ergebnis?.post, 7, '3 von 10 Rechnungen, 1 ohne Register, 3 Werbebriefe');
    const vertrag = (await d.mappen.listeMappen((await typ('vertrag')).id))[0];
    const dokumente = (await d.kern.repo.listeDokumente(vertrag.id)).map((x) => x.name).sort();
    assert.deepEqual(
      dokumente,
      [1, 2, 3, 4, 5, 6, 7].map((i) => `0${i}-rechnung-0${i}.pdf`),
      'die älteren liegen im Vertrag',
    );
    const { post: postTyp } = await d.kern.system();
    const post = await d.mappen.listeMappen(postTyp.id);
    const neu = post.filter((p) => p.werte.stand !== POST_STAND.erledigt).map((p) => p.werte.betreff);
    assert.deepEqual(neu.sort(), ['anfrage-01', 'rechnung-08', 'rechnung-09', 'rechnung-10', 'werbung-03']);

    const weg = await demo.entfernen(ICH);
    assert.deepEqual(weg.behalten, []);
    assert.equal((await d.mappen.listeMappen(postTyp.id)).length, 0);
    assert.equal((await d.mappen.listeMappen((await typ('vertrag')).id)).length, 0);
  });

  it('entfernt eine Demo-Mappe nicht, in der ein eigenes Dokument liegt (#2623)', async () => {
    const { d, demo, typ } = await aufbau();
    await demo.datei(VIEL, '', ICH);
    const vertrag = (await d.mappen.listeMappen((await typ('vertrag')).id))[0];
    await d.dokumente.ladeHoch(
      vertrag.id,
      { register: 'dokumente', name: 'eigenes.pdf', typ: 'application/pdf' },
      pdfMitText(['Eigenes']),
      ICH.id,
    );
    const weg = await demo.entfernen(ICH);
    assert.ok(weg.behalten.some((b) => b.id === vertrag.id && b.grund === 'geaendert'));
    assert.equal((await d.kern.repo.listeDokumente(vertrag.id)).length, 8);
  });

  it('lehnt eine ZIP mit falscher Prüfsumme ab und legt nichts an', async () => {
    const { d, demo, typ } = await aufbau({ sha256: '0'.repeat(64) });
    await assert.rejects(() => demo.laden({ ids: ['lena'], rechteStand: null }, ICH), /Prüfsumme/);
    assert.equal((await d.mappen.listeMappen((await typ('firma')).id)).length, 0);
  });

  it('ohne Internet: hochgeladene ZIP – erst der Plan, dann geladen', async () => {
    const { demo } = await aufbau();
    const erst = await demo.datei(SATZ, undefined, ICH);
    assert.equal(erst.plan?.eintraege[0].dokumente, 2);
    const dann = await demo.datei(SATZ, '', ICH);
    assert.equal(dann.ergebnis?.post, 2);
    await assert.rejects(() => demo.datei(zip({ 'a.txt': 'x' }), undefined, ICH), Fachfehler);
  });
});

describe('Demo-Daten: erst auf Klick ins Netz (#2313)', () => {
  it('der Stand allein ruft nichts ab; auf Klick kommt das Verzeichnis und bleibt gemerkt', async () => {
    const { demo, geholt } = await aufbau();
    const vorher = await demo.stand();
    assert.equal(vorher.verzeichnis, null);
    assert.equal(vorher.vonSelbst, false);
    assert.deepEqual(geholt, []);

    assert.equal((await demo.stand(true)).verzeichnis?.eintraege.length, 1);
    assert.deepEqual(geholt, [DEMODATEN_QUELLE]);
    assert.equal((await demo.stand()).verzeichnis?.eintraege.length, 1, 'gemerkt, ohne neuen Abruf');
    assert.equal(geholt.length, 1);
  });

  it('von selbst nur, wenn „Was Ablago darf“ das Netz erlaubt', async () => {
    const { d, demo, geholt } = await aufbau();
    const mit = async (darf: unknown) => {
      await d.kern.einstellungen!.schreibe(DARF_EINSTELLUNG, darf);
      return (await demo.stand()).vonSelbst;
    };
    assert.equal(await mit({ pakete: 'netz', selbst: 'alles' }), true);
    assert.equal(await mit({ pakete: 'netz', selbst: 'nichts' }), false);
    assert.equal(await mit({ pakete: 'hier', selbst: 'alles' }), false);
    assert.deepEqual(geholt, [], 'auch dann holt es erst die Seite');
  });
});
