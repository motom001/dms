/**
 * Felder für mehrere Mappen auf einmal ändern (#1414). Die Regeln (dasselbe Feld, Recht an der Rolle, Modus) stehen in
 * `shared/src/mehrere-aendern.ts`; hier Vorschau und Lauf.
 *
 * - **Vorschau:** gemeinsame Felder der ausgewählten Mappen, je Feld wie viele gesetzt bzw. leer sind (nur lesbare
 *   Mappen), wie viele ausgelassen werden und warum, und welche Automatisierungen laufen werden.
 * - **Lauf im Hintergrund, Mappe für Mappe:** jede Mappe über `aendereMappe` – mit den Rechten der startenden Person,
 *   Prüfregeln, Historie (gekennzeichnet mit `massenaenderung`) und Automatisierungen wie von Hand. Lösen die Änderung
 *   Automatisierungen aus, wartet der Lauf, bis sie gelaufen sind, und prüft danach, ob der Wert noch steht.
 * - **Gleichzeitige Änderungen:** Der Lauf merkt sich nur seinen Startzeitpunkt und gibt ihn als `stand` mit. Hat
 *   jemand (auch eine Automatisierung) das Feld einer Mappe seitdem anders gesetzt, lehnt `aendereMappe` in derselben
 *   Transaktion ab (#609) – die Mappe wird ausgelassen, der neuere Wert bleibt.
 * - **Bremse:** Die Bremse der Automatisierungen (30 Läufe je Minute) hält eine Automatisierung an. Der Lauf richtet
 *   sein Tempo danach und wartet, statt sie auszulösen.
 * - **Mehrere Prozesse:** Der Lauf läuft in dem Prozess, der ihn angenommen hat; Stand und Abbrechen stehen im
 *   Kurzzustand (#744), lesbar aus jedem Prozess. Meldet sich ein Lauf lange nicht, gilt er als unterbrochen.
 */
import { randomUUID } from 'node:crypto';
import { Fachfehler } from '../grundlagen/fehler';
import type { Kern, Zugriff } from '../kern';
import type { MappenDienst } from '../mappen';
import { nachweis } from '../protokoll/nachweisjournal';
import { kontext, protokoll } from '../protokoll/protokoll';
import { istUuid } from '../repo';
import { t } from '../sprache/sprache';
import type { ZugriffDienst } from '../zugriff';
import type { Kurzzustand } from '../zwischenspeicher/kurzzustand';
import { AUTOMATISIERUNG_GRENZEN, type Automatisierung, type Lauf } from '../../../shared/src/automatisierung';
import {
  AENDER_MODI,
  betroffeneAutomatisierungen,
  darfMehrereAendern,
  feldMerkmal,
  gemeinsameFelder,
  MEHRERE_AENDERN_HOECHSTENS,
  mehrfachAenderbar,
  nachAussen,
  neuerWert,
  type AenderModus,
  type AuslassEintrag,
  type AuslassGrund,
  type GemeinsamesFeld,
  type MehrereAendernLauf,
} from '../../../shared/src/mehrere-aendern';
import { istLeer, type Mappe, type Mappentyp, type Wert } from '../../../shared/src/model';
import type { Feldkonflikt } from '../../../shared/src/model';

const log = protokoll.modul('ablage');

/** Was der Lauf von den Automatisierungen sehen muss – setzt der Motor (automatisierung/motor/); ohne ihn läuft nichts. */
export interface AutomatisierungsBlick {
  liste(): Promise<Automatisierung[]>;
  laeufe(automatisierungId: string, anzahl: number): Promise<Lauf[]>;
  zaehleSeit(automatisierungId: string, seit: string): Promise<number>;
}

export interface MehrereAendernTeile {
  rechte: ZugriffDienst;
  mappen: MappenDienst;
  kurzzustand: () => Kurzzustand;
  /** Ereignisse gleich verteilen (Verteiler wecken). */
  wecke: () => void;
  automatisierungen: () => AutomatisierungsBlick | undefined;
  /** Benachrichtigung an die startende Person, wenn der Lauf fertig ist. */
  benachrichtige: (an: string, schluessel: string, text: string) => Promise<unknown>;
}

