#!/usr/bin/env node
/**
 * Lint mit Bestand (#899, seit #1844 mit OXLint): startet OXLint (Einstellung oxlint.config.ts) und zieht den Bestand
 * aus lint-bestand.json ab – so meldet sich nur, was neu dazukommt. OXLint selbst kennt keinen Bestand.
 *
 *   node .github/werkzeuge/lint.mjs                  Fehler (npm run lint, CI-Job „stil“)
 *   node .github/werkzeuge/lint.mjs --hinweise       dazu die Hinweise, z. B. Komplexität über 15 (npm run lint:hinweise)
 *   node .github/werkzeuge/lint.mjs --github         Meldungen als Anmerkungen für GitHub Actions
 *   node .github/werkzeuge/lint.mjs --umtragen       Bestand neu schreiben (nach einem Umzug, npm run lint:umtragen)
 *   node .github/werkzeuge/lint.mjs --aufraeumen     Einträge ohne Fund streichen; neue kommen nie dazu
 *   node .github/werkzeuge/lint.mjs <dateien …>      nur diese Dateien (Hinweise zu einem Pull Request)
 *
 * Der Bestand (`{ datei: { regel: { count } } }`, dasselbe Format wie vorher eslint-suppressions.json) wirkt je Datei
 * und Regel: Sind es höchstens so viele Funde wie eingetragen, meldet sich keiner; sind es mehr, melden sich alle –
 * welcher davon neu ist, weiß niemand. Stehen im Bestand mehr Einträge als Funde, ist das ein Fehler (#1754): Der Pull
 * Request, der sie überflüssig macht, räumt sie mit `npm run lint:aufraeumen` ab. Nur Fehler kommen in den Bestand,
 * Hinweise nie. Dass die Summe nie steigt, prüft ausnahmen-zaehlen.mjs.
 *
 * Zwei Schwellen für die Komplexität: Eine Regel hat nur eine Stufe. `complexity` steht in oxlint.config.ts auf 15;
 * hier wird jeder Fund zum Hinweis (`ablago/komplexitaet-hinweis`, wie vorher als eigene Regel) und einer über 20
 * zusätzlich zum Fehler (`complexity`).
 *
 * Regelnamen wie in ESLint: `eslint(complexity)` heißt `complexity`, `typescript(no-explicit-any)` heißt
 * `@typescript-eslint/no-explicit-any`, `react-hooks(exhaustive-deps)` heißt `react-hooks/exhaustive-deps`. Meldungen
 * ohne Regel (Syntaxfehler, unnötige Ausnahme im Code) heißen `oxlint` und kommen nie in den Bestand.
 *
 * Tests: node --test .github/werkzeuge/lint.test.mjs
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

export const BESTAND_DATEI = 'lint-bestand.json';
export const KONFIG = 'oxlint.config.ts';
/** Was gelintet wird; was darin keine Regel hat (oxlint.config.ts), meldet nichts. */
export const ORTE = ['server', 'web', 'shared', '.github/werkzeuge', '.dependency-cruiser.cjs'];
export const KOMPLEXITAET = { fehler: 20, hinweis: 'ablago/komplexitaet-hinweis' };

/** Regelname wie in ESLint aus dem Code einer Meldung von OXLint. */
export function regelName(code) {
  const m = /^([\w@/-]+)\((.+)\)$/.exec(code ?? '');
  if (!m) return 'oxlint';
  const [, plugin, regel] = m;
  if (plugin === 'eslint') return regel;
  if (plugin === 'typescript') return `@typescript-eslint/${regel}`;
  return `${plugin}/${regel}`;
}

/** Meldungen von OXLint (JSON) in eine einfache Liste: Datei, Zeile, Spalte, Regel, Stufe, Text. */
export function meldungen(json) {
  return json.diagnostics.flatMap((d) => {
    const ort = d.labels?.[0]?.span ?? {};
    const m = { datei: d.filename, zeile: ort.line ?? 1, spalte: ort.column ?? 1, text: d.message };
    const regel = regelName(d.code);
    if (regel !== 'complexity') return [{ ...m, regel, stufe: d.severity === 'error' ? 'error' : 'warning' }];
    // Jeder Fund ab 15 ist ein Hinweis (der nie im Bestand steht); über 20 zusätzlich ein Fehler.
    const zahl = Number(/complexity of (\d+)/.exec(d.message)?.[1] ?? Infinity);
    const hinweis = { ...m, regel: KOMPLEXITAET.hinweis, stufe: 'warning' };
    return zahl > KOMPLEXITAET.fehler ? [{ ...m, regel, stufe: 'error' }, hinweis] : [hinweis];
  });
}

/** Fehler je Datei und Regel gezählt – im Format des Bestands. */
export function zaehle(liste) {
  const z = {};
  for (const m of liste) {
    if (m.stufe !== 'error' || m.regel === 'oxlint') continue;
    const r = ((z[m.datei] ??= {})[m.regel] ??= { count: 0 });
    r.count++;
  }
  return sortiert(z);
}

/** Bestand mit sortierten Dateien und Regeln (stabile Unterschiede im Pull Request). */
export function sortiert(bestand) {
  return Object.fromEntries(
    Object.keys(bestand)
      .sort()
      .filter((d) => Object.keys(bestand[d]).length)
      .map((d) => [
        d,
        Object.fromEntries(
          Object.keys(bestand[d])
            .sort()
            .map((r) => [r, bestand[d][r]]),
        ),
      ]),
  );
}

