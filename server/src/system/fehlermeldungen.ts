import { createHash, randomUUID } from 'node:crypto';
import type postgres from 'postgres';
import type { Dateispeicher } from '../dateien/dateispeicher';
import { erkenneAnzeigbar } from '../dokumente';
import { Fachfehler } from '../grundlagen/fehler';
import { protokoll } from '../protokoll/protokoll';
import { t } from '../sprache/sprache';
import { ANLAESSE, ANTWORT_MAX, type Anlass, type Ausgang, type MeldePaket, type PaketVerweis } from '../../../shared/src/anliegen';
import { gebietsschema } from '../../../shared/src/sprache';
import { FEHLER_BILD_BYTES, MB } from '../grundlagen/grenzen';

/**
 * Meldungen von Benutzern an die Verwaltenden (#70, #2494) aus drei Anlässen: „Etwas klappt nicht“ mit eigener
 * Beschreibung, bis zu zwei Screenshots und den technischen Angaben von Server und Gerät; „Ich brauche ein Paket“ mit
 * dem Verweis auf das Paket; „Ich wünsche mir etwas“. Technische Angaben und Bilder gehen nur bei einem Fehler mit.
 *
 * Bitten um ein Paket kommen auch vom Brief in „Neue Post“ (#1920) und von der Stelle, an der eine Ergänzung fehlt
 * (#2403). Sie sind von selbst erledigt, sobald das Paket installiert ist; „Jetzt nicht“ gilt für alle offenen Bitten um
 * dasselbe Paket, auf Wunsch mit einem Satz.
 *
 * „Meine Meldungen“ (#1331): Der Melder sieht nur seine eigenen – Datum, Anfang des Textes und „offen“ oder „erledigt“.
 * Bewusst kein Ticketsystem: kein Hin und Her (nur der eine Satz bei „Jetzt nicht“), kein „gelesen“, keine Benachrichtigung. Löscht die Verwaltung eine
 * Meldung, sind Text, Angaben und Bilder wirklich weg; für den Melder bleibt nur ein Rest mit Datum und „erledigt“.
 */
export interface FehlerBild {
  nr: number;
  name: string;
  mime: string;
  groesse: number;
  sha256: string;
}
export interface Fehlermeldung {
  id: string;
  anlass: Anlass;
  benutzerId: string | null;
  erstellt: string;
  /** Bei einer Bitte vom Brief oder vom Angebot leer: Der Verweis sagt alles. */
  text: string;
  /** Verweis auf ein Paket; bei `paket` immer da. */
  paket: PaketVerweis | null;
  angaben: Record<string, unknown>;
  bilder: FehlerBild[];
  erledigt: string | null;
  /** Wer erledigt hat; `null` auch, wenn die Bitte mit dem Installieren von selbst erledigt war. */
  erledigtVon: string | null;
  /** Nur bei einer Bitte um ein Paket: installiert oder „Jetzt nicht“ mit dem Satz dazu. */
  ausgang: Ausgang | null;
  antwort: string | null;
}

/** Was sich an einer Meldung ändert, wenn sie erledigt oder wieder geöffnet wird. */
type MeldungStand = Pick<Fehlermeldung, 'erledigt' | 'erledigtVon' | 'ausgang' | 'antwort'>;

/** Eine Bitte um ein Paket für die Übersicht der Werkbank. */
export interface PaketBitte {
  meldung: string;
  paket: string;
  paketName: string;
  /** Mappentyp, nach dem der Brief aussieht; fehlt, wenn die Bitte nicht von einem Brief kommt. */
  typName?: string;
  von: string | null;
  am: string;
}

/** Eine eigene Meldung in „Meine Meldungen“ (#1331): bei einer gelöschten ohne Text (`anfang: null`). */
export interface MeineFehlermeldung {
  id: string;
  erstellt: string;
  anlass: Anlass;
  anfang: string | null;
  /** Name des Pakets, um das es geht. */
  paket: string | null;
  erledigt: string | null;
  ausgang: Ausgang | null;
  antwort: string | null;
}

