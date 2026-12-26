/** Sicherung (#1278 aus sicherung.ts): Sicherung außer Haus (#585), Zustand und Hinweise (#105). */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { OffsiteError, type OffsiteNotice } from '@basis-app/server/backup';
import { SicherungAnlegen } from './sicherung-anlegen';
import { alsFachfehlerAusserHaus, alsStand } from './sicherung-ausserhaus';
import {
  type ExternAnbindung,
  type ExternStand,
  type Sicherungsziel,
  log,
  type SchlankeMetadaten,
  istSchlank,
  type Eintragsliste,
  ZU_ALT_TAGE,
  TAG_MS,
  type Fehlerstand,
  type Probeergebnis,
  type ProbePlan,
  PROBE_TAGE,
  liesErste,
} from './sicherung-hilfen';
import { t } from '../sprache/sprache';
import type { EreignisAufruf } from '../volltext';
import { gebietsschema } from '../../../shared/src/sprache';
import { zeitzone } from '../../../shared/src/region';

/** Eine Kopie außer Haus, wie die Werkbank sie zeigt; `entfernt`: Die Sicherung gibt es lokal nicht mehr (#1327). */
interface Kopie {
  name: string;
  paket: string;
  beginn: string;
  stand: ExternStand;
  entfernt?: true;
}

export abstract class SicherungExtern extends SicherungAnlegen {
  /** Was die Klasse Sicherung setzt (Felder, sicherung.ts). */
  abstract extern: ExternAnbindung | null;

  /* ---------- Sicherung außer Haus (#585): der Baustein (sicherung-ausserhaus.ts), hier die Aufrufe von außen ---------- */

  protected externStaende(): Promise<Record<string, Record<string, ExternStand>>> {
    return this.ausserHaus.staende();
  }

  /** Ziele außer Haus: Pakete mit dms:sicherung-lesen, mit Adresse und dem zuletzt gemeldeten Ziel. */
  async externZiele(): Promise<Sicherungsziel[]> {
    return (await this.externZustand([]))?.ziele ?? [];
  }

  /** Schlanke Metadaten einer gemeldeten Sicherung (GET /sicherungen/{name}). */
  async externMeta(paket: string, name: string): Promise<SchlankeMetadaten & { name: string }> {
    try {
      return { name, ...(await this.ausserHaus.schlankeAngaben(paket, name)) };
    } catch (e) {
      // Neben einer von Hand zurückgelegten Sicherung liegt nur die schlanke Fassung.
      const darf = e instanceof OffsiteError && e.key === 'packages.noMetadata';
      const j = darf && (JSON.parse(await readFile(join(this.ordner, `${name}.json`), 'utf8').catch(() => 'null')) as unknown);
      if (istSchlank(j)) return { name, ...j };
      throw alsFachfehlerAusserHaus(e);
    }
  }

  /** Ein Stück der verschlüsselten Datei (GET /sicherungen/{name}/datei): ab versatz höchstens laenge Bytes. */
  async externStueck(paket: string, name: string, versatz: unknown, laenge: unknown): Promise<{ inhalt: Buffer; groesse: number }> {
    const zahl = (v: unknown) => (v === undefined || v === '' ? undefined : Number(v));
    try {
      const { data, size } = await this.ausserHaus.chunk(paket, name, zahl(versatz), zahl(laenge));
      return { inhalt: data, groesse: size };
    } catch (e) {
      throw alsFachfehlerAusserHaus(e);
    }
  }

  /** Rückmeldung des Pakets je Sicherung (PUT /sicherungen/{name}/extern). */
  externRueckmeldung(paket: string, name: string, e: unknown): Promise<ExternStand> {
    return this.ausserHaus.rueckmeldung(paket, name, e).catch((f: unknown) => {
      throw alsFachfehlerAusserHaus(f);
    });
  }

  /**
   * Antwort des Pakets auf einen Aufruf von sicherung.fertig (#636) – so meldet es seinen Stand, ohne schreiben zu dürfen:
   * als „extern“ im JSON-Ergebnis (auch neben „weiter“), dieselben Felder wie bei PUT /sicherungen/{name}/extern.
   * Ohne „extern“ zählt der Rückgabewert: 2 → „fehlgeschlagen“ (endgültig – hier muss jemand handeln), sonst ≠ 0 →
   * „läuft“ mit der Meldung als Grund; der Läufer wiederholt. Erfolg ohne „extern“ ändert nichts.
   */
  async externAntwort(paket: string, name: string, r: EreignisAufruf): Promise<void> {
    let extern: unknown;
    if (r.text.trimStart().startsWith('{')) {
      try {
        extern = (JSON.parse(r.text) as Record<string, unknown> | null)?.extern;
      } catch {
        /* kein JSON: Text */
      }
    }
    const endgueltig = r.rc === 2;
    await this.ausserHaus.antwort(paket, name, { ok: r.ok, beginn: r.beginn, endgueltig, fehler: r.fehler ?? undefined, extern });
    if (!r.ok && !endgueltig && extern === undefined) log.warn('Kopie außer Haus: Versuch fehlgeschlagen', { name, paket });
  }

