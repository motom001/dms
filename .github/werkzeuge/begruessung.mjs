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
 * in die Antwort übernommen. Die Antwort besteht allein aus den Texten hier.
 */
import { pathToFileURL } from 'node:url';

const MARKE = '<!-- ablago-begruessung -->';
const TEAM = ['OWNER', 'MEMBER', 'COLLABORATOR'];

const TEXTE = {
  de: {
    dank: {
      fehler: 'Hallo und vielen Dank für deine Meldung! Du hilfst damit, Ablago für alle besser zu machen.',
      wunsch: 'Hallo und vielen Dank für deine Idee! Schön, dass du dir Gedanken machst, wie Ablago besser werden kann.',
      hinweis: 'Hallo und vielen Dank für den Hinweis! Wir sehen uns die Stelle an und bringen sie in Ordnung.',
    },
    wieder: 'Danke, dass du dich wieder meldest!',
    ablauf: {
      fehler: `**So geht es weiter**

1. Der Entwickler von Ablago sieht sich deine Meldung an und antwortet dir hier, so schnell es geht.
2. Oft gibt es zuerst einen Zwischenweg, der dir sofort weiterhilft.
3. Die richtige Lösung kommt mit einer neuen Version. Ist sie bei dir angekommen, fragen wir dich, ob alles wieder läuft.

**Warum die Lösung ein paar Tage braucht**

Neue Versionen erscheinen in der Regel dienstags, damit du nicht jeden Tag ein Update bekommst. Danach nehmen die App-Kataloge sie auf, etwa der von TrueNAS, und erst dann siehst du das Update bei dir. Das kann eine Woche dauern, manchmal auch etwas länger.`,
      wunsch: `**So geht es weiter**

1. Der Entwickler von Ablago liest deinen Vorschlag und antwortet dir hier. Vielleicht hat er noch Fragen.
2. Passt die Idee zu Ablago, planen wir sie ein. Wie lange das dauert, hängt vom Umfang ab.
3. Neue Funktionen kommen mit einer neuen Version, in der Regel dienstags. Bis sie in deinem App-Katalog ist, können noch ein paar Tage vergehen. Danach fragen wir dich, ob es so passt.`,
      hinweis: '',
    },
    fragen: 'Damit wir den Fehler schneller finden, fehlt uns noch etwas:',
    frage: {
      version: '**Welche Ablago-Version** benutzt du? Sie steht in Ablago im Menü unter deinem Namen bei „Über Ablago“.',
      installation:
        '**Wie hast du Ablago installiert?** Zum Beispiel über den TrueNAS-Katalog, mit Docker Compose auf einer Synology oder über Umbrel.',
      client:
        '**Womit benutzt du Ablago**, wenn der Fehler auftritt? Zum Beispiel mit Firefox am Rechner, Safari auf dem iPhone oder der Homey-App.',
    },
    antwort: 'Antworte einfach hier im Issue. Es ist öffentlich, also bitte keine Namen, Adressen oder echten Unterlagen zeigen.',
    fuss: 'Diese erste Antwort kommt automatisch. Ab hier liest ein Mensch mit.',
  },
  en: {
    dank: {
      fehler: 'Hello, and thank you for your report! You are helping to make Ablago better for everyone.',
      wunsch: 'Hello, and thank you for your idea! It is great that you are thinking about how Ablago can get better.',
      hinweis: 'Hello, and thank you for pointing this out! We will take a look and put it right.',
    },
    wieder: 'Thanks for getting in touch again!',
    ablauf: {
      fehler: `**What happens next**

1. The developer of Ablago looks at your report and replies to you here as soon as possible.
2. Often there is a workaround first that helps you right away.
3. The proper fix comes with a new version. Once it has reached you, we will ask whether everything works again.

**Why the fix takes a few days**

New versions usually come out on Tuesdays, so that you do not get an update every day. After that the app catalogues pick them up, such as the one of TrueNAS, and only then do you see the update. This can take a week, sometimes a little longer.`,
      wunsch: `**What happens next**

1. The developer of Ablago reads your suggestion and replies to you here, perhaps with a few questions.
2. If the idea fits Ablago, we plan it in. How long that takes depends on its size.
3. New features come with a new version, usually on a Tuesday. It can take a few more days until it is in your app catalogue. After that we will ask you whether it does what you need.`,
      hinweis: '',
    },
    fragen: 'To find the bug faster, we still need to know:',
    frage: {
      version: '**Which version of Ablago** do you use? You find it in Ablago in the menu under your name, at “About Ablago”.',
      installation:
        '**How did you install Ablago?** For example from the TrueNAS catalogue, with Docker Compose on a Synology or through Umbrel.',
      client:
        '**What do you use Ablago with** when the bug occurs? For example Firefox on a computer, Safari on an iPhone or the Homey app.',
    },
    antwort: 'Just reply here in the issue. It is public, so please do not show names, addresses or real documents.',
    fuss: 'This first reply is automatic. From here on a human is reading.',
  },
};

/** Was die Person selbst geschrieben hat: ohne Kommentare, Überschriften und Platzhalter der Vorlagen. */
function eigenes(text) {
  return text
    .replace(/<!--[\s\S]*?(?:-->|$)/g, '')
    .replace(/^#+ .*$/gm, '')
    .replace(/^\*\*Als\*\* <.*$/gm, '')
    .replace(/^(?:Ablago-Version · Ablago version|Installationsart · Installation type):/gm, 'Ablago:');
}

export function sprache(titel, text) {
  const worte = `${titel}\n${eigenes(text)}`.toLowerCase().match(/\p{L}+/gu) ?? [];
  const zahl = (liste) => worte.filter((w) => liste.includes(w)).length;
  const de = zahl(['der', 'die', 'das', 'und', 'ist', 'nicht', 'ich', 'ein', 'eine', 'mit', 'bei', 'auf', 'wenn', 'beim', 'kein']);
  const en = zahl(['the', 'and', 'is', 'not', 'i', 'a', 'with', 'on', 'when', 'to', 'of', 'it', 'does', 'my', 'no']);
  return en > de ? 'en' : 'de';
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
export function antwort({ titel, text, labels, erstes }) {
  const s = TEXTE[sprache(titel, text)];
  const art = artVon(labels);
  const fehlt = art === 'fehler' ? fehlend(text) : [];
  if (!erstes && !fehlt.length) return null;
  const teile = [erstes ? s.dank[art] : s.wieder];
  if (fehlt.length) teile.push(s.fragen, fehlt.map((f) => `- ${s.frage[f]}`).join('\n'), s.antwort);
  if (erstes && s.ablauf[art]) teile.push(s.ablauf[art]);
  teile.push(`<sub>${s.fuss}</sub>`, MARKE);
  return teile.join('\n\n');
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
  const text = antwort({
    titel: issue.title,
    text: issue.body ?? '',
    labels: issue.labels.map((l) => l.name),
    erstes: !alle.some((i) => !i.pull_request && i.number < issue.number),
  });
  if (!text) return console.log(`#${nummer}: nicht das erste Issue, alle Angaben da.`);
  if (nurZeigen) return console.log(text);
  await api(`issues/${nummer}/comments`, { body: text });
  console.log(`#${nummer}: begrüßt.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await los(process.argv[2], process.argv.includes('--zeigen'));
