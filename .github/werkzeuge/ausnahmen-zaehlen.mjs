#!/usr/bin/env node
/**
 * Bestandslisten dürfen nicht wachsen (#899): „Umtragen ja, Hinzufügen nein“.
 *
 * `node .github/werkzeuge/ausnahmen-zaehlen.mjs [basis]` vergleicht die Zahl der Einträge mit dem Stand der Basis
 * (im Pull Request dessen Basis, sonst `git merge-base origin/main HEAD`):
 * - lint-bestand.json (OXLint, bis #1844 eslint-suppressions.json): Summe der `count` über alle Dateien und Regeln,
 * - .dependency-cruiser-known-violations.json: Zahl der bekannten Verstöße,
 * - knip-bestand.json: Zahl der ungenutzten Exporte und Typen von heute (#1286, Namen je Datei).
 * - seiten-bestand.json: Zahl der CSS-Angaben mit links/rechts von heute (#2437).
 * Steigt eine der Zahlen, schlägt der Aufruf fehl. Zieht Code in eine andere Datei um, dürfen die Einträge
 * mitwandern – solange die Summe gleich bleibt oder sinkt. Gibt es die Datei in der Basis noch nicht, gilt der
 * jetzige Stand als Ausgangspunkt – außer beim Lint-Bestand: Fehlt lint-bestand.json in der Basis, gilt deren
 * eslint-suppressions.json (Wechsel auf OXLint, #1844).
 *
 * Geänderte Grenze (#1280): Wer den Wert einer Regel in oxlint.config.ts (vorher eslint.config.js) ändert (etwa die
 * Längen ×1,75 mit dem Formatierer), friert ihren Bestand ebenso neu ein. Geändert heißt: Die Zeilen, die die Regel (`'regel'`) nennen,
 * unterscheiden sich ohne Kommentare und Leerraum von denen der Basis – die Änderung steht so im Pull Request.
 *
 * Neue Regel (#968): Wer eine Regel neu einführt und ihren Bestand einfriert (`npm run lint:umtragen`),
 * lässt die Summe steigen, ohne dass Code schlechter wird. Eine Regel gilt als neu, wenn sie in der Basis keinen
 * Eintrag hat **und** ihr Name (`'regel'`) in oxlint.config.ts neu dazukommt – so ist sie im Pull Request sichtbar,
 * und eine längst eingeschaltete Regel ohne Bestand (etwa aus `recommended`) kann nicht still eingefroren werden.
 * Ihr Bestand zählt nicht zur Summe und steht als „neu“ (Ausgangspunkt) daneben; ab dem nächsten Stand gilt er mit.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { zaehleKnip } from './knip-pruefen.mjs';
import { zaehleSeiten } from './seiten-pruefen.mjs';

const KONFIG_BESTAND = 'lint-bestand.json';
const KONFIG = 'oxlint.config.ts';

export const LISTEN = [
  { datei: 'lint-bestand.json', vorher: 'eslint-suppressions.json', name: 'Lint-Bestand', zaehle: zaehleEslint },
  { datei: '.dependency-cruiser-known-violations.json', name: 'Bestand dependency-cruiser', zaehle: (j) => j.length },
  { datei: 'knip-bestand.json', name: 'Bestand knip', zaehle: zaehleKnip },
  { datei: 'seiten-bestand.json', name: 'Bestand feste Seiten', zaehle: zaehleSeiten },
];

/** Summe der Einträge in lint-bestand.json (Format wie eslint-suppressions.json), gesamt und je Regel. */
export function zaehleEslint(j) {
  return Object.values(j).reduce((s, regeln) => s + Object.values(regeln).reduce((t, r) => t + (r.count ?? 0), 0), 0);
}

export function jeRegel(j) {
  const z = {};
  for (const regeln of Object.values(j)) for (const [regel, r] of Object.entries(regeln)) z[regel] = (z[regel] ?? 0) + (r.count ?? 0);
  return z;
}

/**
 * Regeln, die dieser Stand neu einführt: ohne Eintrag in der Basis, ihr Name neu in oxlint.config.ts.
 * @param vorherJ Bestand der Basis, jetztJ jetziger Bestand, konfigVorher/konfigJetzt Text von oxlint.config.ts
 */
export function neueRegeln(vorherJ, jetztJ, konfigVorher, konfigJetzt) {
  const bisher = jeRegel(vorherJ ?? {});
  return Object.keys(jeRegel(jetztJ)).filter((r) => !(r in bisher) && konfigJetzt.includes(`'${r}'`) && !konfigVorher.includes(`'${r}'`));
}

