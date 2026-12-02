/**
 * Selbsttest der Erkennung (#1675): Wie gut erkennt Ablago die eigene Ablage? Je abgelegter Mappe mit Dokumenten tut Ablago
 * so, als wären die Dokumente neue Post – „Wohin gehört das?“ und „Aus Dokument ausfüllen“ für den abgelegten Mappentyp – und
 * vergleicht mit dem, was abgelegt ist. Die Mappe selbst zählt dabei auf keinem Weg als Beispiel.
 *
 * - **Nur lesen:** Es wird nichts geändert, keine Mappe, kein Gelerntes, keine Vorberechnung.
 * - **Nichts verlässt das Gerät:** ohne Sprachmodell, außer jemand wählt es ausdrücklich und für das gewählte Paket ist der
 *   Datenabfluss bestätigt (dieselben Sperren wie bei neuer Post, #796/#1635). Keine Telemetrie.
 * - **Rechte der Person:** Gezogen wird nur aus Mappen, die die Person lesen darf; gerechnet wird mit ihren Rechten.
 * - **Ergebnis:** nur Kennungen und Zahlen in der Einstellung `selbsttest_ergebnis`; Titel holt die Werkbank beim Anzeigen.
 * - Läuft als Auftrag im Hintergrund, abbrechbar; die Stichprobe ist stabil (dieselben Mappen bei jedem Lauf), damit sich
 *   Läufe vergleichen lassen.
 */
import { createHash } from 'node:crypto';
import type { Auftrag, Fortschritt } from '../../../shared/src/auftrag';
import { ohneErkennung } from '../../../shared/src/anlagen';
import { fuellfelder } from '../../../shared/src/erkennung';
import { istLeer, type Mappentyp, type MappenBezug } from '../../../shared/src/model';
import {
  bewerteFeld,
  fasseZusammen,
  liesSelbsttest,
  SELBSTTEST_EINSTELLUNG,
  STICHPROBE,
  type SelbsttestErgebnis,
  type SelbsttestFall,
  type SelbsttestUmfang,
} from '../../../shared/src/selbsttest';
import type { Klassifizierung as Klass } from '../../../shared/src/klassifizierung';
import { staerksterWeg } from '../../../shared/src/korrekturen';
import type { Einstellungen } from '../einstellungen/einstellungen';
import { Fachfehler } from '../grundlagen/fehler';
import type { Zugriff } from '../kern';
import { protokoll } from '../protokoll/protokoll';
import type { Repo } from '../repo';
import { t } from '../sprache/sprache';
import type { ErkennungDienst, SelbsttestAuftraege } from './erkennung-basis';
import type { TypVorschlaege } from './erkennung-hilfen';
import type { KlassOptionen } from './klassifizierung';

const log = protokoll.modul('werkbank');

/** Höchstens so viele Dokumente je Mappe (wie „Wohin gehört das?“). */
const DOKS_MAX = 10;

/** Was der Selbsttest von der Erkennung braucht. */
export interface SelbsttestRechner {
  klassifiziere(eingabe: unknown, z?: Zugriff, opt?: KlassOptionen): Promise<Klass & { bezuege: Record<string, MappenBezug> }>;
  fuerTyp(typId: string, eingabe: unknown, z?: Zugriff, zusatz?: { ohne?: string; eingebaut?: boolean }): Promise<TypVorschlaege>;
  schwelle(): Promise<number>;
  /** Gewählter Weg für „Aus Dokument ausfüllen“ (Paket oder null = eingebaut). */
  standard(): Promise<{ paket: string | null }>;
}

/** Für die Werkbank: das Ergebnis mit Titeln der Fehlgriffe, die die Person lesen darf. */
export type SelbsttestAnzeige = SelbsttestErgebnis & { titel: Record<string, string> };

/** Stabile Reihenfolge für die Stichprobe: nach einem Prüfwert der Id – jeder Lauf zieht dieselben Mappen. */
const reihe = (id: string) => createHash('sha256').update(`selbsttest:${id}`).digest('hex');

