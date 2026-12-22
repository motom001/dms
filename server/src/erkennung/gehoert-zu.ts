/**
 * „Gehört zu“ über den Aussteller (#1902): Eine Arztrechnung gehört meist zu einem offenen Behandlungsfall bei dieser
 * Praxis. Für leere Verweisfelder schlägt die Erkennung eine Mappe eines Zieltyps vor, die einen Status hat (ein Fall,
 * eine Therapie, ein Vertrag) und deren Verweis auf den erkannten Aussteller („von“) zeigt:
 *
 * - zuerst ein sicherer Treffer im Abgleich (etwa die Therapienummer, ein Feld zum Wiederfinden),
 * - sonst offene Mappen dieser Praxis; abgeschlossene nur, wenn das Datum des Schreibens in ihren Zeitraum fällt
 *   (Altakten),
 * - steht die Person einer dieser Mappen als Patient („Patient: …“) oder im Anschriftfeld, nur die Mappen dieser Person.
 *
 * Es bleibt ein Vorschlag (Sicherheit niedrig, bei einem Treffer im Abgleich wie dort), den die Person bestätigt; nur
 * lesbare Mappen. Passen mehrere, kommt die, in deren Zeitraum das Datum fällt, sonst die jüngste – mit der Anzahl in
 * der Fundstelle, damit klar ist, dass es mehr gibt.
 */
import type { Repo } from '../repo';
import type { Zugriff } from '../kern';
import { t } from '../sprache/sprache';
import { type Feld, type Mappe, type Mappentyp, type MappenBezug, zieleVon } from '../../../shared/src/model';
import { type Abgleich, type Angaben, artVon, datumsPaare, nameIn, personenZone } from '../../../shared/src/erkennung';
import type { EigeneLage } from './erkennung-hilfen';

/** Was der Vorschlag über die Lage wissen muss. */
export interface ZugehoerigLage {
  text: string;
  a: Angaben;
  eigen: EigeneLage;
  abgleich: Abgleich | null;
  erlaubt: (f: Feld) => boolean;
  mappe?: Mappe;
  z?: Zugriff;
}
/** Wohin die Vorschläge gehen. */
export interface ZugehoerigZiel {
  vorschlaege: Record<string, { wert: unknown; sicherheit: 'hoch' | 'mittel' | 'niedrig'; fundstelle: string }>;
  bezuege: Record<string, MappenBezug>;
}

/** Werte einer Auswahl „Status“, die einen Fall abschließen. */
const ZU = /abgeschlossen|abgebrochen|beendet|erledigt|gekündigt|geschlossen|closed|finished|cancel/i;
/** Ein Datumsfeld, das das Ende eines Falls nennt, wenn der Typ kein Datumspaar hat. */
const ENDE = /abgeschlossen|beendet|ende|bis|closed|end/i;

const leer = (x: unknown) => x == null || x === '' || (Array.isArray(x) && !x.length);
const ids = (x: unknown) => [x].flat().filter((y): y is string => typeof y === 'string');

/** Ein Kandidat: die Mappe, ob das Datum in ihren Zeitraum fällt, und ihr Beginn (zum Ordnen). */
interface Kandidat {
  mappe: Mappe;
  imZeitraum: boolean;
  beginn: string;
  /** Ob die Person der Mappe im Brief genannt ist. */
  genannt?: boolean;
}

/** Status, Beginn und Ende eines Zieltyps – ohne Statusfeld ist er kein Fall. */
interface Fallfelder {
  status: Feld;
  beginn?: Feld;
  ende?: Feld;
}

export function fallfelder(typ: Pick<Mappentyp, 'felder'>): Fallfelder | null {
  const status = typ.felder.find((f) => f.key === 'status' && f.typ === 'auswahl' && (f.optionen ?? []).some((o) => ZU.test(o)));
  if (!status) return null;
  const [paar] = datumsPaare(typ);
  if (paar) return { status, beginn: paar.beginn, ende: paar.ende };
  const daten = typ.felder.filter((f) => f.typ === 'datum' && !f.frist);
  const ende = daten.find((f) => ENDE.test(f.key));
  return { status, beginn: daten.find((f) => f !== ende), ende };
}

