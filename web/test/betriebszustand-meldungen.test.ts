/**
 * Betriebszustand (#1822): Die Warnungen, die ein Schlüssel „Betriebszustand“ bekommt (`shared/src/betriebszustand.ts`),
 * sind dieselben wie die Meldungen der Werkbank-Übersicht (`hinweiseAus`). Der Test füttert beide mit denselben Ständen
 * und vergleicht Schlüssel und Schwere; dazu prüft er, dass jeder Schlüssel aus den Dateien der Übersicht auch im
 * Betriebszustand vorkommt – wer eine Meldung ergänzt, merkt es hier.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import React from 'react';

const g = globalThis as Record<string, unknown>;
const speicher = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: () => null,
    get length() {
      return m.size;
    },
  };
};
g.location = new URL('http://127.0.0.1/werkbank');
g.localStorage = speicher();
g.sessionStorage = speicher();
g.addEventListener = () => {};
g.removeEventListener = () => {};
g.dispatchEvent = () => true;
g.window = globalThis;
g.document = {
  title: '',
  querySelector: () => null,
  documentElement: { lang: 'de', dataset: {}, style: { setProperty() {} } },
  addEventListener() {},
  removeEventListener() {},
  createElement: () => ({ style: {} }),
};
g.React = React;
const WEB = new URL('../../web/src/', import.meta.url);
const { hinweiseAus } = (await import(new URL('werkbank/Uebersicht.tsx', WEB).href)) as {
  hinweiseAus: (u: unknown, nb?: boolean) => Array<{ schluessel: string; art: string; ziel?: string }>;
};
const { meldungenAus, warnungenAus, sicherungszustand, code } = await import('../../shared/src/betriebszustand');

const sicherung = (x: Record<string, unknown> = {}) => ({
  letzte: { name: 'a.dms-sicherung', ende: '2026-12-01T03:00:00.000Z', art: 'auto' },
  fehler: null,
  zuAlt: false,
  planAktiv: true,
  notfallblatt: { aktuell: true, am: '2026-11-01T00:00:00.000Z' },
  schluessel: true,
  ort: { ordner: '/data/sicherungen', volume: true, gleichePlatte: false },
  probe: { ampel: 'gruen' },
  extern: { ziele: [{ id: 'x' }], fehler: null, zuAlt: false },
  nurNeueste: { gesetzt: false, moeglich: false, wirksam: false },
  erste: null,
  ...x,
});

const leer = (x: Record<string, unknown> = {}) => ({
  aufgaben: { offen: 0, ohneEmpfaenger: 0 },
  papierkorb: { anzahl: 0, aeltester: null, tage: 30 },
  fehlermeldungen: 0,
  texterkennung: null,
  version: { version: '0.348.1', commit: null },
  bestand: null,
  mail: true,
  texterkennungPaket: true,
  ...x,
});

/** Möglichst viele Meldungen auf einmal. */
const voll = (x: Record<string, unknown> = {}) =>
  leer({
    notfallzugaenge: [{ id: 'n1', name: 'notfall', erstellt: '2026-11-30T10:00:00.000Z' }],
    notfallcodeBenutzt: [{ id: 'c1', benutzerId: 'b1', name: 'Markus', am: '2026-11-30T10:00:00.000Z' }],
    speicherplatz: { zustand: 'grenze', ordner: [], wartungBeenden: true },
    proxyUnbestaetigt: { adresse: '192.0.2.1', zuletzt: '2026-11-30T10:00:00.000Z' },
    trustProxyNetz: { netz: '192.0.2.0/24', adresse: '192.0.2.1', zuletzt: '2026-11-30T10:00:00.000Z' },
    adresseOhneHttps: 'http://dms.example.org',
    kennungHinweis: { ordner: ['/data'], benutzer: 1000, gruppe: 1000 },
    automatisierungen: {
      angehalten: [{ id: 'a1', name: 'A' }],
      umgezogen: 2,
      ohneBenachrichtigungen: true,
      aufrufe: [
        { id: 'z', name: 'Z' },
        { id: 'y', name: 'Y' },
      ],
      fehlgeschlagen: 3,
    },
    ablaeufe: { angehalten: [{ id: 'l1' }] },
    auslastung: ['cpu'],
    engpaesse: [{ art: 'warten', variable: 'X' }],
    erweiterungen: [{ name: 'pg_trgm', zustand: 'fehlt' }],
    wartung: { stufe: 'aktiv', ausloeser: 'speicherplatz' },
    tresor: { zustand: 'ok', eingebunden: false, betroffen: 0 },
    postfachAnmeldung: [
      { id: 'p1', name: 'Post', zustand: 'abgelaufen' },
      { id: 'p2', name: 'Post 2', zustand: 'fehlt' },
    ],
    eingangsordner: {
      warnungen: ['alt', 'fehler'],
      ohnePerson: ['scanner'],
      umbenennen: [{ alt: 'Lena', neu: 'lena' }],
      grenzen: { tage: 7, gb: 1, dateien: 100 },
      aeltester: '2026-11-01T00:00:00.000Z',
      bytes: 1,
      dateien: 1,
      fehler: 1,
    },
    sicherung: sicherung({
      fehler: { am: '2026-12-01T03:00:00.000Z', art: 'auto', grund: 'x' },
      zuAlt: true,
      notfallblatt: { aktuell: false, am: null, grund: 'fehlt' },
      ort: { ordner: '/x', volume: false, gleichePlatte: true },
      probe: { ampel: 'rot', letzte: { am: '2026-11-30T00:00:00.000Z' } },
      extern: { ziele: [], fehler: { beginn: '2026-11-30T00:00:00.000Z', stand: { grund: 'x' } }, zuAlt: true },
      nurNeueste: { gesetzt: true, moeglich: false, wirksam: false },
    }),
    exporte: { pfad: '/x', imSicherungsordner: true, umzug: { uebrig: 2, nach: '/y', anzahl: 2 } },
    anbindung: { umgebung: 'abweichend', neustartNoetig: true, ohneVolume: true, md5: true },
    lasttestAbbruch: 'nein',
    demodaten: 4,
    paketeEinstellungen: [{ id: 'paket.a', name: 'A' }],
    kiTypen: { pakete: [], bisher: ['Rechnung'] },
    darf: { pakete: 'netz', selbst: 'wenig' },
    zuordnen: { hinweis: true, nie: [{ id: 't' }], bisherAn: [{ id: 'u' }] },
    einrichtung: { offen: false, uebersprungen: ['optional', 'pakete', 'unbekannt'] },
    zweitePerson: true,
    variablen: [{ name: 'ABLAGO_ALT', grund: 'entfernt' }],
    beschaedigt: [{ id: 'paket.b', name: 'B' }],
    angehalten: [{ id: 'paket.c', name: 'C' }],
    darfNeu: true,
    paketeBeiBedarf: true,
    regionspaket: 'anbieten',
    neuigkeiten: { seit: '0.340.0', versionen: 3, neu: 12 },
    mail: false,
    ohnePasswort: true,
    fehlermeldungen: 2,
    texterkennungPaket: false,
    umstieg: true,
    texterkennung: { paket: 3, fehler: 1 },
    texterkennungZeitgrenze: 2,
    werkzeugeFehlen: ['poppler', 'qpdf', 'schriften'],
    aufgabenEmpfaenger: { benutzerId: null, moeglich: 2 },
    dateienFehlen: 1,
    dateienBefund: { am: '2026-11-30T00:00:00.000Z', abweichungen: 1 },
    konfiguration: {
      bedingungen: [
        { id: 's1', name: 'Dresden' },
        { id: 's2', name: 'Leipzig' },
      ],
      sichtrechte: [{ id: 's1', name: 'Dresden' }],
      nummernkreise: [{ id: 'k', name: 'Rechnungen' }],
      stempel: [{ id: 'x', name: 'Kopie' }],
      typen: [{ id: 't', name: 'Vertrag' }],
    },
    ohneLeserecht: 1,
    aufgaben: { offen: 2, ohneEmpfaenger: 1 },
    unpassend: 5,
    ...x,
  });