export interface MehrereAendernVorschau {
  darf: boolean;
  /** Ausgewählte Mappen, die die Person lesen darf. */
  anzahl: number;
  typen: Array<{ id: string; name: string; anzahl: number }>;
  felder: GemeinsamesFeld[];
  /** Nur mit gewähltem Feld. */
  feld?: {
    key: string;
    gesetzt: number;
    leer: number;
    /** So viele würde der Lauf jetzt ändern. */
    aendern: number;
    ausgelassen: number;
    /** Die ersten ausgelassenen mit Grund. */
    liste: AuslassEintrag[];
    automatisierungen: Array<{ id: string; name: string; aussen: boolean }>;
  };
}

export interface MehrereAendernEingabe {
  ids: string[];
  feld: string;
  modus: AenderModus;
  wert: Wert | null;
}

const ART = 'mehrere-aendern';
const STOPP = 'mehrere-aendern-stopp';
/** Stand und Ergebnis bleiben so lange lesbar. */
const AUFBEWAHREN_MS = 7 * 24 * 3600_000;
/** Ohne Meldung so lange: unterbrochen (Prozess weg). */
const PULS_MS = 5 * 60_000;
/** Höchstens so viele Einträge in der Liste der nicht geänderten Mappen (gezählt werden alle). */
const LISTE_MAX = 2000;
/** Höchstens so lange auf die Automatisierungen einer Mappe warten. */
const WARTEN_MS = 120_000;
const LISTE_VORSCHAU = 50;

const schlaf = (ms: number) => new Promise((r) => setTimeout(r, ms));
const gleich = (a: unknown, b: unknown) => (istLeer(a) && istLeer(b)) || JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Eingabe der Anfrage prüfen: Ids, Feld, Modus und Wert. */
function liesEingabe(x: unknown): MehrereAendernEingabe {
  const e = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  const ids = Array.isArray(e.ids) ? [...new Set(e.ids.filter((i): i is string => typeof i === 'string' && istUuid(i)))] : [];
  if (!ids.length) throw new Fachfehler(422, t('meldungen.mehrere-aendern.keine-mappen'));
  if (ids.length > MEHRERE_AENDERN_HOECHSTENS)
    throw new Fachfehler(422, t('meldungen.mehrere-aendern.zu-viele', { anzahl: MEHRERE_AENDERN_HOECHSTENS }));
  const modus = AENDER_MODI.includes(e.modus as AenderModus) ? (e.modus as AenderModus) : 'ueberschreiben';
  return {
    ids,
    feld: typeof e.feld === 'string' ? e.feld : '',
    modus,
    wert: modus === 'leeren' ? null : ((e.wert ?? null) as Wert | null),
  };
}

export class MehrereAendern {
  /** Läufe dieses Prozesses (Tests warten darauf). */
  private readonly laufend = new Map<string, Promise<void>>();

  constructor(
    private readonly kern: Kern,
    private readonly teile: MehrereAendernTeile,
  ) {}

  private get repo() {
    return this.kern.repo;
  }
  private get zustand() {
    return this.teile.kurzzustand();
  }

  /** Darf die Person das? Gesamte Verwaltung oder eine Rolle mit dem Recht; nie in einer Vertretung. */
  async darf(z: Zugriff, vertretung = false): Promise<boolean> {
    if (vertretung || z.paket || z.systemkonto) return false;
    const rollen = z.wer.rollen.filter(istUuid);
    return darfMehrereAendern({ verwaltung: z.ich.verwaltung ?? null }, rollen.length ? await this.repo.holeMappen(rollen) : []);
  }

  private async pruefeDarf(z: Zugriff, vertretung: boolean) {
    if (!(await this.darf(z, vertretung))) throw new Fachfehler(403, t('meldungen.mehrere-aendern.kein-recht'));
  }

