/**
 * Paketeinstellungen in mehreren Sprachen (#1815): Abschnitte, Listen, Felder und Aktionen in `code.einstellungen` und
 * `code.aktionen` dürfen `beschriftungen: { <sprache>: { … } }` mitbringen – aufgebaut wie bei den Angeboten und den
 * Mappentypen (#728, shared/src/beschriftung.ts).
 *
 * - Der Ausgangstext (`abschnitt`, `name`, `eintrag`, `hilfe`, `meldung`) bleibt, wie er im Manifest steht; fehlt eine
 *   Sprache oder ein Text darin, gilt er weiter.
 * - Optionen (`auswahl`, `mehrfachauswahl`) speichern immer den **festen Wert** aus `optionen`. Ihre Beschriftung ist
 *   `beschriftungen.<sprache>.optionen[wert]`, sonst `beschriftungen.de.optionen[wert]`, sonst der Wert selbst – die
 *   Sprache ändert also nie, was gespeichert wird.
 * - Vorschläge einer Zahl (`vorschlaege`) beschriftet `beschriftungen.<sprache>.vorschlaege["<wert>"]`.
 *
 * Diese Datei kennt nur die Form; `paketeinstellungen.ts` liest sie beim Lesen der Beschreibung mit.
 */
import { BESCHRIFTUNG_MAX, BESCHRIFTUNG_SPRACHEN_MAX, SPRACHKENNUNG } from './beschriftung';
import { AUSGANGSSPRACHE, sprache } from './sprache';

/** Texte eines Felds in einer Sprache; Optionen und Vorschläge je festem Wert. */
export interface FeldBeschriftung {
  name?: string;
  hilfe?: string;
  meldung?: string;
  optionen?: Record<string, string>;
  vorschlaege?: Record<string, string>;
}
/** Texte eines Abschnitts (`abschnitt`, `hilfe`) bzw. einer Liste (`name`, `eintrag`, `hilfe`). */
export interface BlockBeschriftung {
  abschnitt?: string;
  name?: string;
  eintrag?: string;
  hilfe?: string;
}
/** Texte einer Aktion. */
export interface AktionBeschriftung {
  name?: string;
  hilfe?: string;
}
/** Sprache → Texte. */
export type JeSprache<T> = Record<string, T>;

/** Welche Texte es je Art gibt. */
const TEXTE = {
  feld: ['name', 'hilfe', 'meldung'],
  abschnitt: ['abschnitt', 'hilfe'],
  liste: ['name', 'eintrag', 'hilfe'],
  aktion: ['name', 'hilfe'],
} as const;
export type BeschriftungArt = keyof typeof TEXTE;
/** Feste Werte, die ein Feld beschriften lässt: Optionen und Vorschläge (als Text, z. B. „300“). */
export interface BeschriftbareWerte {
  optionen?: readonly string[];
  vorschlaege?: readonly string[];
}

const istObjekt = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const text = (v: unknown) => typeof v === 'string' && v.trim().length > 0 && v.length <= BESCHRIFTUNG_MAX;

/** Beschriftungen je Wert (Optionen oder Vorschläge); unbekannte Werte und ungültige Texte sind ein Fehler. */
function liesWerte(
  roh: unknown,
  erlaubt: readonly string[] | undefined,
  bei: string,
  fehler: string[],
): Record<string, string> | undefined {
  if (!istObjekt(roh) || !erlaubt?.length) {
    fehler.push(`${bei}: nur bei passenden Feldern, als Zuordnung fester Wert → Text.`);
    return undefined;
  }
  const r: Record<string, string> = {};
  for (const [wert, v] of Object.entries(roh)) {
    if (!erlaubt.includes(wert)) fehler.push(`${bei}: „${wert}“ ist kein fester Wert dieses Felds.`);
    else if (!text(v)) fehler.push(`${bei}.${wert}: Text fehlt oder ist länger als ${BESCHRIFTUNG_MAX} Zeichen.`);
    else r[wert] = (v as string).trim();
  }
  return Object.keys(r).length ? r : undefined;
}

