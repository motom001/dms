/**
 * Ablago entdecken (#831, #832): Format von Rundgängen und Tipps, Ankerliste gegen die Oberfläche, Texte in beiden
 * Sprachen, Filter nach der Person, Tipp des Tages, Rundgang bei der ersten Anmeldung und Migration 088.
 */
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { parse } from 'yaml';
import {
  istNeu,
  OEFFNE_SEITEN,
  pruefeAnker,
  pruefeRundgaenge,
  pruefeTipps,
  RUNDGANG_TEXT_MAX,
  rundgangFuer,
  startetVonSelbst,
  beimBesuch,
  TIPP_TEXT_MAX,
  stelltVor,
  tippDesTages,
  tippHandlung,
  tippPasst,
  type Herkunft,
  type Texte,
  type Tipp,
} from '../../shared/src/entdecken';
import { BEREICHE } from '../../shared/src/werkbankansicht';
import { Entdecken, entdeckenOrdner, ladeAblago } from '../src/entdecken/entdecken';
import { Konten } from '../src/konten';
import { speicherKontoRepo } from '../src/konten/konto-repo';
import { eigeneDatenbank } from './hilfe-db';

const WURZEL = fileURLToPath(new URL('../..', import.meta.url));
const ORDNER = join(WURZEL, 'shared/entdecken');
const yaml = (datei: string): unknown => parse(readFileSync(join(ORDNER, datei), 'utf8'));
const sprachdatei = (spr: string) =>
  JSON.parse(readFileSync(join(WURZEL, `shared/src/sprachen/${spr}/entdecken.json`), 'utf8')) as Record<string, string>;
/** Texte einer Sprache wie im Server: Schlüssel „entdecken.…“. */
const texteIn = (spr: string): Texte => {
  const d = sprachdatei(spr);
  return (k) => d[k.replace(/^entdecken\./, '')];
};
const ANKER = pruefeAnker(yaml('anker.yaml')).anker;

function quelltexte(ordner: string): string {
  return readdirSync(ordner)
    .map((n) => {
      const p = join(ordner, n);
      return statSync(p).isDirectory() ? quelltexte(p) : /\.tsx?$/.test(n) ? readFileSync(p, 'utf8') : '';
    })
    .join('\n');
}

