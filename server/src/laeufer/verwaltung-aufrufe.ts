/** Paket-Läufer, Seite des DMS (#1278 aus verwaltung.ts): Vektoren (#442), Antworten (#444), Erkennen (#511) – Aufrufe einer Schnittstelle. */
import { PaketlaeuferBasis } from './verwaltung-basis';
import { hatSchnittstelle, hatNetz, type Schnittstelle } from '../../../shared/src/pakete';
import { extern } from '../system/externmessung';
import { t } from '../sprache/sprache';
import { liesModell, liesVektor, SCHWELLE_STANDARD } from '../suche/vektoren';
import {
  NACHLAUF_JE_RUNDE,
  NACHLAUF_PAUSE_MS,
  log,
  type AktionsZugang,
  type Ergebnis,
  abbruch,
  LETZTE,
  bezugAus,
  erfasseNetz,
  merkeNetz,
} from './verwaltung-hilfen';
import type { BenutzerNetz } from './benutzer-netz';
import type { BenutzerLauf } from './benutzer-fragen';
import type { NetzEintrag } from './netz-protokoll';

/** Was `dms:vektor` rechnet (#1706): einen Suchbegriff bzw. eine Frage oder den Text eines Dokuments. */
export type VektorArt = 'suche' | 'dokument';

export abstract class PaketlaeuferAufrufe extends PaketlaeuferBasis {
  /* ---------- Vektoren (#442) ---------- */

  /** Pakete mit dem Recht dms:vektoren, die der Läufer geladen hat, nach Id. */
  private vektorPakete(): string[] {
    return this.pakete
      .filter((x) => hatSchnittstelle(x.laeufer, 'dms:vektoren') && !this.ladefehler.get(x.id))
      .map((x) => x.id)
      .sort((a, b) => a.localeCompare(b));
  }

  /**
   * Das Paket, das die Vektoren rechnen soll (#1707): das unter „Vektoren von“ gewählte, sofern geladen – sonst wie
   * vor #1707 das erste nach Id. Ohne Wahl ändert sich für bestehende Installationen nichts.
   */
  vektorZiel(): string | null {
    const alle = this.vektorPakete();
    const von = this.vektorWahl.von;
    return von && alle.includes(von) ? von : (alle[0] ?? null);
  }

  /**
   * Das Paket, mit dessen Vektoren die Suche und „Ähnliche Dokumente“ arbeiten (#442). Während eines Wechsels (#1707)
   * das bisherige, bis der Nachlauf des neuen den Bestand durch hat – sonst wirkte die Suche über Stunden nur auf die
   * schon gerechneten Dokumente.
   */
  vektorPaket(): string | null {
    const ziel = this.vektorZiel();
    const bisher = this.vektorWahl.bisher;
    return bisher && bisher !== ziel && this.vektorPakete().includes(bisher) ? bisher : ziel;
  }

  /**
   * „Vektoren von“ wählen (#1707, Werkbank). Das neue Paket rechnet den Bestand im Hintergrund nach; bis dahin bleibt
   * das bisherige für die Suche zuständig. Ein abgebrochener Wechsel (ein drittes Paket oder zurück) verwirft die
   * halb gerechneten Vektoren des verlassenen Ziels.
   */
  async waehleVektorPaket(paket: string): Promise<void> {
    if (!this.vektorPakete().includes(paket)) throw new Error(t('meldungen.verwaltung.vektor-paket-unbekannt'));
    const sucht = this.vektorPaket();
    const verlassen = this.vektorWahl.bisher ? this.vektorZiel() : null;
    this.vektorWahl = { von: paket, bisher: sucht && sucht !== paket ? sucht : null };
    await this.o.dienst.suche.setzeVektorWahl(this.vektorWahl);
    if (verlassen && verlassen !== paket && verlassen !== this.vektorWahl.bisher) {
      await this.o.dienst.suche.vektorenNeu(verlassen);
      this.nachlauf.delete(verlassen);
    }
    log.info('Vektoren: Paket gewählt', { paket, bisher: this.vektorWahl.bisher });
    this.nachlauf.delete(paket);
    this.suchvektoren.clear();
    void this.nachberechnen();
  }

