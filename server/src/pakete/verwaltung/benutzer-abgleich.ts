/**
 * Abgleich je Benutzer (#2166, Konzept docs/konzept/529-kalender-caldav-paket.md, Abschnitt 4.4): Statt einzelne
 * Ereignisse nachzuspielen, merkt Ablago für die betroffenen Benutzer einen **Abgleich** vor; das Paket vergleicht dann
 * Soll (`GET /termine`) und Ist (Kalender) und schreibt nur den Unterschied.
 *
 * - Abnehmer `kalender` am Verteiler: Mappen der Typen, die das Paket lesen darf, Aufgaben (Empfänger vorher und
 *   nachher), Erinnerungen, Rechte; dazu das Speichern der eigenen Einstellungen.
 * - Vorgemerkt im Kurzzustand (alle Server sehen ihn): frühestens {@link FRUEHESTENS_MS} nach dem letzten Auslöser,
 *   höchstens einmal je {@link HOECHSTENS_MS} und Benutzer. Zehn geänderte Mappen ergeben einen Abgleich.
 * - Zugestellt als Auftrag `kalender.abgleich` mit `{ benutzer, grund }` an genau dieses Paket, mit fester Id je
 *   Benutzer und Zeitfenster und der Wiederholung jedes Ereignisses. Der Läufer ruft das Paket dafür mit den
 *   Einstellungen, der Adresse und den Rechten dieses Benutzers (verwaltung-zustellen.ts).
 */
import { darfNutzen } from '../../../../shared/src/benutzereinstellungen';
import type { KatalogEreignis } from '../../../../shared/src/ereignisse';
import type { InstalliertesPaket } from '../../../../shared/src/pakete';
import type { Dienst } from '../../dienst/dienst';
import type { AufrufBenutzer } from './optionen';
import { log } from './optionen';
import { t } from '../../sprache/sprache';
import type { PaketBenutzer } from './benutzer-einstellungen';
import { ABGLEICH, AUFRAEUMEN, abgleichPaket, festeId, jeBenutzerAuftrag } from './je-benutzer-auftraege';

/** Frühestens so lange nach dem letzten Auslöser (bündelt schnelle Folgen). */
const FRUEHESTENS_MS = 2 * 60_000;
/** Höchstens ein Abgleich je Benutzer und Paket in diesem Abstand. */
const HOECHSTENS_MS = 10 * 60_000;
/** So oft sieht der Abgleich nach Vorgemerktem. */
const PRUEF_MS = 30_000;
/** Kurzzustand: vorgemerkt (`<paket>|<benutzer>` → Gründe, letzter Auslöser) und zuletzt gestellt. */
const VORGEMERKT = 'abgleich-vorgemerkt';
const ZULETZT = 'abgleich-zuletzt';
/** Vorgemerktes verfällt nach einem Tag (das Paket gibt es nicht mehr, Ablago lief nicht). */
const VORGEMERKT_MS = 24 * 3600_000;

export type AbgleichGrund = 'mappen' | 'aufgaben' | 'erinnerungen' | 'rechte' | 'einstellungen' | 'zeitplan';

interface Vorgemerkt {
  gruende: AbgleichGrund[];
  letzter: number;
}

type Teile = Pick<Dienst, 'kern' | 'kurzzustand' | 'ereignisse' | 'ereignisseDienst' | 'rechtepruefung' | 'systemtypen' | 'vertretung'>;

export class BenutzerAbgleich {
  private uhr: ReturnType<typeof setInterval> | null = null;
  private laeuft = false;

  constructor(
    private readonly d: Teile,
    private readonly jb: PaketBenutzer,
    private readonly konten: {
      listeBenutzer(): Promise<ReadonlyArray<{ id: string; email?: string; aktiv: boolean; sprache?: string | null }>>;
    },
    private readonly jetzt: () => number = Date.now,
  ) {
    jb.gespeichert = (paket, benutzer) => this.vormerken(paket, benutzer, 'einstellungen');
    jb.aufraeumen = (paket, benutzer, grund) => this.stelleAufraeumen(paket, benutzer, grund);
    jb.nutzungGeaendert = (paket) => this.nutzungGeaendert(paket);
  }