/** Ob die Mappe zum Datum passt: offen oder ihr Zeitraum umfasst das Datum. `null` = passt nicht. */
export function imFall(m: Mappe, ff: Fallfelder, datum: string | null): Omit<Kandidat, 'mappe'> | null {
  const beginn = ff.beginn && typeof m.werte[ff.beginn.key] === 'string' ? (m.werte[ff.beginn.key] as string) : '';
  const ende = ff.ende && typeof m.werte[ff.ende.key] === 'string' ? (m.werte[ff.ende.key] as string) : '';
  const zu = typeof m.werte[ff.status.key] === 'string' && ZU.test(m.werte[ff.status.key] as string);
  const imZeitraum = !!datum && !!beginn && beginn <= datum && (!ende || datum <= ende);
  // Abgeschlossen (Altakte): nur, wenn das Datum des Schreibens in den Zeitraum fällt.
  if (zu && !(imZeitraum && ende)) return null;
  return { imZeitraum, beginn };
}

/** Ein Verweisfeld, das noch frei ist: nicht „von“ oder „an“, ohne Vorschlag, ohne Wert, darf gefüllt werden. */
function offen(f: Feld, v: ZugehoerigZiel, ctx: ZugehoerigLage): boolean {
  if (f.typ !== 'referenz' || f.key === 'von' || f.key === 'an' || v.vorschlaege[f.key]) return false;
  return leer(ctx.mappe?.werte[f.key]) && ctx.erlaubt(f);
}

export class Zugehoerigkeit {
  constructor(
    private repo: () => Repo,
    private lesbare: (z: Zugriff | undefined, ids: string[]) => Promise<Set<string>>,
  ) {}

  /** Vorschläge für leere Verweisfelder des Typs – siehe oben. */
  async vorschlaege(typ: Mappentyp, v: ZugehoerigZiel, ctx: ZugehoerigLage): Promise<void> {
    const von = v.vorschlaege.von;
    const vonId = von && von.sicherheit !== 'niedrig' ? ids(von.wert)[0] : undefined;
    if (!vonId) return;
    const datum = this.datum(typ, v);
    for (const f of typ.felder.filter((x) => offen(x, v, ctx))) {
      const fall = await this.fallTypen(f, ctx.z);
      if (fall.size) await this.fuerFeld(f, fall, { vonId, datum }, v, ctx);
    }
  }

  /** Ein Feld: zuerst ein sicherer Treffer im Abgleich (z. B. die Therapienummer), sonst über den Aussteller. */
  private async fuerFeld(
    f: Feld,
    fall: Map<string, { typ: Mappentyp; ff: Fallfelder }>,
    { vonId, datum }: { vonId: string; datum: string | null },
    v: ZugehoerigZiel,
    ctx: ZugehoerigLage,
  ): Promise<void> {
    const best = ctx.abgleich?.verweise[f.key]?.find((x) => fall.has(x.typId) && !x.unsicher);
    if (best) {
      const m = await this.repo().holeMappe(best.mappeId);
      if (m) this.setze(f, v, m, best.sicherheit, best.belege.map((b) => `${b.feld} ${b.wert}`).join(', '));
      return;
    }
    const alle = await this.kandidaten(fall, vonId, datum, ctx);
    // Person: Ist die Person einer Mappe genannt, zählen nur die Mappen genannter Personen.
    const kandidaten = alle.some((k) => k.genannt) ? alle.filter((k) => k.genannt) : alle;
    if (!kandidaten.length) return;
    kandidaten.sort((a, b) => Number(b.imZeitraum) - Number(a.imZeitraum) || b.beginn.localeCompare(a.beginn));
    const titel = v.bezuege[vonId]?.titel ?? '';
    this.setze(
      f,
      v,
      kandidaten[0].mappe,
      'niedrig',
      kandidaten.length > 1
        ? t('meldungen.erkennung.gehoert-zu-mehrere', { titel, anzahl: kandidaten.length })
        : t('meldungen.erkennung.gehoert-zu-aussteller', { titel }),
    );
  }

