#!/usr/bin/env node
/**
 * Begrüßung bei Meldungen von außen (#2370), aufgerufen vom Workflow „Begrüßung“:
 *
 *   node .github/werkzeuge/begruessung.mjs <nummer>            Antwort ins Issue schreiben (GH_TOKEN, GH_REPO)
 *   node .github/werkzeuge/begruessung.mjs <nummer> --zeigen   Antwort nur ausgeben
 *
 * Beim ersten Issue: Dank, Ablauf und Rückfragen. Bei späteren nur, wenn Angaben fehlen. Höchstens eine Antwort je Issue.
 *
 * Titel und Text des Issues sind fremde Eingaben: Sie werden nur mit festen Mustern durchsucht, nie ausgeführt und nie
 * in die Antwort übernommen. Die Antwort besteht aus den Texten hier und dem GitHub-Namen des Erstellers.
 *
 * Die Sprache steht danach als Label am Issue (`language: german` oder `language: english`). Wer es ändert, ändert die
 * Sprache aller weiteren Texte, auch die der Abnahme.
 */
import { pathToFileURL } from 'node:url';

const MARKE = '<!-- ablago-begruessung -->';
const TEAM = ['OWNER', 'MEMBER', 'COLLABORATOR'];

const TEXTE = {
  de: {
    hallo: (name) => `Hallo @${name},`,
    dank: {
      fehler: 'vielen Dank für deine Meldung. Du hilfst uns damit, Ablago für alle besser zu machen.',
      wunsch: 'vielen Dank für deine Idee. Schön, dass du dir Gedanken machst, wie wir gemeinsam Ablago besser machen können.',
      hinweis: 'vielen Dank für den Hinweis. Wir sehen uns die Stelle an und bringen sie in Ordnung.',
    },
    wieder: 'danke, dass du dich wieder meldest.',
    ablauf: {
      fehler: `**So geht es weiter**

1. Die Entwickler von Ablago sehen sich deine Meldung an und antworten dir hier, so schnell es geht.
2. Oft gibt es zuerst eine Übergangslösung (Workaround), die dir sofort weiterhilft.
3. Die richtige Lösung kommt mit einer neuen Version. Ist sie bei dir angekommen, fragen wir dich, ob alles wieder läuft.

**Wann du die neue Version bekommst**

Neue Versionen erscheinen in der Regel dienstags, damit du nicht jeden Tag ein Update bekommst. Ist ein Fehler sicherheitskritisch, veröffentlichen wir auch zwischendurch eine Version.

- **Docker, Windows und Linux:** Die neue Version steht gleich nach der Veröffentlichung bereit. Nutzt du die stabile Version, bekommst du sie meist ein paar Tage später, wenn sie sich bewährt hat.
- **App-Kataloge** wie TrueNAS oder Umbrel: Hier kommt die Zeit dazu, die der Katalog braucht, um die Version zu übernehmen. Darauf haben wir keinen Einfluss.`,
      wunsch: `**So geht es weiter**

1. Die Entwickler von Ablago lesen deinen Vorschlag und antworten dir hier. Vielleicht haben sie noch Fragen.
2. Passt die Idee zu Ablago, planen wir sie ein. Wie lange das dauert, hängt vom Umfang ab.
3. Neue Funktionen kommen mit einer neuen Version, in der Regel dienstags. Bis sie bei dir ankommt, können noch ein paar Tage vergehen, vor allem über einen App-Katalog. Danach fragen wir dich, ob es so passt.`,
      hinweis: '',
    },
    fragen: 'Damit wir den Fehler schneller finden, fehlt uns noch etwas:',
    frage: {
      version:
        '**Die Übersicht deines Systems.** Öffne in Ablago die Werkbank, dann **Systemzustand → Version und Updates**, und klicke unter „Für den Support“ auf **Übersicht für GitHub kopieren**. Füge sie hier ein. Sie enthält nur Angaben zum System, etwa Version, Betriebssystem und Speicherplatz, aber keine Passwörter und keine Dokumente. Die Adresse deines Ablago und dein Mailserver stehen unter „Einstellungen“. Lösche diese Zeilen, wenn du sie nicht zeigen möchtest.',
      installation:
        '**Wie hast du Ablago installiert?** Zum Beispiel über den TrueNAS-Katalog, mit Docker Compose auf einer Synology, über Umbrel oder als Programm unter Windows oder Linux.',
      client:
        '**Womit benutzt du Ablago**, wenn der Fehler auftritt? Zum Beispiel mit Firefox am Rechner, Safari auf dem iPhone oder der Homey-App.',
    },
    ohneWerkbank: 'Kommst du nicht mehr in die Werkbank, genügt uns die Ablago-Version.',
    antwort: 'Antworte einfach hier im Issue. Es ist öffentlich, also bitte keine Namen, Adressen oder echten Unterlagen zeigen.',
    fuss: 'Diese erste Antwort kommt automatisch. Ab hier liest ein Mensch mit.',
  },
  en: {
    hallo: (name) => `Hello @${name},`,
    dank: {
      fehler: 'thank you for your report. You are helping us make Ablago better for everyone.',
      wunsch: 'thank you for your idea. It is great that you are thinking about how we can make Ablago better together.',
      hinweis: 'thank you for pointing this out. We will take a look and put it right.',
    },
    wieder: 'thanks for getting in touch again.',
    ablauf: {
      fehler: `**What happens next**

1. The developers of Ablago look at your report and reply to you here as soon as possible.
2. Often there is a workaround first that helps you right away.
3. The proper fix comes with a new version. Once it has reached you, we will ask whether everything works again.

**When you get the new version**

New versions usually come out on Tuesdays, so that you do not get an update every day. If a bug is critical for security, we also release a version in between.

- **Docker, Windows and Linux:** The new version is available right after its release. If you use the stable version, you usually get it a few days later, once it has proven itself.
- **App catalogues** such as TrueNAS or Umbrel: Here you also wait until the catalogue has picked up the version. We have no influence on that.`,
      wunsch: `**What happens next**

1. The developers of Ablago read your suggestion and reply to you here, perhaps with a few questions.
2. If the idea fits Ablago, we plan it in. How long that takes depends on its size.
3. New features come with a new version, usually on a Tuesday. It can take a few more days until it reaches you, especially through an app catalogue. After that we will ask you whether it does what you need.`,
      hinweis: '',
    },
    fragen: 'To find the bug faster, we still need something from you:',
    frage: {
      version:
        '**The overview of your system.** In Ablago, open the workbench, then **System health → Version and updates**, and click **Copy overview for GitHub** under “For support”. Paste it here. It only contains details about the system, such as version, operating system and disk space, but no passwords and no documents. The address of your Ablago and your mail server are listed under “Settings”. Delete these lines if you do not want to show them.',
      installation:
        '**How did you install Ablago?** For example from the TrueNAS catalogue, with Docker Compose on a Synology, through Umbrel or as a program on Windows or Linux.',
      client:
        '**What do you use Ablago with** when the bug occurs? For example Firefox on a computer, Safari on an iPhone or the Homey app.',
    },
    ohneWerkbank: 'If you can no longer get into the workbench, the Ablago version is enough.',
    antwort: 'Just reply here in the issue. It is public, so please do not show names, addresses or real documents.',
    fuss: 'This first reply is automatic. From here on a human is reading.',
  },
};

