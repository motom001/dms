/**
 * Ablauf des Kennenlernens (#2519, #2522): welche Seiten nach den bisherigen Antworten dran sind – bei den kurzen Fragen
 * und in jedem Thema. Ohne Oberfläche und Datenbank.
 */
import {
  antwortSchluessel,
  kennenlernText,
  WEISS_NICHT,
  type Antwort,
  type AntwortAngabe,
  type Bedingung,
  type FrageAngabe,
  type GespraechSeite,
  type GespraechStand,
  type Kennenlernen,
  type Kontoname,
  type Mensch,
  type SeiteAngabe,
  type Stelle,
  type ThemaAngabe,
  type Zeile,
} from './kennenlernen';
import { istTag } from './kalender';

const objekte = (a: Antwort | undefined): unknown[] => (Array.isArray(a) ? a : []);
export const menschen = (a: Antwort | undefined): Mensch[] =>
  objekte(a).filter((x): x is Mensch => !!x && typeof x === 'object' && 'name' in x);
/** Gewählte Antworten, Zeilen einer Liste oder Namen. */
export const texteAus = (a: Antwort | undefined): string[] => objekte(a).filter((x): x is string => typeof x === 'string' && !!x.trim());
export const zeilenAus = (a: Antwort | undefined): Zeile[] =>
  objekte(a).filter((x): x is Zeile => !!x && typeof x === 'object' && 'zeile' in x);

export function istGefuellt(a: Antwort | undefined): boolean {
  if (typeof a === 'string') return !!a.trim();
  if (typeof a === 'number') return true;
  return texteAus(a).length + menschen(a).length + zeilenAus(a).length > 0;
}

/** Ab so vielen Jahren in die eine oder andere Richtung fragt Ablago bei einem Datum nach. */
const JAHRE_WEIT = { monat: 30, monatsanfang: 100, tag: 100 };

/**
 * Ungewöhnliches Datum (#2620), nach dem Ablago kurz fragt: eine Frist (`genau: monat`), die schon vorbei ist, ein
 * Beginn (`monatsanfang`), der erst kommt, oder etwas in sehr weiter Ferne. Gespeichert wird es trotzdem.
 */
export function ungewoehnlich({ genau }: FrageAngabe, a: Antwort | undefined, heute: string): 'vorbei' | 'kommt' | 'weit' | null {
  if (!istTag(a)) return null;
  if (Math.abs(Number(a.slice(0, 4)) - Number(heute.slice(0, 4))) > JAHRE_WEIT[genau ?? 'tag']) return 'weit';
  if (genau === 'monat' && a < heute) return 'vorbei';
  return genau === 'monatsanfang' && a > heute ? 'kommt' : null;
}

/** Kümmert sich jemand anderes als die Person, die antwortet? */
const andereDabei = (a: Antwort | undefined, ich: string): boolean => {
  const wer = texteAus(a);
  return wer.length > 0 && !wer.includes(ich);
};

function anzahl(b: { art?: string }, a: Antwort | undefined): number {
  if (typeof a === 'number') return a;
  return b.art ? menschen(a).filter((m) => m.art === b.art).length : menschen(a).length + texteAus(a).length;
}

export function trifftZu(b: Bedingung, a: Antwort | undefined, ich: string): boolean {
  if ('eine_von' in b) return texteAus(a).some((x) => b.eine_von.includes(x));
  if ('keine_von' in b) return !texteAus(a).some((x) => b.keine_von.includes(x));
  if ('ab' in b) return anzahl(b, a) >= b.ab;
  if ('andere' in b) return andereDabei(a, ich) === b.andere;
  return istGefuellt(a);
}

/** Alle Menschen, die unter „haushalt“ genannt sind. */
export const haushalt = (k: Kennenlernen, stand: Pick<GespraechStand, 'antworten'>): Mensch[] =>
  k.seiten.flatMap((s) => s.fragen.filter((f) => f.art === 'haushalt').flatMap((f) => menschen(stand.antworten[f.schluessel])));

/** Wie die Person heißt, die antwortet (#2625): was sie bestätigt hat, sonst der Name ihres Kontos. */
export function werIch(
  k: Kennenlernen,
  antworten: GespraechStand['antworten'],
  konto: Kontoname,
): Pick<GespraechStand, 'ich' | 'nachname'> {
  const sagt = (was: FrageAngabe['ich']) => {
    const f = k.seiten.flatMap((s) => s.fragen).find((x) => x.ich === was);
    const a = f && antworten[f.schluessel];
    return typeof a === 'string' ? a.trim() : '';
  };
  return { ich: sagt('vorname') || konto.vorname, nachname: sagt('nachname') || konto.nachname };
}

