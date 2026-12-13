import { datumFelderVon, erstesDatum, jahrAus } from '../../../../shared/src/ausdatum';
import { feldLabel } from '../../../../shared/src/beschriftung';
import { ersteId } from '../../../../shared/src/folgtaus';
import { istLeer, type Feld as FeldDef } from '../../../../shared/src/model';
import { mappenApi } from '../../api/mappen';
import { t } from '../../sprache';
import { ausRoh, zuRoh, type Roh, type RohWerte } from '../../werte';
import type { Kern } from './kern';
import { gleichRoh, leerRoh } from './werte';

type Antwort = Awaited<ReturnType<typeof mappenApi.folgen>>['felder'][string] | undefined;

/** Ein Verweisfeld mit seinen Datumsfeldern vorher und nachher (JJJJ-MM-TT) und dem jeweils maßgeblichen Datum. */
interface Kandidat {
  f: FeldDef;
  wa: Record<string, string>;
  wn: Record<string, string>;
  vorher: ReturnType<typeof erstesDatum>;
  jetzt: ReturnType<typeof erstesDatum>;
  frei: boolean;
}

/**
 * Verweisfeld aus einem Datum ableiten (#1648) nach einer Eingabe im Datumsfeld `k`: z. B. „Bis“ geändert → Steuerjahr.
 * Nur solange das Verweisfeld leer ist oder noch den abgeleiteten Vorschlag zeigt – von Hand Gesetztes bleibt. Genau eine
 * passende Mappe: als „Vorschlag“ mit „Zurücknehmen“ eingetragen. Keine: „… anlegen“ angeboten (wie bei „Aus Dokument
 * ausfüllen“), nichts geschieht ohne Klick. Ein veralteter Vorschlag fällt weg, wenn das Datum nicht mehr passt.
 *
 * Mehrere Datumsfelder (#1730, z. B. „Bezahlt am“, sonst „Datum“): Es zählt das erste gefüllte; eine Eingabe in ein
 * späteres ändert nichts, solange ein früheres gefüllt ist. Ändert sich das maßgebliche Datum, darf Ablago auch einen
 * gespeicherten Wert ersetzen – aber nur, wenn er genau die Mappe ist, die aus dem bisherigen Datum folgt (also Ablagos
 * eigener Vorschlag war); dann als Vorschlag mit „Zurücknehmen“. Alles andere gilt als von Hand gesetzt und bleibt.
 */
