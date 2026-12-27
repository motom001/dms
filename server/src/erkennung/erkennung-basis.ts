/** Erkennung (#1278 aus erkennung.ts): Grundklasse – Erkennung per Paket (#511), Text der Post, eigene Organisation und Haushalt. */
import type { SelbstAbruf } from '../../../shared/src/nachsehen';
import type { Kern } from '../kern';
import type { ZugriffDienst } from '../zugriff';
import type { MappentypenDienst, KiTypen } from '../mappentypen';
import type { MappenDienst, MappenEingaben } from '../mappen';
import type { Nachsehen } from '../nachsehen';
import type { PostDienst } from '../post';
import type { DokumenteDienst, DokumentArchivfassung } from '../dokumente';
import type { SucheDienst } from '../suche';
import type { Repo } from '../repo';
import type { Einstellungen } from '../einstellungen/einstellungen';
import type { Auftrag, Fortschritt, PhasenPlan } from '../../../shared/src/auftrag';
import {
  type ErkennAnbieter,
  type EngineWahl,
  log,
  PAKET_TEXT_MAX,
  ERKENNEN_MS,
  type EigeneLage,
  MAX_EIGENE,
  MAX_MAPPEN,
} from './erkennung-hilfen';
import { hatSchnittstelle, hatNetz } from '../../../shared/src/pakete';
import { Fachfehler } from '../grundlagen/fehler';
import { t } from '../sprache/sprache';
import {
  ENGINE_EINGEBAUT,
  type AusDokument,
  schemaFuer,
  ERKENNEN_HINWEIS,
  type EigeneAngaben,
  artVon,
  eigeneAngaben,
  type Vergleichsmappe,
  merkmalsfelder,
  beiblaetter,
  ohneBeiblaetter,
  textOhneKopf,
} from '../../../shared/src/erkennung';
import { type Mappentyp, type Feld, auswahlText, type Werte, type Mappe, geschuetzteFelder } from '../../../shared/src/model';
import { liesMerkmale, MERKMALE_EINSTELLUNG } from '../../../shared/src/merkmale';
import { merkmalFeld, istEigeneOrganisation } from '../../../shared/src/organisation';
import { ohneErkennung } from '../../../shared/src/anlagen';
import {
  KI_SCHWELLE_EINSTELLUNG,
  KI_WANN_EINSTELLUNG,
  liesKiSchwelle,
  liesKiWann,
  liesSchwelle,
  SCHWELLE_MAX,
  SCHWELLE_MIN,
  type KiWann,
} from '../../../shared/src/klassifizierung';

/** false: „Ablago schlägt keine weiteren Pakete vor“ (#1920). */
export const PAKETVORSCHLAG_EINSTELLUNG = 'erkennung_paketvorschlag';

/** Aufträge im Hintergrund für den Selbsttest (#1675; prozesse/auftrag.ts). */
export interface SelbsttestAuftraege {
  starte(
    art: string,
    titel: string,
    arbeit: (fortschritt: Fortschritt, signal?: AbortSignal) => Promise<unknown>,
    phasen?: PhasenPlan[],
    opt?: { abbrechbar?: boolean },
  ): Auftrag;
}

/**
 * Was Erkennung und Klassifizierung vom Dienst brauchen (#1278, Schritt 5b: schmaler Anschluss statt der ganzen Klasse `Dienst`): der Dienst bindet die Erkennung ein, sie
 * bekommt ihn herein.
 */
