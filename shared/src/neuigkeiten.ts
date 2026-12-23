/**
 * Was ist neu (#2384): die Release-Notizen zerlegen und über mehrere Versionen zusammenfassen. Ablago bringt die Notizen
 * mit (`docs/releases/v<version>.md`); hier steht, welche Abschnitte es zeigt und wie sie heißen. Bis 0.354 schrieb jede
 * Version ihre Überschriften frei – darum die Zuordnung in {@link abschnittVon}.
 */

/** Abschnitte in der Reihenfolge der Anzeige: erst, was man wissen muss, dann das Neue. */
const NEUIGKEITEN_ABSCHNITTE = [
  'sicherheit',
  'beachten',
  'neu',
  'geaendert',
  'verbessert',
  'behoben',
  'entfernt',
  'verwaltung',
  'handbuch',
] as const;
export type NeuigkeitenAbschnitt = (typeof NEUIGKEITEN_ABSCHNITTE)[number];

/** Eine Änderung: Version ohne „v“ und der Text als Markdown. */
export interface Neuigkeit {
  version: string;
  text: string;
  /** Issues dazu, wenn die Notiz welche nennt – darüber findet „Zeig es mir“ den passenden Tipp (#2398). */
  issues?: number[];
}
/** Eine Zeile im Verlauf der Updates: Ablago selbst (`paket` leer) oder ein Paket. */
export interface UpdateEintrag {
  zeit: string;
  paket: string | null;
  /** Name des Pakets, solange es installiert ist. */
  name: string | null;
  aktion: string;
  von: string | null;
  nach: string | null;
}
export interface NeuigkeitenStand {
  version: string;
  /** Version vor dem Update; `null`, wenn es noch keins gab – dann stehen nur die Notizen der laufenden Version da. */
  seit: string | null;
  /** Der Hinweis in der Übersicht ist noch nicht ausgeblendet. */
  offen: boolean;
  /** Versionen mit Notizen, neueste zuerst. */
  versionen: string[];
  abschnitte: Array<{ art: NeuigkeitenAbschnitt; punkte: Neuigkeit[] }>;
  verlauf: UpdateEintrag[];
  /** Pfad der Datei mit dem Verlauf; `null`, solange es sie nicht gibt. */
  datei: string | null;
}
/** Kurzfassung für den Hinweis in der Übersicht. */
export interface NeuigkeitenHinweis {
  seit: string;
  versionen: number;
  neu: number;
}

/** Was im Verlauf und in der Datei von einem Paket steht; Anhalten und Fortsetzen ändern nichts an der Version. */
export const PAKET_AKTIONEN: readonly string[] = ['installiert', 'aktualisiert', 'repariert', 'entfernt'];

/** Schlüssel des Hinweises in der Übersicht der Werkbank. */
export const NEUIGKEITEN_HINWEIS = 'version.neu';

const ZUORDNUNG: Array<[RegExp, NeuigkeitenAbschnitt | null]> = [
  // Nur für Entwickler und Messungen: nicht zeigen. Vor „Für …“ und „Neu …“ prüfen.
  [/^(für (entwickler|paket-entwickler|mitwirkende)|intern|technik|messwerte|lizenz|schnittstelle|werkzeuge|im hintergrund)/, null],
  [/^(noch nicht dabei|paketformat)/, null],
  [/^sicherheit/, 'sicherheit'],
  [/^(beim (update|aktualisieren)|hinweis)/, 'beachten'],
  [/^(neu im handbuch|handbuch|dokumentation)/, 'handbuch'],
  [/^neu( in [\d.]+)?$/, 'neu'],
  [/^(verbessert|schneller)/, 'verbessert'],
  [/^(behoben|korrigiert|korrekturen)/, 'behoben'],
  [/^entfernt/, 'entfernt'],
  [/^für administratoren/, 'verwaltung'],
];