/**
 * Was übrig bleibt: `offen` sind die Meldungen, die sich melden (Fehler über dem Bestand, alle Hinweise), `ueberzaehlig`
 * die Einträge im Bestand, die mehr Funde erlauben, als es gibt. `dateien`: nur diese prüfen (sonst alle).
 */
export function abgleichen(liste, bestand, dateien = null) {
  const gefunden = zaehle(liste);
  const offen = liste.filter(
    (m) =>
      m.stufe !== 'error' || (gefunden[m.datei]?.[m.regel]?.count ?? 0) > (bestand[m.datei]?.[m.regel]?.count ?? 0) || m.regel === 'oxlint',
  );
  const ueberzaehlig = [];
  for (const [datei, regeln] of Object.entries(bestand)) {
    if (dateien && !dateien.has(datei)) continue;
    for (const [regel, { count }] of Object.entries(regeln)) {
      const n = gefunden[datei]?.[regel]?.count ?? 0;
      if (n < count) ueberzaehlig.push({ datei, regel, bestand: count, gefunden: n });
    }
  }
  return { offen, ueberzaehlig };
}

/** Bestand aufräumen: Einträge auf die Zahl der Funde senken, nie erhöhen; ohne Fund fällt der Eintrag weg. */
export function aufraeumen(bestand, gefunden) {
  const neu = {};
  for (const [datei, regeln] of Object.entries(bestand)) {
    for (const [regel, { count }] of Object.entries(regeln)) {
      const n = Math.min(count, gefunden[datei]?.[regel]?.count ?? 0);
      if (n > 0) (neu[datei] ??= {})[regel] = { count: n };
    }
  }
  return sortiert(neu);
}

const ersetze = (s) => String(s).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');

/** Eine Meldung als Zeile: für Menschen oder als Anmerkung für GitHub Actions. */
export function zeile(m, github) {
  if (github) return `::${m.stufe} file=${m.datei},line=${m.zeile},col=${m.spalte},title=${m.regel}::${ersetze(m.text)}`;
  return `${m.datei}:${m.zeile}:${m.spalte}  ${m.stufe === 'error' ? 'Fehler ' : 'Hinweis'}  ${m.regel}  ${m.text}`;
}

function oxlint(pfade) {
  const args = ['-c', KONFIG, '--format', 'json', ...pfade];
  let aus;
  try {
    aus = execFileSync('node_modules/.bin/oxlint', args, {
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'inherit'],
    });
  } catch (e) {
    // OXLint endet mit 1, sobald es etwas findet – die Ausgabe ist trotzdem vollständig.
    aus = e.stdout;
  }
  try {
    return JSON.parse(aus);
  } catch {
    console.error(`OXLint lieferte keine lesbare Ausgabe:\n${String(aus).slice(0, 2000)}`);
    process.exit(2);
  }
}

const schreibe = (bestand) => writeFileSync(BESTAND_DATEI, `${JSON.stringify(bestand, null, 2)}\n`);

function main(argv) {
  const schalter = new Set(argv.filter((a) => a.startsWith('--')));
  const dateien = argv.filter((a) => !a.startsWith('--'));
  const github = schalter.has('--github');
  const liste = meldungen(oxlint(dateien.length ? dateien : ORTE));
  const bestand = existsSync(BESTAND_DATEI) ? JSON.parse(readFileSync(BESTAND_DATEI, 'utf8')) : {};

  if (schalter.has('--umtragen')) {
    const neu = zaehle(liste);
    schreibe(neu);
    console.log(`${BESTAND_DATEI} neu geschrieben. Bitte mit einchecken; die Summe darf nicht steigen (npm run lint:zaehlen).`);
    return;
  }
  if (schalter.has('--aufraeumen')) {
    schreibe(aufraeumen(bestand, zaehle(liste)));
    console.log(`${BESTAND_DATEI} aufgeräumt. Bitte mit einchecken.`);
    return;
  }

  const { offen, ueberzaehlig } = abgleichen(liste, bestand, dateien.length ? new Set(dateien) : null);
  const zeigen = schalter.has('--hinweise') ? offen : offen.filter((m) => m.stufe === 'error');
  for (const m of zeigen) console.log(zeile(m, github));
  // Mit einzelnen Dateien (Hinweise zu einem Pull Request) zählen übrige Einträge nicht – der volle Lauf meldet sie.
  const uebrig = dateien.length ? [] : ueberzaehlig;
  for (const u of uebrig) {
    const text = `Bestand erlaubt ${u.bestand}× ${u.regel}, es gibt ${u.gefunden}. Bitte \`npm run lint:aufraeumen\` ausführen und mit einchecken (#1754).`;
    console.log(
      github
        ? `::error file=${BESTAND_DATEI},title=Bestand ohne Fund (${u.datei})::${ersetze(text)}`
        : `${BESTAND_DATEI}  ${u.datei}  ${text}`,
    );
  }
  const fehler = offen.filter((m) => m.stufe === 'error').length;
  const hinweise = offen.length - fehler;
  console.log(
    `OXLint: ${fehler} Fehler, ${hinweise} Hinweise${schalter.has('--hinweise') ? '' : ' (zeigt npm run lint:hinweise)'}` +
      `${uebrig.length ? `, ${uebrig.length} Einträge im Bestand ohne Fund` : ''}.`,
  );
  if (fehler || uebrig.length) process.exitCode = 1;
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
