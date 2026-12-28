/**
 * Was aus den Antworten beim Kennenlernen folgt (#2519, #2522): Pakete, Mappen, „Fehlt noch“, „Als Nächstes“ und Notizen.
 * Hier entsteht nichts – gerechnet wird für den Vorschlag, angelegt erst nach „So einrichten“.
 */
import {
  alleSeiten,
  antwortSchluessel,
  EXTRA,
  JEMAND,
  KENNENLERN_PLATZHALTER,
  kennenlernText,
  type Antwort,
  type Folge,
  type FrageAngabe,
  type GespraechStand,
  type Kennenlernen,
  type MappenAngabe,
  type SeiteAngabe,
  type Stelle,
  type WertAngabe,
  type Wohin,
  type Zeile,
} from './kennenlernen';
import { Durchgang, istGefuellt, menschen, texteAus, trifftZu, zeilenAus, type Schritt } from './kennenlernen-ablauf';
import { t } from './texte';

/** Wert einer Mappe im Vorschlag; `auf`: Schlüssel einer anderen vorgeschlagenen Mappe (oder mehrerer), `vorgabe`: `paket:schluessel`, `konto`: der Benutzer dieses Menschen. */
export type FolgeWert = string | number | boolean | { auf: string } | { auf: string[] } | { vorgabe: string } | KontoWert;
export interface KontoWert {
  konto: string;
  nachname?: string;
}
/** Mappen, auf die ein Wert verweist. */
export const verweise = (w: FolgeWert): string[] => (typeof w === 'object' && 'auf' in w ? [w.auf].flat() : []);

/** Name der Organisation, auf die eine Mappe zeigt: „Vodafone“ beim Vertrag „Handy“. */
export function beiWem(f: Folgen, m: FolgeMappe): string | undefined {
  const auf = Object.values(m.werte).flatMap(verweise);
  return f.mappen.find((x) => x.typ === 'basis:organisation' && auf.includes(x.schluessel))?.name;
}

export interface FolgeMappe {
  /** Bleibt gleich, auch wenn sich Werte ändern, sofern das Paket eine Kennung nennt. */
  schluessel: string;
  typ: string;
  name: string;
  werte: Record<string, FolgeWert>;
  gleich?: string[];
}

/** Was aus den Antworten folgt, ohne Doppelte und in der Reihenfolge des Gesprächs. */
export interface Folgen {
  pakete: string[];
  /** Pakete, die eine Antwort selbst nennt (#2656), mit diesen Antworten. */
  wegen: Record<string, string[]>;
  mappen: FolgeMappe[];
  fehlt: string[];
  naechstes: string[];
  notizen: string[];
  /** Was fehlt, noch einmal je Mappe (#2657). */
  offen: OffenePunkte[];
}

/** Was an einer Mappe noch fehlt. */
export interface OffenePunkte {
  /** Wie der Punkt in {@link Folgen.fehlt} heißt; ohne steht er dort nicht, weil sich jemand anderes kümmert. */
  fehlt?: string;
  /** Kurz, neben dem Namen der Mappe: „Nächste HU“ statt „Rotes Auto: Nächste HU“. */
  text: string;
  /** Mappen, zu denen er gehört; es zählt die erste, die es am Ende gibt. */
  mappen: string[];
  /** Wer sich kümmert, wenn die Mappe es nicht selbst sagt. */
  wer?: KontoWert;
}

/** Liest einen Platzhalter; `roh`: für ein Feld statt für einen Satz (Datum als JJJJ-MM-TT). */
type Platz = (name: string, roh?: boolean) => string;

/** Setzt Platzhalter ein; `null`, wenn einer davon leer ist – dann fehlt der Satz lieber ganz. */
export function einsetzen(text: string, wert: Platz, roh = false): string | null {
  let leer = false;
  const aus = text.replace(KENNENLERN_PLATZHALTER, (_, name: string) => {
    const w = wert(name, roh);
    if (!w) leer = true;
    return w;
  });
  return leer ? null : aus;
}