  /** Der Nachlauf des neuen Pakets ist durch (#1707): ab jetzt sucht Ablago mit ihm; die Vektoren des bisherigen fallen weg. */
  private async vektorWechselFertig(ziel: string): Promise<void> {
    const alt = this.vektorWahl.bisher;
    if (!alt || alt === ziel || this.vektorWahl.von !== ziel) return;
    this.vektorWahl = { von: ziel, bisher: null };
    await this.o.dienst.suche.setzeVektorWahl(this.vektorWahl);
    const r = await this.o.dienst.suche.vektorenNeu(alt);
    this.nachlauf.delete(alt);
    this.suchvektoren.clear();
    log.info('Vektoren: Wechsel fertig, Vektoren des bisherigen Pakets entfernt', { paket: ziel, bisher: alt, entfernt: r.entfernt });
  }

  /**
   * Fragt das Paket nach dem Vektor eines Textes: Aktion „dms:vektor“ mit { text }; Antwort (Ergebnis) als JSON
   * { modell, vektor, schwelle? }. Leerer Text: nur das Modell. null = kein Paket, keine Antwort in ms, Fehler.
   */
  async vektorFuer(
    text: string,
    ms: number,
    art: VektorArt = 'suche',
    /** Zum Text eines Dokuments (#1712): derselbe ohne eigene Anschrift, Briefkopf und Fußzeile. */
    ohneKopf?: string,
  ): Promise<{ paket: string; modell: string; vektor: Float32Array; schwelle: number } | null> {
    // Die Suche fragt beim Tippen oft nach demselben Begriff: die letzten Antworten merken (je Art getrennt).
    const k = `${art}:${text.trim().toLowerCase()}`;
    const alt = this.suchvektoren.get(k);
    if (alt && alt.paket === this.vektorPaket()) return alt;
    const r = await this.vektorAnfrage(text, ms, art, ohneKopf);
    if (!r?.vektor) return null;
    const erg = { paket: r.paket, modell: r.modell, vektor: r.vektor, schwelle: r.schwelle };
    this.suchvektoren.set(k, erg);
    if (this.suchvektoren.size > 100) this.suchvektoren.delete(this.suchvektoren.keys().next().value!);
    return erg;
  }

  private async vektorAnfrage(
    text: string,
    ms: number,
    art?: VektorArt,
    ohneKopf?: string,
  ): Promise<{ paket: string; modell: string; vektor: Float32Array | null; schwelle: number } | null> {
    // Leerer Text fragt nur das Modell – das braucht der Nachlauf, und der gilt dem gewählten Paket (#1707).
    const paket = text ? this.vektorPaket() : this.vektorZiel();
    if (!paket || !this.laeuft()) return null;
    // Harte Grenze des Monatsbudgets (#565): ohne Vektor sucht die Suche wie ohne Paket.
    if (extern.pausiertBis(paket)) return null;
    const r = await this.rufe(
      paket,
      'aktion',
      // `art` (#1706): Suchbegriff oder Dokument – genauere Modelle rechnen beides unterschiedlich („query:“/„passage:“).
      // `textOhneKopf` (#1712): nur zum Text eines Dokuments; Pakete, die ihn kennen, rechnen damit.
      {
        aktion: 'dms:vektor',
        text: text.slice(0, 2000),
        ...(text && art ? { art } : {}),
        ...(art === 'dokument' && ohneKopf !== undefined ? { textOhneKopf: ohneKopf.slice(0, 2000) } : {}),
      },
      {
        ms,
        vorrang: true,
        funktion: 'vektoren',
        bezeichnung: text ? t('meldungen.verwaltung.vektor-eines-suchbegriffs') : t('meldungen.verwaltung.modell-abfragen'),
      },
    );
    if (!r.ok) return null;
    try {
      const j = JSON.parse(r.text) as { modell?: unknown; vektor?: unknown; schwelle?: unknown };
      const s = Number(j.schwelle);
      return {
        paket,
        modell: liesModell(j.modell),
        vektor: text ? liesVektor(j.vektor) : null,
        schwelle: Number.isFinite(s) && s > -1 && s < 1 ? s : SCHWELLE_STANDARD,
      };
    } catch (e) {
      this.notiere(paket, { stufe: 2, text: t('meldungen.verwaltung.antwort-auf-dms-vektor', { message: (e as Error).message }) });
      return null;
    }
  }

