#!/usr/bin/env node
/**
 * :stabil erst nach Freigabe (#2569), aufgerufen vom Workflow „:stabil befördern“ (GH_TOKEN, GH_REPO):
 *
 *   stabil-freigabe.mjs auswahl <bisher> <liste.tsv>  Welche Version darf jetzt :stabil werden? Steht auf stdout, sonst
 *                                                     nichts; Gründe auf stderr. Legt den Vorschlag an, wertet die Antwort
 *                                                     aus und schreibt „laeuft=ja“ nach GITHUB_OUTPUT, solange einer offen ist.
 *   stabil-freigabe.mjs befoerdert <version>          :stabil zeigt auf die Version: Vorschlag schließen.
 *   stabil-freigabe.mjs gescheitert <version>         Eine Prüfung beim Befördern schlug fehl: im Vorschlag sagen.
 *
 * Ablauf: 7 Tage nach einem Release ohne schweren Fehler (stabil-auswahl.sh, FEHLER) entsteht ein Issue für den
 * Maintainer. „1“ gibt frei, „2“ mit Grund lehnt für immer ab. Ohne Antwort ist die Version nach weiteren 7 Tagen
 * freigegeben, außer es kam ein schwerer Fehler dazu. Es ist immer nur ein Vorschlag offen.
 *
 * Es zählen nur Kommentare des Eigentümers des Repositorys. Den Stand liest jeder Lauf neu aus den Issues, gespeichert
 * wird nichts: Ein geschlossener Vorschlag heißt, dass über die Version entschieden ist.
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const TAG = 86_400_000;
const FRIST = 7;
/** Bis hierhin gilt die alte Regel: nach 72 Stunden ohne Nachfrage. Entfällt, sobald :stabil darüber steht. */
const AB = '0.358.0';
const ALTE_RUHEZEIT = 72 * 3600;
const TITEL = /^:stabil: Ablago (\d+\.\d+\.\d+) freigeben\?$/;
const FUSS = '<sub>Diese Nachricht kommt automatisch. Regel: Entwicklerhandbuch → Release → Freigabe von :stabil.</sub>';

const teile = (v) => v.split('.').map(Number);
export const vergleiche = (a, b) => teile(a).reduce((r, t, i) => r || t - teile(b)[i], 0);

/** Eigener Text eines Kommentars, ohne zitierte Zeilen (Antwort per E-Mail). */
const eigenes = (text) =>
  text
    .split(/\r?\n/)
    .filter((z) => !z.trim().startsWith('>'))
    .join('\n')
    .trim();

/**
 * Was der Maintainer entschieden hat: { art: 'keine' | 'frei' | 'ablehnen' | 'grundfehlt' | 'freigeben', grund }.
 * „1“ muss allein in der ersten Zeile stehen, damit „1 Frage noch“ nichts freigibt. Der Grund zur „2“ steht dahinter,
 * darunter oder im nächsten Kommentar. Jeder andere Text hält die Frist an („frei“).
 */
export function entscheidung(texte) {
  let stand = { art: 'keine' };
  for (const roh of texte) {
    const text = eigenes(roh);
    if (!text) continue;
    const [erste, ...rest] = text.split('\n');
    const zwei = /^2(?![\p{L}\p{N}]|[.,]\d)[\s.:,;)–-]*(.*)$/u.exec(erste.replace(/[*_`]/g, '').trim());
    if (/^1[.)!]?$/.test(erste.replace(/[*_`]/g, '').trim())) stand = { art: 'freigeben' };
    else if (zwei) {
      const grund = [zwei[1], ...rest].join('\n').trim();
      stand = grund ? { art: 'ablehnen', grund } : { art: 'grundfehlt' };
    } else if (stand.art === 'grundfehlt') stand = { art: 'ablehnen', grund: text };
    else if (stand.art !== 'ablehnen') stand = { art: 'frei' };
  }
  return stand;
}

/** Ein Grund als eine Zeile, gekürzt und ohne jemanden anzuschreiben. */
const kurz = (grund) => {
  const zeile = grund.replace(/\s+/g, ' ').replaceAll('@', '@\u200b');
  return zeile.length > 300 ? `${zeile.slice(0, 299)}…` : zeile;
};

/** Die fett gesetzten Überschriften einer Release-Notiz, ohne Issue-Nummern (sonst verweist GitHub in jedem Issue hierher). */
export const stichworte = (notiz) => [...notiz.matchAll(/^- \*\*(.+?)\*\*/gm)].map((t) => t[1]);