  /** Lesbare Mappen der Auswahl und ihre Typen. */
  private async lesbare(z: Zugriff, ids: string[]) {
    const lesbar = await this.teile.rechte.lesbare(z, ids);
    const mappen = await this.repo.holeMappen(ids.filter((id) => lesbar.has(id)));
    const typen = new Map<string, Mappentyp>();
    for (const id of new Set(mappen.map((m) => m.typId))) {
      const typ = z.typen.get(id) ?? (await this.repo.holeTyp(id));
      if (typ) typen.set(id, typ);
    }
    return { mappen, typen };
  }

  async vorschau(z: Zugriff, eingabe: unknown, vertretung = false): Promise<MehrereAendernVorschau> {
    const darf = await this.darf(z, vertretung);
    const e = liesEingabe({ ...(eingabe as object), modus: (eingabe as { modus?: unknown } | null)?.modus ?? 'ueberschreiben' });
    const { mappen, typen } = await this.lesbare(z, e.ids);
    const felder = gemeinsameFelder([...typen.values()]);
    const anzahlJe = new Map<string, number>();
    for (const m of mappen) anzahlJe.set(m.typId, (anzahlJe.get(m.typId) ?? 0) + 1);
    const v: MehrereAendernVorschau = {
      darf,
      anzahl: mappen.length,
      typen: [...typen.values()].map((x) => ({ id: x.id, name: x.name, anzahl: anzahlJe.get(x.id) ?? 0 })),
      felder,
    };
    const feld = felder.find((f) => f.key === e.feld);
    if (!darf || !feld) return v;
    return { ...v, feld: await this.feldVorschau(z, mappen, typen, feld, e) };
  }

  private async feldVorschau(
    z: Zugriff,
    mappen: Mappe[],
    typen: Map<string, Mappentyp>,
    feld: GemeinsamesFeld,
    e: MehrereAendernEingabe,
  ): Promise<NonNullable<MehrereAendernVorschau['feld']>> {
    const rechte = await this.teile.rechte.rechteAnVielen(z, mappen);
    let gesetzt = 0,
      aendern = 0;
    const liste: AuslassEintrag[] = [];
    let ausgelassen = 0;
    const auslassen = (m: Mappe, grund: AuslassGrund) => {
      ausgelassen++;
      if (liste.length < LISTE_VORSCHAU) liste.push(eintrag(m, grund));
    };
    for (const m of mappen) {
      if (!istLeer(m.werte[feld.key])) gesetzt++;
      if (!rechte.get(m.id)?.U) auslassen(m, 'recht');
      else if (neuerWert(e.modus, m.werte[feld.key], e.wert) === undefined)
        auslassen(m, e.modus === 'leere' && !istLeer(m.werte[feld.key]) ? 'gesetzt' : 'gleich');
      else aendern++;
    }
    const blick = this.teile.automatisierungen();
    const alle = blick ? await blick.liste() : [];
    const autos = new Map<string, Automatisierung>();
    for (const typId of typen.keys()) for (const a of betroffeneAutomatisierungen(alle, typId, feld.key)) autos.set(a.id, a);
    return {
      key: feld.key,
      gesetzt,
      leer: mappen.length - gesetzt,
      aendern,
      ausgelassen,
      liste,
      automatisierungen: [...autos.values()].map((a) => ({ id: a.id, name: a.name, aussen: nachAussen(a) })),
    };
  }