  /** Das Paket hat das Ereignis aufgegeben (alle Wiederholungen fehlgeschlagen): „fehlgeschlagen“, endgültig. */
  async externAufgegeben(paket: string, name: string, fehler: string | null | undefined) {
    log.warn('Kopie außer Haus: keine weiteren Versuche', { name, paket });
    await this.ausserHaus.aufgegeben(paket, name, fehler);
  }

  /**
   * Zustand außer Haus: letzte erfolgreiche Kopie, aktueller Fehler, „hinkt mehr als 2 Tage hinterher“. Es zählen nur
   * Pakete, die noch installiert und eingerichtet sind (#2269).
   */
  async externZustand(liste?: Eintragsliste[]) {
    const s = await this.ausserHaus.status();
    if (!s) return null;
    const lokal = liste ?? (await this.liste());
    const staende = await this.externStaende();
    const kopie = (k: NonNullable<typeof s.last>): Kopie => ({
      name: k.name,
      paket: k.package,
      beginn: lokal.find((x) => x.name === k.name)?.meta?.beginn ?? k.start,
      stand: alsStand(k),
      ...(staende[k.name] ? {} : { entfernt: true }),
    });
    const ziele = s.packages.map((p): Sicherungsziel => ({
      id: p.id,
      name: p.name,
      adresse: p.address,
      ziel: p.target,
      eingerichtet: p.ready !== false,
    }));
    return { ziele, letzte: s.last && kopie(s.last), fehler: s.failure && kopie(s.failure), zuAlt: s.tooOld };
  }

  /**
   * Darf „lokal nur die neueste“ wirken (#1194)? Nur mit einem Ziel außer Haus, dessen letzte Kopie erfolgreich war –
   * ohne Fehler danach und ohne mehr als 2 Tage Rückstand. Sonst bliebe genau eine Sicherung, ohne Weg zurück.
   */
  nurNeuesteMoeglich(): Promise<boolean> {
    return this.ausserHaus.keepOnlyNewestPossible();
  }

  /* ---------- Zustand und Hinweise (#105) ---------- */

  async zustand() {
    const liste = await this.liste();
    const extern = await this.externZustand(liste).catch(() => null);
    const letzte = liste.find((x) => x.meta)?.meta ?? null;
    const fehler = (await this.q.einstellungen.lies('sicherung_fehler')) as Fehlerstand | null;
    const jetzt = this.jetzt().getTime();
    const plan = await this.plan();
    const grenze = ZU_ALT_TAGE * TAG_MS;
    const moeglich = await this.nurNeuesteMoeglich().catch(() => false);
    return {
      letzte: letzte ? { name: letzte.datei, ende: letzte.ende, art: letzte.art } : null,
      fehler: fehler && (!letzte || fehler.am > letzte.ende) ? fehler : null,
      /** Letzte erfolgreiche älter als 2 Tage – oder noch keine, obwohl der Zeitplan seit 2 Tagen an ist. */
      zuAlt: letzte
        ? jetzt - Date.parse(letzte.ende) > grenze
        : !!(plan.aktiv && plan.aktivSeit && jetzt - Date.parse(plan.aktivSeit) > grenze),
      planAktiv: plan.aktiv,
      notfallblatt: await this.notfallblatt(),
      schluessel: this.q.tresor.bereit,
      /** Fingerabdruck des aktuellen Schlüssels: Sicherungen mit anderem brauchen ein älteres Notfallblatt (#47). */
      fingerabdruck: this.q.tresor.fingerabdruck,
      ort: this.ort(),
      probe: await this.probeAmpel(letzte !== null),
      extern,
      /** „Lokal nur die neueste“ (#1194): wählbar, und ob es gerade wirkt. */
      nurNeueste: { gesetzt: plan.nurNeueste, moeglich, wirksam: plan.nurNeueste && moeglich },
      /** Erste Sicherung samt Probe nach der Einrichtung (#1509); null bei älteren Installationen. */
      erste: await liesErste(this),
    };
  }