export type Lesen = (frage: string, stelle?: Stelle) => Antwort | undefined;
type Passt = (wenn: Bedingung[] | undefined, stelle?: Stelle) => boolean;

/** Was „zeilen“ zeigt: je gewählter Antwort bzw. Listenzeile eine Angabe mit Schlüssel und Text. */
export interface ZeilenAngabe {
  schluessel: string;
  text: string;
}

/** Eine Seite im Durchgang; `thema`, wenn sie zu einem gehört. */
export interface Schritt extends GespraechSeite {
  thema?: ThemaAngabe;
  /** Weitergegeben an (#2523): Hier wird nichts gefragt, und es folgt nichts daraus. */
  an?: string;
}

/**
 * Geht das Gespräch durch. Antworten auf Fragen, die nicht (mehr) dran sind, zählen dabei nicht – wer „Zur Miete“ in
 * „Im eigenen Haus“ ändert, bekommt nichts aus den alten Folgefragen.
 */
export class Durchgang {
  readonly schritte: Schritt[] = [];
  /** Je Stelle, ob die Frage dort gerade gilt. */
  private readonly dran = new Map<string, boolean>();
  private readonly fragen: Map<string, FrageAngabe>;
  readonly leute: Mensch[];

  constructor(
    readonly k: Kennenlernen,
    readonly stand: GespraechStand,
    private readonly sprache = 'de',
  ) {
    this.leute = stand.leute ?? haushalt(k, stand);
    const themen: Array<ThemaAngabe | undefined> = [undefined, ...(k.themen ?? [])];
    this.fragen = new Map(themen.flatMap((x) => (x ?? k).seiten.flatMap((s) => s.fragen.map((f) => [f.schluessel, f] as const))));
    for (const thema of themen) {
      if (!this.passt(thema?.wenn)) continue;
      for (const seite of (thema ?? k).seiten) for (const x of this.stellen(seite)) this.nimm(seite, x, thema);
    }
  }

  frage(schluessel: string): FrageAngabe | undefined {
    return this.fragen.get(schluessel);
  }

  /** Antwort an dieser Stelle; gibt es die Frage dort nicht, die allgemeine. */
  readonly lies: Lesen = (frage, stelle) => {
    const a = this.gesagt(frage, stelle);
    return this.frage(frage)?.art === 'datum' && !istTag(a) ? undefined : a;
  };

  /** „Weiß ich gerade nicht“ oder ein Datum, das keines ist (#2620)? Beides ist keine Antwort, sondern fehlt noch. */
  fehltNoch({ art, schluessel }: FrageAngabe, stelle?: Stelle): boolean {
    const a = this.gesagt(schluessel, stelle);
    return a === WEISS_NICHT || (art === 'datum' && istGefuellt(a) && !istTag(a));
  }

  private readonly gesagt: Lesen = (frage, { person, nr } = {}) => {
    for (const x of [{ person, nr }, { nr }, { person }, {}]) {
      const k = antwortSchluessel(frage, x);
      const gilt = this.dran.get(k);
      if (gilt !== undefined) return gilt ? this.nochDa(frage, this.stand.antworten[k]) : undefined;
    }
    return undefined;
  };

  /** Wer nicht mehr im Haushalt steht, kümmert sich auch um nichts mehr. */
  private nochDa(frage: string, a: Antwort | undefined): Antwort | undefined {
    if (this.frage(frage)?.art !== 'personen') return a;
    return texteAus(a).filter((x) => x === this.stand.ich || this.leute.some((m) => m.name === x));
  }

  readonly passt: Passt = (wenn, stelle) =>
    (wenn ?? []).every((b) => trifftZu(b, this.lies(b.frage, stelle), stelle?.person ?? this.stand.ich));

