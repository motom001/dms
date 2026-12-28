/**
 * Prüfung von `inhalt.kennenlernen` (#2519), streng wie Ablago beim Installieren: Unbekannte Angaben, doppelte Schlüssel,
 * Bedingungen auf spätere oder unbekannte Fragen, Platzhalter ohne Bedeutung und zu lange Texte sind Fehler, jeder mit
 * der Stelle in der Datei. Pakete und Mappentypen in den Folgen müssen nicht installiert sein: Gefragt wird ja, bevor
 * sie dazukommen.
 */
import { PAKET_ID, SCHLUESSEL, TYPVERWEIS } from './kennungen';
import {
  BILDER,
  KENNENLERN_PLATZHALTER,
  WOHIN,
  type AntwortAngabe,
  type Bedingung,
  type Folge,
  type FrageAngabe,
  type FrageArt,
  type Kennenlernen,
  type MappenAngabe,
  type SeiteAngabe,
  type ThemaAngabe,
  type Uebersetzung,
  type WertAngabe,
} from './kennenlernen';
import { t } from './texte';

/** Größte Datei mit den Fragen. */
export const KENNENLERNEN_DATEI_MAX = 256 * 1024;
const SEITEN_MAX = 12;
const THEMEN_MAX = 20;
const MINUTEN_MAX = 60;
const FRAGEN_MAX = 12;
const ANTWORTEN_MAX = 40;
const AUS_MAX = 5;
/** Eine Mappe in einer Mappe, mehr nicht. */
const TIEFE_MAX = 2;
const FOLGEN_MAX = 20;
const BEDINGUNGEN_MAX = 5;
const WERTE_MAX = 20;

const TITEL_MAX = 120;
const TEXT_MAX = 300;
const KURZ_MAX = 80;

const SPRACHE = /^[a-z]{2}(-[A-Za-z]{2,4})?$/;
const ARTEN: readonly FrageArt[] = ['auswahl', 'eingabe', 'zahl', 'haushalt', 'datum', 'liste', 'personen', 'zeilen'];
/** Haben in Texten eine eigene Bedeutung und sind deshalb keine Schlüssel einer Frage. */
const VERGEBEN = ['wert', 'person', 'name', 'vorname', 'nachname', 'nr', 'jahr', 'zeile', 'wer', 'anbieter', 'nummer'];
/** In den Folgen von „zeilen“ dazu: was in der Zeile steht. */
const IN_ZEILEN: ReadonlyArray<[string, string]> = [
  ['zeile', 'auswahl'],
  ['wer', 'personen'],
  ['anbieter', 'eingabe'],
  ['nummer', 'eingabe'],
];
const FOLGEN = ['paket', 'mappe', 'fehlt', 'naechstes', 'notiz'] as const;
const PRUEFUNGEN = ['eine_von', 'keine_von', 'ab', 'gefuellt', 'andere'] as const;

type Roh = Record<string, unknown>;
const istObj = (v: unknown): v is Roh => !!v && typeof v === 'object' && !Array.isArray(v);

/** Ein Textfeld eines Eintrags. */
interface TextRegel {
  max: number;
  pflicht?: boolean;
  /** Erlaubte Platzhalter. */
  mit?: readonly string[];
}

/** Was man von einer Frage wissen muss, um Bedingungen und Platzhalter zu prüfen. */
interface Bekannt {
  art: string;
  antworten: string[];
  /** Stelle im Gespräch: Bedingungen dürfen nur auf Früheres zeigen. */
  platz: number;
}

/** Seiten der kurzen Fragen und aller Themen, noch ungeprüft. */
const roheSeiten = (roh: Roh): unknown[] => [
  ...(Array.isArray(roh.seiten) ? roh.seiten : []),
  ...(Array.isArray(roh.themen) ? roh.themen : []).flatMap((x) => (istObj(x) && Array.isArray(x.seiten) ? x.seiten : [])),
];

/** Liest vorab alle Fragen, damit Folgen auch auf spätere zeigen dürfen und Bedingungen das nicht tun. */
function sammleFragen(roh: Roh): Map<string, Bekannt> {
  const aus = new Map<string, Bekannt>();
  let platz = 0;
  for (const s of roheSeiten(roh)) {
    for (const f of istObj(s) && Array.isArray(s.fragen) ? s.fragen : []) {
      platz++;
      if (!istObj(f) || typeof f.schluessel !== 'string' || aus.has(f.schluessel)) continue;
      const antworten = Array.isArray(f.antworten) ? f.antworten.filter(istObj).map((a) => String(a.schluessel)) : [];
      aus.set(f.schluessel, { art: String(f.art), antworten, platz });
    }
  }
  return aus;
}