  /** Lauf starten; liefert ihn sofort (Stand danach über `stand`). */
  async starte(z: Zugriff, eingabe: unknown, vertretung = false): Promise<MehrereAendernLauf> {
    await this.pruefeDarf(z, vertretung);
    const e = liesEingabe(eingabe);
    const { mappen, typen } = await this.lesbare(z, e.ids);
    const feld = gemeinsameFelder([...typen.values()]).find((f) => f.key === e.feld);
    if (!feld) throw new Fachfehler(422, t('meldungen.mehrere-aendern.kein-gemeinsames-feld'));
    const lauf: MehrereAendernLauf = {
      id: randomUUID(),
      von: z.ich.id,
      feld: feld.key,
      label: feld.label,
      modus: e.modus,
      start: new Date().toISOString(),
      gesamt: mappen.length,
      erledigt: 0,
      geaendert: 0,
      nichtUebernommen: 0,
      ausgelassen: 0,
      liste: [],
      zustand: 'laeuft',
      puls: Date.now(),
      ende: null,
    };
    await this.speichere(lauf);
    log.info('Felder mehrerer Mappen ändern gestartet', { feld: feld.key, anzahl: mappen.length, modus: e.modus });
    const merkmal = feldMerkmal(feld.feld);
    const k = kontext.getStore();
    // Im Hintergrund (#1878 wie Aufträge): ohne die Anfrage – Ereignisse laufen gleich, Zahlen zählen wie Änderungen anderer.
    const arbeit = () =>
      this.fuehreAus(
        lauf,
        mappen.map((m) => m.id),
        { z, wert: e.wert, merkmal },
      );
    const p = (k ? kontext.run({ ...k, benutzerId: undefined, nachAntwort: undefined, jeAnfrage: undefined }, arbeit) : arbeit())
      .catch((x: unknown) => log.error('Felder mehrerer Mappen ändern abgebrochen', { fehler: (x as Error).message }))
      .finally(() => this.laufend.delete(lauf.id));
    this.laufend.set(lauf.id, p);
    return lauf;
  }

  /** Auf das Ende eines Laufs dieses Prozesses warten (Tests). */
  async warte(id: string): Promise<void> {
    await this.laufend.get(id);
  }

  /** Stand eines eigenen Laufs. */
  async stand(z: Zugriff, id: string): Promise<MehrereAendernLauf> {
    const e = (await this.zustand.lies(ART, `${z.ich.id}:${id}`))?.wert as MehrereAendernLauf | undefined;
    if (!e) throw new Fachfehler(404, t('meldungen.mehrere-aendern.unbekannter-lauf'));
    if (e.zustand === 'laeuft' && Date.now() - e.puls > PULS_MS && !this.laufend.has(id)) return { ...e, zustand: 'unterbrochen' };
    return e;
  }

  /** Eigenen Lauf abbrechen: Er hört nach der laufenden Mappe auf. */
  async abbrechen(z: Zugriff, id: string): Promise<void> {
    await this.stand(z, id);
    await this.zustand.setze(STOPP, id, true, Date.now() + AUFBEWAHREN_MS);
  }

  private async speichere(l: MehrereAendernLauf) {
    l.puls = Date.now();
    await this.zustand.setze(ART, `${l.von}:${l.id}`, l, Date.now() + AUFBEWAHREN_MS);
  }

  private async abgebrochen(id: string) {
    return !!(await this.zustand.lies(STOPP, id));
  }

  /** Mappe für Mappe; speichert den Stand höchstens jede Sekunde. */
  private async fuehreAus(lauf: MehrereAendernLauf, ids: string[], o: { z: Zugriff; wert: Wert | null; merkmal: string }) {
    let z = o.z;
    let gespeichert = Date.now();
    const typAutos = new Map<string, Automatisierung[]>();
    for (const [i, id] of ids.entries()) {
      if (await this.abgebrochen(lauf.id)) {
        lauf.zustand = 'abgebrochen';
        break;
      }
      // Rechte können sich während eines langen Laufs ändern: Zugriff regelmäßig neu bilden.
      if (i > 0 && i % 200 === 0) z = await this.teile.rechte.zugriff(z.ich);
      const r = await this.eine(lauf, id, { ...o, z, typAutos });
      lauf.erledigt++;
      if (r === true) lauf.geaendert++;
      else this.vermerke(lauf, r);
      if (Date.now() - gespeichert > 1000) {
        await this.speichere(lauf);
        gespeichert = Date.now();
      }
    }
    if (lauf.zustand === 'laeuft') lauf.zustand = 'fertig';
    lauf.ende = new Date().toISOString();
    await this.speichere(lauf);
    await this.zustand.loesche(STOPP, lauf.id);
    await this.melde(lauf);
    log.info('Felder mehrerer Mappen geändert', {
      feld: lauf.feld,
      geaendert: lauf.geaendert,
      nichtUebernommen: lauf.nichtUebernommen,
      ausgelassen: lauf.ausgelassen,
      zustand: lauf.zustand,
    });
  }