export interface FehlerRepo {
  lege(m: Fehlermeldung): Promise<void>;
  /** Nur die Meldungen dieser Person, neueste zuerst – auch die gelöschten (als erledigt, ohne Inhalt). */
  meine(benutzerId: string): Promise<MeineFehlermeldung[]>;
  /** `nurPakete`: nur Bitten um ein Paket. */
  liste(erledigt: boolean, nurPakete?: boolean): Promise<Fehlermeldung[]>;
  hole(id: string): Promise<Fehlermeldung | undefined>;
  setzeStand(id: string, stand: MeldungStand): Promise<void>;
  /** Löschen (#1331): Inhalt entfernen; hat die Meldung einen Melder, bleibt ein Rest mit Datum und „erledigt“. */
  loesche(id: string): Promise<void>;
  /**
   * Person gelöscht (Entscheidung Thomas 18.11., Nachtrag zu #1331): ihre Reste gelöschter Meldungen mit weg. In Postgres
   * hat `ON DELETE SET NULL` den Melder dann schon geleert – darum zählen dort auch Reste ohne Melder (die es sonst nicht
   * gibt, denn eine Meldung ohne Melder wird beim Löschen ganz entfernt). Meldungen, die noch da sind, bleiben.
   */
  loescheResteVon(benutzerId: string): Promise<number>;
  /** Offene Fehler und Wünsche; Bitten um ein Paket stehen in der Übersicht für sich. */
  zaehleOffen(): Promise<number>;
  shaInGebrauch(sha: string): Promise<boolean>;
}

export const FEHLER_TEXT_MAX = 5000;
/** So viel vom Text zeigt „Meine Meldungen“ (#1331). */
const FEHLER_ANFANG_MAX = 120;
const anfangVon = (text: string) => {
  const t = text.replace(/\s+/g, ' ').trim();
  return t.length > FEHLER_ANFANG_MAX ? `${t.slice(0, FEHLER_ANFANG_MAX - 1).trimEnd()}…` : t;
};
export const FEHLER_BILDER_MAX = 2;
export { FEHLER_BILD_BYTES };
const BILDTYPEN = new Set(['image/png', 'image/jpeg', 'image/webp']);
const log = protokoll.modul('system');

/** Nur einfache, kleine Werte aus den Angaben des Geräts übernehmen (keine Riesen-Objekte). */
function begrenze(v: unknown, tiefe = 0): unknown {
  if (v == null || typeof v === 'boolean' || typeof v === 'number') return v;
  if (typeof v === 'string') return v.slice(0, 2000);
  if (tiefe > 4) return undefined;
  if (Array.isArray(v)) return v.slice(0, 50).map((x) => begrenze(x, tiefe + 1));
  if (typeof v === 'object')
    return Object.fromEntries(
      Object.entries(v as Record<string, unknown>)
        .slice(0, 60)
        .map(([k, x]) => [k.slice(0, 60), begrenze(x, tiefe + 1)]),
    );
  return undefined;
}

/** Was die Meldungen über Pakete wissen müssen (`erkennung/fehlendes-paket.ts`), ohne Abruf des Katalogs. */
export interface Paketkenntnis {
  /** Paket des offiziellen Katalogs, auch unter einer früheren Kennung. */
  meldePaket(id: string): Promise<MeldePaket | undefined>;
  /** Installierte Pakete: Kennung (auch ersetzte) → seit wann. */
  installiertSeit(): Promise<Map<string, string>>;
}

const OFFEN: MeldungStand = { erledigt: null, erledigtVon: null, ausgang: null, antwort: null };

/** Text der Meldung. Bei einer Bitte sagt der Verweis schon, worum es geht; sonst braucht es Worte. */
function textAus(eingabe: unknown, anlass: Anlass): string {
  const text = typeof eingabe === 'string' ? eingabe.replace(/\r\n?/g, '\n').trim() : '';
  if (!text && anlass !== 'paket') throw new Fachfehler(422, t('meldungen.fehlermeldungen.bitte-beschreibe-kurz-was'));
  if (text.length > FEHLER_TEXT_MAX)
    throw new Fachfehler(
      422,
      t('meldungen.fehlermeldungen.hoechstens-zeichen', { FEHLER_TEXT_MAX: FEHLER_TEXT_MAX.toLocaleString(gebietsschema()) }),
    );
  return text;
}

export class Fehlermeldungen {
  pakete?: Paketkenntnis;
  /** Nach dem Eingang (#677): Ereignis „Fehler gemeldet“ für Automatisierungen (start/pakete.ts verbindet mit dem Kern). */
  beimMelden?: (m: { id: string; benutzerId: string | null; erstellt: string }) => Promise<void>;
  constructor(
    private repo: FehlerRepo,
    private dateien: Dateispeicher,
  ) {}