  private setze(f: Feld, v: ZugehoerigZiel, m: Mappe, sicherheit: 'hoch' | 'mittel' | 'niedrig', fundstelle: string): void {
    v.vorschlaege[f.key] = { wert: f.mehrfach ? [m.id] : m.id, sicherheit, fundstelle };
    v.bezuege[m.id] = { titel: m.titel ?? '', typId: m.typId };
  }

  /** Das Datum des Schreibens: der Vorschlag des ersten Datumsfelds (etwa das Rechnungsdatum). */
  private datum(typ: Mappentyp, v: ZugehoerigZiel): string | null {
    for (const f of typ.felder.filter((x) => x.typ === 'datum')) {
      const w = v.vorschlaege[f.key]?.wert;
      if (typeof w === 'string' && /^\d{4}-\d{2}-\d{2}/.test(w)) return w.slice(0, 10);
    }
    return null;
  }

  /** Zieltypen des Felds, die ein Fall sind (Statusfeld) und die die Person sieht. */
  private async fallTypen(f: Feld, z: Zugriff | undefined): Promise<Map<string, { typ: Mappentyp; ff: Fallfelder }>> {
    const erg = new Map<string, { typ: Mappentyp; ff: Fallfelder }>();
    for (const id of zieleVon(f)) {
      const typ = await this.repo().holeTyp(id);
      const ff = typ && (!z || z.typen.has(typ.id)) ? fallfelder(typ) : null;
      if (typ && ff) erg.set(typ.id, { typ, ff });
    }
    return erg;
  }

  /** Lesbare Mappen der Falltypen, die auf den Aussteller zeigen und offen sind bzw. zum Datum passen. */
  private async kandidaten(
    fall: Map<string, { typ: Mappentyp; ff: Fallfelder }>,
    vonId: string,
    datum: string | null,
    ctx: ZugehoerigLage,
  ): Promise<Kandidat[]> {
    const zone = personenZone(ctx.text, ctx.a.briefkopf?.zeile ? ctx.a.briefkopf.fundstelle : undefined);
    const erg: Kandidat[] = [];
    if (!fall.size) return erg;
    // Nur Mappen, die auf den Aussteller zeigen (#2319) – nicht alle des Typs: Bei großen Ablagen sind das Zehntausende.
    const zeigen = (await this.repo().holeMappen(await this.repo().quellenVon([vonId]))).sort((a, b) =>
      a.erstellt.localeCompare(b.erstellt),
    );
    for (const { typ, ff } of fall.values()) {
      const verweise = typ.felder.filter((x) => x.typ === 'referenz');
      const passend = zeigen.filter(
        (m) => m.typId === typ.id && m.id !== ctx.mappe?.id && verweise.some((x) => ids(m.werte[x.key]).includes(vonId)),
      );
      const lesbar = await this.lesbare(
        ctx.z,
        passend.map((m) => m.id),
      );
      for (const m of passend.filter((x) => lesbar.has(x.id))) {
        const k = imFall(m, ff, datum);
        if (!k) continue;
        // Personen der Mappe (Verweise auf Mappen mit Nachname, nicht der Aussteller): im Brief genannt?
        const personen = verweise.flatMap((x) => ids(m.werte[x.key])).filter((y) => y !== vonId);
        erg.push({ mappe: m, ...k, genannt: await this.genannt(personen, zone) });
      }
    }
    return erg;
  }

  /** Ob eine der Mappen eine Person ist, deren Name in der Zone steht. */
  private async genannt(mappen: string[], zone: string): Promise<boolean> {
    for (const id of mappen) {
      const m = await this.repo().holeMappe(id);
      const typ = m ? await this.repo().holeTyp(m.typId) : null;
      if (m && typ?.felder.some((f) => artVon(f) === 'nachname') && nameIn(zone, m.titel ?? '')) return true;
    }
    return false;
  }
}
