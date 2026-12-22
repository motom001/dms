/**
 * Aufgaben für eine Rolle (#2244): wer eine solche Aufgabe gerade sieht. Eine Aufgabe, viele Augen – die Mitglieder stehen
 * nirgends an der Aufgabe, sie zählen beim Lesen. Fehlen alle Mitglieder (abwesend oder deaktiviert), sehen sie zusätzlich
 * ihre Vertreter; ist auch davon niemand da, die Person für Aufgaben ohne Empfänger. Ohne offene Aufgaben für Rollen
 * bleibt es bei einer kleinen Abfrage je Anfrage. Schicht 3 – Teile und Anschluss wie `AufgabenDienst`.
 */
import { randomUUID } from 'node:crypto';
import { abwesenheitWirkt, type Aufgabe, type Aufgabenziel, type Benutzer } from '../../../shared/src/model';
import { heuteIn } from '../../../shared/src/sichten';
import { Fachfehler } from '../grundlagen/fehler';
import type { Kern } from '../kern';
import { istUuid, type Repo } from '../repo';
import { t } from '../sprache/sprache';
import { jeAnfrage } from '../zwischenspeicher/lesespeicher';
import type { VertretungTeil } from './vertretung-teil';

const alsListe = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : typeof v === 'string' && v ? [v] : []);

/** Eine Rolle mit offenen Aufgaben: Ist jemand da, und wenn nicht, wer vertritt sie gerade? */
interface Rollenstand {
  anwesend: boolean;
  vertreter: string[];
}

/** Rollen, deren Aufgaben eine Person sieht – `vertretung`: nur, weil sonst niemand da ist. */
export interface RollenSicht {
  rollen: string[];
  vertretung: Set<string>;
}

interface RollenTeile {
  vertretung: Pick<VertretungTeil, 'empfaengerAufloesen' | 'personenLeser'>;
}

export class AufgabenRollen {
  constructor(
    private readonly kern: Kern,
    private readonly teile: RollenTeile,
  ) {}

  private get repo(): Repo {
    return this.kern.repo;
  }
  /** Unterscheidet zwei Dienste in derselben Anfrage (Tests mit zwei „Prozessen“). */
  private readonly kennung = randomUUID();

  /** Empfänger aus einer Eingabe: `empfaengerId` oder `rolle` – beides zugleich geht nicht. */
  static zielAusEingabe(e: { empfaengerId?: unknown; rolle?: unknown }): unknown {
    const rolle = e.rolle ?? null;
    if (rolle === null) return e.empfaengerId;
    if (e.empfaengerId) throw new Fachfehler(422, t('meldungen.dienst.person-oder-rolle'));
    return { rolle };
  }

  /** Rolle als Empfänger prüfen: eine eigene Rolle (nicht *Mitglied*, *Systemkonto*, *Paket*), sonst 422. */
  async pruefeRolle(id: unknown): Promise<string> {
    const { rolle } = await this.kern.system();
    const m = istUuid(id) ? await this.repo.holeMappe(id) : undefined;
    if (!m || m.typId !== rolle.id) throw new Fachfehler(422, t('meldungen.dienst.bitte-eine-rolle-als'));
    if (m.systemKennung) throw new Fachfehler(422, t('meldungen.dienst.rolle-geht-nicht-als', { name: m.titel ?? '' }));
    return m.id;
  }

  /** Ist diese Id eine Rolle? */
  async istRolle(id: string): Promise<boolean> {
    const { rolle } = await this.kern.system();
    return istUuid(id) && (await this.repo.holeMappe(id))?.typId === rolle.id;
  }

  /** Wie `pruefeRolle`, beim Vergeben von Hand: mit mindestens einem aktiven Mitglied. */
  async pruefeRolleMitMitgliedern(id: unknown): Promise<string> {
    const rolle = await this.pruefeRolle(id);
    if (!(await this.mitglieder(rolle)).length)
      throw new Fachfehler(422, t('meldungen.dienst.rolle-ohne-mitglieder', { name: await this.name(rolle) }));
    return rolle;
  }