/** Zeilen von oxlint.config.ts, die die Regel nennen – ohne Kommentare und Leerraum. */
function nennungen(konfig, regel) {
  return konfig
    .split('\n')
    .map((z) => z.replace(/\/\/.*$/, '').replace(/\s+/g, ''))
    .filter((z) => z.includes(`'${regel}'`))
    .join('\n');
}

/**
 * Regeln mit Bestand in der Basis, deren Wert in oxlint.config.ts geändert ist (#1280): Ihr Bestand gilt neu.
 * @param vorherJ Bestand der Basis, jetztJ jetziger Bestand, konfigVorher/konfigJetzt Text von oxlint.config.ts
 */
export function geaenderteRegeln(vorherJ, jetztJ, konfigVorher, konfigJetzt) {
  const bisher = jeRegel(vorherJ ?? {});
  return Object.keys(jeRegel(jetztJ)).filter((r) => {
    const v = nennungen(konfigVorher, r);
    return r in bisher && v !== '' && nennungen(konfigJetzt, r) !== '' && v !== nennungen(konfigJetzt, r);
  });
}

/** Bestand ohne die genannten Regeln. */
export function ohneRegeln(j, regeln) {
  return Object.fromEntries(
    Object.entries(j).map(([datei, r]) => [datei, Object.fromEntries(Object.entries(r).filter(([regel]) => !regeln.includes(regel)))]),
  );
}

/** Vergleich zweier Stände; `vorher` null = Datei gab es in der Basis nicht. */
export function vergleiche(vorher, jetzt) {
  if (vorher === null) return { ok: true, text: `neu: ${jetzt} Einträge (Ausgangspunkt)` };
  if (jetzt > vorher) return { ok: false, text: `${vorher} → ${jetzt} (+${jetzt - vorher})` };
  return { ok: true, text: jetzt < vorher ? `${vorher} → ${jetzt} (−${vorher - jetzt}, danke!)` : `${jetzt} (unverändert)` };
}

const git = (...a) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });

function ausBasis(basis, datei, roh = false) {
  try {
    const t = git('show', `${basis}:${datei}`);
    return roh ? t : JSON.parse(t);
  } catch {
    return roh ? '' : null;
  }
}

function main() {
  const basis = process.argv[2] || git('merge-base', 'origin/main', 'HEAD').trim();
  let fehler = false;
  for (const l of LISTEN) {
    let jetzt = existsSync(l.datei) ? JSON.parse(readFileSync(l.datei, 'utf8')) : null;
    if (!jetzt) {
      console.log(`::error title=${l.name}::${l.datei} fehlt`);
      fehler = true;
      continue;
    }
    let vorherJ = ausBasis(basis, l.datei) ?? (l.vorher ? ausBasis(basis, l.vorher) : null);
    if (l.datei === KONFIG_BESTAND && vorherJ) {
      const konfigVorher = ausBasis(basis, KONFIG, true) || ausBasis(basis, 'eslint.config.js', true);
      const konfigJetzt = readFileSync(KONFIG, 'utf8');
      const neu = neueRegeln(vorherJ, jetzt, konfigVorher, konfigJetzt);
      const geaendert = geaenderteRegeln(vorherJ, jetzt, konfigVorher, konfigJetzt);
      const z = jeRegel(jetzt),
        a = jeRegel(vorherJ);
      for (const r of neu) console.log(`${l.name}, neue Regel ${r}: ${z[r]} Einträge (Ausgangspunkt)`);
      for (const r of geaendert) console.log(`${l.name}, Grenze von ${r} geändert: ${a[r]} → ${z[r]} Einträge (neuer Ausgangspunkt)`);
      jetzt = ohneRegeln(jetzt, [...neu, ...geaendert]);
      vorherJ = ohneRegeln(vorherJ, geaendert);
    }
    const v = vergleiche(vorherJ === null ? null : l.zaehle(vorherJ), l.zaehle(jetzt));
    console.log(`${l.name} (${l.datei}): ${v.text}`);
    if (!v.ok) {
      fehler = true;
      let mehr = '';
      if (l.datei === KONFIG_BESTAND) {
        const a = jeRegel(vorherJ),
          b = jeRegel(jetzt);
        mehr =
          ' Mehr bei: ' +
          Object.keys(b)
            .filter((r) => b[r] > (a[r] ?? 0))
            .map((r) => `${r} +${b[r] - (a[r] ?? 0)}`)
            .join(', ') +
          '.';
      }
      console.log(
        `::error title=${l.name} gewachsen (#899)::${l.datei}: ${v.text}.${mehr} Neuer Code muss die Regeln einhalten; Einträge umtragen ja, hinzufügen nein (Entwicklerhandbuch → Stil und Abhängigkeiten).`,
      );
    }
  }
  if (fehler) process.exitCode = 1;
}

if (import.meta.url === `file://${process.argv[1]}`) main();
