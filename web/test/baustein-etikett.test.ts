/**
 * Bausteine Etikett (#1289, Leitsatz 8: Rand heißt Knopf) und Aufklapper (#1270): Etiketten ohne Rand und ohne Klick,
 * gewählter Eintrag mit Knopf ✕ darin; Aufklapper mit Pfeil, aria-expanded und aria-controls. Keine globale .chip-Klasse.
 * Zahl (#1287, Leitsatz 9): Gelb nur für Warnungen, „wartet“ mit Text für Screenreader, die 0 als leise Menge.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import React, { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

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
g.location ??= new URL('http://127.0.0.1/');
g.localStorage ??= speicher();
g.sessionStorage ??= speicher();
g.addEventListener ??= () => {};
g.removeEventListener ??= () => {};
g.window ??= globalThis;
g.document ??= {
  title: '',
  querySelector: () => null,
  documentElement: { lang: 'de', dataset: {}, style: { setProperty() {} } },
  addEventListener() {},
  removeEventListener() {},
  createElement: () => ({ style: {} }),
};
g.React = React;

const WEB = new URL('../../web/src/', import.meta.url).href;
const { Etikett, etikettArt, Aufklapper, Zahl, ZahlWarte, Kachel } = await import(WEB + 'bausteine/index.ts');

const zeichne = (el: React.ReactElement) => renderToStaticMarkup(el);
const nichts = () => {};

describe('Baustein Etikett (#1289)', () => {
  it('Arten: Klasse der Art und data-etikett, Vorgabe leise, kein Knopf', () => {
    const tones = { leise: 'muted', info: 'info', gut: 'good', warn: 'warn', schlecht: 'bad' };
    for (const art of ['leise', 'info', 'gut', 'warn', 'schlecht'] as const) {
      const html = zeichne(h(Etikett, { art }, 'Text'));
      assert.equal(html, `<span data-etikett="${art}" class="ba-tag ba-tag--${tones[art]}" data-tag="${tones[art]}">Text</span>`);
    }
    assert.match(zeichne(h(Etikett, null, 'Text')), /data-etikett="leise" class="ba-tag ba-tag--muted"/);
    assert.doesNotMatch(zeichne(h(Etikett, { art: 'warn', punkt: true, klein: true }, 'x')), /<button|chip/);
    assert.match(
      zeichne(h(Etikett, { art: 'gut', punkt: true, klein: true }, 'x')),
      /class="ba-tag ba-tag--good ba-tag--dot ba-tag--small"/,
    );
  });

  it('gewählter Eintrag: nur der ✕ ist ein Knopf, mit Namen für Screenreader', () => {
    const html = zeichne(h(Etikett, { entfernen: nichts, entfernenText: 'Kfz entfernen' }, 'Kfz'));
    assert.match(html, /^<span data-etikett="leise" [^>]*><span class="ba-tag__text">Kfz<\/span><button type="button"/);
    assert.match(html, /aria-label="Kfz entfernen"/);
  });

  it('etikettArt: Werte aus Tabellen, Unbekanntes und Leeres leise', () => {
    assert.equal(etikettArt('warn'), 'warn');
    assert.equal(etikettArt(''), 'leise');
    assert.equal(etikettArt(undefined), 'leise');
    assert.equal(etikettArt('stufe-error'), 'leise');
  });

  it('keine globale .chip-Klasse mehr in der Gestaltung (#1289)', async () => {
    const { readdirSync, readFileSync } = await import('node:fs');
    const wurzel = new URL('../../web/src/', import.meta.url);
    const css = readdirSync(wurzel, { recursive: true, withFileTypes: true })
      .filter((d) => d.isFile() && d.name.endsWith('.css') && !d.name.endsWith('.module.css'))
      .map((d) => readFileSync(`${d.parentPath}/${d.name}`, 'utf8'))
      .join('\n');
    assert.doesNotMatch(css, /\.chip\b/);
  });
});

describe('Baustein Aufklapper (#1270)', () => {
  it('Kopf: Pfeil nach rechts, aria-expanded und aria-controls', () => {
    const html = zeichne(h(Aufklapper, { offen: false, umschalten: nichts, steuert: 'inhalt' }, 'Expertenmodus'));
    assert.match(html, /^<button[^>]*class="ba-disclosure kopf"/);
    assert.match(html, /aria-expanded="false"/);
    assert.match(html, /aria-controls="inhalt"/);
    assert.match(html, /data-aufklapper="kopf"/);
  });

  it('Zeile, aufgeklappt', () => {
    const html = zeichne(h(Aufklapper, { form: 'zeile', offen: true, umschalten: nichts }, 'Zeile'));
    assert.match(html, /class="ba-disclosure ba-disclosure--row"/);
    assert.match(html, /aria-expanded="true"/);
  });
});

describe('Baustein Zahl (#1287)', () => {
  it('Arten: Menge als Vorgabe, Warnung, wartet mit Text für Screenreader', () => {
    assert.equal(zeichne(h(Zahl, { wert: 14 })), '<span data-zahl="menge" class="ba-count ba-count--amount" data-count="amount">14</span>');
    assert.match(zeichne(h(Zahl, { wert: '!', art: 'warnung' })), /data-zahl="warnung" class="ba-count ba-count--warning"[^>]*>!</);
    const wartet = zeichne(h(Zahl, { wert: 2, art: 'wartet' }));
    assert.match(wartet, /data-zahl="wartet"[^>]*><span aria-hidden="true">2<\/span><span class="ba-sr">2 warten auf dich<\/span>/);
  });

  it('0 wartet nicht: leise Menge, ohne Zusatztext', () => {
    assert.match(zeichne(h(Zahl, { wert: 0, art: 'wartet' })), /^<span data-zahl="menge" [^>]*>0<\/span>$/);
  });

  it('Platzhalter (#1878): „…“ leise wie eine Menge, Screenreader „wird gezählt“, ohne laufende Ansage', () => {
    const html = zeichne(h(ZahlWarte));
    assert.match(html, /^<span title="Wird gerade gezählt" data-zahl="warte" class="ba-count ba-count--amount ba-count--pending"/);
    assert.match(html, /<span aria-hidden="true">(<span class="ba-pending-dot">\.<\/span>){3}<\/span>/);
    assert.match(html, /<span class="ba-sr">wird gezählt<\/span>/);
    assert.doesNotMatch(html, /aria-live|role="status"/);
  });

  it('Platzhalter bewegt sich erst nach 1 s und nie bei „Bewegung reduzieren“ (#1878)', async () => {
    const { readFileSync } = await import('node:fs');
    const css = readFileSync(new URL(import.meta.resolve('@basis-app/ui/parts.css')), 'utf8');
    // Nur die Regeln der Punkte: parts.css bewegt auch anderes.
    const ohneBewegung = css.replace(/@media \(prefers-reduced-motion: no-preference\) \{(?:[^{}]*\{[^{}]*\})*\s*\}/g, '');
    assert.match(css, /\.ba-pending-dot \{\s*animation: ba-pending [\d.]+s ease-in-out 1s infinite;/);
    assert.doesNotMatch(ohneBewegung, /\.ba-pending-dot[^{}]*\{[^}]*animation/);
  });

  it('keine gelbe Klasse .zaehler mehr in der Gestaltung', async () => {
    const { readdirSync, readFileSync } = await import('node:fs');
    const wurzel = new URL('../../web/src/', import.meta.url);
    const css = readdirSync(wurzel, { recursive: true, withFileTypes: true })
      .filter((d) => d.isFile() && d.name.endsWith('.css') && !d.name.endsWith('.module.css'))
      .map((d) => readFileSync(`${d.parentPath}/${d.name}`, 'utf8'))
      .join('\n');
    assert.doesNotMatch(css, /\.zaehler\b/);
  });
});

describe('Baustein Kachel (#1271)', () => {
  const k = (p: Record<string, unknown>) => zeichne(h(Kachel, { to: '/ablage/eingang', titel: 'Zu erledigen', ...p }));
  it('Zahl in der Akzentfarbe, Schlüssel und Anker', () => {
    const html = k({ wert: 1234, name: 'eingang', anker: 'startseite.zu-erledigen', unter: 'Aufgaben' });
    assert.match(html, /data-kachel="eingang" data-anker="startseite.zu-erledigen"/);
    assert.match(html, /<span class="wert">1.234<\/span><span class="unter">Aufgaben<\/span>/);
  });
  it('leer: grün mit Haken nur mit leerGut, sonst leise ohne Haken (#1271)', () => {
    assert.match(k({ wert: 0, leer: 'Nichts zu erledigen', leerGut: true, unter: 'x' }), /data-leer="gut"><svg/);
    const leise = k({ wert: 0, leer: 'Noch keine' });
    assert.match(leise, /data-leer="leise">Noch keine</);
    assert.doesNotMatch(leise, /<svg/);
  });
  it('lädt: „…“', () => {
    // #1878: dieselben Punkte und derselbe Screenreader-Text wie der Platzhalter der Zahl.
    const laedt = k({ wert: null });
    assert.match(
      laedt,
      /class="wert laedt" title="Wird gerade gezählt"><span aria-hidden="true">(<span class="ba-pending-dot">\.<\/span>){3}<\/span><span class="ba-sr">wird gezählt<\/span>/,
    );
  });
});