export interface ErkennungDienst {
  readonly kern: Pick<Kern, 'liesGanz' | 'ereignis' | 'leistung' | 'ablageortId'>;
  readonly rechtepruefung: Pick<ZugriffDienst, 'pruefeRecht' | 'rechteAn' | 'lesbare'>;
  readonly mappentypen: Pick<MappentypenDienst, 'ausDokumentVon' | 'ausPostZiele'>;
  readonly mappenEingaben: Pick<MappenEingaben, 'vorbelegenVorschlaege' | 'folgeVorschlaege' | 'ausDatumVorschlaege' | 'lesbareQuelle'>;
  readonly post: Pick<PostDienst, 'automatischZuordnen' | 'automatischErlaubt' | 'legeAusPostAn' | 'allesErledigen'>;
  /** „Alles erledigen“ (#1568): Mappe anlegen, leere Felder füllen – wie von Hand, ohne Person. */
  readonly mappen: Pick<MappenDienst, 'legeMappeAn' | 'aendereMappe'>;
  readonly nachsehen: Pick<Nachsehen, 'notiere'>;
  /** Dienste im Netz von selbst (#2185): passende Angebote der Pakete bei „Alles erledigen“ abrufen. */
  readonly ausfuellAngebote?: { vonSelbst(typId: string, dokumente: string[], mappe?: string): Promise<SelbstAbruf[]> };
  readonly ki: Pick<KiTypen, 'kiSperreFuer'>;
  readonly dokumente: Pick<DokumenteDienst, 'textAusDatei' | 'benenneBeimZuordnen'>;
  readonly dokumentArchiv: Pick<DokumentArchivfassung, 'wortpositionen'>;
  readonly suche: Pick<SucheDienst, 'aehnlicheTypen' | 'typAnzahlen' | 'gleichbedeutendeWoerter'>;
  /** Selbsttest (#1675) als Auftrag im Hintergrund. */
  readonly auftraege: SelbsttestAuftraege;
}

export abstract class ErkennungBasis {
  /** Was die Klasse Erkennung setzt (Konstruktor und Felder, erkennung.ts). */
  protected abstract d: ErkennungDienst;
  protected abstract repo: () => Repo;
  protected abstract einst: () => Einstellungen | undefined;
  abstract anbieter?: ErkennAnbieter;

  /* ---------- Erkennung per Paket (#511) ---------- */

  /** Installierte Pakete mit dms:erkennen (auch, wenn der Läufer sie gerade nicht geladen hat). */
  private async erkennPakete(): Promise<Array<{ id: string; name: string; netz: boolean; laeuft: boolean }>> {
    const geladen = new Set((this.anbieter?.pakete() ?? []).map((p) => p.id));
    return (await this.repo().listePakete())
      .filter((p) => hatSchnittstelle(p.laeufer, 'dms:erkennen'))
      .map((p) => ({ id: p.id, name: p.name, netz: hatNetz(p.laeufer), laeuft: geladen.has(p.id) }));
  }

  async standard(): Promise<EngineWahl> {
    const v = (await this.einst()?.lies('erkennung_engine')) as EngineWahl | null;
    return v && typeof v.paket === 'string' ? { paket: v.paket, ...(v.abfluss ? { abfluss: true } : {}) } : { paket: null };
  }

  /** Ab welcher Sicherheit „Wohin gehört das?“ einen Mappentyp vorschlägt (#1645, Expertenmodus); fehlt = Vorgabe. */
  async schwelle(): Promise<number> {
    return liesSchwelle(await this.einst()?.lies('erkennung_schwelle'));
  }

  /** Wann die Vorberechnung den KI-Dienst fragt (#1933): nur bei unsicheren Briefen (Vorgabe) oder bei jedem. */
  async kiWann(): Promise<KiWann> {
    return liesKiWann(await this.einst()?.lies(KI_WANN_EINSTELLUNG));
  }

  /** Unter dieser Sicherheit des lokalen Vorschlags fragt die Vorberechnung den KI-Dienst (#1933, Expertenmodus). */
  async kiSchwelle(): Promise<number> {
    return liesKiSchwelle(await this.einst()?.lies(KI_SCHWELLE_EINSTELLUNG));
  }