export class Selbsttest {
  constructor(
    private d: Pick<ErkennungDienst, 'rechtepruefung' | 'mappentypen'>,
    private rechner: SelbsttestRechner,
    private repo: () => Repo,
    private einst: () => Einstellungen | undefined,
    private auftraege: () => SelbsttestAuftraege,
  ) {}

  /** Letztes Ergebnis mit Titeln – nur von Mappen, die die Person lesen darf. */
  async letztes(z?: Zugriff): Promise<SelbsttestAnzeige | null> {
    const e = liesSelbsttest(await this.einst()?.lies(SELBSTTEST_EINSTELLUNG));
    if (!e) return null;
    const ids = [...new Set(e.fehlgriffe.map((f) => f.mappe))];
    const [lesbar, b] = await Promise.all([this.d.rechtepruefung.lesbare(z, ids), this.repo().bezuege(ids)]);
    const titel: Record<string, string> = {};
    for (const id of ids) if (lesbar.has(id) && b.has(id)) titel[id] = b.get(id)!.titel ?? '';
    // Fehlgriffe, die die Person nicht lesen darf (oder die es nicht mehr gibt), fallen aus der Liste – die Zahlen bleiben.
    return { ...e, fehlgriffe: e.fehlgriffe.filter((f) => f.mappe in titel), titel };
  }

  /** Ergebnis löschen (Werkbank). */
  async loesche(von: string): Promise<void> {
    await this.einst()?.schreibe(SELBSTTEST_EINSTELLUNG, null);
    log.info('Selbsttest der Erkennung: Ergebnis gelöscht', { von });
  }

  /**
   * Starten (#1675): `umfang` Stichprobe (STICHPROBE Mappen) oder alle. `ki` nur mit einem gewählten Paket für „Aus Dokument
   * ausfüllen“ – sonst Fehler 409. Ein Paket mit Netz bekommt auch dann nur etwas, wenn sein Datenabfluss bestätigt ist und
   * die Mappentypen für KI-Dienste zugelassen sind (dieselben Prüfungen wie bei neuer Post).
   */
  async starte(e: unknown, z: Zugriff | undefined, von: { id: string | null; email: string }): Promise<Auftrag> {
    const x = (e ?? {}) as { umfang?: unknown; ki?: unknown };
    const umfang: SelbsttestUmfang = x.umfang === 'alle' ? 'alle' : 'stichprobe';
    const mitKi = x.ki === true;
    if (mitKi) {
      const s = await this.rechner.standard();
      if (!s.paket) throw new Fachfehler(409, t('meldungen.erkennung.selbsttest-ki-ohne-paket'));
    }
    if (!this.einst()) throw new Fachfehler(409, t('meldungen.erkennung.selbsttest-ohne-einstellungen'));
    return this.auftraege().starte(
      'selbsttest',
      t('meldungen.erkennung.selbsttest-titel'),
      (fortschritt, signal) => this.lauf({ umfang, mitKi, z, von }, fortschritt, signal),
      [{ key: 'mappen', name: t('meldungen.erkennung.selbsttest-phase'), einheit: t('meldungen.erkennung.selbsttest-einheit') }],
      { abbrechbar: true },
    );
  }

  /** Welche Mappen: lesbar, Typ „kann aus Post angelegt werden“, mit mindestens einem Dokument. */
  private async bestand(z?: Zugriff): Promise<{ ids: string[]; typen: Map<string, Mappentyp> }> {
    const typen = new Map((await this.d.mappentypen.ausPostZiele(z)).map((x) => [x.id, x] as const));
    const kurz = (await this.repo().mappenKurz()).filter((m) => typen.has(m.typId));
    const lesbar = await this.d.rechtepruefung.lesbare(
      z,
      kurz.map((m) => m.id),
    );
    const ids = kurz.filter((m) => lesbar.has(m.id)).map((m) => m.id);
    const anzahl = await this.repo().zaehleDokumente(ids);
    return { ids: ids.filter((id) => (anzahl.get(id) ?? 0) > 0), typen };
  }

