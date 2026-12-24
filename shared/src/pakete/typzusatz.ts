/**
 * Mappentypen eines anderen Pakets ergänzen (#2441, Manifest `inhalt.typzusaetze`): Ein Länderteil wie „Ämter & Papiere
 * Österreich“ bringt eigene Auswahlwerte, Erkennungswörter und Hilfetexte in die Mappentypen des Pakets, das er
 * `ergaenzt`. Er fügt nur hinzu – Felder, Werte und Wörter des Pakets nimmt er nie weg und ändert sie nicht. Alles sind
 * Angaben, kein Code; geprüft wird beim Installieren und in der Registry.
 */
import { t } from '../texte';
import { SCHLUESSEL } from '../kennungen';

/** Ab dieser Version kennt Ablago `inhalt.typzusaetze`; ältere übergehen die Angabe still. */
export const DMS_TYPZUSAETZE_AB = '0.357.0';

/** Was zu einem Feld dazukommt. */
export interface FeldZusatz {
  key: string;
  /** Weitere Auswahlwerte (nur an einem Auswahlfeld). */
  optionen?: string[];
  /** Neue Werte stehen vor diesem Wert, z. B. „Sonstiges“; ohne Angabe oder ohne diesen Wert am Ende. */
  vor?: string;
  /** Erkennungswörter: vor dem Wert und je Auswahlwert. */
  woerter?: { vor?: string[]; jeOption?: Record<string, string[]> };
  /** Satz, der hinter dem Hilfetext des Felds steht. */
  hilfe?: string;
  /** Hilfe und Auswahlwerte je Sprache. */
  beschriftungen?: Record<string, { hilfe?: string; optionen?: Record<string, string> }>;
}

/** Was zu einem Mappentyp dazukommt; `typ` als `paket:schluessel`. */
export interface TypZusatz {
  typ: string;
  /** Weitere Wörter für „Woran man ihn erkennt“, z. B. Titel üblicher Briefe. */
  erkennbarAn?: string[];
  felder?: FeldZusatz[];
}

/** Die Teile eines Felds, die ein Zusatz ergänzen kann. */
export interface FeldGrund {
  optionen?: string[];
  hilfe?: string;
  erkennung?: unknown;
  beschriftungen?: unknown;
}

/** Ergänzte Teile eines Mappentyps, wie das Paket selbst sie mitbringt – damit sich ein Zusatz wieder entfernen lässt. */
export interface TypGrund {
  erkennbarAn?: string;
  felder: Record<string, FeldGrund>;
}

const TYPEN_MAX = 30;
const FELDER_MAX = 20;
const LISTE_MAX = 40;
const TEXT_MAX = 100;
const HILFE_MAX = 500;
const SPRACHE = /^[a-z]{2,3}(-[A-Z]{2})?$/;

type Obj = Record<string, unknown>;
const istObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const istText = (v: unknown, max: number): v is string => typeof v === 'string' && !!v.trim() && v.length <= max;
const istListe = (v: unknown): v is string[] =>
  Array.isArray(v) && v.length > 0 && v.length <= LISTE_MAX && v.every((x) => istText(x, TEXT_MAX)) && new Set(v).size === v.length;

/** Liest Angaben streng: Unbekanntes und Ungültiges ist ein Fehler mit Stelle. */
class Leser {
  readonly fehler: string[] = [];

  constructor(private readonly paket: string) {}

  private falsch(wo: string) {
    this.fehler.push(t('gemeinsam.typzusatz.ungueltig', { wo }));
    return undefined;
  }

  /** Nur bekannte Angaben; sonst ein Fehler je unbekannter. */
  private nur(o: Obj, erlaubt: readonly string[], wo: string) {
    for (const k of Object.keys(o)) if (!erlaubt.includes(k)) this.fehler.push(t('gemeinsam.typzusatz.unbekannt', { wo, wert: k }));
  }

  private liste(v: unknown, wo: string): string[] | undefined {
    if (v === undefined) return undefined;
    return istListe(v) ? v.map((x) => x.trim()) : this.falsch(wo);
  }

  private text(v: unknown, max: number, wo: string): string | undefined {
    if (v === undefined) return undefined;
    return istText(v, max) ? v.trim() : this.falsch(wo);
  }