/** Abschnitt zu einer Überschrift; unbekannte (frühe Versionen) zählen als „Geändert“, `null` = nicht zeigen. */
export function abschnittVon(ueberschrift: string): NeuigkeitenAbschnitt | null {
  const u = ueberschrift.trim().toLowerCase();
  const z = ZUORDNUNG.find(([re]) => re.test(u));
  return z ? z[1] : 'geaendert';
}

/** Klammer nur mit Issue-Nummern, z. B. „(#12, motom001/dms-registry#3)“ oder „(dms-registry #151)“. */
const nurIssues = (innen: string) => innen.split(',').every((x) => /^(?:[\w./-]+ ?)?#\d+$/.test(x.trim()));

/** Verweise auf Issues und relative Links weglassen: In Ablago führen sie nirgendwohin. */
const saeubere = (text: string) =>
  text
    .replace(/ ?\(([^()]*)\)/g, (alles, innen: string) => (nurIssues(innen) ? '' : alles))
    .replace(/\[([^\]\n]+)\]\((?!https?:|mailto:)[^)\s]*\)/g, '$1')
    .trim();

/** Nummern der eigenen Issues in den Klammern einer Notiz, z. B. „(#2384, #2398)“; fremde (dms-registry #151) nicht. */
const issuesIn = (text: string): number[] => [
  ...new Set([...text.matchAll(/\((#\d+(?:, ?#\d+)*)\)/g)].flatMap((m) => m[1].match(/\d+/g)!.map(Number))),
];

/** Release-Notizen in einzelne Änderungen je Abschnitt zerlegen. Tabellen und Codeblöcke am Rand fallen weg. */
export function zerlegeNotizen(md: string): Array<Omit<Neuigkeit, 'version'> & { art: NeuigkeitenAbschnitt }> {
  const aus: ReturnType<typeof zerlegeNotizen> = [];
  let art: NeuigkeitenAbschnitt | null = null;
  let zeilen: string[] = [];
  const fertig = () => {
    const roh = zeilen.join('\n');
    const text = saeubere(roh);
    const issues = issuesIn(roh);
    if (art && text) aus.push({ art, text, ...(issues.length ? { issues } : {}) });
    zeilen = [];
  };
  for (const z of md.replace(/\r\n?/g, '\n').split('\n')) {
    const kopf = /^##\s+(.*)$/.exec(z);
    if (kopf) {
      fertig();
      art = abschnittVon(kopf[1]);
    } else if (/^[-*]\s+/.test(z)) {
      fertig();
      zeilen = [z.replace(/^[-*]\s+/, '')];
    } else if (/^\s+\S/.test(z)) {
      // Fortsetzung oder Unterpunkt der Änderung darüber.
      const innen = z.replace(/^ {2}/, '');
      if (zeilen.length && !/^\s*(\||```)/.test(innen)) zeilen.push(innen);
    } else if (z.trim() && !/^(\||#|```|>)/.test(z)) {
      // Fließtext ohne Listenpunkt (Versionen vor 0.354): ein Absatz ist eine Änderung.
      if (absatzNeu(zeilen)) fertig();
      zeilen.push(z);
    } else zeilen.push('');
  }
  fertig();
  return aus;
}

/** Nach einer Leerzeile beginnt mit Fließtext eine neue Änderung. */
const absatzNeu = (zeilen: string[]) => zeilen.length > 0 && zeilen[zeilen.length - 1] === '';

/** Notizen mehrerer Versionen (neueste zuerst) nach Abschnitten zusammenfassen; leere Abschnitte fehlen. */
export function fasseZusammen(releases: Array<{ version: string; notizen: string }>): NeuigkeitenStand['abschnitte'] {
  const alle = releases.flatMap((r) => zerlegeNotizen(r.notizen).map((p) => ({ ...p, version: r.version })));
  return NEUIGKEITEN_ABSCHNITTE.map((art) => ({
    art,
    punkte: alle.filter((p) => p.art === art).map(({ art: _, ...p }) => p),
  })).filter((a) => a.punkte.length > 0);
}