  /**
   * Nachberechnung im Hintergrund (#442): Dokumente mit Volltext ohne Vektor des aktuellen Modells bekommen
   * gedrosselt ein Ereignis „volltext.fertig“ – nur, wenn das Paket gerade nichts offen hat. So holt das Paket
   * den Bestand nach (nach der Installation, nach einem Modellwechsel, nach „Neu berechnen“).
   */
  async nachberechnen(): Promise<void> {
    const paket = this.vektorZiel();
    if (!paket || this.nachlaufLaeuft || !this.laeuft()) return;
    const p = this.pakete.find((x) => x.id === paket)!;
    if (!p.laeufer?.ereignisse.includes('volltext.fertig')) return;
    this.nachlaufLaeuft = true;
    try {
      let n = this.nachlauf.get(paket);
      if (!n) {
        const r = await this.vektorAnfrage('', 30_000);
        if (!r) return;
        await this.o.dienst.suche.merkeVektorModell(paket, r.modell);
        n = { modell: r.modell, nach: null, pauseBis: 0 };
        this.nachlauf.set(paket, n);
      }
      if (Date.now() < n.pauseBis) return;
      if (((await this.o.dienst.kern.repo.ereignisStand())[paket]?.offen ?? 0) > 0) return;
      const ids = await this.o.dienst.ereignisseDienst.vektorNachlauf(paket, n.modell, NACHLAUF_JE_RUNDE, n.nach);
      if (ids.length) n.nach = ids[ids.length - 1];
      else {
        n.nach = null;
        n.pauseBis = Date.now() + NACHLAUF_PAUSE_MS;
        // Ein vollständiger Durchgang, und das Paket hat nichts mehr offen: ein Wechsel (#1707) ist fertig.
        await this.vektorWechselFertig(paket);
      }
    } catch (e) {
      log.warn('Paket-Läufer: Nachberechnung der Vektoren unterbrochen', { paket, fehler: (e as Error).message });
    } finally {
      this.nachlaufLaeuft = false;
    }
  }

  /** „Neu berechnen“ (Werkbank): Vektoren weg, Nachberechnung sofort von vorn. */
  async vektorenNeu(): Promise<{ entfernt: number }> {
    const paket = this.vektorZiel();
    if (!paket) throw new Error('Es ist kein Paket mit dem Recht „dms:vektoren“ installiert.');
    const r = await this.o.dienst.suche.vektorenNeu(paket);
    this.nachlauf.delete(paket);
    void this.nachberechnen();
    return r;
  }

  /* ---------- Antworten (#444) und Erkennen (#511) ---------- */

  /** Geladene Pakete mit dms:klassifizieren (#939); vektoren: liefert auch die Vektoren (Ähnlichkeit). */
  klassifizierPakete(): Array<{ id: string; name: string; netz: boolean; vektoren: boolean }> {
    return this.pakete
      .filter((x) => hatSchnittstelle(x.laeufer, 'dms:klassifizieren') && this.ladefehler.has(x.id) && !this.ladefehler.get(x.id))
      .map((x) => ({ id: x.id, name: x.name, netz: hatNetz(x.laeufer), vektoren: hatSchnittstelle(x.laeufer, 'dms:vektoren') }));
  }

  /** Geladene Pakete mit dms:uebersetzen (#732). */
  uebersetzPakete(): Array<{ id: string; name: string; version: string; netz: boolean }> {
    return this.pakete
      .filter((x) => hatSchnittstelle(x.laeufer, 'dms:uebersetzen') && this.ladefehler.has(x.id) && !this.ladefehler.get(x.id))
      .map((x) => ({ id: x.id, name: x.name, version: x.version, netz: hatNetz(x.laeufer) }));
  }

