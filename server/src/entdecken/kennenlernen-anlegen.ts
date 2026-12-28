/**
 * Kennenlernen (#2521, #2523): legt aus den Folgen der Antworten Mappen an – mit den Rechten der Person, die bestätigt.
 * Gemeinsam für das eigene Gespräch und für weitergegebene Fragen.
 */
import { beiWem, verweise, type Folgen, type FolgeMappe, type FolgeWert, type OffenePunkte } from '../../../shared/src/kennenlernen-folgen';
import {
  vorschlaege,
  type KennenlernenEingerichtet,
  type KennenlernenErgebnis,
  type KennenlernenStand,
} from '../../../shared/src/kennenlernen-stand';
import type { Benutzer, Feld, Mappe, Pruefergebnis } from '../../../shared/src/model';
import { NAMENSTYPEN, type Bekannt } from '../../../shared/src/kennenlernen-namen';
import type { InstalliertesPaket } from '../../../shared/src/pakete';
import { Fachfehler } from '../grundlagen/fehler';
import { melde, type KontoVon, type MeldenOptionen } from './kennenlernen-melden';
import { t } from '../sprache/sprache';

export interface AnlegerOptionen extends MeldenOptionen {
  pakete(): Promise<InstalliertesPaket[]>;
  /** Mappen eines Mappentyps ohne die Beispiele aus Paketen. */
  mappen(typId: string): Promise<Mappe[]>;
  felder(typId: string): Promise<Array<Pick<Feld, 'key' | 'label' | 'mehrfach'>>>;
  /** Legt eine Mappe mit den Rechten der Person an, wie die Oberfläche. */
  legeAn(b: Benutzer, typId: string, werte: Record<string, unknown>): Promise<Mappe>;
  /** Ändert einzelne Felder einer Mappe mit den Rechten der Person. */
  aendere(b: Benutzer, id: string, werte: Record<string, unknown>): Promise<unknown>;
}

const leer = (x: unknown) => x === undefined || x === null || x === '' || (Array.isArray(x) && !x.length);
const gleich = (a: unknown, b: unknown) =>
  typeof a === 'string' && typeof b === 'string'
    ? a.trim().toLowerCase() === b.trim().toLowerCase()
    : JSON.stringify(a) === JSON.stringify(b);

const typIdVon = (kennung: string, pakete: InstalliertesPaket[]): string | undefined => {
  const [paket, typ] = kennung.split(':');
  return pakete.find((p) => p.id === paket)?.typen[typ];
};

/**
 * Felder, deren Angabe die Ablage nicht annimmt (#2620), etwa eine vertippte IBAN: Die Mappe entsteht ohne sie, die
 * Angabe fehlt dann noch. Fehlt dagegen etwas Nötiges oder das Recht, bleibt es beim Fehler.
 */
function unpassend(f: unknown, werte: Record<string, unknown>): string[] {
  const p = f instanceof Fachfehler && f.status === 422 ? (f.details as Partial<Pruefergebnis> | undefined) : undefined;
  const felder = Object.keys(p?.felder ?? {});
  return !p?.allgemein?.length && felder.every((k) => k in werte) ? felder : [];
}

/** Bei wem ein Vertrag läuft, als Angabe der Mappe. */
const anbieter = (f: Folgen, m: FolgeMappe): { bei?: string } => {
  const bei = beiWem(f, m);
  return bei ? { bei } : {};
};

type Gesetzt = Record<string, Record<string, unknown>>;

/** Die gewählten Mappen, jede nach denen, auf die sie verweist. */
function verweiseZuerst({ mappen }: Folgen, gewaehlt: Set<string>): FolgeMappe[] {
  const aus = new Set<FolgeMappe>();
  const nimm = (m: FolgeMappe | undefined) => {
    if (!m || aus.has(m) || !gewaehlt.has(m.schluessel)) return;
    for (const w of Object.values(m.werte)) for (const k of verweise(w)) nimm(mappen.find((x) => x.schluessel === k));
    aus.add(m);
  };
  mappen.forEach(nimm);
  return [...aus];
}

export class KennenlernenAnleger {
  constructor(private readonly o: AnlegerOptionen) {}

  /** Einrichten je Person nacheinander: Zweimal bestätigen legt nichts doppelt an. */
  private readonly laeuft = new Map<string, Promise<unknown>>();

  nacheinander<T>(id: string, f: () => Promise<T>): Promise<T> {
    const lauf = (this.laeuft.get(id) ?? Promise.resolve())
      .catch(() => {
        /* Der vorige Lauf hat seinen Fehler schon gemeldet. */
      })
      .then(f);
    this.laeuft.set(id, lauf);
    const weg = () => void (this.laeuft.get(id) === lauf && this.laeuft.delete(id));
    lauf.then(weg, weg);
    return lauf;
  }