  /** Für die Werkbank: Standard, die Pakete, die es gibt, die Schwelle für den Mappentyp (#1645) und wann die KI gefragt wird (#1933). */
  async engineStand() {
    return {
      standard: await this.standard(),
      pakete: await this.erkennPakete(),
      schwelle: await this.schwelle(),
      // Fehlendes Paket anbieten (#1920): an, solange es niemand abschaltet.
      paketvorschlag: (await this.einst()?.lies(PAKETVORSCHLAG_EINSTELLUNG)) !== false,
      kiWann: await this.kiWann(),
      kiSchwelle: await this.kiSchwelle(),
    };
  }

  /**
   * Wahl prüfen: Das Paket muss dms:erkennen haben; darf es ins Netz, braucht es die ausdrückliche Bestätigung
   * des Datenabflusses (409 mit details.abfluss, damit die Oberfläche nachfragt).
   */
  private async pruefeWahl(paket: string, abfluss: boolean | undefined) {
    const p = (await this.erkennPakete()).find((x) => x.id === paket);
    if (!p) throw new Fachfehler(422, t('meldungen.erkennung.ist-kein-installiertes-paket', { paket }));
    if (p.netz && abfluss !== true) {
      throw new Fachfehler(409, t('meldungen.erkennung.schickt-den-text-der', { name: p.name }), { abfluss: true, paket: p.name });
    }
  }

  async setzeStandard(e: unknown): Promise<ReturnType<ErkennungBasis['engineStand']>> {
    const s = this.einst();
    if (!s) throw new Fachfehler(404, t('meldungen.erkennung.einstellungen-sind-nicht'));
    const x = (e ?? {}) as {
      paket?: unknown;
      abfluss?: unknown;
      schwelle?: unknown;
      kiWann?: unknown;
      kiSchwelle?: unknown;
      paketvorschlag?: unknown;
    };
    // Fehlendes Paket anbieten (#1920) und die Schwellen (#1645, #1933, Expertenmodus) bzw. „KI fragen“: die Wahl der Erkennung bleibt.
    await this.setzePaketvorschlag(s, x);
    await this.setzeKi(s, x);
    if (!('paket' in x) && ['schwelle', 'kiSchwelle', 'kiWann', 'paketvorschlag'].some((k) => k in x)) return this.engineStand();
    const paket = typeof x.paket === 'string' && x.paket && x.paket !== ENGINE_EINGEBAUT ? x.paket : null;
    if (paket) await this.pruefeWahl(paket, x.abfluss === true);
    await s.schreibe('erkennung_engine', paket ? { paket, ...(x.abfluss === true ? { abfluss: true } : {}) } : null);
    log.info('Erkennung für „Aus Dokument ausfüllen“ gewählt', { paket: paket ?? ENGINE_EINGEBAUT, abfluss: x.abfluss === true });
    return this.engineStand();
  }

  /** „Ablago schlägt fehlende Pakete vor“ (#1920) speichern. */
  private async setzePaketvorschlag(s: Einstellungen, x: Record<string, unknown>) {
    if (!('paketvorschlag' in x)) return;
    await s.schreibe(PAKETVORSCHLAG_EINSTELLUNG, x.paketvorschlag === false ? false : null);
    log.info('Fehlende Pakete vorschlagen', { an: x.paketvorschlag !== false });
  }

