/**
 * Pakete nach dem Kennenlernen (#2656): was die Zusammenfassung über sie sagt, und „So einrichten“ im Hintergrund –
 * fehlende Pakete holen, danach die Mappen anlegen. Je Person merkt sich Ablago den Lauf und sein Ergebnis, bis sie es
 * gesehen hat; das Fenster darf dabei zugehen.
 *
 * Ohne Internet (#2639) wartet der Lauf mit dem, was die Person bestätigt hat, und Ablago versucht es mit wachsenden Pausen
 * wieder, auch nach einem Neustart. Kommen die Pakete aus einer Sammeldatei, entstehen die Mappen ebenso.
 */
import { randomUUID } from 'node:crypto';
import { darfStufe, codeAusDarf, rechnerVon, type InstalliertesPaket, type PaketFortschritt } from '../../../shared/src/pakete';
import { typName } from '../../../shared/src/beschriftung';
import { erlaubt, type PaketeGrenze } from '../../../shared/src/darf';
import {
  genannte,
  istThema,
  mitPaketen,
  paketeDerThemen,
  paketeMitTeilen,
  type KennenlernenLauf,
  type KennenlernenLaufErgebnis,
  type KennenlernenPakete,
  type PaketAuskunft,
  THEMEN,
  type Thema,
  type ThemenAngebot,
} from '../../../shared/src/kennenlernen-pakete';
import type { Kennenlernen } from '../../../shared/src/kennenlernen';
import type { Folgen } from '../../../shared/src/kennenlernen-folgen';
import type { GemerktesPaket, KatalogTyp } from '../../../shared/src/postdiagnose';
import type { KennenlernenEingerichtet, KennenlernenStand } from '../../../shared/src/kennenlernen-stand';
import type { Benutzer, Mappentyp } from '../../../shared/src/model';
import { darfBereich } from '../../../shared/src/verwaltungsrecht';
import type { Einstellungen } from '../einstellungen/einstellungen';
import {
  liesFortschritt,
  machbar,
  starteLauf,
  type Fortschritt,
  type Handelnder,
  type Machbar,
  type Paketverwaltung,
} from '../pakete/verwaltung/index';
import { Fachfehler } from '../grundlagen/fehler';
import { t } from '../sprache/sprache';
import type { Kurzzustand } from '../zwischenspeicher/kurzzustand';

const LAEUFE = 'kennenlernen_laeufe';

/** Pause nach dem ersten vergeblichen Versuch; jede weitere ist doppelt so lang. */
const PAUSE_MS = 5 * 60_000;
const PAUSE_MAX_MS = 6 * 60 * 60_000;

/** Was die Zusammenfassung über ein Paket sagte, als die Person zustimmte. Mehr als das kommt nicht ohne neue Frage. */
interface Bestaetigt {
  code?: boolean;
  /** Ziele im Internet, denen sie eigens zugestimmt hat. */
  netz: string[];
}

interface Wunsch {
  von: Handelnder;
  bestaetigt: Record<string, Bestaetigt>;
}

/** Woher die Pakete kommen: aus dem Gespräch oder aus gewählten Themen. */
type Was = Pick<GemerkterLauf, 'paket' | 'nur'>;

interface Wartend extends Wunsch {
  versuche: number;
  /** Nächster Versuch, ISO. */
  am: string;
}

interface GemerkterLauf {
  lauf: string;
  paket: string;
  /** Pakete zu Themen, ohne Gespräch und ohne Mappen (#2637). */
  nur?: string[];
  wartet?: Wartend;
  ergebnis?: KennenlernenLaufErgebnis;
  fehler?: string;
}