  /** Ampel der Probe-Wiederherstellung (#109): grün ≤ 8 Tage erfolgreich, gelb älter oder nie, rot fehlgeschlagen. */
  async probeAmpel(
    gibtSicherungen: boolean,
  ): Promise<{ ampel: 'gruen' | 'gelb' | 'rot' | null; letzte: (Probeergebnis & { name: string }) | null; plan: ProbePlan }> {
    const letzte = (await this.q.einstellungen.lies('sicherung_probe_letzte')) as (Probeergebnis & { name: string }) | null;
    const plan = await this.probePlan();
    if (!gibtSicherungen && !letzte) return { ampel: null, letzte: null, plan };
    const ampel = !letzte
      ? 'gelb'
      : !letzte.ok
        ? 'rot'
        : this.jetzt().getTime() - Date.parse(letzte.am) > PROBE_TAGE * TAG_MS
          ? 'gelb'
          : 'gruen';
    return { ampel, letzte, plan };
  }

  /** Einmal je Vorfall eine Mail an alle Administratoren (#105). */
  async melde(): Promise<string | null> {
    const z = await this.zustand();
    let vorfall: string | null = null;
    let betreff = '';
    let text = '';
    if (z.fehler) {
      vorfall = `fehler:${z.fehler.am}`;
      betreff = t('meldungen.sicherung.ablago-sicherung-fehlgeschlagen');
      text = t('meldungen.sicherung.die-sicherung-am-ist', {
        wert: z.fehler.art === 'automatisch' ? 'automatische ' : '',
        wert2: new Date(z.fehler.am).toLocaleString(gebietsschema(), { timeZone: zeitzone() }),
        grund: z.fehler.grund,
      });
    } else if (z.planAktiv && z.zuAlt) {
      vorfall = `alt:${z.letzte?.ende ?? 'nie'}`;
      betreff = t('meldungen.sicherung.ablago-die-letzte-sicherung');
      text = z.letzte
        ? t('meldungen.sicherung.die-letzte-erfolgreiche-sicherung', {
            wert: new Date(z.letzte.ende).toLocaleString(gebietsschema(), { timeZone: zeitzone() }),
            ZU_ALT_TAGE,
          })
        : t('meldungen.sicherung.es-gibt-noch-keine');
    }
    if (vorfall) return this.meldeVorfall('sicherung_gemeldet', vorfall, betreff, text);
    return this.ausserHaus.meldeKopien();
  }

  /** E-Mail zu einer Kopie außer Haus (#585): fehlgeschlagen oder mehr als 2 Tage im Rückstand. Nennt nur das Ziel. */
  protected async mailAusserHaus(art: OffsiteNotice['kind']): Promise<void> {
    const x = await this.externZustand();
    if (!x) return;
    const zielText = (id: string) => {
      const z = x.ziele.find((y) => y.id === id);
      const wo = z?.adresse ?? z?.ziel;
      return z ? `${z.name}${wo ? ` (${wo})` : ''}` : id;
    };
    const wann = (iso: string) => new Date(iso).toLocaleString(gebietsschema(), { timeZone: zeitzone() });
    if (art === 'offsite-failed') {
      if (!x.fehler) return;
      return this.mail(
        t('meldungen.sicherung.ablago-kopie-ausser-haus'),
        t('meldungen.sicherung.die-sicherung-vom-liess', {
          wann: wann(x.fehler.beginn),
          zielText: zielText(x.fehler.paket),
          wert: x.fehler.stand.grund ?? 'unbekannt',
        }),
      );
    }
    return this.mail(
      t('meldungen.sicherung.ablago-die-letzte-kopie'),
      t('meldungen.sicherung.neuere-sicherungen-sind-seit', {
        wert: x.letzte
          ? t('meldungen.sicherung.die-letzte-kopie-ausser', { wann: wann(x.letzte.beginn) })
          : t('meldungen.sicherung.es-gibt-noch-keine-2'),
        ZU_ALT_TAGE,
        map: x.ziele.map((z) => zielText(z.id)).join(', '),
        wert2: x.fehler?.stand.grund ? t('meldungen.sicherung.letzter-fehler', { grund: x.fehler.stand.grund }) : '',
      }),
    );
  }

  private async meldeVorfall(schluessel: string, vorfall: string, betreff: string, text: string): Promise<string | null> {
    if ((await this.q.einstellungen.lies(schluessel)) === vorfall) return null;
    await this.q.einstellungen.schreibe(schluessel, vorfall);
    await this.mail(betreff, text);
    return vorfall;
  }

  private async mail(betreff: string, text: string): Promise<void> {
    log.warn(betreff.replace('Ablago: ', ''));
    try {
      await this.q.anAdmins?.(betreff, () => t('meldungen.sicherung.details-stehen-in-der', { text }));
    } catch (e) {
      log.warn('Mail zur Sicherung nicht verschickt', { fehler: (e as Error).message });
    }
  }
}