  async melde(benutzerId: string | null, eingabe: unknown): Promise<{ id: string }> {
    const e = (eingabe ?? {}) as Record<string, unknown>;
    const { anlass, paket } = await this.anliegen(e);
    const text = textAus(e.text, anlass);
    // Bilder und technische Angaben gehen nur bei einem Fehler mit (#2494).
    const bilder = anlass === 'fehler' ? await this.nimmBilder(e.bilder) : [];
    const id = randomUUID();
    const angaben = anlass === 'fehler' ? (begrenze(e.angaben ?? {}) as Record<string, unknown>) : {};
    const erstellt = new Date().toISOString();
    await this.repo.lege({ id, anlass, benutzerId, erstellt, text, paket, angaben, bilder, ...OFFEN });
    log.info('Meldung eingegangen', { id, anlass, bilder: bilder.length, ...(paket ? { paket: paket.id } : {}) });
    if (anlass !== 'fehler') return { id };
    // Die Meldung ist gespeichert – scheitert das Ereignis, steht es nur im Protokoll.
    await this.beimMelden?.({ id, benutzerId, erstellt }).catch((x: Error) =>
      log.warn('Ereignis „Fehler gemeldet“ nicht ausgelöst', { fehler: x.message }),
    );
    return { id };
  }

  /** Screenshots prüfen und ablegen. */
  private async nimmBilder(eingabe: unknown): Promise<FehlerBild[]> {
    const roh = Array.isArray(eingabe) ? eingabe : [];
    if (roh.length > FEHLER_BILDER_MAX) throw new Fachfehler(422, t('meldungen.fehlermeldungen.hoechstens-bilder', { FEHLER_BILDER_MAX }));
    const bilder: FehlerBild[] = [];
    for (const [i, b] of roh.entries()) {
      const x = (b ?? {}) as Record<string, unknown>;
      const inhalt = typeof x.daten === 'string' ? Buffer.from(x.daten.replace(/^data:[^,]*,/, ''), 'base64') : Buffer.alloc(0);
      if (!inhalt.length) throw new Fachfehler(422, t('meldungen.fehlermeldungen.ein-bild-ist-leer'));
      if (inhalt.length > FEHLER_BILD_BYTES)
        throw new Fachfehler(413, t('meldungen.fehlermeldungen.ein-bild-darf-hoechstens', { wert: FEHLER_BILD_BYTES / MB }));
      const mime = erkenneAnzeigbar(inhalt);
      if (!mime || !BILDTYPEN.has(mime)) throw new Fachfehler(422, t('meldungen.fehlermeldungen.bilder-bitte-als-png'));
      const sha256 = createHash('sha256').update(inhalt).digest('hex');
      await this.dateien.schreibe(sha256, inhalt);
      const name = typeof x.name === 'string' && x.name.trim() ? x.name.trim().slice(0, 120) : `Bild ${i + 1}`;
      bilder.push({ nr: i + 1, name, mime, groesse: inhalt.length, sha256 });
    }
    return bilder;
  }

  /**
   * Anlass und Verweis einer Meldung. Der Name des Pakets kommt aus dem Katalog, nie aus der Anfrage. Ein Verweis auf ein
   * Paket, das noch fehlt, macht aus einem Wunsch eine Bitte; eine Bitte ohne Paket oder um ein schon installiertes ist
   * ein Wunsch.
   */
  private async anliegen(e: Record<string, unknown>): Promise<{ anlass: Anlass; paket: PaketVerweis | null }> {
    const gewaehlt = ANLAESSE.find((x) => x === e.anlass) ?? 'fehler';
    const p = typeof e.paket === 'string' && e.paket ? await this.pakete?.meldePaket(e.paket) : undefined;
    if (e.paket && !p) throw new Fachfehler(422, t('meldungen.erkennung.paket-unbekannt'));
    const paket = p ? { id: p.id, name: p.name } : null;
    if (gewaehlt === 'fehler') return { anlass: 'fehler', paket };
    return { anlass: p && !p.da ? 'paket' : 'wunsch', paket };
  }

  /** Bitte vom Brief (#1920) oder vom Angebot (#2403): je Paket und Person steht höchstens eine offen. */
  async bitte(benutzerId: string, paket: PaketVerweis): Promise<{ id: string }> {
    const schon = (await this.repo.liste(false, true)).find((m) => m.benutzerId === benutzerId && m.paket?.id === paket.id);
    if (schon) return { id: schon.id };
    const id = randomUUID();
    const erstellt = new Date().toISOString();
    await this.repo.lege({ id, anlass: 'paket', benutzerId, erstellt, text: '', paket, angaben: {}, bilder: [], ...OFFEN });
    log.info('Um ein Paket gebeten', { id, paket: paket.id });
    return { id };
  }

