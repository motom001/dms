/** Wiederherstellung (#1278 aus wiederherstellung.ts): der eigentliche Lauf – einspielen, prüfen, umschalten oder aufräumen. */
import { join, dirname, sep } from 'node:path';
import type postgres from 'postgres';
import { stat, readFile, mkdir, readdir, writeFile } from 'node:fs/promises';
import { rename, rm } from '../grundlagen/dateisystem';
import { WiederherstellungBasis } from './wiederherstellung-basis';
import {
  type Wiederherstellungslauf,
  type Abgleich,
  STAGING,
  BEHALTEN_TAGE,
  log,
  ERWEITERUNGEN_SCHRITT,
  type Abschluss,
  BEHALTEN,
  type Vorher,
} from './wiederherstellung-hilfen';
import { uebernimmBetriebsangaben } from './betriebsangaben';
import { ortszeit, PLAN_STANDARD, PROBE_STANDARD } from './sicherung-hilfen';
import { t } from '../sprache/sprache';
import { istPruefwort, entschluesseleMit } from '../geheimnisse/tresor';
import { FASSUNG_PFAD } from '../dateien/dateiumwandlung';
import { ARCHIV_PFAD, WOERTER_PFAD } from '../dateien/archivfassung';
import { liesErweiterungen, trigrammIndizes, problemeAus, beschreibe, TRIGRAMM_INDEXNAMEN } from '../datenbank/erweiterungen';
import { type WhStand, type Eingespielt, Einspielung, nichtsEingespielt, pruefeFassungen } from './wiederherstellung-einspielen';
import { alsFachfehler, meldung } from './sicherung-baustein';

type Art = 'frisch' | 'laufend' | 'probe';
export abstract class WiederherstellungAusfuehren extends WiederherstellungBasis {
  /** Der eigentliche Ablauf. Bei Probe: nie umschalten, immer aufräumen. */
  protected async fuehreAus(lauf: Wiederherstellungslauf, a: Abgleich, k: Buffer, art: Art, vorher: Vorher = null): Promise<boolean> {
    const st = this.neuerStand(lauf, a, k, art);
    try {
      await this.sichereJetzigenStand(st, art, vorher);
      const z = await this.spieleEin(st);
      if (st.probe) await this.beendeProbe(st, z);
      else this.starteNeu(st, z);
      return true;
    } catch (e) {
      await this.brichAb(st, e as Error);
      return false;
    }
  }

  /** Stand eines Laufs: laufender Schritt und was Ablagos Quellen und Prüfungen voneinander wissen müssen. */
  private neuerStand(lauf: Wiederherstellungslauf, a: Abgleich, schluessel: Buffer, art: Art): WhStand {
    const st: WhStand = {
      q: this.q,
      lauf,
      a,
      m: a.meta,
      probe: art === 'probe',
      schluessel,
      schema: '',
      behalten: false,
      abschluss: null,
      geprueft: false,
      aktuell: null,
      schritt: (name) => {
        st.aktuell = name;
        this.schritt(lauf, name, 'laeuft');
      },
      ok: (info) => {
        if (st.aktuell) this.schritt(lauf, st.aktuell, 'ok', info);
      },
      melde: (name, status, info) => this.schritt(lauf, name, status, info),
    };
    return st;
  }

  /**
   * Lesen, einspielen, prüfen und umschalten mit dem Baustein aus basis-app (#2701). Bricht etwas ab, hat er aufgeräumt
   * und der alte Stand gilt; der Grund kommt als Fehler.
   */
  private async spieleEin(st: WhStand): Promise<Eingespielt> {
    const { name } = st.a;
    const z = nichtsEingespielt();
    st.schritt(t('meldungen.wiederherstellung.pruefsumme-der-datei'));
    const { restorer } = new Einspielung(st, await this.q.sicherung.fundort(name), z, {
      gelesen: async (ordner) => {
        await pruefeFassungen(st, z, ordner);
        await this.pruefePruefwort(st);
      },
      aufStand: (neu) => this.bringeAufStand(st, neu),
      uebernimm: async (ordner) => {
        await this.uebernimmDateien(st, ordner);
        return this.legeSchluesselAb(st);
      },
      vorUmschalten: () => this.speichereAbschluss(st),
      nachUmschalten: () => this.uebernimmMandant(st),
    });
    this.fortschritt = () => {
      const { bytes = 0, total = 0 } = restorer.currentRun() ?? {};
      return { bytes, gesamt: total };
    };
    try {
      // Zugang, Bestätigung, Wartungsmodus und die Sicherung davor hat Ablago schon geprüft und gemacht.
      const { finished } = st.probe
        ? await restorer.startTest(name, null)
        : await restorer.restore({ name, backupFirst: false }, null, { fresh: true });
      const gut = await finished;
      const fehler = restorer.currentRun()?.error;
      if (!gut) throw new Error(fehler ? meldung(fehler) : 'unbekannt');
    } catch (e) {
      throw alsFachfehler(e);
    }
    return z;
  }