  /** Am Ende: Benachrichtigung an die Person und ein Eintrag im Nachweis-Journal für den ganzen Lauf. */
  private async melde(lauf: MehrereAendernLauf) {
    const ich = String((await this.repo.holeMappe(lauf.von))?.werte.email ?? lauf.von);
    void nachweis('betrieb.massenaenderung', {
      von: ich,
      feld: lauf.label,
      modus: lauf.modus,
      anzahl: lauf.gesamt,
      geaendert: lauf.geaendert,
      nichtUebernommen: lauf.nichtUebernommen,
      ausgelassen: lauf.ausgelassen,
      zustand: lauf.zustand,
    });
    const text = t('meldungen.mehrere-aendern.fertig', {
      feld: lauf.label,
      geaendert: lauf.geaendert,
      gesamt: lauf.gesamt,
      nicht: lauf.nichtUebernommen,
      ausgelassen: lauf.ausgelassen,
    });
    await this.teile
      .benachrichtige(lauf.von, `mehrere-aendern:${lauf.id}`, text)
      .catch((x: unknown) => log.warn('Benachrichtigung nach dem Ändern mehrerer Mappen nicht angelegt', { fehler: (x as Error).message }));
  }

  private vermerke(lauf: MehrereAendernLauf, e: AuslassEintrag) {
    if (e.grund === 'automatisierung' || e.grund === 'fehler') lauf.nichtUebernommen++;
    else lauf.ausgelassen++;
    if (lauf.liste.length < LISTE_MAX) lauf.liste.push(e);
  }

  /** Eine Mappe: true = geändert, sonst warum nicht. */
  private async eine(
    lauf: MehrereAendernLauf,
    id: string,
    o: { z: Zugriff; wert: Wert | null; merkmal: string; typAutos: Map<string, Automatisierung[]> },
  ): Promise<true | AuslassEintrag> {
    const m = await this.repo.holeMappe(id);
    if (!m) return { id, titel: '', grund: 'unbekannt', text: t('meldungen.mehrere-aendern.grund.unbekannt') };
    const typ = await this.repo.holeTyp(m.typId);
    const f = typ?.felder.find((x) => x.key === lauf.feld);
    if (!typ || !f || !mehrfachAenderbar(typ, f) || feldMerkmal(f) !== o.merkmal) return eintrag(m, 'feld');
    const neu = neuerWert(lauf.modus, m.werte[lauf.feld], o.wert);
    if (neu === undefined) return eintrag(m, lauf.modus === 'leere' && !istLeer(m.werte[lauf.feld]) ? 'gesetzt' : 'gleich');
    if (!o.typAutos.has(typ.id)) {
      const blick = this.teile.automatisierungen();
      o.typAutos.set(typ.id, blick ? betroffeneAutomatisierungen(await blick.liste(), typ.id, lauf.feld) : []);
    }
    const autos = o.typAutos.get(typ.id)!;
    await this.bremse(lauf, autos);
    const schritt = new Date(Date.now() - 1000).toISOString();
    try {
      await this.teile.mappen.aendereMappe(id, { werte: { [lauf.feld]: neu }, stand: lauf.start }, o.z.ich.id, o.z, {
        massenaenderung: { lauf: lauf.id, feld: lauf.feld },
      });
    } catch (x) {
      return abgelehnt(m, x);
    }
    if (!autos.length) return true;
    await this.warteAufAutomatisierungen(id);
    return this.pruefeDanach(m, lauf.feld, neu, autos, schritt);
  }