  /** `{ Schlüssel: Wert }`; jeder Wert mit `lies` gelesen. */
  private karte<T>(v: unknown, wo: string, lies: (x: unknown, wo: string) => T | undefined): Record<string, T> | undefined {
    if (v === undefined) return undefined;
    if (!istObj(v) || !Object.keys(v).length) return this.falsch(wo);
    const erg: Record<string, T> = {};
    for (const [k, x] of Object.entries(v)) {
      const w = lies(x, `${wo}.${k}`);
      if (w !== undefined) erg[k] = w;
    }
    return erg;
  }

  private woerter(v: unknown, wo: string): FeldZusatz['woerter'] {
    if (v === undefined) return undefined;
    if (!istObj(v)) return this.falsch(wo);
    this.nur(v, ['vor', 'jeOption'], wo);
    return ohneLeere({
      vor: this.liste(v.vor, `${wo}.vor`),
      jeOption: this.karte(v.jeOption, `${wo}.jeOption`, (x, w) => this.liste(x, w)),
    });
  }

  private beschriftung(v: unknown, wo: string) {
    const sprache = wo.slice(wo.lastIndexOf('.') + 1);
    if (!istObj(v) || !SPRACHE.test(sprache)) return this.falsch(wo);
    this.nur(v, ['hilfe', 'optionen'], wo);
    return ohneLeere({
      hilfe: this.text(v.hilfe, HILFE_MAX, `${wo}.hilfe`),
      optionen: this.karte(v.optionen, `${wo}.optionen`, (x, w) => this.text(x, TEXT_MAX, w)),
    });
  }

  private feld(v: unknown, wo: string): FeldZusatz[] {
    if (!istObj(v) || typeof v.key !== 'string' || !SCHLUESSEL.test(v.key)) {
      this.falsch(wo);
      return [];
    }
    this.nur(v, ['key', 'optionen', 'vor', 'woerter', 'hilfe', 'beschriftungen'], wo);
    return [
      {
        key: v.key,
        ...ohneLeere({
          optionen: this.liste(v.optionen, `${wo}.optionen`),
          vor: this.text(v.vor, TEXT_MAX, `${wo}.vor`),
          woerter: this.woerter(v.woerter, `${wo}.woerter`),
          hilfe: this.text(v.hilfe, HILFE_MAX, `${wo}.hilfe`),
          beschriftungen: this.karte(v.beschriftungen, `${wo}.beschriftungen`, (x, w) => this.beschriftung(x, w)),
        }),
      },
    ];
  }

  typ(v: Obj, wo: string): TypZusatz {
    this.nur(v, ['typ', 'erkennbarAn', 'felder'], wo);
    const typ = typeof v.typ === 'string' ? v.typ : '';
    const [paket, schluessel, ...mehr] = typ.split(':');
    if (paket !== this.paket || !SCHLUESSEL.test(schluessel ?? '') || mehr.length)
      this.fehler.push(t('gemeinsam.typzusatz.typ', { wo, wert: typ, paket: this.paket }));
    const roh = v.felder === undefined ? [] : v.felder;
    const felder = Array.isArray(roh) && roh.length <= FELDER_MAX ? roh.flatMap((f, i) => this.feld(f, `${wo}.felder[${i + 1}]`)) : [];
    if (!Array.isArray(roh) || roh.length > FELDER_MAX || new Set(felder.map((f) => f.key)).size !== felder.length)
      this.falsch(`${wo}.felder`);
    return { typ, ...ohneLeere({ erkennbarAn: this.liste(v.erkennbarAn, `${wo}.erkennbarAn`) }), ...(felder.length ? { felder } : {}) };
  }
}

/** Ohne Angaben, die nicht da sind. */
const ohneLeere = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

/** Prüft `inhalt.typzusaetze`. `paket`: das ergänzte Paket (`ergaenzt`) – nur dessen Mappentypen sind erlaubt. */
export function pruefeTypzusaetze(roh: readonly Obj[], paket: string): { zusaetze: TypZusatz[]; fehler: string[] } {
  const l = new Leser(paket);
  const zusaetze = roh.slice(0, TYPEN_MAX).map((v, i) => l.typ(v, `[${i + 1}]`));
  if (roh.length > TYPEN_MAX) l.fehler.push(t('gemeinsam.typzusatz.zu-viele', { max: TYPEN_MAX }));
  const typen = zusaetze.map((z) => z.typ);
  for (const x of new Set(typen.filter((y, i) => typen.indexOf(y) !== i))) l.fehler.push(t('gemeinsam.typzusatz.doppelt', { wert: x }));
  return l.fehler.length ? { zusaetze: [], fehler: l.fehler } : { zusaetze, fehler: [] };
}