/** Fragen, auf die etwas zeigt: Bedingungen, `aus`, Verweise auf Menschen und Platzhalter. */
function genannteFragen(v: unknown): string[] {
  if (typeof v === 'string') return [...v.matchAll(KENNENLERN_PLATZHALTER)].map((x) => x[1]);
  if (Array.isArray(v)) return v.flatMap(genannteFragen);
  if (!istObj(v)) return [];
  const direkt = [v.frage, v.person, v.personen, v.konto, ...(Array.isArray(v.aus) ? v.aus : [])].filter((x) => typeof x === 'string');
  return [...direkt, ...Object.values(v).flatMap(genannteFragen)];
}

/** Angaben, die nur eine Art von Frage kennt: ein Text, ein Schalter, feste Werte oder etwas Eigenes. */
type Eigenes = Record<string, 'text' | 'schalter' | 'eigen' | string[]>;
const WEN = ['alle', 'erwachsene'];
const EIGENE: Partial<Record<FrageArt, Eigenes>> = {
  auswahl: { antworten: 'eigen', aus: 'eigen', mehrere: 'schalter', dicht: 'schalter' },
  eingabe: { nachsehen: 'schalter', ich: ['vorname', 'nachname'], neben: 'schalter', schmal: 'schalter' },
  datum: { genau: ['monat', 'monatsanfang'], nachsehen: 'schalter' },
  liste: { plus: 'text' },
  personen: { mehrere: 'schalter', wen: WEN },
  zeilen: { aus: 'eigen', wen: WEN, nummer: 'text', extra: 'text', weitere: 'text' },
};

/** Schon vergebene Schlüssel. */
interface Schon {
  seiten: Set<string>;
  fragen: Set<string>;
  themen: Set<string>;
  ich: Set<string>;
}

class Pruefung {
  readonly fehler: string[] = [];
  private platz = 0;
  /** Was in den Folgen einer Frage „zeilen“ zusätzlich gilt. */
  private inZeile = new Map<string, Bekannt>();

  constructor(private readonly fragen: Map<string, Bekannt>) {}

  private melde(wo: string, text: string) {
    this.fehler.push(wo ? `${wo}: ${text}` : text);
  }

  private nurBekannte(o: Roh, erlaubt: readonly string[], wo: string) {
    const fremd = Object.keys(o).filter((k) => !erlaubt.includes(k));
    if (fremd.length) this.melde(wo, t('gemeinsam.kennenlernen.unbekannt', { wert: fremd.join(', ') }));
  }

  /** Ein Text: Form, Länge, Platzhalter. */
  private text(v: unknown, name: string, wo: string, r: TextRegel): string | undefined {
    if (v === undefined && !r.pflicht) return undefined;
    if (typeof v !== 'string' || !v.trim() || v.length > r.max) {
      this.melde(wo, t('gemeinsam.kennenlernen.text', { name, max: r.max }));
      return undefined;
    }
    for (const [, p] of v.matchAll(KENNENLERN_PLATZHALTER))
      if (!r.mit?.includes(p)) this.melde(wo, t('gemeinsam.kennenlernen.platzhalter', { name, wert: p }));
    return v.trim();
  }

  /** Alle Texte eines Eintrags und ihre Übersetzungen unter `beschriftungen`. */
  private texte(o: Roh, regeln: Record<string, TextRegel>, wo: string): Record<string, string> & { beschriftungen?: Uebersetzung } {
    const aus: Record<string, string> = {};
    for (const [name, r] of Object.entries(regeln)) {
      const x = this.text(o[name], name, wo, r);
      if (x) aus[name] = x;
    }
    const b = this.uebersetzung(o, regeln, wo);
    return (b ? { ...aus, beschriftungen: b } : aus) as Record<string, string> & { beschriftungen?: Uebersetzung };
  }

  private uebersetzung(o: Roh, regeln: Record<string, TextRegel>, wo: string): Uebersetzung | undefined {
    if (o.beschriftungen === undefined) return undefined;
    const aus: Uebersetzung = {};
    const sprachen = istObj(o.beschriftungen) ? Object.entries(o.beschriftungen) : [];
    if (!sprachen.length) this.melde(wo, t('gemeinsam.kennenlernen.beschriftungen'));
    for (const [s, x] of sprachen) {
      if (!SPRACHE.test(s) || s === 'de' || !istObj(x)) {
        this.melde(wo, t('gemeinsam.kennenlernen.beschriftungen'));
        continue;
      }
      const dort = `${wo}.beschriftungen.${s}`;
      // Übersetzt wird nur, was auch auf Deutsch dasteht.
      this.nurBekannte(
        x,
        Object.keys(regeln).filter((k) => o[k] !== undefined),
        dort,
      );
      aus[s] = {};
      for (const [name, r] of Object.entries(regeln)) {
        const text = this.text(x[name], name, dort, { ...r, pflicht: false });
        if (text) aus[s][name] = text;
      }
    }
    return Object.keys(aus).length ? aus : undefined;
  }

