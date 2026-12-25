/**
 * Eine Update-Runde ausführen (#1168, #2501), für alle Pakete oder eines, getrennt vom Fenster: erst die Sicherung, dann Paket für Paket. Der Stand
 * liegt in paket-runde.ts und übersteht das Schließen des Fensters.
 *
 * - Abbrechen: Während der Sicherung wird nichts aktualisiert; danach wird das laufende Paket noch fertig.
 * - Scheitert ein Paket, laufen die übrigen weiter – nur die, die davon abhängen, fallen weg (#646).
 * - Ein Umbau braucht eine frische Anmeldung (#819). Gefragt wird vor dem Start; ist sie nach einer langen Sicherung
 *   abgelaufen, kommen erst alle anderen Pakete dran, dann wartet die Runde sichtbar auf die Bestätigung.
 */
import { haengenAn } from '../../../../shared/src/pakete';
import { paketRunde, rundeLaeuft, setzeRunde, type Lauf, type PaketRunde } from '../../paket-runde';
import type { SicherungsLauf } from '../../api/betrieb';
import { t } from '../../sprache';

/** Ein Paket der Runde: Kennungen, was es braucht, und wie es aktualisiert wird. */
export interface Auftrag {
  /** Id des installierten Pakets. */
  id: string;
  /** Id nach dem Update (#1084); an ihr hängen die Abhängigkeiten. */
  neueId: string;
  name: string;
  von: string;
  auf: string;
  abhaengigkeiten: Record<string, string>;
  /** Braucht eine frische Anmeldung. */
  frisch: boolean;
  /** Kommt später (Zustimmung fehlt): bleibt auf seiner Version. */
  spaeter: boolean;
  aktualisiere(): Promise<Lauf>;
}

/** Anmeldung, wie die Runde sie sieht: wer, ob der Verwaltungsmodus läuft und ob die Anmeldung frisch ist. */
export interface Anmeldung {
  person: string | null;
  aktiv: boolean;
  frisch: boolean;
}

export interface RundenHelfer {
  /** Sicherung starten und abwarten; `null` = gut (oder abgebrochen), sonst der Fehler. */
  sichere(o: { melde(l: SicherungsLauf): void; abgebrochen(): boolean; modus(): Promise<boolean> }): Promise<string | null>;
  /** `null`: gerade nicht festzustellen – dann entscheidet der Server beim Update selbst. */
  anmeldung(): Promise<Anmeldung | null>;
  /** So oft schaut die Runde nach, ob inzwischen bestätigt ist (Millisekunden). */
  takt?: number;
}

interface RundenPlan {
  pfad: string;
  auftraege: Auftrag[];
  sichern: boolean;
  nicht: PaketRunde['nicht'];
  /** `braucht`: Id (nach dem Update) des Pakets, auf das es wartet. */
  danach: Array<{ id: string; name: string; auf: string; braucht: string }>;
}

const aendere = (teil: Partial<PaketRunde>) => {
  const r = paketRunde();
  if (r) setzeRunde({ ...r, ...teil });
};
const setzeLauf = (id: string, lauf: Lauf) => {
  const r = paketRunde();
  if (r) setzeRunde({ ...r, pakete: r.pakete.map((p) => (p.id === id ? { ...p, lauf } : p)) });
};
const abgebrochen = () => !!paketRunde()?.abbruch;

/** Hört auf: gleich, solange die Sicherung läuft oder die Runde auf eine Bestätigung wartet, sonst nach dem laufenden Paket. */
export const brichRundeAb = () => aendere({ abbruch: true });

/** Eine fertige Runde vergessen – das Fenster zeigt danach wieder die Vorschau dessen, was noch aussteht. */
export function vergissRunde() {
  if (!rundeLaeuft(paketRunde())) setzeRunde(null);
}

/** Neu laden würde die Runde beenden: Der Browser fragt vorher nach. */
const warne = (e: BeforeUnloadEvent) => e.preventDefault();

/** Eine Runde ausführen. Es läuft immer nur eine; `false` = es lief schon eine. */
export async function starteRunde(plan: RundenPlan, h: RundenHelfer): Promise<boolean> {
  if (rundeLaeuft(paketRunde())) return false;
  const name = (id: string) => plan.auftraege.find((a) => a.neueId === id)?.name ?? id;
  setzeRunde({
    pfad: plan.pfad,
    phase: plan.sichern ? 'sicherung' : 'pakete',
    pakete: plan.auftraege.map((a) => ({
      id: a.id,
      name: a.name,
      von: a.von,
      auf: a.auf,
      lauf: a.spaeter ? { zustand: 'ausgelassen', text: t('werkbank.pakete.alle.spaeter') } : { zustand: 'wartet' },
    })),
    nicht: plan.nicht,
    danach: plan.danach.map((d) => ({ ...d, braucht: name(d.braucht), bereit: false })),
    ...(plan.sichern ? { sicherung: { zustand: 'laeuft' as const } } : {}),
    fenster: true,
    abbruch: false,
  });
  addEventListener('beforeunload', warne);
  try {
    const person = (await h.anmeldung())?.person ?? null;
    if (!plan.sichern || (await sichere(h, person))) await new Reihe(plan.auftraege, h, person).laufe();
  } finally {
    removeEventListener('beforeunload', warne);
    const laeufe = new Map(paketRunde()?.pakete.map((p) => [p.id, p.lauf.zustand]));
    const da = new Set(plan.auftraege.filter((a) => laeufe.get(a.id) === 'fertig').map((a) => a.neueId));
    aendere({
      phase: 'fertig',
      bestaetigen: undefined,
      danach: plan.danach.map((d) => ({ ...d, braucht: name(d.braucht), bereit: da.has(d.braucht) })),
    });
  }
  return true;
}