/** Die Texte einer Sprache; Ungültiges fällt mit Fehler weg. */
function liesSprache(
  b: Record<string, unknown>,
  art: BeschriftungArt,
  bei: string,
  fehler: string[],
  werte: BeschriftbareWerte,
): Record<string, unknown> {
  const r: Record<string, unknown> = {};
  const texte: readonly string[] = TEXTE[art];
  for (const [k, v] of Object.entries(b)) {
    if (art === 'feld' && (k === 'optionen' || k === 'vorschlaege')) {
      const w = liesWerte(v, werte[k], `${bei}.${k}`, fehler);
      if (w) r[k] = w;
    } else if (!texte.includes(k)) fehler.push(`${bei}: unbekannte Angabe „${k}“.`);
    else if (!text(v)) fehler.push(`${bei}.${k}: Text fehlt oder ist länger als ${BESCHRIFTUNG_MAX} Zeichen.`);
    else r[k] = (v as string).trim();
  }
  return r;
}

/**
 * `beschriftungen` eines Abschnitts, einer Liste, eines Felds oder einer Aktion lesen. Gibt nichts zurück, wenn es
 * keine gibt; Fehler nennen die Stelle (`wo`).
 */
export function liesEinstellungBeschriftungen(
  roh: unknown,
  art: BeschriftungArt,
  wo: string,
  fehler: string[],
  werte: BeschriftbareWerte = {},
): JeSprache<Record<string, unknown>> | undefined {
  if (roh === undefined) return undefined;
  if (!istObjekt(roh) || Object.keys(roh).length > BESCHRIFTUNG_SPRACHEN_MAX) {
    fehler.push(`${wo}: beschriftungen als Zuordnung Sprache → Texte (höchstens ${BESCHRIFTUNG_SPRACHEN_MAX} Sprachen).`);
    return undefined;
  }
  const r: JeSprache<Record<string, unknown>> = {};
  for (const [spr, b] of Object.entries(roh)) {
    const bei = `${wo}.beschriftungen.${spr}`;
    if (!SPRACHKENNUNG.test(spr) || !istObjekt(b)) {
      fehler.push(`${bei}: ungültige Sprache oder keine Texte.`);
      continue;
    }
    const s = liesSprache(b, art, bei, fehler, werte);
    if (Object.keys(s).length) r[spr] = s;
  }
  return Object.keys(r).length ? r : undefined;
}

/** Ein Text in der Sprache: Beschriftung, sonst Ausgangstext. In der Ausgangssprache gilt immer der Ausgangstext. */
export function inSprache<T extends object>(
  ausgang: string,
  b: JeSprache<T> | undefined,
  k: keyof T & string,
  spr: string = sprache(),
): string {
  if (spr === AUSGANGSSPRACHE) return ausgang;
  const v = (b?.[spr] as Record<string, unknown> | undefined)?.[k];
  return typeof v === 'string' && v ? v : ausgang;
}

/** Beschriftung einer Option: in der Sprache, sonst Deutsch, sonst der feste Wert selbst. */
export function optionInSprache(b: JeSprache<FeldBeschriftung> | undefined, wert: string, spr: string = sprache()): string {
  return b?.[spr]?.optionen?.[wert] ?? b?.[AUSGANGSSPRACHE]?.optionen?.[wert] ?? wert;
}

/** Beschriftung eines Zahlvorschlags in der Sprache, sonst sein Name aus dem Manifest. */
export function vorschlagInSprache(b: JeSprache<FeldBeschriftung> | undefined, wert: number, name: string, spr: string = sprache()) {
  return spr === AUSGANGSSPRACHE ? name : (b?.[spr]?.vorschlaege?.[String(wert)] ?? name);
}