describe('Format und Inhalt (Build-Test, #831, #832)', () => {
  it('Ankerliste, Rundgänge und Tipps von Ablago sind fehlerfrei – in Deutsch und Englisch', () => {
    assert.deepEqual(pruefeAnker(yaml('anker.yaml')).fehler, []);
    for (const spr of ['de', 'en']) {
      const x = ladeAblago(ORDNER, texteIn(spr));
      assert.deepEqual(x.fehler, [], `${spr}:\n${x.fehler.join('\n')}`);
      // Leserichtung (#1512, #1522, #1523): oben von links nach rechts, dann die Spalten, zum Schluss unten rechts.
      assert.deepEqual(Object.fromEntries(x.rundgaenge.map((r) => [r.schluessel, r.schritte.map((s) => s.schluessel)])), {
        ablago: ['logo', 'suche', 'neu', 'konto', 'ansichten', 'liste', 'assistent'],
        werkbank: ['logo', 'bereiche', 'menue', 'navigation', 'benutzer', 'uebersicht', 'anpassen', 'assistent'],
        mappe: ['kopf', 'stern', 'menue', 'register', 'speichern'],
        konto: ['zurueck', 'konto', 'sicherheit', 'darstellung', 'benachrichtigungen', 'abwesenheit', 'meine_daten', 'fehler'],
        dienste_im_netz: ['darf', 'fein'],
        // Eigene Ansicht anlegen (#1520): im Formular von oben nach unten.
        eigene_ansicht: ['grunddaten', 'mappentypen', 'bedingungen', 'speichern'],
      });
      assert.deepEqual(
        x.rundgaenge.map((r) => [r.schluessel, r.start, r.seite, !!r.leise]),
        [
          ['ablago', 'erster_besuch', 'ablage', false],
          ['werkbank', 'erster_besuch', 'werkbank', false],
          ['mappe', 'erster_besuch', 'mappe', false],
          ['konto', 'erster_besuch', 'konto', true],
          ['dienste_im_netz', 'manuell', undefined, false],
          ['eigene_ansicht', 'manuell', undefined, false],
        ],
      );
      assert.ok(x.tipps.length >= 15, `${spr}: rund 15 Tipps, sind ${x.tipps.length}`);
      for (const t of x.tipps) assert.ok(t.text.length <= TIPP_TEXT_MAX, `${spr} ${t.schluessel}: ${t.text.length} Zeichen`);
      // Karten unter „Ablago entdecken“ (#2405): jede hat eine Überschrift, die am Handy in ein, zwei Zeilen passt.
      for (const t of x.tipps) assert.ok(t.titel && t.titel.length <= 40, `${spr} ${t.schluessel}: Überschrift „${t.titel}“`);
      for (const s of x.rundgaenge.flatMap((r) => r.schritte)) assert.ok(s.text.length <= RUNDGANG_TEXT_MAX);
    }
  });

  it('jeder Text in der Sprachdatei gehört zu einem Rundgang, Tipp oder zur Oberfläche; Deutsch und Englisch haben dieselben', () => {
    const de = sprachdatei('de'),
      en = sprachdatei('en');
    assert.deepEqual(Object.keys(en).sort(), Object.keys(de).sort());
    // Ohne Text in der Sprachdatei kein Tipp: Eine Datei ohne Englisch fällt durch.
    const ohne = pruefeTipps(yaml('tipps.yaml'), {
      herkunft: 'ablago',
      anker: ANKER,
      rundgaenge: ['ablago'],
      texte: (k) => (k.endsWith('.favoriten') ? undefined : texteIn('en')(k)),
    });
    assert.match(ohne.fehler.join('\n'), /Tipp „favoriten“: Text „text“ fehlt/);
    const ohneTitel = pruefeTipps(yaml('tipps.yaml'), {
      herkunft: 'ablago',
      anker: ANKER,
      rundgaenge: ['ablago'],
      texte: (k) => (k.endsWith('.favoriten.titel') ? undefined : texteIn('en')(k)),
    });
    assert.match(ohneTitel.fehler.join('\n'), /Tipp „favoriten“: Überschrift „entdecken\.tipp\.favoriten\.titel“ fehlt/);
  });

  it('jeder dokumentierte Anker kommt in der Oberfläche vor (data-anker bzw. anker)', () => {
    const code = quelltexte(join(WURZEL, 'web/src'));
    const fehlen = ANKER.filter((a) => {
      if (a.muster) return !code.includes(`\`${a.anker.slice(0, a.anker.indexOf('<'))}\${`);
      const m = a.anker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return !new RegExp(`(?:data-anker|anker)(?:=|: )["'\`]${m}["'\`]`).test(code);
    });
    assert.deepEqual(
      fehlen.map((a) => a.anker),
      [],
    );
  });

  it('die Prüfung lehnt unbekannte Felder, Anker und Rundgänge, zu lange Texte und zu viele Schritte ab', () => {
    const texte: Texte = (k) => (k.endsWith('.ort') ? undefined : 'Text');
    const r = pruefeRundgaenge(
      [
        { schluessel: 'gut', schritte: [{ schluessel: 'a', ziel: 'neu', ort: 'Oben' }] },
        { schluessel: 'feld', farbe: 'rot', schritte: [{ schluessel: 'a' }] },
        { schluessel: 'anker', schritte: [{ schluessel: 'a', ziel: 'gibt.es.nicht', ort: 'x' }] },
        { schluessel: 'lang', schritte: [{ schluessel: 'a', text: 'x'.repeat(RUNDGANG_TEXT_MAX + 1) }] },
        { schluessel: 'viele', schritte: Array.from({ length: 9 }, (_, i) => ({ schluessel: `s${i}` })) },
        { schluessel: 'ohne_ort', schritte: [{ schluessel: 'a', ziel: 'neu' }] },
        { schluessel: 'muster', schritte: [{ schluessel: 'a', ziel: 'mappe.register:dokumente', ort: 'x' }] },
      ],
      { herkunft: 'ablago', anker: ANKER, texte },
    );
    assert.deepEqual(
      r.rundgaenge.map((x) => x.schluessel),
      ['gut', 'muster'],
    );
    const f = r.fehler.join('\n');
    assert.match(f, /unbekanntes Feld „farbe“/);
    assert.match(f, /unbekannter Anker „gibt\.es\.nicht“/);
    assert.match(f, /„text“ ist 201 Zeichen lang, höchstens 200/);
    assert.match(f, /9 Schritte, höchstens 8/);
    assert.match(f, /Zu einem Ziel gehört „ort“/);
    // Pakete (Stufe 2): Texte stehen direkt in der Datei; „erste_anmeldung“ gibt es für sie nicht.
    const paket = pruefeRundgaenge(
      [
        {
          schluessel: 'vertraege',
          titel: 'Verträge',
          beschreibung: 'Kurz',
          start: 'erste_anmeldung',
          schritte: [{ schluessel: 'a', titel: 'A', text: 'B' }],
        },
      ],
      { herkunft: 'paket:vertraege', anker: ANKER },
    );
    assert.match(paket.fehler.join('\n'), /„erste_anmeldung“ gibt es nur für Ablagos eigene Rundgänge/);
    assert.equal(
      pruefeRundgaenge(
        [{ schluessel: 'vertraege', titel: 'Verträge', beschreibung: 'Kurz', schritte: [{ schluessel: 'a', titel: 'A', text: 'B' }] }],
        { herkunft: 'paket:vertraege', anker: ANKER },
      ).rundgaenge.length,
      1,
    );

    const x = pruefeTipps(
      [
        { schluessel: 'gut', bereich: 'suche', ziel: 'startseite.suche' },
        { schluessel: 'beides', bereich: 'suche', ziel: 'neu', rundgang: 'ablago' },
        { schluessel: 'kein_rundgang', bereich: 'suche', rundgang: 'fehlt' },
        { schluessel: 'muster', bereich: 'suche', ziel: 'mappe.feld:betrag' },
        { schluessel: 'lang', bereich: 'suche', ziel: 'neu', text: 'x'.repeat(TIPP_TEXT_MAX + 1) },
        { schluessel: 'saetze', bereich: 'suche', ziel: 'neu', text: 'Eins. Zwei. Drei.' },
        { schluessel: 'bereich', bereich: 'wetter', ziel: 'neu' },
        { schluessel: 'version', bereich: 'suche', ziel: 'neu', ab_version: 'bald' },
      ],
      { herkunft: 'ablago', anker: ANKER, rundgaenge: ['ablago'], texte },
    );
    assert.deepEqual(
      x.tipps.map((y) => y.schluessel),
      ['gut'],
    );
    const g = x.fehler.join('\n');
    for (const m of [
      /genau eines von „ziel“/,
      /unbekannter Rundgang „fehlt“/,
      /keine feste Seite/,
      /161 Zeichen/,
      /höchstens zwei Sätze/,
      /„bereich“ muss/,
      /„ab_version“/,
    ])
      assert.match(g, m);
    assert.match(
      pruefeTipps(
        Array.from({ length: 21 }, (_, i) => ({ schluessel: `t${i}`, bereich: 'suche', ziel: 'neu', text: 'Ein Tipp.' })),
        { herkunft: 'paket:p', anker: ANKER, rundgaenge: [] },
      ).fehler.join('\n'),
      /21 Tipps, höchstens 20/,
    );
  });
});