  /** Rollen, die Empfänger sein können: eigene Rollen, je mit ihren aktiven Mitgliedern. */
  async empfaengerRollen(): Promise<Array<{ id: string; name: string; mitglieder: string[] }>> {
    const { rolle } = await this.kern.system();
    const rollen = (await this.repo.listeMappen(rolle.id)).filter((m) => !m.systemKennung);
    if (!rollen.length) return [];
    const je = await this.mitgliederJeRolle();
    return rollen
      .map((m) => ({ id: m.id, name: m.titel ?? '', mitglieder: (je.get(m.id) ?? []).filter((x) => x.aktiv).map((x) => x.id) }))
      .sort((a, b) => a.name.localeCompare(b.name, 'de'));
  }

  /** Aktive Mitglieder einer Rolle. */
  async mitglieder(rolleId: string): Promise<string[]> {
    return ((await this.mitgliederJeRolle()).get(rolleId) ?? []).filter((x) => x.aktiv).map((x) => x.id);
  }

  /** Alle Mitglieder je Rolle, auch deaktivierte – aus den Benutzer-Mappen, einmal je Anfrage. */
  private async mitgliederJeRolle(): Promise<Map<string, Array<{ id: string; aktiv: boolean }>>> {
    const lies = async () => {
      const { benutzer } = await this.kern.system();
      const je = new Map<string, Array<{ id: string; aktiv: boolean }>>();
      for (const m of await this.repo.listeMappen(benutzer.id))
        for (const r of alsListe(m.werte.rollen)) je.set(r, [...(je.get(r) ?? []), { id: m.id, aktiv: m.werte.aktiv !== false }]);
      return je;
    };
    return this.kern.inEigenerTransaktion() ? lies() : jeAnfrage(`${this.kennung}|mitglieder`, lies);
  }

  /** Rollen mit offenen Aufgaben und wer gerade für sie da ist – einmal je Anfrage. */
  private async stand(): Promise<Map<string, Rollenstand>> {
    const lies = async () => this.standVon(await this.repo.rollenMitOffenenAufgaben());
    return this.kern.inEigenerTransaktion() ? lies() : jeAnfrage(`${this.kennung}|rollenstand`, lies);
  }

  private async standVon(rollen: string[]): Promise<Map<string, Rollenstand>> {
    const erg = new Map<string, Rollenstand>();
    if (!rollen.length) return erg;
    const je = await this.mitgliederJeRolle();
    const person = this.teile.vertretung.personenLeser();
    const heute = heuteIn();
    const da = (b: Benutzer | undefined) => !!b?.aktiv && !abwesenheitWirkt(b.abwesenheit, heute);
    for (const r of rollen) {
      const alle = je.get(r) ?? [];
      // Ohne Konten (Tests) gibt es keine Abwesenheit: Es zählt nur, ob jemand aktiv ist.
      const anwesend = person
        ? (await Promise.all(alle.map(async (x) => da(await person(x.id))))).some(Boolean)
        : alle.some((x) => x.aktiv);
      const vertreter = new Set<string>();
      if (!anwesend && person)
        for (const x of alle) {
          const { ziel } = await this.teile.vertretung.empfaengerAufloesen(x.id, person);
          if (ziel && ziel !== x.id && da(await person(ziel))) vertreter.add(ziel);
        }
      erg.set(r, { anwesend, vertreter: [...vertreter] });
    }
    return erg;
  }

  private async meineRollen(id: string): Promise<string[]> {
    return alsListe((await this.repo.holeMappe(id))?.werte.rollen);
  }

  /** Geht diese Person etwas an, was an der Rolle liegt? Auch, wenn daran gerade keine offene Aufgabe hängt. */
  async gehoertZu(ich: { id: string }, rolleId: string, siehtOhneEmpfaenger: boolean): Promise<boolean> {
    if ((await this.meineRollen(ich.id)).includes(rolleId)) return true;
    const s = (await this.standVon([rolleId])).get(rolleId)!;
    return s.vertreter.includes(ich.id) || (siehtOhneEmpfaenger && !s.anwesend && !s.vertreter.length);
  }