/** Datum als Text: „09/2027“ oder „1.9.2027“. */
function datumText(iso: string, genau: FrageAngabe['genau']): string {
  const [jahr, monat, tag] = iso.split('-');
  if (!tag) return iso;
  return genau ? `${monat}/${jahr}` : `${Number(tag)}.${Number(monat)}.${jahr}`;
}

/** Eine Antwort als Text für einen Platzhalter; bei einer Auswahl die Texte der Antworten. */
export function antwortText(f: FrageAngabe | undefined, a: Antwort | undefined, sprache: string, roh = false): string {
  if (typeof a === 'string') return f?.art === 'datum' && !roh ? datumText(a.trim(), f.genau) : a.trim();
  if (typeof a === 'number') return String(a);
  const texte = texteAus(a);
  if (f?.art === 'haushalt')
    return menschen(a)
      .map((m) => m.name)
      .join(', ');
  if (f?.art === 'personen') return new Intl.ListFormat(sprache, { type: 'conjunction' }).format(texte);
  if (!f?.antworten) return texte.map((x) => x.trim()).join(', ');
  return f.antworten
    .filter((x) => texte.includes(x.schluessel))
    .map((x) => kennenlernText(x, 'text', sprache))
    .join(', ');
}

/** Wo eine Folge gerade gerechnet wird. */
interface Lage {
  stelle: Stelle;
  wert: string;
  zeile?: Zeile;
  /** Mappe der Seite. */
  mappe?: string;
}

interface Teil extends Omit<FolgeMappe, 'name'> {
  name: string | null;
}

/** Sammelt Folgen ohne Doppelte. */
class Sammler {
  private readonly teile = new Map<string, Teil>();
  /** Mappen, von denen jemand anderes mehr weiß (#2523): Sie entstehen aus dessen Antworten. */
  private readonly fremd = new Set<string>();
  private readonly texte = { pakete: [] as string[], fehlt: [] as string[], naechstes: [] as string[], notizen: [] as string[] };
  private readonly wegen: Record<string, string[]> = {};
  private readonly offen: Array<OffenePunkte & { zu?: string; stelle: Stelle }> = [];

  constructor(
    private readonly d: Durchgang,
    private readonly sprache: string,
  ) {}

  folgen(): Folgen {
    const mappen = [...this.teile.values()].filter(
      (x): x is FolgeMappe => !!x.name && Object.keys(x.werte).length > 0 && !this.fremd.has(x.schluessel),
    );
    const da = new Set(mappen.map((x) => x.schluessel));
    // Ein Verweis auf eine Mappe, die nicht entsteht, fällt weg.
    for (const m of mappen) m.werte = Object.fromEntries(Object.entries(m.werte).filter(([, w]) => verweise(w).every((x) => da.has(x))));
    // Erst jetzt steht fest, welche Mappen es gibt: `zu` darf auch eine spätere nennen.
    const offen = this.offen.flatMap(({ zu, stelle, ...x }) => {
      const alle = [...(zu ? this.mitKennung(zu, stelle) : []), ...x.mappen];
      const gibtEs = [...new Set(alle)].filter((m) => da.has(m));
      return gibtEs.length || x.fehlt ? [{ ...x, mappen: gibtEs }] : [];
    });
    return { ...this.texte, wegen: this.wegen, mappen, offen };
  }

  private dazu(liste: string[], text: string | null) {
    if (text && !liste.includes(text)) liste.push(text);
  }

