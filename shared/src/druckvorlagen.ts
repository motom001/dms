/**
 * Druckvorlagen eines Pakets (dms-registry #151): Blätter zum Ausdrucken mit einem Barcode aus den Einstellungen, z. B.
 * Trennblatt und Anlagen-Trennblatt. Das Paket beschreibt sie im Manifest (`code.druckvorlagen`), Ablago zeichnet das PDF
 * (server/src/pdf/druckvorlage.ts) und zeigt den Knopf – das Paket liefert keine Oberfläche.
 *
 *     druckvorlagen:
 *       - schluessel: trennblaetter
 *         name: Trennblätter drucken
 *         seiten:
 *           - titel: Trennblatt
 *             text: Ab hier beginnt ein neues Dokument.
 *             barcode: barcode          # Schlüssel eines Textfelds aus code.einstellungen
 *             rahmen: true              # breiter Rahmen, damit sich die Blätter im Stapel unterscheiden
 *             beschriftungen: { en: { titel: …, text: … } }
 */
import { BESCHRIFTUNG_SPRACHEN_MAX, SPRACHKENNUNG } from './beschriftung';
import { SCHLUESSEL } from './kennungen';
import { abschnittsfelder, type Einstellungsbeschreibung } from './paketeinstellungen';
import { inSprache, type JeSprache } from './paketeinstellungen-beschriftungen';
import { sprache } from './sprache';

export interface DruckvorlageSeite {
  titel: string;
  text?: string;
  /** Schlüssel des Textfelds in den Einstellungen, dessen gespeicherter Wert der Barcode ist (Code 128). */
  barcode: string;
  rahmen?: true;
  beschriftungen?: JeSprache<{ titel?: string; text?: string }>;
}
export interface Druckvorlage {
  schluessel: string;
  name: string;
  hilfe?: string;
  beschriftungen?: JeSprache<{ name?: string; hilfe?: string }>;
  seiten: DruckvorlageSeite[];
}

const DRUCKVORLAGEN_MAX = 4;
const DRUCKVORLAGE_SEITEN_MAX = 6;
const GRENZEN = { name: 60, hilfe: 300, titel: 24, text: 400 } as const;
type Textart = keyof typeof GRENZEN;

const istObjekt = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Ein Text mit Höchstlänge; '' = fehlt oder ungültig (dann mit Fehler, wenn er da ist oder da sein muss). */
function liesText(o: Record<string, unknown>, k: Textart, wo: string, fehler: string[], pflicht = false): string {
  const v = o[k];
  if (v === undefined && !pflicht) return '';
  if (typeof v === 'string' && v.trim() && v.trim().length <= GRENZEN[k]) return v.trim();
  fehler.push(`${wo}.${k}: Text mit höchstens ${GRENZEN[k]} Zeichen erwartet.`);
  return '';
}

function liesBeschriftungen(roh: unknown, arten: readonly Textart[], wo: string, fehler: string[]) {
  if (roh === undefined) return undefined;
  if (!istObjekt(roh) || Object.keys(roh).length > BESCHRIFTUNG_SPRACHEN_MAX) {
    fehler.push(`${wo}.beschriftungen: Zuordnung Sprache → Texte erwartet.`);
    return undefined;
  }
  const r: JeSprache<Partial<Record<Textart, string>>> = {};
  for (const [spr, b] of Object.entries(roh)) {
    const bei = `${wo}.beschriftungen.${spr}`;
    if (!SPRACHKENNUNG.test(spr) || !istObjekt(b) || Object.keys(b).some((k) => !arten.includes(k as Textart))) {
      fehler.push(`${bei}: ungültige Sprache oder andere Angaben als ${arten.join(', ')}.`);
      continue;
    }
    const texte = Object.fromEntries(arten.map((k) => [k, liesText(b, k, bei, fehler)] as const).filter(([, v]) => v));
    if (Object.keys(texte).length) r[spr] = texte;
  }
  return Object.keys(r).length ? r : undefined;
}