/**
 * `api(methode, pfad, daten)` spricht mit GitHub, `pruefen(zeilen, ausgenommen, ruhezeit)` ruft stabil-auswahl.sh auf und
 * liefert { version, gruende }, `notiz(version)` den Text der Release-Notiz. Der Test stellt alle drei nach.
 */
export function freigabe({ api, pruefen, notiz, repo, jetzt = Date.now(), melden = console.error }) {
  const maintainer = repo.split('/')[0];
  const seite = (v) => `[${v}](https://github.com/${repo}/releases/tag/v${v})`;
  const datum = (zeit) =>
    new Date(zeit).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Berlin' });
  const alle = async (pfad) => {
    const liste = [];
    for (let nr = 1; ; nr++) {
      const teil = await api('GET', `${pfad}${pfad.includes('?') ? '&' : '?'}per_page=100&page=${nr}`);
      liste.push(...teil);
      if (teil.length < 100) return liste;
    }
  };
  /** Alle Vorschläge, offen und geschlossen. Nur eigene: Ein gleich benanntes Issue von anderen zählt nicht. */
  const vorschlaege = async () =>
    (await alle('issues?state=all&creator=github-actions%5Bbot%5D'))
      .filter((i) => !i.pull_request && TITEL.test(i.title))
      .map((i) => ({ nr: i.number, version: TITEL.exec(i.title)[1], offen: i.state === 'open', angelegt: Date.parse(i.created_at) }));
  const kommentare = (nr) => alle(`issues/${nr}/comments`);
  const antwort = (liste) => entscheidung(liste.filter((k) => k.user.login === maintainer).map((k) => k.body));
  const schreiben = (nr, text) => api('POST', `issues/${nr}/comments`, { body: `${text}\n\n${FUSS}` });
  /** Hinweis, der je Marke nur einmal kommt; der Lauf prüft täglich. */
  const einmal = async (nr, liste, marke, text) => {
    const zeichen = `<!-- ablago-stabil-${marke} -->`;
    if (!liste.some((k) => k.user.type === 'Bot' && k.body.includes(zeichen))) await schreiben(nr, `${text}\n\n${zeichen}`);
  };
  const schliessen = async (nr, grund, text) => {
    await schreiben(nr, text);
    await api('PATCH', `issues/${nr}`, { state: 'closed', state_reason: grund });
  };

  const anlegen = async (version, bisher, versionen, entschieden) => {
    const neu = versionen.filter((v) => vergleiche(v, version) <= 0).sort((a, b) => vergleiche(b, a));
    const aenderungen = neu.map((v) => [`- ${seite(v)}`, ...stichworte(notiz(v)).map((s) => `  - ${s}`)].join('\n'));
    const abgelehnt = [];
    for (const v of entschieden) {
      const { art, grund } = antwort(await kommentare(v.nr));
      if (art === 'ablehnen') abgelehnt.push(`- ${v.version} (#${v.nr}): ${kurz(grund)}`);
    }
    const body = [
      `Ablago ${seite(version)} ist seit mindestens ${FRIST} Tagen veröffentlicht, und es ist kein schwerer Fehler dagegen gemeldet. Soll die Version für alle mit \`:stabil\` kommen?`,
      `**Antworte mit einer Zahl:**\n\n- **1** – Ja, freigeben. Nach den letzten Prüfungen wandert \`:stabil\` gleich weiter.\n- **2** und dein Grund – Nein. Diese Version wird nie \`:stabil\`, der Grund bleibt hier stehen. Vorgeschlagen wird dann die nächste passende Version.`,
      `**Ohne Antwort** wird sie ab dem ${datum(jetzt + FRIST * TAG)} von selbst stabil. Kommt vorher ein schwerer Fehler dazu oder schreibst du etwas anderes, passiert das nicht.`,
      ...(abgelehnt.length
        ? [`**Zuvor abgelehnt.** Was dort der Grund war, kann auch in dieser Version stecken:\n\n${abgelehnt.join('\n')}`]
        : []),
      `<details><summary>Was seit ${bisher || 'der letzten stabilen Version'} dazugekommen ist</summary>\n\n${aenderungen.join('\n')}\n\n</details>`,
      FUSS,
    ].join('\n\n');
    const { number } = await api('POST', 'issues', {
      title: `:stabil: Ablago ${version} freigeben?`,
      // Obergrenze von GitHub: 65.536 Zeichen; die Antworten stehen am Anfang.
      body: body.length > 60_000 ? `${body.slice(0, 60_000)}\n\n…` : body,
      labels: ['manuelle Zuarbeit'],
      assignees: [maintainer],
    });
    // Ohne den Status ginge es auch; er zeigt nur, dass jemand dran ist.
    await api('PATCH', `issues/${number}`, { status: 'In review' }).catch((f) => melden(`::warning::Status von #${number}: ${f.message}`));
    melden(`${version}: Vorschlag #${number} angelegt`);
  };

  return {
    /** Liefert { version, laeuft }: die freigegebene Version (oder null) und ob ein Vorschlag offen ist. */
    async auswahl(bisher, zeilen) {
      const versionen = zeilen.map((z) => z.split('\t')[0].replace(/^v/, '')).filter((v) => /^\d+\.\d+\.\d+$/.test(v));
      const neue = versionen.filter((v) => vergleiche(v, AB) >= 0);
      if (neue.length < versionen.length) {
        const alt = pruefen(zeilen, neue, ALTE_RUHEZEIT);
        if (alt.version) return { version: alt.version, laeuft: false };
        alt.gruende.forEach((g) => melden(g));
      }
      const uebergang = versionen.filter((v) => !neue.includes(v));

      const bekannt = await vorschlaege();
      for (const v of bekannt.filter((b) => b.offen && bisher && vergleiche(b.version, bisher) <= 0))
        await schliessen(
          v.nr,
          v.version === bisher ? 'completed' : 'not_planned',
          v.version === bisher ? `\`:stabil\` zeigt auf ${bisher}.` : `Überholt: \`:stabil\` steht schon auf ${bisher}.`,
        );
      const aktuell = bekannt.filter((b) => !bisher || vergleiche(b.version, bisher) > 0).sort((a, b) => vergleiche(b.version, a.version));
      const entschieden = aktuell.filter((b) => !b.offen);
      const offen = aktuell.find((b) => b.offen);
      const raus = [...uebergang, ...entschieden.map((b) => b.version)];
      entschieden.forEach((b) => melden(`${b.version}: schon entschieden (#${b.nr})`));

      if (offen) {
        const { nr, version } = offen;
        const liste = await kommentare(nr);
        const { art, grund } = antwort(liste);
        if (art === 'freigeben') {
          melden(`${version}: freigegeben (#${nr})`);
          return { version, laeuft: true };
        }
        if (art === 'grundfehlt') {
          await einmal(
            nr,
            liste,
            'grund',
            'Verstanden, diese Version wird nicht freigegeben. Schreib bitte noch kurz den Grund dazu, dann schließe ich den Vorschlag. Bis dahin passiert nichts.',
          );
          melden(`${version}: abgelehnt, Grund fehlt noch (#${nr})`);
          return { version: null, laeuft: true };
        }
        if (art === 'frei') {
          await einmal(
            nr,
            liste,
            'frei',
            'Ich lese hier nur **1** (freigeben) oder **2** mit Grund (ablehnen). Weil du geschrieben hast, wird die Version nicht mehr von selbst stabil, sondern wartet auf deine Zahl.',
          );
          melden(`${version}: wartet auf 1 oder 2 (#${nr})`);
          return { version: null, laeuft: true };
        }
        if (art === 'ablehnen') {
          await schliessen(
            nr,
            'not_planned',
            `Abgelehnt: ${version} wird nicht \`:stabil\`. Überlegst du es dir anders, öffne das Issue wieder und antworte mit **1**.`,
          );
          melden(`${version}: abgelehnt (#${nr}): ${kurz(grund)}`);
          entschieden.push({ ...offen, offen: false });
          raus.push(version);
        } else {
          const allein = pruefen(
            zeilen,
            versionen.filter((v) => v !== version),
          );
          if (allein.version === version) {
            const bis = offen.angelegt + FRIST * TAG;
            if (jetzt >= bis) {
              melden(`${version}: ohne Antwort nach ${FRIST} Tagen freigegeben (#${nr})`);
              return { version, laeuft: true };
            }
            melden(`${version}: vorgeschlagen, wartet bis ${datum(bis)} auf Antwort (#${nr})`);
            return { version: null, laeuft: true };
          }
          const dagegen = allein.gruende.find((g) => g.startsWith(`${version}: `))?.slice(version.length + 2) ?? 'Release nicht gefunden';
          const ersatz = pruefen(zeilen, raus).version;
          if (!ersatz || vergleiche(ersatz, version) <= 0) {
            await einmal(
              nr,
              liste,
              'angehalten',
              `Angehalten: ${dagegen}. Solange das gilt, wird ${version} nicht von selbst stabil. Mit **1** gibst du trotzdem frei, mit **2** und Grund lehnst du ab. Gibt es eine neuere Version ohne diesen Fehler, schlage ich stattdessen die vor.`,
            );
            melden(`${version}: angehalten – ${dagegen} (#${nr})`);
            return { version: null, laeuft: true };
          }
          await schliessen(nr, 'not_planned', `Zurückgezogen: ${dagegen}. Stattdessen schlage ich ${ersatz} vor.`);
          melden(`${version}: zurückgezogen – ${dagegen} (#${nr})`);
          raus.push(version);
        }
      }

      const { version, gruende } = pruefen(zeilen, raus);
      gruende.forEach((g) => melden(g));
      if (!version) return { version: null, laeuft: false };
      await anlegen(version, bisher, versionen, entschieden);
      return { version: null, laeuft: true };
    },

    async befoerdert(version) {
      for (const v of (await vorschlaege()).filter((b) => b.offen && vergleiche(b.version, version) <= 0))
        await schliessen(
          v.nr,
          v.version === version ? 'completed' : 'not_planned',
          v.version === version ? `Fertig: \`:stabil\` zeigt jetzt auf ${version}.` : `Überholt: \`:stabil\` steht jetzt auf ${version}.`,
        );
    },

    async gescheitert(version, lauf) {
      const v = (await vorschlaege()).find((b) => b.offen && b.version === version);
      if (!v) return;
      await einmal(
        v.nr,
        await kommentare(v.nr),
        'gescheitert',
        `${version} ist freigegeben, aber [eine Prüfung beim Befördern ist fehlgeschlagen](${lauf}). Der tägliche Lauf versucht es weiter. Liegt es an der Version, lehne sie mit **2** und Grund ab.`,
      );
    },
  };
}

