#!/usr/bin/env node
/**
 * Testabdeckung je Fachordner (#1781) aus einem lcov-Bericht des Node-Testläufers.
 *
 *   node server/werkzeuge/abdeckung.mjs <lcov.info> [--markdown]
 *
 * Zählt Zeilen und Funktionen je Ordner unter server/src/ (Dateien direkt in src/ unter „(src)“) und gibt eine Tabelle
 * aus, die schwächsten Ordner zuerst. Ohne Schwelle: Der Bericht zeigt, wo Tests fehlen, und macht keinen Lauf rot.
 * Ohne Abhängigkeiten.
 */
import { readFileSync } from 'node:fs';

/** lcov lesen: je Datei gefundene und getroffene Zeilen und Funktionen. */
export function liesLcov(text) {
  const dateien = [];
  let d = null;
  for (const zeile of text.split('\n')) {
    const [k, v] = [zeile.slice(0, zeile.indexOf(':')), zeile.slice(zeile.indexOf(':') + 1)];
    if (k === 'SF') d = { datei: v, lf: 0, lh: 0, fnf: 0, fnh: 0 };
    else if (d && k === 'LF') d.lf = Number(v);
    else if (d && k === 'LH') d.lh = Number(v);
    else if (d && k === 'FNF') d.fnf = Number(v);
    else if (d && k === 'FNH') d.fnh = Number(v);
    else if (d && zeile === 'end_of_record') {
      dateien.push(d);
      d = null;
    }
  }
  return dateien;
}

/** Ordner einer Datei unter src/: `src/post/imap.ts` → `post`, `src/index.ts` → `(src)`. */
export function ordnerVon(datei) {
  const m = /(?:^|\/)src\/([^/]+)\//.exec(datei);
  return m ? m[1] : '(src)';
}

/** Summen je Ordner, schwächste zuerst. */
export function jeOrdner(dateien) {
  const summe = new Map();
  for (const d of dateien) {
    const o = ordnerVon(d.datei);
    const s = summe.get(o) ?? { ordner: o, dateien: 0, lf: 0, lh: 0, fnf: 0, fnh: 0 };
    s.dateien += 1;
    s.lf += d.lf;
    s.lh += d.lh;
    s.fnf += d.fnf;
    s.fnh += d.fnh;
    summe.set(o, s);
  }
  const anteil = (h, f) => (f ? h / f : 1);
  return [...summe.values()].sort((a, b) => anteil(a.lh, a.lf) - anteil(b.lh, b.lf) || a.ordner.localeCompare(b.ordner));
}

const prozent = (h, f) => (f ? `${((100 * h) / f).toFixed(1)} %` : '–');

export function tabelle(zeilen) {
  const gesamt = zeilen.reduce((g, z) => ({ lf: g.lf + z.lf, lh: g.lh + z.lh, fnf: g.fnf + z.fnf, fnh: g.fnh + z.fnh }), {
    lf: 0,
    lh: 0,
    fnf: 0,
    fnh: 0,
  });
  return [
    `**Testabdeckung Server (#1781):** ${prozent(gesamt.lh, gesamt.lf)} der Zeilen, ${prozent(gesamt.fnh, gesamt.fnf)} der Funktionen – ohne Schwelle, schwächste Ordner zuerst.`,
    '',
    '| Ordner | Dateien | Zeilen | Funktionen |',
    '| --- | ---: | ---: | ---: |',
    ...zeilen.map((z) => `| ${z.ordner} | ${z.dateien} | ${prozent(z.lh, z.lf)} | ${prozent(z.fnh, z.fnf)} |`),
  ].join('\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const datei = process.argv[2];
  if (!datei) {
    console.error('Aufruf: node server/werkzeuge/abdeckung.mjs <lcov.info>');
    process.exit(2);
  }
  console.log(tabelle(jeOrdner(liesLcov(readFileSync(datei, 'utf8')))));
}