  /** Eine Liste von Objekten mit `min` bis `max` Einträgen; sonst ein Fehler und leer. */
  private liste(v: unknown, name: string, wo: string, min: number, max: number): Roh[] {
    if (Array.isArray(v) && v.length >= min && v.length <= max && v.every(istObj)) return v;
    this.melde(wo, t('gemeinsam.kennenlernen.liste', { name, min, max }));
    return [];
  }

  private schluessel(v: unknown, wo: string, schon: Set<string>): string {
    const k = typeof v === 'string' ? v : '';
    if (!SCHLUESSEL.test(k) || VERGEBEN.includes(k)) this.melde(wo, t('gemeinsam.kennenlernen.schluessel', { wert: k }));
    else if (schon.has(k)) this.melde(wo, t('gemeinsam.kennenlernen.schluessel-doppelt', { wert: k }));
    schon.add(k);
    return k;
  }

  /** `wenn`: eine Bedingung oder mehrere. `ueberall`: auch auf spätere Fragen (Folgen rechnet Ablago am Schluss). */
  private wenn(v: unknown, wo: string, ueberall = false): Bedingung[] | undefined {
    if (v === undefined) return undefined;
    const roh = this.liste(istObj(v) ? [v] : v, 'wenn', wo, 1, BEDINGUNGEN_MAX);
    for (const b of roh) this.bedingung(b, wo, ueberall);
    return roh as unknown as Bedingung[];
  }

  private bedingung(b: Roh, wo: string, ueberall: boolean) {
    this.nurBekannte(b, ['frage', ...PRUEFUNGEN, ...(b.ab !== undefined ? ['art'] : [])], `${wo}.wenn`);
    const name = String(b.frage ?? '');
    const frage = this.inZeile.get(name) ?? this.fragen.get(name);
    if (!frage || (!ueberall && frage.platz >= this.platz)) {
      this.melde(wo, t('gemeinsam.kennenlernen.wenn-frage', { wert: name }));
      return;
    }
    const arten = PRUEFUNGEN.filter((k) => b[k] !== undefined);
    if (arten.length !== 1 || !this.pruefungPasst(b, arten[0], frage)) {
      this.melde(wo, t('gemeinsam.kennenlernen.wenn-pruefung', { wert: name }));
      return;
    }
    if (this.inZeile.has(name) || (arten[0] !== 'eine_von' && arten[0] !== 'keine_von')) return;
    const fremd = (b[arten[0]] as string[]).filter((x) => !frage.antworten.includes(x));
    if (fremd.length) this.melde(wo, t('gemeinsam.kennenlernen.wenn-antwort', { frage: name, wert: fremd.join(', ') }));
  }

  /** Passt die Prüfung zur Art der Frage? Antworten nur bei Auswahl, `ab` bei Zahl und Haushalt. */
  private pruefungPasst(b: Roh, art: (typeof PRUEFUNGEN)[number], frage: Bekannt): boolean {
    if (art === 'gefuellt') return b.gefuellt === true;
    if (art === 'andere') return typeof b.andere === 'boolean' && frage.art === 'personen';
    if (art === 'ab') {
      if (!Number.isInteger(b.ab) || (b.ab as number) < 1) return false;
      if (frage.art === 'haushalt') return b.art === undefined || b.art === 'kind' || b.art === 'erwachsen';
      return ['zahl', 'liste', 'personen'].includes(frage.art) && b.art === undefined;
    }
    const werte = b[art];
    const waehlbar = frage.art === 'auswahl' || this.inZeile.has(String(b.frage));
    return waehlbar && Array.isArray(werte) && werte.length > 0 && werte.every((x) => typeof x === 'string');
  }

  private folgt(v: unknown, wo: string): Folge[] | undefined {
    if (v === undefined) return undefined;
    return this.liste(v, 'folgt', wo, 1, FOLGEN_MAX).map((f, i) => this.folge(f, `${wo}.folgt[${i}]`));
  }

