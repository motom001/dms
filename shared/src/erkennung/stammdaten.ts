/**
 * Stammdatenabgleich (#1555): Nennt ein Dokument andere Angaben als die verknüpfte Mappe – etwa eine neue IBAN auf der
 * Rechnung des Stromanbieters –, bekommt die Person einen Hinweis. Verglichen werden IBAN, USt-IdNr., Anschrift und
 * Nummern (Kunden-, Vertragsnummer) mit den Feldern der verknüpften Mappe, deren Erkennungsart dazu passt. Nichts ändert
 * sich von selbst: Die Oberfläche bietet „In … übernehmen“ und „Ist so richtig“ an.
 *
 * Nur Angaben der eingebauten Erkennung (`findeAngaben`), keine KI. Gemeldet wird nur, was sicher abweicht: Hat die Mappe
 * keinen Wert oder findet sich der hinterlegte Wert irgendwo im Dokument, gibt es keinen Hinweis.
 */
import type { Feld, Mappentyp, Werte } from '../model';
import { t } from '../texte';
import { type Angaben, type Briefkopf, ohneSatzzeichenAmEnde } from './angaben';
import { artVon, klein } from './arten';
import { firmaImBriefkopf, nenntAndereFirma, vergleicheFirma } from './briefkopf-abgleich';

/** Worte um eine IBAN, die sie als die des Lesers ausweisen (#1892): „von Ihrem Konto“, „Ihre IBAN“, „Kontoinhaber“. */
export const EIGENES_KONTO = /(?<![\p{L}])(?:Ihr(?:e|em|er|es)?[ \t]+(?:Konto|IBAN|Bankverbindung)|Kontoinhaber(?:in)?)(?![\p{L}])/iu;

type Abweichungsart = 'iban' | 'ustid' | 'anschrift' | 'nummer' | 'name';

/** Eine Angabe, die im Dokument anders steht als in der Mappe. */
export interface Abweichung {
  art: Abweichungsart;
  /** Bezeichnung für die Meldung, z. B. „IBAN“ oder „Anschrift“ (Feldbeschriftung bei IBAN, USt-IdNr. und Nummern). */
  label: string;
  hinterlegt: string;
  imDokument: string;
  fundstelle: string;
  /** Was „In … übernehmen“ in die Felder der Mappe schreibt (Feldschlüssel → Wert). */
  werte: Record<string, string>;
}

/** Je verknüpfte Mappe mit abweichenden Angaben: wo sie verknüpft ist und was abweicht (Antwort „Aus Dokument ausfüllen“). */
export interface Stammdatenhinweis {
  mappeId: string;
  typId: string;
  titel: string;
  /** Verweisfeld der Mappe, über das sie verknüpft ist; leer: die Ziel-Mappe selbst (schnelles Zuordnen, #2176). */
  feld: string;
  abweichungen: Abweichung[];
}

/** Was nicht zählt: Angaben des eigenen Haushalts (eigene IBANs, USt-IdNr.). */
export interface Abgleichsrahmen {
  eigeneIbans?: ReadonlySet<string>;
  eigeneUstids?: ReadonlySet<string>;
}

const kompakt = (s: string) => s.replace(/[\s./-]/g, '').toUpperCase();
const texte = (w: unknown): string[] => [w].flat().filter((x): x is string => typeof x === 'string' && !!x.trim());

/** Felder einer Erkennungsart mit ihren Werten in der Mappe. */
function felderDerArt(typ: Pick<Mappentyp, 'felder'>, werte: Werte, art: string): Array<{ f: Feld; werte: string[] }> {
  return typ.felder
    .filter((f) => (f.typ === 'text' || f.typ === 'langtext') && artVon(f) === art)
    .map((f) => ({ f, werte: texte(werte[f.key]) }));
}