  /** Am Verteiler anmelden und regelmäßig nachsehen (Start des Servers). */
  starte() {
    this.d.ereignisse.abonniere('kalender', (e) => this.nachEreignis(e));
    this.uhr ??= setInterval(
      () => void this.stelleFaelligeZu().catch((e) => log.warn('Abgleich nicht gestellt', { fehler: (e as Error).message })),
      PRUEF_MS,
    );
    this.uhr.unref?.();
  }
  stoppe() {
    if (this.uhr) clearInterval(this.uhr);
    this.uhr = null;
  }

  private async pakete(): Promise<InstalliertesPaket[]> {
    return (await this.d.kern.repoOhneTransaktion.listePakete()).filter(abgleichPaket);
  }

  /**
   * Verbundene Benutzer, die das Paket nutzen dürfen und aktiv sind – für den Abgleich nach Zeitplan und um
   * Vorgemerktes zu filtern.
   */
  async verbundene(paket: string): Promise<string[]> {
    const ids = await this.jb.verbundene(paket);
    if (!ids.length) return [];
    const aktiv = new Set((await this.konten.listeBenutzer()).filter((b) => b.aktiv).map((b) => b.id));
    const nutzung = await this.jb.nutzung(paket);
    const rollen = nutzung.rollen ? await this.d.systemtypen.weitereRollen() : null;
    return ids.filter((id) => aktiv.has(id) && darfNutzen(nutzung, rollen?.get(id) ?? []));
  }

  /**
   * Einstellungen, Netz und Titel für einen Aufruf für diesen Benutzer; null = nicht (mehr) verbunden oder inaktiv.
   * Aufräumen (#2166): mit den beim Trennen beiseitegelegten Werten – auch für Deaktivierte und Gelöschte.
   */
  async aufruf(
    paket: string,
    benutzer: string,
    art: string = ABGLEICH,
  ): Promise<{ einstellungen: Record<string, unknown>; benutzer: AufrufBenutzer } | null> {
    const b = (await this.konten.listeBenutzer()).find((x) => x.id === benutzer);
    if (art === AUFRAEUMEN) return this.jb.aufrufZumAufraeumen(paket, { id: benutzer, sprache: b?.sprache ?? null });
    if (!b?.aktiv || (await this.jb.ruht(paket, benutzer))) return null;
    const rollen = (await this.d.systemtypen.weitereRollen()).get(benutzer) ?? [];
    return this.jb.aufrufFuer(paket, { id: b.id, email: b.email ?? '', sprache: b.sprache ?? null, rollen });
  }

  /** Abnehmer am Verteiler: wer betroffen ist, bekommt einen Abgleich vorgemerkt. */
  async nachEreignis(e: KatalogEreignis): Promise<void> {
    if (e.art === 'benutzer.deaktiviert' && typeof e.daten.benutzer === 'string')
      return this.trenneUeberall(e.daten.benutzer, 'deaktiviert');
    const grund = grundVon(e.art);
    // Demo-Daten, Beispiele, Importe (still) lösen nichts aus.
    if (!grund || e.ausloeser.still) return;
    const pakete = await this.pakete();
    for (const p of pakete) {
      const wer = await this.betroffene(p, e, pakete);
      if (!wer) continue;
      const verbunden = await this.jb.verbundene(p.id);
      for (const b of verbunden) if (wer === 'alle' || wer.has(b)) await this.vormerken(p.id, b, grund);
    }
  }