function liesSeite(roh: unknown, wo: string, fehler: string[]): DruckvorlageSeite | null {
  if (!istObjekt(roh)) {
    fehler.push(`${wo}: Objekt mit titel und barcode erwartet.`);
    return null;
  }
  const titel = liesText(roh, 'titel', wo, fehler, true);
  const text = liesText(roh, 'text', wo, fehler);
  const barcode = typeof roh.barcode === 'string' && SCHLUESSEL.test(roh.barcode) ? roh.barcode : '';
  if (!barcode) fehler.push(`${wo}.barcode: Schlüssel eines Textfelds aus code.einstellungen erwartet.`);
  if (roh.rahmen !== undefined && typeof roh.rahmen !== 'boolean') fehler.push(`${wo}.rahmen: true oder false.`);
  const beschriftungen = liesBeschriftungen(roh.beschriftungen, ['titel', 'text'], wo, fehler);
  if (!titel || !barcode) return null;
  return {
    titel,
    barcode,
    ...(text ? { text } : {}),
    ...(roh.rahmen === true ? { rahmen: true } : {}),
    ...(beschriftungen ? { beschriftungen } : {}),
  };
}

/** Liest `code.druckvorlagen`; ob es die Felder in den Einstellungen gibt, prüft `druckvorlagenFelder`. */
export function liesDruckvorlagen(roh: unknown, fehler: string[]): Druckvorlage[] {
  if (roh === undefined) return [];
  if (!Array.isArray(roh) || !roh.length || roh.length > DRUCKVORLAGEN_MAX) {
    fehler.push(`code.druckvorlagen: Liste mit 1 bis ${DRUCKVORLAGEN_MAX} Einträgen erwartet.`);
    return [];
  }
  const liste: Druckvorlage[] = [];
  for (const [i, v] of roh.entries()) {
    const wo = `code.druckvorlagen[${i + 1}]`;
    if (!istObjekt(v) || typeof v.schluessel !== 'string' || !SCHLUESSEL.test(v.schluessel)) {
      fehler.push(`${wo}: ungültiger Schlüssel.`);
      continue;
    }
    if (liste.some((x) => x.schluessel === v.schluessel)) {
      fehler.push(`${wo}: Schlüssel „${v.schluessel}“ doppelt.`);
      continue;
    }
    const name = liesText(v, 'name', wo, fehler, true);
    const hilfe = liesText(v, 'hilfe', wo, fehler);
    const beschriftungen = liesBeschriftungen(v.beschriftungen, ['name', 'hilfe'], wo, fehler);
    if (!Array.isArray(v.seiten) || !v.seiten.length || v.seiten.length > DRUCKVORLAGE_SEITEN_MAX) {
      fehler.push(`${wo}.seiten: Liste mit 1 bis ${DRUCKVORLAGE_SEITEN_MAX} Seiten erwartet.`);
      continue;
    }
    const seiten = v.seiten.flatMap((s, n) => liesSeite(s, `${wo}.seiten[${n + 1}]`, fehler) ?? []);
    if (name && seiten.length)
      liste.push({ schluessel: v.schluessel, name, seiten, ...(hilfe ? { hilfe } : {}), ...(beschriftungen ? { beschriftungen } : {}) });
  }
  return liste;
}

/** Fehler, wenn ein Barcode kein Textfeld eines Abschnitts der Einstellungen nennt. */
export function druckvorlagenFelder(liste: readonly Druckvorlage[], b: Einstellungsbeschreibung | null): string[] {
  const texte = new Set((b ? abschnittsfelder(b) : []).filter((f) => f.typ === 'text').map((f) => f.schluessel));
  return liste.flatMap((v) =>
    v.seiten
      .filter((s) => !texte.has(s.barcode))
      .map((s) => `code.druckvorlagen/${v.schluessel}: „${s.barcode}“ ist kein Textfeld in code.einstellungen.`),
  );
}

/** Name und Hilfe in der Sprache der Oberfläche. */
export const druckvorlageTexte = (v: Druckvorlage, spr = sprache()) => ({
  name: inSprache(v.name, v.beschriftungen, 'name', spr),
  hilfe: v.hilfe ? inSprache(v.hilfe, v.beschriftungen, 'hilfe', spr) : '',
});
/** Titel und Text eines Blatts in einer Sprache. */
export const druckseiteTexte = (s: DruckvorlageSeite, spr = sprache()) => ({
  titel: inSprache(s.titel, s.beschriftungen, 'titel', spr),
  text: s.text ? inSprache(s.text, s.beschriftungen, 'text', spr) : '',
});