  /**
   * Legt die nicht abgewählten Mappen an, meldet, was an ihnen fehlt (#2657), und sammelt den Rest für die Startseite.
   * `merke` läuft nach jeder Mappe – bricht es ab, geht es beim Fehlenden weiter. `nurNeue`: Vorhandene Mappen, die die
   * Person sieht, dienen als Verweis, bleiben aber unverändert (#2523).
   */
  async lege(
    b: Benutzer,
    folgen: Folgen,
    { ohne, ergebnis: alt }: Pick<KennenlernenStand, 'ohne' | 'ergebnis'>,
    merke: (e: KennenlernenErgebnis) => Promise<unknown>,
    { paket: fragen, antwortet, kontoVon, nurNeue = false }: { paket: string; antwortet: string; kontoVon: KontoVon; nurNeue?: boolean },
  ): Promise<KennenlernenEingerichtet> {
    const alle = vorschlaege(folgen).filter((v) => !ohne?.includes(v.schluessel));
    const mappen: Record<string, string> = { ...alt?.mappen };
    const werte: Gesetzt = { ...alt?.werte };
    const aus: KennenlernenEingerichtet = {
      mappen: [],
      offen: [],
      ergebnis: { ...alt, mappen, werte, liste: alle.filter((v) => v.art !== 'mappe') },
    };
    /** Angaben, die nicht zu ihrem Feld passen. */
    const fehlt: OffenePunkte[] = [];
    for (const v of verweiseZuerst(folgen, new Set(alle.map((x) => x.schluessel)))) {
      const pakete = await this.o.pakete();
      const bei = anbieter(folgen, v);
      try {
        const neu = this.aufgeloest(v.werte, mappen, pakete, kontoVon);
        const lege = (angaben: Record<string, unknown>) =>
          this.mappe(b, v, angaben, { id: mappen[v.schluessel], gesetzt: werte[v.schluessel], nurNeue });
        mappen[v.schluessel] = await lege(neu).catch(async (f) => {
          const falsch = unpassend(f, neu);
          if (!falsch.length) throw f;
          for (const feld of falsch) delete neu[feld];
          const id = await lege(neu);
          for (const name of await this.feldnamen(v.typ, falsch, pakete))
            fehlt.push({ fehlt: `${v.name}: ${name}`, text: name, mappen: [v.schluessel] });
          return id;
        });
        werte[v.schluessel] = neu;
        aus.mappen.push({
          id: mappen[v.schluessel],
          text: v.name,
          typ: v.typ,
          typId: typIdVon(v.typ, pakete) ?? '',
          ...bei,
        });
        await merke({ ...alt, mappen, werte, liste: alt?.liste ?? [] });
      } catch (f) {
        if (!(f instanceof Fachfehler)) throw f;
        const paket = v.typ.split(':')[0];
        aus.offen.push({
          text: v.name,
          grund: f.message,
          ...bei,
          ...(pakete.some((p) => p.id === paket) ? {} : { paket }),
        });
        // Bleibt auf der Startseite stehen, damit nichts verloren geht.
        aus.ergebnis.liste.splice(aus.offen.length - 1, 0, { schluessel: v.schluessel, art: 'fehlt', text: v.name });
      }
    }
    for (const { fehlt: text = '' } of fehlt) {
      const x = { schluessel: `fehlt:${text}`, art: 'fehlt' as const, text };
      if (!ohne?.includes(x.schluessel) && !aus.ergebnis.liste.some((y) => y.schluessel === x.schluessel)) aus.ergebnis.liste.push(x);
    }
    const { erledigt, gemeldet } = await melde(this.o, b, {
      paket: fragen,
      folgen: { ...folgen, offen: [...folgen.offen, ...fehlt] },
      ohne: ohne ?? [],
      mappen,
      gemeldet: alt?.gemeldet,
      kontoVon,
      antwortet,
    });
    aus.ergebnis.liste = aus.ergebnis.liste.filter((x) => !erledigt.has(x.schluessel));
    if (Object.keys(gemeldet).length) aus.ergebnis.gemeldet = gemeldet;
    return aus;
  }

  private async feldnamen(kennung: string, felder: string[], pakete: InstalliertesPaket[]): Promise<string[]> {
    const typId = typIdVon(kennung, pakete);
    const alle = typId ? await this.o.felder(typId) : [];
    return felder.map((k) => alle.find((f) => f.key === k)?.label ?? k);
  }