  /** Bitten, deren Paket inzwischen installiert ist, sind erledigt – ohne dass jemand etwas anklickt. */
  private async gleicheAb(): Promise<void> {
    const offen = await this.repo.liste(false, true);
    if (!offen.length || !this.pakete) return;
    const seit = await this.pakete.installiertSeit();
    for (const m of offen) {
      const wann = m.paket && seit.get(m.paket.id);
      if (!wann) continue;
      await this.repo.setzeStand(m.id, { ...OFFEN, erledigt: wann > m.erstellt ? wann : new Date().toISOString(), ausgang: 'da' });
      log.info('Bitte um ein Paket erledigt: installiert', { id: m.id, paket: m.paket?.id });
    }
  }

  /** `nurPakete`: für alle, die nur die Pakete verwalten – sie sehen keine Fehler und Wünsche. */
  async liste(erledigt = false, nurPakete = false) {
    await this.gleicheAb();
    return Promise.all((await this.repo.liste(erledigt, nurPakete)).map((m) => this.mitName(m)));
  }

  /** Offene Bitten um Pakete für die Übersicht der Werkbank. */
  async paketBitten(): Promise<PaketBitte[]> {
    return (await this.liste(false, true)).flatMap((m) =>
      m.paket
        ? [
            {
              meldung: m.id,
              paket: m.paket.id,
              paketName: m.paket.name,
              ...(m.paket.typName ? { typName: m.paket.typName } : {}),
              von: m.benutzerId,
              am: m.erstellt,
            },
          ]
        : [],
    );
  }

  /** Heißt das Paket inzwischen anders, zeigt die Meldung den neuen Namen. */
  private async mitName(m: Fehlermeldung): Promise<Fehlermeldung> {
    if (!m.paket) return m;
    const p = await this.pakete?.meldePaket(m.paket.id);
    return p ? { ...m, paket: { ...m.paket, id: p.id, name: p.name } } : m;
  }

  /** „Meine Meldungen“ (#1331): nur die eigenen. Ohne Person (z. B. Konsole) gibt es keine. */
  async meine(benutzerId: string | null): Promise<MeineFehlermeldung[]> {
    if (!benutzerId) return [];
    await this.gleicheAb();
    return (await this.repo.meine(benutzerId)).map((m) => ({ ...m, anfang: m.anfang === null ? null : anfangVon(m.anfang) }));
  }
  offen() {
    return this.repo.zaehleOffen();
  }

  async hole(id: string) {
    const m = await this.repo.hole(id);
    if (!m) throw new Fachfehler(404, t('meldungen.fehlermeldungen.diese-fehlermeldung-gibt-es'));
    return this.mitName(m);
  }

  async bild(id: string, nr: number) {
    const m = await this.hole(id);
    const b = m.bilder.find((x) => x.nr === nr);
    if (!b) throw new Fachfehler(404, t('meldungen.fehlermeldungen.dieses-bild-gibt-es'));
    return { bild: b, inhalt: await this.dateien.lies(b.sha256) };
  }

  async erledigt(id: string, erledigt: boolean, von: string | null) {
    await this.hole(id);
    await this.repo.setzeStand(id, erledigt ? { ...OFFEN, erledigt: new Date().toISOString(), erledigtVon: von } : OFFEN);
    log.info(erledigt ? 'Meldung erledigt' : 'Meldung wieder geöffnet', { id });
    return this.hole(id);
  }

  /** „Jetzt nicht“: erledigt alle offenen Bitten um dieses Paket, auf Wunsch mit einem Satz für die, die gebeten haben. */
  async jetztNicht(id: string, antwort: unknown, von: string | null) {
    const m = await this.hole(id);
    if (m.anlass !== 'paket' || !m.paket) throw new Fachfehler(422, t('meldungen.fehlermeldungen.keine-bitte'));
    const satz = typeof antwort === 'string' ? antwort.replace(/\s+/g, ' ').trim() : '';
    if (satz.length > ANTWORT_MAX)
      throw new Fachfehler(422, t('meldungen.fehlermeldungen.hoechstens-zeichen', { FEHLER_TEXT_MAX: ANTWORT_MAX }));
    const stand: MeldungStand = { erledigt: new Date().toISOString(), erledigtVon: von, ausgang: 'nicht', antwort: satz || null };
    const offen = (await this.repo.liste(false, true)).filter((x) => x.paket?.id === m.paket?.id);
    for (const x of offen) await this.repo.setzeStand(x.id, stand);
    log.info('Bitte um ein Paket: jetzt nicht', { paket: m.paket.id, anzahl: offen.length });
    return this.hole(id);
  }