export interface KennenlernenPaketeOptionen {
  kennenlernen: {
    fragen(b: Benutzer, paket: string): Promise<Kennenlernen>;
    folgen(b: Benutzer, paket: string): Promise<{ folgen: Folgen } & Pick<KennenlernenStand, 'ohne' | 'laender'>>;
    einrichten(b: Benutzer, paket: string): Promise<KennenlernenEingerichtet>;
  };
  pakete: Pick<Paketverwaltung, 'ablaufPlan' | 'ablaufInstallieren' | 'mitSperre'>;
  installierte(): Promise<InstalliertesPaket[]>;
  typen(): Promise<Mappentyp[]>;
  /** Der zuletzt abgerufene offizielle Katalog, soweit gemerkt. */
  katalog: { katalogPakete(): Promise<{ pakete: GemerktesPaket[]; typen: KatalogTyp[] }> };
  grenze(): Promise<PaketeGrenze>;
  /** Land der Ablage. */
  land(): Promise<string>;
  /** Das Konto mit seinen heutigen Rechten; ohne, wenn es das nicht mehr gibt oder es aus ist. */
  benutzer(id: string): Promise<Benutzer | undefined>;
  /** Wird Ablago auch beruflich genutzt? */
  beruflich(): Promise<boolean>;
  jetzt?(): number;
  einstellungen(): Einstellungen;
  kurzzustand(): Kurzzustand;
}

export class KennenlernenPaketeDienst {
  constructor(private readonly o: KennenlernenPaketeOptionen) {}

  /** Alles über die Pakete, die in den Fragen vorkommen, aus dem gemerkten Katalog: Dafür geht nichts ins Internet. */
  async auskunft(b: Benutzer, paket: string): Promise<KennenlernenPakete> {
    const { pakete, typen } = genannte(await this.o.kennenlernen.fragen(b, paket));
    return this.wissen(b, pakete, typen);
  }

  private async wissen(b: Benutzer, ids: readonly string[], typen: readonly string[] = []): Promise<KennenlernenPakete> {
    const installiert = await this.o.installierte();
    const katalog = await this.o.katalog.katalogPakete();
    const grenze = await this.o.grenze();
    const pakete = new Map<string, PaketAuskunft>();
    const nimm = (id: string): void => {
      if (pakete.has(id)) return;
      const da = installiert.find((p) => p.id === id);
      const k = katalog.pakete.find((p) => p.id === id);
      if (!k) {
        pakete.set(id, { id, name: da?.name ?? id, netz: [], braucht: [], ...(da ? { da: true } : {}) });
        return;
      }
      const { darf, code, braucht = [], laenderteil, symbol, kuerzel, beschreibung, name } = k;
      const stufe = darfStufe(
        {
          id,
          herausgeber: darf?.herausgeber,
          geprueft: true,
          code: code && darf ? codeAusDarf(darf) : null,
          mitCode: !!code,
        },
        installiert,
      );
      pakete.set(id, {
        id,
        name,
        beschreibung,
        symbol,
        kuerzel,
        code,
        braucht,
        ...(laenderteil ? { laenderteil } : {}),
        netz: darf ? [...darf.netz.map(rechnerVon), ...darf.adressen.map((a) => a.name)] : [],
        ...(da ? { da: true } : {}),
        ...(stufe && !erlaubt(grenze, stufe) ? { gesperrt: t(`werkbank.darf.grund.${stufe}`, { name }) } : {}),
      });
      braucht.forEach(nimm);
    };
    ids.forEach(nimm);
    // Für Mappen aus einem anderen Land (#2641); der Teil fürs eigene kommt von selbst mit.
    for (const p of katalog.pakete) if (p.laenderteil && pakete.has(p.laenderteil.zu)) nimm(p.id);
    const namen = new Map((await this.o.typen()).map((x) => [x.id, typName(x)]));
    const bekannt = typen.flatMap((typ) => {
      const [p, schluessel] = typ.split(':');
      const typId = installiert.find((x) => x.id === p)?.typen[schluessel];
      const name = namen.get(typId ?? '') ?? katalog.typen.find((x) => x.paket === p && x.schluessel === schluessel)?.name;
      return name ? [[typ, name] as const] : [];
    });
    return {
      darf: darfBereich(b, 'pakete'),
      grenze,
      land: await this.o.land(),
      pakete: [...pakete.values()],
      typen: Object.fromEntries(bekannt),
    };
  }