  private folge(f: Roh, wo: string): Folge {
    const was = FOLGEN.filter((k) => f[k] !== undefined);
    const wenn = this.wenn(f.wenn, wo, true);
    const dazu = wenn ? { wenn } : {};
    this.nurBekannte(
      f,
      [...FOLGEN, 'wenn', 'beschriftungen', ...(f.naechstes === undefined ? [] : ['wohin']), ...(f.fehlt === undefined ? [] : ['zu'])],
      wo,
    );
    if (was.length !== 1) {
      this.melde(wo, t('gemeinsam.kennenlernen.folge', { liste: FOLGEN.join(', ') }));
      return { notiz: '' };
    }
    const art = was[0];
    if (art === 'paket' || art === 'mappe') {
      if (f.beschriftungen !== undefined) this.melde(wo, t('gemeinsam.kennenlernen.unbekannt', { wert: 'beschriftungen' }));
      return art === 'paket' ? { paket: this.paket(f.paket, wo), ...dazu } : { mappe: this.mappe(f.mappe, wo), ...dazu };
    }
    const wohin = WOHIN.find((x) => x === f.wohin);
    if (art === 'naechstes' && f.wohin !== undefined && !wohin)
      this.melde(wo, t('gemeinsam.kennenlernen.unbekannt', { wert: `wohin: ${String(f.wohin)}` }));
    const zu = art === 'fehlt' ? f.zu : undefined;
    if (zu !== undefined && !(typeof zu === 'string' && SCHLUESSEL.test(zu)))
      this.melde(wo, t('gemeinsam.kennenlernen.mappe-feld', { wert: `zu: ${String(zu)}` }));
    const texte = this.texte(f, { [art]: { max: TITEL_MAX, pflicht: true, mit: this.platzhalter() } }, wo);
    return { ...texte, ...(wohin ? { wohin } : {}), ...(zu ? { zu } : {}), ...dazu } as unknown as Folge;
  }

  private platzhalter(): string[] {
    return ['wert', 'person', 'vorname', 'nachname', 'jahr', ...this.inZeile.keys(), ...this.fragen.keys()];
  }

  private paket(v: unknown, wo: string): string {
    if (typeof v === 'string' && PAKET_ID.test(v)) return v;
    this.melde(wo, t('gemeinsam.kennenlernen.paket', { wert: String(v) }));
    return '';
  }

  private mappe(v: unknown, wo: string, tiefe = 1, mehr: string[] = []): MappenAngabe {
    const roh = istObj(v) ? v : {};
    const typ = typeof roh.typ === 'string' ? roh.typ : '';
    const felder = istObj(roh.werte) ? Object.entries(roh.werte) : [];
    this.nurBekannte(roh, ['typ', 'name', 'kennung', 'gleich', 'werte', ...mehr], `${wo}.mappe`);
    const name = this.text(roh.name, 'mappe.name', wo, { max: TITEL_MAX, pflicht: true, mit: this.platzhalter() }) ?? '';
    if (!typ.includes(':') || !TYPVERWEIS.test(typ)) this.melde(wo, t('gemeinsam.kennenlernen.mappe-typ', { wert: typ }));
    if (!felder.length || felder.length > WERTE_MAX) this.melde(wo, t('gemeinsam.kennenlernen.mappe-werte', { max: WERTE_MAX }));
    const werte: Record<string, WertAngabe> = {};
    for (const [feld, w] of felder) {
      if (!SCHLUESSEL.test(feld)) this.melde(wo, t('gemeinsam.kennenlernen.mappe-feld', { wert: feld }));
      else werte[feld] = this.wert(w, feld, wo, tiefe);
    }
    return { typ, name, ...this.wiederfinden(roh, werte, wo), werte };
  }

  /** Woran Ablago eine Mappe wiedererkennt: `kennung` im Gespräch, `gleich` unter den vorhandenen Mappen. */
  private wiederfinden({ kennung, gleich }: Roh, werte: MappenAngabe['werte'], wo: string): Pick<MappenAngabe, 'kennung' | 'gleich'> {
    if (kennung !== undefined && !(typeof kennung === 'string' && SCHLUESSEL.test(kennung)))
      this.melde(wo, t('gemeinsam.kennenlernen.mappe-feld', { wert: String(kennung) }));
    if (gleich !== undefined && !(Array.isArray(gleich) && gleich.length && gleich.every((x) => String(x) in werte)))
      this.melde(wo, t('gemeinsam.kennenlernen.mappe-gleich'));
    return {
      ...(typeof kennung === 'string' ? { kennung } : {}),
      ...(Array.isArray(gleich) ? { gleich: gleich as string[] } : {}),
    };
  }

