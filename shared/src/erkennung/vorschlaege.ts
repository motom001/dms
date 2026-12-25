/** Erkennung (#1278 aus erkennung.ts): Vorschläge für die Felder eines Mappentyps, eigene Organisation und Haushalt. */
import {
  betragNeben,
  datumNeben,
  feldWoerter,
  feldWorteFuerEinheit,
  nurMitBezeichnung,
  type Gelesen,
  liesBetragAmAnfang,
  liesDatumAmAnfang,
  liesMonatAmAnfang,
  liesJahrAmAnfang,
  jahrNeben,
  liesKennungAmAnfang,
  liesZahlAmAnfang,
  monatNeben,
  wertHinter,
} from './beschriftet';
import { gespeichert, nurJahr, ohneTag } from '../monatsdatum';
import type { Wert, Mappentyp, Betrag, Feld } from '../model';
import { type Sicherheit, type Fund, ausschnitt, type Angaben, findeAngaben } from './angaben';
import { t, t as tx } from '../texte';
import { type Erkennungsart, ERKENNUNG_FELDTYPEN, ERKENNUNGSWORT_MIN, artVon, klein } from './arten';
import { vonAussenFuellbar } from '../berechnet';
import { esc, domainVon, wertMuster, ueberschriftFund } from './abgleich';
import { formatFehler } from '../feldformate';
import { leseZeitraum, leseProzent } from '../feldarten';
import { optionTexte } from '../beschriftung';
import { nummerHinterWort, nummernWoerter } from './nummern';
import { datenIn, datumsPaare, ungeklaerterZeitraum, zeitraumVorschlaege } from './zeitraum';
import { pruefePlausibel } from './plausibel';
import { beiblaetter, ohneBeiblaetter, seiteVon } from './beiblatt';
import { fundortPunkte, fundortVon, type Lage, seitenlage } from './fundort';
import { wertBeiKennung } from './kennung';
import { findeLeistungszeit } from './leistungszeit';
import { findeSteuerangaben, steuerangabeWert } from './steuerangaben';

/* ---------- Vorschläge für die Felder eines Mappentyps ---------- */

export interface Vorschlag {
  wert: Wert;
  sicherheit: Sicherheit;
  /** Textstelle, an der der Wert steht. */
  fundstelle: string;
  /** Wo die Fundstelle im Dokument liegt (#939): Dokument, Seite und Rahmen (relativ zur Seite, 0…1). Fehlt = nicht gefunden. */
  stelle?: { dokument: string; bereiche: Array<{ seite: number; x: number; y: number; b: number; h: number }> };
  /**
   * Beim Auswählen übernehmen (#1037): Der Wert kommt nicht aus dem Dokument, sondern aus der Mappe `mappe`, die für das
   * Verweisfeld `feld` vorgeschlagen ist (z. B. Kündigungsfrist aus der Vertragsart). Die Oberfläche trägt ihn nur in ein
   * leeres Feld ein und ersetzt ihn, solange er unverändert ist, wenn man eine andere Mappe wählt.
   */
  aus?: { feld: string; mappe: string };
  /**
   * Hinweis zum Vorschlag (#1043), z. B. „Gutschrift – als negativer Betrag übernommen“ oder „Aussteller ist deine
   * eigene Organisation – ausgehend?“. Steht neben dem Vorschlag; ändert nichts von selbst.
   */
  hinweis?: string;
  /**
   * Exakt gelesen (#1567, „Was Ablago darf“): aus einer E-Rechnung oder einem Code – keine Deutung. Ablago übernimmt
   * solche Werte direkt, wo es von sich aus füllt; gedeutete Werte nur bei „Alles erledigen, ich prüfe danach“.
   */
  exakt?: true;
  /** Der Briefkopf nennt eine andere Firma (#2472): nur zur Wahl stellen, nie eintragen. */
  strittig?: true;
}
export type Vorschlaege = Record<string, Vorschlag>;

/**
 * Gutschrift (#1043): Steht „Gutschrift“, „Erstattung“ oder „Rückzahlung“ auf dem Beleg, werden positive Beträge in
 * Feldern, die negative Beträge erlauben (Feldart Betrag mit `negativ`, #1035), negativ – mit Hinweis. Gilt für die
 * eingebaute Erkennung und für Antworten aus Paketen (dms:erkennen). Felder ohne `negativ` bleiben positiv (dort wäre
 * ein negativer Wert ungültig). `ausser`: Felder, deren Vorzeichen schon feststeht (E-Rechnung).
 */
export function wendeGutschriftAn(
  t2: Pick<Mappentyp, 'felder'>,
  v: Vorschlaege,
  gutschrift: Fund | null | undefined,
  ausser: ReadonlySet<string> = new Set(),
): Vorschlaege {
  if (!gutschrift) return v;
  for (const [k, x] of Object.entries(v)) {
    const f = t2.felder.find((y) => y.key === k);
    if (!f || f.typ !== 'betrag' || !f.negativ || x.aus || ausser.has(k)) continue;
    const b = x.wert as Betrag | null;
    if (!b || typeof b !== 'object' || typeof b.betrag !== 'number' || !(b.betrag > 0)) continue;
    if (typeof f.min === 'number' && -b.betrag < f.min) continue;
    v[k] = { ...x, wert: { ...b, betrag: -b.betrag }, hinweis: t('gemeinsam.erkennung.gutschrift-negativ', { wort: gutschrift.wert }) };
  }
  return v;
}

/**
 * Felder, die „Aus Dokument ausfüllen“ füllen darf: markiert – oder, hat der Typ gar keine markierten, alle mit
 * erkennbarer Art. Ausgeblendete Felder (#655) nie – in der Mappe sähe niemand den Vorschlag.
 */
export function fuellfelder(
  t: Pick<Mappentyp, 'felder'> & { register?: Mappentyp['register'] },
): Array<{ feld: Feld; art: Erkennungsart }> {
  // Wie ausgeblendeteFelder (darstellung.ts) – hier ohne den Import, der einen Kreis über model/ schlösse.
  const aus = new Set([
    ...t.felder.filter((f) => f.ausgeblendet).map((f) => f.key),
    ...(t.register ?? []).filter((r) => r.ausgeblendet && r.art === 'felder').flatMap((r) => r.felder ?? []),
  ]);
  // Berechnete Felder (#1034, „nie überschreiben“): schreibt nur ihr Paket – nie ein Vorschlag aus dem Dokument.
  const geeignet = t.felder.filter(
    (f) => f.typ !== 'passwort' && ERKENNUNG_FELDTYPEN.includes(f.typ) && !aus.has(f.key) && vonAussenFuellbar(f),
  );
  const markiert = geeignet.filter((f) => f.erkennung);
  return (
    (markiert.length ? markiert : geeignet)
      // Erkennungswörter vor dem Wert (#1714) oder eine Feldkennung (#1717) an einem Feld ohne erkennbare Art
      // („Kilometerstand“, Zahl; „HSN“, Text): als Nummer.
      .map((f) => ({
        feld: f,
        art: artVon(f) ?? (f.erkennung?.woerter?.vor?.length || f.erkennung?.kennung?.length ? ('nummer' as const) : null),
      }))
      // Erkennungswörter (#1689) beschreiben die Mappe, sie stehen nicht im Dokument – nie aus dem Dokument füllen.
      .filter((x): x is { feld: Feld; art: Erkennungsart } => !!x.art && x.art !== 'woerter')
  );
}