  /** `fremd`: Darum kümmert sich jemand anderes, deshalb steht es nur an der Mappe. */
  fehlt(
    text: string | null,
    lage: Lage,
    { kurz = text, mappen = [], fremd, zu }: { kurz?: string | null; mappen?: string[]; fremd?: boolean; zu?: string } = {},
  ) {
    if (!text || !kurz) return;
    if (!fremd) this.dazu(this.texte.fehlt, text);
    const orte = [...mappen, ...(lage.mappe ? [lage.mappe] : []), this.menschSchluessel(lage.stelle.person ?? this.d.stand.ich)];
    if (this.offen.some((x) => x.text === kurz && x.zu === zu && x.mappen[0] === orte[0])) return;
    const wer = lage.zeile && this.wer(lage.zeile);
    this.offen.push({
      ...(fremd ? {} : { fehlt: text }),
      text: kurz,
      mappen: orte,
      stelle: lage.stelle,
      ...(zu ? { zu } : {}),
      ...(wer ? { wer: { konto: wer, nachname: this.namen(wer).nachname } } : {}),
    });
  }

  /** „Rotes Auto: Nächste HU“: eine Angabe, die die Person gerade nicht weiß oder die Ablago nicht lesen konnte (#2620). */
  angabeFehlt(f: FrageAngabe, s: SeiteAngabe, lage: Lage) {
    const { stelle } = lage;
    const wofuer = s.mappe ? einsetzen(s.mappe.name, this.platz(lage)) : stelle.person;
    const was =
      kennenlernText(f, 'kurz', this.sprache) || kennenlernText(f, 'text', this.sprache) || kennenlernText(s, 'titel', this.sprache);
    this.fehlt(wofuer ? `${wofuer}: ${was}` : was, lage, { kurz: was });
  }

  /**
   * „Strom: Anbieter und Zählernummer“: was bei einem Vertrag noch leer ist. Weiter geht es trotzdem. Kümmert sich jemand
   * anderes, erfährt es nur diese Person (#2657).
   */
  zeileOffen(f: FrageAngabe, lage: Lage & { zeile: Zeile }, mappen: string[]) {
    const wer = this.wer(lage.zeile);
    const { anbieter, nummer } = lage.zeile;
    const leer = [...(anbieter?.trim() ? [] : [anbieterName()]), ...(nummer?.trim() ? [] : [nummerName(f, this.sprache)])];
    if (!wer || !leer.length) return;
    const was = new Intl.ListFormat(this.sprache, { type: 'conjunction' }).format(leer);
    this.fehlt(`${lage.wert}: ${was}`, lage, { kurz: was, mappen, fremd: wer !== this.d.stand.ich });
  }

  /** Seite weitergegeben: Ihre Mappe entsteht hier nicht, ihr Paket wird trotzdem gebraucht. */
  weitergegeben(m: MappenAngabe, stelle: Stelle) {
    if (m.kennung) this.fremd.add(mappenSchluessel(m.typ, antwortSchluessel(m.kennung, stelle)));
    this.dazu(this.texte.pakete, paketVon(m.typ));
  }

  alle(folgen: Folge[] | undefined, lage: Lage) {
    const da = (folgen ?? []).filter((f) => this.gilt(f, lage));
    // Erst die Mappen: Was fehlt, gehört zu der, die daneben entsteht.
    const mappen = da.flatMap((f) => ('mappe' in f ? [this.mappe(f.mappe, lage)] : []));
    for (const f of da) this.nimm(f, lage, mappen);
    return mappen;
  }

  private gilt(f: Folge, { stelle, zeile }: Lage): boolean {
    const eigen: Record<string, Antwort | undefined> = zeile
      ? { zeile: [zeile.zeile], wer: zeile.wer ? [zeile.wer] : undefined, anbieter: zeile.anbieter, nummer: zeile.nummer }
      : {};
    const lies = (frage: string) => (frage in eigen ? eigen[frage] : this.d.lies(frage, stelle));
    return (f.wenn ?? []).every((b) => trifftZu(b, lies(b.frage), stelle.person ?? this.d.stand.ich));
  }

