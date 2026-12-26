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
  type AntwortAngabe,
  type Bedingung,
  type Folge,
  type FrageAngabe,
  type FrageArt,
  type Kennenlernen,
  type SeiteAngabe,
  type Uebersetzung,
} from './kennenlernen';
import { t } from './texte';

/** Größte Datei mit den Fragen. */
export const KENNENLERNEN_DATEI_MAX = 256 * 1024;
const SEITEN_MAX = 12;
const FRAGEN_MAX = 12;
const ANTWORTEN_MAX = 24;
const FOLGEN_MAX = 12;
const BEDINGUNGEN_MAX = 5;
const WERTE_MAX = 20;

const TITEL_MAX = 120;
const TEXT_MAX = 300;
const KURZ_MAX = 80;

const SPRACHE = /^[a-z]{2}(-[A-Za-z]{2,4})?$/;
const ARTEN: readonly FrageArt[] = ['auswahl', 'eingabe', 'zahl', 'haushalt'];
/** Haben in Texten eine eigene Bedeutung und sind deshalb keine Schlüssel einer Frage. */
const VERGEBEN = ['wert', 'person', 'name'];
const FOLGEN = ['paket', 'mappe', 'fehlt', 'naechstes', 'notiz'] as const;
const PRUEFUNGEN = ['eine_von', 'keine_von', 'ab', 'gefuellt'] as const;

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

/** Liest vorab alle Fragen, damit Folgen auch auf spätere zeigen dürfen und Bedingungen das nicht tun. */
function sammleFragen(roh: Roh): Map<string, Bekannt> {
  const aus = new Map<string, Bekannt>();
  let platz = 0;
  for (const s of Array.isArray(roh.seiten) ? roh.seiten : []) {
    for (const f of istObj(s) && Array.isArray(s.fragen) ? s.fragen : []) {
      platz++;
      if (!istObj(f) || typeof f.schluessel !== 'string' || aus.has(f.schluessel)) continue;
      const antworten = Array.isArray(f.antworten) ? f.antworten.filter(istObj).map((a) => String(a.schluessel)) : [];
      aus.set(f.schluessel, { art: String(f.art), antworten, platz });
    }
  }
  return aus;
}