  /**
   * Auf dem laufenden System zuerst den jetzigen Stand sichern – ohne (passenden) Schlüssel nur ein Hinweis, abgewählt
   * (#1530) „ausgelassen“. Die Sicherung hat `starte` schon angestoßen (`vorher`); hier wartet der Lauf auf ihr Ende.
   */
  private async sichereJetzigenStand(st: WhStand, art: Art, vorher: Vorher) {
    const { lauf } = st;
    if (art === 'laufend' && vorher === 'ohne') {
      st.melde(
        t('meldungen.wiederherstellung.sicherung-des-jetzigen-stands'),
        'ausgelassen',
        t('meldungen.wiederherstellung.vorher-abgewaehlt'),
      );
    } else if (art === 'laufend' && !this.q.tresor.alsText()) {
      // Ohne (passenden) Schlüssel lässt sich der jetzige Stand nicht sichern – z. B. wenn er verloren ist.
      // Dann bleibt das alte Schema nach dem Umschalten noch eine Weile in der Datenbank.
      st.behalten = true;
      st.melde(
        t('meldungen.wiederherstellung.sicherung-des-jetzigen-stands'),
        'hinweis',
        t('meldungen.wiederherstellung.nicht-moeglich-diese-installation', { BEHALTEN_TAGE }),
      );
    } else if (art === 'laufend') {
      st.schritt(t('meldungen.wiederherstellung.sicherung-des-jetzigen-stands'));
      const { fertig } = vorher && vorher !== 'ohne' ? vorher : await this.q.sicherung.starte('vor-wiederherstellung', lauf.von);
      const gesichert = await fertig;
      if (!gesichert) {
        // #1530: nicht still abbrechen und nichts wiederholen – die Oberfläche zeigt den Fehler und fragt.
        lauf.vorherGescheitert = true;
        throw new Error(
          `Die Sicherung des jetzigen Stands ist fehlgeschlagen: ${this.q.sicherung.aktuellerLauf()?.fehler ?? 'unbekannt'}. Ohne sie wird nichts ersetzt.`,
        );
      }
      st.ok(gesichert.datei);
    }
  }

  /** Das Prüfwort der Sicherung muss sich mit dem Schlüssel lesen lassen. */
  private async pruefePruefwort(st: WhStand) {
    st.schritt(t('meldungen.wiederherstellung.pruefwort'));
    const [pw] = await this.q.sql`SELECT wert FROM ${this.q.sql(st.schema)}.einstellungen WHERE schluessel = 'pruefwort' LIMIT 1`;
    if (!pw) st.melde(t('meldungen.wiederherstellung.pruefwort'), 'hinweis', t('meldungen.wiederherstellung.die-sicherung-enthaelt-noch'));
    else if (!istPruefwort(entschluesseleMit(st.schluessel, String(pw.wert))))
      throw new Error('Das Prüfwort lässt sich mit diesem Schlüssel nicht lesen – der Schlüssel passt nicht zu den Daten.');
    else st.ok(t('meldungen.wiederherstellung.mit-dem-schluessel-lesbar'));
  }

