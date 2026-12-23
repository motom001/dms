#!/usr/bin/env node
/**
 * Anfang und Ende statt links und rechts (#2437): Neue Gestaltung nennt die Leserichtung, damit sich die Oberfläche für
 * Arabisch oder Hebräisch einmal spiegeln lässt.
 *
 * `node .github/werkzeuge/seiten-pruefen.mjs` zählt in web/src/**\/*.css je Datei die Angaben mit fester Seite:
 * - Eigenschaften wie margin-left, padding-right, border-left, left, right, border-top-left-radius,
 * - Werte links/rechts bei text-align, float und clear,
 * - Kurzformen mit vier Werten, deren rechte und linke Seite sich unterscheiden (padding: 0 8px 0 4px).
 * Die Zahlen von heute stehen in seiten-bestand.json. Mehr als dort ist ein Fehler, weniger ein Hinweis; die Summe darf
 * nicht steigen (ausnahmen-zaehlen.mjs). `--umtragen` schreibt die Liste neu.
 *
 * Ausnahme: in der Zeile ein Kommentar `/* seite-fest: Grund *\/` – etwa für Marken auf einer Dokumentseite.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

export const BESTAND = 'seiten-bestand.json';

const FEST = /seite-fest:\s*[^\s*]/;
const EIGENSCHAFT =
  /^(?:(?:scroll-)?(?:margin|padding)-(?:left|right)|border-(?:left|right)(?:-\w+)?|border-(?:top|bottom)-(?:left|right)-radius|left|right)$/;
const KURZFORM = /^(?:(?:scroll-)?(?:margin|padding)|inset|border-(?:width|style|color))$/;
const DEKLARATION = /(?:^|[;{])\s*([a-z-]+)\s*:([^;{}]*)(?=[;}])/g;

/** Teilt einen Wert an Leerzeichen außerhalb von Klammern: „0 calc(1px + 2px) 0 4px“ → 4 Teile. */
function teile(wert) {
  const erg = [''];
  let tiefe = 0;
  for (const z of wert.replace(/!important/g, '').trim()) {
    if (z === '(') tiefe++;
    if (z === ')') tiefe--;
    if (/\s/.test(z) && !tiefe) {
      if (erg.at(-1)) erg.push('');
    } else erg[erg.length - 1] += z;
  }
  return erg.filter(Boolean);
}

function festeSeite(eigenschaft, wert) {
  if (EIGENSCHAFT.test(eigenschaft)) return true;
  if (/^(?:text-align|float|clear)$/.test(eigenschaft)) return /^\s*(?:left|right)\b/.test(wert);
  if (!KURZFORM.test(eigenschaft)) return false;
  const t = teile(wert);
  return t.length === 4 && t[1] !== t[3];
}

/** Angaben mit fester Seite in CSS: Zeile und Deklaration. */
export function seitenInCss(css) {
  const roh = css.split('\n');
  const ohne = css.replace(/\/\*[\s\S]*?\*\//g, (k) => k.replace(/[^\n]/g, ' '));
  const funde = [];
  for (const m of ohne.matchAll(DEKLARATION)) {
    if (!festeSeite(m[1], m[2])) continue;
    const zeile = ohne.slice(0, m.index + m[0].indexOf(m[1])).split('\n').length;
    if (!FEST.test(roh[zeile - 1])) funde.push({ zeile, text: `${m[1]}: ${m[2].trim()}` });
  }
  return funde;
}

/** Funde je CSS-Datei unter `wurzel`, nach Dateinamen sortiert; Dateien ohne Fund fehlen. */
export function sammle(wurzel = 'web/src') {
  return readdirSync(wurzel, { withFileTypes: true, recursive: true })
    .filter((d) => d.isFile() && d.name.endsWith('.css'))
    .map((d) => join(d.parentPath, d.name))
    .map((d) => ({ datei: relative(process.cwd(), d).split(sep).join('/'), funde: seitenInCss(readFileSync(d, 'utf8')) }))
    .filter((d) => d.funde.length)
    .sort((a, b) => (a.datei < b.datei ? -1 : 1));
}

/** Vergleich mit dem Bestand: Dateien mit mehr bzw. weniger Funden. */
export function vergleicheSeiten(bestand, dateien) {
  const jetzt = Object.fromEntries(dateien.map((d) => [d.datei, d.funde.length]));
  return {
    mehr: dateien.filter((d) => d.funde.length > (bestand[d.datei] ?? 0)),
    weniger: Object.keys(bestand).filter((d) => (jetzt[d] ?? 0) < bestand[d]),
  };
}

/** Summe im Bestand, für ausnahmen-zaehlen.mjs. */
export const zaehleSeiten = (j) => Object.values(j).reduce((s, n) => s + n, 0);

if (import.meta.url === `file://${process.argv[1]}`) {
  const dateien = sammle();
  if (process.argv.includes('--umtragen')) {
    const neu = Object.fromEntries(dateien.map((d) => [d.datei, d.funde.length]));
    writeFileSync(BESTAND, `${JSON.stringify(neu, null, 2)}\n`);
    console.log(`${BESTAND}: ${zaehleSeiten(neu)} Angaben in ${dateien.length} Dateien.`);
  } else {
    const bestand = JSON.parse(readFileSync(BESTAND, 'utf8'));
    const { mehr, weniger } = vergleicheSeiten(bestand, dateien);
    for (const d of mehr) {
      const zeilen = d.funde.map((f) => `${f.zeile} (${f.text})`).join(', ');
      console.log(
        `::error file=${d.datei},title=Feste Seite (#2437)::${d.funde.length} Angaben mit links/rechts, bisher ${bestand[d.datei] ?? 0} – ` +
          `bitte Anfang/Ende nehmen (margin-inline-start, inset-inline-end, text-align: start) oder begründen: seite-fest: Grund. Zeilen: ${zeilen}`,
      );
    }
    if (weniger.length)
      console.log(`Weniger feste Seiten, danke! \`npm run lint:seiten -- --umtragen\` trägt es ein: ${weniger.join(', ')}`);
    if (!mehr.length) console.log('Keine neuen Angaben mit fester Seite.');
    process.exitCode = mehr.length ? 1 : 0;
  }
}