  private nimm(f: Folge, lage: Lage, mappen: string[]) {
    const x = this.texte;
    const text = (feld: string) => einsetzen(kennenlernText(f, feld as keyof Folge, this.sprache), this.platz(lage));
    if ('paket' in f) {
      this.dazu(x.pakete, f.paket);
      this.dazu((this.wegen[f.paket] ??= []), lage.wert);
    } else if ('mappe' in f) return;
    else if ('fehlt' in f) this.fehlt(text('fehlt'), lage, { mappen, zu: f.zu });
    else if ('naechstes' in f) this.dazu(x.naechstes, text('naechstes'));
    else this.dazu(x.notizen, text('notiz'));
  }

  /** Mappen mit dieser Kennung, die derselben Stelle im Gespräch zuerst. */
  private mitKennung(kennung: string, stelle: Stelle): string[] {
    const mit = (k: string) => [...this.teile.keys()].filter((x) => x.split(':').slice(3).join(':') === k);
    return [...mit(antwortSchluessel(kennung, stelle)), ...mit(kennung)];
  }

  private platz({ stelle, wert, zeile }: Lage): Platz {
    return (name, roh) => {
      const person = stelle.person ?? this.d.stand.ich;
      const fest: Record<string, string | undefined> = {
        wert,
        person,
        jahr: String(new Date().getFullYear()),
        ...this.namen(person),
        ...(zeile ? { anbieter: zeile.anbieter?.trim(), nummer: zeile.nummer?.trim(), wer: this.wer(zeile) } : {}),
      };
      if (name in fest) return fest[name] ?? '';
      return antwortText(this.d.frage(name), this.d.lies(name, stelle), this.sprache, roh);
    };
  }

  private wer = ({ wer }: Zeile) => (!wer || wer === JEMAND || wer === EXTRA ? '' : wer);

  /** Vor- und Nachname, wie bestätigt; ältere Antworten ohne Nachnamen bekommen den der Person, die antwortet. */
  private namen(person: string): { vorname: string; nachname: string } {
    if (person === this.d.stand.ich) return { vorname: person, nachname: this.d.stand.nachname ?? '' };
    const nachname = this.d.leute.find((m) => m.name === person)?.nachname;
    if (nachname !== undefined) return { vorname: person, nachname };
    const [vorname, ...rest] = person.trim().split(/\s+/);
    return { vorname, nachname: rest.join(' ') || (this.d.stand.nachname ?? '') };
  }

  /** Eine Mappe braucht das Paket ihres Mappentyps. Werte mit leerem Platzhalter fehlen; ohne Werte oder Namen keine Mappe. */
  mappe(m: MappenAngabe, lage: Lage): string {
    const wert = this.platz(lage);
    const werte: FolgeMappe['werte'] = {};
    for (const [feld, w] of Object.entries(m.werte)) {
      const v = this.wert(w, lage);
      if (v !== null) werte[feld] = v;
    }
    const name = einsetzen(m.name, wert);
    const kennung = m.kennung && `${antwortSchluessel(m.kennung, lage.stelle)}${zeilenOrt(lage.zeile)}`;
    const schluessel = mappenSchluessel(m.typ, kennung ?? JSON.stringify(werte));
    const alt = this.teile.get(schluessel);
    this.teile.set(schluessel, {
      schluessel,
      typ: m.typ,
      name: name ?? alt?.name ?? null,
      werte: { ...alt?.werte, ...werte },
      ...((m.gleich ?? alt?.gleich) ? { gleich: m.gleich ?? alt?.gleich } : {}),
    });
    if (this.teile.get(schluessel)!.name && Object.keys(werte).length) this.dazu(this.texte.pakete, paketVon(m.typ));
    return schluessel;
  }

