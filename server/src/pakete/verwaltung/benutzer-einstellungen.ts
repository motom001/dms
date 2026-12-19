/**
 * Einstellungen je Benutzer (#2163, Konzept docs/konzept/529-kalender-caldav-paket.md, Abschnitt 4.1).
 *
 * - Ein Paket beschreibt sie unter `code.benutzereinstellungen`; jeder Benutzer trägt seine Werte in Mein Konto →
 *   Schnittstellen selbst ein. Nur er sieht und ändert sie – nicht der Admin, nicht andere Benutzer.
 * - Gespeichert je Paket unter einem Schlüssel der Einstellungen (`paketbenutzer:<paket>`, Benutzer-Id → Werte), also
 *   in der Sicherung und beim Schlüsselwechsel dabei. Geheimnisse wie bei den Paket-Einstellungen einzeln verschlüsselt.
 * - Wer das Paket nutzen darf, legt der Admin fest (`paketnutzung:<paket>`): Vorgabe alle Benutzer, sonst Rollen.
 * - Das Paket bekommt bei einem Aufruf für einen Benutzer nur dessen Werte und `benutzer: { id, sprache, zeitzone }`.
 */
import {
  adressHost,
  benutzereinstellungenInSprache,
  HEIMNETZ_MAX,
  pruefeBenutzerAdresse,
  benutzerSchluessel,
  darfNutzen,
  nutzungSchluessel,
  type BenutzerNutzungStand,
  type BenutzerPaket,
  type BenutzerStand,
  type BenutzerWerte,
  type BenutzerWerteJePaket,
  type Benutzereinstellungen,
  type PaketNutzung,
} from '../../../../shared/src/benutzereinstellungen';
import {
  abschnittsfelder,
  adressfelder,
  EINTRAG_ID,
  fehlendePflicht,
  listen,
  pruefeWerte,
  type EinstellungFeld,
  type Einstellungsbeschreibung,
  type GeheimStand,
  vorgaben,
} from '../../../../shared/src/paketeinstellungen';
import type { InstalliertesPaket } from '../../../../shared/src/pakete';
import { zeitzone } from '../../../../shared/src/region';
import type { Dienst } from '../../dienst/dienst';
import { Fachfehler } from '../../grundlagen/fehler';
import { t } from '../../sprache/sprache';
import { AKTION_MS, log, type AufrufBenutzer, type PaketOptionen } from './optionen';
import { AUFRAEUMEN, jeBenutzerAuftrag } from './je-benutzer-auftraege';

/** Beiseitegelegte Werte getrennter Benutzer bis zum Aufräumen (#2166) – mit `paketbenutzer:` vorn, also beim Schlüsselwechsel dabei. */
const aufraeumSchluessel = (paket: string) => `${benutzerSchluessel(paket)}:aufraeumen`;

/** Wer gerade handelt: der angemeldete Benutzer mit seinen Rollen (Ids der Rollen-Mappen). */
export interface BenutzerImPaket {
  id: string;
  email: string;
  sprache?: string | null;
  rollen: readonly string[];
}

/** Höchstens so oft wird ein gleichzeitig geänderter Schlüssel neu versucht. */
const TAUSCH_VERSUCHE = 5;

export class PaketBenutzer {
  constructor(
    private readonly d: Pick<Dienst, 'kern' | 'verschluesselePaketGeheimnis' | 'entschluessele'>,
    private readonly o: Pick<PaketOptionen, 'laeufer' | 'ablagoAdresse'>,
  ) {}

  /** Nach dem Speichern eines Benutzers (#2166, Abgleich vormerken); setzt der Abgleich. */
  gespeichert?: (paket: string, benutzer: string) => Promise<void>;
  /** Aufräumen beim Anbieter beauftragen (#2166); setzt der Abgleich. Ohne: Werte beim Trennen gleich weg. */
  aufraeumen?: (paket: string, benutzer: string, grund: string) => Promise<void>;
  /** Wer das Paket nutzen darf, hat sich geändert (#2166): Wer nicht mehr darf, wird getrennt; setzt der Abgleich. */
  nutzungGeaendert?: (paket: string) => Promise<void>;