/** Muster aus dem Erkennungshinweis („Muster 100-####“, # = Ziffer, A = Buchstabe) als regulärer Ausdruck. */
export function musterAusHinweis(hinweis: string | undefined): RegExp | null {
  const m = /muster\s*[:„"]?\s*([^\s„“"]+)/i.exec(hinweis ?? '');
  if (!m || !/[#]/.test(m[1])) return null;
  const re = m[1]
    .replace(/[“"”.,;)]+$/, '')
    .split('')
    .map((c) => (c === '#' ? '\\d' : c === 'A' ? '[A-Z]' : esc(c)))
    .join('');
  return new RegExp(`(?<![A-Za-z0-9])${re}(?![A-Za-z0-9])`);
}

/** Zeitraum im Text: „3 Monate“, „14 Tagen“, „1 Jahr“, „6 months“ – nicht „Monatsende“. */
const ZEITRAUM_IM_TEXT =
  /(?<![\d,.])(\d{1,4})\s?(Tag(?:e|en)?|Wochen?|Monat(?:e|en)?|Jahr(?:e|en)?|days?|weeks?|months?|years?)(?![\wÄÖÜäöüß])/gi;
/** Prozentangabe im Text: „19 %“, „7,5%“. */
const PROZENT_IM_TEXT = /(?<![\d,.])(\d{1,3}(?:[.,]\d{1,3})?)\s?%/g;

/**
 * Wert zu einem Feld im Text (#1035): steht die Bezeichnung des Felds in einer Zeile („Kündigungsfrist“), zählt der
 * erste Treffer in dieser oder der nächsten Zeile (Sicherheit mittel); sonst der erste im ganzen Text (niedrig) – auf
 * einer Rechnung steht meist nur ein Steuersatz. Nennt das Paket Wörter vor dem Wert (#2009), sagt es, wo der Wert
 * steht: Dann kein erster Treffer irgendwo im Text („30 Tage nach Zugang fällig“ ist keine Kündigungsfrist).
 */
function naheBeschriftung<T>(
  text: string,
  f: Pick<Feld, 'key' | 'label' | 'erkennung'>,
  muster: RegExp,
  lies: (m: RegExpExecArray) => T | null,
): Fund<T> | null {
  const funde: Array<{ wert: T; i: number; laenge: number }> = [];
  for (const m of text.matchAll(new RegExp(muster.source, muster.flags))) {
    const wert = lies(m as RegExpExecArray);
    if (wert !== null) funde.push({ wert, i: m.index ?? 0, laenge: m[0].length });
  }
  if (!funde.length) return null;
  const woerter = [
    ...new Set(
      klein(`${f.label} ${f.key.replace(/_/g, ' ')}`)
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 4),
    ),
  ];
  let anfang = 0;
  const zeilen = text.split('\n').map((z) => {
    const a = anfang;
    anfang += z.length + 1;
    return { a, e: anfang, z };
  });
  for (let n = 0; n < zeilen.length; n++) {
    if (!woerter.some((w) => klein(zeilen[n].z).includes(w))) continue;
    const bis = (zeilen[n + 1] ?? zeilen[n]).e;
    const x = funde.find((y) => y.i >= zeilen[n].a && y.i < bis);
    if (x) return { wert: x.wert, sicherheit: 'mittel', fundstelle: ausschnitt(text, x.i, x.laenge) };
  }
  if (mitWoertern(f)) return null;
  return { wert: funde[0].wert, sicherheit: 'niedrig', fundstelle: ausschnitt(text, funde[0].i, funde[0].laenge) };
}

/** Nennt das Paket Wörter vor dem Wert (#1714)? Dann steht der Wert dort – oder er fehlt (#2009). */
const mitWoertern = (f: Pick<Feld, 'erkennung'>) => !!f.erkennung?.woerter?.vor?.length;

/** Was die Vorschläge für die einzelnen Felder teilen: Text, Angaben, schon vergebene Funde und das Setzen. */
interface VorschlagLauf {
  text: string;
  a: Angaben;
  hatArt: (x: Erkennungsart) => boolean;
  /** Ein Personentyp (Vor- oder Nachname): Dann ist „Name“ nicht die Organisation aus dem Briefkopf. */
  personTyp: boolean;
  /** Schon in einem Feld vorgeschlagene E-Mail-Adressen und Telefonnummern – das nächste Feld bekommt die nächste. */
  benutzt: Set<string>;
  setze: (f: Feld, wert: Wert, fund: { sicherheit: Sicherheit; fundstelle: string; hinweis?: string }) => void;
  /** Gruppen gleichbedeutender Wörter (#1657): weitere Wortformen, hinter denen eine Nummer steht. */
  gruppen: readonly (readonly string[])[];
  /** Datumspaare (#1646): je Feld das andere Feld des Paars. */
  partner: Map<string, string>;
  /** Je Art das erste Feld (#1693): Nur dieses bekommt das Briefdatum bzw. den Gesamtbetrag ohne eigene Bezeichnung. */
  erstes: Map<Erkennungsart, string>;
  /** Name des Typs (#1693): Nummer hinter ihm, wenn das Feld nur „Nummer“ heißt („Kontoauszug 1/2021“). */
  typName?: string;
  /** Amtliche Feldkennungen aller Felder des Typs (#1717); null = nicht nutzen. */
  kennungen: ReadonlySet<string> | null;
  vorschlag: (k: string) => Vorschlag | undefined;
  /** Fundort (#1716): Lage einer Stelle im Text. */
  lage: (i: number) => Lage;
}

/** Punkte für den Fundort eines Felds an einer Stelle (#1716). */
const ortRang = (f: Feld, art: Erkennungsart, l: VorschlagLauf) => (i: number) => fundortPunkte(l.lage(i), fundortVon(f, art));

/** Was die Erkennung zusätzlich zum Text nutzt (#1657): Gruppen gleichbedeutender Wörter aus Werkbank und Paketen. */
export interface VorschlagOptionen {
  gruppen?: readonly (readonly string[])[];
  /** Heute (#1693, „Datum weit in der Zukunft“); fehlt = jetzt. Für Tests. */
  heute?: Date;
  /**
   * Amtliche Feldkennungen nutzen (#1717); fehlt = ja. Nein, wenn der Text nicht zu diesem Typ gehört – etwa die
   * Angaben für eine neue Organisation aus dem Brief eines anderen Typs: Kurze Kennungen wie „K“ wären dort Zufall.
   */
  kennungen?: boolean;
  /** Angaben für einen Teil des Texts (#2188, ohne Beiblätter); fehlt = `findeAngaben` ohne Optionen. */
  angaben?: (text: string) => Angaben;
}

/**
 * Vorschläge für die Felder eines Typs aus den gefundenen Angaben (ohne Verweise – die gleicht der Server
 * mit vorhandenen Mappen ab). Werte sind schon im Format der Feldart (Datum ISO, Betrag mit Währung).
 */
export function vorschlaegeAus(
  t: Pick<Mappentyp, 'felder'> & { name?: string },
  text: string,
  a: Angaben = findeAngaben(text),
  opt: VorschlagOptionen = {},
): Vorschlaege {
  // Beiblätter (#2188): erst ohne sie suchen; was nur dort steht, ist höchstens „unsicher“, mit der Seite.
  const bb = beiblaetter(text);
  if (!bb.length) return vorschlaegeImText(t, text, a, opt);
  const kern = ohneBeiblaetter(text, bb);
  const v = vorschlaegeImText(t, kern, (opt.angaben ?? findeAngaben)(kern), opt);
  for (const [k, x] of Object.entries(vorschlaegeImText(t, text, a, opt))) {
    if (v[k]) continue;
    const seite = seiteVon(text, x.fundstelle) ?? bb[0].seite;
    const blatt = bb.find((y) => y.seite === seite) ?? bb[0];
    v[k] = { ...x, sicherheit: 'niedrig', hinweis: tx('gemeinsam.erkennung.beiblatt', { seite: blatt.seite, grund: blatt.grund }) };
  }
  return v;
}

/** Angaben, die ein Dokument klar nennt – fehlt so ein Pflichtfeld, passt der Typ wohl nicht (#1693). Namen und Orte nicht. */
const PFLICHT_ARTEN: readonly Erkennungsart[] = ['datum', 'zeitraum', 'betrag', 'nummer', 'iban'];

/**
 * Pflichtfelder eines Typs, für die im Dokument nichts steht (#1693), z. B. der Betrag einer Rechnung: Ist es wirklich
 * dieser Typ, müssten sie sich ausfüllen lassen. Gilt nur für Felder, die Ablago aus dem Dokument füllt; Verweise prüft
 * „Wohin gehört das?“ eigens (`merkmal-fehlt`).
 */
export function fehlendePflichtfelder(
  t: Pick<Mappentyp, 'felder'> & { name?: string; register?: Mappentyp['register'] },
  text: string,
  a: Angaben,
  opt: VorschlagOptionen = {},
): Feld[] {
  const pflicht = fuellfelder(t).filter(({ feld, art }) => feld.pflicht && PFLICHT_ARTEN.includes(art));
  if (!pflicht.length) return [];
  const v = vorschlaegeAus(t, text, a, opt);
  return pflicht.map((x) => x.feld).filter((f) => !v[f.key]);
}

/**
 * Plausibilität (#1693) für Vorschläge, die nicht aus der eingebauten Erkennung kommen (Antwort eines Pakets): dieselben
 * Prüfungen wie dort. Ändert `v`; Hinweise nur aus der Prüfung, nie vom Paket.
 */
export function pruefeAntwort(t: Pick<Mappentyp, 'felder'>, v: Vorschlaege, text: string, a: Angaben, opt: VorschlagOptionen = {}): void {
  const felder = fuellfelder(t);
  for (const x of Object.values(v)) delete x.hinweis;
  pruefePlausibel(v, {
    text,
    felder,
    erstesBetrag: felder.find((x) => x.art === 'betrag')?.feld.key,
    briefdatum: a.datum?.wert,
    paare: datumsPaare(
      t,
      felder.map((x) => x.feld),
    ),
    gruppen: opt.gruppen ?? [],
    heute: opt.heute ?? new Date(),
  });
}

/** Vorschläge aus einem Text (ohne Rücksicht auf Beiblätter). */
function vorschlaegeImText(
  t: Pick<Mappentyp, 'felder'> & { name?: string },
  text: string,
  a: Angaben,
  opt: VorschlagOptionen,
): Vorschlaege {
  const v: Vorschlaege = {};
  const felder = fuellfelder(t);
  const hatArt = (x: Erkennungsart) => felder.some((f) => f.art === x);
  // Nur Werte, die zum Format bzw. zu den Grenzen des Felds passen (#535) – so landet z. B. keine Faxnummer mit Buchstaben im Feld.
  const passt = (f: Feld, wert: Wert) => !formatFehler(f, wert, { felder: t.felder, werte: {} });
  const paare = datumsPaare(
    t,
    felder.map((x) => x.feld),
  );
  const lauf: VorschlagLauf = {
    text,
    a,
    hatArt,
    personTyp: hatArt('vorname') || hatArt('nachname'),
    benutzt: new Set<string>(),
    setze: (f, w, fund) => {
      // Genauigkeit Monat oder Jahr (#1722, #1715): jedes Datum (Zeitraum, Bezeichnung) wird zum gespeicherten Tag.
      const wert = ohneTag(f) && typeof w === 'string' ? (gespeichert(f, w) ?? w) : w;
      if (wert !== '' && wert != null && !v[f.key] && passt(f, wert))
        v[f.key] = { wert, sicherheit: fund.sicherheit, fundstelle: fund.fundstelle, ...(fund.hinweis ? { hinweis: fund.hinweis } : {}) };
    },
    gruppen: opt.gruppen ?? [],
    partner: new Map(
      paare.flatMap((p) => [
        [p.beginn.key, p.ende.key],
        [p.ende.key, p.beginn.key],
      ]),
    ),
    vorschlag: (k) => v[k],
    // Das Datum des Schreibens (#2009) nie für ein Datumsfeld mit eigenen Wörtern („arbeitsunfähig seit“).
    erstes: new Map(
      [...felder]
        .filter((x) => !(x.art === 'datum' && mitWoertern(x.feld)))
        .reverse()
        .map((x) => [x.art, x.feld.key] as const),
    ),
    typName: t.name,
    lage: seitenlage(text),
    kennungen: opt.kennungen === false ? null : new Set(t.felder.flatMap((x) => x.erkennung?.kennung ?? [])),
  };
  // Erkennungshinweis mit Muster (#391) gewinnt vor allem anderen, danach die Erkennungswörter vor dem Wert aus dem
  // Paket (#1714) – auch vor Zeiträumen. „Fertig“ heißt auch: Die Wörter stehen da, aber ohne passenden Wert – leer.
  // Amtliche Feldkennung (#1717) dazwischen: Steht sie im Text, gilt ihr Kästchen – auch wenn es leer ist.
  const fertig = new Set(
    felder
      .filter(({ feld: f, art }) => nachMuster(f, lauf) || nachKennung(f, art, lauf) || nachWoertern(f, art, lauf))
      .map((x) => x.feld.key),
  );
  // Zeitraum (#1646): Datumspaare („vom 01.07.2012 – 31.07.2012“) gehen an Beginn und Ende – vor dem einzelnen Datum.
  for (const [k, x] of Object.entries(zeitraumVorschlaege(t, text, felder))) {
    const f = t.felder.find((y) => y.key === k);
    if (f && !fertig.has(k)) lauf.setze(f, x.wert, x);
  }
  for (const { feld: f, art } of felder) if (!fertig.has(f.key)) vorschlagFuer(f, art, lauf);
  // Plausibilität (#1693, Teil 2): Passen die Werte zusammen? Hebt oder senkt die Sicherheit – vor der Gutschrift, die
  // das Vorzeichen nur in manchen Feldern dreht.
  pruefePlausibel(v, {
    text,
    felder,
    erstesBetrag: lauf.erstes.get('betrag'),
    briefdatum: a.datum?.wert,
    paare,
    gruppen: lauf.gruppen,
    heute: opt.heute ?? new Date(),
  });
  return wendeGutschriftAn(t, v, a.gutschrift);
}

/** Erkennungshinweis mit Muster (#391): Trifft es, gilt der Treffer (Sicherheit hoch) und sonst nichts für das Feld. */
function nachMuster(f: Feld, l: VorschlagLauf): boolean {
  const muster = musterAusHinweis(f.erkennung?.hinweis);
  const m = muster?.exec(l.text);
  if (!m) return false;
  l.setze(f, m[0], { sicherheit: 'hoch', fundstelle: ausschnitt(l.text, m.index, m[0].length) });
  return true;
}

/** Arten, deren Wert hinter einem Erkennungswort als Nummer steht (#1714): Text als Kennung, Zahl als Zahl. */
const NUMMER_ARTEN: readonly Erkennungsart[] = ['nummer', 'plz', 'hausnummer'];

/** Leser für den Wert hinter einem Erkennungswort (#1714), je Art; null = die Art kennt keine Erkennungswörter vor dem Wert. */
function leserFuer(f: Feld, art: Erkennungsart): ((rest: string) => Gelesen<Wert>) | null {
  const anfang = (re: RegExp) => new RegExp(`^(?:${re.source})`, re.flags.replace('g', ''));
  switch (art) {
    // Genauigkeit Monat (#1722): „April 2028“, „04/2028“, „042028“ … – an Tag-genauen Feldern bleibt ein Monat leer.
    case 'datum':
      return nurJahr(f) ? liesJahrAmAnfang : ohneTag(f) ? liesMonatAmAnfang : liesDatumAmAnfang;
    case 'betrag':
      return (r) => {
        const b = liesBetragAmAnfang(r);
        return b && b !== 'passtNicht' && f.typ === 'zahl' ? { wert: b.wert.betrag, laenge: b.laenge } : b;
      };
    case 'zeitraum':
      return (r) => {
        const m = anfang(ZEITRAUM_IM_TEXT).exec(r);
        const z = m ? leseZeitraum(`${m[1]} ${m[2]}`) : null;
        return m && z ? { wert: z, laenge: m[0].length } : null;
      };
    case 'prozent':
      return (r) => {
        const m = anfang(PROZENT_IM_TEXT).exec(r);
        const n = m ? leseProzent(m[1]) : null;
        return m && n != null && Number.isFinite(n) && n <= 100 ? { wert: n, laenge: m[0].length } : null;
      };
    case 'auswahl':
      return (r) => {
        const o = optionAmAnfang(f, r);
        return o ? { wert: f.mehrfach ? [o.wert] : o.wert, laenge: o.laenge } : null;
      };
    default:
      if (!NUMMER_ARTEN.includes(art)) return null;
      if (f.typ === 'zahl') return (r) => liesZahlAmAnfang(r, feldWorteFuerEinheit(f));
      // Kennung auch mit Leerzeichen (#2010, „AF-MW 714“) – die längste Lesart, die zu Muster und Länge des Felds passt.
      return (r) => liesKennungAmAnfang(r, (w) => !formatFehler(f, w, { felder: [f], werte: {} }));
  }
}

/**
 * Erkennungswörter vor dem Wert (#1714, `erkennung.woerter.vor`): Steht der Wert hinter einem der Wörter, gilt er
 * (Sicherheit hoch). true = erledigt – auch, wenn hinter den Wörtern nur ein Platzhalter oder ein unpassender Wert
 * steht („(4) km-Stand: 8867 Betriebsstunden“): Dann bleibt das Feld leer, statt eine andere Zahl zu nehmen.
 */
function nachWoertern(f: Feld, art: Erkennungsart, l: VorschlagLauf): boolean {
  const vor = f.erkennung?.woerter?.vor ?? [];
  const lies = vor.length ? leserFuer(f, art) : null;
  const x = lies ? wertHinter<Wert>(l.text, vor, lies) : null;
  if (x && x !== 'leer') l.setze(f, x.wert, x);
  return !!x;
}

/**
 * Amtliche Feldkennung (#1717, `erkennung.kennung`): Der Wert rechts neben oder unter der Kennung gilt (Sicherheit hoch),
 * gelesen wie hinter Erkennungswörtern. true = erledigt, auch wenn das Kästchen leer ist; false = keine Kennung im Text.
 */
function nachKennung(f: Feld, art: Erkennungsart, l: VorschlagLauf): boolean {
  const kennungen = l.kennungen ? (f.erkennung?.kennung ?? []) : [];
  if (!kennungen.length) return false;
  // Text nimmt das ganze Kästchen („e9*2007/46*0412*05“); Datum, Zahl, Auswahl … lesen wie hinter Erkennungswörtern.
  const lies = f.typ === 'text' || f.typ === 'langtext' ? null : leserFuer(f, art);
  const gelesen = (roh: string): Exclude<Gelesen<Wert>, 'passtNicht'> => {
    if (!lies) return formatFehler(f, roh, { felder: [f], werte: {} }) ? null : { wert: roh, laenge: roh.length };
    const x = lies(roh);
    return x && x !== 'passtNicht' ? x : null;
  };
  const x = wertBeiKennung(l.text, kennungen, { bekannt: l.kennungen!, teil: f.erkennung?.teil, passt: (w) => gelesen(w) != null });
  const g = x && x !== 'leer' ? gelesen(x.wert) : null;
  // Unsicher gelesen (#2187, „93 63“) bleibt unsicher – auch am amtlichen Kästchen.
  if (x && x !== 'leer' && g)
    l.setze(f, g.wert, { sicherheit: g.sicherheit ?? 'hoch', fundstelle: x.fundstelle, ...(g.hinweis ? { hinweis: g.hinweis } : {}) });
  return !!x;
}

const KONTAKT_ARTEN = ['email', 'internet', 'iban', 'ustid', 'telefon', 'mobil', 'fax'] as const;
const WERT_ARTEN = ['datum', 'betrag', 'zeitraum', 'prozent'] as const;
const PERSON_ARTEN = ['vorname', 'nachname', 'funktion', 'name'] as const;
const BRIEFKOPF_ARTEN = ['strasse', 'hausnummer', 'plz', 'ort'] as const;
const unter = <T extends Erkennungsart>(liste: readonly T[], art: Erkennungsart): art is T => (liste as readonly string[]).includes(art);

/** Vorschlag je Erkennungsart. */
function vorschlagFuer(f: Feld, art: Erkennungsart, l: VorschlagLauf): void {
  if (unter(KONTAKT_ARTEN, art)) vorschlagKontakt(f, art, l);
  else if (unter(WERT_ARTEN, art)) vorschlagWert(f, art, l);
  else if (unter(PERSON_ARTEN, art)) vorschlagPerson(f, art, l);
  else if (unter(BRIEFKOPF_ARTEN, art)) vorschlagBriefkopf(f, art, l);
  else if (art === 'nummer') vorschlagNummer(f, l);
  else if (art === 'auswahl') vorschlagAuswahl(f, l);
  else if (art === 'steuerangabe') {
    const w = steuerangabeWert(l.a.ustids, findeSteuerangaben(l.text));
    if (w) l.setze(f, w.wert, w);
  } else if (art === 'leistungszeit') {
    const w = findeLeistungszeit(l.text);
    if (w) l.setze(f, w.wert, w);
  }
}

/** E-Mail, Telefon, Mobil und Fax (je Feld die nächste noch nicht vergebene), Internetseite, IBAN, USt-Id. */
function vorschlagKontakt(f: Feld, art: (typeof KONTAKT_ARTEN)[number], l: VorschlagLauf) {
  const { a } = l;
  const erste = (liste: Fund[]) => liste.find((x) => !l.benutzt.has(x.wert)) ?? null;
  switch (art) {
    case 'internet': {
      const i =
        erste(a.internet) ??
        (() => {
          const d = a.emails.map((e) => domainVon(e.wert)).find(Boolean);
          return d ? { wert: `www.${d}`, sicherheit: 'mittel' as const, fundstelle: a.emails[0].fundstelle } : null;
        })();
      if (i) l.setze(f, i.wert, i);
      return;
    }
    case 'iban': {
      const i = a.ibans[0];
      if (i) l.setze(f, i.wert, i);
      return;
    }
    case 'ustid': {
      const u = a.ustids[0];
      if (u) l.setze(f, u.wert, u);
      return;
    }
    default: {
      const x = erste({ email: a.emails, telefon: a.telefon, mobil: a.mobil, fax: a.fax }[art]);
      if (x) {
        l.benutzt.add(x.wert);
        l.setze(f, x.wert, x);
      }
    }
  }
}

/** Datum und Betrag aus den Angaben; Zeitraum und Prozent (#1035) am liebsten neben der Bezeichnung des Felds. */
function vorschlagWert(f: Feld, art: (typeof WERT_ARTEN)[number], l: VorschlagLauf) {
  const { text } = l;
  switch (art) {
    case 'datum':
      return vorschlagDatum(f, l);
    case 'betrag':
      return vorschlagBetrag(f, l);
    // Zeitraum und Prozent (#1035): am liebsten neben der Bezeichnung des Felds („Kündigungsfrist: 3 Monate“).
    case 'zeitraum': {
      const z = naheBeschriftung(text, f, ZEITRAUM_IM_TEXT, (m) => leseZeitraum(`${m[1]} ${m[2]}`) ?? null);
      if (z) l.setze(f, z.wert, z);
      return;
    }
    case 'prozent': {
      const x = naheBeschriftung(text, f, PROZENT_IM_TEXT, (m) => {
        const n = leseProzent(m[1]);
        return n != null && Number.isFinite(n) && n <= 100 ? n : null;
      });
      if (x) l.setze(f, x.wert, x);
    }
  }
}

/** Datum (#1693): neben der eigenen Bezeichnung, sonst das Briefdatum – für weitere Datumsfelder nur unsicher. */
function vorschlagDatum(f: Feld, l: VorschlagLauf) {
  const { a, text } = l;
  if (ohneTag(f)) return vorschlagMonat(f, l);
  // Neben der eigenen Bezeichnung („Fällig am“, „zahlbar bis“); ist es das Briefdatum, mit dessen Sicherheit.
  // Frist in Tagen („innerhalb von 28 Tagen“, #1894) ab dem Datum des Schreibens – nicht für das Feld, das es selbst bekommt.
  const nah = datumNeben(
    text,
    feldWoerter(f, l.gruppen),
    l.erstes.get('datum') === f.key ? undefined : a.datum?.wert,
    ortRang(f, 'datum', l),
  );
  if (nah) return l.setze(f, nah.wert, nah.wert === a.datum?.wert ? a.datum : nah);
  // Wörter vor dem Wert aus dem Paket (#2009), aber nicht im Text: lieber leer als das Datum des Schreibens.
  if (!a.datum || mitWoertern(f)) return;
  // Zwei Felder eines Paars (#1646) nicht mit demselben Wert aus einer Fundstelle, in der zwei Daten stehen.
  const p = l.partner.get(f.key);
  const andere = p ? l.vorschlag(p) : undefined;
  if (andere?.wert === a.datum.wert && andere.fundstelle === a.datum.fundstelle && datenIn(a.datum.fundstelle) >= 2) return;
  // Zeitraum, den Ablago nicht als Paar lesen konnte (#1669): lieber leer als das Ende in „Von“.
  if (p && !andere && ungeklaerterZeitraum(a.datum.fundstelle)) return;
  // Ohne Angabe ist eine Rechnung sofort fällig (#1894) – „Fällig am“ bekommt das Datum des Schreibens wie andere
  // weitere Felder unsicher. Nie aber „Zahlungseingang am“, „Bezahlt am“ oder „Skonto bis“: Das sagt nur ihre Bezeichnung.
  if (l.erstes.get('datum') !== f.key && nurMitBezeichnung(feldWoerter(f, l.gruppen))) return;
  l.setze(f, a.datum.wert, l.erstes.get('datum') === f.key ? a.datum : { ...a.datum, sicherheit: 'niedrig' });
}

/**
 * Genauigkeit Monat oder Jahr (#1722, #1715): nur neben der eigenen Bezeichnung – ein Briefdatum ist tagesgenau, nie
 * „nächste HU“. `setze` macht daraus den gespeicherten Tag.
 */
function vorschlagMonat(f: Feld, l: VorschlagLauf) {
  const m = (nurJahr(f) ? jahrNeben : monatNeben)(l.text, feldWoerter(f, l.gruppen));
  if (m) l.setze(f, m.wert, m);
}

/**
 * Betrag (#1693): neben der eigenen Bezeichnung („Netto“, „Skonto“). Den Gesamtbetrag bekommt nur das erste Betragsfeld
 * und eines ohne eigene Wörter („Summe“, „Betrag“) – „Netto gesamt“ ist nie der Bruttobetrag.
 */
function vorschlagBetrag(f: Feld, l: VorschlagLauf) {
  const woerter = feldWoerter(f, l.gruppen);
  const allgemein = l.erstes.get('betrag') === f.key || !woerter.length;
  const b = allgemein
    ? l.a.betrag
    : woerter.includes('skonto')
      ? skontoBetrag(l, woerter)
      : betragNeben(l.text, woerter, ortRang(f, 'betrag', l));
  if (b) l.setze(f, f.typ === 'zahl' ? b.wert.betrag : b.wert, b);
}

/** Skonto bis 10 % – mehr ist kein Skonto, sondern der Betrag nach Abzug. */
const SKONTO_MAX = 0.1;
/** „2 % Skonto“, „Skonto 2 %“, „2% Skonto“. */
const SKONTO_PROZENT =
  /(?<![\d,.])(\d{1,2}(?:[.,]\d{1,2})?)[ \t]?%[ \t]*Skonto|Skonto[ \t]*(?:von[ \t]*)?(\d{1,2}(?:[.,]\d{1,2})?)[ \t]?%/i;

/**
 * Skonto (#2011): Der Abzug, nicht der Betrag danach. „Zahlbar bis … mit 2 % Skonto (569,07 €)“ nennt den Zahlbetrag –
 * der Abzug ist dann die Differenz zum Gesamtbetrag. Steht nur der Prozentsatz da, rechnet Ablago ihn vom Gesamtbetrag.
 */
function skontoBetrag(l: VorschlagLauf, woerter: readonly string[]): Fund<Betrag> | null {
  const b = betragNeben(l.text, woerter);
  const gesamt = l.a.betrag?.wert;
  const rund = (n: number) => Math.round(n * 100) / 100;
  if (b && (!gesamt || gesamt.betrag <= 0 || b.wert.betrag <= gesamt.betrag * SKONTO_MAX)) return b;
  if (!gesamt || gesamt.betrag <= 0) return null;
  if (b && b.wert.betrag < gesamt.betrag) {
    const abzug = rund(gesamt.betrag - b.wert.betrag);
    if (abzug > 0 && abzug <= gesamt.betrag * SKONTO_MAX) return { ...b, wert: { ...b.wert, betrag: abzug } };
  }
  const m = SKONTO_PROZENT.exec(l.text);
  const p = m ? Number((m[1] ?? m[2]).replace(',', '.')) : NaN;
  if (!m || !(p > 0) || p / 100 > SKONTO_MAX) return null;
  return {
    wert: { ...gesamt, betrag: rund((gesamt.betrag * p) / 100) },
    sicherheit: 'mittel',
    fundstelle: ausschnitt(l.text, m.index, m[0].length),
  };
}

/** Fund aus Person oder Briefkopf übernehmen, wenn es Wert und Quelle gibt. */
const fundAus = (l: VorschlagLauf, f: Feld, w: string | undefined, quelle: { fundstelle: string } | null, s: Sicherheit = 'mittel') =>
  w && quelle ? l.setze(f, w, { sicherheit: s, fundstelle: quelle.fundstelle }) : undefined;

/** Person (Vorname, Nachname, Funktion) und Name (Briefkopf oder Organisation der Person – nicht bei Personentypen). */
function vorschlagPerson(f: Feld, art: (typeof PERSON_ARTEN)[number], l: VorschlagLauf) {
  const bk = l.a.briefkopf;
  const p = l.a.person;
  switch (art) {
    case 'vorname':
      return fundAus(l, f, p?.vorname, p, 'mittel');
    case 'nachname':
      return fundAus(l, f, p?.nachname, p, 'mittel');
    case 'funktion':
      return fundAus(l, f, p?.funktion, p, 'mittel');
    case 'name':
      if (l.personTyp) return;
      return fundAus(l, f, bk?.name ?? p?.organisation, bk ?? p, bk?.fundstelle.includes('·') ? 'hoch' : 'mittel');
  }
}

/** Anschrift aus dem Briefkopf: Straße (ohne Feld für die Hausnummer mit ihr), Hausnummer, PLZ, Ort. */
function vorschlagBriefkopf(f: Feld, art: (typeof BRIEFKOPF_ARTEN)[number], l: VorschlagLauf) {
  const bk = l.a.briefkopf;
  switch (art) {
    case 'strasse': {
      const mitNr = !l.hatArt('hausnummer') && bk?.hausnummer ? `${bk.strasse} ${bk.hausnummer}` : bk?.strasse;
      return fundAus(l, f, mitNr, bk);
    }
    case 'hausnummer':
      return fundAus(l, f, bk?.hausnummer, bk);
    case 'plz':
      if (bk?.plz) l.setze(f, f.typ === 'zahl' ? Number(bk.plz) : bk.plz, { sicherheit: 'mittel', fundstelle: bk.fundstelle });
      return;
    case 'ort':
      return fundAus(l, f, bk?.ort, bk);
  }
}

/** Worte einer Zahlungsaufforderung um eine Nummer (#1895): Dort steht der Verwendungszweck. */
const ZAHLUNGSAUFFORDERUNG = /(?<![\p{L}])(?:überweis\p{L}*|unter Angabe|Verwendungszweck|Zahlungsreferenz)(?![\p{L}])/iu;

/** Nummer mit passender Beschriftung: Feld „Kundennummer“ ↔ gefunden „Kundennummer“; „Rechnungs-Nr.“ ↔ „Rechnungsnummer“. */
function vorschlagNummer(f: Feld, l: VorschlagLauf) {
  const stamm = (s: string) =>
    klein(s)
      .replace(/[^a-z]/g, '')
      .replace(/(nummer|nr)$/, '');
  // Fundort (#1716): von mehreren beschrifteten Stellen die am bevorzugten Ort – bei gleichem Ort die erste.
  const rang = ortRang(f, 'nummer', l);
  // Die Mitgliedsnummer des Absenders in seinem Verband (#2338) gehört in kein Feld – auch nicht über das Wort davor.
  const fremd = new Set(l.a.nummern.filter((x) => x.vomAbsender && x.label === 'Mitgliedsnummer').map((x) => x.wert));
  const beschriftet = l.a.nummern
    .filter((x) => !fremd.has(x.wert))
    .filter((x) => {
      const s = stamm(x.label);
      return !!s && (s === stamm(f.label) || s === stamm(f.key));
    })
    .map((x, n) => ({ x, n, p: x.i === undefined ? 0 : rang(x.i) }))
    .sort((a, b) => b.p - a.p || a.n - b.n)
    .map((y) => y.x);
  // Nummer aus der Zahlungsaufforderung („Bitte überweisen Sie … unter Angabe der Rechnungsnummer …“, #1895) ist der
  // Verwendungszweck: Sie zählt nur, wenn die Nummer sonst nirgends beschriftet steht – und dann nur unsicher.
  const zahlung = beschriftet.filter((x) => ZAHLUNGSAUFFORDERUNG.test(x.fundstelle));
  const n =
    beschriftet.find((x) => !zahlung.includes(x)) ??
    (zahlung[0] ? { ...zahlung[0], sicherheit: 'niedrig' as const } : undefined) ??
    // Ohne feste Beschriftung (#1657): direkt hinter dem Wort des Felds („Rechnung R-2026-1120“); heißt das Feld nur
    // „Nummer“, hinter dem Namen des Typs (#1693: „Kontoauszug 1/2021“).
    nummerHinterWort(l.text, nummernWoerter(f, l.gruppen)) ??
    (nummernWoerter(f).length || !l.typName ? null : nummerHinterWort(l.text, nummernWoerter({ key: '', label: l.typName }, l.gruppen)));
  if (n && !fremd.has(n.wert)) l.setze(f, f.typ === 'zahl' ? Number(n.wert.replace(/\D/g, '')) || '' : n.wert, n);
}

/** Ganzes Wort im Text, Groß- und Kleinschreibung egal (Auswahl, #728). */
const wortMuster = (x: string, flags = 'i') => new RegExp(`(?<![\\wÄÖÜäöüß])${esc(x)}(?![\\wÄÖÜäöüß])`, flags);

/**
 * Texte, an denen eine Option erkannt wird: fester Wert, Beschriftungen (#728) und Erkennungswörter je Option aus dem
 * Paket (#1714) – kürzere als 3 Zeichen nie.
 */
const optionsTexte = (f: Feld, o: string) =>
  [o, ...optionTexte(f, o), ...(f.erkennung?.woerter?.jeOption?.[o] ?? [])].filter((y) => y.length >= ERKENNUNGSWORT_MIN);

/** Option direkt am Anfang (hinter einem Erkennungswort vor dem Wert, #1714) – der längste passende Text. */
function optionAmAnfang(f: Feld, rest: string): { wert: string; laenge: number } | null {
  let best: { wert: string; laenge: number } | null = null;
  for (const o of f.optionen ?? [])
    for (const x of optionsTexte(f, o))
      if ((!best || x.length > best.laenge) && new RegExp(`^${esc(x)}(?![\\wÄÖÜäöüß])`, 'i').test(rest))
        best = { wert: o, laenge: x.length };
  return best;
}

/**
 * Bedingter Satz (#1714, Punkt 3): „Weist das Prüfungsergebnis geringe Mängel aus, …“, „Wenn …“, „Falls …“ – dort ist
 * eine Option ein Hinweis, kein Ergebnis. Zählt der Anfang des Satzes (nach „.“, „!“, „?“, „:“, „;“ oder einer
 * Leerzeile, höchstens 200 Zeichen zurück) oder der Anfang der Zeile – über einem Satz steht oft eine Überschrift ohne
 * Punkt. Nur großgeschrieben, damit ein umbrochenes „werden“ mitten im Satz nicht zählt. „Bei …“ zählt nicht dazu: „Bei
 * der Untersuchung wurden … festgestellt“ ist ein Ergebnis.
 */
function imBedingtenSatz(text: string, i: number): boolean {
  const BEDINGT = /^(?:Wenn|Falls|Sofern|Soweit|Weist|Wurden|Werden|Sollten?)(?![\wäöüß])/;
  const ab = Math.max(0, i - 200);
  const teile = text.slice(ab, i).split(/[.!?:;](?=\s)|\n[ \t]*\n|\f/);
  // Ohne Satzanfang im Ausschnitt ist das erste Wort nur ein Wort mitten im Satz.
  const satz = teile.length > 1 || ab === 0 ? teile[teile.length - 1].trimStart() : '';
  // Der Zeilenanfang zählt nur, wenn er in diesen 200 Zeichen liegt – nie bis zum Anfang eines langen Texts zurück.
  const vor = text.slice(ab, i);
  const umbruch = Math.max(vor.lastIndexOf('\n'), vor.lastIndexOf('\f'));
  const zeile = umbruch >= 0 || ab === 0 ? vor.slice(umbruch + 1).trimStart() : '';
  return BEDINGT.test(satz) || BEDINGT.test(zeile);
}

/** Nicht angekreuzt (#2009): „☐ Erstbescheinigung ☒ Folgebescheinigung“ – direkt davor ein leeres Kästchen. */
const leeresKaestchen = (text: string, i: number) => /(?:[☐□]|\[[ \t]?\])[ \t]*$/u.test(text.slice(Math.max(0, i - 4), i));
/** Verneint (#1893): „Bitte nicht überweisen“, „keine Lastschrift“ – direkt davor „nicht“ oder „kein…“. */
/** Einheit hinter einer Zahl („1,0 bar“ Druck, #1893): keine Option. */
const nachZahl = (text: string, i: number) => /\d[ \t]?$/.test(text.slice(Math.max(0, i - 2), i));
const verneint = (text: string, i: number) =>
  /(?<![\p{L}])(?:nicht|kein(?:e|en|er)?)[ \t]+(?:per[ \t]+|mehr[ \t]+)?$/iu.test(text.slice(Math.max(0, i - 20), i));

/**
 * Auswahl (#728, #1714): Kommen mehrere Optionen im Text vor, gewinnt die früheste Stelle – nicht die Reihenfolge der
 * Liste. Die Seiten stehen im Volltext hintereinander, so schlägt Seite 1 jede spätere. Gleiche Stelle: der längere
 * Text. Stellen in bedingten Sätzen zählen nicht. Gesetzt wird immer der feste Wert.
 */
function vorschlagAuswahl(f: Feld, l: VorschlagLauf) {
  const { text } = l;
  // Nur Überschriften (#1901, Mahnstufe): nur die Erkennungswörter je Option, nur als Überschrift auf der ersten Seite.
  if (f.erkennung?.ueberschrift) {
    const u = ueberschriftOption(f, text);
    if (u) l.setze(f, f.mehrfach ? [u.wert] : u.wert, { sicherheit: 'mittel', fundstelle: u.fundstelle });
    return;
  }
  // Eine Option, die heißt wie der Typ („Bezahlt per: Rechnung“ an einer Rechnung, #1893), steht auf jedem Beleg –
  // ihr Name allein sagt nichts. Sie zählt nur über ihre Erkennungswörter aus dem Paket („auf Rechnung“).
  const typName = l.typName ? klein(l.typName) : null;
  const eigene = (o: string) => new Set((f.erkennung?.woerter?.jeOption?.[o] ?? []).map(klein));
  // Fundort (#1716): Kleingedrucktes zählt weniger; sonst die früheste Stelle.
  const rang = ortRang(f, 'auswahl', l);
  let best: { wert: string; i: number; laenge: number; p: number } | undefined;
  for (const o of f.optionen ?? [])
    for (const x of optionsTexte(f, o)) {
      if (typName && klein(x) === typName && !eigene(o).has(typName)) continue;
      const m = besteStelle(text, x, rang);
      const neu = m ? { wert: o, i: m.i, laenge: x.length, p: m.p } : undefined;
      if (neu && besser(neu, best)) best = neu;
    }
  if (best) l.setze(f, f.mehrfach ? [best.wert] : best.wert, { sicherheit: 'niedrig', fundstelle: ausschnitt(text, best.i, best.laenge) });
}

/** Stelle `a` vor `b`: besserer Fundort, dann früher, dann der längere Text. */
const besser = (a: { i: number; laenge: number; p: number }, b?: { i: number; laenge: number; p: number }) =>
  !b || a.p > b.p || (a.p === b.p && (a.i < b.i || (a.i === b.i && a.laenge > b.laenge)));

/**
 * Die beste Stelle eines Optionstexts (#1716): nicht in bedingten oder verneinten Sätzen, nicht hinter einer Zahl, nicht
 * an einem leeren Kästchen; Kleingedrucktes zählt weniger, sonst die früheste.
 */
function besteStelle(text: string, x: string, rang: (i: number) => number): { i: number; p: number } | undefined {
  return [...text.matchAll(wortMuster(x, 'gi'))]
    .filter(
      (y) => !imBedingtenSatz(text, y.index) && !verneint(text, y.index) && !nachZahl(text, y.index) && !leeresKaestchen(text, y.index),
    )
    .map((y) => ({ i: y.index, p: Math.min(0, rang(y.index)) }))
    .sort((a, b) => b.p - a.p || a.i - b.i)[0];
}

/**
 * Die Option eines Auswahlfelds mit `erkennung.ueberschrift` (#1901), deren Erkennungswort als Überschrift auf der ersten
 * Seite steht („1. Mahnung“, „Zahlungserinnerung“); früheste Stelle, dort das längere Wort. Der Name der Option allein
 * zählt nicht – „keine“ oder „Erinnerung“ stünden sonst in fast jedem Brief.
 */
export function ueberschriftOption(f: Pick<Feld, 'optionen' | 'erkennung'>, text: string): { wert: string; fundstelle: string } | null {
  let best: { wert: string; i: number; laenge: number; fundstelle: string } | null = null;
  for (const o of f.optionen ?? []) {
    const u = ueberschriftFund(text, f.erkennung?.woerter?.jeOption?.[o] ?? []);
    if (u && (!best || u.i < best.i || (u.i === best.i && u.wort.length > best.laenge)))
      best = { wert: o, i: u.i, laenge: u.wort.length, fundstelle: u.fundstelle };
  }
  return best ? { wert: best.wert, fundstelle: best.fundstelle } : null;
}

/* ---------- Eigene Organisation und Haushalt (#995, #1043) ---------- */

/** Was eine eigene Mappe (eigene Organisation, Person des Haushalts) als Aussteller verrät. */
export interface EigeneAngaben {
  mappeId: string;
  typId: string;
  namen: string[];
  ustids: string[];
  ibans: string[];
}
/** Aussteller eines Belegs, wie die Erkennung ihn sieht: Absenderzeile oder Verkäufer der E-Rechnung. */
export interface Aussteller {
  name?: string;
  ustid?: string;
  iban?: string;
  fundstelle: string;
}

/** Namen, USt-Id und IBAN einer Mappe aus ihren Feldern (Name, Vorname + Nachname) – zum Vergleich mit dem Aussteller. */
export function eigeneAngaben(
  typ: Pick<Mappentyp, 'id' | 'felder'>,
  m: { id: string; werte: Record<string, unknown>; titel?: string | null },
): EigeneAngaben {
  const werte = (art: Erkennungsart) =>
    typ.felder
      .filter((f) => (f.typ === 'text' || f.typ === 'langtext') && artVon(f) === art)
      .flatMap((f) => (Array.isArray(m.werte[f.key]) ? (m.werte[f.key] as unknown[]) : [m.werte[f.key]]))
      .filter((x): x is string => typeof x === 'string' && !!x.trim())
      .map((x) => x.trim());
  const person = [...werte('vorname'), ...werte('nachname')].join(' ').trim();
  const namen = [
    ...new Set([...werte('name'), ...(person.includes(' ') ? [person] : []), ...(m.titel?.trim() ? [m.titel.trim()] : [])]),
  ].filter((n) => n.replace(/\s/g, '').length >= 4);
  const norm = (x: string) => x.replace(/\s/g, '').toUpperCase();
  return { mappeId: m.id, typId: typ.id, namen, ustids: werte('ustid').map(norm), ibans: werte('iban').map(norm) };
}

/**
 * Ist eine eigene Mappe der Aussteller (#1043)? Ihr Name steht in der Absenderzeile bzw. als Verkäufer der E-Rechnung,
 * oder ihre USt-Id bzw. IBAN ist die des Verkäufers. Nur dann ist ein Beleg „ausgehend“ – und auch das nur als
 * Vorschlag mit Hinweis (Ergänzung Sicherheit: ein gefälschter Aussteller soll nicht unbemerkt als eigene Rechnung
 * durchgehen). Der Name im Anschriftfeld (Empfänger) zählt nicht.
 */
export function eigenerAussteller(a: Aussteller | null | undefined, eigene: EigeneAngaben[]): EigeneAngaben | null {
  if (!a) return null;
  const norm = (x: string | undefined) => (x ?? '').replace(/\s/g, '').toUpperCase();
  for (const e of eigene) {
    if (a.ustid && e.ustids.includes(norm(a.ustid))) return e;
    if (a.iban && e.ibans.includes(norm(a.iban))) return e;
    if (a.name && e.namen.some((n) => wertMuster(n, 'name')?.test(a.name!))) return e;
  }
  return null;
}