/** Was die Person selbst geschrieben hat: ohne Kommentare, Überschriften und Platzhalter der Vorlagen. */
function eigenes(text) {
  return text
    .replace(/<!--[\s\S]*?(?:-->|$)/g, '')
    .replace(/^#+ .*$/gm, '')
    .replace(/^_No response_$/gm, '')
    .replace(/^\*\*Als\*\* <.*$/gm, '')
    .replace(/^(?:Ablago-Version · Ablago version|Installationsart · Installation type):/gm, 'Ablago:');
}

export const SPRACHLABEL = { de: 'language: german', en: 'language: english' };

const HAEUFIG = {
  de: 'der die das und ist nicht ich ein eine mit bei auf wenn beim kein keine nur aber oder wird sind im den dem zu es nach'.split(' '),
  en: 'the and is not i a with on when to of it does my no but or are only in this that after from be'.split(' '),
};

/** Ohne Code und Protokoll: Das schreibt das Programm, es verrät nicht, welche Sprache die Person spricht. */
const ohneProtokoll = (text) =>
  text
    .replace(/^(`{3,}|~{3,})[\s\S]*?(?:^\1|(?![\s\S]))/gm, '')
    .split('\n')
    .filter(
      (z) => !/^\s*(?:\S+\s*\|\s*)?\[?\d{4}-\d\d-\d\d[T ]\d\d:|^\s+at \S|^\s*[[{|<]|\b(?:DEBUG|INFO|WARN|WARNING|ERROR|FATAL)\b/.test(z),
    )
    .join('\n');

/**
 * Sprache der Person: Label, dann das Feld „Sprache · Language“ des Formulars, dann der Text. Unter einem Protokoll steht
 * oft noch ein eigener Satz, deshalb zählen zuerst die letzten 50 Wörter. `null`, wenn es nicht zu erkennen ist.
 */
export function sprache(titel, text, labels = []) {
  const gesetzt = Object.keys(SPRACHLABEL).filter((s) => labels.includes(SPRACHLABEL[s]));
  if (gesetzt.length === 1) return gesetzt[0];
  const feld = /^### Sprache · Language\s+(Deutsch|English)\s*$/m.exec(text)?.[1];
  if (feld) return feld === 'English' ? 'en' : 'de';
  const worte = (t) => t.toLowerCase().match(/\p{L}+/gu) ?? [];
  const eigene = worte(ohneProtokoll(eigenes(text)));
  for (const auszug of [eigene.slice(-50), [...worte(titel), ...eigene]]) {
    const [de, en] = ['de', 'en'].map((s) => auszug.filter((w) => HAEUFIG[s].includes(w)).length);
    if (Math.max(de, en) >= 2 && Math.max(de, en) >= 2 * Math.min(de, en)) return de > en ? 'de' : 'en';
  }
  return null;
}

/** Den Text in der Sprache der Person, sonst auf Deutsch und Englisch untereinander. */
export const inSprache = (s, text) => (s ? text(s) : `${text('de')}\n\n---\n\n${text('en')}`);

/** GitHub-Namen bestehen nur aus Buchstaben, Ziffern, `-` und `_`. */
export function anrede(name) {
  if (!/^[\w-]+$/.test(name)) throw new Error('Unerwarteter GitHub-Name');
  return name;
}

export function artVon(labels) {
  if (labels.includes('kaputter-link') || labels.includes('documentation')) return 'hinweis';
  if (labels.includes('wunsch')) return 'wunsch';
  return 'fehler';
}

/** Welche der drei Angaben fehlen? Im Zweifel gilt eine Angabe als vorhanden: lieber einmal zu wenig fragen. */
export function fehlend(text) {
  const t = eigenes(text);
  const fehlt = [];
  if (!/(?:ablago|dms)[^\n]*\d+\.\d+\.\d+/i.test(t) && !/^\s*v?\d+\.\d+\.\d+\s*$/m.test(t)) fehlt.push('version');
  if (
    !/truenas|docker|compose|portainer|proxmox|synology|ugreen|qnap|unraid|raspberry|umbrel|zima|casaos|komplett|windows-installer|setup\.exe|kubernetes/i.test(
      t,
    )
  )
    fehlt.push('installation');
  if (
    !/browser|firefox|chrom(?:e|ium)|safari|\bedge\b|opera|brave|android|iphone|ipad|\bios\b|handy|smartphone|homey|home.?assistant|thunderbird/i.test(
      t,
    )
  )
    fehlt.push('client');
  return fehlt;
}

/** Die ganze Antwort oder null, wenn es nichts zu sagen gibt. */
export function antwort({ titel, text, labels, erstes, name }) {
  const art = artVon(labels);
  const fehlt = art === 'fehler' ? fehlend(text) : [];
  if (!erstes && !fehlt.length) return null;
  const fassung = (sprachcode) => {
    const s = TEXTE[sprachcode];
    const teile = [s.hallo(anrede(name)), erstes ? s.dank[art] : s.wieder];
    if (fehlt.length) teile.push(s.fragen, fehlt.map((f) => `- ${s.frage[f]}`).join('\n'));
    if (fehlt.includes('version')) teile.push(s.ohneWerkbank);
    if (fehlt.length) teile.push(s.antwort);
    if (erstes && s.ablauf[art]) teile.push(s.ablauf[art]);
    return [...teile, `<sub>${s.fuss}</sub>`].join('\n\n');
  };
  return `${inSprache(sprache(titel, text, labels), fassung)}\n\n${MARKE}`;
}

export const vonAussen = (issue) => !issue.pull_request && issue.user.type !== 'Bot' && !TEAM.includes(issue.author_association);

async function api(pfad, daten) {
  const antwort = await fetch(`https://api.github.com/repos/${process.env.GH_REPO}/${pfad}`, {
    method: daten ? 'POST' : 'GET',
    headers: { authorization: `Bearer ${process.env.GH_TOKEN}`, accept: 'application/vnd.github+json' },
    body: daten && JSON.stringify(daten),
  });
  if (!antwort.ok) throw new Error(`GitHub antwortet ${antwort.status} auf ${pfad.split('?')[0]}`);
  return antwort.json();
}