  /** Installierte Pakete mit Einstellungen je Benutzer. */
  private async pakete(): Promise<Array<{ p: InstalliertesPaket; e: Benutzereinstellungen }>> {
    return (await this.d.kern.repo.listePakete()).flatMap((p) =>
      p.laeufer?.benutzereinstellungen ? [{ p, e: p.laeufer.benutzereinstellungen }] : [],
    );
  }

  private async paket(id: string) {
    const x = (await this.pakete()).find((y) => y.p.id === id);
    if (!x) throw new Fachfehler(404, t('pakete.jebenutzer.fehler.kein-paket'));
    return x;
  }

  private async alle(paket: string, k = benutzerSchluessel(paket)): Promise<BenutzerWerteJePaket> {
    const v = await this.d.kern.einstellungen?.lies(k);
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as BenutzerWerteJePaket) : {};
  }

  /**
   * Werte aller Benutzer eines Pakets ändern. Mehrere Personen können gleichzeitig speichern: mit `tausche` (nur, wenn
   * noch der gelesene Stand drinsteht), sonst neu lesen und noch einmal.
   */
  private async aendere(paket: string, f: (alle: BenutzerWerteJePaket) => BenutzerWerteJePaket, k = benutzerSchluessel(paket)) {
    const e = this.d.kern.einstellungen;
    if (!e) throw new Fachfehler(404, t('meldungen.dienst.einstellungen-sind-nicht'));
    for (let i = 0; i < TAUSCH_VERSUCHE; i++) {
      const roh = (await e.lies(k)) ?? null;
      const alt = typeof roh === 'object' && roh && !Array.isArray(roh) ? (roh as BenutzerWerteJePaket) : {};
      const neu = f(structuredClone(alt));
      // Der letzte Benutzer geht: löschen (die Spalte kennt kein null zum Tauschen). Speichert gleichzeitig jemand
      // Neues, legt sein nächstes Speichern den Eintrag wieder an.
      if (!Object.keys(neu).length) return e.schreibe(k, null);
      if (!e.tausche) return e.schreibe(k, neu);
      if (await e.tausche(k, roh, neu)) return;
    }
    throw new Fachfehler(409, t('pakete.jebenutzer.fehler.gleichzeitig'));
  }

  async nutzung(paket: string): Promise<PaketNutzung> {
    const v = (await this.d.kern.einstellungen?.lies(nutzungSchluessel(paket))) as PaketNutzung | null;
    return {
      rollen: Array.isArray(v?.rollen) ? v.rollen.map(String) : null,
      heimnetz: Array.isArray(v?.heimnetz) ? v.heimnetz.map(String) : [],
    };
  }

  private async pruefeNutzung(paket: string, ich: BenutzerImPaket) {
    if (!darfNutzen(await this.nutzung(paket), ich.rollen)) throw new Fachfehler(403, t('pakete.jebenutzer.fehler.nicht-erlaubt'));
  }

  /** Geheimnisse nie ausgeben – nur, ob einer gesetzt ist. */
  private maskiere(b: Einstellungsbeschreibung, werte: Record<string, unknown>): Record<string, unknown> {
    const m = (f: EinstellungFeld, v: unknown): unknown =>
      f.typ === 'geheim' ? ({ gesetzt: typeof v === 'string' && v !== '' } satisfies GeheimStand) : v;
    const erg: Record<string, unknown> = {};
    for (const f of abschnittsfelder(b)) erg[f.schluessel] = m(f, werte[f.schluessel]);
    for (const l of listen(b))
      erg[l.schluessel] = (Array.isArray(werte[l.schluessel]) ? (werte[l.schluessel] as Record<string, unknown>[]) : []).map((e) =>
        Object.fromEntries([[EINTRAG_ID, e[EINTRAG_ID]], ...l.felder.map((f) => [f.schluessel, m(f, e[f.schluessel])])]),
      );
    return erg;
  }

  private stand(x: { p: InstalliertesPaket; e: Benutzereinstellungen }, w: BenutzerWerte | undefined, spr?: string | null): BenutzerPaket {
    const e = benutzereinstellungenInSprache(x.e, spr ?? undefined);
    // Noch nicht verbunden: das Formular zeigt die Vorgaben des Pakets.
    const werte = w?.werte ?? vorgaben(x.e.beschreibung);
    return {
      paket: { id: x.p.id, name: x.p.name },
      bereich: e.bereich,
      beschreibung: e.beschreibung,
      werte: this.maskiere(x.e.beschreibung, werte),
      fehlend: fehlendePflicht(x.e.beschreibung, werte),
      verbunden: !!w,
      stand: w?.stand ?? null,
      laeufer: !!this.o.laeufer,
    };
  }

  /** Mein Konto → Schnittstellen: die Pakete, die dieser Benutzer nutzen darf, mit seinen Werten. */
  async meine(ich: BenutzerImPaket): Promise<BenutzerPaket[]> {
    const erg: BenutzerPaket[] = [];
    for (const x of await this.pakete()) {
      if (!darfNutzen(await this.nutzung(x.p.id), ich.rollen)) continue;
      erg.push(this.stand(x, (await this.alle(x.p.id))[ich.id], ich.sprache));
    }
    return erg;
  }

  async mein(ich: BenutzerImPaket, paket: string): Promise<BenutzerPaket> {
    const x = await this.paket(paket);
    await this.pruefeNutzung(paket, ich);
    return this.stand(x, (await this.alle(paket))[ich.id], ich.sprache);
  }

  /** Speichern: prüfen wie Paket-Einstellungen, Geheimnisse verschlüsseln, Protokoll nur mit Feldnamen, nie Werten. */
  async speichere(ich: BenutzerImPaket, paket: string, eingabe: unknown): Promise<BenutzerPaket> {
    const x = await this.paket(paket);
    await this.pruefeNutzung(paket, ich);
    const b = x.e.beschreibung;
    const alt = (await this.alle(paket))[ich.id]?.werte ?? {};
    const r = pruefeWerte(b, (eingabe as { werte?: unknown } | null)?.werte ?? eingabe, {
      typen: [],
      benutzer: [],
      rollen: [],
      sichten: [],
      typVon: () => null,
    });
    // Benutzer-Adresse (#2164): nur https, nicht ins Heimnetz – außer der Admin hat den Host freigegeben.
    const heimnetz = (await this.nutzung(paket)).heimnetz ?? [];
    for (const f of adressfelder(b)) {
      const v = r.werte[f.schluessel];
      const falsch = typeof v === 'string' && v ? pruefeBenutzerAdresse(v, heimnetz) : null;
      if (falsch) r.fehler[f.schluessel] = falsch;
    }
    const geheim = (f: EinstellungFeld, v: unknown, altWert: unknown, pfad: string) => {
      if (f.typ !== 'geheim') return v;
      const w =
        v && typeof v === 'object'
          ? typeof altWert === 'string' && altWert
            ? altWert
            : null
          : typeof v === 'string' && v
            ? this.d.verschluesselePaketGeheimnis(v)
            : null;
      if (f.pflicht && !w) r.fehler[pfad] = t('pakete.jebenutzer.fehler.pflicht');
      return w;
    };
    for (const f of abschnittsfelder(b)) r.werte[f.schluessel] = geheim(f, r.werte[f.schluessel], alt[f.schluessel], f.schluessel);
    for (const l of listen(b)) {
      const alte = Array.isArray(alt[l.schluessel]) ? (alt[l.schluessel] as Record<string, unknown>[]) : [];
      (r.werte[l.schluessel] as Record<string, unknown>[]).forEach((e, i) => {
        const vorher = alte.find((y) => y[EINTRAG_ID] === e[EINTRAG_ID]);
        for (const f of l.felder)
          e[f.schluessel] = geheim(f, e[f.schluessel], vorher?.[f.schluessel], `${l.schluessel}.${i + 1}.${f.schluessel}`);
      });
    }
    if (Object.keys(r.fehler).length)
      throw new Fachfehler(422, t('meldungen.pakete.bitte-die-markierten-einstellungen'), {
        felderFehler: r.fehler,
        gruende: Object.values(r.fehler),
      });
    const geaendert = Object.keys(r.werte).filter((k) => JSON.stringify(r.werte[k]) !== JSON.stringify(alt[k]));
    const jetzt = new Date().toISOString();
    // Gespeichert heißt auch: Abgleiche ruhen nicht mehr (#2166).
    const stand = (s?: BenutzerStand | null) => (s ? { zeit: s.zeit, ok: s.ok, text: s.text } : null);
    await this.aendere(paket, (a) => ({ ...a, [ich.id]: { werte: r.werte, geaendert: jetzt, stand: stand(a[ich.id]?.stand) } }));
    // Abgleich vormerken (#2166): etwa der Kalender mit der neuen Adresse.
    await this.gespeichert?.(paket, ich.id);
    if (geaendert.length)
      log.info(`Einstellungen je Benutzer von Paket ${x.p.name} geändert (Felder ${geaendert.join(', ')})`, {
        von: ich.email,
        paket,
        felder: geaendert,
      });
    return this.mein(ich, paket);
  }

  /** Trennen in Mein Konto: Werte weg; räumt das Paket beim Anbieter auf (#2166), erst danach auch die Zugangsdaten. */
  async trenne(ich: BenutzerImPaket, paket: string): Promise<BenutzerPaket> {
    const x = await this.paket(paket);
    if (await this.trennen(paket, ich.id, 'getrennt'))
      log.info(`Paket ${x.p.name}: Benutzer hat die Verbindung getrennt`, { von: ich.email, paket });
    return this.stand(x, undefined, ich.sprache);
  }

  /**
   * Einen Benutzer von einem Paket trennen (#2166): Trennen, deaktiviert, gelöscht, darf das Paket nicht mehr nutzen. Hat
   * das Paket `kalender.aufraeumen` abonniert, wandern seine Werte samt Zugangsdaten nach `…:aufraeumen` und das Paket
   * bekommt den Auftrag; weg sind sie erst nach dem Aufräumen (oder dem letzten Versuch). Sonst gleich weg. false = war
   * nicht verbunden.
   */
  async trennen(paket: string, benutzer: string, grund: string): Promise<boolean> {
    const w = (await this.alle(paket))[benutzer];
    if (!w) return false;
    const p = (await this.pakete()).find((y) => y.p.id === paket)?.p;
    const aufraeumen = jeBenutzerAuftrag(p, AUFRAEUMEN) ? this.aufraeumen : undefined;
    if (aufraeumen) await this.aendere(paket, (a) => ({ ...a, [benutzer]: { ...w, stand: null } }), aufraeumSchluessel(paket));
    await this.aendere(paket, (a) => {
      delete a[benutzer];
      return a;
    });
    if (aufraeumen) await aufraeumen(paket, benutzer, grund);
    return true;
  }

  /**
   * Aufruf zum Aufräumen (#2166): die Werte, die beim Trennen beiseitegelegt wurden – Netz nur zur damaligen Adresse,
   * nie mit Titeln. null = nichts (mehr) aufzuräumen.
   */
  async aufrufZumAufraeumen(
    paket: string,
    benutzer: { id: string; sprache?: string | null },
  ): Promise<{ einstellungen: Record<string, unknown>; benutzer: AufrufBenutzer } | null> {
    const x = (await this.pakete()).find((y) => y.p.id === paket);
    const einstellungen = x ? await this.fuerPaket(paket, benutzer.id, aufraeumSchluessel(paket)) : null;
    if (!x || !einstellungen) return null;
    const adresse = adressfelder(x.e.beschreibung)
      .map((f) => einstellungen[f.schluessel])
      .find((v): v is string => typeof v === 'string' && !!v);
    const host = adressHost(adresse);
    const heimnetz = !!host && ((await this.nutzung(paket)).heimnetz ?? []).includes(host);
    return {
      einstellungen,
      benutzer: {
        id: benutzer.id,
        sprache: benutzer.sprache ?? null,
        zeitzone: zeitzone(),
        ablago: this.ablagoAdresse(),
        netz: { adresse: adresse ?? null, heimnetz },
        titel: false,
      },
    };
  }

  /** Aufgeräumt oder aufgegeben (#2166): beiseitegelegte Werte samt Zugangsdaten weg. false = gab es nicht (mehr). */
  async aufgeraeumt(paket: string, benutzer: string): Promise<boolean> {
    if (!(await this.alle(paket, aufraeumSchluessel(paket)))[benutzer]) return false;
    await this.aendere(
      paket,
      (a) => {
        delete a[benutzer];
        return a;
      },
      aufraeumSchluessel(paket),
    );
    return true;
  }

  /** Wie viele Benutzer verbunden sind oder auf das Aufräumen warten – vor dem Entfernen des Pakets (#2166). */
  async offene(paket: string): Promise<{ verbunden: string[]; aufraeumen: string[] }> {
    return { verbunden: Object.keys(await this.alle(paket)), aufraeumen: Object.keys(await this.alle(paket, aufraeumSchluessel(paket))) };
  }

  /** Werte im Klartext für das Paket, für genau einen Benutzer; null = nicht verbunden. Nie über die API. */
  async fuerPaket(paket: string, benutzer: string, k = benutzerSchluessel(paket)): Promise<Record<string, unknown> | null> {
    const x = (await this.pakete()).find((y) => y.p.id === paket);
    const w = x ? (await this.alle(paket, k))[benutzer] : undefined;
    if (!x || !w) return null;
    const b = x.e.beschreibung;
    const v = structuredClone(w.werte);
    const klar = (f: EinstellungFeld, s: unknown) => (f.typ === 'geheim' && typeof s === 'string' ? this.d.entschluessele(s) : s);
    for (const f of abschnittsfelder(b)) v[f.schluessel] = klar(f, v[f.schluessel]);
    for (const l of listen(b))
      for (const e of Array.isArray(v[l.schluessel]) ? (v[l.schluessel] as Record<string, unknown>[]) : [])
        for (const f of l.felder) e[f.schluessel] = klar(f, e[f.schluessel]);
    return v;
  }

  /**
   * Was ein Aufruf für diesen Benutzer mitbekommt (#2163–#2166): seine Werte im Klartext, Netz nur zu seiner Adresse
   * (#2164; ins Heimnetz nur ein vom Admin freigegebener Host) und ob Titel mitgehen (#2165). null = nicht verbunden,
   * nicht vollständig oder nicht (mehr) berechtigt.
   */
  async aufrufFuer(
    paket: string,
    ich: BenutzerImPaket,
  ): Promise<{ einstellungen: Record<string, unknown>; benutzer: AufrufBenutzer } | null> {
    const x = (await this.pakete()).find((y) => y.p.id === paket);
    const w = x && (await this.alle(paket))[ich.id];
    const nutzung = await this.nutzung(paket);
    if (!x || !w || fehlendePflicht(x.e.beschreibung, w.werte).length || !darfNutzen(nutzung, ich.rollen)) return null;
    const einstellungen = (await this.fuerPaket(paket, ich.id)) ?? {};
    const adresse = adressfelder(x.e.beschreibung)
      .map((f) => einstellungen[f.schluessel])
      .find((v): v is string => typeof v === 'string' && !!v);
    const host = adressHost(adresse);
    const heimnetz = !!host && (nutzung.heimnetz ?? []).includes(host);
    // Titel und Mappennamen gehen nur mit, wenn die Person es im Feld `titelFeld` erlaubt hat (#2165).
    const titel = !!x.e.titelFeld && einstellungen[x.e.titelFeld] === true;
    return {
      einstellungen,
      benutzer: {
        id: ich.id,
        sprache: ich.sprache ?? null,
        zeitzone: zeitzone(),
        ablago: this.ablagoAdresse(),
        netz: { adresse: adresse ?? null, heimnetz },
        titel,
      },
    };
  }

  /** Gepflegte Adresse für Links (#2166), ohne Schrägstrich am Ende; null, wenn keine gepflegt ist. */
  private ablagoAdresse(): string | null {
    return this.o.ablagoAdresse?.().replace(/\/+$/, '') || null;
  }

  /** Wer bei diesem Paket verbunden ist (Werte gespeichert) – Ids, ohne Prüfung der Rollen. */
  async verbundene(paket: string): Promise<string[]> {
    return Object.keys(await this.alle(paket));
  }

  /** Stand nach einem Aufruf für diesen Benutzer merken (Mein Konto, Werkbank); liefert, ob Abgleiche vorher ruhten. */
  async merkeStand(paket: string, benutzer: string, s: Omit<BenutzerStand, 'zeit'>): Promise<boolean> {
    const vorher = await this.ruht(paket, benutzer);
    const stand: BenutzerStand = {
      zeit: new Date().toISOString(),
      ok: s.ok,
      text: String(s.text).slice(0, 500),
      ...(s.ruht ? { ruht: true } : {}),
    };
    await this.aendere(paket, (a) => (a[benutzer] ? { ...a, [benutzer]: { ...a[benutzer], stand } } : a));
    return vorher;
  }

  /** Ruhen die Abgleiche für diesen Benutzer (#2166), bis er seine Einstellungen speichert? */
  async ruht(paket: string, benutzer: string): Promise<boolean> {
    return (await this.alle(paket))[benutzer]?.stand?.ruht === true;
  }

  /**
   * Aktion des Pakets für diesen Benutzer (z. B. „Verbindung prüfen“): mit seinen Werten, ohne Zugriff auf die Ablage,
   * mit Zeitgrenze. Das Ergebnis steht danach als Stand am Benutzer.
   */
  async aktion(ich: BenutzerImPaket, paket: string, schluessel: string): Promise<{ ok: boolean; text: string; stand: BenutzerPaket }> {
    const x = await this.paket(paket);
    await this.pruefeNutzung(paket, ich);
    const a = x.e.beschreibung.aktionen.find((y) => y.schluessel === schluessel);
    if (!a) throw new Fachfehler(404, t('meldungen.pakete.diese-aktion-gibt-es'));
    const w = (await this.alle(paket))[ich.id];
    const fehlend = fehlendePflicht(x.e.beschreibung, w?.werte ?? {});
    if (!w || fehlend.length) throw new Fachfehler(422, t('meldungen.pakete.einstellungen-noetig', { fehlend: fehlend.join(', ') }));
    const laeufer = this.o.laeufer;
    if (!laeufer?.benutzerAktion) throw new Fachfehler(409, t('meldungen.pakete.pakete-mit-code-laufen'));
    log.info(`Aktion „${a.name}“ von Paket ${x.p.name} für einen Benutzer`, { von: ich.email, paket, aktion: schluessel });
    const { einstellungen, benutzer } = (await this.aufrufFuer(paket, ich))!;
    let uhr: ReturnType<typeof setTimeout> | undefined;
    let erg: { ok: boolean; text: string };
    try {
      const text = await Promise.race([
        laeufer.benutzerAktion(paket, schluessel, einstellungen, benutzer),
        new Promise<never>((_, nein) => {
          uhr = setTimeout(() => nein(new Error(t('pakete.jebenutzer.fehler.zeit', { s: AKTION_MS / 1000 }))), AKTION_MS);
        }),
      ]);
      erg = { ok: true, text: String(text).slice(0, 2000) };
    } catch (e) {
      erg = { ok: false, text: (e as Error).message };
    } finally {
      clearTimeout(uhr);
    }
    await this.merkeStand(paket, ich.id, erg);
    return { ...erg, stand: await this.mein(ich, paket) };
  }

  /** Werkbank: wer das Paket nutzen darf und wer verbunden ist – Namen und Stand, nie Werte. */
  async werkbank(paket: string, namen: (ids: string[]) => Promise<Map<string, string>>): Promise<BenutzerNutzungStand> {
    const x = await this.paket(paket);
    const alle = await this.alle(paket);
    const n = await namen(Object.keys(alle));
    const nutzung = await this.nutzung(paket);
    const felder = adressfelder(x.e.beschreibung);
    return {
      bereich: x.e.bereich,
      adresse: felder.length > 0,
      rollen: nutzung.rollen,
      heimnetz: nutzung.heimnetz ?? [],
      verbunden: Object.entries(alle)
        .map(([benutzer, w]) => ({
          benutzer,
          name: n.get(benutzer) ?? '',
          geaendert: w.geaendert,
          stand: w.stand ?? null,
          host: felder.map((f) => adressHost(w.werte[f.schluessel])).find(Boolean) ?? null,
        }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    };
  }

  /**
   * Werkbank: wer das Paket nutzen darf (rollen null = alle Benutzer) und welche Hosts im Heimnetz Benutzer als Adresse
   * eintragen dürfen (#2164; fehlt heimnetz, bleibt die Liste).
   */
  async setzeNutzung(
    paket: string,
    eingabe: { rollen?: unknown; heimnetz?: unknown },
    von: { email: string | null },
    rollenIds: readonly string[],
  ): Promise<PaketNutzung> {
    const x = await this.paket(paket);
    const rollen = eingabe.rollen ?? null;
    let r: string[] | null = null;
    if (Array.isArray(rollen)) {
      r = [...new Set(rollen.map(String))];
      const unbekannt = r.filter((id) => !rollenIds.includes(id));
      if (unbekannt.length) throw new Fachfehler(422, t('pakete.jebenutzer.fehler.rolle'));
    } else if (rollen !== null) throw new Fachfehler(422, t('pakete.jebenutzer.fehler.rolle'));
    const alt = await this.nutzung(paket);
    const heimnetz = eingabe.heimnetz === undefined ? (alt.heimnetz ?? []) : heimnetzHosts(eingabe.heimnetz);
    await this.d.kern.einstellungen?.schreibe(
      nutzungSchluessel(paket),
      r || heimnetz.length ? { rollen: r, ...(heimnetz.length ? { heimnetz } : {}) } : null,
    );
    log.info(`Paket ${x.p.name}: nutzen dürfen ${r ? `die Rollen ${r.join(', ')}` : 'alle Benutzer'}`, { von: von.email, paket });
    await this.nutzungGeaendert?.(paket);
    const neu = heimnetz.filter((h) => !(alt.heimnetz ?? []).includes(h));
    if (neu.length)
      log.warn(`Paket ${x.p.name}: Adressen im Heimnetz für Benutzer freigegeben (${neu.join(', ')})`, {
        von: von.email,
        paket,
        hosts: neu,
      });
    return { rollen: r, heimnetz };
  }

  /** Eine Person ist gelöscht: von allen Paketen trennen (mit Aufräumen beim Anbieter, #2166). */
  async benutzerGeloescht(id: string) {
    for (const { p } of await this.pakete()) await this.trennen(p.id, id, 'geloescht');
  }

  /** Ein Paket ist entfernt: Werte aller Benutzer und die Nutzung weg. */
  async paketEntfernt(paket: string) {
    await this.d.kern.einstellungen?.schreibe(benutzerSchluessel(paket), null);
    await this.d.kern.einstellungen?.schreibe(aufraeumSchluessel(paket), null);
    await this.d.kern.einstellungen?.schreibe(nutzungSchluessel(paket), null);
  }
}

/** Hosts fürs Heimnetz (#2164): nur Namen und IP-Adressen ohne Schema, Port oder Pfad, klein, ohne Doppelte. */
function heimnetzHosts(v: unknown): string[] {
  if (!Array.isArray(v) || v.length > HEIMNETZ_MAX) throw new Fachfehler(422, t('pakete.jebenutzer.fehler.heimnetz'));
  const hosts = [
    ...new Set(
      v
        .map((h) =>
          String(h)
            .trim()
            .toLowerCase()
            .replace(/^\[|\]$/g, ''),
        )
        .filter(Boolean),
    ),
  ];
  for (const h of hosts)
    if (h.length > 253 || !/^[a-z0-9.:-]+$/.test(h) || adressHost(`https://${h.includes(':') ? `[${h}]` : h}/`) === null)
      throw new Fachfehler(422, t('pakete.jebenutzer.fehler.heimnetz'));
  return hosts;
}
