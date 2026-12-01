#!/usr/bin/env node
/**
 * Lizenzen überwachen (#1395): Jede geänderte Lizenz und jede Lizenz außerhalb der Liste `.github/lizenzen-erlaubt.json`
 * wird bemerkt, als Issue gemeldet und im Release gekennzeichnet. Das Release selbst hält das nie auf.
 *
 * Geprüft werden die Bestandteile im Image (Einsatz „Betrieb“), nicht die Werkzeuge für Entwicklung und Test:
 * - **geändert:** andere Lizenz als im vorigen Release (bzw. als die Stückliste des Releases, wöchentlich neu gelesen).
 * - **nicht auf der Liste**, **ohne erkannte Lizenz** oder **gesperrt**.
 * - **eigenständig, aber nicht vermerkt:** Lizenz der Gruppe „eigenständig“ bei einem Bestandteil, der nicht als
 *   eigenständiges Alpine-Paket in der Liste steht (z. B. ein npm-Paket im Code von Ablago).
 * Eine Ausnahme je Bestandteil gilt nur für genau den Lizenzausdruck, der dort steht.
 *
 * Aufrufe:
 *   lizenzen.mjs --melden <befunde.json> --tag v1.2.3 [--repo motom001/dms] > issues.json
 *        legt je Bestandteil ein Issue an oder kommentiert das offene (gh api); Ausgabe {"<art> <name>": nummer}
 *   lizenzen.mjs --woche --csv <release.csv> --stand <ordner mit *.spdx.json> --tag v1.2.3 --aus <ordner>
 *        wöchentliche Neuprüfung des letzten Releases: liest die Stücklisten neu und schreibt befunde.json
 *   lizenzen.mjs --block <befunde.json> --tag v1.2.3 [--issues issues.json] [--text release.md]
 *        Kennzeichnung für den Release-Text; mit --text: den Block in diesem Text ersetzen und den ganzen Text ausgeben
 *
 * Tests: node --test .github/werkzeuge/lizenzen.test.mjs
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { REPO, ausCsv, ausSpdx, imBetrieb } from './bestandteile.mjs';

export const LISTE = '.github/lizenzen-erlaubt.json';
/** Marken um die Kennzeichnung im Release-Text: Die wöchentliche Neuprüfung ersetzt, was dazwischen steht. */
export const MARKE_AN = '<!-- lizenzpruefung -->';
export const MARKE_AUS = '<!-- /lizenzpruefung -->';
/** Labels der Issues: Art und Zielgruppen (Betriebe brauchen geprüfte Lizenzen). */
export const LABELS = ['bug', 'Kleinbetrieb', 'Mittelstand'];

export const GRUENDE = {
  geaendert: 'Lizenz geändert',
  'nicht-auf-liste': 'Lizenz nicht auf der Liste',
  ohne: 'keine Lizenz erkannt',
  gesperrt: 'Lizenz gesperrt',
  eigenstaendig: 'nur als eigenständiges Paket erlaubt, hier nicht vermerkt',
  ausnahme: 'Lizenz anders als in der Ausnahme',
};

/** Arten von Bestandteilen, die als eigenständiges Alpine-Paket gelten können. */
const ALPINE = new Set(['Alpine-Paket', 'Schrift (Alpine)']);
const RANG = { erlaubt: 0, eigenstaendig: 1, 'nicht-auf-liste': 2, gesperrt: 3 };

const passt = (muster, id) => (muster.endsWith('*') ? id.startsWith(muster.slice(0, -1)) : muster === id);

/** Einteilung einer einzelnen Kennung nach der Liste. „X WITH Ausnahme“ zählt wie X. */
export function kennungKlasse(id, liste) {
  const kern = id.replace(/\s+WITH\s+.*$/, '').trim();
  if ((liste.gesperrt ?? []).some((m) => passt(m, kern))) return 'gesperrt';
  if ((liste.erlaubt ?? []).includes(kern)) return 'erlaubt';
  if ((liste.eigenstaendig?.lizenzen ?? []).includes(kern)) return 'eigenstaendig';
  return 'nicht-auf-liste';
}

/**
 * Einteilung eines Lizenzausdrucks: Bei „A OR B“ zählt die günstigste Wahl, bei „A AND B“ die strengste Kennung. Mit
 * Klammern wird nicht aufgelöst – dann gilt vorsichtig alles als „AND“. Leer: 'ohne'.
 */