  /**
   * Das neue Schema ist auf dem heutigen Stand (der Baustein hat es migriert): Automatisierungen anhalten (#674),
   * Erweiterungen prüfen, Abschlussmeldung vorbereiten.
   */
  private async bringeAufStand(st: WhStand, neu: postgres.Sql) {
    const vorher = st.m.migrationen.length;
    const nachher = Number((await neu`SELECT count(*)::int AS n FROM schema_migrationen`)[0].n);
    st.ok(
      nachher > vorher
        ? t('meldungen.wiederherstellung.aenderungen-ausgefuehrt', { wert: nachher - vorher })
        : t('meldungen.wiederherstellung.schon-aktuell'),
    );
    // Automatisierungen (#674): nach einer Wiederherstellung vorhanden, aber angehalten, bis ein Admin sie einschaltet.
    if (!st.probe)
      await neu`UPDATE automatisierungen SET angehalten = ${neu.json({ grund: 'wiederherstellung', text: 'Angehalten nach einer Wiederherstellung. Prüfe die Automatisierung und schalte sie wieder ein.', zeit: new Date().toISOString() })}
        WHERE aktiv AND angehalten IS NULL`;
    await this.pruefeErweiterungen(st, neu);
    if (!st.probe) st.abschluss = await this.bereiteAbschlussVor(st, neu);
    st.geprueft = true;
  }

  /**
   * Erweiterungen (#562): Fehlt pg_trgm oder unaccent, läuft die Suche nach dem Umschalten schlechter – das soll
   * vorher sichtbar sein, nicht still passieren. Die Daten sind trotzdem vollständig, daher nur ein Hinweis.
   */
  private async pruefeErweiterungen(st: WhStand, neu: postgres.Sql) {
    st.schritt(ERWEITERUNGEN_SCHRITT);
    const erweiterungen = await liesErweiterungen(this.q.sql);
    const mitTrgm = erweiterungen.some((e) => e.name === 'pg_trgm' && e.zustand !== 'fehlt');
    const indizes = mitTrgm ? await trigrammIndizes(neu, st.schema) : [];
    const fehlt = [
      ...problemeAus(erweiterungen).map(beschreibe),
      ...(mitTrgm
        ? TRIGRAMM_INDEXNAMEN.filter((n) => !indizes.includes(n)).map((n) => t('meldungen.wiederherstellung.trigramm-index-fehlt', { n }))
        : []),
    ];
    if (fehlt.length) {
      const text = `${fehlt.join('; ')}. Die Daten sind vollständig; Abhilfe steht unter Werkbank → Systemzustand.`;
      st.melde(ERWEITERUNGEN_SCHRITT, 'hinweis', text);
      st.a.hinweise.push(t('meldungen.wiederherstellung.erweiterungen-der-datenbank-2', { text }));
      log.warn('Erweiterungen der Datenbank unvollständig', { probe: st.probe, fehlt: fehlt.join('; ') });
    } else st.ok(t('meldungen.wiederherstellung.pg-trgm-und-unaccent'));
  }

  /** Probe: aufgeräumt ist schon; Ergebnis merken, dann „fertig“. */
  private async beendeProbe(st: WhStand, z: Eingespielt) {
    const { lauf, m } = st;
    // Erst merken, dann melden (#1381, wie #1378): Der Lauf wechselt genau einmal von „läuft“ auf „fertig“ oder
    // „fehler“. Scheitert das Merken, endet er wie bisher über den catch mit „fehler“ – nie „fertig“ → „fehler“.
    try {
      await this.merkeProbe(lauf.sicherung, true, lauf.schritte.map((s) => `${s.name}: ${s.info ?? s.status}`).join('; '));
    } catch (e) {
      // Aufgeräumt ist richtig, gescheitert ist nur das Speichern des Ergebnisses (#1383): kein Schritt als fehlgeschlagen.
      st.aktuell = null;
      lauf.ergebnisNichtGespeichert = true;
      throw e;
    }
    log.info('Probe-Wiederherstellung erfolgreich', { sicherung: lauf.sicherung, mappen: m.anzahl.mappen, dateien: z.dateien });
    lauf.beendet = this.jetzt().toISOString();
    lauf.status = 'fertig';
  }