  /** Schwellen (null = zurück zur Vorgabe) und „KI fragen“ (#1645, #1933) aus der Eingabe der Werkbank speichern. */
  private async setzeKi(s: Einstellungen, x: { schwelle?: unknown; kiWann?: unknown; kiSchwelle?: unknown }) {
    for (const [feld, schluessel] of [
      ['schwelle', 'erkennung_schwelle'],
      ['kiSchwelle', KI_SCHWELLE_EINSTELLUNG],
    ] as const) {
      if (!(feld in x)) continue;
      const n = x[feld] === null ? null : Number(x[feld]);
      if (n !== null && (!Number.isFinite(n) || n < SCHWELLE_MIN || n > SCHWELLE_MAX))
        throw new Fachfehler(422, t('meldungen.erkennung.schwelle-ungueltig', { min: SCHWELLE_MIN * 100, max: SCHWELLE_MAX * 100 }));
      await s.schreibe(schluessel, n === null ? null : Math.round(n * 100) / 100);
      log.info(feld === 'schwelle' ? 'Schwelle für den Mappentyp eingestellt' : 'Schwelle für den KI-Dienst eingestellt', {
        schwelle: n ?? 'Vorgabe',
      });
    }
    // KI fragen (#1933): nur bei unsicheren Briefen oder bei jedem.
    if ('kiWann' in x) {
      if (x.kiWann !== 'unsicher' && x.kiWann !== 'immer') throw new Fachfehler(422, t('meldungen.erkennung.ki-wann-ungueltig'));
      await s.schreibe(KI_WANN_EINSTELLUNG, x.kiWann === 'immer' ? 'immer' : null);
      log.info('KI-Dienst fragen eingestellt', { wann: x.kiWann });
    }
  }

  /** Wahl am Mappentyp prüfen (beim Speichern des Typs). */
  async pruefeTypWahl(ad: AusDokument | null) {
    if (ad?.engine && ad.engine !== ENGINE_EINGEBAUT) await this.pruefeWahl(ad.engine, ad.abfluss);
  }

  /** Welche Erkennung für diesen Typ gilt: am Typ eingestellt, sonst der Standard aus der Werkbank. */
  protected async wahlFuer(typId: string): Promise<{ engine: string; abfluss: boolean }> {
    const ad = await this.d.mappentypen.ausDokumentVon(typId);
    if (ad?.engine) return { engine: ad.engine, abfluss: !!ad.abfluss };
    const s = await this.standard();
    return { engine: s.paket ?? ENGINE_EINGEBAUT, abfluss: !!s.abfluss };
  }

  /**
   * Das Paket fragen: Typname, JSON Schema der erlaubten Felder (ohne Verweise – die gleicht der Kern selbst ab),
   * Text und Dokument-Ids; Antwort ein Objekt { feld: { wert, sicherheit, fundstelle } } (auch unter „vorschlaege“,
   * dann daneben optional `gekuerzt: true`, wenn das Paket den Text für den Dienst gekürzt hat, #564).
   */
  protected async perPaket(
    p: { id: string; name: string },
    typ: Mappentyp,
    text: string,
    dokumente: string[],
    erlaubt: (f: Feld) => boolean,
  ): Promise<{ vorschlaege: Record<string, unknown>; gekuerzt: boolean; ohneFelder?: true }> {
    const schema = schemaFuer(typ, (f) => erlaubt(f) && f.typ !== 'referenz');
    if (!Object.keys(schema.properties as object).length) return { vorschlaege: {}, gekuerzt: false, ohneFelder: true };
    const r = await this.anbieter!.erkenne(
      p.id,
      { typ: typ.name, schema, text: text.slice(0, PAKET_TEXT_MAX), dokumente, hinweis: ERKENNEN_HINWEIS, sprache: 'de' },
      ERKENNEN_MS,
    );
    const roh = r.text.trim();
    const a = roh.indexOf('{'),
      b = roh.lastIndexOf('}');
    let j: unknown;
    try {
      j = a >= 0 && b > a ? JSON.parse(roh.slice(a, b + 1)) : null;
    } catch {
      j = null;
    }
    if (!j || typeof j !== 'object' || Array.isArray(j)) throw new Error('Die Antwort ist kein JSON-Objekt.');
    const o = j as Record<string, unknown>;
    const huelle = !!o.vorschlaege && typeof o.vorschlaege === 'object' && !Array.isArray(o.vorschlaege);
    const v = huelle ? (o.vorschlaege as Record<string, unknown>) : o;
    // Verweise nie vom Paket: Es kennt keine Mappen; eine Id daraus wäre ungeprüft.
    const vorschlaege = Object.fromEntries(Object.entries(v).filter(([k]) => typ.felder.find((f) => f.key === k)?.typ !== 'referenz'));
    return { vorschlaege, gekuerzt: text.length > PAKET_TEXT_MAX || (huelle && o.gekuerzt === true) };
  }