  /** Das Paket mit dieser Schnittstelle (bei mehreren das erste nach Id), sobald der Läufer es fehlerfrei geladen hat. */
  paketMit(s: Schnittstelle): { id: string; name: string } | null {
    const p = this.pakete
      .filter((x) => hatSchnittstelle(x.laeufer, s) && this.ladefehler.has(x.id) && !this.ladefehler.get(x.id))
      .sort((a, b) => a.id.localeCompare(b.id))[0];
    return p ? { id: p.id, name: p.name } : null;
  }

  /**
   * Ruft eine Schnittstelle eines Pakets auf (Aktion `dms:antworten`, `dms:erkennen`, `dms:klassifizieren` bzw. `dms:uebersetzen`): Eingang als JSON, Teile
   * der Antwort an `teil`, Ergebnis als Text. Ohne Inhalt in der Werkbank. Wirft mit verständlicher Meldung.
   */
  async schnittstelle(
    paket: string,
    aktion: string,
    eingang: Record<string, unknown>,
    opt: { bezeichnung: string; teil?: (text: string) => void; ms?: number },
  ): Promise<{ text: string; ms: number }> {
    if (this.o.pausiert?.()) throw new Error('Während der Wartung laufen keine Pakete.');
    if (!this.laeuft()) throw new Error('Der Paket-Läufer läuft gerade nicht.');
    // Monatsbudget mit harter Grenze (#565): kostenpflichtige KI-Funktionen pausieren bis zum Monatsanfang.
    await extern.pruefePause(paket);
    const r = await this.rufe(
      paket,
      'aktion',
      { ...eingang, aktion },
      {
        vorrang: true,
        ohneInhalt: true,
        bezeichnung: opt.bezeichnung,
        funktion: aktion.replace(/^dms:/, ''),
        ...(opt.teil ? { teil: opt.teil } : {}),
        ...(opt.ms ? { ms: opt.ms } : {}),
      },
    );
    if (!r.ok) throw new Error(r.fehler ?? 'Das Paket hat nicht geantwortet.');
    return { text: r.text, ms: r.ms };
  }

  /**
   * Paket-Aktion (#1039): Fragen aus diesem Aufruf gehen an den eingeschränkten Zugriff, nicht ans Dienstkonto; im
   * Aufruf für einen Benutzer (#2165) zuerst an dessen Termine und Aufgaben.
   */
  private merkeZugang(nr: number, paket: string, opt: { zugang?: Omit<AktionsZugang, 'paket'>; jeBenutzer?: Omit<BenutzerLauf, 'paket'> }) {
    if (opt.zugang) this.zugaenge.set(nr, { paket, ...opt.zugang });
    if (opt.jeBenutzer) this.benutzerLaeufe.set(nr, { paket, ...opt.jeBenutzer });
  }