  /** Wer von einem Ereignis betroffen sein kann: bestimmte Benutzer, alle verbundenen oder niemand (null). */
  private async betroffene(p: InstalliertesPaket, e: KatalogEreignis, pakete: InstalliertesPaket[]): Promise<Set<string> | 'alle' | null> {
    const x = e.daten;
    const ids = (...v: unknown[]) => {
      const s = new Set(v.filter((y): y is string => typeof y === 'string' && !!y));
      return s.size ? s : null;
    };
    if (e.art.startsWith('aufgabe.')) return x.empfaenger === null && x.vorher == null ? 'alle' : ids(x.empfaenger, x.vorher);
    if (e.art === 'erinnerung.geaendert' || e.art === 'benutzer.aktiviert') return ids(x.benutzer);
    if (e.art === 'benutzer.rechte_geaendert') return typeof x.benutzer === 'string' ? ids(x.benutzer) : 'alle';
    // Mappen: Benutzer und Rollen sind Mappen – ändert sich eine, können sich Rechte ändern (alle). Sonst nur Typen, die
    // das Paket lesen darf; wer sie lesen darf (oder vorher durfte), weiß erst der Abgleich – also alle verbundenen.
    if (typeof x.typ !== 'string') return null;
    const s = await this.d.kern.system();
    if (x.typ === s.benutzer.id || x.typ === s.rolle.id) return 'alle';
    const typen = await this.d.kern.repoOhneTransaktion.listeTypen();
    const lesbar = (await this.d.rechtepruefung.typverweise(p.id, pakete, typen))(p.laeufer?.rechte.lesen ?? []);
    return lesbar.has(x.typ) ? 'alle' : null;
  }

  /** Abgleich vormerken: Gründe sammeln, Zeitpunkt des letzten Auslösers merken. */
  async vormerken(paket: string, benutzer: string, grund: AbgleichGrund): Promise<void> {
    if (!(await this.pakete()).some((p) => p.id === paket)) return;
    const k = `${paket}|${benutzer}`;
    const alt = (await this.d.kurzzustand.lies(VORGEMERKT, k))?.wert as Vorgemerkt | undefined;
    const gruende = [...new Set([...(alt?.gruende ?? []), grund])];
    const jetzt = this.jetzt();
    await this.d.kurzzustand.setze(VORGEMERKT, k, { gruende, letzter: jetzt } satisfies Vorgemerkt, jetzt + VORGEMERKT_MS);
  }

  /**
   * Fälliges als Auftrag stellen: frühestens 2 Minuten nach dem letzten Auslöser, höchstens alle 10 Minuten je Benutzer.
   * Mehrere Server: Wer das Zeitfenster belegt, stellt den Auftrag; die feste Id verhindert Doppeltes.
   */
  async stelleFaelligeZu(): Promise<number> {
    if (this.laeuft) return 0;
    this.laeuft = true;
    try {
      let n = 0;
      const jetzt = this.jetzt();
      for (const x of await this.d.kurzzustand.liste(VORGEMERKT)) {
        const v = x.wert as Vorgemerkt;
        if (jetzt - v.letzter < FRUEHESTENS_MS || (await this.d.kurzzustand.lies(ZULETZT, x.schluessel))) continue;
        if (!(await this.d.kurzzustand.belege(ZULETZT, x.schluessel, HOECHSTENS_MS))) continue;
        const g = await this.d.kurzzustand.nimm(VORGEMERKT, x.schluessel);
        if (!g) continue;
        const [paket, benutzer] = x.schluessel.split('|');
        const gruende = (g.wert as Vorgemerkt).gruende;
        await this.stelle(paket, benutzer, gruende.join(','), `${x.schluessel}|${Math.floor(jetzt / HOECHSTENS_MS)}`);
        n++;
      }
      return n;
    } finally {
      this.laeuft = false;
    }
  }

  /** Deaktiviert (#2166): bei jedem Paket mit Aufräumen trennen – das Paket räumt seinen Kalender auf. */
  private async trenneUeberall(benutzer: string, grund: string) {
    for (const p of await this.d.kern.repoOhneTransaktion.listePakete())
      if (jeBenutzerAuftrag(p, AUFRAEUMEN)) await this.jb.trennen(p.id, benutzer, grund);
  }

