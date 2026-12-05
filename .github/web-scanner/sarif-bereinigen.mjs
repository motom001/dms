#!/usr/bin/env node
/**
 * Web-Scanner (#1841): SARIF von ZAP vor dem Hochladen bereinigen. ZAP legt je Fund die ganze Anfrage (mit der Sitzung
 * des Scanners im Cookie) und die Antwort samt Inhalt dazu (webRequest, webResponse). Beides braucht der
 * Sicherheits-Reiter nicht; es fällt weg. Bleibt danach irgendwo eine Sitzung stehen, bricht das Werkzeug ab, statt
 * hochzuladen.
 *
 * Fundorte: ZAP nennt als Ort die Adresse (http://127.0.0.1:3000/…). Code Scanning lehnt das ab („SARIF URI scheme
 * "http" did not match the checkout URI scheme "file"“, erstes Release mit Scanner, v0.350.0). Jede http(s)-Adresse wird
 * deshalb zu einem relativen Pfad unter web-scanner/ (z. B. web-scanner/api/benutzer), ohne Abfrage und Anker.
 *
 *   node .github/web-scanner/sarif-bereinigen.mjs <web-scanner.sarif.json>   (schreibt die Datei neu)
 *
 * Nur node, keine Abhängigkeiten. Bei einem Fehler ::error:: und Code 1.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** Name des Sitzungs-Cookies von Ablago (server/src/http/routen.ts, SITZUNG_COOKIE). */
const SITZUNG = /dms_sitzung=/i;

/** http(s)-Adresse → relativer Pfad unter web-scanner/; alles andere bleibt. */
export function ortAusAdresse(uri) {
  if (typeof uri !== 'string' || !/^https?:\/\//i.test(uri)) return uri;
  let pfad;
  try {
    pfad = new URL(uri).pathname;
  } catch {
    pfad = '/';
  }
  return `web-scanner${pfad}`;
}

/** Alle Felder „uri“ im SARIF (Fundorte, verwandte Orte, artifacts, originalUriBaseIds) umschreiben. */
function orteUmschreiben(wert) {
  if (Array.isArray(wert)) {
    wert.forEach(orteUmschreiben);
  } else if (wert && typeof wert === 'object') {
    for (const [schluessel, inhalt] of Object.entries(wert)) {
      if (schluessel === 'uri' && typeof inhalt === 'string') {
        const neu = ortAusAdresse(inhalt);
        if (neu !== inhalt) {
          wert.uri = neu;
          delete wert.uriBaseId;
        }
      } else {
        orteUmschreiben(inhalt);
      }
    }
  }
}

export function bereinigen(sarif) {
  for (const lauf of sarif.runs ?? []) {
    for (const fund of lauf.results ?? []) {
      delete fund.webRequest;
      delete fund.webResponse;
    }
    // Basis-Adressen braucht ein relativer Pfad nicht.
    if (lauf.originalUriBaseIds && /https?:\/\//i.test(JSON.stringify(lauf.originalUriBaseIds))) delete lauf.originalUriBaseIds;
  }
  orteUmschreiben(sarif);
  if (/"uri":"https?:/i.test(JSON.stringify(sarif))) throw new Error('Adresse als Fundort steht nach dem Bereinigen noch im SARIF');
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