  /**
   * Themen auf der Startseite (#2637): für alle, die Pakete verwalten, solange außer Basis kein Paket mit Mappentypen da
   * ist. Themen, deren Pakete Ablago nicht nutzen darf, fallen weg.
   */
  async themen(b: Benutzer): Promise<ThemenAngebot> {
    const installiert = await this.o.installierte();
    const darf = darfBereich(b, 'pakete') && !installiert.some((p) => p.id !== 'basis' && Object.keys(p.typen).length);
    const beruflich = darf && (await this.o.beruflich());
    const privat = !beruflich || installiert.some((p) => p.id.startsWith('kennenlernen_privat'));
    const passt = (x: Thema) => {
      const { fuer } = THEMEN[x] as { fuer?: 'privat' | 'beruflich' };
      return !fuer || (fuer === 'privat' ? privat : beruflich);
    };
    const themen = darf && (await this.o.grenze()) !== 'keine' ? (Object.keys(THEMEN) as Thema[]).filter(passt) : [];
    const wissen = await this.wissen(b, paketeDerThemen(themen));
    const gesperrt = (id: string) => wissen.pakete.some((p) => p.id === id && p.gesperrt);
    return { themen: themen.filter((x) => !THEMEN[x].pakete.every(gesperrt)), wissen };
  }

  /** Die Pakete zu den gewählten Themen holen, sonst wie {@link starte}. */
  async starteThemen(b: Benutzer, von: Handelnder, themen: unknown, zugestimmt: readonly string[]): Promise<{ lauf: string }> {
    const gewaehlt = Array.isArray(themen) ? themen.filter(istThema) : [];
    if (!gewaehlt.length) throw new Fachfehler(422, t('meldungen.entdecken.themen-fehlen'));
    const nur = paketeDerThemen(gewaehlt);
    return this.laufe(b, { paket: '', nur }, { von, bestaetigt: this.bestaetigt(await this.wissen(b, nur), zugestimmt) });
  }

  private bestaetigt({ pakete }: KennenlernenPakete, zugestimmt: readonly string[]): Record<string, Bestaetigt> {
    return Object.fromEntries(pakete.map((p) => [p.id, { code: p.code, netz: zugestimmt.includes(p.id) ? p.netz : [] }]));
  }

  /**
   * „So einrichten“: antwortet, sobald es läuft. `zugestimmt` nennt die Pakete, denen die Person den Weg ins Internet eigens
   * erlaubt hat; ohne das bleibt so ein Paket draußen.
   */
  async starte(b: Benutzer, von: Handelnder, paket: string, zugestimmt: readonly string[]): Promise<{ lauf: string }> {
    // Fehlt das Gespräch, soll es gar nicht erst anfangen.
    const bestaetigt = this.bestaetigt(await this.auskunft(b, paket), zugestimmt);
    return this.laufe(b, { paket }, { von, bestaetigt });
  }

  /** `wartet`: wie es weitergeht, wenn auch dieser Versuch scheitert oder ein Neustart ihn unterbricht. */
  private async laufe(b: Benutzer, was: Was, wunsch: Wunsch, wartet?: Wartend): Promise<{ lauf: string }> {
    const lauf = randomUUID();
    let gemerkt = () => {};
    const steht = new Promise<void>((r) => (gemerkt = r));
    const begonnen = await starteLauf(
      { kurz: this.o.kurzzustand(), mitSperre: this.o.pakete.mitSperre.bind(this.o.pakete), art: 'kennenlernen', lauf },
      async (fortschritt) => {
        await this.merke(b, { lauf, ...was, wartet }).finally(gemerkt);
        try {
          const ergebnis = await this.richteEin(b, { ...wunsch, ...was, fortschritt });
          const weiter = ergebnis.warten ? (wartet ?? { ...wunsch, versuche: 1, am: this.nach(1) }) : undefined;
          await this.merke(b, { lauf, ...was, ergebnis, wartet: weiter });
        } catch (f) {
          await this.merke(b, { lauf, ...was, fehler: f instanceof Fachfehler ? f.message : t('pakete.lauf.abgebrochen') });
          throw f;
        }
        return null;
      },
    );
    await steht;
    return begonnen;
  }