  /** Ein Wert: fest, mit Platzhaltern oder ein Verweis auf eine Mappe, einen Menschen oder eine Vorgabe. */
  private wert(w: unknown, feld: string, wo: string, tiefe: number): WertAngabe {
    if (typeof w === 'number' || typeof w === 'boolean') return w;
    if (!istObj(w)) return this.text(w, `werte.${feld}`, wo, { max: TEXT_MAX, pflicht: true, mit: this.platzhalter() }) ?? '';
    const [art, ...rest] = Object.keys(w);
    if (!rest.length) {
      if (art === 'mappe' && tiefe < TIEFE_MAX) return { mappe: this.mappe(w.mappe, `${wo}.${feld}`, tiefe + 1) };
      if (art === 'vorgabe' && typeof w.vorgabe === 'string' && TYPVERWEIS.test(w.vorgabe)) return { vorgabe: w.vorgabe };
      if (art === 'person' && this.zeigtAufMensch(w.person)) return { person: w.person as string };
      if (art === 'personen' && this.zeigtAufMensch(w.personen)) return { personen: w.personen as string };
      if (art === 'konto' && this.zeigtAufMensch(w.konto)) return { konto: w.konto as string };
    }
    this.melde(wo, t('gemeinsam.kennenlernen.mappe-verweis', { wert: feld }));
    return '';
  }

  private zeigtAufMensch(v: unknown): boolean {
    if (typeof v !== 'string') return false;
    return v === 'person' || (this.inZeile.get(v) ?? this.fragen.get(v))?.art === 'personen';
  }

  private antwort(a: Roh, wo: string, schon: Set<string>): AntwortAngabe {
    this.nurBekannte(a, ['schluessel', 'text', 'sagt', 'bild', 'allein', 'wenn', 'folgt', 'beschriftungen'], wo);
    if (a.allein !== undefined && typeof a.allein !== 'boolean') this.melde(wo, t('gemeinsam.kennenlernen.ja-nein', { name: 'allein' }));
    const bild = BILDER.find((x) => x === a.bild);
    if (a.bild !== undefined && !bild) this.melde(wo, t('gemeinsam.kennenlernen.bild', { wert: String(a.bild), liste: BILDER.join(', ') }));
    const wenn = this.wenn(a.wenn, wo);
    const folgt = this.folgt(a.folgt, wo);
    return {
      schluessel: this.schluessel(a.schluessel, wo, schon),
      ...(this.texte(a, { text: { max: KURZ_MAX, pflicht: true }, sagt: { max: KURZ_MAX } }, wo) as { text: string }),
      ...(bild ? { bild } : {}),
      ...(a.allein === true ? { allein: true } : {}),
      ...(wenn ? { wenn } : {}),
      ...(folgt ? { folgt } : {}),
    };
  }

  private frage(f: Roh, wo: string, schon: Set<string>, erste: boolean): FrageAngabe {
    this.platz++;
    const art = ARTEN.find((x) => x === f.art);
    if (!art) this.melde(wo, t('gemeinsam.kennenlernen.art', { wert: String(f.art ?? ''), liste: ARTEN.join(', ') }));
    const eigen = art ? EIGENE[art] : {};
    this.nurBekannte(
      f,
      [
        'schluessel',
        'art',
        'text',
        'beispiel',
        'hinweis',
        'kurz',
        'still',
        'leer',
        'voll',
        'wenn',
        'folgt',
        'beschriftungen',
        ...Object.keys(eigen ?? {}),
      ],
      wo,
    );
    const wenn = this.wenn(f.wenn, wo);
    if (art === 'zeilen') this.inZeile = new Map(IN_ZEILEN.map(([k, a]) => [k, { art: a, antworten: [], platz: 0 }]));
    const folgt = this.folgt(f.folgt, wo);
    this.inZeile = new Map();
    if (f.still !== undefined && typeof f.still !== 'boolean') this.melde(wo, t('gemeinsam.kennenlernen.ja-nein', { name: 'still' }));
    const regeln: Record<string, TextRegel> = {
      text: { max: TITEL_MAX, pflicht: !erste, mit: ['name', 'person'] },
      beispiel: { max: KURZ_MAX },
      hinweis: { max: TEXT_MAX },
      kurz: { max: KURZ_MAX },
      leer: { max: TITEL_MAX },
      voll: { max: TITEL_MAX, mit: ['wert'] },
      ...Object.fromEntries(Object.keys(eigen ?? {}).flatMap((k) => (eigen![k] === 'text' ? [[k, { max: KURZ_MAX }]] : []))),
    };
    return {
      schluessel: this.schluessel(f.schluessel, wo, schon),
      art: art ?? 'eingabe',
      ...this.texte(f, regeln, wo),
      ...this.eigenes(f, eigen ?? {}, wo),
      ...(f.still === true ? { still: true } : {}),
      ...(wenn ? { wenn } : {}),
      ...(folgt ? { folgt } : {}),
    };
  }