class Pruefung {
  readonly fehler: string[] = [];
  private platz = 0;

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
    const frage = this.fragen.get(name);
    if (!frage || (!ueberall && frage.platz >= this.platz)) {
      this.melde(wo, t('gemeinsam.kennenlernen.wenn-frage', { wert: name }));
      return;
    }
    const arten = PRUEFUNGEN.filter((k) => b[k] !== undefined);
    if (arten.length !== 1 || !this.pruefungPasst(b, arten[0], frage)) {
      this.melde(wo, t('gemeinsam.kennenlernen.wenn-pruefung', { wert: name }));
      return;
    }
    if (arten[0] !== 'eine_von' && arten[0] !== 'keine_von') return;
    const fremd = (b[arten[0]] as string[]).filter((x) => !frage.antworten.includes(x));
    if (fremd.length) this.melde(wo, t('gemeinsam.kennenlernen.wenn-antwort', { frage: name, wert: fremd.join(', ') }));
  }

  /** Passt die Prüfung zur Art der Frage? Antworten nur bei Auswahl, `ab` bei Zahl und Haushalt. */
  private pruefungPasst(b: Roh, art: (typeof PRUEFUNGEN)[number], frage: Bekannt): boolean {
    if (art === 'gefuellt') return b.gefuellt === true;
    if (art === 'ab') {
      if (!Number.isInteger(b.ab) || (b.ab as number) < 1) return false;
      if (frage.art === 'haushalt') return b.art === undefined || b.art === 'kind' || b.art === 'erwachsen';
      return frage.art === 'zahl' && b.art === undefined;
    }
    const werte = b[art];
    return frage.art === 'auswahl' && Array.isArray(werte) && werte.length > 0 && werte.every((x) => typeof x === 'string');
  }

  private folgt(v: unknown, wo: string): Folge[] | undefined {
    if (v === undefined) return undefined;
    return this.liste(v, 'folgt', wo, 1, FOLGEN_MAX).map((f, i) => this.folge(f, `${wo}.folgt[${i}]`));
  }

  private folge(f: Roh, wo: string): Folge {
    const was = FOLGEN.filter((k) => f[k] !== undefined);
    const wenn = this.wenn(f.wenn, wo, true);
    const dazu = wenn ? { wenn } : {};
    this.nurBekannte(f, [...FOLGEN, 'wenn', 'beschriftungen'], wo);
    if (was.length !== 1) {
      this.melde(wo, t('gemeinsam.kennenlernen.folge', { liste: FOLGEN.join(', ') }));
      return { notiz: '' };
    }
    const art = was[0];
    if (art === 'paket' || art === 'mappe') {
      if (f.beschriftungen !== undefined) this.melde(wo, t('gemeinsam.kennenlernen.unbekannt', { wert: 'beschriftungen' }));
      return art === 'paket' ? { paket: this.paket(f.paket, wo), ...dazu } : { mappe: this.mappe(f.mappe, wo), ...dazu };
    }
    return { ...this.texte(f, { [art]: { max: TITEL_MAX, pflicht: true, mit: this.platzhalter() } }, wo), ...dazu } as unknown as Folge;
  }

  private platzhalter(): string[] {
    return ['wert', 'person', ...this.fragen.keys()];
  }

  private paket(v: unknown, wo: string): string {
    if (typeof v === 'string' && PAKET_ID.test(v)) return v;
    this.melde(wo, t('gemeinsam.kennenlernen.paket', { wert: String(v) }));
    return '';
  }

  private mappe(v: unknown, wo: string): { typ: string; name: string; werte: Record<string, string | number | boolean> } {
    const typ = istObj(v) && typeof v.typ === 'string' ? v.typ : '';
    const roh = istObj(v) && istObj(v.werte) ? v.werte : {};
    if (istObj(v)) this.nurBekannte(v, ['typ', 'name', 'werte'], `${wo}.mappe`);
    const name =
      this.text(istObj(v) ? v.name : undefined, 'mappe.name', wo, { max: TITEL_MAX, pflicht: true, mit: this.platzhalter() }) ?? '';
    if (!typ.includes(':') || !TYPVERWEIS.test(typ)) this.melde(wo, t('gemeinsam.kennenlernen.mappe-typ', { wert: typ }));
    const eintraege = Object.entries(roh);
    if (!eintraege.length || eintraege.length > WERTE_MAX) this.melde(wo, t('gemeinsam.kennenlernen.mappe-werte', { max: WERTE_MAX }));
    const werte: Record<string, string | number | boolean> = {};
    for (const [feld, w] of eintraege) {
      if (!SCHLUESSEL.test(feld)) this.melde(wo, t('gemeinsam.kennenlernen.mappe-feld', { wert: feld }));
      else if (typeof w === 'number' || typeof w === 'boolean') werte[feld] = w;
      else werte[feld] = this.text(w, `werte.${feld}`, wo, { max: TEXT_MAX, pflicht: true, mit: this.platzhalter() }) ?? '';
    }
    return { typ, name, werte };
  }

  private antwort(a: Roh, wo: string, schon: Set<string>): AntwortAngabe {
    this.nurBekannte(a, ['schluessel', 'text', 'sagt', 'bild', 'allein', 'folgt', 'beschriftungen'], wo);
    if (a.allein !== undefined && typeof a.allein !== 'boolean') this.melde(wo, t('gemeinsam.kennenlernen.ja-nein', { name: 'allein' }));
    const bild = BILDER.find((x) => x === a.bild);
    if (a.bild !== undefined && !bild) this.melde(wo, t('gemeinsam.kennenlernen.bild', { wert: String(a.bild), liste: BILDER.join(', ') }));
    const folgt = this.folgt(a.folgt, wo);
    return {
      schluessel: this.schluessel(a.schluessel, wo, schon),
      ...(this.texte(a, { text: { max: KURZ_MAX, pflicht: true }, sagt: { max: KURZ_MAX } }, wo) as { text: string }),
      ...(bild ? { bild } : {}),
      ...(a.allein === true ? { allein: true } : {}),
      ...(folgt ? { folgt } : {}),
    };
  }

  private frage(f: Roh, wo: string, schon: Set<string>, erste: boolean): FrageAngabe {
    this.platz++;
    const art = ARTEN.find((x) => x === f.art);
    if (!art) this.melde(wo, t('gemeinsam.kennenlernen.art', { wert: String(f.art ?? ''), liste: ARTEN.join(', ') }));
    const nurAuswahl = art === 'auswahl' ? ['antworten', 'mehrere'] : [];
    this.nurBekannte(f, ['schluessel', 'art', 'text', 'beispiel', 'hinweis', 'wenn', 'folgt', 'beschriftungen', ...nurAuswahl], wo);
    if (f.mehrere !== undefined && typeof f.mehrere !== 'boolean') this.melde(wo, t('gemeinsam.kennenlernen.ja-nein', { name: 'mehrere' }));
    const wenn = this.wenn(f.wenn, wo);
    const folgt = this.folgt(f.folgt, wo);
    const antworten = new Set<string>();
    return {
      schluessel: this.schluessel(f.schluessel, wo, schon),
      art: art ?? 'eingabe',
      ...this.texte(f, { text: { max: TITEL_MAX, pflicht: !erste }, beispiel: { max: KURZ_MAX }, hinweis: { max: TEXT_MAX } }, wo),
      ...(f.mehrere === true ? { mehrere: true } : {}),
      ...(art === 'auswahl'
        ? {
            antworten: this.liste(f.antworten, 'antworten', wo, 1, ANTWORTEN_MAX).map((a, i) =>
              this.antwort(a, `${wo}.antworten[${i}]`, antworten),
            ),
          }
        : {}),
      ...(wenn ? { wenn } : {}),
      ...(folgt ? { folgt } : {}),
    };
  }

  private seite(s: Roh, wo: string, schon: { seiten: Set<string>; fragen: Set<string> }): SeiteAngabe {
    const mit = ['name'];
    const regeln = {
      titel: { max: TITEL_MAX, pflicht: true, mit },
      wozu: { max: TEXT_MAX, pflicht: true, mit },
      titel_mehrere: { max: TITEL_MAX, mit },
      wozu_mehrere: { max: TEXT_MAX, mit },
    };
    this.nurBekannte(s, ['schluessel', ...Object.keys(regeln), 'teil', 'andere', 'wenn', 'fragen', 'beschriftungen'], wo);
    if (s.teil !== undefined && s.teil !== 'alle' && s.teil !== 'ich') this.melde(wo, t('gemeinsam.kennenlernen.teil'));
    // Bedingungen der Seite zeigen auf frühere Seiten: vor der ersten eigenen Frage prüfen.
    this.platz++;
    const wenn = this.wenn(s.wenn, wo);
    this.platz--;
    const roh = this.liste(s.fragen, 'fragen', wo, 1, FRAGEN_MAX);
    const andere = this.andere(s, wo);
    return {
      schluessel: this.schluessel(s.schluessel, wo, schon.seiten),
      ...(this.texte(s, regeln, wo) as { titel: string; wozu: string }),
      teil: s.teil === 'ich' ? 'ich' : 'alle',
      ...(andere ? { andere } : {}),
      ...(wenn ? { wenn } : {}),
      fragen: roh.map((f, i) => this.frage(f, `${wo}.fragen[${i}]`, schon.fragen, i === 0)),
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
    this.nurBekannte(roh, ['fuer', 'vorstellung', 'dank', 'seiten'], '');
    if (roh.fuer !== 'privat' && roh.fuer !== 'beruflich') this.melde('', t('gemeinsam.kennenlernen.fuer'));
    const schon = { seiten: new Set<string>(), fragen: new Set<string>() };
    return {
      fuer: roh.fuer === 'beruflich' ? 'beruflich' : 'privat',
      vorstellung: this.kopf(roh.vorstellung, 'vorstellung', ['titel', 'text', 'bitte']) as unknown as Kennenlernen['vorstellung'],
      dank: this.kopf(roh.dank, 'dank', ['titel', 'text']) as unknown as Kennenlernen['dank'],
      seiten: this.liste(roh.seiten, 'seiten', '', 1, SEITEN_MAX).map((s, i) => this.seite(s, `seiten[${i}]`, schon)),
    };
  }
}

/** Prüft die Datei eines Pakets. Bei Fehlern gibt es kein Gespräch, nur die Gründe. */
export function pruefeKennenlernen(roh: Record<string, unknown>): { gespraech?: Kennenlernen; fehler: string[] } {
  const p = new Pruefung(sammleFragen(roh));
  const gespraech = p.gespraech(roh);
  return p.fehler.length ? { fehler: p.fehler } : { gespraech, fehler: [] };
}