describe('Tipp mit Handbuchseite (#1524)', () => {
  const texte: Texte = () => 'Ein Tipp.';
  const pruefe = (x: Record<string, unknown>) =>
    pruefeTipps([{ schluessel: 't', bereich: 'mappen', ...x }], { herkunft: 'ablago', anker: ANKER, rundgaenge: ['ablago'], texte });

  it('genau eines von ziel, rundgang und handbuch; nur Seiten im Benutzer- oder Administratorhandbuch', () => {
    assert.deepEqual(pruefe({ handbuch: 'benutzer/knoepfe/' }).tipps[0]?.handbuch, 'benutzer/knoepfe/');
    assert.deepEqual(pruefe({ handbuch: 'admin/pakete/#so-nutzt-du-es' }).fehler, []);
    assert.match(
      pruefe({ handbuch: 'benutzer/knoepfe/', ziel: 'neu' }).fehler.join('\n'),
      /genau eines von „ziel“ \(Anker\), „rundgang“ oder „handbuch“/,
    );
    assert.match(pruefe({}).fehler.join('\n'), /genau eines von/);
    for (const falsch of ['https://example.org/', 'entwickler/stil/', 'benutzer/../x', 7])
      assert.match(pruefe({ handbuch: falsch }).fehler.join('\n'), /„handbuch“ muss eine Seite im Handbuch sein/, String(falsch));
  });

  it('Ablagos Tipps zeigen nur auf Seiten, die es im Handbuch gibt – auf Deutsch und Englisch', () => {
    const tipps = ladeAblago(ORDNER, texteIn('de')).tipps.filter((x) => x.handbuch);
    assert.ok(
      tipps.some((x) => x.schluessel === 'knoepfe'),
      'Tipp „So sehen Knöpfe aus“',
    );
    for (const x of tipps) {
      const [h, ...rest] = x.handbuch!.split('#')[0].split('/');
      const seite = rest.filter(Boolean).join('/') || 'index';
      for (const ordner of ['docs', 'docs-en'])
        assert.ok(
          statSync(join(WURZEL, 'docs/handbuch', h, ordner, `${seite}.md`)).isFile(),
          `${x.schluessel}: ${h}/${ordner}/${seite}.md`,
        );
    }
  });
});