  /** Wer das Paket nicht mehr nutzen darf (Rollen in der Werkbank), wird getrennt – mit Aufräumen (#2166). */
  async nutzungGeaendert(paket: string): Promise<void> {
    const p = (await this.d.kern.repoOhneTransaktion.listePakete()).find((x) => x.id === paket);
    if (!jeBenutzerAuftrag(p, AUFRAEUMEN)) return;
    const nutzung = await this.jb.nutzung(paket);
    if (!nutzung.rollen) return;
    const rollen = await this.d.systemtypen.weitereRollen();
    for (const b of await this.jb.verbundene(paket))
      if (!darfNutzen(nutzung, rollen.get(b) ?? [])) await this.jb.trennen(paket, b, 'nicht-berechtigt');
  }

  /** Aufräumen beauftragen (#2166): Vorgemerkter Abgleich entfällt; feste Id je Trennung. */
  async stelleAufraeumen(paket: string, benutzer: string, grund: string): Promise<void> {
    await this.d.kurzzustand.loesche(VORGEMERKT, `${paket}|${benutzer}`);
    await this.d.ereignisseDienst.auftrag(
      paket,
      AUFRAEUMEN,
      { benutzer, grund },
      festeId(`${AUFRAEUMEN}|${paket}|${benutzer}|${this.jetzt()}`),
    );
  }

  /**
   * Aufräumen fertig (#2166): Zugangsdaten weg. Nach dem letzten vergeblichen Versuch sagt Ablago der Person, dass Einträge
   * stehen geblieben sein können und wie sie sie loswird (gelöschte Personen erfahren es nicht mehr).
   */
  async aufgeraeumt(paket: string, benutzer: string, ok: boolean): Promise<void> {
    if (!(await this.jb.aufgeraeumt(paket, benutzer)) || ok) return;
    const b = (await this.konten.listeBenutzer()).find((x) => x.id === benutzer);
    if (!b) return;
    const name = (await this.d.kern.repoOhneTransaktion.listePakete()).find((x) => x.id === paket)?.name ?? paket;
    await this.d.vertretung.benachrichtigeGebuendelt({
      empfaengerId: benutzer,
      mappeId: benutzer,
      art: 'aenderung',
      schluessel: `aufraeumen:${paket}`,
      von: null,
      text: () => t('pakete.jebenutzer.aufraeumen-gescheitert', { paket: name }),
    });
  }

  /**
   * Stand nach einem Abgleich (#2166). Ruhen die Abgleiche ab jetzt (etwa Anmeldung abgelehnt), erfährt die Person es
   * einmal; weiter geht es, wenn sie ihre Einstellungen speichert.
   */
  async gemeldet(paket: string, benutzer: string, s: { ok: boolean; text: string; ruht?: boolean }): Promise<void> {
    const ruhteSchon = await this.jb.merkeStand(paket, benutzer, s);
    if (!s.ruht || ruhteSchon) return;
    const name = (await this.d.kern.repoOhneTransaktion.listePakete()).find((x) => x.id === paket)?.name ?? paket;
    await this.d.vertretung.benachrichtigeGebuendelt({
      empfaengerId: benutzer,
      mappeId: benutzer,
      art: 'aenderung',
      schluessel: `ruht:${paket}`,
      von: null,
      text: () => t('pakete.jebenutzer.ruht', { paket: name, text: s.text }),
    });
  }

  /** Auftrag an genau dieses Paket, für genau diesen Benutzer. */
  async stelle(paket: string, benutzer: string, grund: string, kennung: string): Promise<void> {
    await this.d.ereignisseDienst.auftrag(paket, ABGLEICH, { benutzer, grund }, festeId(`${ABGLEICH}|${kennung}`));
  }
}

/** Welcher Grund zu einem Ereignis gehört; null = für den Abgleich ohne Bedeutung. */
function grundVon(art: string): AbgleichGrund | null {
  if (art.startsWith('mappe.'))
    return art === 'mappe.verknuepft' || art === 'mappe.notiz' || art === 'mappe.geloescht_verknuepft' ? null : 'mappen';
  if (art.startsWith('aufgabe.')) return 'aufgaben';
  if (art === 'erinnerung.geaendert') return 'erinnerungen';
  if (art === 'benutzer.rechte_geaendert' || art === 'benutzer.aktiviert') return 'rechte';
  return null;
}