  /** Eigene Namen für den Text ohne Kopf (#1712), eine Minute gemerkt: Pakete holen beim Bestand Text um Text. */
  private eigeneNamen: { bis: number; namen: Promise<Array<{ namen: string[] }>> } | null = null;

  /**
   * Der Text ohne eigene Anschrift, Absenderzeile, Briefkopf und Fußzeile (#1712) und ohne Beiblätter wie AGB (#2231) – für
   * Pakete mit Vektoren, über `GET /dokumente/{id}/volltext?fuer=vektor` und `dms:vektor` mit `art: dokument`.
   */
  async textOhneKopf(text: string): Promise<string> {
    if (!this.eigeneNamen || this.eigeneNamen.bis < Date.now())
      this.eigeneNamen = { bis: Date.now() + 60_000, namen: this.eigeneLage().then((l) => l.angaben.map((e) => ({ namen: e.namen }))) };
    return textOhneKopf(ohneBeiblaetter(text, beiblaetter(text)), await this.eigeneNamen.namen);
  }

  /**
   * Eigene Mappen (#995, #1043) mit Systemrechten: Mappen mit dem Merkmal „eigene Organisation“ und Personen des Haushalts.
   * Zum Haushalt gehört, wer ein Konto in dieser Ablage hat; eine Person (Mappe mit Vor- und Nachname bzw. E-Mail) zählt
   * dazu, wenn ihr Name oder ihre E-Mail-Adresse die eines Kontos ist. Liefert nur Ids und Merkmale zum Vergleich – was
   * die Person sieht, entscheidet der Aufrufer über ihre Leserechte.
   */
  async eigeneLage(): Promise<EigeneLage> {
    const typen = await this.repo().listeTypen();
    const ids = new Set<string>();
    const angaben: EigeneAngaben[] = [];
    const geburtstage = new Set<string>();
    const btyp = typen.find((x) => x.system === 'benutzer');
    const konten = btyp ? await this.repo().listeMappen(btyp.id, MAX_EIGENE) : [];
    const kontoNamen = new Set(konten.map((k) => auswahlText(k.werte.name).trim().toLowerCase()).filter((n) => n.includes(' ')));
    const kontoMails = new Set(konten.map((k) => auswahlText(k.werte.email).trim().toLowerCase()).filter(Boolean));
    // Eigene Organisationen nur bei beruflicher Nutzung (#1170); sonst bleibt die Mappe, zählt aber nicht als eigene.
    const beruflich = liesMerkmale(await this.einst()?.lies(MERKMALE_EINSTELLUNG)).beruflich;
    for (const typ of typen) {
      if (typ.system) continue;
      const org = !!merkmalFeld(typ);
      const person = typ.felder.some((f) => artVon(f) === 'nachname') || typ.felder.some((f) => artVon(f) === 'email' && f.typ === 'text');
      if (!org && !person) continue;
      const mappen = await this.repo().listeMappen(typ.id, MAX_EIGENE);
      // Geburtstage aller Personen (#1890), nicht nur des Haushalts: Kinder und Eltern haben kein Konto.
      if (person) for (const g of geburtstageIn(typ, mappen)) geburtstage.add(g);
      for (const m of mappen) {
        const e = eigeneAngaben(typ, m);
        if (istEigen(typ, m, e, { org, beruflich, kontoNamen, kontoMails })) {
          ids.add(m.id);
          angaben.push(e);
        }
      }
    }
    // Konten selbst zuletzt (eine Person-Mappe geht vor): Name mit Vor- und Nachname als Aussteller, z. B.
    // „Lena Muster · Lindenweg 4 · 01234 Beispielort“ – auch, wenn es keine Mappe zu ihr gibt.
    for (const k of konten) {
      const n = auswahlText(k.werte.name).trim();
      if (btyp && n.includes(' ')) angaben.push({ mappeId: k.id, typId: btyp.id, namen: [n], ustids: [], ibans: [] });
    }
    return { ids, angaben, geburtstage };
  }