describe('Erster Besuch einer Seite (#1512, #1522, #1523)', () => {
  const texte: Texte = (k) => (k.endsWith('.ort') ? 'Oben' : 'Text');
  const roh = (x: Record<string, unknown>) => ({ schluessel: 'r', schritte: [{ schluessel: 'a', ziel: 'neu' }], ...x });
  const pruefe = (x: Record<string, unknown>, herkunft: Herkunft = 'ablago') =>
    pruefeRundgaenge([roh(x)], herkunft === 'ablago' ? { herkunft, anker: ANKER, texte } : { herkunft, anker: ANKER });

  it('„seite“ ist Pflicht, „leise“ nur mit erster_besuch; Pakete haben es nicht', () => {
    const gut = pruefe({ start: 'erster_besuch', seite: 'konto', leise: true });
    assert.deepEqual(gut.fehler, []);
    assert.deepEqual([gut.rundgaenge[0].seite, gut.rundgaenge[0].leise], ['konto', true]);
    assert.match(pruefe({ start: 'erster_besuch' }).fehler.join('\n'), /„seite“ muss ablage, mappe, werkbank, konto sein/);
    assert.match(pruefe({ start: 'erster_besuch', seite: 'keller' }).fehler.join('\n'), /„seite“ muss/);
    assert.match(pruefe({ start: 'erster_besuch', seite: 'ablage', leise: 'ja' }).fehler.join('\n'), /„leise“ muss true oder false/);
    assert.match(pruefe({ seite: 'ablage' }).fehler.join('\n'), /„seite“ gibt es nur mit „start: erster_besuch“/);
    assert.match(pruefe({ start: 'manuell', leise: true }).fehler.join('\n'), /„leise“ gibt es nur mit/);
    const paket = pruefe(
      { titel: 'R', beschreibung: 'B', start: 'erster_besuch', seite: 'ablage', schritte: [{ schluessel: 'a', titel: 'A', text: 'B' }] },
      'paket:p',
    );
    assert.match(paket.fehler.join('\n'), /„erster_besuch“ gibt es nur für Ablagos eigene Rundgänge/);
    // Die Mappe-Seite: die geöffnete bzw. zuletzt geöffnete Mappe, sonst der Ersatztext.
    assert.deepEqual(pruefe({ start: 'erster_besuch', seite: 'mappe', oeffne: { seite: 'mappe' } }).fehler, []);
  });

  it('steht aus, bis gesehen; nach „Später“ erst bei der nächsten Anmeldung', () => {
    const r = ladeAblago(ORDNER, texteIn('de')).rundgaenge;
    const an = '2026-11-23T09:00:00Z';
    assert.deepEqual(beimBesuch(r, {}, an), [
      { schluessel: 'ablago', seite: 'ablage', leise: false },
      { schluessel: 'werkbank', seite: 'werkbank', leise: false },
      { schluessel: 'mappe', seite: 'mappe', leise: false },
      { schluessel: 'konto', seite: 'konto', leise: true },
    ]);
    const merker = { ablago: { stand: 'gesehen' as const }, mappe: { stand: 'spaeter' as const, am: '2026-11-23T10:00:00Z' } };
    assert.deepEqual(
      beimBesuch(r, merker, an).map((x) => x.schluessel),
      ['werkbank', 'konto'],
    );
    assert.deepEqual(
      beimBesuch(r, merker, '2026-11-24T08:00:00Z').map((x) => x.schluessel),
      ['werkbank', 'mappe', 'konto'],
    );
  });
});

