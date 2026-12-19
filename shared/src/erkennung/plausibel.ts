/**
 * Plausibilität der Felder (#1693, Teil 2): Nachdem die eingebaute Erkennung alle Felder eines Typs gefüllt hat, prüft
 * sie, ob die Werte zueinander passen – und hebt oder senkt danach die Sicherheit je Feld. Ein Wert, der offensichtlich
 * nicht stimmen kann, soll nie als „sicher“ dastehen; einer, den ein zweiter Wert bestätigt, schon.
 *
 * - IBAN: nur mit richtiger Prüfziffer (sonst kein Vorschlag).
 * - Datum: weiter als zwei Jahre nach heute oder vor 1950 höchstens „unsicher“; in einem Datumspaar (#1646) liegt
 *   „Bis“ nicht vor „Von“, sonst sind beide höchstens „unsicher“. Eine Fälligkeit oder Frist („Fällig am“, „Zahlbar
 *   bis“) liegt nicht vor dem Datum des Schreibens, sonst höchstens „unsicher“ (eine Mahnung nennt manchmal die alte
 *   Fälligkeit – deshalb nur gesenkt, nicht verworfen).
 * - Beträge: Netto + Steuer = Gesamtbetrag (bis 2 Cent). Stimmt es, sind Netto und Steuer „sicher“. Stimmt es nicht,
 *   gewinnt ein anderer Betrag aus dem Text, der passt (wenn der Gesamtbetrag nicht sicher war); sonst sind alle drei
 *   höchstens „unsicher“ mit Hinweis.
 *
 * - Positionen (#1899): Ergeben die Zeilen einer GOÄ/GOZ-Rechnung eine Summe, die als Betrag im Text steht, ist sie
 *   der Gesamtbetrag – „sicher“, wenn er schon so erkannt war; sonst ersetzt sie einen nicht sicheren Gesamtbetrag
 *   (etwa den Betrag der einzigen gelesenen Position).
 *
 * Welche Felder Netto und Steuer sind, ergibt sich aus den Wörtern des Felds (feldWoerter) – kein Code je Mappentyp.
 * Exakte Quellen (E-Rechnung, Gelerntes) setzt der Server erst danach; sie bleiben unberührt.
 */
import type { Betrag, Feld } from '../model';
import { t } from '../texte';
import { regionZahl } from '../region';
import { alleBetraege, ausschnitt, istIban, type Sicherheit } from './angaben';
import type { Erkennungsart } from './arten';
import { feldWoerter, feldWorteFuerEinheit } from './beschriftet';
import { gespeichert, ohneTag } from '../monatsdatum';
import { positionsSumme } from './positionen';
import { bestaetigteSummen, type Gegenprobe, gegenprobeBetrag, verleseneSumme } from './gegenprobe';

/** Was die Prüfung an einem Vorschlag liest und ändert (Teil von `Vorschlag`, ohne Import – sonst ein Kreis). */
interface PlausiVorschlag {
  wert: unknown;
  sicherheit: Sicherheit;
  fundstelle: string;
  hinweis?: string;
}

/** Was die Prüfung über den Typ und den Text wissen muss. */
export interface PlausiLage {
  text: string;
  felder: ReadonlyArray<{ feld: Feld; art: Erkennungsart }>;
  /** Das erste Betragsfeld: Es bekommt den Gesamtbetrag (Brutto). */
  erstesBetrag?: string;
  /** Datumspaare (#1646): Beginn und Ende. */
  paare: ReadonlyArray<{ beginn: Feld; ende: Feld }>;
  gruppen: readonly (readonly string[])[];
  /** Datum des Schreibens (ISO), wenn gefunden. */
  briefdatum?: string;
  /** Heute (für „weit in der Zukunft“); Tests geben es fest vor. */
  heute: Date;
}

/** So weit nach heute ist ein Datum noch üblich (Fälligkeit, Vertragsende); darüber höchstens „unsicher“. */
const ZUKUNFT_JAHRE = 2;
/** Davor ist ein Datum auf Post ungewöhnlich (Geburtsdaten gibt es, deshalb nur „unsicher“, nicht weg). */
const FRUEHESTENS = '1950-01-01';
/** Netto + Steuer darf so weit vom Gesamtbetrag abweichen (Rundung je Position). */
const TOLERANZ = 0.02;

/** Höchstens „unsicher“; ein vorhandener Hinweis bleibt (der erste Grund zählt). */
function senke(x: PlausiVorschlag, hinweis: string): void {
  x.sicherheit = 'niedrig';
  x.hinweis ??= hinweis;
}