  async loesche(id: string) {
    const m = await this.hole(id);
    await this.repo.loesche(id);
    for (const b of m.bilder) if (!(await this.repo.shaInGebrauch(b.sha256))) await this.dateien.loesche(b.sha256);
    log.info('Meldung gelöscht', { id });
  }

  /** Nach dem Löschen einer Person (Nachtrag zu #1331): Reste ihrer gelöschten Meldungen entfernen. */
  async vergissPerson(benutzerId: string) {
    const n = await this.repo.loescheResteVon(benutzerId);
    if (n) log.info('Reste gelöschter Fehlermeldungen einer gelöschten Person entfernt', { anzahl: n });
  }
}

/* ---------- Speicher ---------- */

const alsMeldung = (r: Record<string, unknown>): Fehlermeldung => ({
  id: r.id as string,
  anlass: r.anlass as Anlass,
  benutzerId: (r.benutzer_id as string | null) ?? null,
  erstellt: new Date(r.erstellt as string).toISOString(),
  text: r.text as string,
  paket: (r.paket as PaketVerweis | null) ?? null,
  angaben: (r.angaben as Record<string, unknown>) ?? {},
  bilder: (r.bilder as FehlerBild[]) ?? [],
  erledigt: r.erledigt ? new Date(r.erledigt as string).toISOString() : null,
  erledigtVon: (r.erledigt_von as string | null) ?? null,
  ausgang: (r.ausgang as Ausgang | null) ?? null,
  antwort: (r.antwort as string | null) ?? null,
});

export function pgFehlerRepo(sql: postgres.Sql, haushaltId: string): FehlerRepo {
  return {
    async lege(m) {
      await sql`INSERT INTO fehlermeldungen (id, haushalt_id, benutzer_id, anlass, text, paket, angaben, bilder)
        VALUES (${m.id}, ${haushaltId}, ${m.benutzerId}, ${m.anlass}, ${m.text}, ${m.paket && sql.json(m.paket as unknown as postgres.JSONValue)}, ${sql.json(m.angaben as postgres.JSONValue)}, ${sql.json(m.bilder as unknown as postgres.JSONValue)})`;
    },
    async meine(benutzerId) {
      // Nur der Anfang verlässt die Datenbank; der Rest einer gelöschten Meldung hat keinen Text mehr.
      const r =
        await sql`SELECT id, erstellt, erledigt, anlass, ausgang, antwort, paket ->> 'name' AS paket, CASE WHEN geloescht IS NULL THEN left(text, ${FEHLER_ANFANG_MAX * 2}) END AS anfang
        FROM fehlermeldungen WHERE haushalt_id = ${haushaltId} AND benutzer_id = ${benutzerId} ORDER BY erstellt DESC LIMIT 100`;
      return r.map((x) => ({
        id: x.id as string,
        erstellt: new Date(x.erstellt as string).toISOString(),
        anlass: x.anlass as Anlass,
        anfang: (x.anfang as string | null) ?? null,
        paket: (x.paket as string | null) ?? null,
        erledigt: x.erledigt ? new Date(x.erledigt as string).toISOString() : null,
        ausgang: (x.ausgang as Ausgang | null) ?? null,
        antwort: (x.antwort as string | null) ?? null,
      }));
    },
    async liste(erledigt, nurPakete = false) {
      const r =
        await sql`SELECT * FROM fehlermeldungen WHERE haushalt_id = ${haushaltId} AND geloescht IS NULL AND (erledigt IS NOT NULL) = ${erledigt}
          AND (NOT ${nurPakete} OR anlass = 'paket') ORDER BY erstellt DESC LIMIT 200`;
      return r.map(alsMeldung);
    },
    async hole(id) {
      const [r] = await sql`SELECT * FROM fehlermeldungen WHERE haushalt_id = ${haushaltId} AND id = ${id} AND geloescht IS NULL`;
      return r ? alsMeldung(r) : undefined;
    },
    async setzeStand(id, s) {
      await sql`UPDATE fehlermeldungen SET erledigt = ${s.erledigt}, erledigt_von = ${s.erledigtVon}, ausgang = ${s.ausgang},
        antwort = ${s.antwort} WHERE haushalt_id = ${haushaltId} AND id = ${id}`;
    },
    async loesche(id) {
      await sql`DELETE FROM fehlermeldungen WHERE haushalt_id = ${haushaltId} AND id = ${id} AND benutzer_id IS NULL`;
      await sql`UPDATE fehlermeldungen SET text = '', angaben = '{}'::jsonb, bilder = '[]'::jsonb, paket = NULL, ausgang = NULL,
        antwort = NULL, erledigt = COALESCE(erledigt, now()),
        erledigt_von = NULL, geloescht = now() WHERE haushalt_id = ${haushaltId} AND id = ${id}`;
    },
    async loescheResteVon(benutzerId) {
      const r = await sql`DELETE FROM fehlermeldungen WHERE haushalt_id = ${haushaltId} AND geloescht IS NOT NULL
        AND (benutzer_id = ${benutzerId} OR benutzer_id IS NULL)`;
      return r.count;
    },
    async zaehleOffen() {
      const [r] =
        await sql`SELECT count(*)::int AS n FROM fehlermeldungen WHERE haushalt_id = ${haushaltId} AND erledigt IS NULL AND geloescht IS NULL AND anlass <> 'paket'`;
      return r.n as number;
    },
    async shaInGebrauch(sha) {
      const [r] =
        await sql`SELECT EXISTS (SELECT 1 FROM fehlermeldungen WHERE haushalt_id = ${haushaltId} AND bilder @> ${sql.json([{ sha256: sha }])}) AS ja`;
      return r.ja as boolean;
    },
  };
}