export function ausdruckKlasse(text, liste) {
  const t = (text ?? '').trim();
  if (!t) return 'ohne';
  const strengste = (ids) => ids.map((id) => kennungKlasse(id, liste)).reduce((a, b) => (RANG[b] > RANG[a] ? b : a), 'erlaubt');
  const und = (s) =>
    s
      .split(/\s+AND\s+/)
      .map((x) => x.trim())
      .filter(Boolean);
  if (/[()]/.test(t)) return strengste(und(t.replace(/[()]/g, ' ').replace(/\s+OR\s+/g, ' AND ')));
  return t
    .split(/\s+OR\s+/)
    .map((alt) => strengste(und(alt)))
    .reduce((a, b) => (RANG[b] < RANG[a] ? b : a));
}

const schluessel = (b) => `${b.art} ${b.name}`;

/** Gründe gegen einen Bestandteil nach der Liste (ohne den Vergleich mit der Vorversion); leer = geprüft. */
export function gruendeNachListe(b, liste) {
  const ausnahme = liste.ausnahmen?.[b.name];
  if (ausnahme) return ausnahme.lizenz === b.lizenz ? [] : ['ausnahme'];
  const k = ausdruckKlasse(b.lizenz, liste);
  if (k === 'erlaubt') return [];
  if (k === 'eigenstaendig') return ALPINE.has(b.art) && liste.eigenstaendig?.pakete?.[b.name] ? [] : ['eigenstaendig'];
  return [k];
}

/**
 * Befunde je Bestandteil im Image: `{art, name, version, lizenz, vorher?, gruende}`. `geaendert` kommt aus dem Vergleich
 * (`vergleiche(alt, neu).lizenz` aus bestandteile.mjs oder die wöchentliche Neuprüfung), nach Art und Name.
 */
export function pruefen(bestandteile, liste, geaendert = []) {
  const vorher = new Map(geaendert.map((g) => [schluessel(g), g.vorher]));
  const befunde = new Map();
  for (const b of bestandteile.filter(imBetrieb)) {
    const k = schluessel(b);
    const gruende = gruendeNachListe(b, liste);
    if (vorher.has(k)) gruende.unshift('geaendert');
    if (!gruende.length) continue;
    const e = befunde.get(k);
    if (e) {
      e.version = [...new Set([...e.version.split(', '), b.version])].sort().join(', ');
      for (const g of gruende) if (!e.gruende.includes(g)) e.gruende.push(g);
    } else
      befunde.set(k, {
        art: b.art,
        name: b.name,
        version: b.version,
        lizenz: b.lizenz,
        ...(vorher.has(k) ? { vorher: vorher.get(k) } : {}),
        varianten: b.varianten ?? [],
        architekturen: b.architekturen ?? [],
        gruende,
      });
  }
  return [...befunde.values()].sort((a, b) => schluessel(a).localeCompare(schluessel(b)));
}

/** Spalte „Prüfstatus“ der CSV: nur für Bestandteile im Image. */
export function pruefstatus(b, befunde, issues = {}) {
  if (!imBetrieb(b)) return '';
  if (!befunde.some((f) => f.art === b.art && f.name === b.name)) return 'geprüft';
  const nr = issues[schluessel(b)];
  return nr ? `nicht geprüft (#${nr})` : 'nicht geprüft';
}

const zelle = (s) =>
  String(s ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\|/g, '\\|');
/** Paketnamen immer als Code: „@scope/name“ wäre sonst eine Erwähnung auf GitHub. */
const code = (s) => `\`${String(s ?? '').replace(/`/g, "'")}\``;

/** Kennzeichnung für den Release-Text, ganz oben im Abschnitt „Bestandteile und Lizenzen“, zwischen den Marken. */
export function block(befunde, { tag, issues = {}, datum = '' }) {
  const listeUrl = `https://github.com/${REPO}/blob/${tag}/${LISTE}`;
  const zeilen = [MARKE_AN];
  if (!befunde.length) {
    zeilen.push(`**Alle Lizenzen geprüft** – gegen die [Liste der erlaubten Lizenzen](${listeUrl}) dieser Version.`);
  } else {
    zeilen.push(
      `> [!WARNING]`,
      `> **Lizenz noch nicht geprüft:** ${befunde.length === 1 ? 'ein Bestandteil weicht' : `${befunde.length} Bestandteile weichen`} von der [Liste der erlaubten Lizenzen](${listeUrl}) oder von der Vorversion ab. Das Release ist trotzdem erschienen; geprüft wird im genannten Issue.`,
      '',
      '| Bestandteil | Version | Lizenz | Grund | Issue |',
      '|---|---|---|---|---|',
      ...befunde.map((f) => {
        const nr = issues[schluessel(f)];
        const lizenz = f.vorher !== undefined ? `${zelle(f.vorher) || '–'} → ${zelle(f.lizenz) || '–'}` : zelle(f.lizenz) || '–';
        return `| ${zelle(code(f.name))} (${zelle(f.art)}) | ${zelle(f.version)} | ${lizenz} | ${f.gruende.map((g) => GRUENDE[g] ?? g).join('; ')} | ${nr ? `#${nr}` : '–'} |`;
      }),
    );
  }
  if (datum) zeilen.push('', `<sub>Zuletzt geprüft: ${datum}</sub>`);
  zeilen.push(MARKE_AUS);
  return zeilen.join('\n');
}