  /** Für wen und wie oft eine Seite dran ist. */
  private stellen(seite: SeiteAngabe): Stelle[] {
    const namen = (art: Mensch['art']) => this.leute.filter((m) => m.art === art).map((m) => m.name);
    const andere = seite.andere ? namen('erwachsen').filter((n) => this.stand.andere?.[seite.schluessel]?.includes(n)) : [];
    const wen: Stelle[] = seite.je ? namen(seite.je).map((person) => ({ person })) : [{}, ...andere.map((person) => ({ person }))];
    return wen.flatMap((x) => {
      const mehr = seite.mehr ? (this.stand.mehr?.[antwortSchluessel(seite.schluessel, x)] ?? 0) : 0;
      return [x, ...Array.from({ length: mehr }, (_, i) => ({ ...x, nr: i + 2 }))];
    });
  }

  /** Wer mehr weiß – im Haushalt nur, solange die Person dazugehört. */
  private an(seite: SeiteAngabe, stelle: Stelle): string | undefined {
    const name = seite.weiter && this.stand.weiter?.[antwortSchluessel(seite.schluessel, stelle)];
    return name && (this.k.fuer === 'beruflich' || this.leute.some((m) => m.name === name)) ? name : undefined;
  }

  private nimm(seite: SeiteAngabe, stelle: Stelle, thema: ThemaAngabe | undefined) {
    if (!this.passt(seite.wenn, stelle)) return;
    const an = this.an(seite, stelle);
    const fragen: FrageAngabe[] = [];
    for (const f of seite.fragen) {
      const x = this.passt(f.wenn, stelle) ? this.mitAntworten(f, stelle) : null;
      this.dran.set(antwortSchluessel(f.schluessel, stelle), !!x && !an);
      if (x) fragen.push(x);
    }
    if (fragen.length) this.schritte.push({ seite, fragen, ...stelle, ...(thema ? { thema } : {}), ...(an ? { an } : {}) });
  }

  /** Die Frage mit den Antworten, die hier passen; ohne eine einzige entfällt sie. */
  private mitAntworten(f: FrageAngabe, stelle: Stelle): FrageAngabe | null {
    if (f.art === 'zeilen') return this.zeilen(f, stelle).length ? f : null;
    // Allein im Haushalt: Da gibt es nichts zu wählen.
    if (f.art === 'personen') return this.waehlbar(f).length > 1 ? f : null;
    if (f.art !== 'auswahl') return f;
    const antworten: AntwortAngabe[] = f.aus
      ? this.zeilen(f, stelle).map((x) => ({ schluessel: x.text, text: x.text }))
      : (f.antworten ?? []).filter((a) => this.passt(a.wenn, stelle));
    return antworten.length ? { ...f, antworten } : null;
  }

  /** Wer bei „personen“ und „zeilen“ zur Wahl steht, zuerst die Person, die antwortet. */
  waehlbar(f: FrageAngabe): string[] {
    return [this.stand.ich, ...this.leute.filter((m) => f.wen === 'alle' || m.art === 'erwachsen').map((m) => m.name)];
  }

  /** Einträge aus den Fragen, auf die `aus` zeigt: gewählte Antworten und Zeilen von Listen, jede einmal. */
  zeilen(f: FrageAngabe, stelle: Stelle = {}): ZeilenAngabe[] {
    const aus = new Map<string, ZeilenAngabe>();
    for (const name of f.aus ?? []) {
      const quelle = this.frage(name);
      const da = texteAus(this.lies(name, stelle)).map((x) => x.trim());
      const eintraege = quelle?.antworten
        ? quelle.antworten
            .filter((a) => da.includes(a.schluessel) && !a.allein)
            .map((a) => ({ schluessel: a.schluessel, text: kennenlernText(a, 'text', this.sprache) }))
        : da.map((text) => ({ schluessel: text, text }));
      for (const x of eintraege) if (!aus.has(x.text.toLowerCase())) aus.set(x.text.toLowerCase(), x);
    }
    return [...aus.values()];
  }
}

/** Die kurzen Fragen, die nach den bisherigen Antworten dran sind, in Reihenfolge. */
export const seitenJetzt = (k: Kennenlernen, stand: GespraechStand): GespraechSeite[] =>
  new Durchgang(k, stand).schritte.filter((x) => !x.thema);

/** Themen, zu denen es gerade etwas zu fragen gibt, mit ihren Seiten. */
export const themenAus = ({ k, schritte }: Durchgang): Array<{ thema: ThemaAngabe; seiten: Schritt[] }> =>
  (k.themen ?? []).map((thema) => ({ thema, seiten: schritte.filter((x) => x.thema === thema) })).filter((x) => x.seiten.length > 0);
