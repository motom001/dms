/**
 * Weitergeben von unterwegs (#2473): wer eine Aufgabe bekommen kann, und was von mir gerade bei anderen liegt. Schicht 3 –
 * Teile wie `AufgabenDienst`.
 */
import type { Aufgabe } from '../../../shared/src/model';
import type { Kern, Zugriff } from '../kern';
import type { Repo } from '../repo';
import type { ZugriffDienst } from '../zugriff';
import type { AufgabenRollen } from './rollen';

/** So lange bleibt eine erledigte Aufgabe bei „Bei anderen“ stehen, damit man sieht, dass sie fertig ist. */
const ERLEDIGT_TAGE = 7;

/** Eine Person, wie `konten.personen()` sie nennt. */
interface Person {
  id: string;
  name: string;
  aktiv: boolean;
  abwesend?: { wirkt: boolean };
}

export interface Weitergabeziele {
  personen: Array<{ id: string; name: string; liest: boolean; abwesend?: true }>;
  rollen: Array<{ id: string; name: string; mitglieder: number; liest: boolean }>;
}

interface WeitergabeTeile {
  rechte: Pick<ZugriffDienst, 'lesbare' | 'kannLesen'>;
  rollen: Pick<AufgabenRollen, 'empfaengerRollen' | 'mitNamen'>;
}

export class AufgabenWeitergabe {
  constructor(
    private readonly kern: Kern,
    private readonly teile: WeitergabeTeile,
  ) {}

  private get repo(): Repo {
    return this.kern.repo;
  }

  /**
   * An wen diese Aufgabe gehen kann: aktive Personen (ohne mich) und eigene Rollen mit Mitgliedern, soweit ich sie sehen darf.
   * `liest` sagt, ob das Ziel die Mappe lesen darf; bei einer Rolle genügt ein Mitglied.
   */
  async ziele(a: Aufgabe, ich: { id: string }, z: Zugriff, alle: Person[]): Promise<Weitergabeziele> {
    const andere = alle.filter((p) => p.aktiv && p.id !== ich.id && p.id !== a.empfaengerId);
    const rollen = (await this.teile.rollen.empfaengerRollen()).filter((r) => r.mitglieder.length && r.id !== a.rolle);
    const sieht = await this.teile.rechte.lesbare(
      z,
      [...andere, ...rollen].map((x) => x.id),
    );
    const gelesen = new Map<string, Promise<boolean>>();
    const liest = (id: string) => {
      const schon = gelesen.get(id) ?? this.teile.rechte.kannLesen(id, a.mappeId);
      gelesen.set(id, schon);
      return schon;
    };
    return {
      personen: await Promise.all(
        andere
          .filter((p) => sieht.has(p.id))
          .map(async (p) => ({
            id: p.id,
            name: p.name,
            liest: await liest(p.id),
            ...(p.abwesend?.wirkt ? { abwesend: true as const } : {}),
          })),
      ),
      rollen: await Promise.all(
        rollen
          .filter((r) => sieht.has(r.id))
          .map(async (r) => ({
            id: r.id,
            name: r.name,
            mitglieder: r.mitglieder.length,
            liest: (await Promise.all(r.mitglieder.map(liest))).some(Boolean),
          })),
      ),
    };
  }

  /**
   * „Bei anderen“: Aufgaben, die ich vergeben oder weitergegeben habe und die jetzt bei jemand anderem liegen – offene, und
   * erledigte noch ein paar Tage. Nur Mappen, die ich lesen darf; mit Namen des Empfängers, soweit ich die Person sehe.
   */
  async beiAnderen(ich: { id: string }, z: Zugriff, alle: Person[]): Promise<Array<Aufgabe & { empfaengerName?: string }>> {
    const seit = new Date(Date.now() - ERLEDIGT_TAGE * 24 * 60 * 60 * 1000).toISOString();
    const liste = await this.repo.aufgabenBeiAnderen(ich.id, seit);
    const personen = liste.flatMap((a) => (a.empfaengerId ? [a.empfaengerId] : []));
    const ok = await this.teile.rechte.lesbare(z, [...new Set([...liste.map((a) => a.mappeId), ...personen])]);
    const namen = new Map(alle.map((p) => [p.id, p.name] as const));
    const sichtbar = await this.teile.rollen.mitNamen(liste.filter((a) => ok.has(a.mappeId)));
    return sichtbar.map((a) => {
      const name = a.empfaengerId && ok.has(a.empfaengerId) ? namen.get(a.empfaengerId) : undefined;
      return name ? { ...a, empfaengerName: name } : a;
    });
  }
}