describe('Für die Person (#831, #832)', () => {
  const ablago = ladeAblago(ORDNER, texteIn('de'));
  const jonas = { verwalten: false, funktionen: new Set<never>() };
  const lena = { verwalten: true, funktionen: new Set(['fragen', 'mail'] as const) };

  it('Jonas bekommt keine Schritte und Tipps fürs Verwalten; Lena den Text mit „Ablago verwalten“', () => {
    const r = ablago.rundgaenge[0];
    const mitWerkbank = {
      ...r,
      schritte: [
        ...r.schritte,
        { schluessel: 'werkbank', ziel: [], fuer: 'verwalten' as const, titel: 'Werkbank', text: 'Nur für Verwaltende' },
      ],
    };
    const fuerJonas = rundgangFuer(mitWerkbank, jonas)!;
    assert.equal(fuerJonas.schritte.length, 7);
    assert.doesNotMatch(fuerJonas.schritte[3].text, /Ablago verwalten/);
    const fuerLena = rundgangFuer(mitWerkbank, lena)!;
    assert.equal(fuerLena.schritte.length, 8);
    assert.match(fuerLena.schritte[3].text, /„Ablago verwalten“/);
    // Der Rundgang der Werkbank ist nur für Verwaltende.
    const werkbank = ablago.rundgaenge.find((x) => x.schluessel === 'werkbank')!;
    assert.equal(rundgangFuer(werkbank, jonas), null);
    assert.ok(rundgangFuer(werkbank, lena));
    assert.ok(!ablago.tipps.filter((x) => tippPasst(x, jonas)).some((x) => x.bereich === 'verwalten' || x.funktion));
    assert.ok(ablago.tipps.filter((x) => tippPasst(x, lena)).some((x) => x.bereich === 'verwalten'));
    assert.ok(ablago.tipps.filter((x) => tippPasst(x, lena)).some((x) => x.funktion === 'fragen'));
    assert.ok(!ablago.tipps.filter((x) => tippPasst(x, lena)).some((x) => x.funktion === 'laufwerk'));
  });

  it('Tipps, die auf etwas warten, kommen dann vor allen anderen – höchstens einer am Tag (#2398)', () => {
    const [neu, still] = [
      { schluessel: 'neu', neu: true },
      { schluessel: 'still', neu: false },
    ];
    const wartet = { schluessel: 'w', neu: false, wartet: 'nachsehen' as const };
    const gilt = { schluessel: 'w', neu: false, gilt: 'nachsehen' as const };
    assert.equal(tippDesTages([wartet, still], {}, '2026-12-01')?.tipp.schluessel, 'still', 'wer wartet, kommt nicht dran');
    assert.equal(tippDesTages([wartet], {}, '2026-12-01'), null);
    assert.equal(tippDesTages([neu, still, gilt], {}, '2026-12-01')?.tipp.schluessel, 'w');
    assert.deepEqual(
      [neu, still, wartet, gilt].map((x) => stelltVor(x)),
      [true, false, false, true],
    );
    // Heute schon ein anderer Tipp angesehen: morgen.
    const nach = tippHandlung({}, 'still', 'erledigt', '2026-12-01');
    assert.equal(tippDesTages([still, gilt], nach, '2026-12-01'), null);
    assert.equal(tippDesTages([still, gilt], nach, '2026-12-02')?.tipp.schluessel, 'w');
  });

  it('wenn, issue und ab_version: naechste gibt es nur an Ablagos eigenen Tipps (#2398)', () => {
    const roh = (x: object) => [{ schluessel: 'a', bereich: 'post', ziel: 'neu', text: 'Ein Satz.', ...x }];
    const pruefe = (herkunft: Herkunft, x: object) => pruefeTipps(roh(x), { herkunft, anker: ANKER, rundgaenge: [] }).fehler;
    const alles = { wenn: 'nachsehen', issue: 7, ab_version: 'naechste' };
    assert.deepEqual(pruefe('ablago', alles), []);
    assert.equal(pruefe('paket:x', alles).length, 3);
    assert.equal(pruefe('ablago', { wenn: 'vollmond', issue: 0, ab_version: 'bald' }).length, 3);
    // Bis zum Release ist der Tipp noch nicht „neu“.
    const [x] = pruefeTipps(roh(alles), { herkunft: 'ablago', anker: ANKER, rundgaenge: [] }).tipps;
    assert.equal(istNeu(x, '0.1.0', '0.2.0'), false);
    const nummern = ablago.tipps.flatMap((y) => y.issue ?? []);
    assert.equal(new Set(nummern).size, nummern.length, 'je Issue ein Tipp');
  });

  it('In die Werkbank führt nur, was die Person dort öffnen darf (#2399)', () => {
    const seite = (x: Tipp) => ablago.anker.find((a) => a.anker === x.ziel)?.seite;
    const zurWerkbank = (x: Tipp) => x.recht ?? (seite(x)?.startsWith('/werkbank') ? seite(x) : undefined);
    // Jeder Tipp fürs Verwalten nennt seinen Bereich: über das Ziel, den Rundgang oder „recht“.
    const ohne = ablago.tipps.filter((x) => x.fuer === 'verwalten' && !zurWerkbank(x) && !x.rundgang).map((x) => x.schluessel);
    // Einen Schlüssel „Betriebszustand“ und die Aufträge beim Assistenten (#2507) gibt es für alle, die etwas verwalten.
    assert.deepEqual(ohne, ['ablago_system', 'auftraege_assistent']);
    const kennungen = BEREICHE.map((b) => b.pfad);
    for (const x of ablago.tipps) if (x.recht) assert.ok(kennungen.includes(x.recht), `${x.schluessel}: ${x.recht}`);
    // Umgekehrt führt nichts für alle in die Werkbank.
    for (const x of ablago.tipps) if (x.fuer === 'lesen') assert.equal(zurWerkbank(x), undefined, x.schluessel);
    const seiten: Record<string, string> = OEFFNE_SEITEN;
    for (const r of ablago.rundgaenge)
      if (r.oeffne && 'seite' in r.oeffne && seiten[r.oeffne.seite].startsWith('/werkbank'))
        assert.equal(r.fuer, 'verwalten', r.schluessel);
  });

  it('Tipp des Tages: höchstens einer am Tag, Neues zuerst mit „und n weitere“, Ausgeblendetes nie', () => {
    const l = [
      { schluessel: 'a', neu: false },
      { schluessel: 'b', neu: true },
      { schluessel: 'c', neu: true },
      { schluessel: 'd', neu: true },
    ];
    const erster = tippDesTages(l, {}, '2026-11-07');
    assert.deepEqual(erster && { s: erster.tipp.schluessel, w: erster.weitere }, { s: 'b', w: 2 });
    let st = tippHandlung({}, 'b', 'gezeigt', '2026-11-07');
    assert.equal(tippDesTages(l, st, '2026-11-07')?.tipp.schluessel, 'b', 'am selben Tag derselbe');
    st = tippHandlung(st, 'b', 'erledigt', '2026-11-07');
    assert.equal(tippDesTages(l, st, '2026-11-07'), null, 'angeklickt: heute keiner mehr');
    assert.equal(tippDesTages(l, st, '2026-11-08')?.tipp.schluessel, 'c', 'am nächsten Tag der nächste');
    st = tippHandlung(tippHandlung(st, 'c', 'gezeigt', '2026-11-08'), 'c', 'ausblenden', '2026-11-08');
    assert.equal(tippDesTages(l, st, '2026-11-08'), null);
    assert.ok(st.aus?.includes('c'));
    assert.equal(tippDesTages(l, st, '2026-11-09')?.tipp.schluessel, 'd');
    st = tippHandlung(st, 'c', 'einblenden', '2026-11-09');
    assert.ok(!st.aus?.includes('c') && !st.gesehen?.includes('c'));
  });

  it('„Neu seit deinem letzten Besuch“ nach Version', () => {
    const x = { abVersion: '0.216.0' } as Tipp;
    assert.equal(istNeu(x, '0.215.0', '0.216.0'), true);
    assert.equal(istNeu(x, '0.216.0', '0.216.0'), false);
    assert.equal(istNeu(x, '0.215.0', '0.215.3'), false, 'noch nicht in dieser Version');
    assert.equal(istNeu(x, null, '0.216.0'), false);
    assert.equal(istNeu(x, 'Entwicklung', '0.216.0'), false);
  });

  it('Rundgang von selbst: nur ohne Merker oder nach „Später“ und neuer Anmeldung', () => {
    // Ablagos Rundgänge starten seit #1512 beim ersten Besuch einer Seite; erste_anmeldung gibt es weiter.
    const r = { ...ablago.rundgaenge[0], start: 'erste_anmeldung' as const };
    assert.equal(startetVonSelbst(ablago.rundgaenge[0], {}, null), false, 'erster_besuch läuft über beimBesuch');
    assert.equal(startetVonSelbst(r, {}, '2026-11-07T10:00:00Z'), true);
    assert.equal(startetVonSelbst(r, { ablago: { stand: 'gesehen' } }, '2026-11-07T10:00:00Z'), false);
    assert.equal(startetVonSelbst(r, { ablago: { stand: 'spaeter', am: '2026-11-07T10:05:00Z' } }, '2026-11-07T10:00:00Z'), false);
    assert.equal(startetVonSelbst(r, { ablago: { stand: 'spaeter', am: '2026-11-07T10:05:00Z' } }, '2026-11-08T08:00:00Z'), true);
    assert.equal(startetVonSelbst({ ...r, start: 'manuell' }, {}, null), false);
  });
});