async function github(methode, pfad, daten) {
  const antwort = await fetch(`https://api.github.com/repos/${process.env.GH_REPO}/${pfad}`, {
    method: methode,
    headers: { authorization: `Bearer ${process.env.GH_TOKEN}`, accept: 'application/vnd.github+json' },
    body: daten && JSON.stringify(daten),
  });
  if (!antwort.ok) throw new Error(`GitHub antwortet ${antwort.status} auf ${methode} ${pfad.split('?')[0]}`);
  return antwort.json();
}

/** stabil-auswahl.sh: Exit 0 = Version, 1 = keine passende; alles andere ist ein Fehler. */
export function auswahlSkript(bisher, umgebung = process.env) {
  return (zeilen, ausgenommen = [], ruhezeit = FRIST * 24 * 3600) => {
    const { status, stdout, stderr } = spawnSync(fileURLToPath(new URL('stabil-auswahl.sh', import.meta.url)), [bisher], {
      input: zeilen.join('\n'),
      env: { ...umgebung, AUSGENOMMEN: ausgenommen.join(' '), MINDESTALTER: String(ruhezeit) },
      encoding: 'utf8',
    });
    if (status !== 0 && status !== 1) throw new Error(`stabil-auswahl.sh: ${stderr || 'nicht gestartet'}`);
    return { version: status === 0 ? stdout.trim() : null, gruende: stderr.split('\n').filter((z) => z && !z.startsWith('nichts zu tun')) };
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [befehl, version = '', datei] = process.argv.slice(2);
  const { GH_REPO: repo, GITHUB_OUTPUT: ausgabe, LAUF_URL: lauf, NOTIZEN: notizen = 'docs/releases' } = process.env;
  const notiz = (v) => (existsSync(`${notizen}/v${v}.md`) ? readFileSync(`${notizen}/v${v}.md`, 'utf8') : '');
  const f = freigabe({ api: github, pruefen: auswahlSkript(version), notiz, repo });
  if (befehl === 'auswahl') {
    const ergebnis = await f.auswahl(version, readFileSync(datei, 'utf8').split('\n').filter(Boolean));
    if (ausgabe) appendFileSync(ausgabe, `laeuft=${ergebnis.laeuft ? 'ja' : 'nein'}\n`);
    if (ergebnis.version) console.log(ergebnis.version);
  } else if (befehl === 'befoerdert') await f.befoerdert(version);
  else if (befehl === 'gescheitert') await f.gescheitert(version, lauf);
  else throw new Error('Aufruf: stabil-freigabe.mjs auswahl <bisher> <liste.tsv> | befoerdert <version> | gescheitert <version>');
}