  private wert(w: WertAngabe, lage: Lage): FolgeWert | null {
    if (typeof w === 'string') return einsetzen(w, this.platz(lage), true);
    if (typeof w !== 'object' || 'vorgabe' in w) return w;
    if ('mappe' in w) return { auf: this.mappe(w.mappe, lage) };
    if ('konto' in w) {
      const [konto] = this.leute(w.konto, lage);
      return konto ? { konto, nachname: this.namen(konto).nachname } : null;
    }
    const leute = this.leute('personen' in w ? w.personen : w.person, lage);
    const auf = leute.map((x) => this.mensch(x)).filter((x) => x !== null);
    if (!auf.length) return null;
    return { auf: 'personen' in w ? auf : auf[0] } as FolgeWert;
  }

  private leute(wen: string, lage: Lage): string[] {
    return wen === 'person' ? [lage.stelle.person ?? this.d.stand.ich] : texteAus(this.liesPerson(wen, lage)).filter(Boolean);
  }

  private liesPerson(frage: string, { stelle, zeile }: Lage): Antwort | undefined {
    if (frage === 'wer') return zeile && [this.wer(zeile)];
    const f = this.d.frage(frage);
    const wahl = f ? this.d.waehlbar(f) : [];
    return wahl.length === 1 ? wahl : this.d.lies(frage, stelle);
  }

  private menschSchluessel(person: string): string {
    return mappenSchluessel(PERSON.typ, antwortSchluessel(PERSON.kennung, person === this.d.stand.ich ? {} : { person }));
  }

  /** Verweis auf die Mappe eines Menschen aus dem Haushalt; ohne Nachnamen keine. */
  private mensch(person: string): string | null {
    const { vorname, nachname } = this.namen(person);
    if (!nachname) return null;
    const ich = person === this.d.stand.ich;
    const werte = { vorname, nachname, ...(ich ? {} : { beziehung: 'Familie' }) };
    // Die eigene Mappe hängt nicht am Vornamen: Er darf sich noch ändern.
    return this.mappe({ ...PERSON, name: `${vorname} ${nachname}`, werte }, { stelle: ich ? {} : { person }, wert: person });
  }
}

