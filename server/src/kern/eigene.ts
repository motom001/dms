/**
 * Wer zu uns gehört (#995, #1043, #2654): eigene Organisationen (nur bei „beruflich genutzt“, #1170) und Personen des
 * Haushalts – eine Mappe mit Vor- und Nachname bzw. E-Mail-Adresse zählt dazu, wenn Name oder Adresse die eines Kontos
 * ist. Mit Systemrechten, aber nur die Antwort „eigen oder nicht“. Genutzt von der Erkennung und für die Gegenseite.
 */
import { artVon, eigeneAngaben } from '../../../shared/src/erkennung';
import { gegenseiteFelder } from '../../../shared/src/gegenseite';
import type { Merkmale } from '../../../shared/src/merkmale';
import { auswahlText, type Feld, type Mappe, type Mappentyp, type Werte } from '../../../shared/src/model';
import { istEigeneOrganisation, merkmalFeld } from '../../../shared/src/organisation';
import type { Repo } from '../repo';

/** Höchstens so viele Mappen je Typ beim Suchen eigener Mappen. */
export const MAX_EIGENE = 2000;
/** So lange gelten die gemerkten Konten bzw. die Liste aller eigenen Mappen, wenn niemand etwas daran ändert. */
const KONTEN_MS = 10_000;
const ALLE_MS = 60_000;

/** Woran sich eine eigene Mappe erkennen lässt. */
export interface Eigenlage {
  beruflich: boolean;
  kontoNamen: Set<string>;
  kontoMails: Set<string>;
}

const klein = (w: Werte[string] | undefined) => auswahlText(w).trim().toLowerCase();

export const eigenlageAus = (konten: Array<Pick<Mappe, 'werte'>>, beruflich: boolean): Eigenlage => ({
  beruflich,
  kontoNamen: new Set(konten.map((k) => klein(k.werte.name)).filter((n) => n.includes(' '))),
  kontoMails: new Set(konten.map((k) => klein(k.werte.email)).filter(Boolean)),
});

const mailfelder = (typ: Pick<Mappentyp, 'felder'>): Feld[] => typ.felder.filter((f) => f.typ === 'text' && artVon(f) === 'email');
const mitNachname = (typ: Pick<Mappentyp, 'felder'>) => typ.felder.some((f) => artVon(f) === 'nachname');
/** Können Mappen dieses Typs Personen sein? */
export const istPersonentyp = (typ: Pick<Mappentyp, 'felder'>): boolean => mitNachname(typ) || mailfelder(typ).length > 0;

/** Ist die Mappe eine eigene? */
export function istEigen(typ: Mappentyp, m: Pick<Mappe, 'id' | 'werte' | 'titel'>, l: Eigenlage): boolean {
  if (typ.system) return typ.system === 'benutzer';
  const org = !!merkmalFeld(typ);
  if (org && l.beruflich && istEigeneOrganisation(typ, m.werte)) return true;
  if (mitNachname(typ) && eigeneAngaben(typ, m).namen.some((n) => l.kontoNamen.has(n.toLowerCase()))) return true;
  return !org && mailfelder(typ).some((f) => l.kontoMails.has(klein(m.werte[f.key])));
}

/** Was hier vom Kern gebraucht wird. */
interface EigeneKern {
  readonly repo: Repo;
  merkmale(): Promise<Merkmale>;
}

export class Eigene {
  private konten?: { bis: number; liste: Array<Pick<Mappe, 'werte'>> };
  private liste?: { bis: number; ids: string[] };

  constructor(private readonly kern: EigeneKern) {}

  /** Konten, eine eigene Organisation oder ein Mappentyp haben sich geändert: neu nachsehen. */
  vergiss(): void {
    this.konten = undefined;
    this.liste = undefined;
  }

  async lage(typen: readonly Mappentyp[]): Promise<Eigenlage> {
    if (!this.konten || this.konten.bis < Date.now()) {
      const typ = typen.find((x) => x.system === 'benutzer');
      this.konten = { bis: Date.now() + KONTEN_MS, liste: typ ? await this.kern.repo.listeMappen(typ.id, MAX_EIGENE) : [] };
    }
    return eigenlageAus(this.konten.liste, (await this.kern.merkmale()).beruflich);
  }

  /** Welche dieser Mappen gehören zu uns? */
  async unter(ids: Iterable<string>, alleTypen?: readonly Mappentyp[]): Promise<Set<string>> {
    const gesucht = [...new Set(ids)];
    if (!gesucht.length) return new Set();
    const typen = alleTypen ?? (await this.kern.repo.listeTypen());
    const typ = new Map(typen.map((x) => [x.id, x] as const));
    const [lage, mappen] = [await this.lage(typen), await this.kern.repo.holeMappen(gesucht)];
    return new Set(mappen.filter((m) => typ.has(m.typId) && istEigen(typ.get(m.typId)!, m, lage)).map((m) => m.id));
  }

  /**
   * Alle eigenen Mappen, für Vorschau und Listen der Oberfläche – nur die Ids. Leer, solange kein Mappentyp eine
   * Gegenseite hat: Dann braucht sie niemand.
   */
  async alle(): Promise<string[]> {
    if (this.liste && this.liste.bis > Date.now()) return this.liste.ids;
    const typen = await this.kern.repo.listeTypen();
    const ids: string[] = [];
    if (typen.some((x) => gegenseiteFelder(x))) {
      const lage = await this.lage(typen);
      for (const typ of typen) {
        if (typ.system ? typ.system !== 'benutzer' : !merkmalFeld(typ) && !istPersonentyp(typ)) continue;
        ids.push(...(await this.kern.repo.listeMappen(typ.id, MAX_EIGENE)).filter((m) => istEigen(typ, m, lage)).map((m) => m.id));
      }
    }
    this.liste = { bis: Date.now() + ALLE_MS, ids };
    return ids;
  }
}