  /** Einen Aufruf ausführen und auf das Ergebnis warten. ms: eigene, kürzere Wartezeit; vorrang: vor die Warteschlange. */
  protected async rufe(
    paket: string,
    art: 'ereignis' | 'aktion',
    eingang: Record<string, unknown>,
    opt: {
      ms?: number;
      vorrang?: boolean;
      bezeichnung?: string;
      teil?: (text: string) => void;
      ohneInhalt?: boolean;
      zugang?: Omit<AktionsZugang, 'paket'>;
      funktion?: string;
      ohneVerlauf?: boolean;
      benutzer?: BenutzerNetz;
      jeBenutzer?: Omit<BenutzerLauf, 'paket'>;
    } = {},
  ): Promise<Ergebnis> {
    if (!this.kind || !this.bereit) return abbruch(t('meldungen.verwaltung.der-paket-laeufer-laeuft'), true);
    const p = this.pakete.find((x) => x.id === paket);
    if (!p) throw new Error('Dieses Paket hat keinen Code.');
    const nr = this.nr++;
    this.merkeZugang(nr, paket, opt);
    const json = JSON.stringify({
      ...eingang,
      paket: { id: p.id, version: p.version },
      einstellungen: eingang.einstellungen ?? (await this.o.einstellungen(paket).catch(() => ({}))),
    });
    // Eigene Zeitgrenze über der des Läufers: Antwortet der Läufer gar nicht mehr, hängt hier nichts.
    const r = await new Promise<Ergebnis>((ok) => {
      const uhr = setTimeout(
        () => {
          if (this.aufrufe.delete(nr))
            ok(
              abbruch(
                opt.ms
                  ? t('meldungen.verwaltung.keine-antwort-innerhalb-von', { ms: opt.ms })
                  : t('meldungen.verwaltung.der-paket-laeufer-hat'),
              ),
            );
        },
        opt.ms ?? this.grenzen.sekunden * 1000 + 15_000,
      );
      uhr.unref?.();
      this.aufrufe.set(nr, {
        ok: (x) => {
          clearTimeout(uhr);
          ok(x);
        },
        ...(opt.teil ? { teil: opt.teil } : {}),
      });
      this.sende({
        art: 'aufruf',
        nr,
        paket,
        eingang: { art, json },
        ...(opt.vorrang ? { vorrang: true } : {}),
        ...(opt.benutzer ? { benutzer: opt.benutzer } : {}),
      });
    }).finally(() => {
      this.zugaenge.delete(nr);
      this.benutzerLaeufe.delete(nr);
    });
    const schreibfehler = this.nimmSchreibfehler(nr);
    const s = this.standVon(paket);
    s.aufrufe++;
    if (!r.ok) s.fehlgeschlagen++;
    s.letzterAufruf = new Date().toISOString();
    s.dauerMs = r.ms;
    s.speicherMB = r.speicherMB;
    // Das Ergebnis kann lang sein (Vektor als JSON, #442): in der Werkbank nur der Anfang.
    // ohneInhalt (#444): Fragen und Antworten stehen nirgends – in der Werkbank nur Länge bzw. Fehler.
    const anzeige = opt.ohneInhalt && r.ok ? `${r.text.length} Zeichen` : r.ok ? r.text : (r.fehler ?? '');
    s.letzte.push({
      zeit: s.letzterAufruf,
      art: opt.bezeichnung ?? (art === 'aktion' ? `Aktion ${String(eingang.aktion)}` : String(eingang.art)),
      ok: r.ok,
      text: anzeige.slice(0, 300),
    });
    if (s.letzte.length > LETZTE) s.letzte.splice(0, s.letzte.length - LETZTE);
    if (!r.ok) log.warn(`Paket ${paket}: Aufruf fehlgeschlagen`, { paket, art, fehler: r.fehler, ms: r.ms });
    erfasseNetz(
      p,
      {
        ereignis: art === 'ereignis',
        funktion: opt.funktion,
        art: String(eingang.art),
        meldung: r.ok ? null : r.fehler,
        bezug: bezugAus(eingang.json),
      },
      r.messung,
    );
    this.verlauf(paket, art, eingang, { ...opt, schreibfehler }, r);
    // Netzaufrufe (#807): ins Protokoll des Pakets und eine Zeile mit der Summe ins Systemprotokoll – Hosts und Bytes, nie Inhalte.
    if (r.netz?.length) {
      merkeNetz(s.protokoll, r.netz);
      const summe = (f: (x: NetzEintrag) => number) => r.netz!.reduce((a, x) => a + f(x), 0);
      log.info(`Paket ${paket}: Netzaufrufe`, {
        paket,
        aufruf: opt.bezeichnung ?? (art === 'aktion' ? `Aktion ${String(eingang.aktion)}` : String(eingang.art)),
        anfragen: summe((x) => (x.abgelehnt ? 0 : x.anzahl)),
        abgelehnt: summe((x) => (x.abgelehnt ? x.anzahl : 0)),
        hosts: [...new Set(r.netz.map((x) => x.host))].join(', '),
        hin: summe((x) => x.hin),
        zurueck: summe((x) => x.zurueck),
      });
    }
    return r;
  }
}