/** IBAN bzw. USt-IdNr.: Die Mappe hat welche, das Dokument nennt andere und keine von ihnen. */
function kennungAbweichung(
  art: 'iban' | 'ustid',
  typ: Pick<Mappentyp, 'felder'>,
  werte: Werte,
  funde: Angaben['ibans'],
  eigene: ReadonlySet<string>,
): Abweichung | null {
  const felder = felderDerArt(typ, werte, art);
  const hinterlegt = new Set(felder.flatMap((x) => x.werte.map(kompakt)));
  if (!hinterlegt.size) return null;
  const fremd = funde.filter((x) => !eigene.has(kompakt(x.wert)) && !(art === 'iban' && EIGENES_KONTO.test(x.fundstelle)));
  if (!fremd.length || fremd.some((x) => hinterlegt.has(kompakt(x.wert)))) return null;
  const ziel = felder.find((x) => x.werte.length) ?? felder[0];
  return {
    art,
    label: ziel.f.label || ziel.f.key,
    hinterlegt: ziel.werte.join(', '),
    imDokument: fremd[0].wert,
    fundstelle: fremd[0].fundstelle,
    werte: { [ziel.f.key]: fremd[0].wert },
  };
}

const strasseNorm = (s: string) =>
  klein(s)
    .replace(/str(\.|asse|aße)?(?![a-zäöüß])/g, 'str')
    .replace(/[^a-z0-9äöüß]/g, '');

const nurZeichen = (s: string) => klein(s).replace(/[^a-z0-9äöüß]/g, '');

/** Gehört der Briefkopf sicher zum Aussteller? Absenderzeile oder sein Name steht dabei. */
function vomAussteller(b: Briefkopf, name: string): boolean {
  // Nennt er eine andere Firma (#2472, etwa desselben Konzerns), ist es deren Anschrift.
  if (name.trim() && nenntAndereFirma(firmaImBriefkopf(b), [name])) return false;
  if (b.zeile) return true;
  const n = nurZeichen(name);
  const k = nurZeichen(b.name ?? '');
  return !!n && !!k && (k.includes(n) || n.includes(k));
}

/** Ein Teil der hinterlegten Anschrift: das erste Feld der Art mit Wert (sonst das erste Feld der Art). */
interface Teil {
  key: string | null;
  wert: string;
}
function teil(typ: Pick<Mappentyp, 'felder'>, werte: Werte, art: string): Teil {
  const alle = felderDerArt(typ, werte, art);
  const x = alle.find((y) => y.werte.length) ?? alle[0];
  return { key: x?.f.key ?? null, wert: x?.werte[0] ?? '' };
}

const zeile = (s: string, h: string, p: string, o: string) =>
  [[s, h].filter(Boolean).join(' '), [p, o].filter(Boolean).join(' ')].filter(Boolean).join(', ');

/** Unterscheiden sich zwei Werte, wenn beide da sind? */
const anders = (a: string, b: string, norm: (s: string) => string) => !!(a && b && norm(a) !== norm(b));
const ohneLeer = (s: string) => klein(s).replace(/\s/g, '');

/** Die Anschrift aus dem Briefkopf; steht die Hausnummer im Straßenfeld der Mappe, gehört sie zur Straße. */
function kopfAnschrift(b: Briefkopf, mitNummer: boolean) {
  const strasse = b.strasse ?? '';
  const hausnummer = b.hausnummer ?? '';
  return {
    strasse: mitNummer ? strasse : [strasse, hausnummer].filter(Boolean).join(' '),
    hausnummer,
    plz: b.plz ?? '',
    ort: b.ort ?? '',
    zeile: zeile(strasse, hausnummer, b.plz ?? '', b.ort ?? ''),
  };
}

/**
 * Anschrift: aus der Absenderzeile bzw. dem Briefkopf – nur, wenn sicher der Aussteller gemeint ist. Weicht PLZ, Straße
 * oder Hausnummer ab, gilt die Anschrift als anders.
 */
