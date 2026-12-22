#!/usr/bin/env node
/**
 * Abnahme bei Meldungen von außen (#2367, #2372), aufgerufen vom Workflow „Abnahme“ (GH_TOKEN, GH_REPO):
 *
 *   abnahme.mjs geschlossen <nummer>  Hat ein Merge das Issue geschlossen: wieder öffnen, „In review“, „abnahme: offen“.
 *   abnahme.mjs fragen <nummer>       „abnahme: angefragt“ wurde gesetzt: den Ersteller fragen, ob es gelöst ist.
 *   abnahme.mjs antwort <nummer>      Der Ersteller hat geschrieben: 1 und 2 schließen, 3 geht zurück nach „Backlog“.
 *   abnahme.mjs frist                 Täglich: nach 11 Tagen erinnern, nach 14 Tagen schließen.
 *
 * Kommentare sind fremde Eingaben: Gelesen wird nur, ob die erste Zeile eine der festen Antworten ist. Alles andere
 * lässt das Issue offen, damit ein Mensch es liest.
 */
import { pathToFileURL } from 'node:url';
import { anrede, inSprache, sprache, vonAussen } from './begruessung.mjs';

const OFFEN = 'abnahme: offen';
const ANGEFRAGT = 'abnahme: angefragt';
const ERINNERT = '<!-- ablago-abnahme-erinnerung -->';
const TAG = 86_400_000;
const ERINNERN = 11;
const SCHLIESSEN = 14;
/** Zwischen Erinnerung und Schließen; etwas unter drei Tagen, weil der tägliche Lauf nicht auf die Minute startet. */
const ABSTAND = 2.9;

const AUSWAHL = {
  de: `- **1** – Ja, mein Problem ist gelöst.
- **2** – Ja, es ist gelöst, aber mir ist etwas Neues aufgefallen.
- **3** – Nein, es klappt noch nicht, oder es gibt Folgeprobleme.`,
  en: `- **1** – Yes, my problem is solved.
- **2** – Yes, it is solved, but I noticed something new.
- **3** – No, it does not work yet, or it caused other problems.`,
};

export const TEXTE = {
  de: {
    frage: ({ name, version }) => `Hallo @${name},

es gibt gute Nachrichten: Die Änderung zu deiner Meldung ist fertig. ${
      version
        ? `Sie ist ab Version [${version.nummer}](${version.seite}) dabei, und du kannst sie jetzt bei dir installieren. Unter dem Link siehst du, was sich geändert hat.`
        : 'Sie steckt in der neuen Version, die du jetzt bei dir installieren kannst.'
    }

Hat alles geklappt? Antworte hier einfach mit der passenden Zahl:

${AUSWAHL.de}

Bei 3 schreib bitte in die nächste Zeile, was passiert. Wenn wir ${SCHLIESSEN} Tage nichts hören, schließen wir das Issue.`,
    erinnerung: ({ name }) => `Hallo @${name},

wir denken noch an deine Meldung und würden uns freuen, wenn du uns kurz sagst, ob alles geklappt hat. Dann können wir sie ganz abschließen. Eine Zahl genügt:

${AUSWAHL.de}

Hören wir nichts, schließen wir das Issue in drei Tagen.`,
    1: () => 'Das freut uns, danke für die Rückmeldung. Damit ist das Issue erledigt.',
    2: ({ neu }) =>
      `Schön, dass es geklappt hat, und danke für die Rückmeldung. Dieses Issue ist damit erledigt. Für das Neue mach bitte [ein eigenes Issue auf](${neu}), dann geht es nicht unter.`,
    3: () =>
      'Danke, dass du Bescheid sagst. Das Issue bleibt offen, und die Entwickler sehen es sich noch einmal an. Falls noch nicht geschehen, beschreib bitte kurz, was jetzt passiert.',
    schluss: () =>
      'Wir haben nichts mehr gehört und schließen das Issue. Klappt es doch noch nicht, schreib einfach hier. Dann sehen wir es uns wieder an.',
    fuss: 'Diese Nachricht kommt automatisch.',
  },
  en: {
    frage: ({ name, version }) => `Hello @${name},

good news: the change for your report is ready. ${
      version
        ? `It is included from version [${version.nummer}](${version.seite}) on, and you can install it now. The link shows what has changed.`
        : 'It is part of the new version, which you can now install.'
    }

Did everything work? Just reply here with the number that fits:

${AUSWAHL.en}

If it is 3, please write in the next line what happens. If we hear nothing for ${SCHLIESSEN} days, we will close the issue.`,
    erinnerung: ({ name }) => `Hello @${name},

we still have your report in mind and would be glad if you told us briefly whether everything worked. Then we can close it for good. A number is enough:

${AUSWAHL.en}

If we hear nothing, we will close the issue in three days.`,
    1: () => 'We are glad to hear that, thanks for letting us know. This issue is now done.',
    2: ({ neu }) =>
      `Great that it worked, and thanks for letting us know. This issue is now done. For the new topic, please [open an issue of its own](${neu}) so that it does not get lost.`,
    3: () =>
      'Thanks for letting us know. The issue stays open and the developers will take another look. If you have not done so yet, please describe briefly what happens now.',
    schluss: () =>
      'We have not heard back and are closing the issue. If it does not work after all, just write here and we will look at it again.',
    fuss: 'This message is automatic.',
  },
};