/** Block im Release-Text ersetzen; ohne Marken direkt unter „## Bestandteile und Lizenzen“ einfügen, sonst null. */
export function blockErsetzen(text, neu) {
  const an = text.indexOf(MARKE_AN);
  const aus = text.indexOf(MARKE_AUS);
  if (an >= 0 && aus > an) return text.slice(0, an) + neu + text.slice(aus + MARKE_AUS.length);
  const kopf = /^## Bestandteile und Lizenzen[ \t]*\r?\n/m.exec(text);
  if (!kopf) return null;
  const nach = kopf.index + kopf[0].length;
  return `${text.slice(0, nach)}\n${neu}\n${text.slice(nach)}`;
}

/** Titel und Text eines Issues bzw. Kommentars zu einem Befund. */
export function issueTitel(f) {
  return `Lizenz prüfen: ${code(f.name)} (${f.art})`;
}
/** Kennung eines Befunds in Issue und Kommentar: Gleiche Kennung = nichts Neues, kein weiterer Kommentar. */
export function kennung(f, tag) {
  const k = [tag, f.vorher ?? '', f.lizenz, f.gruende.join(',')].join('|').replace(/--/g, '- -');
  return `<!-- lizenzbefund: ${k} -->`;
}
export function issueText(f, tag) {
  const lizenz = f.vorher !== undefined ? `${f.vorher || '–'} → ${f.lizenz || '–'}` : f.lizenz || '–';
  return [
    `Die Lizenzprüfung (#1395) meldet für **${tag}**:`,
    '',
    `- **Bestandteil:** ${code(f.name)} (${f.art}), Version ${f.version}`,
    `- **Lizenz:** ${lizenz}`,
    `- **Grund:** ${f.gruende.map((g) => GRUENDE[g] ?? g).join('; ')}`,
    `- **Variante, Architektur:** ${[f.varianten.join(' '), f.architekturen.join(' ')].filter(Boolean).join(' · ') || '–'}`,
    '',
    `Prüfen und bestätigen: Lizenz in \`${LISTE}\` aufnehmen oder eine Ausnahme mit Grund eintragen, dann dieses Issue mit Verweis auf den Pull Request schließen. Ab dem nächsten Release ist die Kennzeichnung weg. Das ist eine Grundsatzentscheidung des Projekts und keine rechtliche Bewertung.`,
    '',
    kennung(f, tag),
  ].join('\n');
}

/** Offene Issues mit einem dieser Titel: {titel: nummer} (Seiten zu je 100, höchstens 10). */
function offeneIssues(gh, repo, titel) {
  const gesucht = new Set(titel);
  const gefunden = {};
  for (let seite = 1; seite <= 10; seite++) {
    const liste = JSON.parse(gh(['api', `repos/${repo}/issues?state=open&per_page=100&page=${seite}`]));
    for (const i of liste) if (!i.pull_request && gesucht.has(i.title)) gefunden[i.title] ??= i.number;
    if (liste.length < 100) break;
  }
  return gefunden;
}

/** Letzte Kennung eines Befunds in Text und Kommentaren eines Issues (Kommentare: Seiten zu je 100, höchstens 10). */
function letzteKennung(gh, repo, nr) {
  const texte = [JSON.parse(gh(['api', `repos/${repo}/issues/${nr}`])).body ?? ''];
  for (let seite = 1; seite <= 10; seite++) {
    const liste = JSON.parse(gh(['api', `repos/${repo}/issues/${nr}/comments?per_page=100&page=${seite}`]));
    texte.push(...liste.map((c) => c.body ?? ''));
    if (liste.length < 100) break;
  }
  const alle = texte.join('\n').match(/<!-- lizenzbefund: .*? -->/g);
  return alle ? alle[alle.length - 1] : null;
}

/**
 * Je Befund ein Issue anlegen oder das offene mit demselben Titel kommentieren – nur, wenn sich Tag, Lizenz oder Grund
 * seit der letzten Meldung geändert haben (sonst käme jede Woche derselbe Kommentar). `gh(args, eingabe)` ruft die GitHub-CLI
 * (im Test ersetzt). Liefert {"<art> <name>": nummer}; ein Fehler bei einem Befund hält die übrigen nicht auf.
 */