  /** Bremse (30 Läufe je Minute): warten, bis jede betroffene Automatisierung wieder Luft hat. */
  private async bremse(lauf: MehrereAendernLauf, autos: Automatisierung[]) {
    const blick = this.teile.automatisierungen();
    if (!blick || !autos.length) return;
    for (let runde = 0; runde < 120; runde++) {
      const seit = new Date(Date.now() - 60_000).toISOString();
      const voll = await Promise.all(
        autos.map(async (a) => (await blick.zaehleSeit(a.id, seit)) >= AUTOMATISIERUNG_GRENZEN.laeufeJeMinute - 1),
      );
      if (!voll.some(Boolean)) return;
      if (runde % 10 === 0) await this.speichere(lauf);
      await schlaf(1000);
    }
  }

  /** Bis die Ereignisse der Mappe verteilt sind (Automatisierungen gelaufen, auch gebündelte), höchstens WARTEN_MS. */
  private async warteAufAutomatisierungen(id: string) {
    const bis = Date.now() + WARTEN_MS;
    while (Date.now() < bis) {
      this.teile.wecke();
      if (!(await this.repo.offeneKatalogEreignisse(id))) return;
      await schlaf(250);
    }
  }

  /** Nach den Automatisierungen: fehlgeschlagen oder Wert zurückgesetzt? */
  private async pruefeDanach(
    m: Mappe,
    feld: string,
    neu: Wert | null,
    autos: Automatisierung[],
    seit: string,
  ): Promise<true | AuslassEintrag> {
    const blick = this.teile.automatisierungen();
    const gelaufen: Array<{ a: Automatisierung; l: Lauf }> = [];
    for (const a of autos)
      for (const l of blick ? await blick.laeufe(a.id, 20) : []) if (l.mappeId === m.id && l.gestartet >= seit) gelaufen.push({ a, l });
    const fehler = gelaufen.find((x) => x.l.zustand === 'fehlgeschlagen');
    if (fehler)
      return {
        ...eintrag(m, 'fehler', { name: fehler.a.name }),
        automatisierung: fehler.a.id,
      };
    const jetzt = (await this.repo.holeMappe(m.id))?.werte[feld];
    if (gleich(jetzt, neu)) return true;
    const wer = gelaufen.find((x) => x.l.zustand === 'abgeschlossen') ?? gelaufen[0];
    return {
      ...eintrag(m, 'automatisierung', { name: wer?.a.name ?? t('meldungen.mehrere-aendern.eine-automatisierung') }),
      ...(wer ? { automatisierung: wer.a.id } : {}),
    };
  }
}

/** Ein Eintrag der Liste mit lesbarem Grund. */
function eintrag(m: Pick<Mappe, 'id' | 'titel'>, grund: AuslassGrund, werte: Record<string, string> = {}): AuslassEintrag {
  return { id: m.id, titel: m.titel ?? '', grund, text: t(`meldungen.mehrere-aendern.grund.${grund}`, werte) };
}

/** Warum `aendereMappe` nicht wollte: 409 = zwischendurch geändert, 403/404 = Recht, 422/400 = Prüfregel. */
function abgelehnt(m: Mappe, x: unknown): AuslassEintrag {
  if (x instanceof Fachfehler && x.status === 409) {
    const k = (x.details as { konflikte?: Feldkonflikt[] } | undefined)?.konflikte?.[0];
    return { ...eintrag(m, 'zwischendurch', { name: k?.name ?? '' }), ...(k ? { zeit: k.zeit, name: k.name } : {}) };
  }
  if (x instanceof Fachfehler && (x.status === 403 || x.status === 404)) return eintrag(m, 'recht');
  if (x instanceof Fachfehler && (x.status === 422 || x.status === 400)) return { ...eintrag(m, 'pruefung'), text: x.message };
  log.warn('Mappe beim Ändern mehrerer nicht geändert', { mappe: m.id, fehler: (x as Error).message });
  return { ...eintrag(m, 'pruefung'), text: (x as Error).message };
}