describe('Server: Stand je Person und Merker (#831, #832)', () => {
  async function aufbau(o: { fragen?: boolean; gilt?: () => Promise<boolean> } = {}) {
    const konten = new Konten(speicherKontoRepo(), null, 'http://nas');
    const { benutzer: lena } = await konten.einrichten({ email: 'lena@example.org', name: 'Lena', passwort: 'ein-langes-passwort' });
    const { benutzer: jonas } = await konten.legeBenutzerAn({ email: 'jonas@example.org', name: 'Jonas' }, lena.id);
    let heute = '2026-11-07';
    const e = new Entdecken({
      einstellungen: (b) => konten.einstellungen(b),
      setzeEinstellung: (b, k, w) => konten.setzeEinstellung(b, k, w),
      version: () => '0.215.0',
      heute: () => heute,
      gilt: o.gilt,
      funktionen: async () => new Set(o.fragen ? ['fragen' as const] : []),
    });
    return {
      e,
      konten,
      lena: { ...lena, letzteAnmeldung: '2026-11-07T09:00:00Z' },
      jonas: { ...jonas, letzteAnmeldung: '2026-11-07T09:00:00Z' },
      morgen: () => {
        heute = '2026-11-08';
      },
    };
  }

  it('„Zum Nachsehen“ stellt sich vor, sobald dort etwas liegt – einmal, nicht in Vertretung (#2398)', async () => {
    let da = false;
    let gefragt = 0;
    const { e, jonas, morgen } = await aufbau({
      gilt: async () => {
        gefragt++;
        return da;
      },
    });
    const tipp = async () => (await e.stand(jonas)).tipps.find((x) => x.schluessel === 'zum_nachsehen');
    assert.deepEqual([(await tipp())?.wartet, (await tipp())?.gilt], ['nachsehen', undefined]);
    assert.notEqual((await e.stand(jonas)).tipp?.schluessel, 'zum_nachsehen');
    da = true;
    assert.equal((await tipp())?.gilt, 'nachsehen');
    assert.deepEqual((await e.stand(jonas)).tipp, { schluessel: 'zum_nachsehen', weitere: 0, gesehen: false });
    assert.equal((await e.stand(jonas, { vertretung: true })).tipp, null);
    await e.tipp(jonas, 'zum_nachsehen', 'erledigt');
    assert.equal((await e.stand(jonas)).tipp, null);
    morgen();
    const vorher = gefragt;
    assert.notEqual((await e.stand(jonas)).tipp?.schluessel, 'zum_nachsehen');
    assert.deepEqual([(await tipp())?.wartet, (await tipp())?.gilt], [undefined, undefined]);
    assert.equal(gefragt, vorher, 'bekannt: nicht mehr fragen');
  });

  it('eine gescheiterte Bedingung hält „Ablago entdecken“ nicht auf (#2398)', async () => {
    const { e, jonas } = await aufbau({ gilt: () => Promise.reject(new Error('weg')) });
    const s = await e.stand(jonas);
    assert.equal(s.tipps.find((x) => x.schluessel === 'zum_nachsehen')?.wartet, 'nachsehen');
    assert.ok(s.tipp);
  });

  it('eingeschränkte Verwaltung: nur Tipps und Rundgänge zu den eigenen Bereichen (#2399)', async () => {
    const { e, lena, jonas } = await aufbau();
    const zurWerkbank = async (verwaltung: string[]) => {
      const s = await e.stand({ ...jonas, verwaltung });
      return {
        tipps: s.tipps.filter((x) => x.bereich === 'verwalten' || x.ziel?.seite?.startsWith('/werkbank')).map((x) => x.schluessel),
        rundgaenge: s.rundgaenge.map((r) => r.schluessel).filter((k) => !['ablago', 'mappe', 'konto'].includes(k)),
      };
    };
    assert.deepEqual(await zurWerkbank([]), { tipps: [], rundgaenge: [] });
    assert.deepEqual(await zurWerkbank(['sicherung']), {
      tipps: ['sicherung', 'ablago_system', 'auftraege_assistent'],
      rundgaenge: ['werkbank', 'dienste_im_netz'],
    });
    const sichten = await zurWerkbank(['sichten']);
    assert.deepEqual(sichten, {
      tipps: ['eigene_ansicht', 'ablago_system', 'auftraege_assistent', 'dynamische_ansicht', 'ansicht_neue_mappe'],
      rundgaenge: ['werkbank', 'dienste_im_netz', 'eigene_ansicht'],
    });
    // „Text aus PDF und Texterkennung“ liegt unter Pakete, öffnen darf es auch, wer die Texterkennung verwaltet (#1570).
    const text = await zurWerkbank(['texterkennung']);
    assert.ok(text.tipps.includes('trefferquote') && !text.tipps.includes('pakete') && !text.tipps.includes('mitgeliefert_umzug'));
    const alle = await e.stand(lena);
    assert.ok(['pakete', 'sicherung', 'eigene_ansicht', 'trefferquote'].every((k) => alle.tipps.some((x) => x.schluessel === k)));
  });

  it('liest Ablagos Dateien, filtert nach der Person und bietet jeden Rundgang beim ersten Besuch einmal an', async () => {
    assert.ok(entdeckenOrdner(), 'shared/entdecken gefunden');
    const { e, lena, jonas } = await aufbau({ fragen: true });
    const sl = await e.stand(lena),
      sj = await e.stand(jonas);
    assert.equal(sl.starten, null, 'seit #1512 nichts mehr bei der ersten Anmeldung, sondern beim ersten Besuch');
    const seiten = (st: typeof sl) => st.beimBesuch.map((x) => `${x.schluessel}@${x.seite}${x.leise ? ' leise' : ''}`);
    assert.deepEqual(seiten(sl), ['ablago@ablage', 'werkbank@werkbank', 'mappe@mappe', 'konto@konto leise']);
    assert.deepEqual(seiten(sj), ['ablago@ablage', 'mappe@mappe', 'konto@konto leise'], 'die Werkbank nur für Verwaltende');
    assert.ok(sl.tipps.some((x) => x.bereich === 'verwalten') && !sj.tipps.some((x) => x.bereich === 'verwalten'));
    assert.ok(sj.tipps.find((x) => x.schluessel === 'suche_in_dokumenten')?.ziel?.seite === '/ablage/start');
    assert.equal(
      sj.tipps.find((x) => x.schluessel === 'pakete'),
      undefined,
    );
    assert.ok(
      sj.tipps.filter((x) => x.rundgang).every((x) => !x.clients),
      'Rundgang-Tipps sind nichts für Clients',
    );
    assert.ok(sj.tipps.some((x) => x.clients));
    // In Vertretung startet nichts von selbst.
    assert.deepEqual((await e.stand(jonas, { vertretung: true })).beimBesuch, []);
    const ablagoOffen = async (b: typeof jonas) => (await e.stand(b)).beimBesuch.some((x) => x.schluessel === 'ablago');
    await e.rundgang(jonas, 'ablago', 'spaeter');
    assert.equal(await ablagoOffen(jonas), false, 'nach „Später“ erst bei der nächsten Anmeldung');
    assert.equal(await ablagoOffen({ ...jonas, letzteAnmeldung: new Date(Date.now() + 60_000).toISOString() }), true);
    await e.rundgang(jonas, 'ablago', 'gesehen');
    await e.rundgang(jonas, 'ablago', 'spaeter');
    assert.equal(
      await ablagoOffen({ ...jonas, letzteAnmeldung: new Date(Date.now() + 120_000).toISOString() }),
      false,
      'gesehen bleibt gesehen',
    );
    // Karteikasten (#2405): gesehene Rundgänge, Überschrift und Schlagworte.
    assert.deepEqual([sj.gesehen, (await e.stand(jonas)).gesehen], [[], ['ablago']]);
    const wort = (k: string) => {
      const x = sl.tipps.find((y) => y.schluessel === k)!;
      return [!!x.titel, x.handy, x.verwalten, x.paket];
    };
    assert.deepEqual(wort('suche_in_dokumenten'), [true, true, false, undefined], 'am Handy sichtbar, weil sein Anker es ist');
    assert.deepEqual(wort('teilen_an_ablago'), [true, true, false, undefined], 'ohne Anker sagt es der Tipp selbst');
    assert.deepEqual(wort('favoriten'), [true, false, false, undefined]);
    assert.equal(wort('sicherung')[2], true);
    await assert.rejects(e.rundgang(jonas, 'gibt_es_nicht', 'gesehen'));
    await assert.rejects(e.rundgang(jonas, 'ablago', 'irgendwas'));
  });

  it('Tipp des Tages je Person; × blendet aus, „Ablago entdecken“ zeigt ihn weiter; Tipps aus', async () => {
    const { e, konten, jonas, morgen } = await aufbau();
    const a = await e.stand(jonas);
    assert.equal(a.tipp?.schluessel, 'suche_in_dokumenten');
    assert.equal(a.tipp?.gesehen, false, 'neu: Punkt am Assistenten (#1219)');
    await e.tipp(jonas, 'suche_in_dokumenten', 'gezeigt');
    assert.deepEqual(
      (await e.stand(jonas)).tipp,
      { schluessel: 'suche_in_dokumenten', weitere: 0, gesehen: true },
      'angesehen: derselbe Tipp, ohne Punkt',
    );
    await e.tipp(jonas, 'suche_in_dokumenten', 'ausblenden');
    const b = await e.stand(jonas);
    assert.equal(b.tipp, null, 'heute keiner mehr');
    assert.equal(b.tipps.find((x) => x.schluessel === 'suche_in_dokumenten')?.ausgeblendet, true, 'auf „Ablago entdecken“ weiter sichtbar');
    morgen();
    assert.equal((await e.stand(jonas)).tipp?.schluessel, 'favoriten');
    await konten.setzeEinstellung(jonas, 'tipps', false);
    const c = await e.stand(jonas);
    assert.equal(c.tippsAn, false);
    assert.equal(c.tipp, null);
    assert.ok(c.tipps.length > 0);
    await assert.rejects(e.tipp(jonas, 'favoriten', 'loeschen'));
    // Gemerkt wird nur in den Einstellungen der Person – nichts geht nach außen.
    const st = await konten.einstellungen(jonas);
    assert.ok('entdecken_tipps' in st);
    assert.equal((st.entdecken_version as { jetzt: string }).jetzt, '0.215.0');
  });
});