  private async richteEin(b: Benutzer, o: Wunsch & Was & { fortschritt: Fortschritt }): Promise<KennenlernenLaufErgebnis> {
    const da = new Set((await this.o.installierte()).map((p) => p.id));
    const ids = await this.noetig(b, o);
    // Ohne Erlaubnis für Pakete geht auch keine Anfrage hinaus.
    const keine = (await this.o.grenze()) === 'keine';
    const plan: Machbar = keine
      ? ohnePakete(ids.filter((id) => !da.has(id)))
      : await machbar(this.o.pakete, {
          ids,
          da,
          sperre: ({ id, vorschau }) => {
            if (vorschau.pruefung?.bestaetigen) return t('meldungen.entdecken.kennenlernen-ungeprueft');
            const { code, netz = [] } = o.bestaetigt[id] ?? {};
            const ziele = (vorschau.laeufer?.rechte ?? []).flatMap((r) => r.ziele ?? []);
            if (ziele.some((z) => !netz.includes(z) && !netz.includes(rechnerVon(z))))
              return t(netz.length ? 'meldungen.entdecken.kennenlernen-mehr' : 'meldungen.entdecken.kennenlernen-internet');
            return code === false && vorschau.laeufer ? t('meldungen.entdecken.kennenlernen-mehr') : undefined;
          },
        });
    const wissen = await this.o.katalog.katalogPakete();
    const nicht = plan.nicht.map((x) => ({ ...x, name: wissen.pakete.find((p) => p.id === x.id)?.name ?? x.id }));
    let installiert: KennenlernenLaufErgebnis['installiert'] = [];
    if (plan.pakete.length) {
      const kommen = plan.pakete.map((p) => p.id);
      const e = await this.o.pakete.ablaufInstallieren(
        // Was ein Paket noch wissen will, fragt danach die Übersicht der Werkbank.
        { pakete: kommen, rechteStand: plan.rechteStand ?? undefined, rechteMitGrenze: true, spaeter: kommen, beispiele: [] },
        o.von,
        o.fortschritt,
      );
      ({ installiert } = e);
      nicht.push(...e.fehlgeschlagen.map(({ id, name, meldung }) => ({ id, name, grund: meldung })));
      nicht.push(...e.nichtInstalliert.map(({ id, name, grund }) => ({ id, name, grund })));
    }
    const eingerichtet = o.nur ? OHNE_MAPPEN : mitPaketen(await this.o.kennenlernen.einrichten(b, o.paket), wissen.pakete);
    const ergebnis = { paket: o.paket, installiert, nicht, eingerichtet: mitGrund(eingerichtet, nicht) };
    return plan.ohneKatalog ? { ...ergebnis, warten: nicht.map((x) => x.id) } : ergebnis;
  }

  /* ---------- Ohne Internet: von selbst weiter (#2639) ---------- */

  private readonly jetzt = () => this.o.jetzt?.() ?? Date.now();

  private nach(versuche: number): string {
    return new Date(this.jetzt() + Math.min(PAUSE_MS * 2 ** (versuche - 1), PAUSE_MAX_MS)).toISOString();
  }

  /** Im Takt aufgerufen: macht weiter, wo etwas wartet und an der Reihe ist. */
  async versucheWartende(): Promise<void> {
    for (const [id, x] of Object.entries(await this.laeufe())) {
      if (!x.wartet || (await this.fortschritt(x))?.laeuft) continue;
      await this.versuche(id, x, x.wartet).catch((f: unknown) => {
        if (!(f instanceof Fachfehler)) throw f;
        // Gerade installiert jemand anderes: beim nächsten Mal. Sonst fehlt etwas, etwa das Gespräch.
        return f.status === 409 ? undefined : this.warteNicht({ id }, x, f.message);
      });
    }
  }

  private async versuche(id: string, x: GemerkterLauf, wartet: Wartend): Promise<void> {
    const b = await this.o.benutzer(id);
    if (!b) return this.merke({ id }, null);
    if (!darfBereich(b, 'pakete')) return this.warteNicht(b, x, t('meldungen.entdecken.kennenlernen-recht'));
    const fehlt = await this.fehlende(b, x);
    if (fehlt.length) {
      if ((await this.o.grenze()) === 'keine') return this.warteNicht(b, x, t('meldungen.entdecken.kennenlernen-keine'));
      if (Date.parse(wartet.am) > this.jetzt()) return;
      const versuche = wartet.versuche + 1;
      wartet = { ...wartet, versuche, am: this.nach(versuche) };
      if (!(await this.erreichbar(fehlt[0]))) return this.merke(b, { ...x, wartet });
    }
    await this.laufe(b, { paket: x.paket, nur: x.nur }, wartet, wartet);
  }