const mappenSchluessel = (typ: string, kennung: string) => `mappe:${typ}:${kennung}`;
const paketVon = (typ: string) => typ.slice(0, typ.indexOf(':'));
/** Schlüssel der eigenen Mappe „Person“; die der anderen tragen dahinter `@Vorname`. */
export const ICH_MAPPE = 'mappe:basis:person:person';
const PERSON = { typ: 'basis:person', kennung: 'person', gleich: ['vorname', 'nachname'] };
const zeilenOrt = (z: Zeile | undefined) => (z ? `/${z.zeile}${z.nr && z.nr > 1 ? `#${z.nr}` : ''}` : '');

/** Wofür die Folgen an der Frage selbst gelten: je Mensch, je Zeile oder einmal für die ganze Antwort. */
function einzeln(d: Durchgang, f: FrageAngabe, stelle: Stelle, sprache: string): Lage[] {
  const a = d.lies(f.schluessel, stelle);
  if (f.art === 'haushalt') return menschen(a).map((m) => ({ stelle: { person: m.name }, wert: m.name }));
  if (f.art === 'liste') return texteAus(a).map((x) => ({ stelle, wert: x.trim() }));
  if (f.art === 'zeilen') return zeilenVon(d, f, a, stelle).map(({ text, zeile }) => ({ stelle, wert: zeilenName(text, zeile), zeile }));
  if (f.aus) return gewaehlt(f, a).map((x) => ({ stelle, wert: x.text }));
  return [{ stelle, wert: antwortText(f, a, sprache) }];
}
const gewaehlt = (f: FrageAngabe, a: Antwort | undefined) => (f.antworten ?? []).filter((x) => texteAus(a).includes(x.schluessel));

/** Folgen einer Seite: erst ihre Mappe, dann Frage für Frage. */
function seite(d: Durchgang, sammler: Sammler, { seite: s, fragen, person, nr, an }: Schritt, sprache: string) {
  const stelle: Stelle = { ...(person ? { person } : {}), ...(nr ? { nr } : {}) };
  if (an) {
    if (s.mappe) sammler.weitergegeben(s.mappe, stelle);
    return;
  }
  const mappe = s.mappe && sammler.mappe(s.mappe, { stelle, wert: '' });
  const ort = { stelle, ...(mappe ? { mappe } : {}) };
  for (const f of fragen) {
    const a = d.lies(f.schluessel, stelle);
    if (d.fehltNoch(f, stelle)) sammler.angabeFehlt(f, s, { ...ort, wert: '' });
    // Eine Zeile zählt auch, solange niemand dabeisteht: Der Vertrag ist ja da.
    if (!istGefuellt(a) && f.art !== 'zeilen') continue;
    for (const x of einzeln(d, f, stelle, sprache)) {
      const lage = { ...ort, ...x };
      const mappen = sammler.alle(f.folgt, lage);
      if (lage.zeile) sammler.zeileOffen(f, { ...lage, zeile: lage.zeile }, mappen);
    }
    // Bei `aus` sind die Antworten Zeilen einer Liste und haben selbst keine Folgen.
    if (!f.aus) for (const x of gewaehlt(f, a)) sammler.alle(x.folgt, { ...ort, wert: kennenlernText(x, 'text', sprache) });
  }
}

/** Alle Zeilen einer Frage „zeilen“, in Reihenfolge; ohne Antwort eine leere. */
export const zeilenVon = (d: Durchgang, f: FrageAngabe, a: Antwort | undefined, stelle: Stelle): Array<{ text: string; zeile: Zeile }> =>
  d.zeilen(f, stelle).flatMap(({ schluessel, text }) => {
    const da = zeilenAus(a).filter((z) => z.zeile === schluessel);
    return (da.length ? da : [{ zeile: schluessel }]).map((zeile) => ({ text, zeile }));
  });

/** Wie das Feld für die Nummer heißt: „Zählernummer“, sonst „Vertragsnummer“. */
export const nummerName = (f: FrageAngabe, sprache: string) =>
  kennenlernText(f, 'nummer', sprache) || t('gemeinsam.kennenlernen.zeile.nummer');

export const anbieterName = () => t('gemeinsam.kennenlernen.zeile.anbieter');

/** „Handy“, beim zweiten Mal „Handy (2)“. */
export const zeilenName = (text: string, { nr }: Pick<Zeile, 'nr'>) => (nr && nr > 1 ? `${text} (${nr})` : text);

/** Rechnet aus, was Ablago nach diesen Antworten vorbereiten kann. `ohneVertrauliches`: für Spickzettel und Übersicht. */
export function folgenAus(k: Kennenlernen, stand: GespraechStand, sprache = 'de', o: { ohneVertrauliches?: boolean } = {}): Folgen {
  const d = new Durchgang(k, stand, sprache);
  const sammler = new Sammler(d, sprache);
  for (const x of d.schritte) if (!o.ohneVertrauliches || !x.thema?.vertraulich) seite(d, sammler, x, sprache);
  return sammler.folgen();
}

/**
 * Wohin ein gemerkter nächster Schritt führt (#2589). Gelesen aus den Fragen von heute statt aus dem Gemerkten: So bekommt
 * auch den Weg, wer sich vor der neuen Fassung des Pakets eingerichtet hat – in jeder Sprache.
 */
export function wohin(k: Kennenlernen, text: string): Wohin | undefined {
  for (const f of alleSeiten(k).flatMap((s) => s.fragen))
    for (const x of [...(f.folgt ?? []), ...(f.antworten ?? []).flatMap((a) => a.folgt ?? [])])
      if ('naechstes' in x && x.wohin && [x.naechstes, ...Object.values(x.beschriftungen ?? {}).map((b) => b.naechstes)].includes(text))
        return x.wohin;
  return undefined;
}