async function los(nummer, nurZeigen) {
  if (!/^[1-9]\d*$/.test(nummer ?? '')) throw new Error('Aufruf: begruessung.mjs <nummer> [--zeigen]');
  const issue = await api(`issues/${nummer}`);
  if (!nurZeigen) {
    if (!vonAussen(issue)) return console.log(`#${nummer}: nicht von außen.`);
    const kommentare = await api(`issues/${nummer}/comments?per_page=100`);
    if (kommentare.some((k) => k.user.type === 'Bot' && k.body.includes(MARKE))) return console.log(`#${nummer}: schon begrüßt.`);
  }
  const alle = await api(`issues?state=all&per_page=100&creator=${encodeURIComponent(issue.user.login)}`);
  const labels = issue.labels.map((l) => l.name);
  const erkannt = sprache(issue.title, issue.body ?? '', labels);
  if (!nurZeigen && erkannt && !labels.includes(SPRACHLABEL[erkannt]))
    await api(`issues/${nummer}/labels`, { labels: [SPRACHLABEL[erkannt]] });
  const text = antwort({
    titel: issue.title,
    text: issue.body ?? '',
    labels,
    name: issue.user.login,
    erstes: !alle.some((i) => !i.pull_request && i.number < issue.number),
  });
  if (!text) return console.log(`#${nummer}: nicht das erste Issue, alle Angaben da.`);
  if (nurZeigen) return console.log(text);
  await api(`issues/${nummer}/comments`, { body: text });
  console.log(`#${nummer}: begrüßt.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await los(process.argv[2], process.argv.includes('--zeigen'));