  /** Was nur eine Art von Frage kennt: Schalter, feste Werte, Antworten und Quellen. */
  private eigenes(f: Roh, eigen: Eigenes, wo: string): Partial<FrageAngabe> {
    const aus: Roh = {};
    for (const [name, form] of Object.entries(eigen)) {
      const v = f[name];
      if (form === 'schalter' && v !== undefined && typeof v !== 'boolean') this.melde(wo, t('gemeinsam.kennenlernen.ja-nein', { name }));
      if (Array.isArray(form) && v !== undefined && !form.includes(v as string))
        this.melde(wo, t('gemeinsam.kennenlernen.eines-von', { name, liste: form.join(', ') }));
      if (v !== undefined && v !== false && form !== 'text') aus[name] = v;
    }
    if ('antworten' in eigen && f.aus === undefined) aus.antworten = this.antworten(f, wo);
    else if (f.antworten !== undefined) this.melde(wo, t('gemeinsam.kennenlernen.unbekannt', { wert: 'antworten' }));
    if ('aus' in eigen && (f.aus !== undefined || !('antworten' in eigen))) aus.aus = this.aus(f, wo, 'antworten' in eigen);
    return aus as Partial<FrageAngabe>;
  }

  private antworten(f: Roh, wo: string): AntwortAngabe[] {
    const schon = new Set<string>();
    return this.liste(f.antworten, 'antworten', wo, 1, ANTWORTEN_MAX).map((a, i) => this.antwort(a, `${wo}.antworten[${i}]`, schon));
  }

  /** `aus`: frühere Listen, bei „zeilen“ auch Auswahlen. */
  private aus(f: Roh, wo: string, nurListen: boolean): string[] {
    const l = Array.isArray(f.aus) ? f.aus.map(String) : [];
    const passt = (k: string) => {
      const frage = this.fragen.get(k);
      return !!frage && frage.platz < this.platz && (frage.art === 'liste' || (!nurListen && frage.art === 'auswahl'));
    };
    if (l.length && l.length <= AUS_MAX && l.every(passt)) return l;
    this.melde(wo, t('gemeinsam.kennenlernen.aus', { max: AUS_MAX }));
    return [];
  }

  private seite(s: Roh, wo: string, schon: Schon, vertraulich = false): SeiteAngabe {
    const mit = s.je === undefined ? ['name'] : ['name', 'person'];
    const regeln = {
      titel: { max: TITEL_MAX, pflicht: true, mit },
      wozu: { max: TEXT_MAX, pflicht: true, mit },
      titel_mehrere: { max: TITEL_MAX, mit },
      wozu_mehrere: { max: TEXT_MAX, mit },
    };
    this.nurBekannte(
      s,
      [
        'schluessel',
        ...Object.keys(regeln),
        'teil',
        'andere',
        'je',
        'mehr',
        'mappe',
        'weiter',
        'rechte',
        'wenn',
        'fragen',
        'beschriftungen',
      ],
      wo,
    );
    if (s.je !== undefined && s.je !== 'kind' && s.je !== 'erwachsen')
      this.melde(wo, t('gemeinsam.kennenlernen.eines-von', { name: 'je', liste: 'kind, erwachsen' }));
    if (s.teil !== undefined && s.teil !== 'alle' && s.teil !== 'ich') this.melde(wo, t('gemeinsam.kennenlernen.teil'));
    if (s.rechte !== undefined && typeof s.rechte !== 'boolean') this.melde(wo, t('gemeinsam.kennenlernen.ja-nein', { name: 'rechte' }));
    // Bedingungen der Seite zeigen auf frühere Seiten: vor der ersten eigenen Frage prüfen.
    this.platz++;
    const wenn = this.wenn(s.wenn, wo);
    this.platz--;
    const roh = this.liste(s.fragen, 'fragen', wo, 1, FRAGEN_MAX);
    const andere = this.andere(s, wo);
    const mehr = this.mehr(s.mehr, wo);
    const mappe = this.seitenmappe(s.mappe, wo);
    const weiter = this.weiter(s, wo, vertraulich);
    this.eigenerName(s, roh.filter(istObj), wo, schon);
    return {
      schluessel: this.schluessel(s.schluessel, wo, schon.seiten),
      ...(this.texte(s, regeln, wo) as { titel: string; wozu: string }),
      teil: s.teil === 'ich' ? 'ich' : 'alle',
      ...(andere ? { andere } : {}),
      ...(s.je === 'kind' || s.je === 'erwachsen' ? { je: s.je } : {}),
      ...(mehr ? { mehr } : {}),
      ...(mappe ? { mappe } : {}),
      ...(weiter ? { weiter } : {}),
      ...(s.rechte === true ? { rechte: true } : {}),
      ...(wenn ? { wenn } : {}),
      fragen: roh.map((f, i) => this.frage(f, `${wo}.fragen[${i}]`, schon.fragen, i === 0)),
    };
  }