  private warteNicht(b: Pick<Benutzer, 'id'>, { lauf, paket }: GemerkterLauf, fehler: string): Promise<void> {
    return this.merke(b, { lauf, paket, fehler });
  }

  /** Was noch zu holen ist; leer, wenn die Pakete inzwischen auf anderem Weg da sind. */
  private async fehlende(b: Benutzer, x: GemerkterLauf): Promise<string[]> {
    const da = new Set((await this.o.installierte()).map((p) => p.id));
    return (x.ergebnis?.warten ?? (await this.noetig(b, x))).filter((id) => !da.has(id));
  }

  private async noetig(b: Benutzer, { paket, nur }: Was): Promise<string[]> {
    if (nur) return nur;
    const { folgen, ...stand } = await this.o.kennenlernen.folgen(b, paket);
    return paketeMitTeilen(folgen, stand, (await this.o.katalog.katalogPakete()).pakete);
  }

  private erreichbar(id: string): Promise<boolean> {
    return this.o.pakete.ablaufPlan({ pakete: [id] }).then(
      () => true,
      () => false,
    );
  }

  private async fortschritt({ lauf }: GemerkterLauf): Promise<PaketFortschritt | null> {
    const f = await liesFortschritt(this.o.kurzzustand());
    return f?.lauf === lauf ? f : null;
  }

  /** Was gerade für die Person läuft oder fertig ist und auf sie wartet. */
  async lauf(b: Benutzer): Promise<KennenlernenLauf | null> {
    const x = (await this.laeufe())[b.id];
    if (!x) return null;
    const { paket, ergebnis, fehler, wartet } = x;
    const fortschritt = ergebnis || fehler ? null : await this.fortschritt(x);
    if (fortschritt) return { paket, zustand: 'laeuft', fortschritt };
    if (wartet) return { paket, zustand: 'wartet', ergebnis, naechster: wartet.am };
    if (ergebnis) return { paket, zustand: 'fertig', ergebnis };
    if (fehler) return { paket, zustand: 'abgebrochen', fehler };
    return { paket, zustand: 'abgebrochen', fehler: t('pakete.lauf.abgebrochen') };
  }

  /** Räumt das Ergebnis weg; was wartet, hört damit auf zu warten. */
  async gesehen(b: Benutzer): Promise<void> {
    if ((await this.lauf(b))?.zustand !== 'laeuft') await this.merke(b, null);
  }

  private async laeufe(): Promise<Record<string, GemerkterLauf>> {
    return ((await this.o.einstellungen().lies(LAEUFE)) ?? {}) as Record<string, GemerkterLauf>;
  }

  private async merke(b: Pick<Benutzer, 'id'>, x: GemerkterLauf | null): Promise<void> {
    const { [b.id]: _alt, ...andere } = await this.laeufe();
    await this.o.einstellungen().schreibe(LAEUFE, x ? { ...andere, [b.id]: x } : andere);
  }
}

const OHNE_MAPPEN: KennenlernenEingerichtet = { mappen: [], offen: [], ergebnis: { mappen: {}, liste: [] } };

const ohnePakete = (ids: string[]): Machbar => ({
  pakete: [],
  nicht: ids.map((id) => ({ id, grund: t('meldungen.entdecken.kennenlernen-keine') })),
  rechteStand: null,
});

/** Warum eine Mappe fehlt: nicht „das Paket fehlt“, sondern weshalb es nicht kam. */
const mitGrund = (e: KennenlernenEingerichtet, nicht: KennenlernenLaufErgebnis['nicht']): KennenlernenEingerichtet => ({
  ...e,
  offen: e.offen.map((x) => ({ ...x, grund: nicht.find((n) => n.id === x.paket)?.grund ?? x.grund })),
});