  /** Rollen mit offenen Aufgaben, die diese Person angehen: eigene und gerade vertretene – auch für Regeln (#2244). */
  async fuerPerson(benutzerId: string, meineRollen: string[]): Promise<string[]> {
    const stand = await this.stand();
    return [...stand].filter(([r, s]) => meineRollen.includes(r) || s.vertreter.includes(benutzerId)).map(([r]) => r);
  }

  /**
   * Wie `fuerPerson` für Listen und Zahlen: Wer Aufgaben ohne Empfänger sieht, sieht auch die für Rollen, für die gerade
   * niemand da ist – weder Mitglied noch Vertreter.
   */
  async sicht(ich: { id: string }, siehtOhneEmpfaenger: boolean): Promise<RollenSicht> {
    const stand = await this.stand();
    if (!stand.size) return { rollen: [], vertretung: new Set() };
    const meine = new Set(await this.meineRollen(ich.id));
    const vertretung = new Set(
      [...stand]
        .filter(([r, s]) => !meine.has(r) && (s.vertreter.includes(ich.id) || (siehtOhneEmpfaenger && !s.anwesend && !s.vertreter.length)))
        .map(([r]) => r),
    );
    return { rollen: [...stand.keys()].filter((r) => meine.has(r) || vertretung.has(r)), vertretung };
  }

  /**
   * Aufgaben einer Liste für die Anzeige bei `ich`: Namen der Rollen, ob mich eine offene Aufgabe für eine Rolle angeht und
   * ob nur vertretungsweise. Ohne Aufgaben für Rollen bleibt die Liste, wie sie ist.
   */
  async fuerAnzeige<T extends Aufgabe>(ich: { id: string }, siehtOhneEmpfaenger: boolean, liste: T[]): Promise<T[]> {
    const benannt = await this.mitNamen(liste);
    if (!liste.some((a) => a.rolle && !a.erledigt)) return benannt;
    const { rollen, vertretung } = await this.sicht(ich, siehtOhneEmpfaenger);
    return benannt.map((a) =>
      a.rolle && !a.erledigt && rollen.includes(a.rolle)
        ? { ...a, fuerMich: true, ...(vertretung.has(a.rolle) ? { vertretungsweise: true } : {}) }
        : a,
    );
  }

  /** Rollen mit offenen Aufgaben, für die gerade niemand da ist (Werkbank: „abwesend, ohne Vertretung“). */
  async verwaiste(): Promise<string[]> {
    return [...(await this.stand())].filter(([, s]) => !s.anwesend && !s.vertreter.length).map(([r]) => r);
  }

  async name(rolleId: string): Promise<string> {
    return (await this.repo.holeMappe(rolleId))?.titel || t('meldungen.dienst.geloeschte-rolle');
  }

  /** Name des Ziels für Historie und Meldungen: Person, „Aufgaben ohne Empfänger“ oder die Rolle. */
  zielName(z: Aufgabenziel): Promise<string> {
    return z !== null && typeof z === 'object' ? this.name(z.rolle) : this.kern.name(z);
  }

  /** Namen der Rollen an Aufgaben für Listen; ohne Rollen bleibt die Liste, wie sie ist. */
  async mitNamen<T extends Pick<Aufgabe, 'rolle' | 'vorherRolle'>>(
    liste: T[],
  ): Promise<Array<T & Pick<Aufgabe, 'rolleName' | 'vorherRolleName'>>> {
    const ids = [...new Set(liste.flatMap((a) => [a.rolle, a.vorherRolle]).filter((x): x is string => !!x))];
    if (!ids.length) return liste;
    const namen = new Map((await this.repo.holeMappen(ids)).map((m) => [m.id, m.titel ?? '']));
    return liste.map((a) => ({
      ...a,
      ...(a.rolle ? { rolleName: namen.get(a.rolle) ?? '' } : {}),
      ...(a.vorherRolle ? { vorherRolleName: namen.get(a.vorherRolle) ?? '' } : {}),
    }));
  }
}