  /** Verweise einsetzen: auf Mappen, die es jetzt gibt, auf Benutzer und auf Vorgaben aus Paketen. Was fehlt, bleibt offen. */
  private aufgeloest(
    werte: FolgeMappe['werte'],
    mappen: Record<string, string>,
    pakete: InstalliertesPaket[],
    kontoVon: KontoVon,
  ): Record<string, unknown> {
    const wert = (w: FolgeWert): unknown => {
      if (typeof w !== 'object') return w;
      if ('auf' in w) return Array.isArray(w.auf) ? w.auf.map((x) => mappen[x]).filter(Boolean) : mappen[w.auf];
      if ('konto' in w) return kontoVon(w);
      const [paket, schluessel] = w.vorgabe.split(':');
      return pakete.find((p) => p.id === paket)?.vorgaben?.[schluessel]?.mappe;
    };
    return Object.fromEntries(
      Object.entries(werte)
        .map(([feld, w]) => [feld, wert(w)] as const)
        .filter(([, w]) => !leer(w)),
    );
  }

  /**
   * Eine Mappe anlegen oder die nehmen, die es schon gibt: die von einem früheren Einrichten, sonst eine mit denselben
   * Angaben (`gleich`). Offene Felder füllt Ablago; Eingetragenes ändert es nur, wenn es selbst es eingetragen hat.
   */
  private async mappe(
    b: Benutzer,
    m: FolgeMappe,
    angaben: Record<string, unknown>,
    { id, gesetzt = {}, nurNeue }: { id?: string; gesetzt?: Record<string, unknown>; nurNeue: boolean },
  ): Promise<string> {
    const typId = typIdVon(m.typ, await this.o.pakete());
    if (!typId) throw new Fachfehler(422, t('meldungen.entdecken.kennenlernen-paket-fehlt'));
    const mehrfach = (await this.o.felder(typId)).filter((f) => f.mehrfach).map((f) => f.key);
    const werte = Object.fromEntries(Object.entries(angaben).map(([k, w]) => [k, mehrfach.includes(k) ? [w].flat() : w]));
    const alle = await this.o.mappen(typId);
    const woran = (m.gleich ?? Object.keys(werte)).filter((feld) => feld in werte);
    const passt = woran.length ? alle.filter((x) => woran.every((feld) => gleich(x.werte[feld], werte[feld]))) : [];
    const eigene = id && alle.find((x) => x.id === id);
    const da = eigene || (nurNeue ? await this.sichtbare(b, passt) : passt[0]) || (await this.sichtbare(b, this.namensgleiche(m, alle)));
    // Gelöscht bleibt gelöscht.
    if (!da) return id ?? (await this.o.legeAn(b, typId, werte)).id;
    if (nurNeue && !eigene) return da.id;
    const neu = Object.entries(werte).filter(
      ([feld, w]) =>
        !gleich(da.werte[feld], w) &&
        (leer(da.werte[feld]) || (feld in gesetzt && gleich([da.werte[feld]].flat(), [gesetzt[feld]].flat()))),
    );
    if (neu.length) await this.o.aendere(b, da.id, Object.fromEntries(neu));
    return da.id;
  }

  /** Eine vorgeschlagene Person (#2658) steht mit ganzem Namen in der Antwort, in der Mappe sind es zwei Felder. */
  private readonly namensgleiche = (m: FolgeMappe, alle: Mappe[]) =>
    NAMENSTYPEN.some((typ) => typ === m.typ) ? alle.filter((x) => gleich(x.titel, m.name)) : [];

  /** Organisationen und Personen, die das Gespräch vorschlagen darf (#2658): nur, was die Person selbst sieht. */
  async bekannte(b: Benutzer): Promise<Bekannt[]> {
    const pakete = await this.o.pakete();
    const je = await Promise.all(
      NAMENSTYPEN.map(async (typ) => {
        const id = typIdVon(typ, pakete);
        const mappen = id ? await this.o.mappen(id) : [];
        const lesbar = await this.o.lesbar(
          b,
          mappen.map((m) => m.id),
        );
        return mappen.flatMap((m): Bekannt[] => {
          const art = [m.werte.art].flat().filter((x) => typeof x === 'string');
          return m.titel?.trim() && lesbar.has(m.id) ? [{ typ, name: m.titel.trim(), ...(art.length ? { art } : {}) }] : [];
        });
      }),
    );
    return je.flat();
  }

  private async sichtbare(b: Benutzer, mappen: Mappe[]): Promise<Mappe | undefined> {
    const lesbar = await this.o.lesbar(
      b,
      mappen.map((m) => m.id),
    );
    return mappen.find((m) => lesbar.has(m.id));
  }
}