  /** `ich`: der eigene Name, je einmal und nur auf einer kurzen Seite, die es genau einmal gibt. */
  private eigenerName(s: Roh, fragen: Roh[], wo: string, schon: Schon) {
    const da = fragen.flatMap((f) => (f.ich === undefined ? [] : [String(f.ich)]));
    const einmal = [s.je, s.andere, s.mehr, s.weiter].every((x) => x === undefined) && wo.startsWith('seiten[');
    if (da.some((x, i) => schon.ich.has(x) || da.indexOf(x) !== i) || (da.length && !einmal))
      this.melde(wo, t('gemeinsam.kennenlernen.ich'));
    for (const x of da) schon.ich.add(x);
  }

  /** `mehr`: „Es gibt noch ein weiteres …“ mit dem Titel der nächsten Seite. */
  private mehr(v: unknown, wo: string): SeiteAngabe['mehr'] {
    if (v === undefined) return undefined;
    const dort = `${wo}.mehr`;
    const roh = istObj(v) ? v : {};
    this.nurBekannte(roh, ['text', 'titel', 'beschriftungen'], dort);
    const regeln = { text: { max: TITEL_MAX, pflicht: true }, titel: { max: TITEL_MAX, pflicht: true, mit: ['name', 'person', 'nr'] } };
    return this.texte(roh, regeln, dort) as unknown as NonNullable<SeiteAngabe['mehr']>;
  }

  /** `mappe` an einer Seite: die Mappe, die dort entsteht, mit ihrem Reiter und dem Namen, solange noch keiner dasteht. */
  private seitenmappe(v: unknown, wo: string): SeiteAngabe['mappe'] {
    if (v === undefined) return undefined;
    const roh = istObj(v) ? v : {};
    const regeln = { reiter: { max: KURZ_MAX, pflicht: true }, leer: { max: KURZ_MAX, pflicht: true, mit: ['name', 'person', 'nr'] } };
    const texte = this.texte(roh, regeln, `${wo}.mappe`) as unknown as { reiter: string; leer: string };
    return { ...this.mappe(v, wo, 1, ['reiter', 'leer', 'beschriftungen']), ...texte };
  }

  /**
   * `weiter`: „Mehr weiß …“ (#2523). Die gefragte Person sieht nur diese Seite: Ihre Fragen dürfen auf keine andere
   * zeigen. Den Haushalt, Vertrauliches und was nur die antwortende Person betrifft, gibt niemand weiter.
   */
  private weiter(s: Roh, wo: string, vertraulich: boolean): SeiteAngabe['weiter'] {
    if (s.weiter === undefined) return undefined;
    const dort = `${wo}.weiter`;
    const roh = istObj(s.weiter) ? s.weiter : {};
    this.nurBekannte(roh, ['kurz', 'ueber', 'beschriftungen'], dort);
    const fragen = Array.isArray(s.fragen) ? s.fragen.filter(istObj) : [];
    const nurFuerMich = s.teil === 'ich' && s.andere === undefined;
    if (vertraulich || nurFuerMich || s.je !== undefined || fragen.some((f) => f.art === 'haushalt'))
      this.melde(dort, t('gemeinsam.kennenlernen.weiter-nicht'));
    const eigene = fragen.map((f) => String(f.schluessel));
    const fremd = [...new Set(genannteFragen([s.mappe, fragen]))].filter((k) => this.fragen.has(k) && !eigene.includes(k));
    if (fremd.length) this.melde(dort, t('gemeinsam.kennenlernen.weiter-fremd', { liste: fremd.join(', ') }));
    const regeln = { kurz: { max: KURZ_MAX, pflicht: true }, ueber: { max: KURZ_MAX, pflicht: true } };
    return this.texte(roh, regeln, dort) as unknown as NonNullable<SeiteAngabe['weiter']>;
  }