/** 1, 2 oder 3, wenn die erste eigene Zeile nur daraus besteht (auch „Ja“ oder „Nein“); sonst null. */
export function auswahl(text) {
  const zeile = text
    .split(/\r?\n/)
    .map((z) => z.trim())
    .find((z) => z && !z.startsWith('>'));
  if (!zeile || /^-\d/.test(zeile)) return null;
  const wort = zeile
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .toLowerCase();
  if (/^[123]$/.test(wort)) return Number(wort);
  return { ja: 1, yes: 1, nein: 3, no: 3 }[wort] ?? null;
}

/** Alle Aufrufe gehen über `api(methode, pfad, daten)`, damit der Test sie nachstellen kann. */
export function abnahme(api, repo, jetzt = Date.now()) {
  const melden = (nr, was) => console.log(`#${nr}: ${was}`);
  const lesen = (nr) => api('GET', `issues/${nr}`);
  const hat = (issue, label) => issue.labels.some((l) => l.name === label);
  const schreiben = (issue, welcher, { marke = '', ...werte } = {}) => {
    const angaben = { name: anrede(issue.user.login), neu: `https://github.com/${repo}/issues/new/choose`, ...werte };
    const erkannt = sprache(
      issue.title,
      issue.body ?? '',
      issue.labels.map((l) => l.name),
    );
    const text = inSprache(erkannt, (s) => `${TEXTE[s][welcher](angaben)}\n\n<sub>${TEXTE[s].fuss}</sub>`);
    return api('POST', `issues/${issue.number}/comments`, { body: marke ? `${text}\n\n${marke}` : text });
  };
  const alle = async (pfad) => {
    const liste = [];
    for (let seite = 1; ; seite++) {
      const teil = await api('GET', `${pfad}${pfad.includes('?') ? '&' : '?'}per_page=100&page=${seite}`);
      liste.push(...teil);
      if (teil.length < 100) return liste;
    }
  };
  const labelWeg = async (issue, ...labels) => {
    for (const l of labels) if (hat(issue, l)) await api('DELETE', `issues/${issue.number}/labels/${encodeURIComponent(l)}`);
  };
  const schliessen = async (issue, welcher) => {
    await schreiben(issue, welcher);
    await api('PATCH', `issues/${issue.number}`, { state: 'closed', state_reason: 'completed' });
    await labelWeg(issue, OFFEN, ANGEFRAGT);
  };
  /** Wie das Issue geschlossen wurde, das Neueste zuerst. `closer` nennt nur die GraphQL-API; von Hand ist er null. */
  const geschlossenVon = async (nr) => {
    const [owner, name] = repo.split('/');
    const { data } = await api('GRAPHQL', '', {
      query: `query($owner: String!, $name: String!, $nr: Int!) { repository(owner: $owner, name: $name) { issue(number: $nr) {
        timelineItems(last: 20, itemTypes: CLOSED_EVENT) { nodes { ... on ClosedEvent { createdAt closer { __typename } } } } } } }`,
      variables: { owner, name, nr: Number(nr) },
    });
    return data.repository.issue.timelineItems.nodes.reverse();
  };
  /**
   * Die erste Version nach dem Merge, deren Release-Notiz das Issue nennt; sonst null. Nicht über den Commit: Eine
   * Korrektur zwischendurch liegt als eigener Commit neben main.
   */
  const ersteVersion = async (nr) => {
    const merge = (await geschlossenVon(nr)).find((e) => e.closer);
    if (!merge) return null;
    const version = (await api('GET', 'releases?per_page=50'))
      .filter((v) => !v.draft && !v.prerelease && /^v\d+\.\d+\.\d+$/.test(v.tag_name) && v.published_at > merge.createdAt)
      .filter((v) => new RegExp(`#${Number(nr)}(?!\\d)`).test(v.body ?? ''))
      .sort((a, b) => a.published_at.localeCompare(b.published_at))[0];
    return version ? { nummer: version.tag_name.slice(1), seite: `https://github.com/${repo}/releases/tag/${version.tag_name}` } : null;
  };
  /** Kommentare seit der letzten Nachfrage; `seit` ist der Zeitpunkt, zu dem das Label gesetzt wurde. */
  const seitNachfrage = async (nr) => {
    const gesetzt = (await alle(`issues/${nr}/events`)).filter((e) => e.event === 'labeled' && e.label.name === ANGEFRAGT);
    const seit = gesetzt
      .map((e) => e.created_at)
      .sort()
      .at(-1);
    return { seit, kommentare: (await alle(`issues/${nr}/comments?since=${seit}`)).filter((k) => k.created_at > seit) };
  };

  return {
    async geschlossen(nr) {
      const issue = await lesen(nr);
      if (issue.state !== 'closed' || issue.state_reason !== 'completed' || !vonAussen(issue))
        return melden(nr, 'nicht von außen oder nicht als erledigt geschlossen.');
      if (!(await geschlossenVon(nr))[0]?.closer) {
        await labelWeg(issue, OFFEN, ANGEFRAGT);
        return melden(nr, 'von Hand geschlossen, bleibt zu.');
      }
      await api('PATCH', `issues/${nr}`, { state: 'open' });
      await labelWeg(issue, ANGEFRAGT);
      await api('POST', `issues/${nr}/labels`, { labels: [OFFEN] });
      await api('PATCH', `issues/${nr}`, { status: 'In review' });
      melden(nr, 'umgesetzt, wartet auf die Abnahme.');
    },

    async fragen(nr) {
      const issue = await lesen(nr);
      if (issue.state !== 'open' || !hat(issue, ANGEFRAGT) || !vonAussen(issue)) return melden(nr, 'nichts zu fragen.');
      await schreiben(issue, 'frage', { version: await ersteVersion(nr) });
      await labelWeg(issue, OFFEN);
      melden(nr, 'Ersteller gefragt.');
    },

    async antwort(nr) {
      const issue = await lesen(nr);
      if (issue.state !== 'open' || !hat(issue, ANGEFRAGT) || !vonAussen(issue)) return melden(nr, 'keine Nachfrage offen.');
      const { kommentare } = await seitNachfrage(nr);
      // Alle Antworten seit der Nachfrage: Bei zwei schnellen Kommentaren kann ein Lauf den anderen ersetzen.
      const wahl = kommentare
        .filter((k) => k.user.id === issue.user.id)
        .map((k) => auswahl(k.body))
        .filter(Boolean)
        .at(-1);
      if (!wahl) return melden(nr, 'freie Antwort, bitte ansehen.');
      if (wahl === 3) {
        await schreiben(issue, 3);
        await labelWeg(issue, OFFEN, ANGEFRAGT);
        await api('PATCH', `issues/${nr}`, { status: 'Backlog' });
        return melden(nr, 'nicht gelöst, zurück nach Backlog.');
      }
      await schliessen(issue, wahl);
      melden(nr, 'vom Ersteller bestätigt, geschlossen.');
    },

    async frist() {
      for (const issue of await alle(`issues?state=open&labels=${encodeURIComponent(ANGEFRAGT)}`)) {
        const nr = issue.number;
        if (issue.pull_request || !vonAussen(issue)) continue;
        const { seit, kommentare } = await seitNachfrage(nr);
        // Jede Antwort von außen hält die Frist an, auch von anderen Betroffenen: Dann entscheidet ein Mensch.
        if (kommentare.some(vonAussen)) {
          console.log(`::warning::#${nr}: Antwort seit der Nachfrage, bitte ansehen.`);
          continue;
        }
        const tage = (jetzt - Date.parse(seit)) / TAG;
        const erinnert = kommentare.find((k) => k.user.type === 'Bot' && k.body.includes(ERINNERT));
        if (!erinnert && tage >= ERINNERN) {
          await schreiben(issue, 'erinnerung', { marke: ERINNERT });
          melden(nr, 'erinnert.');
        } else if (erinnert && tage >= SCHLIESSEN && (jetzt - Date.parse(erinnert.created_at)) / TAG >= ABSTAND) {
          await schliessen(issue, 'schluss');
          melden(nr, 'keine Antwort, geschlossen.');
        } else melden(nr, `gefragt am ${seit}, Frist läuft.`);
      }
    },
  };
}

async function github(methode, pfad, daten) {
  const graphql = methode === 'GRAPHQL';
  const antwort = await fetch(`https://api.github.com/${graphql ? 'graphql' : `repos/${process.env.GH_REPO}/${pfad}`}`, {
    method: graphql ? 'POST' : methode,
    headers: { authorization: `Bearer ${process.env.GH_TOKEN}`, accept: 'application/vnd.github+json' },
    body: daten && JSON.stringify(daten),
  });
  if (!antwort.ok) throw new Error(`GitHub antwortet ${antwort.status} auf ${methode} ${pfad.split('?')[0]}`);
  const inhalt = await antwort.json();
  if (inhalt.errors) throw new Error(`GitHub: ${inhalt.errors[0].message}`);
  return inhalt;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [befehl, nummer] = process.argv.slice(2);
  const befehle = abnahme(github, process.env.GH_REPO);
  if (!Object.hasOwn(befehle, befehl) || (befehl !== 'frist' && !/^[1-9]\d*$/.test(nummer ?? '')))
    throw new Error('Aufruf: abnahme.mjs geschlossen|fragen|antwort <nummer> | frist');
  await befehle[befehl](nummer);
}