  /** Abschlussmeldung vorbereiten; Ende des Wartungsmodus und verteilte Ereignisse stehen schon in der neuen Datenbank. */
  private async bereiteAbschlussVor(st: WhStand, neu: postgres.Sql): Promise<Abschluss> {
    const { lauf } = st;
    const hinweise = [...st.a.hinweise.filter((h) => !/Notfallblatt ein/.test(h))];
    const abschluss: Abschluss = { am: this.jetzt().toISOString(), sicherung: lauf.sicherung, von: lauf.von, schritte: [], hinweise };
    await neu`DELETE FROM einstellungen WHERE schluessel = 'wartung'`;
    // #1531: Angaben zu den Sicherungsdateien und Läufen bleiben; nichts wird gleich nach dem Neustart nachgeholt.
    const uhr = async (k: string, std: string) => {
      const [r] = await neu<{ wert: { uhrzeit?: unknown } | null }[]>`SELECT wert FROM einstellungen WHERE schluessel = ${k} LIMIT 1`;
      return typeof r?.wert?.uhrzeit === 'string' ? r.wert.uhrzeit : std;
    };
    await uebernimmBetriebsangaben(this.q.sicherung.einstellungen, neu, st.m.haushaltId, ortszeit(this.jetzt()), {
      sicherung: await uhr('sicherung_plan', PLAN_STANDARD.uhrzeit),
      probe: await uhr('sicherung_probe_plan', PROBE_STANDARD.uhrzeit),
    });
    // Ereignisse (#670) aus der Zeit vor der Sicherung nicht noch einmal verteilen.
    const [{ da }] = await neu<{ da: string | null }[]>`SELECT to_regclass('ereignisse')::text AS da`;
    if (da) await neu`UPDATE ereignisse SET verteilt = now() WHERE verteilt IS NULL`;
    return abschluss;
  }

  /** Dateien aus dem Ordner der Wiederherstellung (`staging`) übernehmen. */
  private async uebernimmDateien(st: WhStand, staging: string) {
    st.schritt(t('meldungen.wiederherstellung.dateien-uebernehmen'));
    let uebernommen = 0;
    let schonDa = 0;
    for (const d of await readdir(staging, { recursive: true, withFileTypes: true })) {
      if (!d.isFile()) continue;
      const quelle = join(d.parentPath ?? (d as unknown as { path: string }).path, d.name);
      const rel = quelle.slice(staging.length + 1);
      const ziel = join(this.q.dateiWurzel, st.m.haushaltId, rel);
      // Gleicher Prüfwert = gleicher Inhalt. Nicht bei Fassungen (#577): Ihr Name ist der Prüfwert des Originals – die
      // aus der Sicherung ersetzt eine inzwischen anders umgewandelte, damit alles so dasteht wie damals.
      // Archivfassungen, ihr Stand und die Wortpositionen (#631) ebenso.
      const innen = rel.split(sep).join('/');
      const istFassung = FASSUNG_PFAD.test(innen) || ARCHIV_PFAD.test(innen) || WOERTER_PFAD.test(innen);
      if (
        !istFassung &&
        (await stat(ziel).then(
          () => true,
          () => false,
        ))
      ) {
        schonDa++;
        continue;
      }
      await mkdir(dirname(ziel), { recursive: true });
      await rename(quelle, ziel);
      uebernommen++;
    }
    st.ok(t('meldungen.wiederherstellung.neu-schon-vorhanden', { uebernommen, schonDa }));
  }

  /** Die Schlüsseldatei erst kurz vor dem Umschalten; liefert, wie die bisherige zurückkommt, wenn es scheitert. */
  private async legeSchluesselAb(st: WhStand): Promise<() => Promise<void>> {
    st.schritt(t('meldungen.wiederherstellung.schluesseldatei'));
    const datei = this.q.tresor.datei;
    const schluesselText = st.schluessel.toString('base64url');
    const vorhanden = await readFile(datei, 'utf8').then(
      (t) => t.trim(),
      () => null,
    );
    if (vorhanden === schluesselText) {
      st.ok(t('meldungen.wiederherstellung.passt-schon'));
      return async () => {};
    }
    const alteDatei = vorhanden !== null ? `${datei}.alt-${st.schema.slice(STAGING.length)}` : null;
    if (alteDatei) await rename(datei, alteDatei);
    const zurueck = async () => {
      await rm(datei, { force: true });
      if (alteDatei) await rename(alteDatei, datei);
    };
    try {
      await mkdir(dirname(datei), { recursive: true, mode: 0o700 });
      await writeFile(datei, `${schluesselText}\n`, { mode: 0o600, flag: 'wx' });
    } catch (e) {
      await zurueck();
      throw e;
    }
    st.ok(
      alteDatei ? t('meldungen.wiederherstellung.ersetzt-die-bisherige-liegt', { pop: String(alteDatei.split('/').pop()) }) : 'angelegt',
    );
    return zurueck;
  }