  private thema(x: Roh, wo: string, schon: Schon): ThemaAngabe {
    const regeln = { titel: { max: KURZ_MAX, pflicht: true }, kurz: { max: TITEL_MAX, pflicht: true } };
    const eigene = ['schluessel', 'teil', 'minuten', 'vertraulich', 'kennt', 'wenn', 'seiten', 'beschriftungen'];
    this.nurBekannte(x, [...eigene, ...Object.keys(regeln)], wo);
    if (x.teil !== undefined && x.teil !== 'alle' && x.teil !== 'ich') this.melde(wo, t('gemeinsam.kennenlernen.teil'));
    if (x.vertraulich !== undefined && typeof x.vertraulich !== 'boolean')
      this.melde(wo, t('gemeinsam.kennenlernen.ja-nein', { name: 'vertraulich' }));
    const minuten = Number.isInteger(x.minuten) && (x.minuten as number) > 0 && (x.minuten as number) <= MINUTEN_MAX;
    if (x.minuten !== undefined && !minuten) this.melde(wo, t('gemeinsam.kennenlernen.minuten', { max: MINUTEN_MAX }));
    if (x.kennt !== undefined && !this.fragen.has(String(x.kennt)))
      this.melde(wo, t('gemeinsam.kennenlernen.wenn-frage', { wert: String(x.kennt) }));
    this.platz++;
    const wenn = this.wenn(x.wenn, wo);
    this.platz--;
    return {
      schluessel: this.schluessel(x.schluessel, wo, schon.themen),
      ...(this.texte(x, regeln, wo) as { titel: string; kurz: string }),
      teil: x.teil === 'ich' ? 'ich' : 'alle',
      ...(minuten ? { minuten: x.minuten as number } : {}),
      ...(x.vertraulich === true ? { vertraulich: true } : {}),
      ...(x.kennt !== undefined ? { kennt: String(x.kennt) } : {}),
      ...(wenn ? { wenn } : {}),
      seiten: this.liste(x.seiten, 'seiten', wo, 1, SEITEN_MAX).map((s, i) =>
        this.seite(s, `${wo}.seiten[${i}]`, schon, x.vertraulich === true),
      ),
    };
  }

  /** `andere`: dieselbe Seite für andere Erwachsene im Haushalt – nur bei `teil: ich`. */
  private andere(s: Roh, wo: string): SeiteAngabe['andere'] {
    if (s.andere === undefined) return undefined;
    if (!istObj(s.andere) || s.teil !== 'ich') {
      this.melde(wo, t('gemeinsam.kennenlernen.andere'));
      return undefined;
    }
    const dort = `${wo}.andere`;
    const mit = ['name', 'person'];
    this.nurBekannte(s.andere, ['titel', 'wozu', 'beschriftungen'], dort);
    return this.texte(
      s.andere,
      { titel: { max: TITEL_MAX, pflicht: true, mit }, wozu: { max: TEXT_MAX, mit } },
      dort,
    ) as unknown as NonNullable<SeiteAngabe['andere']>;
  }

  /** Begrüßung bzw. Dank: Titel und Text, bei der Begrüßung dazu die Bitte um Zeit. */
  private kopf(v: unknown, wo: string, namen: string[]): Record<string, string> {
    if (!istObj(v)) {
      this.melde(wo, t('gemeinsam.kennenlernen.kopf', { liste: namen.join(', ') }));
      return {};
    }
    this.nurBekannte(v, [...namen, 'beschriftungen'], wo);
    const regeln = Object.fromEntries(namen.map((n) => [n, { max: n === 'text' ? TEXT_MAX : TITEL_MAX, pflicht: true, mit: ['name'] }]));
    return this.texte(v, regeln, wo) as Record<string, string>;
  }

  gespraech(roh: Roh): Kennenlernen {
    this.nurBekannte(roh, ['fuer', 'vorstellung', 'dank', 'seiten', 'themen'], '');
    if (roh.fuer !== 'privat' && roh.fuer !== 'beruflich') this.melde('', t('gemeinsam.kennenlernen.fuer'));
    const schon = { seiten: new Set<string>(), fragen: new Set<string>(), themen: new Set<string>(), ich: new Set<string>() };
    return {
      fuer: roh.fuer === 'beruflich' ? 'beruflich' : 'privat',
      vorstellung: this.kopf(roh.vorstellung, 'vorstellung', ['titel', 'text', 'bitte']) as unknown as Kennenlernen['vorstellung'],
      dank: this.kopf(roh.dank, 'dank', ['titel', 'text']) as unknown as Kennenlernen['dank'],
      seiten: this.liste(roh.seiten, 'seiten', '', 1, SEITEN_MAX).map((s, i) => this.seite(s, `seiten[${i}]`, schon)),
      ...(roh.themen === undefined
        ? {}
        : { themen: this.liste(roh.themen, 'themen', '', 1, THEMEN_MAX).map((x, i) => this.thema(x, `themen[${i}]`, schon)) }),
    };
  }
}

/** Prüft die Datei eines Pakets. Bei Fehlern gibt es kein Gespräch, nur die Gründe. */
export function pruefeKennenlernen(roh: Record<string, unknown>): { gespraech?: Kennenlernen; fehler: string[] } {
  const p = new Pruefung(sammleFragen(roh));
  const gespraech = p.gespraech(roh);
  return p.fehler.length ? { fehler: p.fehler } : { gespraech, fehler: [] };
}