const paar = (l: Array<{ schluessel: string; art: string }>) => l.map((x) => `${x.schluessel} ${x.art}`);
const gleich = (u: Record<string, unknown>, nb = true) =>
  assert.deepEqual(paar(meldungenAus(u as never, nb)), paar(hinweiseAus(u, nb)), JSON.stringify(u).slice(0, 200));

describe('Betriebszustand: Warnungen wie in der Werkbank-Übersicht (#1822)', () => {
  it('ohne Meldungen leer – wie die Übersicht', () => {
    gleich(leer({ sicherung: sicherung() }));
    assert.deepEqual(meldungenAus(leer({ sicherung: sicherung() }) as never, true), []);
  });

  it('viele Meldungen: gleiche Schlüssel, gleiche Schwere, gleiche Reihenfolge', () => {
    const u = voll();
    assert.ok(hinweiseAus(u, true).length > 40, 'der Stand löst viele Meldungen aus');
    gleich(u);
    gleich(u, false);
  });

  it('Spielarten: andere Zweige derselben Meldungen', () => {
    gleich(voll({ speicherplatz: { zustand: 'warnung', ordner: [] }, wartung: { stufe: 'aus' } }));
    gleich(voll({ tresor: { zustand: 'fehlt' } }));
    gleich(voll({ tresor: { zustand: 'verloren' } }));
    gleich(voll({ tresor: { zustand: 'falsch' } }));
    gleich(voll({ tresor: { zustand: 'ok', eingebunden: true, betroffen: 2 } }));
    gleich(voll({ automatisierungen: { angehalten: [], ohnePostFuerDich: true } }));
    gleich(voll({ empfohlenFehlt: ['benachrichtigungen', 'texterkennung'], texterkennungPaket: false, umstieg: false }));
    gleich(voll({ empfohlenFehlt: ['texterkennung'], texterkennungPaket: false, umstieg: undefined, texterkennung: { paket: 0 } }));
    gleich(voll({ exporte: { imSicherungsordner: false, umzug: { uebrig: 0 } } }));
    gleich(voll({ werkzeugeFehlen: undefined, schriftenFehlen: true }));
    gleich(voll({ darf: { pakete: 'lokal', selbst: 'alles' }, zuordnen: { hinweis: true, nie: [], bisherAn: [{ id: 'u' }] } }));
    gleich(voll({ mail: true, einrichtung: { uebersprungen: ['optional', 'pakete'] } }));
    gleich(voll({ aufgabenEmpfaenger: { benutzerId: 'b', moeglich: 2 } }));
    gleich(voll({ aufgabenEmpfaenger: { benutzerId: null, moeglich: 2, ungueltig: true } }));
  });

  it('Ablago am PC nur für einen selbst (#2484): kein Hinweis auf Versand und Adresse', () => {
    const u = { mail: false, empfohlenFehlt: [], einrichtung: { uebersprungen: ['optional'] } };
    const keys = (x: Record<string, unknown>) => hinweiseAus(leer({ ...u, ...x }), true).map((h) => h.schluessel);
    assert.deepEqual(keys({ nurHier: true }), []);
    assert.deepEqual(keys({ nurHier: false }).sort(), ['einrichtung:optional', 'mail']);
    gleich(voll({ nurHier: true }));
  });

  it('Konfigurationsfehler (#2306): je Art eine Meldung, Knopf zur Stelle oder zur Liste', () => {
    const wege = Object.fromEntries(
      hinweiseAus(voll(), true)
        .filter((h) => h.schluessel.startsWith('konfiguration.'))
        .map((h) => [h.schluessel, `${h.art} ${h.ziel}`]),
    );
    assert.deepEqual(wege, {
      'konfiguration.bedingungen': 'warn /werkbank/sichten',
      'konfiguration.sichtrechte': 'warn /werkbank/sichten/s1#berechtigungen',
      'konfiguration.nummernkreise': 'warn /werkbank/nummernkreise/k#grunddaten',
      'konfiguration.stempel': 'warn /werkbank/stempel/x#grunddaten',
      'konfiguration.typen': 'warn /werkbank/typen/t',
    });
  });

  it('Sicherung: erste Sicherung, Probe, außer Haus, gleiche Platte', () => {
    const erste = { status: 'fehler', seit: '2026-11-30T00:00:00.000Z', am: '2026-11-30T01:00:00.000Z', sicherung: 'a', schritt: 'probe' };
    for (const s of [
      sicherung({ erste }),
      sicherung({ erste: { ...erste, status: 'laeuft' } }),
      sicherung({ erste: { ...erste, status: 'ok' }, extern: { ziele: [] }, ort: { volume: true, gleichePlatte: true } }),
      sicherung({ erste: { ...erste, status: 'ok' }, extern: null, ort: { volume: true, gleichePlatte: false } }),
      sicherung({ ort: { volume: true, gleichePlatte: true }, probe: { ampel: 'gelb' } }),
      sicherung({ letzte: null, probe: { ampel: 'gelb' }, notfallblatt: { aktuell: false, am: null } }),
      sicherung({ letzte: null, planAktiv: false, notfallblatt: { aktuell: false, am: null } }),
      sicherung({ schluessel: false, fehler: { am: 'x' } }),
    ]) {
      gleich(leer({ sicherung: s }));
      gleich(leer({ sicherung: s }), false);
    }
  });

  it('jeder Schlüssel der Übersicht kommt im Betriebszustand vor', () => {
    const quelle = readFileSync(new URL('../../shared/src/betriebszustand.ts', import.meta.url), 'utf8');
    const dateien = [
      'werkbank/uebersicht/hinweise.tsx',
      'werkbank/uebersicht/hinweise-betrieb.tsx',
      'werkbank/uebersicht/empfohlen.tsx',
      'werkbank/sicherung/hinweise.tsx',
      'werkbank/Vollexport.tsx',
    ];
    const fehlt: string[] = [];
    let gefunden = 0;
    for (const d of dateien) {
      const text = readFileSync(new URL(d, WEB), 'utf8');
      for (const [, k] of text.matchAll(/schluessel:\s*['`]([a-z0-9._-]+)/g)) {
        gefunden++;
        if (!quelle.includes(`'${k}`) && !quelle.includes(`\`${k}`)) fehlt.push(`${d}: ${k}`);
      }
    }
    assert.ok(gefunden > 50, `nur ${gefunden} Schlüssel gefunden`);
    assert.deepEqual(fehlt, []);
  });
});

describe('Betriebszustand: nach außen nur Codes und Zahlen (#1822)', () => {
  it('Codes ohne Ids und Namen; gleiche zählen zusammen', () => {
    assert.equal(code('postfach.abgelaufen:3f2a'), 'postfach.abgelaufen');
    assert.equal(code('eingangsordner.umbenennen:lena'), 'eingangsordner.umbenennen');
    assert.equal(code('werkzeug.fehlt:poppler'), 'werkzeug.fehlt:poppler');
    assert.equal(code('einrichtung:optional'), 'einrichtung:optional');
    const w = warnungenAus(
      voll({
        postfachAnmeldung: [
          { id: 'p1', zustand: 'abgelaufen' },
          { id: 'p2', zustand: 'abgelaufen' },
        ],
      }) as never,
      true,
    );
    assert.deepEqual(
      w.codes.find((x) => x.code === 'postfach.abgelaufen'),
      { code: 'postfach.abgelaufen', stufe: 'kritisch', anzahl: 2 },
    );
    assert.equal(
      w.kritisch + w.warnung + w.hinweis,
      hinweiseAus(
        voll({
          postfachAnmeldung: [
            { id: 'p1', zustand: 'abgelaufen' },
            { id: 'p2', zustand: 'abgelaufen' },
          ],
        }),
        true,
      ).length,
    );
    for (const c of w.codes) assert.match(c.code, /^[a-z0-9._-]+(:[a-z]+)?$/, c.code);
  });

  it('bewusst akzeptierte Meldungen zählen nicht', () => {
    const u = leer({ mail: false, akzeptiert: { mail: { art: 'warn', von: 'Markus', am: '2026-11-30T00:00:00.000Z' } } });
    assert.deepEqual(warnungenAus(u as never, true), { kritisch: 0, warnung: 0, hinweis: 0, codes: [] });
    assert.equal(warnungenAus(leer({ mail: false }) as never, true).warnung, 1);
  });

  it('Sicherung in einem Wort', () => {
    assert.deepEqual(sicherungszustand(sicherung() as never), { zustand: 'ok', letzteErfolgreiche: '2026-12-01T03:00:00.000Z' });
    assert.equal(sicherungszustand(sicherung({ zuAlt: true }) as never).zustand, 'zu-alt');
    assert.equal(sicherungszustand(sicherung({ fehler: { am: 'x' } }) as never).zustand, 'fehlgeschlagen');
    assert.equal(sicherungszustand(sicherung({ letzte: null }) as never).zustand, 'keine');
    assert.deepEqual(sicherungszustand(sicherung({ letzte: null }) as never).letzteErfolgreiche, null);
    assert.equal(sicherungszustand(sicherung({ schluessel: false }) as never).zustand, 'keine');
  });
});
