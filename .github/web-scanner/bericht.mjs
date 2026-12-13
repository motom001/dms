#!/usr/bin/env node
/**
 * Web-Scanner (#1841): Zahl der Funde je Stufe aus dem ZAP-Bericht (traditional-json), als Markdown für die Seite des
 * Laufs. Bewusst ohne Einzelheiten: Das Repository ist öffentlich, Funde stehen nur unter Security → Code scanning
 * (Kategorie web-scanner) – wie beim Sicherheitsabgleich (#1417). Nachstellen lässt sich ein Fund lokal (Entwickler-
 * handbuch: Release → Web-Scanner).
 *
 *   node .github/web-scanner/bericht.mjs <web-scanner.json> [--streng]
 *
 * Mit --streng Code 1, wenn ein Fund ab Mittel übrig ist oder der Bericht fehlt – unabhängig vom Exit-Code von ZAP.
 *
 * Nur node, keine Abhängigkeiten.
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/**
 * riskcode von ZAP: 3 hoch … 0 Info. Fehlalarme (alertFilter mit newRisk „False Positive“) behalten ihren riskcode und
 * tragen confidence 0; sie zählen hier unter „Fehlalarme“ (Schlüssel -1).
 */
const STUFEN = [
  ['3', 'Hoch'],
  ['2', 'Mittel'],
  ['1', 'Niedrig'],
  ['0', 'Info'],
  ['-1', 'Fehlalarme (im Plan begründet)'],
];

/** Nur der geprüfte Ablago zählt (ABLAGO_URL); ohne Angabe alle Hosts. */
const gehoertDazu = (site, ziel) => !ziel || String(site['@name'] ?? '').replace(/\/$/, '') === ziel.replace(/\/$/, '');

/** Regeln (nicht Fundstellen) je Stufe, nur für den Host `ziel`. */
export function zaehlen(bericht, ziel = process.env.ABLAGO_URL) {
  const zahl = Object.fromEntries(STUFEN.map(([code]) => [code, 0]));
  for (const s of (bericht.site ?? []).filter((x) => gehoertDazu(x, ziel))) {
    for (const a of s.alerts ?? []) {
      const code = String(a.confidence) === '0' ? '-1' : String(a.riskcode);
      if (code in zahl) zahl[code]++;
    }
  }
  return zahl;
}

/** Ist ein Fund ab Mittel übrig (kein Fehlalarm) – oder fehlt der geprüfte Ablago im Bericht? */
export function ernst(bericht, ziel = process.env.ABLAGO_URL) {
  // Kein Abschnitt zum geprüften Ablago (etwa andere Schreibweise des Hosts): nicht stumm grün (Prüfung #1842).
  if (!(bericht.site ?? []).some((x) => gehoertDazu(x, ziel))) return true;
  const zahl = zaehlen(bericht, ziel);
  return zahl['3'] + zahl['2'] > 0;
}

export function zusammenfassen(bericht, ziel = process.env.ABLAGO_URL) {
  const zahl = zaehlen(bericht, ziel);
  const fremd = (bericht.site ?? []).filter((x) => !gehoertDazu(x, ziel)).length;
  const zeilen = ['## Web-Scanner (ZAP Baseline)', '', '| Stufe | Regeln mit Fund |', '|---|---|'];
  for (const [code, name] of STUFEN) zeilen.push(`| ${name} | ${zahl[code]} |`);
  if (fremd) zeilen.push('', `Nicht gezählt: ${fremd} andere Hosts im Bericht.`);
  zeilen.push('', 'Einzelheiten nur unter Security → Code scanning (Kategorie `web-scanner`).');
  return zeilen.join('\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const streng = process.argv.includes('--streng');
  let bericht;
  try {
    bericht = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  } catch (e) {
    console.log(`## Web-Scanner (ZAP Baseline)\n\nKein Bericht (${e.message}) – siehe Protokoll des Schritts „ZAP Baseline“.`);
    process.exit(streng ? 1 : 0);
  }
  console.log(zusammenfassen(bericht));
  if (streng && ernst(bericht)) process.exit(1);
}