describe('Migration 088 (#831)', () => {
  it('Konten, die sich schon angemeldet hatten, haben Ablagos Rundgang gesehen; offene Einladungen nicht', async () => {
    if (!process.env.TEST_DATABASE_URL) return;
    const db = await eigeneDatenbank('entdecken');
    const { sql } = db;
    const h = '00000000-0000-4000-8000-000000000831';
    await sql`INSERT INTO haushalte (id, name) VALUES (${h}, 'Test') ON CONFLICT DO NOTHING`;
    await sql`INSERT INTO benutzer (id, haushalt_id, email, name, rolle, letzte_anmeldung) VALUES
      ('00000000-0000-4000-8000-000000000001', ${h}, 'lena@example.org', 'Lena', 'mitglied', now()),
      ('00000000-0000-4000-8000-000000000002', ${h}, 'jonas@example.org', 'Jonas', 'mitglied', NULL)`;
    await sql.unsafe(readFileSync(join(WURZEL, 'server/migrations/088_entdecken.sql'), 'utf8'));
    const zeilen = await sql`SELECT benutzer_id::text AS id, wert FROM benutzer_einstellungen WHERE schluessel = 'entdecken_rundgaenge'`;
    assert.deepEqual(
      zeilen.map((z) => z.id),
      ['00000000-0000-4000-8000-000000000001'],
    );
    assert.equal((zeilen[0].wert as { ablago: { stand: string } }).ablago.stand, 'gesehen');
    assert.ok(!Number.isNaN(Date.parse((zeilen[0].wert as { ablago: { am: string } }).ablago.am)));
    await db.ende();
  });
});