  /** Abschlussmeldung in das neue Schema; gleich danach tauscht der Baustein die Schemas in einer Transaktion. */
  private async speichereAbschluss(st: WhStand) {
    const { sql } = this.q;
    const abschluss = st.abschluss!;
    st.schritt(t('meldungen.wiederherstellung.umschalten'));
    if (st.behalten)
      abschluss.hinweise.push(
        t('meldungen.wiederherstellung.der-bisherige-stand-liegt', {
          BEHALTEN_TAGE,
          altSchema: `${BEHALTEN}${st.schema.slice(STAGING.length)}`,
        }),
      );
    abschluss.schritte = st.lauf.schritte.map((s) => ({ ...s, ...(s.name === 'Umschalten' ? { status: 'ok' as const } : {}) }));
    await sql`INSERT INTO ${sql(st.schema)}.einstellungen (haushalt_id, schluessel, wert)
      VALUES (${st.m.haushaltId}, ${'wiederherstellung_abschluss'}, ${sql.json(abschluss as unknown as postgres.JSONValue)})
      ON CONFLICT (haushalt_id, schluessel) DO UPDATE SET wert = EXCLUDED.wert`;
  }

  /** Anderer Mandant (#119): seine Id gilt ab dem Neustart. Scheitert das, tauscht der Baustein die Schemas zurück. */
  private async uebernimmMandant({ m }: WhStand) {
    if (!this.q.mandantUebernehmen || m.haushaltId === (await this.q.laufzeit()).haushaltId) return;
    await this.q.mandantUebernehmen(m.haushaltId);
    log.warn('Ablage-Id der Sicherung übernommen', { mandant: m.haushaltId });
  }

  /** Umgeschaltet: neu starten. */
  private starteNeu(st: WhStand, z: Eingespielt) {
    const { lauf, m } = st;
    st.ok();
    st.melde(t('meldungen.wiederherstellung.neustart'), 'laeuft', t('meldungen.wiederherstellung.ablago-startet-neu'));
    lauf.status = 'neustart';
    log.warn('Wiederherstellung abgeschlossen, Ablago startet neu', {
      sicherung: lauf.sicherung,
      von: lauf.von,
      vorher: lauf.ohneVorher
        ? 'ohne'
        : (lauf.schritte.find((s) => s.name === t('meldungen.wiederherstellung.sicherung-des-jetzigen-stands'))?.info ?? null),
      mappen: m.anzahl.mappen,
      dateien: z.dateien,
    });
    setTimeout(() => this.q.neustart(), 1500).unref?.();
  }

  /** Abbruch: Aufgeräumt hat der Baustein schon – wer auf das Ende wartet, sieht den alten Stand. */
  private async brichAb(st: WhStand, e: Error) {
    const { lauf, probe } = st;
    const grund = e.message;
    log.error(probe ? 'Probe-Wiederherstellung fehlgeschlagen' : 'Wiederherstellung abgebrochen – der bisherige Stand ist unverändert', {
      sicherung: lauf.sicherung,
      schritt: st.aktuell,
      grund,
    });
    // Scheitert auch das Merken (z. B. Datenbank weg), endet der Lauf trotzdem mit „fehler“ (#1381) – sonst stünde er
    // für immer auf „läuft“ und sperrte jede weitere Sicherung und Wiederherstellung.
    if (probe)
      await this.merkeProbe(lauf.sicherung, false, grund).catch((x) =>
        log.error('Ergebnis der Probe-Wiederherstellung nicht gemerkt', { sicherung: lauf.sicherung, fehler: (x as Error).message }),
      );
    this.fehlschlag(lauf, st.aktuell, grund);
  }
}