  private async lauf(
    o: { umfang: SelbsttestUmfang; mitKi: boolean; z?: Zugriff; von: { id: string | null; email: string } },
    fortschritt: Fortschritt,
    signal?: AbortSignal,
  ): Promise<SelbsttestErgebnis> {
    const start = Date.now();
    const { ids, typen } = await this.bestand(o.z);
    const auswahl = [...ids].sort((a, b) => reihe(a).localeCompare(reihe(b)));
    const liste = o.umfang === 'alle' ? auswahl : auswahl.slice(0, STICHPROBE);
    log.info('Selbsttest der Erkennung gestartet', { von: o.von.email, mappen: liste.length, umfang: o.umfang, ki: o.mitKi });
    const faelle: SelbsttestFall[] = [];
    let uebersprungen = 0;
    let abgebrochen = false;
    fortschritt(0, liste.length);
    for (let i = 0; i < liste.length; i++) {
      if (signal?.aborted) {
        abgebrochen = true;
        break;
      }
      const f = await this.pruefe(liste[i], typen, o).catch((x: Error) => {
        log.warn('Selbsttest: Mappe übersprungen', { grund: x.message.slice(0, 200) });
        return null;
      });
      if (f) faelle.push(f);
      else uebersprungen++;
      fortschritt(i + 1, liste.length);
    }
    const schwelle = await this.rechner.schwelle();
    const ergebnis = fasseZusammen(faelle, schwelle, {
      am: new Date().toISOString(),
      von: o.von.id,
      umfang: o.umfang,
      mitKi: o.mitKi,
      dauerMs: Date.now() - start,
      bestand: ids.length,
      uebersprungen,
      ...(abgebrochen ? { abgebrochen: true } : {}),
    });
    await this.einst()?.schreibe(SELBSTTEST_EINSTELLUNG, ergebnis);
    // Ins Protokoll nur Zahlen.
    log.info('Selbsttest der Erkennung fertig', {
      von: o.von.email,
      geprueft: ergebnis.geprueft,
      uebersprungen: ergebnis.uebersprungen,
      platz1: ergebnis.typ.platz1.richtig,
      sicherFalsch: ergebnis.typ.sicherFalsch,
      abgebrochen,
      ms: ergebnis.dauerMs,
    });
    return ergebnis;
  }

  /** Eine Mappe prüfen; null = übersprungen (kein Dokument mit Text). */
  private async pruefe(
    id: string,
    typen: ReadonlyMap<string, Mappentyp>,
    o: { mitKi: boolean; z?: Zugriff },
  ): Promise<SelbsttestFall | null> {
    const mappe = await this.repo().holeMappe(id);
    const typ = mappe ? typen.get(mappe.typId) : undefined;
    if (!mappe || !typ) return null;
    const doks = (await this.repo().listeDokumente(id)).filter((x) => !ohneErkennung(x)).slice(0, DOKS_MAX);
    const mitText: string[] = [];
    for (const x of doks) if ((await this.repo().volltext(x.id))?.trim()) mitText.push(x.id);
    if (!mitText.length) return null;
    const ohne = { id: mappe.id, typId: mappe.typId };
    const k = await this.rechner.klassifiziere({ dokumente: mitText }, o.z, { ohne, ohneNetz: !o.mitKi });
    const vorn = k.typen[0];
    const v = await this.rechner.fuerTyp(typ.id, { dokumente: mitText }, o.z, { ohne: mappe.id, eingebaut: !o.mitKi });
    const felder = fuellfelder(typ)
      .map((x) => x.feld)
      .filter((f) => !istLeer(mappe.werte[f.key]))
      .map((f) => {
        const s = v.vorschlaege[f.key];
        // Werte aus einer anderen Mappe (#1037) und „folgt aus“ (#886) stammen nicht aus dem Dokument – zählen nicht.
        return bewerteFeld(f, mappe.werte[f.key], s && !s.aus ? s : undefined);
      });
    return {
      mappe: mappe.id,
      typ: typ.id,
      bekommen: vorn?.typId ?? null,
      sicherheit: vorn?.sicherheit ?? 0,
      top3: k.typen.slice(0, 3).some((x) => x.typId === typ.id),
      weg: staerksterWeg(vorn) ?? null,
      felder,
    };
  }
}