/** Prüft die Vorschläge `v` in place. */
export function pruefePlausibel(v: Record<string, PlausiVorschlag>, lage: PlausiLage): void {
  pruefeIban(v, lage);
  pruefeDatumRahmen(v, lage);
  pruefeDatumPaare(v, lage);
  pruefeFristNachBrief(v, lage);
  pruefeBetraege(v, lage);
  pruefePositionsSumme(v, lage);
  pruefeSummeDerPosten(v, lage);
}

/** IBAN mit falscher Prüfziffer nie vorschlagen – auch nicht aus einem Erkennungshinweis mit Muster. */
function pruefeIban(v: Record<string, PlausiVorschlag>, lage: PlausiLage): void {
  for (const { feld, art } of lage.felder) {
    const x = v[feld.key];
    if (art === 'iban' && x && typeof x.wert === 'string' && !istIban(x.wert)) delete v[feld.key];
  }
}

/** ISO-Datum `jahre` nach `d`. */
const nachJahren = (d: Date, jahre: number) =>
  `${String(d.getUTCFullYear() + jahre).padStart(4, '0')}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;

/** Datum weit in der Zukunft oder sehr weit zurück: höchstens „unsicher“. */
function pruefeDatumRahmen(v: Record<string, PlausiVorschlag>, lage: PlausiLage): void {
  const spaetestens = nachJahren(lage.heute, ZUKUNFT_JAHRE);
  for (const { feld } of lage.felder) {
    const x = v[feld.key];
    if (feld.typ !== 'datum' || !x || typeof x.wert !== 'string') continue;
    // Genauigkeit Monat oder Jahr (#1722, #1715): Der Monat bzw. das Jahr in zwei Jahren zählt ganz – „nächste HU
    // 11/2028“ im November 2026.
    const grenze = ohneTag(feld) ? (gespeichert({ typ: 'datum', genauigkeit: feld.genauigkeit }, spaetestens) ?? spaetestens) : spaetestens;
    if (x.wert > grenze) senke(x, t('gemeinsam.erkennung.plausibel-zukunft'));
    else if (x.wert < FRUEHESTENS) senke(x, t('gemeinsam.erkennung.plausibel-frueh'));
  }
}

/** „Bis“ vor „Von“ (#1646): beide höchstens „unsicher“. */
function pruefeDatumPaare(v: Record<string, PlausiVorschlag>, lage: PlausiLage): void {
  for (const { beginn, ende } of lage.paare) {
    const a = v[beginn.key];
    const b = v[ende.key];
    if (!a || !b || typeof a.wert !== 'string' || typeof b.wert !== 'string' || b.wert >= a.wert) continue;
    const h = t('gemeinsam.erkennung.plausibel-zeitraum', { von: beginn.label, bis: ende.label });
    senke(a, h);
    senke(b, h);
  }
}

/** Wörter eines Felds, das eine Fälligkeit oder Frist nach dem Schreiben meint (klein, ohne Umlaute wie feldWoerter). */
const FRIST_WOERTER = ['fallig', 'zahlbar', 'zahlungsziel', 'zahlungsfrist', 'spatestens', 'frist'];
const istFrist = (f: Feld, gruppen: PlausiLage['gruppen']) => feldWoerter(f, gruppen).some((w) => FRIST_WOERTER.some((x) => w.includes(x)));

/** Fälligkeit vor dem Datum des Schreibens (#1693): höchstens „unsicher“. Monatsfelder (#1722) und Paare nicht. */
function pruefeFristNachBrief(v: Record<string, PlausiVorschlag>, lage: PlausiLage): void {
  const brief = lage.briefdatum;
  if (!brief) return;
  const inPaar = new Set(lage.paare.flatMap((p) => [p.beginn.key, p.ende.key]));
  for (const { feld } of lage.felder) {
    const x = v[feld.key];
    if (feld.typ !== 'datum' || ohneTag(feld) || inPaar.has(feld.key)) continue;
    if (!x || typeof x.wert !== 'string' || x.wert >= brief || !istFrist(feld, lage.gruppen)) continue;
    senke(x, t('gemeinsam.erkennung.plausibel-vor-brief', { feld: feld.label }));
  }
}

/** Betrag eines Vorschlags (Feldart Betrag oder Zahl); null = keiner. */
function betragVon(x: PlausiVorschlag | undefined): { betrag: number; waehrung?: string } | null {
  if (!x) return null;
  if (typeof x.wert === 'number' && Number.isFinite(x.wert)) return { betrag: x.wert };
  const b = x.wert as Betrag | null;
  return b && typeof b === 'object' && typeof b.betrag === 'number' ? b : null;
}

/** Rolle eines Betragsfelds nach seinen Wörtern: Netto, Steuer oder keine. */
function rolle(f: Feld, gruppen: PlausiLage['gruppen']): 'netto' | 'steuer' | null {
  const w = feldWoerter(f, gruppen);
  if (w.some((x) => x.includes('netto'))) return 'netto';
  if (w.some((x) => x.includes('steuer') || x === 'mwst' || x === 'ust')) return 'steuer';
  return null;
}

/** Netto-, Steuer- und Gesamtbetragsfeld – nur, wenn jede Rolle genau ein Feld hat. */
function betragsRollen(lage: PlausiLage): { netto: Feld; steuer: Feld; brutto: Feld } | null {
  const felder = lage.felder.filter((x) => x.art === 'betrag').map((x) => x.feld);
  const brutto = felder.find((f) => f.key === lage.erstesBetrag);
  const mit = felder.map((f) => ({ f, r: rolle(f, lage.gruppen) }));
  const netto = mit.filter((x) => x.r === 'netto');
  const steuer = mit.filter((x) => x.r === 'steuer');
  if (!brutto || netto.length !== 1 || steuer.length !== 1 || mit.find((x) => x.f === brutto)?.r) return null;
  return { netto: netto[0].f, steuer: steuer[0].f, brutto };
}

/** Netto + Steuer = Gesamtbetrag (#1693): stimmig → Netto und Steuer sicher; sonst der stimmige Kandidat oder alle unsicher. */
function pruefeBetraege(v: Record<string, PlausiVorschlag>, lage: PlausiLage): void {
  const r = betragsRollen(lage);
  if (!r) return;
  const [n, s, b] = [r.netto, r.steuer, r.brutto].map((f) => betragVon(v[f.key]));
  if (!n || !s || !b) return;
  const w = new Set([n.waehrung, s.waehrung, b.waehrung].filter(Boolean));
  if (w.size > 1) return;
  const summe = n.betrag + s.betrag;
  const stimmig = () => {
    v[r.netto.key].sicherheit = 'hoch';
    v[r.steuer.key].sicherheit = 'hoch';
  };
  if (Math.abs(summe - b.betrag) <= TOLERANZ) return stimmig();
  // Widerspruch: Steht die Summe als eigener Betrag im Text, gewinnt sie – aber nie gegen einen sicheren Gesamtbetrag.
  const alt =
    v[r.brutto.key].sicherheit === 'hoch'
      ? undefined
      : alleBetraege(lage.text).find((x) => Math.abs(x.wert.betrag - summe) <= TOLERANZ && (!b.waehrung || x.wert.waehrung === b.waehrung));
  if (alt) {
    const x = v[r.brutto.key];
    x.wert = typeof x.wert === 'number' ? alt.wert.betrag : alt.wert;
    x.sicherheit = 'mittel';
    x.fundstelle = ausschnitt(lage.text, alt.i, alt.laenge);
    return stimmig();
  }
  const h = t('gemeinsam.erkennung.plausibel-betraege');
  for (const f of [r.netto, r.steuer, r.brutto]) senke(v[f.key], h);
}

/** Summe der Positionen (#1899) bestätigt oder ersetzt den Gesamtbetrag. */
function pruefePositionsSumme(v: Record<string, PlausiVorschlag>, lage: PlausiLage): void {
  const key = lage.erstesBetrag;
  const x = key ? v[key] : undefined;
  const b = betragVon(x);
  if (!x || !b || (b.waehrung && b.waehrung !== 'EUR')) return;
  const summe = positionsSumme(lage.text);
  if (summe == null) return;
  if (Math.abs(b.betrag - summe) <= TOLERANZ) {
    if (!x.hinweis) x.sicherheit = 'hoch';
    return;
  }
  if (x.sicherheit === 'hoch') return;
  const alt = alleBetraege(lage.text).find((y) => Math.abs(y.wert.betrag - summe) <= TOLERANZ);
  if (!alt) return;
  x.wert = typeof x.wert === 'number' ? alt.wert.betrag : alt.wert;
  x.sicherheit = 'mittel';
  x.fundstelle = ausschnitt(lage.text, alt.i, alt.laenge);
}

/** Betrag für einen Hinweis, mit zwei Nachkommastellen nach der Region. */
const geld = (n: number) => regionZahl(n, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Gesamtbetrag aus der Summe der Posten (#2189): die größte bestätigte Summe, die im Text steht (Sicherheit mittel),
 * sonst die Summe hinter einem verlesenen Betrag (unsicher, mit Hinweis). null = keine.
 */
function vorschlagAusSumme(text: string, als: (betrag: number) => unknown): PlausiVorschlag | null {
  const summe = bestaetigteSummen(text).find((y) => y.stelle);
  if (summe?.stelle)
    return { wert: als(summe.betrag), sicherheit: 'mittel', fundstelle: ausschnitt(text, summe.stelle.i, summe.stelle.laenge) };
  const v = verleseneSumme(text);
  if (!v) return null;
  return {
    wert: als(v.betrag),
    sicherheit: 'niedrig',
    fundstelle: ausschnitt(text, v.stelle.i, v.stelle.laenge),
    hinweis: t('gemeinsam.erkennung.plausibel-posten-verlesen', { betrag: geld(v.betrag) }),
  };
}

/**
 * Summe der Posten (#2189): Ergeben Posten und Zwischensummen einen Gesamtbetrag, bestätigt oder ersetzt er den
 * vorgeschlagenen. Fehlt ein Vorschlag oder ist er nur ein einzelner Posten („Prüfgebühr 12,80“), gilt die Summe – auch
 * ohne „Summe“ davor. Weicht der Vorschlag in einer Ziffer ab (verlesen), gilt die Summe; sonst bleibt er, höchstens
 * „unsicher“.
 */
function pruefeSummeDerPosten(v: Record<string, PlausiVorschlag>, lage: PlausiLage): void {
  const key = lage.erstesBetrag;
  const feld = lage.felder.find((x) => x.feld.key === key)?.feld;
  if (!key || !feld) return;
  const als = (betrag: number) => (feld.typ === 'zahl' ? betrag : { betrag, waehrung: 'EUR' });
  const x = v[key];
  const b = offenerEuroBetrag(x);
  if (x && b == null) return;
  const g = b == null ? null : gegenprobeBetrag(lage.text, b);
  if (g) return korrigiere(x, g, als);
  // Kein Vorschlag oder nur ein einzelner Posten („Prüfgebühr 12,80“): die größere Summe der Posten.
  const neu = vorschlagAusSumme(lage.text, als);
  if (neu && (b == null || (betragVon(neu)?.betrag ?? 0) > b)) v[key] = neu;
}

/** Betrag eines nicht sicheren Vorschlags in Euro; null = keiner, sicher oder andere Währung. */
function offenerEuroBetrag(x: PlausiVorschlag | undefined): number | null {
  const b = betragVon(x);
  return b && x?.sicherheit !== 'hoch' && (!b.waehrung || b.waehrung === 'EUR') ? b.betrag : null;
}

/** Ergebnis der Gegenprobe am Vorschlag: verlesen → die Summe (unsicher), anders → höchstens unsicher mit Hinweis. */
function korrigiere(x: PlausiVorschlag, g: Gegenprobe, als: (betrag: number) => unknown): void {
  if (g.art === 'passt') return;
  const betrag = geld(g.betrag);
  if (g.art === 'anders') return senke(x, t('gemeinsam.erkennung.plausibel-posten', { betrag }));
  x.wert = als(g.betrag);
  x.sicherheit = 'niedrig';
  x.hinweis = t('gemeinsam.erkennung.plausibel-posten-verlesen', { betrag });
}

/** Wörter eines Zählerstands (#2187): Er wächst nur – Kilometerstand, Laufleistung, Zählerstand. */
const ZAEHLER = /kilometerstand|km-st|kilometer-stand|laufleistung|tachostand|z(?:ä|ae|a)hlerstand/;

/**
 * Ist das Feld ein Stand, der nur wächst (#2187)? Ein Zahlfeld, dessen Bezeichnung, Schlüssel oder Erkennungswörter einen
 * Kilometer- oder Zählerstand nennen. Ein kleinerer Wert als ein früherer zum selben Fahrzeug ist dann nicht sicher.
 */
export function istZaehlerstand(f: Feld): boolean {
  return f.typ === 'zahl' && ZAEHLER.test(feldWorteFuerEinheit(f).replace(/_/g, ''));
}

/** Ein früherer Stand zum Vergleich (#2187): Wert und Datum der anderen Mappe. */
export interface FruehererStand {
  wert: number;
  datum: string;
}

/**
 * Zählerstand gegen frühere Stände prüfen (#2187): Ist der vorgeschlagene Wert kleiner als ein Stand, der vorher (früheres
 * Datum) zum selben Bezug abgelegt wurde, ist er höchstens „unsicher“ – die Texterkennung hat sich wohl verlesen.
 */
export function pruefeZaehlerstand(
  x: PlausiVorschlag,
  datum: string,
  frueher: readonly FruehererStand[],
  format: (n: number) => string,
): boolean {
  if (typeof x.wert !== 'number') return false;
  const groesser = frueher.filter((s) => s.datum < datum && s.wert > (x.wert as number)).sort((a, b) => b.wert - a.wert)[0];
  if (!groesser) return false;
  senke(x, t('gemeinsam.erkennung.plausibel-zaehler', { wert: format(groesser.wert) }));
  return true;
}