  /** Text, an dem die Erkennung einer Post arbeitet: „von“, Betreff und Nachricht, dann die Volltexte. */
  protected async postText(post: Mappe): Promise<{ text: string; dokumente: number }> {
    const teile = [auswahlText(post.werte.von), auswahlText(post.werte.betreff), auswahlText(post.werte.nachricht)].filter(Boolean);
    let dokumente = 0;
    for (const d of await this.repo().listeDokumente(post.id)) {
      // Anlagen (#998): AGB, Preislisten und Protokolle stören das Auslesen – nur Hauptdokumente; die Original-E-Mail
      // (#999) nie, ihr Text steht schon als Nachricht an der Post.
      if (ohneErkennung(d)) continue;
      const t = d.ocr?.stand === 'fertig' ? await this.repo().volltext(d.id) : null;
      if (t?.trim()) {
        teile.push(t);
        dokumente++;
      }
    }
    return { text: teile.join('\n\n'), dokumente };
  }

  /** Mappentypen mit Merkmalen und ihre Mappen (für den Abgleich). */
  protected async vergleich(): Promise<{ typen: Mappentyp[]; mappen: Vergleichsmappe[] }> {
    const typen = (await this.repo().listeTypen()).filter(
      (t) => t.system !== 'post' && t.system !== 'benutzer' && merkmalsfelder(t).length,
    );
    const mappen: Vergleichsmappe[] = [];
    for (const t of typen) {
      for (const m of await this.repo().listeMappen(t.id, MAX_MAPPEN - mappen.length)) {
        mappen.push({ id: m.id, typId: m.typId, werte: m.werte, geaendert: m.geaendert });
        if (mappen.length >= MAX_MAPPEN) return { typen, mappen };
      }
    }
    return { typen, mappen };
  }

  /** Felder, die „Aus Dokument ausfüllen“ für diesen Benutzer füllen darf (#391): keine Passwörter, keine festen Felder. */
  protected erlaubteFelder(typ: Mappentyp, mappe?: Mappe): (f: Feld) => boolean {
    const fest = geschuetzteFelder(typ, mappe);
    // Berechnete Felder (#1034, „nie überschreiben“): kein Vorschlag, egal woher.
    return (f) => f.typ !== 'passwort' && !fest[f.key] && !f.berechnetVon;
  }
}

/** Geburtstage (ISO) in den Mappen eines Personentyps (#1890): Datumsfelder, deren Kennung oder Bezeichnung „Geburt…“ sagt. */
function geburtstageIn(typ: Mappentyp, mappen: Mappe[]): string[] {
  const felder = typ.felder.filter((f) => f.typ === 'datum' && /geburt|birth/i.test(`${f.key} ${f.label}`));
  return mappen
    .flatMap((m) => felder.map((f) => m.werte[f.key]))
    .filter((w): w is string => typeof w === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(w));
}

/** Ist die Mappe eine eigene (#995, #1043)? Eigene Organisation (nur beruflich) oder Person des Haushalts (Name oder E-Mail eines Kontos). */
function istEigen(
  typ: Mappentyp,
  m: Mappe,
  e: EigeneAngaben,
  o: { org: boolean; beruflich: boolean; kontoNamen: Set<string>; kontoMails: Set<string> },
): boolean {
  if (o.org && o.beruflich && istEigeneOrganisation(typ, m.werte as Werte)) return true;
  if (typ.felder.some((f) => artVon(f) === 'nachname') && e.namen.some((n) => o.kontoNamen.has(n.toLowerCase()))) return true;
  const mails = typ.felder
    .filter((f) => artVon(f) === 'email')
    .map((f) => auswahlText(m.werte[f.key]).trim().toLowerCase())
    .filter(Boolean);
  return !o.org && mails.some((x) => o.kontoMails.has(x));
}