export function melden(befunde, { tag, repo = REPO, gh = ghAufruf, warnen = console.error }) {
  if (!befunde.length) return {};
  const offen = offeneIssues(gh, repo, befunde.map(issueTitel));
  const issues = {};
  for (const f of befunde) {
    const titel = issueTitel(f);
    const text = `${issueText(f, tag)}\n\n---\n_Automatisch gemeldet vom Workflow._`;
    try {
      if (offen[titel]) {
        if (letzteKennung(gh, repo, offen[titel]) !== kennung(f, tag))
          gh(['api', `repos/${repo}/issues/${offen[titel]}/comments`, '--input', '-'], JSON.stringify({ body: text }));
        issues[schluessel(f)] = offen[titel];
      } else {
        const neu = JSON.parse(
          gh(['api', `repos/${repo}/issues`, '--input', '-'], JSON.stringify({ title: titel, body: text, labels: LABELS })),
        );
        issues[schluessel(f)] = neu.number;
      }
    } catch (e) {
      warnen(`::warning title=Lizenzen::Issue zu ${f.name} ließ sich nicht melden: ${e.message}`);
    }
  }
  return issues;
}

function ghAufruf(args, eingabe) {
  return execFileSync('gh', args, { encoding: 'utf8', input: eingabe, stdio: ['pipe', 'pipe', 'inherit'] });
}

/**
 * Wöchentliche Neuprüfung (#1395): die Stücklisten des letzten Releases neu gelesen (Trivy heute) gegen die CSV des
 * Releases. Geänderte Lizenz = gleicher Bestandteil in gleicher Version, aber anders erkannt. Danach alle Bestandteile
 * mit der heute erkannten Lizenz gegen die Liste.
 */
export function woche(csvZeilen, neuGelesen, liste) {
  const heute = new Map();
  for (const b of neuGelesen) heute.set(`${b.art}\u0000${b.name}\u0000${b.version}`, b.lizenz);
  const geaendert = [];
  const aktuell = csvZeilen.map((b) => {
    const k = `${b.art}\u0000${b.name}\u0000${b.version}`;
    if (!heute.has(k) || heute.get(k) === b.lizenz) return b;
    geaendert.push({ art: b.art, name: b.name, vorher: b.lizenz, jetzt: heute.get(k) });
    return { ...b, lizenz: heute.get(k) };
  });
  return pruefen(aktuell, liste, geaendert);
}

function argumente(argv) {
  const a = {};
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) continue;
    const n = argv[i + 1];
    a[argv[i].slice(2)] = n && !n.startsWith('--') ? (i++, n) : true;
  }
  return a;
}

export const listeLesen = (pfad = LISTE) => JSON.parse(readFileSync(pfad, 'utf8'));

export function main(argv) {
  const a = argumente(argv);
  if (a.melden) {
    const befunde = JSON.parse(readFileSync(a.melden, 'utf8'));
    process.stdout.write(`${JSON.stringify(melden(befunde, { tag: a.tag, repo: a.repo || REPO }))}\n`);
    return 0;
  }
  if (a.woche) {
    const csvZeilen = ausCsv(readFileSync(a.csv, 'utf8'));
    if (!csvZeilen) throw new Error(`${a.csv}: unbekannte Spalten`);
    const neu = [];
    for (const datei of readdirSync(a.stand).filter((d) => d.endsWith('.spdx.json'))) {
      const [, variante, arch] = /^(.+)-(amd64|arm64)\.spdx\.json$/.exec(datei) ?? [];
      if (!variante) continue;
      neu.push(...ausSpdx(JSON.parse(readFileSync(join(a.stand, datei), 'utf8')), { variante, arch }));
    }
    const befunde = woche(csvZeilen, neu, listeLesen());
    mkdirSync(a.aus, { recursive: true });
    writeFileSync(join(a.aus, 'befunde.json'), `${JSON.stringify(befunde, null, 1)}\n`);
    console.log(`${befunde.length} Befunde (${neu.length} Pakete neu gelesen).`);
    return 0;
  }
  if (a.block) {
    const befunde = JSON.parse(readFileSync(a.block, 'utf8'));
    const issues = a.issues ? JSON.parse(readFileSync(a.issues, 'utf8') || '{}') : {};
    const neu = block(befunde, { tag: a.tag, issues, datum: a.datum === true ? '' : (a.datum ?? '') });
    if (!a.text) {
      process.stdout.write(`${neu}\n`);
      return 0;
    }
    const ersetzt = blockErsetzen(readFileSync(a.text, 'utf8'), neu);
    if (ersetzt === null) {
      console.error(`::warning title=Lizenzen::Kein Abschnitt „Bestandteile und Lizenzen“ im Release-Text von ${a.tag}.`);
      return 1;
    }
    process.stdout.write(ersetzt);
    return 0;
  }
  console.error('Aufruf: siehe Kopf von lizenzen.mjs');
  return 2;
}

if (import.meta.url === `file://${process.argv[1]}`) process.exitCode = main(process.argv.slice(2));