function anschriftAbweichung(typ: Pick<Mappentyp, 'felder'>, werte: Werte, a: Angaben, name: string): Abweichung | null {
  const b = a.briefkopf;
  if (!b || (!b.plz && !b.strasse) || !vomAussteller(b, name)) return null;
  const alt = {
    strasse: teil(typ, werte, 'strasse'),
    hausnummer: teil(typ, werte, 'hausnummer'),
    plz: teil(typ, werte, 'plz'),
    ort: teil(typ, werte, 'ort'),
  };
  if (!alt.plz.wert && !alt.strasse.wert) return null;
  const neu = kopfAnschrift(b, !!alt.hausnummer.key);
  const abweichend =
    anders(alt.plz.wert, neu.plz, ohneLeer) ||
    anders(alt.strasse.wert, neu.strasse, strasseNorm) ||
    anders(alt.hausnummer.wert, neu.hausnummer, ohneLeer);
  if (!abweichend) return null;
  const felder: Record<string, string> = {};
  for (const k of ['strasse', 'hausnummer', 'plz', 'ort'] as const) {
    const key = alt[k].key;
    if (key && neu[k]) felder[key] = neu[k];
  }
  return {
    art: 'anschrift',
    label: t('gemeinsam.erkennung.stammdaten.anschrift'),
    hinterlegt: zeile(alt.strasse.wert, alt.hausnummer.wert, alt.plz.wert, alt.ort.wert),
    imDokument: neu.zeile,
    fundstelle: b.fundstelle,
    werte: felder,
  };
}

/** Kunden- oder Vertragsnummer: nur, wenn das Dokument eine Nummer unter derselben Bezeichnung nennt. */
function nummerAbweichungen(typ: Pick<Mappentyp, 'felder'>, werte: Werte, a: Angaben): Abweichung[] {
  const aus: Abweichung[] = [];
  const bez = (s: string) => klein(s).replace(/[^a-z0-9äöüß]/g, '');
  for (const { f, werte: alt } of felderDerArt(typ, werte, 'nummer')) {
    if (!alt.length || !f.label) continue;
    const l = bez(f.label);
    const funde = a.nummern.filter((n) => {
      const nl = bez(n.label);
      return nl.length >= 4 && (nl === l || nl.includes(l) || l.includes(nl));
    });
    if (!funde.length || funde.some((n) => alt.some((x) => kompakt(x) === kompakt(n.wert)))) continue;
    aus.push({
      art: 'nummer',
      label: f.label,
      hinterlegt: alt.join(', '),
      imDokument: funde[0].wert,
      fundstelle: funde[0].fundstelle,
      werte: { [f.key]: funde[0].wert },
    });
  }
  return aus;
}

/**
 * Name mit Satzzeichen am Ende (#2472), „Beispiel Versicherung AG,“: aus einer Absenderzeile angelegt, bevor Ablago es
 * wegließ (#2186). Steht dieselbe Firma im Briefkopf, bietet Ablago den Namen ohne es an.
 */
function nameAbweichung(typ: Pick<Mappentyp, 'felder'>, werte: Werte, a: Angaben): Abweichung | null {
  const b = a.briefkopf;
  if (!b?.name) return null;
  for (const { f, werte: namen } of felderDerArt(typ, werte, 'name')) {
    if (f.mehrfach || !namen.length) continue;
    const sauber = ohneSatzzeichenAmEnde(namen[0]);
    if (!sauber || sauber === namen[0].trimEnd() || vergleicheFirma(sauber, b.name) !== 'gleich') continue;
    return {
      art: 'name',
      label: f.label || f.key,
      hinterlegt: namen[0],
      imDokument: sauber,
      fundstelle: b.fundstelle,
      werte: { [f.key]: sauber },
    };
  }
  return null;
}

/**
 * Abweichungen zwischen den Angaben eines Dokuments und einer verknüpften Mappe (#1555), IBAN zuerst. `name`: Titel der
 * Mappe – damit die Anschrift nur zählt, wenn sie zum Aussteller gehört.
 */
export function stammdatenAbweichungen(
  typ: Pick<Mappentyp, 'felder'>,
  werte: Werte,
  a: Angaben,
  o: Abgleichsrahmen & { name?: string } = {},
): Abweichung[] {
  return [
    kennungAbweichung('iban', typ, werte, a.ibans, o.eigeneIbans ?? new Set()),
    kennungAbweichung('ustid', typ, werte, a.ustids, o.eigeneUstids ?? new Set()),
    nameAbweichung(typ, werte, a),
    anschriftAbweichung(typ, werte, a, o.name ?? ''),
    ...nummerAbweichungen(typ, werte, a),
  ].filter((x): x is Abweichung => !!x);
}

/** Normalform zum Vergleich von IBAN und USt-IdNr. (ohne Leerzeichen, groß). */
export const kennungKompakt = kompakt;