export function speicherFehlerRepo(): FehlerRepo {
  const m = new Map<string, Fehlermeldung>();
  /** Reste gelöschter Meldungen (#1331): nur, was der Melder noch sieht. */
  const reste = new Map<string, MeineFehlermeldung & { benutzerId: string }>();
  const kopie = <T>(x: T): T => structuredClone(x);
  return {
    async lege(x) {
      m.set(x.id, kopie(x));
    },
    async meine(benutzerId) {
      const da = [...m.values()]
        .filter((x) => x.benutzerId === benutzerId)
        .map((x) => ({
          id: x.id,
          erstellt: x.erstellt,
          anlass: x.anlass,
          anfang: x.text,
          paket: x.paket?.name ?? null,
          erledigt: x.erledigt,
          ausgang: x.ausgang,
          antwort: x.antwort,
        }));
      const weg = [...reste.values()].filter((x) => x.benutzerId === benutzerId).map(({ benutzerId: _, ...x }) => x);
      return [...da, ...weg].sort((a, b) => b.erstellt.localeCompare(a.erstellt));
    },
    async liste(erledigt, nurPakete) {
      return [...m.values()]
        .filter((x) => !!x.erledigt === erledigt && (!nurPakete || x.anlass === 'paket'))
        .sort((a, b) => b.erstellt.localeCompare(a.erstellt))
        .map(kopie);
    },
    async hole(id) {
      const x = m.get(id);
      return x && kopie(x);
    },
    async setzeStand(id, stand) {
      const x = m.get(id);
      if (x) m.set(id, { ...x, ...stand });
    },
    async loesche(id) {
      const x = m.get(id);
      if (x?.benutzerId)
        reste.set(id, {
          id,
          benutzerId: x.benutzerId,
          erstellt: x.erstellt,
          anlass: x.anlass,
          anfang: null,
          paket: null,
          erledigt: x.erledigt ?? new Date().toISOString(),
          ausgang: null,
          antwort: null,
        });
      m.delete(id);
    },
    async loescheResteVon(benutzerId) {
      let n = 0;
      for (const [k, x] of reste) if (x.benutzerId === benutzerId && reste.delete(k)) n++;
      // Wie `ON DELETE SET NULL` in Postgres: Meldungen, die noch da sind, verlieren nur ihren Melder.
      for (const [k, x] of m) if (x.benutzerId === benutzerId) m.set(k, { ...x, benutzerId: null });
      return n;
    },
    async zaehleOffen() {
      return [...m.values()].filter((x) => !x.erledigt && x.anlass !== 'paket').length;
    },
    async shaInGebrauch(sha) {
      return [...m.values()].some((x) => x.bilder.some((b) => b.sha256 === sha));
    },
  };
}