export function ableitenWeg(z: Kern) {
  const { typ } = z.p;
  /** Noch frei: leer oder ein unveränderter Vorschlag – sonst von Hand gesetzt. */
  const frei = (f: FeldDef) => {
    const s = z.vorschlaege[f.key];
    const jetzt = z.rohRef.current[f.key];
    return istLeer(ausRoh(f, jetzt)) || (s?.art === 'eingetragen' && gleichRoh(jetzt, zuRoh(f, s.wert)));
  };
  const ohne = <T>(x: Record<string, T>, k: string) => Object.fromEntries(Object.entries(x).filter(([y]) => y !== k));
  /** Die passende Mappe als Vorschlag eintragen. */
  function eintragen(f: FeldDef, e: NonNullable<Antwort> & { wert: string }, fundstelle: string) {
    const vorher = z.vorschlaege[f.key]?.vorher ?? z.rohRef.current[f.key] ?? leerRoh(typ, f.key);
    const neu: Roh = f.mehrfach ? [e.wert] : e.wert;
    z.merke(e.wert, { titel: e.titel ?? '', typId: e.typId ?? '' });
    z.setRoh((x) => ({ ...x, [f.key]: neu }));
    z.setVorschlaege((x) => ({ ...x, [f.key]: { wert: neu, sicherheit: 'mittel', fundstelle, art: 'eingetragen', vorher } }));
    z.setAdNeu((x) => ohne(x, f.key));
    z.oeffneAbschnitte([f.key]);
  }
  /** Keine passende Mappe: den eigenen, unveränderten Vorschlag zurücknehmen und „anlegen“ anbieten, wenn es geht. */
  function anbieten(f: FeldDef, e: Antwort, fundstelle: string) {
    const s = z.vorschlaege[f.key];
    if (s?.art === 'eingetragen' && gleichRoh(z.rohRef.current[f.key], zuRoh(f, s.wert))) {
      z.setRoh((x) => ({ ...x, [f.key]: s.vorher ?? leerRoh(typ, f.key) }));
      z.setVorschlaege((x) => ohne(x, f.key));
    }
    const n = e?.neu;
    z.setAdNeu((x) => (n ? { ...ohne(x, f.key), [f.key]: { ...n, fundstelle } } : ohne(x, f.key)));
  }
  /** Die Datumsfelder des Verweisfelds `f` als JJJJ-MM-TT, aus den Rohwerten `w`; leer oder unvollständig = ''. */
  const datumsWerte = (f: FeldDef, w: RohWerte) =>
    Object.fromEntries(
      datumFelderVon(f.ausDatum).map((k) => {
        const d = typ.felder.find((x) => x.key === k);
        const iso = d ? ausRoh(d, w[k]) : null;
        return [k, jahrAus(iso) ? (iso as string) : ''] as const;
      }),
    );
  /** Ändert sich das maßgebliche (erste gefüllte) Datum? */
  const anders = (a: Kandidat['vorher'], b: Kandidat['jetzt']) => a?.feld !== b?.feld || a?.wert !== b?.wert;
  /**
   * Verweisfelder, die aus einem der geänderten Datumsfelder folgen: frei – oder gefüllt, und das maßgebliche Datum
   * ändert sich (nicht bei „Datum“, wenn „Bezahlt am“ gefüllt ist); dann prüft `anwenden`, ob der Wert aus dem bisherigen
   * Datum folgt. Verweisfelder, die selbst unter den geänderten sind, bleiben unberührt.
   */
  function kandidaten(geaendert: RohWerte, alt: RohWerte, neu: RohWerte): Kandidat[] {
    return typ.felder
      .filter(
        (x) =>
          x.typ === 'referenz' &&
          datumFelderVon(x.ausDatum).some((y) => y in geaendert) &&
          !(x.key in geaendert) &&
          z.geschuetzt[x.key] === undefined &&
          !z.ausgeblendet.has(x.key),
      )
      .map((f) => {
        const wa = datumsWerte(f, alt);
        const wn = datumsWerte(f, neu);
        return { f, wa, wn, vorher: erstesDatum(f.ausDatum, wa), jetzt: erstesDatum(f.ausDatum, wn), frei: frei(f) };
      })
      .filter((c) => c.frei || (c.vorher && !istLeer(ausRoh(c.f, alt[c.f.key])) && anders(c.vorher, c.jetzt)));
  }
  /** Die Antwort für ein Verweisfeld eintragen; `eigen` = was aus dem bisherigen Datum folgt. */
  function anwenden(c: Kandidat, e: Antwort, eigen: string | null | undefined) {
    const q = c.jetzt && typ.felder.find((x) => x.key === c.jetzt!.feld);
    const fundstelle = q ? t('ablage.ausdatum.fundstelle', { feld: feldLabel(q), jahr: String(c.jetzt!.wert).slice(0, 4) }) : '';
    if (c.frei) {
      if (e?.wert) eintragen(c.f, { ...e, wert: e.wert }, fundstelle);
      else anbieten(c.f, e, fundstelle);
      return;
    }
    // Gespeicherter Wert: nur ersetzen, wenn er genau aus dem bisherigen Datum folgt (Ablagos eigener Vorschlag).
    const bisher = ersteId(ausRoh(c.f, z.rohRef.current[c.f.key]));
    if (!eigen || eigen !== bisher) return;
    if (e?.wert && e.wert !== bisher) eintragen(c.f, { ...e, wert: e.wert }, fundstelle);
    else if (!e?.wert && e?.neu) {
      const n = e.neu;
      z.setAdNeu((x) => ({ ...ohne(x, c.f.key), [c.f.key]: { ...n, fundstelle } }));
    }
  }
  /**
   * Nach einer Eingabe in das Datumsfeld `k` (Wert `v`); `mit` = was zugleich gesetzt wurde (z. B. beim Markieren im
   * Dokument mehrere Felder auf einmal).
   */
  return async function leiteAb(k: string, v: Roh, mit: RohWerte = {}) {
    const d = typ.felder.find((x) => x.key === k);
    if (!d || d.typ !== 'datum' || z.nurLesen) return;
    const geaendert: RohWerte = { ...mit, [k]: v };
    const neu = { ...z.rohRef.current, ...geaendert };
    const liste = kandidaten(geaendert, z.rohRef.current, neu);
    if (!liste.length) return;
    const werteNeu: Record<string, string> = Object.assign({}, ...liste.filter((c) => c.jetzt).map((c) => c.wn));
    const werteAlt: Record<string, string> = Object.assign({}, ...liste.filter((c) => !c.frei).map((c) => c.wa));
    const frage = (w: Record<string, string>) => (Object.keys(w).length ? mappenApi.folgen(typ.id, w).catch(() => null) : null);
    const [r, rAlt] = await Promise.all([frage(werteNeu), frage(werteAlt)]);
    // Antwort zu spät (ein Datum hat sich inzwischen geändert): nichts – die neuere Eingabe fragt selbst.
    const aktuell = z.rohRef.current;
    if (Object.entries(geaendert).some(([x, w]) => !gleichRoh(aktuell[x], w))) return;
    for (const c of liste)
      if (!datumFelderVon(c.f.ausDatum).some((x) => !gleichRoh(aktuell[x], neu[x])))
        anwenden(c, r?.felder[c.f.key], rAlt?.felder[c.f.key]?.wert);
  };
}
