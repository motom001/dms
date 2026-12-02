#!/usr/bin/env node
/**
 * Web-Scanner (#1841): SARIF von ZAP vor dem Hochladen bereinigen. ZAP legt je Fund die ganze Anfrage (mit der Sitzung
 * des Scanners im Cookie) und die Antwort samt Inhalt dazu (webRequest, webResponse). Beides braucht der
 * Sicherheits-Reiter nicht; es fällt weg. Bleibt danach irgendwo eine Sitzung stehen, bricht das Werkzeug ab, statt
 * hochzuladen.
 *
 *   node .github/web-scanner/sarif-bereinigen.mjs <web-scanner.sarif.json>   (schreibt die Datei neu)
 *
 * Nur node, keine Abhängigkeiten. Bei einem Fehler ::error:: und Code 1.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** Name des Sitzungs-Cookies von Ablago (server/src/http/routen.ts, SITZUNG_COOKIE). */
const SITZUNG = /dms_sitzung=/i;

export function bereinigen(sarif) {
  for (const lauf of sarif.runs ?? []) {
    for (const fund of lauf.results ?? []) {
      delete fund.webRequest;
      delete fund.webResponse;
    }
  }
  if (SITZUNG.test(JSON.stringify(sarif))) throw new Error('Sitzung des Scanners steht nach dem Bereinigen noch im SARIF');
  return sarif;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const datei = process.argv[2];
  try {
    writeFileSync(datei, JSON.stringify(bereinigen(JSON.parse(readFileSync(datei, 'utf8')))));
  } catch (e) {
    console.log(`::error title=Web-Scanner SARIF::${String(e.message ?? e)}`);
    process.exit(1);
  }
}