/** Was noch wartet, bleibt auf seiner Version. */
function lasseRestAus(text: string) {
  const r = paketRunde();
  if (r)
    setzeRunde({ ...r, pakete: r.pakete.map((p) => (p.lauf.zustand === 'wartet' ? { ...p, lauf: { zustand: 'ausgelassen', text } } : p)) });
}

/** „Vorher sichern“ (#702) einmal für alle Umbauten; scheitert die Sicherung, läuft nichts. `true` = weiter. */
async function sichere(h: RundenHelfer, person: string | null): Promise<boolean> {
  const fehler = await h.sichere({
    melde: (lauf) => aendere({ sicherung: { zustand: 'laeuft', lauf } }),
    abgebrochen,
    modus: async () => {
      const ok = await warteAufPerson('modus', h, person);
      if (ok) aendere({ phase: 'sicherung' });
      return ok;
    },
  });
  if (abgebrochen()) {
    aendere({ sicherung: { zustand: 'ausgelassen' } });
    lasseRestAus(t('werkbank.pakete.alle.abgebrochen'));
    return false;
  }
  if (fehler) {
    aendere({ sicherung: { zustand: 'fehler', fehler } });
    lasseRestAus(t('werkbank.pakete.alle.ohne-sicherung'));
    return false;
  }
  aendere({ phase: 'pakete', sicherung: { zustand: 'fertig' } });
  return true;
}

/**
 * Wartet, bis die Person bestätigt hat – im Fenster oder anderswo in Ablago – oder abbricht (`false`). Meldet sich
 * inzwischen jemand anderes an, hört die Runde auf.
 */
async function warteAufPerson(art: 'modus' | 'frisch', h: RundenHelfer, person: string | null): Promise<boolean> {
  aendere({ phase: 'bestaetigen', bestaetigen: art });
  for (;;) {
    if (abgebrochen()) return false;
    const a = await h.anmeldung();
    if (a?.person && person && a.person !== person) {
      brichRundeAb();
      return false;
    }
    if (a?.aktiv && (art === 'modus' || a.frisch)) {
      aendere({ phase: 'pakete', bestaetigen: undefined });
      return true;
    }
    await new Promise((r) => setTimeout(r, h.takt ?? 1500));
  }
}

/** Die Pakete der Reihe nach. */
class Reihe {
  /** Ids (nach dem Update), die nicht aktualisiert wurden: Was davon abhängt, fällt weg. */
  private gescheitert: string[];
  constructor(
    private auftraege: Auftrag[],
    private h: RundenHelfer,
    private person: string | null,
  ) {
    this.gescheitert = auftraege.filter((a) => a.spaeter).map((a) => a.neueId);
  }

  async laufe() {
    const zurueck = await this.runde(
      this.auftraege.filter((a) => !a.spaeter),
      true,
    );
    if (zurueck.length && !abgebrochen()) await this.runde(zurueck, false);
    if (abgebrochen()) lasseRestAus(t('werkbank.pakete.alle.abgebrochen'));
  }

  /** `stelleZurueck`: Was eine frische Anmeldung braucht, die es nicht (mehr) gibt, kommt samt Abhängigen ans Ende. */
  private async runde(liste: Auftrag[], stelleZurueck: boolean): Promise<Auftrag[]> {
    const zurueck: Auftrag[] = [];
    for (const a of liste) {
      if (abgebrochen()) break;
      if (this.faelltWeg(a)) continue;
      if (
        this.haengtAn(
          a,
          zurueck.map((x) => x.neueId),
        )
      ) {
        zurueck.push(a);
        continue;
      }
      const s = await this.darf(a, stelleZurueck);
      if (s === 'zurueck') zurueck.push(a);
      if (s !== 'ja') continue;
      setzeLauf(a.id, { zustand: 'laeuft' });
      const lauf = await a.aktualisiere();
      if (lauf.zustand === 'fehler') this.gescheitert.push(a.neueId);
      setzeLauf(a.id, lauf);
    }
    return zurueck;
  }

  private haengtAn(a: Auftrag, ids: string[]) {
    return haengenAn(
      this.auftraege.map((x) => ({ id: x.neueId, abhaengigkeiten: x.abhaengigkeiten })),
      ids,
    ).get(a.neueId);
  }

  /** Hängt es an einem Paket, das nicht aktualisiert wurde (#646)? */
  private faelltWeg(a: Auftrag): boolean {
    const an = this.haengtAn(a, this.gescheitert);
    if (!an) return false;
    const name = this.auftraege.find((x) => x.neueId === an)?.name ?? an;
    setzeLauf(a.id, { zustand: 'ausgelassen', text: t('werkbank.pakete.alle.braucht', { name }) });
    return true;
  }

  /** Reicht die Anmeldung für dieses Paket? Sonst zurückstellen oder auf die Person warten. */
  private async darf(a: Auftrag, stelleZurueck: boolean): Promise<'ja' | 'zurueck' | 'nein'> {
    const anmeldung = await this.h.anmeldung();
    if (!anmeldung) return 'ja';
    if (!anmeldung.aktiv && !(await warteAufPerson('modus', this.h, this.person))) return 'nein';
    if (!a.frisch || (await this.h.anmeldung())?.frisch !== false) return 'ja';
    if (stelleZurueck) return 'zurueck';
    return (await warteAufPerson('frisch', this.h, this.person)) ? 'ja' : 'nein';
  }
}
